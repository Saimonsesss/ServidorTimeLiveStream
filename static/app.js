// -------- refs -------- 
const resetBtn = document.getElementById('resetBtn');
const heroVideo = document.getElementById('heroVideo');
const pilotsEl = document.getElementById('pilots');
const clockEl = document.getElementById('clock');

// Panel rotativo
const tilesTitle = document.getElementById('tilesTitle');
const tilesGrid = document.getElementById('tiles');
const dots = document.getElementById('dots');

// Orden y etiquetas
const ORDER = ["Butacas", "Cockpit", "Formula VR"];
let carouselIx = 0;

// Íconos por categoría (ajusta rutas según tus archivos en /static/)
const ICONS = {
  "Butacas": "static/incons/Butaca.svg",
  "Cockpit": "static/incons/Cockpit.svg",
  "Formula VR": "static/incons/Formula VR.svg"
};

// ================== Normalizador de pistas ==================
// Alias conocidos -> nombre bonito. Agrega los tuyos aquí.
const TRACK_MAP = {
  "ks_red_bull_ring": "Red Bull Ring",
  "red_bull_ring": "Red Bull Ring",
  "ks_silverstone": "Silverstone",
  "silverstone": "Silverstone",
  "ks_monza": "Monza",
  "monza": "Monza",
  "mugello": "Mugello",
};

function cleanTrackName(raw) {
  if (!raw) return "-";
  // Si viene "pista — layout_xx", nos quedamos con la parte izquierda
  const left = String(raw).split("—")[0].trim();

  const key1 = left.toLowerCase();
  const key2 = key1.replace(/^ks_/, "");

  if (TRACK_MAP[left]) return TRACK_MAP[left];
  if (TRACK_MAP[key1]) return TRACK_MAP[key1];
  if (TRACK_MAP[key2]) return TRACK_MAP[key2];

  // Fallback: quita "ks_" y guiones bajos, y Title Case
  const pretty = left.replace(/^ks_/i, "").replace(/_/g, " ").trim();
  return pretty.replace(/\b\w/g, c => c.toUpperCase());
}

// ================== IDs fijos en tarjetas ==================
// 👉 Reemplaza estos textos por tus IDs EXACTOS del config.ini
const FIXED_SLOTS = {
  "Butacas": [
    "SRC Butaca 1",
    "SRC Butaca Shaker",
    "SRC Butaca 2"
  ],
  "Cockpit": [
    "SF Cockpit 02",
    "AMR Cockpit 03",
    "RB Cockpit 04",
    "SF Cockpit 05"
  ],
  "Formula VR": [
    "SF Formula VR 01"
  ]
};

// Normalizador de clave para indexar por id
const keyId = s => String(s || "").trim().toLowerCase();

// Crea un índice { idNormalizado -> filaState }
function indexLiveById(rows) {
  const map = {};
  (rows || []).forEach(r => {
    const id = r?.id ?? r?.nombre ?? r?.simulador;
    const k = keyId(id);
    if (k) map[k] = r;
  });
  return map;
}

// Conteo de pilotos únicos en vivo
function countLive(rows) {
  const ids = new Set();
  (rows || []).forEach(r => {
    const id = String(r?.id ?? r?.nombre ?? r?.simulador ?? '').trim();
    if (id) ids.add(id);
  });
  return ids.size;
}

// -------- util --------
async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(res.statusText);
  return res.json();
}
const fmt = s => (s === null || s === undefined || s === "") ? "-" : s;

// -------- reloj --------
function tickClock() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  if (clockEl) clockEl.textContent = `${hh}:${mm}:${ss}`;
}
tickClock();
setInterval(tickClock, 1000);

// -------- data live + records + pista --------
let stateRows = [];
let recordsAll = { "Butacas": [], "Cockpit": [], "Formula VR": [] };
// pista global (de /track), usada como respaldo si la fila no trae pista
let currentTrackText = "-";

function canonCatFromName(s) {
  if (!s) return null;
  const v = s.toLowerCase();
  if (v.includes("butaca")) return "Butacas";
  if (v.includes("cockpit") || v.includes("cocpit") || v.includes("rig")) return "Cockpit";
  if (v.includes("formula") || v.includes("vr")) return "Formula VR";
  return null;
}

async function refreshAll() {
  try {
    const [state, recs, track] = await Promise.all([
      getJSON('/state'),
      getJSON('/records/all'),
      getJSON('/track')
    ]);
    stateRows = Array.isArray(state) ? state : [];

    // normaliza claves del backend
    recordsAll = {
      "Butacas": recs["Butacas"] || [],
      "Cockpit": recs["Cockpit"] || recs["Cocpit"] || [],
      "Formula VR": recs["Formula VR"] || recs["F1 VR"] || []
    };

    // pista global (display = "pista — layout") → nombre amigable
    const display = track?.display || track?.pista || track?.layout || "-";
    currentTrackText = cleanTrackName(display);

    const liveCount = countLive(stateRows);
    if (pilotsEl) pilotsEl.textContent = `Pilotos en pista: ${liveCount}`;

    renderTiles();            // panel derecho
    renderTop3Tables();       // 3 tablas de abajo
  } catch (e) {
    // silencio
  }
}
refreshAll();
setInterval(refreshAll, 1000);

function renderTiles() {
  // Índice por ID para buscar rápido cada simulador
  const byId = indexLiveById(stateRows);

  // Categoría actual del carrusel
  const cat = ORDER[carouselIx];
  tilesTitle.textContent = cat.toUpperCase();

  // Ajuste de clases para grid
  tilesGrid.className = 'tilesGrid' + (cat === 'Cockpit' ? ' cockpit' : (cat === 'Formula VR' ? ' f1vr' : ''));

  // IDs esperados para esta categoría (anclaje fijo)
  const fixed = FIXED_SLOTS[cat] || [];
  const fallbackCount = (cat === "Butacas") ? 3 : (cat === "Cockpit" ? 4 : 1);

  const iconSrc = ICONS[cat] || "static/Logo.svg";
  tilesGrid.innerHTML = '';

  const total = fixed.length || fallbackCount;
  for (let i = 0; i < total; i++) {
    const fixedId = fixed[i] || null;
    const row = fixedId ? byId[keyId(fixedId)] : null;
    const isActive = !!row;               // <- SOLO activo si existe fila en vivo

    const name  = fixedId || row?.id || row?.nombre || row?.simulador || 'N/A';
    const track = isActive ? cleanTrackName(row?.pista || row?.track || '') : '-';  // <- sin fallback global
    const best  = isActive ? (row?.mejor_vuelta || '-') : '-';

    const el = document.createElement('div');
    el.className = 'tile' + (isActive ? '' : ' off');  // <- atenuamos si no está activo
    el.innerHTML = `
      <img class="tile-icon" src="${iconSrc}" alt="">
      <div class="name">${name}</div>
      <div class="track">${track}</div>
      <div class="best">${best}</div>
      <div class="label">Mejor vuelta</div>
    `;
    tilesGrid.appendChild(el);
  }

  // dots
  [...dots.querySelectorAll('.dot')].forEach((b, i) => {
    b.classList.toggle('active', i === carouselIx);
  });
}

// rotación automática cada 15s
let rotTimer = setInterval(nextCat, 15000);
function nextCat() {
  carouselIx = (carouselIx + 1) % ORDER.length;
  renderTiles();
}
dots.addEventListener('click', (e) => {
  const i = e.target?.dataset?.i;
  if (typeof i === 'undefined') return;
  carouselIx = Number(i);
  renderTiles();
  clearInterval(rotTimer);
  rotTimer = setInterval(nextCat, 15000);
});

// -------- tablas top3 --------
function renderTop3Tables() {
  const map = {
    "Butacas": document.getElementById('t-butaca'),
    "Cockpit": document.getElementById('t-cockpit'),
    "Formula VR": document.getElementById('t-formula')
  };
  for (const cat of ORDER) {
    const body = map[cat];
    if (!body) continue;
    body.innerHTML = '';
    const rows = (recordsAll[cat] || []).slice(0, 3);
    if (!rows.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td colspan="3" style="color:#7b8a9a">Sin tiempos aún</td>`;
      body.appendChild(tr);
      continue;
    }
    rows.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${fmt(r.nombre)}</td>
        <td>${fmt(r.mejor_vuelta)}</td>
        <td>${cleanTrackName(r.pista)}</td>
      `;
      body.appendChild(tr);
    });
  }
}

// -------- reset (logo) --------
if (resetBtn) {
  resetBtn.addEventListener('click', async () => {
    try { await fetch('/reset', { method: 'POST' }); } finally { refreshAll(); }
  });
}

// -------- playlist de videos en /static/videos --------
let playlist = [];
let px = 0;

async function loadPlaylist() {
  try {
    const data = await getJSON('/api/videos/list');
    playlist = data.videos || [];
    px = 0;
    if (!playlist.length) {
      heroVideo.removeAttribute('src');
      return;
    }
    playCurrent();
  } catch (e) {
    // silencio
  }
}
function playCurrent() {
  if (!playlist.length) return;
  heroVideo.src = playlist[px];
  heroVideo.load();
  heroVideo.play().catch(() => { /* espera interacción */ });
}
function nextVideo() {
  if (!playlist.length) return;
  px = (px + 1) % playlist.length;
  playCurrent();
}
if (heroVideo) {
  heroVideo.addEventListener('ended', nextVideo);
  heroVideo.addEventListener('loadeddata', () => heroVideo.play().catch(() => { }));
}

// desmutear en primera interacción (para que el sonido funcione)
function enableSoundOnce() {
  try {
    heroVideo.muted = false;
    heroVideo.volume = 1;
    heroVideo.play().catch(() => { });
  } catch { }
  document.removeEventListener('click', enableSoundOnce);
  document.removeEventListener('touchstart', enableSoundOnce);
  document.removeEventListener('pointerdown', enableSoundOnce);
  document.removeEventListener('keydown', keyHandler);
}
function keyHandler(e) {
  if (e.code === 'Space' || e.code === 'Enter') enableSoundOnce();
}
document.addEventListener('click', enableSoundOnce, { once: true });
document.addEventListener('touchstart', enableSoundOnce, { once: true, passive: true });
document.addEventListener('pointerdown', enableSoundOnce, { once: true });
document.addEventListener('keydown', keyHandler, { once: true });

// boot
loadPlaylist();

// año en el footer (solo si lo usas)
const yEl = document.getElementById('year');
if (yEl) yEl.textContent = new Date().getFullYear();
