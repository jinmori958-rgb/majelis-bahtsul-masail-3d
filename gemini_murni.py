import os
import json
import time
import socket
import urllib.request
import urllib.error
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

DAFTAR_MODEL_AKTIF = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash"
]

def tanya_gemini(model: str, prompt: str, temperature: float = 0.1) -> str:
    if not API_KEY or "GANTI_DENGAN" in API_KEY:
        raise ValueError("GEMINI_API_KEY di file .env belum diisi!")

    host = ".".join(["generativelanguage", "googleapis", "com"])
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 8192
        }
    }
    data_bytes = json.dumps(payload).encode("utf-8")

    time.sleep(0.2)
    error_terakhir = ""

    for putaran in range(1, 3):
        for nama_model in DAFTAR_MODEL_AKTIF:
            url = f"https://{host}/v1beta/models/{nama_model}:generateContent?key={API_KEY}"
            req = urllib.request.Request(
                url,
                data=data_bytes,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    hasil = json.loads(resp.read().decode("utf-8"))
                    return hasil["candidates"][0]["content"]["parts"][0]["text"]
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", errors="ignore")
                error_terakhir = f"HTTP {e.code} ({nama_model}): {detail}"
                if e.code in (429, 500, 502, 503, 504):
                    print(f"  [Info] {nama_model} sibuk ({e.code}), beralih jalur...", flush=True)
                    time.sleep(1.5)
                    continue
                elif e.code == 404:
                    continue
                else:
                    raise RuntimeError(error_terakhir)
            except (TimeoutError, socket.timeout, urllib.error.URLError) as e:
                error_terakhir = f"Timeout/Koneksi ({nama_model}): {e}"
                print(f"  [Info] Koneksi ke {nama_model} lambat (timeout), beralih jalur...", flush=True)
                time.sleep(1)
                continue
        time.sleep(2)

    raise RuntimeError(f"Semua jalur model sedang lambat/sibuk sementara. Detail: {error_terakhir}")
