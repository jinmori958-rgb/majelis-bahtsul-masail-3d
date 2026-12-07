import os
import json
import zipfile
import traceback
import urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from gemini_murni import tanya_gemini

from agen_bahits import query_rewriter, bahits_dan_verifikator
from agen_mujtahid import proses_mujtahid, proses_notulen, tempel_nash_dan_referensi
from arsip_sidang import cari_di_arsip, simpan_ke_arsip, ambil_daftar_arsip

FOLDER_DB = "/tmp/database_vektor"
DB_ZIP_URL = os.getenv("DB_ZIP_URL", "").strip()

def siapkan_database_cloud():
    os.makedirs(FOLDER_DB, exist_ok=True)
    target_cek = os.path.join(FOLDER_DB, "db_syafii.db")
    if os.path.exists(target_cek):
        print("[Cloud DB] Database 74 kitab sudah tersedia di /tmp/database_vektor.", flush=True)
        return

    if not DB_ZIP_URL:
        print("[PERINGATAN] Variabel DB_ZIP_URL belum diisi di Render!", flush=True)
        return

    zip_lokal = "/tmp/kitab_74_db.zip"
    print(f"[Cloud DB] Mengunduh arsip 74 kitab dari GitHub Release...", flush=True)
    req = urllib.request.Request(DB_ZIP_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(zip_lokal, "wb") as out:
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)

    print("[Cloud DB] Mengekstrak database SQLite FTS5...", flush=True)
    with zipfile.ZipFile(zip_lokal, "r") as zf:
        zf.extractall(FOLDER_DB)
    os.remove(zip_lokal)
    print("[Cloud DB] Selesai! Seluruh database kitab siap digunakan.", flush=True)

class ClientMurni:
    class models:
        @staticmethod
        def generate_content(model, contents):
            class Resp:
                text = tanya_gemini(model, contents)
            return Resp()

client_genai = ClientMurni()

PATH_MAZHAB = {
    "Hanafi": os.path.join(FOLDER_DB, "db_hanafi.db"),
    "Maliki": os.path.join(FOLDER_DB, "db_maliki.db"),
    "Syafi'i": os.path.join(FOLDER_DB, "db_syafii.db"),
    "Hanbali": os.path.join(FOLDER_DB, "db_hanbali.db"),
}
PATH_USHUL = os.path.join(FOLDER_DB, "db_ushul_muqaran.db")

class StreamLogger:
    def __init__(self, send_event_fn):
        self.send_event = send_event_fn

    def write(self, teks):
        bersih = teks.replace("**", "").strip()
        print(bersih, flush=True)
        stage = "bahits"
        mazhab = ""
        if "Hanafi" in bersih: mazhab = "Hanafi"
        elif "Maliki" in bersih: mazhab = "Maliki"
        elif "Syafi'i" in bersih: mazhab = "Syafi'i"
        elif "Hanbali" in bersih: mazhab = "Hanbali"
        elif "Mujtahid" in bersih: stage = "mujtahid"
        elif "Notulen" in bersih: stage = "notulen"
        elif "Sistem Kode" in bersih: stage = "appender"
        self.send_event({"type": "progress", "stage": stage, "mazhab": mazhab, "msg": bersih})

class HandlerChatbot(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/arsip":
            daftar = ambil_daftar_arsip(30)
            self.send_response(200)
            self.send_header("Content-type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(daftar, ensure_ascii=False).encode("utf-8"))
            return

        rute = {
            "/": ("tampilan_majelis.html", "text/html; charset=utf-8"),
            "/gaya_majelis.css": ("gaya_majelis.css", "text/css; charset=utf-8"),
            "/three.min.js": ("three.min.js", "application/javascript; charset=utf-8"),
            "/OrbitControls.js": ("OrbitControls.js", "application/javascript; charset=utf-8"),
            "/karakter_3d.js": ("karakter_3d.js", "application/javascript; charset=utf-8"),
            "/panggung_3d.js": ("panggung_3d.js", "application/javascript; charset=utf-8"),
            "/kartu_fatwa.js": ("kartu_fatwa.js", "application/javascript; charset=utf-8"),
            "/logika_majelis.js": ("logika_majelis.js", "application/javascript; charset=utf-8"),
        }
        if self.path in rute:
            nama_file, tipe = rute[self.path]
            self.send_response(200)
            self.send_header("Content-type", tipe)
            self.end_headers()
            with open(nama_file, "r", encoding="utf-8") as f:
                self.wfile.write(f.read().encode("utf-8"))
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        if self.path == "/tanya_stream":
            panjang = int(self.headers["Content-Length"])
            body = json.loads(self.rfile.read(panjang).decode("utf-8"))
            pertanyaan = body.get("pertanyaan", "")
            paksa_ulang = body.get("paksa_ulang", False)

            self.send_response(200)
            self.send_header("Content-type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()

            def kirim_sse(obj):
                pesan = f"data: {json.dumps(obj, ensure_ascii=False)}\n\n"
                self.wfile.write(pesan.encode("utf-8"))
                self.wfile.flush()

            try:
                if not paksa_ulang:
                    arsip_cocok = cari_di_arsip(pertanyaan)
                    if arsip_cocok:
                        kirim_sse({"type": "qr_done", "keywords": arsip_cocok["keywords"]})
                        kirim_sse({
                            "type": "final",
                            "jawaban": arsip_cocok["jawaban"],
                            "dari_arsip": True,
                            "waktu_arsip": arsip_cocok["waktu"]
                        })
                        return

                log = StreamLogger(kirim_sse)
                kw = query_rewriter(pertanyaan, client_genai)
                kirim_sse({"type": "qr_done", "keywords": kw})

                data_valid, ringkasan = bahits_dan_verifikator(kw, pertanyaan, PATH_MAZHAB, client_genai, log)
                analisis = proses_mujtahid(pertanyaan, kw, ringkasan, PATH_USHUL, client_genai, log)
                draft = proses_notulen(pertanyaan, analisis, client_genai, log)
                hasil_akhir = tempel_nash_dan_referensi(draft, data_valid, log)

                simpan_ke_arsip(pertanyaan, kw, hasil_akhir)
                kirim_sse({"type": "final", "jawaban": hasil_akhir, "dari_arsip": False})
            except Exception as e:
                traceback.print_exc()
                kirim_sse({"type": "error", "error": str(e)})

if __name__ == "__main__":
    siapkan_database_cloud()
    port = int(os.getenv("PORT", "10000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), HandlerChatbot)
    print(f"Server Cloud Majelis Bahtsul Masail 3D aktif di port {port}", flush=True)
    server.serve_forever()
