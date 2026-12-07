import os
import re
import sqlite3
from datetime import datetime

PATH_ARSIP = "/tmp/database_vektor/db_arsip_sidang.db"

def inisialisasi_arsip():
    os.makedirs(os.path.dirname(PATH_ARSIP), exist_ok=True)
    conn = sqlite3.connect(PATH_ARSIP)
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS arsip_fatwa (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pertanyaan TEXT NOT NULL,
            pertanyaan_norm TEXT NOT NULL,
            keywords_arab TEXT,
            jawaban_lengkap TEXT NOT NULL,
            waktu TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()

def _normalisasi(teks: str) -> str:
    teks = teks.lower().strip()
    teks = re.sub(r"[^\w\s]", "", teks)
    stop_words = {"bagaimana", "apa", "hukum", "hukumnya", "menurut", "fikih", "4", "mazhab", "empat", "yang", "di", "dan", "dalam", "islam"}
    kata = [w for w in teks.split() if w not in stop_words]
    return " ".join(kata)

def cari_di_arsip(pertanyaan: str):
    inisialisasi_arsip()
    norm_baru = _normalisasi(pertanyaan)
    kata_baru = set(norm_baru.split())
    if not kata_baru:
        return None

    conn = sqlite3.connect(PATH_ARSIP)
    cur = conn.cursor()
    cur.execute("SELECT id, pertanyaan, pertanyaan_norm, keywords_arab, jawaban_lengkap, waktu FROM arsip_fatwa ORDER BY id DESC")
    semua = cur.fetchall()
    conn.close()

    for row in semua:
        _, tanya_lama, norm_lama, kw_arab, jawaban, waktu = row
        if norm_baru == norm_lama:
            return {"pertanyaan": tanya_lama, "keywords": kw_arab, "jawaban": jawaban, "waktu": waktu}
        kata_lama = set(norm_lama.split())
        if kata_lama and len(kata_baru & kata_lama) / max(len(kata_baru), len(kata_lama)) >= 0.8:
            return {"pertanyaan": tanya_lama, "keywords": kw_arab, "jawaban": jawaban, "waktu": waktu}
    return None

def simpan_ke_arsip(pertanyaan: str, keywords_arab: str, jawaban_lengkap: str):
    inisialisasi_arsip()
    norm = _normalisasi(pertanyaan)
    waktu = datetime.now().strftime("%d-%m-%Y %H:%M")
    conn = sqlite3.connect(PATH_ARSIP)
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO arsip_fatwa (pertanyaan, pertanyaan_norm, keywords_arab, jawaban_lengkap, waktu) VALUES (?, ?, ?, ?, ?)",
        (pertanyaan, norm, keywords_arab, jawaban_lengkap, waktu)
    )
    conn.commit()
    conn.close()

def ambil_daftar_arsip(limit: int = 25):
    inisialisasi_arsip()
    conn = sqlite3.connect(PATH_ARSIP)
    cur = conn.cursor()
    cur.execute("SELECT id, pertanyaan, keywords_arab, jawaban_lengkap, waktu FROM arsip_fatwa ORDER BY id DESC LIMIT ?", (limit,))
    rows = cur.fetchall()
    conn.close()
    return [
        {"id": r[0], "pertanyaan": r[1], "keywords": r[2], "jawaban": r[3], "waktu": r[4]}
        for r in rows
    ]
