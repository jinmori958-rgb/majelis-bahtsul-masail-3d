let karakterMap = {};

function buatLabelTeks(teks, warnaBg = "#0d3b24") {
  const canvas = document.createElement("canvas");
  canvas.width = 340; canvas.height = 84;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = warnaBg;
  ctx.beginPath(); ctx.roundRect(10, 10, 320, 64, 18); ctx.fill();
  ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "#fff8e1"; ctx.font = "bold 25px Segoe UI";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(teks, 170, 44);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  sprite.scale.set(2.3, 0.58, 1);
  return sprite;
}

function buatLenganArtikulasi(matBaju, matClayKulit, sisi, skala) {
  const bahu = new THREE.Group();
  bahu.position.set(sisi * 0.42 * skala, 0.96 * skala, 0.05);

  bahu.add(new THREE.Mesh(new THREE.SphereGeometry(0.11 * skala, 16, 16), matBaju));

  const lenganAtas = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095 * skala, 0.085 * skala, 0.36 * skala, 16),
    matBaju
  );
  lenganAtas.position.y = -0.18 * skala;
  bahu.add(lenganAtas);

  const siku = new THREE.Group();
  siku.position.set(0, -0.36 * skala, 0);
  siku.rotation.x = -1.15;
  siku.rotation.z = -sisi * 0.22;

  const lenganBawah = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085 * skala, 0.075 * skala, 0.36 * skala, 16),
    matBaju
  );
  lenganBawah.position.y = -0.18 * skala;
  siku.add(lenganBawah);

  const tangan = new THREE.Mesh(new THREE.SphereGeometry(0.095 * skala, 16, 16), matClayKulit);
  tangan.position.y = -0.38 * skala;
  siku.add(tangan);

  bahu.add(siku);
  return { bahu, siku, tangan };
}

function buatKarakterPixar(scene, nama, x, z, kitabX, kitabZ, rotY, tipePeran) {
  const grup = new THREE.Group();
  grup.position.set(x, 0, z);
  grup.rotation.y = rotY;

  const matClayKulit = new THREE.MeshStandardMaterial({ color: 0xfdf3e7, roughness: 0.72, metalness: 0.02 });
  const matHitamDoff = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.45 });
  const matEmas = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.45 });

  const kursi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.7, 28),
    new THREE.MeshStandardMaterial({ color: 0x4a2511, roughness: 0.6 })
  );
  kursi.position.y = 0.35;
  kursi.castShadow = true;
  grup.add(kursi);

  const bantal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x7b1fa2, roughness: 0.75 })
  );
  bantal.position.y = 0.75;
  grup.add(bantal);

  const pinggang = new THREE.Group();
  pinggang.position.y = 0.8;
  const skala = tipePeran === "mujtahid" ? 1.12 : 1.0;

  let warnaBaju = 0x1e6b3e;
  if (tipePeran === "moderator") warnaBaju = 0xf8f9fa;
  else if (tipePeran === "mujtahid") warnaBaju = 0x092918;
  else if (tipePeran === "notulen") warnaBaju = 0x265c4b;

  const matBaju = new THREE.MeshStandardMaterial({ color: warnaBaju, roughness: 0.75, metalness: 0.02 });

  const badan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33 * skala, 0.5 * skala, 1.12 * skala, 28),
    matBaju
  );
  badan.position.y = 0.56 * skala;
  badan.castShadow = true;
  pinggang.add(badan);

  if (tipePeran === "moderator") {
    const syal = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.06, 14, 28, Math.PI * 1.25),
      new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.7 })
    );
    syal.rotation.x = Math.PI / 2.2;
    syal.position.y = 1.08;
    pinggang.add(syal);
  } else if (tipePeran === "mujtahid") {
    const rida = new THREE.Mesh(
      new THREE.TorusGeometry(0.37 * skala, 0.085 * skala, 16, 32, Math.PI * 1.45),
      new THREE.MeshStandardMaterial({ color: 0xf7eed7, roughness: 0.7 })
    );
    rida.rotation.x = Math.PI / 2.2;
    rida.position.y = 1.12 * skala;
    pinggang.add(rida);
  } else if (tipePeran === "notulen") {
    const kerah = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.08), matEmas);
    kerah.position.set(0, 0.84, 0.34);
    pinggang.add(kerah);
  }

  const lenganKanan = buatLenganArtikulasi(matBaju, matClayKulit, 1, skala);
  const lenganKiri = buatLenganArtikulasi(matBaju, matClayKulit, -1, skala);
  pinggang.add(lenganKanan.bahu, lenganKiri.bahu);

  const kepalaGrup = new THREE.Group();
  kepalaGrup.position.y = 1.48 * skala;

  const kepala = new THREE.Mesh(new THREE.SphereGeometry(0.39 * skala, 32, 32), matClayKulit);
  kepala.castShadow = true;
  kepalaGrup.add(kepala);

  const mataKiri = new THREE.Mesh(new THREE.SphereGeometry(0.044 * skala, 16, 16), matHitamDoff);
  mataKiri.position.set(-0.115 * skala, 0.02 * skala, 0.372 * skala);

  const mataKanan = new THREE.Mesh(new THREE.SphereGeometry(0.044 * skala, 16, 16), matHitamDoff);
  mataKanan.position.set(0.115 * skala, 0.02 * skala, 0.372 * skala);
  kepalaGrup.add(mataKiri, mataKanan);

  const alisKiri = new THREE.Mesh(new THREE.BoxGeometry(0.115 * skala, 0.03 * skala, 0.03 * skala), matHitamDoff);
  alisKiri.position.set(-0.115 * skala, 0.115 * skala, 0.372 * skala);

  const alisKanan = new THREE.Mesh(new THREE.BoxGeometry(0.115 * skala, 0.03 * skala, 0.03 * skala), matHitamDoff);
  alisKanan.position.set(0.115 * skala, 0.115 * skala, 0.372 * skala);
  kepalaGrup.add(alisKiri, alisKanan);

  if (tipePeran === "moderator" || tipePeran === "notulen") {
    const peci = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * skala, 0.3 * skala, 0.24 * skala, 28),
      matHitamDoff
    );
    peci.position.y = 0.3 * skala;
    kepalaGrup.add(peci);
  } else if (tipePeran === "mujtahid") {
    const matSorban = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const lilit1 = new THREE.Mesh(new THREE.TorusGeometry(0.34 * skala, 0.1 * skala, 16, 32), matSorban);
    lilit1.rotation.x = Math.PI / 2;
    lilit1.position.y = 0.22 * skala;
    const lilit2 = new THREE.Mesh(new THREE.TorusGeometry(0.29 * skala, 0.085 * skala, 16, 32), matSorban);
    lilit2.rotation.x = Math.PI / 2.1;
    lilit2.position.y = 0.31 * skala;
    const mahkota = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * skala, 0.24 * skala, 0.24 * skala, 24), matEmas);
    mahkota.position.y = 0.32 * skala;
    kepalaGrup.add(lilit1, lilit2, mahkota);
  } else {
    const matSorban = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.65 });
    const peciPutih = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.22, 24), matSorban);
    peciPutih.position.y = 0.29;
    const lilitan = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.08, 14, 28), matSorban);
    lilitan.rotation.x = Math.PI / 2;
    lilitan.position.y = 0.22;
    kepalaGrup.add(peciPutih, lilitan);
  }

  pinggang.add(kepalaGrup);
  grup.add(pinggang);

  // Kitab Kuning dengan Lembaran Halaman yang Bisa Dibolak-Balik
  const kitabGrup = new THREE.Group();
  kitabGrup.position.set(kitabX, 1.34, kitabZ);
  kitabGrup.rotation.y = rotY;

  const matKertas = new THREE.MeshStandardMaterial({ color: 0xfcf3cf, roughness: 0.72 });
  const matHalamanAktif = new THREE.MeshStandardMaterial({ color: 0xfffdf2, roughness: 0.6, side: THREE.DoubleSide });

  const sampul = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.04, 0.68),
    new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.5 })
  );

  const halKiri = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.07, 0.6), matKertas);
  halKiri.position.set(-0.21, 0.055, 0);
  halKiri.rotation.z = 0.06;

  const halKanan = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.07, 0.6), matKertas);
  halKanan.position.set(0.21, 0.055, 0);
  halKanan.rotation.z = -0.06;

  const engselHalaman = new THREE.Group();
  engselHalaman.position.set(0, 0.095, 0);

  const lembarKertas = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.58), matHalamanAktif);
  lembarKertas.rotation.x = -Math.PI / 2;
  lembarKertas.position.set(0.195, 0, 0);
  engselHalaman.add(lembarKertas);

  kitabGrup.add(sampul, halKiri, halKanan, engselHalaman);
  scene.add(kitabGrup);

  const label = buatLabelTeks(nama, tipePeran === "mujtahid" ? "#1b5e20" : "#0d3b24");
  label.position.set(0, 3.05, 0);
  grup.add(label);

  scene.add(grup);
  karakterMap[nama] = {
    grup, pinggang, kepalaGrup, alisKiri, alisKanan,
    bahuKanan: lenganKanan.bahu, sikuKanan: lenganKanan.siku,
    bahuKiri: lenganKiri.bahu, sikuKiri: lenganKiri.siku,
    kitabGrup, engselHalaman,
    pos: new THREE.Vector3(x, 1.6, z),
    mejaPos: new THREE.Vector3(kitabX, 1.35, kitabZ),
    dorongTimer: 0
  };
}
