import re
import sqlite3

def cari_kaidah_ushul(path_db_ushul: str, kata_kunci_arab: str, limit: int = 3):
    istilah_raw = [k.strip().replace('"', '').replace("،", "") for k in re.split(r"[,،\n]+", kata_kunci_arab) if k.strip()]
    istilah_arab = [w for w in istilah_raw if re.search(r"[\u0600-\u06FF]", w)]
    if not istilah_arab:
        return []

    conn = sqlite3.connect(path_db_ushul)
    cur = conn.cursor()
    query_fts = " OR ".join([f'"{w}"' for w in istilah_arab])
    try:
        cur.execute("SELECT source, content FROM kitab_fts WHERE kitab_fts MATCH ? ORDER BY rank LIMIT ?", (query_fts, limit))
        hasil = cur.fetchall()
    except Exception:
        hasil = []
    conn.close()
    return hasil

def proses_mujtahid(pertanyaan_id: str, kata_kunci_arab: str, laporan_4_mazhab: str, path_db_ushul: str, client_genai, status_box) -> str:
    status_box.write("⚖️ **[3/5] Agen Mujtahid (Anti-Talfiq):** Menimbang dalil, kaidah ushul, dan konsistensi tiap mazhab...")
    hasil_ushul = cari_kaidah_ushul(path_db_ushul, kata_kunci_arab, limit=3)
    teks_ushul = "\n".join([f"- [{s}]: {t[:600]}..." for s, t in hasil_ushul]) if hasil_ushul else "- Gunakan kaidah ushul fikih dan qawa'id fiqhiyyah mu'tabarah."

    prompt_mujtahid = f"""
    Anda adalah Mujtahid Muqayyad / Mushahhih senior dalam Majelis Bahtsul Masail lintas 4 mazhab.
    Pertanyaan: "{pertanyaan_id}"

    Laporan Hasil Penelusuran Kitab 4 Mazhab:
    {laporan_4_mazhab}

    Referensi Kitab Ushul Fikih & Qawa'id:
    {teks_ushul}

    ATURAN KETAT ANTI-TALFIQ:
    1. Dilarang mencampuradukkan syarat dari satu mazhab dengan rukhshah (keringanan) mazhab lain dalam satu amal sehingga melahirkan hukum baru yang batil menurut seluruh mazhab.
    2. Jika menetapkan satu pendapat terpilih (tarjih), ikuti secara utuh satu mazhab yang paling kuat argumennya atau paling maslahat beserta seluruh syarat sahnya.
    3. Jika data salah satu mazhab kosong, nyatakan dengan jujur sesuai batasan pencarian kitab.

    Susun analisis komparatif mendalam mencakup:
    A. Kesimpulan Fatwa Terpilih & Catatan Praktis
    B. Posisi Hukum & Perbandingan Tiap Mazhab (Hanafi, Maliki, Syafi'i, Hanbali)
    C. Kaidah Fikih, Analogi (Qiyas), dan Alasan Tarjih (Anti-Talfiq)
    """
    return client_genai.models.generate_content(model="gemini-3.8-flash", contents=prompt_mujtahid).text.strip()

def proses_notulen(pertanyaan_id: str, analisis_mujtahid: str, client_genai, status_box) -> str:
    status_box.write("✍️ **[4/5] Agen Notulen:** Merapikan redaksi keputusan sidang ke dalam 4 panel terstruktur...")
    prompt_notulen = f"""
    Anda adalah Katib / Notulen resmi Majelis Bahtsul Masail.
    Rapikan analisis Mujtahid berikut menjadi jawaban yang jernih, santun, sistematis, dan mudah dipahami masyarakat maupun penuntut ilmu.

    WAJIB gunakan persis 4 penanda bagian berikut agar sistem web menempatkan tiap bagian ke panel yang tepat:

    [[BAGIAN_FATWA]]
    ### Kesimpulan Hukum (Fatwa Terpilih)
    (Tulis kesimpulan hukum utamanya secara tegas, jelas, dan mudah dipahami beserta catatan praktis penerapannya di masyarakat).

    [[BAGIAN_MAZHAB]]
    ### Perbandingan Pendapat 4 Mazhab
    (Uraikan masing-masing posisi hukum Mazhab Hanafi, Maliki, Syafi'i, dan Hanbali secara terpisah beserta syaratnya).

    [[BAGIAN_KAIDAH]]
    ### Kaidah Fikih, Analogi (Qiyas) & Dasar Tarjih
    (Jelaskan kaidah ushul/qawa'id fiqhiyyah, titik persamaan/perbedaan, analogi hukum, serta alasan tarjih anti-talfiq).

    Analisis Mujtahid:
    {analisis_mujtahid}
    """
    return client_genai.models.generate_content(model="gemini-3.8-flash", contents=prompt_notulen).text.strip()

def tempel_nash_dan_referensi(teks_notulen: str, data_terverifikasi: dict, status_box) -> str:
    status_box.write("📎 **[5/5] Sistem Kode:** Menempelkan lampiran teks Arab asli (nash) yang 100% terverifikasi...")
    lampiran = "\n\n[[BAGIAN_NASH]]\n### Lampiran Teks Arab Asli (Nash) & Rujukan Kitab Induk\n"

    ada_kutipan = False
    for nama_mazhab in ["Hanafi", "Maliki", "Syafi'i", "Hanbali"]:
        daftar = data_terverifikasi.get(nama_mazhab, [])
        if daftar:
            ada_kutipan = True
            lampiran += f"\n#### Mazhab {nama_mazhab}\n"
            for item in daftar:
                lampiran += f"<div dir='rtl' style='text-align: right; font-size: 1.2em; line-height: 1.8;'>{item['nash_arab']}</div>\n"
                lampiran += f"`{item['referensi']}`\n\n"

    if not ada_kutipan:
        lampiran += "\n- *Tidak ada potongan teks Arab spesifik yang terverifikasi pada sesi pencarian ini.*\n"

    return teks_notulen + lampiran
