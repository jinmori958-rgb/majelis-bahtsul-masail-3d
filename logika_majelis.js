async function kirimPertanyaan() {
  const input = document.getElementById("pertanyaan");
  const btn = document.getElementById("btn-kirim");
  const stage = document.getElementById("majelis-stage");
  const box = document.getElementById("chat-box");
  const logBar = document.getElementById("live-notulensi");
  const statusOnline = document.getElementById("status-online");
  const tanya = input.value.trim();
  if (!tanya) return;

  box.innerHTML += `
    <div class="msg-user-wrap">
      <div class="msg-user">${tanya.replace(/</g, "&lt;")}</div>
      <span class="msg-time">Penanya (Mustafti) • ${jamSekarang()}</span>
    </div>
  `;

  const idTyping = "typing-" + Date.now();
  box.innerHTML += `
    <div class="typing-bubble" id="${idTyping}">
      <div class="dots"><span></span><span></span><span></span></div>
      <span id="${idTyping}-text">Memeriksa arsip & merumuskan masalah...</span>
    </div>
  `;

  input.value = "";
  btn.disabled = true;
  statusOnline.innerText = "● Sidang Sedang Berlangsung...";
  stage.style.display = "flex";
  inisialisasi3D();

  document.getElementById("topik-3d-arab").innerText = "جاري صياغة المسألة...";
  sorotBanyakPembicara(["Moderator"]);
  logBar.innerHTML = "🎙️ <b>Moderator:</b> Membacakan persoalan dan memeriksa arsip keputusan...";
  box.scrollTop = box.scrollHeight;

  let musyawarahSerentakAktif = false;

  try {
    const response = await fetch("/tanya_stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pertanyaan: tanya })
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const evt = JSON.parse(line.slice(6));
        const typingText = document.getElementById(idTyping + "-text");

        if (evt.type === "qr_done") {
          document.getElementById("topik-3d-arab").innerText = evt.keywords;
          kirimBanyakGulungan3D([
            ["Moderator", "Hanafi"],
            ["Moderator", "Maliki"],
            ["Moderator", "Syafi'i"],
            ["Moderator", "Hanbali"]
          ]);
          if (typingText) typingText.innerText = "4 Bahits Mazhab menelaah 74 kitab secara serentak...";
          logBar.innerHTML = "🎙️ <b>Moderator:</b> Menyorongkan pokok masalah ke 4 delegasi mazhab secara serentak!";
        }
        else if (evt.type === "progress") {
          if (evt.stage === "bahits") {
            if (!musyawarahSerentakAktif) {
              sorotBanyakPembicara(["Hanafi", "Maliki", "Syafi'i", "Hanbali"]);
              musyawarahSerentakAktif = true;
            }
            if (evt.mazhab) {
              kirimBanyakGulungan3D([[evt.mazhab, "Mujtahid"]]);
              logBar.innerHTML = `📖 <b>Musyawarah 4 Mazhab Aktif:</b> Seluruh delegasi membolak-balik kitab (<b>${evt.mazhab}</b> menyorongkan nash ke pimpinan)...`;
            }
          }
          else if (evt.stage === "mujtahid") {
            musyawarahSerentakAktif = false;
            sorotBanyakPembicara(["Mujtahid"]);
            if (typingText) typingText.innerText = "Mujtahid menguji kaidah tiap mazhab (Anti-Talfiq)...";
            logBar.innerHTML = "⚖️ <b>Mushahhih / Mujtahid:</b> Menguji kemurnian kaidah tiap mazhab (anti-talfiq) & menimbang dalil terkuat...";
          }
          else if (evt.stage === "notulen") {
            kirimBanyakGulungan3D([["Mujtahid", "Notulen"]]);
            sorotBanyakPembicara(["Notulen"]);
            if (typingText) typingText.innerText = "Katib/Notulen menyusun rumusan keputusan fatwa...";
            logBar.innerHTML = "✍️ <b>Katib / Notulen:</b> Menyusun redaksi keputusan fatwa majelis...";
          }
          else if (evt.stage === "appender") {
            if (typingText) typingText.innerText = "Memverifikasi lampiran nash Arab & halaman kitab...";
            logBar.innerHTML = "📎 <b>Sistem Verifikator:</b> Melampirkan teks nash Arab asli beserta jilid dan halaman kitab...";
          }
        }
        else if (evt.type === "final") {
          const elTyping = document.getElementById(idTyping);
          if (elTyping) elTyping.remove();

          sorotBanyakPembicara(["Mujtahid"]);
          targetKamera.pos.set(0, 9.2, 13.2);
          targetKamera.look.set(0, 1.0, -0.4);
          paluAnimasi = 60;
          pembicaraAktifList = [];

          if (evt.dari_arsip) {
            logBar.innerHTML = `⚡ <b>ARSIP DITEMUKAN:</b> Keputusan diambil instan dari arsip sidang (${evt.waktu_arsip}).`;
          } else {
            logBar.innerHTML = "🔨 <b>TOK! TOK! TOK!</b> Keputusan Majelis Bahtsul Masail telah disahkan & diarsipkan.";
          }

          box.innerHTML += formatTeks(evt.jawaban);
          const semuaKartu = box.querySelectorAll(".fatwa-sheet");
          if (semuaKartu.length > 0) {
            semuaKartu[semuaKartu.length - 1].scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        else if (evt.type === "error") {
          const elTyping = document.getElementById(idTyping);
          if (elTyping) elTyping.remove();
          pembicaraAktifList = [];
          logBar.innerHTML = "⚠️ Sidang tertunda sementara.";
          box.innerHTML += `<div class="fatwa-sheet" style="border-top-color:#c62828; color:#b71c1c; padding:14px;"><b>Pesan Sistem:</b> ${evt.error}</div>`;
        }
      }
    }
  } catch (err) {
    const elTyping = document.getElementById(idTyping);
    if (elTyping) elTyping.remove();
    box.innerHTML += `<div class="fatwa-sheet" style="color:red; padding:14px;">Koneksi terputus: ${err}</div>`;
  } finally {
    btn.disabled = false;
    statusOnline.innerText = "● Siap Bersidang (74 Kitab Induk)";
  }
}

async function bukaDaftarArsip() {
  const box = document.getElementById("chat-box");
  const resp = await fetch("/arsip");
  const daftar = await resp.json();
  if (!daftar.length) {
    box.innerHTML += `<div class="msg-welcome"><b>📚 Arsip Sidang Masih Kosong.</b><br>Setiap sidang yang selesai akan otomatis tersimpan di sini agar pertanyaan serupa dapat dijawab dalam sekejap.</div>`;
    box.scrollTop = box.scrollHeight;
    return;
  }
  window._cacheArsip = daftar;
  let tombolHtml = daftar.map((item, idx) => `
    <div style="margin:6px 0;">
      <button class="chip" style="width:100%; text-align:left; border-radius:8px; padding:8px 12px;" onclick="tampilkanDariArsip(${idx})">
        📜 <b>${item.pertanyaan}</b> <span style="opacity:0.75; font-size:0.85em;">(${item.waktu})</span>
      </button>
    </div>
  `).join("");

  box.innerHTML += `
    <div class="msg-welcome">
      <b>📚 Arsip Keputusan Majelis Bahtsul Masail (${daftar.length} Kasus Tersimpan)</b><br>
      <small>Klik salah satu kasus di bawah untuk membuka fatwanya secara instan:</small>
      <div style="margin-top:8px;">${tombolHtml}</div>
    </div>
  `;
  box.scrollTop = box.scrollHeight;
}

function tampilkanDariArsip(idx) {
  const item = window._cacheArsip[idx];
  if (!item) return;
  const box = document.getElementById("chat-box");
  document.getElementById("topik-3d-arab").innerText = item.keywords || "";
  box.innerHTML += formatTeks(item.jawaban);
  const semuaKartu = box.querySelectorAll(".fatwa-sheet");
  if (semuaKartu.length > 0) {
    semuaKartu[semuaKartu.length - 1].scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

window.addEventListener("load", () => {
  inisialisasi3D();
});

window.addEventListener("resize", () => {
  const c = document.getElementById("canvas-3d-container");
  if (renderer && camera && c) {
    camera.aspect = c.clientWidth / c.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(c.clientWidth, c.clientHeight);
  }
});
