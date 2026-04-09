// GLOBAL VARIABLES
let scene, camera, renderer, garmentMesh, bodyMesh, controls, clock;
let showDetail = false;

const jenisEl = document.getElementById('jenis');
const modelEl = document.getElementById('model');
const formUkuran = document.getElementById('formUkuran');
const hasil = document.getElementById('hasil');

//  UPDATE FORM DINAMIS 
function updateForm() {
  const j = jenisEl.value;
  const models = {
    dress: ['A-Line', 'Mermaid', 'Empire'],
    rok: ['A-Line', 'Mermaid', 'Plisket'],
    blouse: ['Basic', 'Kimono', 'Puff Sleeve']
  };
  modelEl.innerHTML = models[j].map(m => `<option value="${m}">${m}</option>`).join('');

  const forms = {
    dress: `<div class="form-group"><label>LD (Lingkar Dada) cm</label><input id="ld" type="number" autofocus></div>
            <div class="form-group"><label>LP (Lingkar Pinggang) cm</label><input id="lp" type="number"></div>
            <div class="form-group"><label>LB (Lingkar Pinggul) cm</label><input id="lb" type="number"></div>
            <div class="form-group"><label>TP (Tinggi Pinggul) cm</label><input id="tp" type="number"></div>
            <div class="form-group"><label>Panjang Dress cm</label><input id="p" type="number"></div>`,
    rok: `<div class="form-group"><label>LP (Lingkar Pinggang) cm</label><input id="lp" type="number" autofocus></div>
          <div class="form-group"><label>LB (Lingkar Pinggul) cm</label><input id="lb" type="number"></div>
          <div class="form-group"><label>TP (Tinggi Pinggul) cm</label><input id="tp" type="number"></div>
          <div class="form-group"><label>Panjang Rok cm</label><input id="p" type="number"></div>`,
    blouse: `<div class="form-group"><label>LD (Lingkar Dada) cm</label><input id="ld" type="number" autofocus></div>
             <div class="form-group"><label>LBH (Lebar Bahu) cm</label><input id="lbh" type="number"></div>
             <div class="form-group"><label>PL (Panjang Lengan) cm</label><input id="pl" type="number"></div>
             <div class="form-group"><label>LL (Lingkar Lengan) cm</label><input id="ll" type="number"></div>
             <div class="form-group"><label>LP (Lingkar Pinggang) cm</label><input id="lp" type="number"></div>
             <div class="form-group"><label>Panjang Blouse cm</label><input id="p" type="number"></div>`
  };
  formUkuran.innerHTML = forms[j];
}
updateForm();

//  BENTUK BADAN (Y dari bawah ke atas) 
function bodyShape(y, totalPanjang, ld, lp, lb, tp) {
  const t = y / totalPanjang; // 0 = bawah, 1 = atas
  const dadaR = ld / (2 * Math.PI);
  const pinggangR = lp / (2 * Math.PI);
  const pinggulR = lb / (2 * Math.PI);
  const tPinggul = tp / totalPanjang;

  if (t > 0.75) { // area dada
    return dadaR * (0.92 + 0.16 * (1 - t) / 0.25);
  } else if (t > 0.65) { // dada ke pinggang
    return dadaR - (dadaR - pinggangR) * ((0.75 - t) / 0.1);
  } else if (t > tPinggul) { // pinggang ke pinggul
    return pinggangR + (pinggulR - pinggangR) * ((0.65 - t) / (0.65 - tPinggul));
  } else { // pinggul ke bawah
    const prop = (tPinggul - t) / tPinggul;
    return pinggulR * (1 - 0.18 * prop);
  }
}

//  BENTUK PAKAIAN (Y dari bawah ke atas) 
function garmentShape(y, totalPanjang, lp, lb, ld, jenis, model, tp) {
  const t = y / totalPanjang;
  const bodyR = bodyShape(y, totalPanjang, ld, lp, lb, tp);
  const ease = 1.18; // kelonggaran standar

  switch(jenis) {
    case 'dress':
      if (model === 'A-Line') {
        // melebar dari pinggang ke bawah
        if (t < 0.4) return bodyR * ease + 0.08 * totalPanjang * (1 - t);
        else return bodyR * ease;
      }
      if (model === 'Mermaid') {
        // ramping sampai lutut lalu melebar
        if (t > 0.25) return bodyR * ease;
        else return bodyR * ease + 0.12 * totalPanjang * Math.pow(0.25 - t, 1.5);
      }
      // Empire: longgar di dada, lurus bawah
      return bodyR * ease + (t > 0.7 ? 3 : 0);
    
    case 'rok':
      const tPinggul = tp / totalPanjang;
      if (t < tPinggul) return bodyR * ease;
      const flare = model === 'A-Line' ? 0.35 : (model === 'Mermaid' ? 0.45 : 0.3);
      return bodyR * ease + flare * totalPanjang * Math.pow(t - tPinggul, 1.2);
    
    case 'blouse':
      if (model === 'Puff Sleeve') {
        return t > 0.7 ? (ld/(2*Math.PI)) * 1.4 : bodyR * ease * 1.2;
      }
      if (model === 'Kimono') return bodyR * 1.7;
      return bodyR * ease * 1.25;
    
    default:
      return bodyR * ease;
  }
}

//  VOLUME BENDA PUTAR (liter) 
function hitungVolumeBendaPutar(p, ld, lp, lb, tp) {
  const n = 300, dy = p / n;
  let volumeCm3 = 0;
  for (let i = 0; i < n; i++) {
    const y1 = i * dy, y2 = (i+1) * dy;
    const r1 = bodyShape(y1, p, ld, lp, lb, tp);
    const r2 = bodyShape(y2, p, ld, lp, lb, tp);
    const rAvg = (r1 + r2) / 2;
    volumeCm3 += Math.PI * rAvg * rAvg * dy;
  }
  return { totalLiter: (volumeCm3 / 1000).toFixed(2), totalCm3: Math.round(volumeCm3).toLocaleString() };
}

//  PERHITUNGAN KAIN REALISTIS 
function hitungKainIntegral(p, lp, lb, ld, jenis, model, tp) {
  const n = 400;
  const dy = p / n;
  let totalLuasCm2 = 0;
  let maxR = 0;

  for (let i = 0; i < n; i++) {
    const y1 = i * dy;
    const y2 = (i+1) * dy;
    const r1 = garmentShape(y1, p, lp, lb, ld, jenis, model, tp);
    const r2 = garmentShape(y2, p, lp, lb, ld, jenis, model, tp);
    const rAvg = (r1 + r2) / 2;
    const dr = r2 - r1;
    const ds = Math.sqrt(dy*dy + dr*dr);
    const luasPotongan = 2 * Math.PI * rAvg * ds;
    totalLuasCm2 += luasPotongan;
    maxR = Math.max(maxR, rAvg);
  }

  // Konversi cm² → m² (1 m² = 10.000 cm²)
  const totalLuasM2 = totalLuasCm2 / 10000;
  // Lebar kain 115 cm = 1.15 m, +25% safety margin
  let kainMeter = (totalLuasM2 / 1.15) * 1.25;
  kainMeter = Math.ceil(kainMeter * 100) / 100; // pembulatan ke atas 2 desimal

  return {
    total: kainMeter,
    luasCm2: Math.round(totalLuasCm2).toLocaleString(),
    maxRadius: maxR.toFixed(1)
  };
}

//  TAMPILKAN HASIL 
function updateHasil(kainResult, volumeResult, jenis, model, p, ld, lp, lb) {
  hasil.innerHTML = `
    <div style="font-size: 2em; margin-bottom: 30px; text-align: center;">
      🎯 <strong>${jenis.toUpperCase()} ${model}</strong>
    </div>
    <div style="display: flex; gap: 30px; flex-wrap: wrap;">
      <div style="flex: 1; min-width: 280px;">
        <div style="text-align: center; padding: 25px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                    color: white; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
          <h1 style="font-size: 3em; margin: 0;">${kainResult.total} m</h1>
          <div style="font-size: 1.2em; opacity: 0.9;">Kain lebar 115 cm</div>
          <div style="font-size: 0.9em; opacity: 0.8; margin-top: 10px;">+25% safety margin</div>
        </div>
        <div style="margin-top: 20px; padding: 20px; background: rgba(0,212,255,0.1); border-radius: 15px;">
          📦 Volume tubuh: <strong>${volumeResult.totalLiter} liter</strong><br>
          📐 Max radius: <strong>${kainResult.maxRadius} cm</strong><br>
          🧵 Luas permukaan: <strong>${kainResult.luasCm2} cm²</strong>
        </div>
      </div>
      <div style="flex: 1; min-width: 280px;">
        <button id="toggleDetail" onclick="toggleDetail()" 
                style="width: 100%; padding: 15px; background: linear-gradient(45deg, #00d4ff, #0099cc); 
                       color: white; border: none; border-radius: 25px; font-size: 1.1em; cursor: pointer; 
                       box-shadow: 0 8px 25px rgba(0,212,255,0.4); transition: all 0.3s;">
          📊 Detail Perhitungan
        </button>
        <div id="detailContainer" style="display: none; margin-top: 20px; padding: 20px; 
                    background: rgba(0,0,0,0.5); border-radius: 15px; color: #e0e0e0; font-family: monospace;">
          <strong>Rumus:</strong> Luas permukaan benda putar ∫ 2π·r·ds<br>
          <strong>Lebar kain:</strong> 115 cm → ${(kainResult.total / 1.25 * 1.15).toFixed(2)} m² (net)<br>
          <strong>Safety margin:</strong> 25%<br>
          <strong>Max radius:</strong> ${kainResult.maxRadius} cm
        </div>
      </div>
    </div>
  `;
}

function toggleDetail() {
  showDetail = !showDetail;
  const container = document.getElementById('detailContainer');
  const btn = document.getElementById('toggleDetail');
  if (showDetail) {
    container.style.display = 'block';
    btn.innerHTML = '❌ Tutup Detail';
    btn.style.background = 'linear-gradient(45deg, #ff6b6b, #ee5a52)';
  } else {
    container.style.display = 'none';
    btn.innerHTML = '📊 Detail Perhitungan';
    btn.style.background = 'linear-gradient(45deg, #00d4ff, #0099cc)';
  }
}

//  3D PREVIEW (FULLY FIXED) 
function create3DPreview(ld, lp, lb, p, jenis, model, tp) {
  const container = document.getElementById('threeContainer');
  if (!container) return;
  // bersihkan scene lama
  if (scene) {
    while(container.firstChild) container.removeChild(container.firstChild);
  }

  // inisialisasi scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1428);
  scene.fog = new THREE.FogExp2(0x0a1428, 0.003);

  camera = new THREE.PerspectiveCamera(45, container.clientWidth / 650, 0.1, 5000);
  camera.position.set(0, p * 0.7, p * 1.8);
  camera.lookAt(0, p * 0.5, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, 650);
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, p * 0.5, 0);
  controls.autoRotate = false;
  controls.enableZoom = true;

  // pencahayaan
  const ambientLight = new THREE.AmbientLight(0x404060, 0.65);
  scene.add(ambientLight);
  const mainLight = new THREE.DirectionalLight(0xfff5e0, 1.2);
  mainLight.position.set(3, 5, 2);
  mainLight.castShadow = true;
  mainLight.receiveShadow = true;
  mainLight.shadow.mapSize.width = 1024;
  mainLight.shadow.mapSize.height = 1024;
  scene.add(mainLight);
  const backLight = new THREE.PointLight(0x4466cc, 0.5);
  backLight.position.set(-1, p*0.6, -p*0.8);
  scene.add(backLight);
  const fillLight = new THREE.PointLight(0xffaa66, 0.4);
  fillLight.position.set(1.5, p*0.3, 1.2);
  scene.add(fillLight);

  // Body mesh (transparan sebagai referensi)
  const bodyPoints = [];
  for (let i = 0; i <= 120; i++) {
    const y = (i / 120) * p;
    const r = bodyShape(y, p, ld, lp, lb, tp);
    bodyPoints.push(new THREE.Vector2(r, y));
  }
  const bodyGeo = new THREE.LatheGeometry(bodyPoints, 48);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x88aacc, roughness: 0.4, metalness: 0.1, transparent: true, opacity: 0.25 });
  bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = false;
  scene.add(bodyMesh);

  // Garment mesh (warna sesuai jenis)
  const garmentPoints = [];
  for (let i = 0; i <= 120; i++) {
    const y = (i / 120) * p;
    const r = garmentShape(y, p, lp, lb, ld, jenis, model, tp);
    garmentPoints.push(new THREE.Vector2(r, y));
  }
  const garmentGeo = new THREE.LatheGeometry(garmentPoints, 64);
  let garmentColor;
  if (jenis === 'dress') garmentColor = 0xdd66ff;
  else if (jenis === 'rok') garmentColor = 0x66ccff;
  else garmentColor = 0xffaa66;
  const garmentMat = new THREE.MeshStandardMaterial({ color: garmentColor, roughness: 0.3, metalness: 0.05, transparent: true, opacity: 0.85 });
  garmentMesh = new THREE.Mesh(garmentGeo, garmentMat);
  garmentMesh.castShadow = true;
  garmentMesh.receiveShadow = false;
  scene.add(garmentMesh);

  // lantai referensi (grid)
  const gridHelper = new THREE.GridHelper(p * 2.5, 20, 0x88aaff, 0x335588);
  gridHelper.position.y = -0.5;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0.3;
  scene.add(gridHelper);

  // animasi loop
  function animate() {
    requestAnimationFrame(animate);
    controls.update(); // update jika ada interaksi
    renderer.render(scene, camera);
  }
  animate();

  // responsif
  window.addEventListener('resize', () => {
    if (!container) return;
    const width = container.clientWidth;
    const height = 650;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
}

//  MAIN FUNCTION 
function runAI() {
  const jenis = jenisEl.value;
  const model = modelEl.value;

  // baca input dengan fallback default
  const ld = parseFloat(document.getElementById('ld')?.value) || 92;
  const lp = parseFloat(document.getElementById('lp')?.value) || 74;
  const lb = parseFloat(document.getElementById('lb')?.value) || 98;
  const tp = parseFloat(document.getElementById('tp')?.value) || 22;
  let p = parseFloat(document.getElementById('p')?.value) || 90;
  if (p < 50) p = 90; // minimal panjang

  const kainResult = hitungKainIntegral(p, lp, lb, ld, jenis, model, tp);
  const volumeResult = hitungVolumeBendaPutar(p, ld, lp, lb, tp);
  updateHasil(kainResult, volumeResult, jenis, model, p, ld, lp, lb);

  // scroll ke hasil & tampilkan 3D
  document.getElementById('hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(() => create3DPreview(ld, lp, lb, p, jenis, model, tp), 300);
}

//  EVENT LISTENER UNTUK TOMBOL (ASSUMING ADA button id="hitungBtn") 
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('hitungBtn');
  if (btn) btn.addEventListener('click', runAI);
  else console.warn("Tombol dengan id='hitungBtn' tidak ditemukan. Pastikan HTML memiliki <button id='hitungBtn'>Hitung</button>");
});