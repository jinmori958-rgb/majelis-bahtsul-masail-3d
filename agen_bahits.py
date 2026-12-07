import re
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor

ATURAN_MUTAMAD_MAZHAB = {
    "Hanafi": "Dahulukan Zhahir ar-Riwayah, Al-Hidayah (dan syarahnya Fath al-Qadir/Al-Binayah), serta Radd al-Muhtar (Hasyiyah Ibnu 'Abidin) sebagai rujukan akhir.",
    "Maliki": "Dahulukan riwayat Ibnul Qasim dalam Al-Mudawwanah, Mukhtashar Khalil, Mawahib al-Jalil, serta Asy-Syarh al-Kabir & Hasyiyah ad-Dasuqi.",
    "Syafi'i": "Dahulukan kesepakatan Asy-Syaikhani (an-Nawawi dalam Minhaj/Raudhah & ar-Rafi'i), lalu ketetapan Ibnu Hajar (Tuhfat al-Muhtaj) dan ar-Ramli (Nihayat al-Muhtaj).",
    "Hanbali": "Dahulukan ketetapan al-Mardawi dalam Al-Inshaf, lalu kesepakatan Al-Iqna' (Kasysyaf al-Qina') dan Muntaha al-Iradat (Syarh Muntaha al-Iradat)."
}

kunci_stream = threading.Lock()

def cari_di_sqlite(path_db: str, kata_kunci_arab: str, limit: int = 3):
    istilah_raw = [k.strip().replace('"', '').replace("،", "") for k in re.split(r"[,،\n]+", kata_kunci_arab) if k.strip()]
    istilah_arab = [w for w in istilah_raw if re.search(r"[\u0600-\u06FF]", w)]

    if not istilah_arab:
        return []

    conn = sqlite3.connect(path_db)
    cur = conn.cursor()
    hasil = []

    query_fts = " OR ".join([f'"{w}"' for w in istilah_arab])
    try:
        cur.execute(
            "SELECT source, content FROM kitab_fts WHERE kitab_fts MATCH ? ORDER BY rank LIMIT ?",
            (query_fts, limit)
        )
        hasil = cur.fetchall()
    except Exception:
        hasil = []

    if not hasil:
        kata_dasar = istilah_arab[0].split()[0]
        cur.execute(
            "SELECT source, content FROM kitab_fts WHERE content LIKE ? LIMIT ?",
            (f"%{kata_dasar}%", limit)
        )
        hasil = cur.fetchall()

    conn.close()
    return hasil

def query_rewriter(pertanyaan_id: str, client_genai) -> str:
    prompt = f"""
    مهمتك: ترجمة السؤال الفقهي الإندونيسي التالي إلى 6 مصطلحات فقهية عربية تراثية (بحروف عربية فقط، بدون أي حروف لاتينية، وبدون تشكيل) للبحث في كتب الفقه الأربعة.
    أخرج الكلمات العربية فقط مفصولة بفاصلة (،).

    مثال:
    السؤال: hukum jual beli dropship
    الإجابة: بيع السلم، بيع ما ليس عندك، القبض، الوكالة، السمسرة

    السؤال: {pertanyaan_id}
    الإجابة:
    """
    resp = client_genai.models.generate_content(model="gemini-3.8-flash", contents=prompt)
    return resp.text.strip()

def _proses_satu_mazhab(nama_mazhab: str, path_db: str, kata_kunci_arab: str, pertanyaan_id: str, client_genai, status_box):
    with kunci_stream:
        status_box.write(f"📚 **[2/5] Bahits {nama_mazhab}:** Menelaah kitab Mazhab {nama_mazhab} secara serentak...")

    hasil_cari = cari_di_sqlite(path_db, kata_kunci_arab, limit=3)
    if not hasil_cari:
        return nama_mazhab, []

    # Gabungkan 3 potongan teks kitab dalam 1 paket analisis agar super cepat (1 request per mazhab)
    blok_teks = ""
    for idx, (file_asal, teks_sumber) in enumerate(hasil_cari, 1):
        blok_teks += f"\n--- SUMBER {idx} ({file_asal}) ---\n{teks_sumber.strip()}\n"

    prompt_bahits = f"""
    Anda adalah Bahits (peneliti) khusus Mazhab {nama_mazhab}.
    Aturan Tarjih Internal Mazhab {nama_mazhab}: {ATURAN_MUTAMAD_MAZHAB[nama_mazhab]}

    Kumpulan Potongan Teks Kitab Mazhab {nama_mazhab}:
    {blok_teks}

    Pertanyaan: "{pertanyaan_id}" (Kata kunci Arab: {kata_kunci_arab}).

    Tugas Anda:
    1. Jelaskan pendapat mu'tamad Mazhab {nama_mazhab} beserta syarat/konsekuensi hukumnya berdasarkan teks-teks di atas.
    2. Pilih maksimal 2 kutipan teks Arab (nash) paling relevan dari potongan di atas, salin PERSIS tanpa mengubah satu huruf pun, masing-masing diapit tanda [[NASH_1]]...[[/NASH_1]] dan [[NASH_2]]...[[/NASH_2]].
    3. Dilarang menyebut mazhab lain. Jika seluruh teks tidak relevan, tulis: TIDAK_RELEVAN.
    """
    respon = client_genai.models.generate_content(model="gemini-3.8-flash", contents=prompt_bahits).text.strip()
    if "TIDAK_RELEVAN" in respon:
        return nama_mazhab, []

    kutipan_valid = []
    gabungan_sumber_norm = re.sub(r"\s+", " ", blok_teks)

    # Ekstrak & verifikasi nash dari hasil Bahits
    kandidat_list = re.findall(r"\[\[NASH_\d+\]\](.*?)\[\[/NASH_\d+\]\]", respon, re.DOTALL)
    if not kandidat_list:
        # Fallback jika LLM memakai tag [[NASH]] biasa
        kandidat_list = re.findall(r"\[\[NASH\]\](.*?)\[\[/NASH\]\]", respon, re.DOTALL)

    analisis_bersih = re.sub(r"\[\[/?NASH(?:_\d+)?\]\]", "", respon).strip()

    for idx_k, (file_asal, teks_sumber) in enumerate(hasil_cari[:2]):
        sumber_tag = re.findall(r"\[Sumber:.*?\]", teks_sumber)
        info_hal = sumber_tag[0] if sumber_tag else f"[File: {file_asal}]"
        status_verif = "Teks Sumber Asli (Auto-Guard)"
        nash_final = teks_sumber.strip()[:450] + "..."

        if idx_k < len(kandidat_list):
            kandidat = kandidat_list[idx_k].strip()
            if re.sub(r"\s+", " ", kandidat) in gabungan_sumber_norm and len(kandidat) > 15:
                nash_final = kandidat
                status_verif = "Terverifikasi dari sumber"

        kutipan_valid.append({
            "analisis": analisis_bersih if idx_k == 0 else "",
            "nash_arab": nash_final,
            "referensi": f"{info_hal} | {file_asal} ({status_verif})"
        })

    with kunci_stream:
        status_box.write(f"✅ **[2/5] Bahits {nama_mazhab}:** Selesai mengumpulkan nash Mazhab {nama_mazhab}!")

    return nama_mazhab, kutipan_valid

def bahits_dan_verifikator(kata_kunci_arab: str, pertanyaan_id: str, path_db_mazhab: dict, client_genai, status_box):
    data_terverifikasi = {}
    ringkasan_untuk_mujtahid = ""

    # EKSEKUSI PARALEL SERENTAK UNTUK KEEMPAT MAZHAB (4 THREAD BERSAMAAN)
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures = [
            executor.submit(_proses_satu_mazhab, nama_mazhab, path_db, kata_kunci_arab, pertanyaan_id, client_genai, status_box)
            for nama_mazhab, path_db in path_db_mazhab.items()
        ]
        hasil_semua = [f.result() for f in futures]

    # Urutkan kembali sesuai urutan baku: Hanafi, Maliki, Syafi'i, Hanbali
    urutan_baku = ["Hanafi", "Maliki", "Syafi'i", "Hanbali"]
    hasil_dict = dict(hasil_semua)

    for nama_mazhab in urutan_baku:
        kutipan_valid = hasil_dict.get(nama_mazhab, [])
        data_terverifikasi[nama_mazhab] = kutipan_valid
        ringkasan_untuk_mujtahid += f"\n=== LAPORAN BAHITS MAZHAB {nama_mazhab.upper()} ===\n"
        if not kutipan_valid:
            ringkasan_untuk_mujtahid += "- Tidak ditemukan potongan teks spesifik pada pencarian awal.\n"
        for item in kutipan_valid:
            if item["analisis"]:
                ringkasan_untuk_mujtahid += f"- {item['analisis']}\n"
            ringkasan_untuk_mujtahid += f"  Sumber: {item['referensi']}\n"

    return data_terverifikasi, ringkasan_untuk_mujtahid
