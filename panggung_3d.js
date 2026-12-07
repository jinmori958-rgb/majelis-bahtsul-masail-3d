let scene, camera, renderer, controls, spotLight, paluMesh, partikelEmas;
let pembicaraAktifList = [];
let multiScrolls = [];
let targetKamera = { pos: new THREE.Vector3(0, 9.2, 13.2), look: new THREE.Vector3(0, 1.0, -0.4) };
let paluAnimasi = 0;
let sceneSiap = false;

function inisialisasi3D() {
  if (sceneSiap) return;
  const container = document.getElementById("canvas-3d-container");
  const w = container.clientWidth || 960;
  const h = container.clientHeight || 550;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x071e12, 0.018);

  camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
  camera.position.set(0, 9.2, 13.2);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = 5.5;
  controls.maxDistance = 19;

  scene.add(new THREE.HemisphereLight(0xe8f5e9, 0x21150c, 0.85));

  const keyLight = new THREE.DirectionalLight(0xfff5db, 1.15);
  keyLight.position.set(6, 13, 9);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffd54f, 0.9);
  rimLight.position.set(0, 8, -11);
  scene.add(rimLight);

  spotLight = new THREE.SpotLight(0xffe082, 2.6, 26, Math.PI / 4, 0.5);
  spotLight.position.set(0, 10, 0);
  scene.add(spotLight);
  scene.add(spotLight.target);

  const lantai = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.2, 14.5),
    new THREE.MeshStandardMaterial({ color: 0x0c3d24, roughness: 0.9 })
  );
  lantai.position.y = -0.1;
  lantai.receiveShadow = true;
  scene.add(lantai);

  const bingkaiLantai = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 0.16, 14.8),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.5, roughness: 0.35 })
  );
  bingkaiLantai.position.y = -0.11;
  scene.add(bingkaiLantai);

  const meja = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.24, 6.8),
    new THREE.MeshStandardMaterial({ color: 0x5e2e12, roughness: 0.35, metalness: 0.06 })
  );
  meja.position.set(0, 1.18, 0);
  meja.receiveShadow = true;
  scene.add(meja);

  const lisMeja = new THREE.Mesh(
    new THREE.BoxGeometry(4.52, 0.18, 6.92),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.5, roughness: 0.35 })
  );
  lisMeja.position.set(0, 1.15, 0);
  scene.add(lisMeja);

  [-2.2, 2.2].forEach(zPos => {
    const kaki = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.15, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3b1c0a, roughness: 0.5 })
    );
    kaki.position.set(0, 0.58, zPos);
    scene.add(kaki);
  });

  const partGeo = new THREE.BufferGeometry();
  const partPos = new Float32Array(360);
  for (let i = 0; i < 360; i++) partPos[i] = (Math.random() - 0.5) * 14;
  partGeo.setAttribute("position", new THREE.BufferAttribute(partPos, 3));
  partikelEmas = new THREE.Points(partGeo, new THREE.PointsMaterial({ color: 0xffe082, size: 0.07, transparent: true, opacity: 0.65 }));
  scene.add(partikelEmas);

  // 3 Pimpinan di Ujung Utara Meja
  buatKarakterPixar(scene, "Moderator", -1.5, -4.65, -1.5, -2.6, 0, "moderator");
  buatKarakterPixar(scene, "Mujtahid",   0.0, -4.75,  0.0, -2.6, 0, "mujtahid");
  buatKarakterPixar(scene, "Notulen",    1.5, -4.65,  1.5, -2.6, 0, "notulen");

  paluMesh = new THREE.Group();
  const gagang = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.5 }));
  gagang.rotation.z = Math.PI / 2;
  const kepalaPalu = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.32), new THREE.MeshStandardMaterial({ color: 0x3e200d }));
  kepalaPalu.position.x = -0.26;
  paluMesh.add(gagang, kepalaPalu);
  paluMesh.position.set(0.55, 1.36, -2.25);
  scene.add(paluMesh);

  // 2 Delegasi Sisi Kiri & 2 Delegasi Sisi Kanan
  buatKarakterPixar(scene, "Hanafi", -3.2, -1.1, -1.65, -1.1,  Math.PI / 2, "mazhab");
  buatKarakterPixar(scene, "Maliki", -3.2,  1.7, -1.65,  1.7,  Math.PI / 2, "mazhab");
  buatKarakterPixar(scene, "Syafi'i", 3.2, -1.1,  1.65, -1.1, -Math.PI / 2, "mazhab");
  buatKarakterPixar(scene, "Hanbali", 3.2,  1.7,  1.65,  1.7, -Math.PI / 2, "mazhab");

  sceneSiap = true;
  loopAnimasi3D();
}

// Menyorongkan berkas lembaran naskah dengan santun tepat di atas permukaan meja (tanpa melayang/melempar)
function kirimBanyakGulungan3D(pasanganList) {
  pasanganList.forEach(([dariNama, keNama], idx) => {
    const asal = karakterMap[dariNama];
    const tujuan = karakterMap[keNama];
    if (!asal || !tujuan) return;

    // Picu gerakan tangan pengirim mengulur ke depan menyorongkan berkas
    asal.dorongTimer = 45;

    // Berkas naskah/lembaran fatwa datar berbingkai emas yang meluncur di atas permukaan meja
    const berkasGrup = new THREE.Group();
    const kertas = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.03, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xfffdf2, emissive: 0xd4af37, emissiveIntensity: 0.45, roughness: 0.5 })
    );
    const pitaEmas = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.035, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6, roughness: 0.3 })
    );
    berkasGrup.add(kertas, pitaEmas);
    scene.add(berkasGrup);

    // Titik awal & akhir berada tepat di permukaan meja (y = 1.33)
    const titikAwal = new THREE.Vector3(asal.mejaPos.x, 1.33, asal.mejaPos.z);
    const titikTujuan = new THREE.Vector3(tujuan.mejaPos.x, 1.33, tujuan.mejaPos.z);

    multiScrolls.push({
      mesh: berkasGrup,
      start: titikAwal,
      end: titikTujuan,
      t: -idx * 0.14
    });
  });
}

function sorotBanyakPembicara(daftarNama) {
  pembicaraAktifList = daftarNama;
  if (daftarNama.length === 1) {
    const k = karakterMap[daftarNama[0]];
    if (k) {
      spotLight.target.position.set(k.pos.x, 1.0, k.pos.z);
      targetKamera.look.set(k.pos.x * 0.25, 1.0, k.pos.z * 0.25);
      targetKamera.pos.set(k.pos.x * 0.4, 9.0, 13.0);
    }
  } else {
    spotLight.target.position.set(0, 1.2, 0.3);
    targetKamera.look.set(0, 1.1, -0.2);
    targetKamera.pos.set(0, 9.4, 13.4);
  }
}

function loopAnimasi3D() {
  requestAnimationFrame(loopAnimasi3D);
  const t = Date.now() * 0.005;

  if (partikelEmas) partikelEmas.rotation.y += 0.001;

  Object.entries(karakterMap).forEach(([nama, obj], idx) => {
    const fase = idx * 1.1;

    // Jika sedang menyorongkan berkas di atas meja, tampilkan gestur mengulurkan tangan sopan
    if (obj.dorongTimer > 0) {
      obj.dorongTimer--;
      const ayun = Math.sin((obj.dorongTimer / 45) * Math.PI);
      obj.pinggang.rotation.x = 0.24 * ayun;
      obj.bahuKanan.rotation.x = -0.75 * ayun;
      obj.sikuKanan.rotation.x = -0.45;
      obj.bahuKiri.rotation.x = -0.35 * ayun;
    } else if (pembicaraAktifList.includes(nama)) {
      obj.pinggang.rotation.x = 0.22 + Math.sin(t * 1.6 + fase) * 0.04;
      obj.pinggang.position.y = 0.8 + Math.abs(Math.sin(t * 1.8 + fase)) * 0.05;

      obj.kepalaGrup.rotation.x = 0.22;
      obj.kepalaGrup.rotation.y = Math.sin(t * 2.2 + fase) * 0.22;

      obj.alisKiri.position.y = 0.115 + Math.sin(t * 3.0 + fase) * 0.018;
      obj.alisKanan.position.y = 0.115 + Math.sin(t * 3.0 + fase) * 0.018;

      const siklusBalik = (t * 1.6 + fase) % (Math.PI * 2);
      const progresBalik = Math.min(1, siklusBalik / Math.PI);

      obj.bahuKiri.rotation.x = -0.48;
      obj.sikuKiri.rotation.x = -1.05;
      obj.bahuKiri.rotation.y = -0.15;

      obj.bahuKanan.rotation.x = -0.52 - Math.sin(progresBalik * Math.PI) * 0.18;
      obj.sikuKanan.rotation.x = -1.02 - Math.sin(progresBalik * Math.PI) * 0.25;
      obj.bahuKanan.rotation.y = 0.25 - progresBalik * 0.55;

      obj.engselHalaman.rotation.z = progresBalik * Math.PI;
    } else {
      obj.pinggang.rotation.x = Math.sin(t * 0.7 + fase) * 0.02;
      obj.pinggang.position.y = 0.8 + Math.sin(t * 0.7 + fase) * 0.015;
      obj.kepalaGrup.rotation.set(0, Math.sin(t * 0.4 + fase) * 0.05, 0);
      obj.alisKiri.position.y = 0.115;
      obj.alisKanan.position.y = 0.115;
      obj.bahuKanan.rotation.set(0, 0, 0);
      obj.sikuKanan.rotation.x = -1.05;
      obj.bahuKiri.rotation.set(0, 0, 0);
      obj.sikuKiri.rotation.x = -1.05;
      obj.engselHalaman.rotation.z = 0;
    }
  });

  // Animasi berkas meluncur datar (sliding) di atas permukaan meja kayu (y = 1.33 tetap)
  for (let i = multiScrolls.length - 1; i >= 0; i--) {
    const s = multiScrolls[i];
    s.t += 0.018; // Kecepatan sorongan lembut & anggun
    if (s.t < 0) continue;
    if (s.t >= 1) {
      scene.remove(s.mesh);
      multiScrolls.splice(i, 1);
    } else {
      // Kurva halus (ease-in-out) di permukaan meja
      const ease = s.t < 0.5 ? 2 * s.t * s.t : 1 - Math.pow(-2 * s.t + 2, 2) / 2;
      s.mesh.position.lerpVectors(s.start, s.end, ease);
      s.mesh.position.y = 1.33; // Tetap menempel sopan di atas permukaan meja!
    }
  }

  if (paluAnimasi > 0) {
    paluMesh.rotation.z = Math.sin(paluAnimasi * 0.35) * 0.75;
    paluAnimasi--;
  } else {
    paluMesh.rotation.z = 0;
  }

  camera.position.lerp(targetKamera.pos, 0.035);
  controls.target.lerp(targetKamera.look, 0.05);
  controls.update();
  renderer.render(scene, camera);
}
