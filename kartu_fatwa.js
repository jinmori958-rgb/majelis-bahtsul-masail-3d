let hitungKartu = 0;

function jamSekarang() {
  const d = new Date();
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
}

function cekEnter(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    kirimPertanyaan();
  }
}

function pilihContoh(teks) {
  const input = document.getElementById("pertanyaan");
  if (input) {
    input.value = teks;
    input.focus();
  }
}

function bersihkanChat() {
  const box = document.getElementById("chat-box");
  if (box) {
    box.innerHTML = `
      <div class="msg-welcome">
        <b>Sesi Sidang Baru Dibuka.</b><br>
        Silakan ajukan pertanyaan fikih Anda berikutnya untuk dibedah oleh tim 4 Bahits Mazhab, Mujtahid (Anti-Talfiq), dan Notulen.
      </div>
    `;
  }
}

function salinFatwa(idKartu, btnEl) {
  const kartu = document.getElementById(idKartu);
  const teksMentah = (kartu.getAttribute("data-raw") || kartu.innerText).replace(/\[\[BAGIAN_[A-Z]+\]\]/g, "");
  navigator.clipboard.writeText(teksMentah);
  btnEl.innerText = "Tersalin ✓";
  setTimeout(() => { btnEl.innerText = "📋 Salin"; }, 2000);
}

function unduhFatwa(idKartu) {
  const kartu = document.getElementById(idKartu);
  const teksMentah = (kartu.getAttribute("data-raw") || kartu.innerText).replace(/\[\[BAGIAN_[A-Z]+\]\]/g, "");
  const blob = new Blob([teksMentah], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Keputusan_Bahtsul_Masail_${Date.now()}.txt`;
  a.click();
}

function gantiTab(idKartu, namaTab, btnEl) {
  const kartu = document.getElementById(idKartu);
  kartu.querySelectorAll(".rail-btn").forEach(b => b.classList.remove("active"));
  kartu.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
  btnEl.classList.add("active");
  kartu.querySelector(`.tab-panel[data-tab="${namaTab}"]`).classList.add("active");
}

function konversiMarkdown(md) {
  if (!md || !md.trim()) {
    return "<i>Tidak ada rincian khusus pada bagian ini.</i>";
  }
  return md
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/&lt;div dir='rtl'.*?&gt;([\s\S]*?)&lt;\/div&gt;/g, "<div class='arab'>$1</div>")
    .replace(/### (.*)/g, "<h3>$1</h3>")
    .replace(/#### (.*)/g, "<h4>$1</h4>")
    .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.*?)\*/g, "<i>$1</i>")
    .replace(/`(.*?)`/g, "<span class='ref-tag'>📚 $1</span>")
    .replace(/^\s*[\-\*]\s+(.*)$/gm, "<li>$1</li>")
    .replace(/\n{2,}/g, "<br><br>")
    .replace(/\n/g, "<br>");
}

function ambilBagianTag(teks, namaTag, daftarTagBerikutnya) {
  const idxMulai = teks.indexOf(namaTag);
  if (idxMulai === -1) return "";
  const awalKonten = idxMulai + namaTag.length;

  let idxAkhir = teks.length;
  for (const tagLain of daftarTagBerikutnya) {
    const pos = teks.indexOf(tagLain, awalKonten);
    if (pos !== -1 && pos < idxAkhir) {
      idxAkhir = pos;
    }
  }
  return teks.slice(awalKonten, idxAkhir).trim();
}

function formatTeks(teks) {
  hitungKartu++;
  const idKartu = "fatwa-card-" + hitungKartu;

  let babFatwa = ambilBagianTag(teks, "[[BAGIAN_FATWA]]", ["[[BAGIAN_MAZHAB]]", "[[BAGIAN_KAIDAH]]", "[[BAGIAN_NASH]]"]);
  let babMazhab = ambilBagianTag(teks, "[[BAGIAN_MAZHAB]]", ["[[BAGIAN_KAIDAH]]", "[[BAGIAN_NASH]]"]);
  let babKaidah = ambilBagianTag(teks, "[[BAGIAN_KAIDAH]]", ["[[BAGIAN_NASH]]"]);
  let babNash = ambilBagianTag(teks, "[[BAGIAN_NASH]]", []);

  // Cadangan otomatis jika jawaban lama tidak memiliki tag [[BAGIAN_...]]
  if (!babFatwa && !babMazhab) {
    babFatwa = teks;
  }

  const div = document.createElement("div");
  div.className = "fatwa-sheet";
  div.id = idKartu;
  div.setAttribute("data-raw", teks);

  div.innerHTML = `
    <div class="fatwa-header">
      <span class="fatwa-badge">📜 KEPUTUSAN MAJELIS BAHTSUL MASAIL</span>
      <div class="action-btns">
        <button class="btn-mini" onclick="salinFatwa('${idKartu}', this)">📋 Salin</button>
        <button class="btn-mini" onclick="unduhFatwa('${idKartu}')">⬇ Unduh</button>
      </div>
    </div>

    <div class="fatwa-body-split">
      <div class="vertical-rail">
        <button class="rail-btn active" onclick="gantiTab('${idKartu}', 'fatwa', this)">
          <span class="rail-icon">📌</span>
          <span class="rail-label">Fatwa</span>
        </button>
        <button class="rail-btn" onclick="gantiTab('${idKartu}', 'mazhab', this)">
          <span class="rail-icon">⚖️</span>
          <span class="rail-label">4 Mazhab</span>
        </button>
        <button class="rail-btn" onclick="gantiTab('${idKartu}', 'kaidah', this)">
          <span class="rail-icon">🔍</span>
          <span class="rail-label">Kaidah</span>
        </button>
        <button class="rail-btn" onclick="gantiTab('${idKartu}', 'nash', this)">
          <span class="rail-icon">📖</span>
          <span class="rail-label">Nash</span>
        </button>
      </div>

      <div class="fatwa-content-pane">
        <div class="tab-panel active" data-tab="fatwa">${konversiMarkdown(babFatwa)}</div>
        <div class="tab-panel" data-tab="mazhab">${konversiMarkdown(babMazhab)}</div>
        <div class="tab-panel" data-tab="kaidah">${konversiMarkdown(babKaidah)}</div>
        <div class="tab-panel" data-tab="nash">${konversiMarkdown(babNash)}</div>
      </div>
    </div>
  `;

  return div.outerHTML;
}

