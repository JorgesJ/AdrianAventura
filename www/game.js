'use strict';
/* =========================================================
   Adrian en PortAventura — juego HTML5 (iOS / Android / PC)
   Todo el arte se dibuja por código (sin imágenes externas).
   ========================================================= */
(() => {
const $ = s => document.querySelector(s);
const cv = $('#game'), ctx = cv.getContext('2d');
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.random() * a.length | 0];
const smooth = t => t * t * (3 - 2 * t);
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- drawing helpers ---------- */
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); c.fill(); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
function rrPath(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function rr(c, x, y, w, h, r) { rrPath(c, x, y, w, h, r); c.fill(); }
function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }
function bump(u, cc, w) { const z = (u - cc) / w; return Math.exp(-z * z); }
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function text(c, s, x, y, size, col, align = 'center', weight = 800) { c.font = `${weight} ${size}px ui-rounded, "Segoe UI", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }
function outlinedText(c, s, x, y, size, col, stroke = '#000') { c.font = `900 ${size}px ui-rounded, "Segoe UI", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = size / 6; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
function emoji(c, e, x, y, size) { c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(e, x, y); }

/* ---------- screen ---------- */
let VW = 0, VH = 0, DPR = 1, ZOOM = 1, BASE_ZOOM = 1, UZ = 1; // UZ = zoom con dos dedos
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth; VH = window.innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  BASE_ZOOM = clamp(Math.min(VW, VH) / 430, 0.8, 1.6);
  ZOOM = BASE_ZOOM * UZ;
}
window.addEventListener('resize', resize); resize();

/* =========================================================
   MUNDO
   ========================================================= */
const WW = 3200, WH = 2600, CX = 1600, CY = 1300, FY = 0.78;
const P = (a, d) => ({ x: CX + Math.cos(a * Math.PI / 180) * d, y: CY + Math.sin(a * Math.PI / 180) * d * FY });
const LAKE = { rx: 380, ry: 380 * FY };
const RIN = 560, ROUT = 1050;
const CONNECT = [5, 55, 125, 185, 245, 285];

const ZONES = [
  { id: 'mex', name: 'México', a0: 5, a1: 55, ground: '#e7c189', g2: '#d9ad6f', trees: ['cactus', 'cactus', 'palm'], sky: ['#62b6f0', '#fde2a7'], emoji: '🌵' },
  { id: 'med', name: 'Mediterrània', a0: 55, a1: 125, ground: '#efe1c0', g2: '#e3d0a6', trees: ['palm', 'pine', 'round'], sky: ['#4fb0f2', '#d9f2ff'], emoji: '⛵' },
  { id: 'pol', name: 'Polynesia', a0: 125, a1: 185, ground: '#7cc46a', g2: '#68b357', trees: ['palm', 'palm', 'round'], sky: ['#3fb7e6', '#d6fff4'], emoji: '🌺' },
  { id: 'chi', name: 'China', a0: 185, a1: 245, ground: '#b0cf93', g2: '#9cbf7e', trees: ['bamboo', 'sakura', 'pine'], sky: ['#78b7e8', '#ffe9ef'], emoji: '🏮' },
  { id: 'ses', name: 'SésamoAventura', a0: 245, a1: 285, ground: '#a6de8e', g2: '#93d27a', trees: ['round', 'round', 'sakura'], sky: ['#5cc2ff', '#fff8c9'], emoji: '🎈' },
  { id: 'fw', name: 'Far West', a0: 285, a1: 365, ground: '#dab486', g2: '#c9a070', trees: ['cactus', 'pine', 'pine'], sky: ['#6aaee6', '#ffd9a8'], emoji: '🤠' },
];
const ZONE = {}; ZONES.forEach(z => ZONE[z.id] = z);
function angOf(x, y) { let a = Math.atan2((y - CY) / FY, x - CX) * 180 / Math.PI; while (a < 5) a += 360; while (a >= 365) a -= 360; return a; }
function zoneAt(x, y) { const a = angOf(x, y); return ZONES.find(z => a >= z.a0 && a < z.a1) || ZONES[1]; }

/* ---------- Lugares: atracciones, restaurantes, servicios ----------
   Alturas aproximadas (pueden cambiar en el parque real).
   min = altura mínima solo · minA = altura mínima acompañado de un adulto */
const M = (n, e, p, f, dr, j) => ({ n, e, p, f, dr, j });
const PLACES = [
  // ---- CHINA
  { id: 'shambhala', type: 'ride', name: 'Shambhala', zone: 'chi', a: 230, d: 1320, r: 130, look: 'hyper', track: '#2f6fc0', sup: '#eef2f7', pad: '#cdd6bd', min: 1.40, minA: 1.40, pop: 5, int: 5, emoji: '🏔️', kmh: 134, desc: 'Hiper montaña rusa de 76 metros de altura y 134 km/h. ¡De las más altas de Europa!' },
  { id: 'dragonkhan', type: 'ride', name: 'Dragon Khan', zone: 'chi', a: 200, d: 1300, r: 125, look: 'loops', track: '#d62828', sup: '#f2c14e', pad: '#d8cfb0', min: 1.40, minA: 1.40, pop: 5, int: 5, emoji: '🐉', kmh: 110, desc: 'La montaña rusa del dragón: ¡8 vueltas boca abajo!' },
  { id: 'angkor', type: 'ride', name: 'Angkor', zone: 'chi', a: 215, d: 830, r: 85, look: 'boats', min: 1.20, minA: 0.90, pop: 3, int: 2, emoji: '🛶', desc: 'Barcas entre templos con cañones de agua. ¡Te vas a mojar!' },
  { id: 'fumanchu', type: 'ride', name: 'Fumanchú', zone: 'chi', a: 198, d: 820, r: 65, look: 'spin', theme: 'pagoda', color: '#e63946', min: 1.20, minA: 1.00, pop: 2, int: 2, emoji: '🏮', desc: 'Atracción giratoria china que da vueltas y más vueltas.' },
  // ---- MEDITERRÀNIA
  { id: 'furius', type: 'ride', name: 'Furius Baco', zone: 'med', a: 110, d: 1300, r: 120, look: 'launch', track: '#7b2d8e', sup: '#d4a72c', pad: '#e8d9b5', min: 1.40, minA: 1.40, pop: 5, int: 5, emoji: '🍇', kmh: 135, desc: 'Lanzamiento de 0 a 135 km/h en 3 segundos junto al loco Baco.' },
  // ---- POLYNESIA
  { id: 'tutuki', type: 'ride', name: 'Tutuki Splash', zone: 'pol', a: 155, d: 1320, r: 115, look: 'volcano', track: '#4a3426', sup: '#6b4a3a', min: 1.40, minA: 1.10, pop: 4, int: 3, emoji: '🌋', kmh: 60, desc: 'Barcas que bajan a toda velocidad desde un volcán. ¡Splash!' },
  { id: 'kontiki', type: 'ride', name: 'Kontiki', zone: 'pol', a: 170, d: 830, r: 80, look: 'swing', min: 1.40, minA: 1.20, pop: 3, int: 3, emoji: '⛵', desc: 'Un barco polinesio que se balancea hasta casi ponerse vertical.' },
  { id: 'seaodyssey', type: 'ride', name: 'Sea Odyssey', zone: 'pol', a: 135, d: 840, r: 75, look: 'dome', theme: 'sea', color: '#1d7fb8', min: 1.10, minA: 1.00, pop: 2, int: 2, emoji: '🐠', desc: 'Simulador submarino: un viaje al fondo del mar.' },
  { id: 'waikiki', type: 'ride', name: 'Waikiki', zone: 'pol', a: 176, d: 1300, r: 70, look: 'carousel', color: '#f4a261', min: 0.90, minA: 0, pop: 1, int: 1, emoji: '🌺', desc: 'Una atracción tranquila con ritmo hawaiano.' },
  // ---- SÉSAMO AVENTURA
  { id: 'tamitami', type: 'ride', name: 'Tami-Tami', zone: 'ses', a: 258, d: 1250, r: 90, look: 'kids', track: '#ffb703', sup: '#219ebc', pad: '#bde0a6', min: 1.10, minA: 0.90, pop: 3, int: 2, emoji: '🎢', kmh: 40, desc: 'Montaña rusa familiar. ¡Perfecta para empezar!' },
  { id: 'cocopiloto', type: 'ride', name: 'Coco Piloto', zone: 'ses', a: 275, d: 1260, r: 75, look: 'spin', theme: 'planes', color: '#3a86ff', min: 1.00, minA: 0.90, pop: 2, int: 1, emoji: '✈️', desc: 'Pilota tu avioneta dando vueltas por el cielo.' },
  { id: 'streetmission', type: 'ride', name: 'Street Mission', zone: 'ses', a: 265, d: 830, r: 80, look: 'dome', theme: 'city', color: '#ffbe0b', min: 0.90, minA: 0, pop: 2, int: 1, emoji: '🚗', desc: 'Recorrido en coche por las calles buscando pistas.' },
  // ---- FAR WEST
  { id: 'stampida', type: 'ride', name: 'Stampida', zone: 'fw', a: 300, d: 1330, r: 130, look: 'wood', track: '#c1121f', track2: '#1d4ed8', sup: '#8b5a2b', pad: '#d2b48c', min: 1.20, minA: 1.10, pop: 4, int: 4, emoji: '🤠', kmh: 80, desc: 'Dos trenes de madera compiten en una carrera de locos.' },
  { id: 'tomahawk', type: 'ride', name: 'Tomahawk', zone: 'fw', a: 318, d: 830, r: 75, look: 'wood', track: '#6d3b1a', sup: '#9c6b3c', pad: '#d2b48c', min: 1.10, minA: 0.90, pop: 3, int: 2, emoji: '🪓', kmh: 50, desc: 'La montaña rusa de madera para los más pequeños de la familia.' },
  { id: 'silverriver', type: 'ride', name: 'Silver River Flume', zone: 'fw', a: 330, d: 1330, r: 115, look: 'flume', track: '#5b8c3a', sup: '#7a5230', min: 1.20, minA: 0.90, pop: 3, int: 2, emoji: '🪵', kmh: 45, desc: 'Troncos que bajan por el río de la vieja mina de plata.' },
  { id: 'grandcanyon', type: 'ride', name: 'Grand Canyon Rapids', zone: 'fw', a: 352, d: 1350, r: 110, look: 'rapids', min: 1.20, minA: 1.00, pop: 3, int: 2, emoji: '🛟', desc: 'Rápidos en balsa por el Gran Cañón. ¡Acabarás empapado!' },
  // ---- MÉXICO
  { id: 'hurakan', type: 'ride', name: 'Hurakan Condor', zone: 'mex', a: 20, d: 1330, r: 80, look: 'tower', min: 1.40, minA: 1.40, pop: 4, int: 5, emoji: '🦅', desc: 'Caída libre desde 86 metros de altura. ¿Te atreves?' },
  { id: 'diablo', type: 'ride', name: 'El Diablo – Tren de la Mina', zone: 'mex', a: 42, d: 1320, r: 125, look: 'mine', track: '#7a3b10', sup: '#4a2c17', pad: '#c98b5a', min: 1.20, minA: 1.10, pop: 3, int: 3, emoji: '⛏️', kmh: 60, desc: 'Un tren minero que corre entre rocas volcánicas.' },
  { id: 'serpiente', type: 'ride', name: 'Serpiente Emplumada', zone: 'mex', a: 30, d: 830, r: 75, look: 'spin', theme: 'snake', color: '#2a9d8f', min: 1.40, minA: 1.20, pop: 3, int: 3, emoji: '🐍', desc: 'La serpiente maya que te hace girar por los aires.' },
  { id: 'potrillos', type: 'ride', name: 'Los Potrillos', zone: 'mex', a: 12, d: 820, r: 60, look: 'kids', track: '#e76f51', sup: '#f4a261', pad: '#e9c08a', min: 1.10, minA: 0.90, pop: 2, int: 1, emoji: '🐴', kmh: 35, desc: 'Montaña rusa infantil para galopar con toda la familia.' },

  // ---- COMIDA
  { id: 'racodemar', type: 'food', name: 'Racó de Mar', zone: 'med', a: 70, d: 1290, r: 80, wall: '#ffffff', roof: '#1d6fb8', emoji: '🥘',
    menu: [M('Paella', '🥘', 14, 55, 0, 8), M('Fideuà', '🍤', 13, 50, 0, 6), M('Crema catalana', '🍮', 5, 15, 0, 8), M('Agua', '💧', 2, 0, 1, 2)] },
  { id: 'heladeria', type: 'kiosk', name: 'Heladería del Port', zone: 'med', a: 78, d: 830, r: 45, color: '#ff8fab', emoji: '🍦',
    menu: [M('Helado', '🍦', 4, 10, 0, 12), M('Granizado', '🧊', 4, 5, 1, 10), M('Churros', '🥖', 5, 20, 0, 10), M('Agua', '💧', 2, 0, 1, 2)] },
  { id: 'charro', type: 'food', name: 'Hacienda El Charro', zone: 'mex', a: 60, d: 1300, r: 75, wall: '#f6d7a7', roof: '#b5452b', emoji: '🌯',
    menu: [M('Fajitas', '🫓', 13, 50, 0, 7), M('Burrito', '🌯', 11, 45, 0, 7), M('Nachos', '🧀', 8, 25, 0, 8), M('Refresco', '🥤', 3, 0, 1, 5)] },
  { id: 'cantina', type: 'food', name: 'La Cantina', zone: 'mex', a: 45, d: 820, r: 70, wall: '#f2a65a', roof: '#2a9d8f', emoji: '🌮',
    menu: [M('Tacos', '🌮', 10, 40, 0, 8), M('Quesadilla', '🧀', 9, 35, 0, 6), M('Guacamole', '🥑', 6, 15, 0, 5), M('Horchata', '🥛', 3, 3, 1, 5)] },
  { id: 'reggae', type: 'food', name: 'Reggae Café', zone: 'pol', a: 133, d: 1320, r: 80, wall: '#d9b380', roof: '#4a7c2a', emoji: '🍍',
    menu: [M('Bocadillo', '🥪', 8, 35, 0, 5), M('Ensalada tropical', '🥗', 9, 30, 0, 4), M('Zumo de piña', '🍍', 4, 5, 1, 7), M('Batido', '🥤', 5, 10, 1, 9)] },
  { id: 'granmuralla', type: 'food', name: 'Restaurante Gran Muralla', zone: 'chi', a: 235, d: 820, r: 70, wall: '#f4e1c1', roof: '#c1121f', emoji: '🥡',
    menu: [M('Arroz tres delicias', '🍚', 10, 40, 0, 6), M('Noodles', '🍜', 11, 45, 0, 8), M('Rollitos', '🥟', 6, 20, 0, 6), M('Té frío', '🧋', 3, 0, 1, 5)] },
  { id: 'palomitas', type: 'kiosk', name: 'Kiosco de Palomitas', zone: 'ses', a: 250, d: 1250, r: 40, color: '#ffbe0b', emoji: '🍿',
    menu: [M('Palomitas', '🍿', 5, 15, 0, 9), M('Algodón de azúcar', '🍭', 4, 8, 0, 12), M('Refresco', '🥤', 3, 0, 1, 5), M('Agua', '💧', 2, 0, 1, 2)] },
  { id: 'saloon', type: 'food', name: 'Long Branch Saloon', zone: 'fw', a: 295, d: 820, r: 75, wall: '#b07a45', roof: '#6b3e1f', emoji: '🍔',
    menu: [M('Hamburguesa', '🍔', 12, 50, 0, 8), M('Costillas BBQ', '🍖', 15, 55, 0, 8), M('Patatas fritas', '🍟', 4, 15, 0, 7), M('Limonada', '🍋', 3, 0, 1, 5)] },

  // ---- SERVICIOS
  { id: 'wc_med', type: 'wc', name: 'Servicios', zone: 'med', a: 100, d: 830, r: 40 },
  { id: 'wc_mex', type: 'wc', name: 'Servicios', zone: 'mex', a: 8, d: 1280, r: 40 },
  { id: 'wc_pol', type: 'wc', name: 'Servicios', zone: 'pol', a: 160, d: 820, r: 40 },
  { id: 'wc_chi', type: 'wc', name: 'Servicios', zone: 'chi', a: 215, d: 1290, r: 40 },
  { id: 'wc_ses', type: 'wc', name: 'Servicios', zone: 'ses', a: 266, d: 1270, r: 40 },
  { id: 'wc_fw', type: 'wc', name: 'Servicios', zone: 'fw', a: 340, d: 820, r: 40 },
];
const RIDES = PLACES.filter(p => p.type === 'ride');

/* ---------- grafo de caminos ---------- */
const nodes = [], adj = [], edges = [];
function addNode(x, y, extra) { nodes.push(Object.assign({ x, y }, extra)); adj.push([]); return nodes.length - 1; }
function link(a, b) { const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y); adj[a].push({ to: b, d }); adj[b].push({ to: a, d }); edges.push([a, b]); }
function buildRing(dist, extraAngles) {
  let angs = [];
  for (let a = 0; a < 360; a += 15) angs.push(a);
  extraAngles.forEach(a => angs.push(((a % 360) + 360) % 360));
  angs.sort((a, b) => a - b);
  const clean = [];
  angs.forEach(a => { if (!clean.length || a - clean[clean.length - 1] > 1.5) clean.push(a); });
  if (clean.length > 1 && clean[0] + 360 - clean[clean.length - 1] < 1.5) clean.pop();
  const map = {};
  const idx = clean.map(a => { const p = P(a, dist); const i = addNode(p.x, p.y); map[a] = i; return i; });
  for (let i = 0; i < idx.length; i++) link(idx[i], idx[(i + 1) % idx.length]);
  return { angles: clean, map, nodeAt(a) { a = ((a % 360) + 360) % 360; let best = clean[0], bd = 999; clean.forEach(x => { const d = Math.min(Math.abs(x - a), 360 - Math.abs(x - a)); if (d < bd) { bd = d; best = x; } }); return map[best]; } };
}
PLACES.forEach(p => { p.outer = p.d > 1100; const c = P(p.a, p.d); p.x = c.x; p.y = c.y; });
const inner = buildRing(RIN, [...CONNECT, ...PLACES.filter(p => !p.outer).map(p => p.a)]);
const outer = buildRing(ROUT, [...CONNECT, 90, ...PLACES.filter(p => p.outer).map(p => p.a)]);
CONNECT.forEach(a => link(inner.nodeAt(a), outer.nodeAt(a)));
const GATE = P(90, 1520);
const gateNode = addNode(GATE.x, GATE.y);
link(gateNode, outer.nodeAt(90));
PLACES.forEach(p => {
  let dx = CX - p.x, dy = CY - p.y; const l = Math.hypot(dx, dy); dx /= l; dy /= l;
  const er = 1 / Math.sqrt((dx / p.r) ** 2 + (dy / (p.r * 0.55)) ** 2);
  p.door = { x: p.x + dx * (er + 22), y: p.y + dy * (er + 22) };
  p.dir = { x: dx, y: dy };
  p.doorNode = addNode(p.door.x, p.door.y, { place: p });
  link(p.doorNode, (p.outer ? outer : inner).nodeAt(p.a));
  p.seed = Math.random();
  p.queue = 0;
});

function nearestNode(x, y) { let b = 0, bd = 1e9; nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; b = i; } }); return b; }
function route(from, to) {
  const dist = new Array(nodes.length).fill(Infinity), prev = new Array(nodes.length).fill(-1), done = new Array(nodes.length).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1, ud = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const e of adj[u]) { const nd = ud + e.d; if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; } }
  }
  const path = []; let c = to; while (c >= 0) { path.unshift(c); c = prev[c]; }
  return path;
}

/* =========================================================
   PERSONAJES
   ========================================================= */
const SKINS = ['#f6d1b1', '#e8b98f', '#c68c5d', '#8d5a3b', '#f1c27d', '#ffdbc4'];
const HAIRS = ['#2b1d14', '#5a3a1e', '#a0522d', '#d8b24a', '#111111', '#8a8a8a', '#c0392b'];
const SHIRTS = ['#e63946', '#457b9d', '#2a9d8f', '#f4a261', '#e9c46a', '#8338ec', '#ff006e', '#06d6a0', '#118ab2', '#ef476f', '#ffffff', '#264653', '#90be6d'];
const PANTS = ['#1d3557', '#3d405b', '#6b705c', '#264653', '#22223b', '#8d99ae', '#5e548e'];
function randLook(kid) { return { s: kid ? rnd(.72, .85) : rnd(1, 1.18), skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), pants: pick(PANTS), style: pick(['short', 'long', 'bun', 'short', 'cap', 'bald', 'long']), cap: pick(SHIRTS), ph: Math.random() * 9 }; }
const ADRIAN = { s: .84, skin: '#f3cfaa', hair: '#4a2c17', shirt: '#e63946', pants: '#1d4ed8', style: 'cap', cap: '#ffb703', ph: 0 };
const PAPA = { s: 1.16, skin: '#eac09a', hair: '#2b1d14', shirt: '#2a6fdb', pants: '#3d405b', style: 'short', beard: true, ph: 1.5 };
const MAMA = { s: 1.07, skin: '#f3cfaa', hair: '#6b3e1f', shirt: '#2a9d8f', pants: '#6d597a', style: 'long', ph: 3 };
const LOOKS = { adrian: ADRIAN, papa: PAPA, mama: MAMA };
PLACES.forEach(p => p.qLooks = Array.from({ length: 6 }, () => randLook(Math.random() < .35)));

function drawHeadAt(c, L, face) {
  c.fillStyle = L.skin; circ(c, 0, 0, 7.5);
  c.fillStyle = L.hair;
  if (L.style !== 'bald') {
    if (face === 'up') circ(c, 0, -.5, 7.9);
    else { c.beginPath(); c.arc(0, -1, 7.9, Math.PI, TAU); c.fill(); }
    if (L.style === 'long') { rr(c, -8.6, -2, 4, 13, 2); rr(c, 4.6, -2, 4, 13, 2); }
    if (L.style === 'bun') circ(c, 0, -9, 3.6);
  }
  if (L.style === 'cap') {
    c.fillStyle = L.cap; c.beginPath(); c.arc(0, -1.5, 8.3, Math.PI, TAU); c.fill();
    if (face !== 'up') { const bx = face === 'left' ? -6 : face === 'right' ? 6 : 0; ell(c, bx, -1.8, face === 'down' ? 7.5 : 6, 2.3); }
  }
  if (face !== 'up') {
    const dx = face === 'left' ? -2.3 : face === 'right' ? 2.3 : 0;
    if (L.beard) { c.fillStyle = L.hair; c.globalAlpha = .55; c.beginPath(); c.arc(dx, 1.5, 7, .12 * Math.PI, .88 * Math.PI); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = '#222'; circ(c, -2.6 + dx, .6, 1.15); circ(c, 2.6 + dx, .6, 1.15);
    c.strokeStyle = '#b5523b'; c.lineWidth = 1.1; c.beginPath(); c.arc(dx, 2.7, 2.2, .15 * Math.PI, .85 * Math.PI); c.stroke();
    c.fillStyle = 'rgba(255,120,120,.35)'; circ(c, -4.5 + dx, 2.8, 1.6); circ(c, 4.5 + dx, 2.8, 1.6);
  }
}
function drawHead(c, x, y, L, sc, face = 'down') { c.save(); c.translate(x, y); c.scale(sc, sc); drawHeadAt(c, L, face); c.restore(); }
function drawPerson(c, x, y, L, t, walking, face = 'down', dance = 0) {
  const s = L.s; c.save(); c.translate(x, y); c.scale(s, s);
  if (dance) c.rotate(Math.sin(t * 18) * .12);
  const sw = walking ? Math.sin(t * 13 + L.ph) : 0;
  c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 0, 0, 9, 3.2);
  c.lineCap = 'round';
  c.strokeStyle = L.pants; c.lineWidth = 4.4;
  line(c, -3, -13, -3 + sw * 3, -2); line(c, 3, -13, 3 - sw * 3, -2);
  c.fillStyle = '#333'; circ(c, -3 + sw * 3, -1.6, 2.3); circ(c, 3 - sw * 3, -1.6, 2.3);
  c.fillStyle = L.shirt; rr(c, -7, -27, 14, 15.5, 5);
  c.strokeStyle = L.skin; c.lineWidth = 3.3;
  if (dance) { line(c, -7, -24, -11, -30 + Math.sin(t * 18) * 3); line(c, 7, -24, 11, -30 - Math.sin(t * 18) * 3); }
  else { line(c, -7, -24, -9 - sw * 2, -15); line(c, 7, -24, 9 + sw * 2, -15); }
  c.translate(0, -34.5); drawHeadAt(c, L, face);
  c.restore();
}
function drawBubble(c, x, y, s, size = 12) {
  c.font = `800 ${size}px ui-rounded, "Segoe UI", system-ui, sans-serif`;
  const w = c.measureText(s).width + 16, h = size + 12;
  c.fillStyle = '#fff'; c.strokeStyle = '#333'; c.lineWidth = 1.5;
  rrPath(c, x - w / 2, y - h - 7, w, h, 9); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x - 5, y - 7.8); c.lineTo(x, y); c.lineTo(x + 5, y - 7.8); c.fill();
  c.beginPath(); c.moveTo(x - 5, y - 7); c.lineTo(x, y); c.lineTo(x + 5, y - 7); c.stroke();
  text(c, s, x, y - 7 - h / 2, size, '#222');
}

/* =========================================================
   SUELO PRE-RENDERIZADO
   ========================================================= */
const GS = 0.6;
const ground = document.createElement('canvas');
ground.width = WW * GS; ground.height = WH * GS;
const trees = [];
(function buildGround() {
  const g = ground.getContext('2d'); g.scale(GS, GS);
  const R = mulberry(7);
  g.fillStyle = '#5c9e45'; g.fillRect(0, 0, WW, WH);
  ZONES.forEach(z => {
    g.fillStyle = z.ground; g.beginPath(); g.moveTo(CX, CY);
    for (let a = z.a0; a <= z.a1; a += 2) { const p = P(a, 4000); g.lineTo(p.x, p.y); }
    g.closePath(); g.fill();
  });
  for (let i = 0; i < 5000; i++) { const x = R() * WW, y = R() * WH; g.fillStyle = zoneAt(x, y).g2; ell(g, x, y, 3 + R() * 8, 2 + R() * 4); }
  // borde del parque
  g.strokeStyle = '#3d7a2c'; g.lineWidth = 60; g.strokeRect(0, 0, WW, WH);
  // lago
  g.fillStyle = '#e8d7a8'; ell(g, CX, CY, LAKE.rx + 34, LAKE.ry + 30);
  g.fillStyle = '#c9b27a'; ell(g, CX, CY, LAKE.rx + 14, LAKE.ry + 12);
  const lg = g.createRadialGradient(CX, CY - 40, 40, CX, CY, LAKE.rx);
  lg.addColorStop(0, '#5cc4f2'); lg.addColorStop(1, '#1f78b8');
  g.fillStyle = lg; ell(g, CX, CY, LAKE.rx, LAKE.ry);
  // caminos
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#b49a72'; g.lineWidth = 66; edges.forEach(([a, b]) => line(g, nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y));
  g.strokeStyle = '#e2d2b0'; g.lineWidth = 56; edges.forEach(([a, b]) => line(g, nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y));
  g.fillStyle = '#e2d2b0'; PLACES.forEach(p => ell(g, p.door.x, p.door.y, 42, 30));
  ell(g, GATE.x, GATE.y + 10, 160, 70);
  // adoquines
  g.fillStyle = 'rgba(160,130,90,.25)';
  for (let i = 0; i < 9000; i++) {
    const e = edges[(R() * edges.length) | 0]; const t = R(); const a = nodes[e[0]], b = nodes[e[1]];
    ell(g, lerp(a.x, b.x, t) + (R() - .5) * 44, lerp(a.y, b.y, t) + (R() - .5) * 44, 3, 2);
  }
  // árboles (dinámicos, para ordenar por profundidad)
  for (let i = 0; i < 2600 && trees.length < 520; i++) {
    const x = 50 + R() * (WW - 100), y = 80 + R() * (WH - 120);
    const ex = (x - CX) / (LAKE.rx + 70), ey = (y - CY) / (LAKE.ry + 60);
    if (ex * ex + ey * ey < 1) continue;
    if (Math.hypot(x - GATE.x, y - GATE.y) < 220) continue;
    let ok = true;
    for (const [a, b] of edges) if (distSeg(x, y, nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y) < 52) { ok = false; break; }
    if (!ok) continue;
    for (const p of PLACES) { const dx = (x - p.x) / (p.r + 40), dy = (y - p.y) / (p.r * .55 + 40); if (dx * dx + dy * dy < 1 || Math.hypot(x - p.door.x, y - p.door.y) < 60) { ok = false; break; } }
    if (!ok) continue;
    for (const t of trees) if (Math.hypot(t.x - x, t.y - y) < 42) { ok = false; break; }
    if (!ok) continue;
    const z = zoneAt(x, y);
    trees.push({ x, y, kind: z.trees[(R() * z.trees.length) | 0], s: .8 + R() * .5, ph: R() * 6 });
  }
})();

function drawTree(c, t, time) {
  const s = t.s; c.save(); c.translate(t.x, t.y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.18)'; ell(c, 4, 0, 22, 8);
  const sway = Math.sin(time * 1.2 + t.ph) * 1.5;
  switch (t.kind) {
    case 'palm': {
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(8, -30, 4 + sway, -62); c.stroke();
      c.fillStyle = '#2e8b3a';
      for (let i = 0; i < 6; i++) { c.save(); c.translate(4 + sway, -62); c.rotate(i / 6 * TAU + .3); ell(c, 17, 0, 19, 5.5); c.restore(); }
      c.fillStyle = '#6b3e1f'; circ(c, 4 + sway, -60, 4); break;
    }
    case 'pine': {
      c.fillStyle = '#6b4226'; c.fillRect(-3, -14, 6, 14);
      c.fillStyle = '#2f6b3a'; poly(c, [-20, -12, 20, -12, sway, -46]); c.fillStyle = '#3b7f47'; poly(c, [-15, -32, 15, -32, sway, -64]); break;
    }
    case 'round': {
      c.fillStyle = '#6b4226'; c.fillRect(-3, -18, 6, 18);
      c.fillStyle = '#3f9142'; circ(c, sway, -36, 21); c.fillStyle = '#5fb35a'; circ(c, sway - 6, -42, 10); break;
    }
    case 'sakura': {
      c.fillStyle = '#6b4226'; c.fillRect(-3, -18, 6, 18);
      c.fillStyle = '#f4a7c0'; circ(c, sway, -36, 20); c.fillStyle = '#ffd1e0'; circ(c, sway - 7, -42, 9); circ(c, sway + 8, -32, 7); break;
    }
    case 'bamboo': {
      c.strokeStyle = '#6aa84f'; c.lineWidth = 4;
      for (let i = -2; i <= 2; i++) { line(c, i * 6, 0, i * 6 + sway * (1 + Math.abs(i) * .3), -55 - Math.abs(i) * -6); }
      c.fillStyle = '#4e8f3a'; for (let i = -2; i <= 2; i++) { ell(c, i * 6 + sway + 5, -50 + i * 3, 8, 3); ell(c, i * 6 + sway - 5, -38 - i * 2, 7, 2.5); } break;
    }
    case 'cactus': {
      c.fillStyle = '#3f8f4a'; rr(c, -6, -46, 12, 46, 6); rr(c, -18, -32, 8, 18, 4); rr(c, -18, -18, 14, 6, 3); rr(c, 10, -38, 8, 18, 4); rr(c, 4, -24, 14, 6, 3);
      c.fillStyle = '#ff6b9a'; circ(c, 0, -47, 3); break;
    }
  }
  c.restore();
}

/* =========================================================
   DIBUJO DE ATRACCIONES EN EL MUNDO
   ========================================================= */
const PROF = {
  hyper: u => 18 + 190 * bump(u, .2, .11) + 120 * bump(u, .47, .09) + 80 * bump(u, .68, .07) + 45 * bump(u, .86, .06),
  loops: u => 18 + 140 * bump(u, .18, .1) + 40 * bump(u, .6, .25),
  launch: u => 14 + 110 * bump(u, .5, .07) + 30 * bump(u, .78, .07),
  wood: u => 14 + 100 * bump(u, .22, .1) + 70 * bump(u, .5, .08) + 45 * bump(u, .76, .07),
  mine: u => 20 + 55 * bump(u, .3, .12) + 65 * bump(u, .68, .1),
  kids: u => 12 + 45 * bump(u, .3, .12) + 28 * bump(u, .7, .1),
  splash: u => u < .1 ? 10 : u < .5 ? 10 + (u - .1) / .4 * 200 : u < .56 ? 210 : u < .7 ? 10 + 200 * (1 + Math.cos((u - .56) / .14 * Math.PI)) / 2 : 10,
};
const LOOPS = { loops: [{ u: .42, R: 34 }, { u: .6, R: 28 }, { u: .78, R: 22 }] };
function pad(c, r, col) { c.fillStyle = 'rgba(0,0,0,.15)'; ell(c, 0, 6, r, r * .55); c.fillStyle = col; ell(c, 0, 0, r, r * .52); }

function drawTrackWorld(c, p, t) {
  const r = p.r, k = r / 120, prof = PROF[p.look];
  pad(c, r, p.pad);
  if (p.look === 'mine') { c.fillStyle = '#9c4f2b'; poly(c, [-r * .9, 10, -r * .55, -70 * k, -r * .1, -40 * k, r * .3, -95 * k, r * .85, 10]); c.fillStyle = '#7d3c20'; poly(c, [-r * .2, 10, r * .1, -55 * k, r * .5, 10]); }
  const n = 48, pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([-r * .9 + u * r * 1.8, -prof(u) * k]); }
  const tracks = p.track2 ? [[p.track, 0], [p.track2, 9 * k]] : [[p.track, 0]];
  c.lineCap = 'round'; c.lineJoin = 'round';
  tracks.forEach(([col, off], ti) => {
    c.strokeStyle = p.sup; c.lineWidth = 2.5 * k;
    for (let i = 0; i <= n; i += 3) line(c, pts[i][0] + off, 8 + off * .5, pts[i][0] + off, pts[i][1] + off);
    if (p.look === 'wood') { c.lineWidth = 1.5 * k; for (let i = 0; i + 3 <= n; i += 3) { line(c, pts[i][0] + off, 8, pts[i + 3][0] + off, pts[i + 3][1] + off); line(c, pts[i + 3][0] + off, 8, pts[i][0] + off, pts[i][1] + off); } }
    c.strokeStyle = col; c.lineWidth = 5 * k;
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x + off, y + off) : c.moveTo(x + off, y + off)); c.stroke();
    (LOOPS[p.look] || []).forEach(L => { const [x, y] = pts[Math.round(L.u * n)]; c.beginPath(); c.arc(x, y - L.R * k, L.R * k, 0, TAU); c.stroke(); });
    // tren
    const s = ((t * .1 + p.seed + ti * .37) % 1);
    for (let j = 0; j < 3; j++) {
      const ii = Math.floor(clamp(s - j * .025, 0, 1) * (n - 1)); const [x1, y1] = pts[ii], [x2, y2] = pts[ii + 1];
      c.save(); c.translate(x1 + off, y1 + off - 3 * k); c.rotate(Math.atan2(y2 - y1, x2 - x1));
      c.fillStyle = j === 0 ? '#ffd23f' : col === '#ffb703' ? '#e63946' : '#ffd23f'; rr(c, -6 * k, -4 * k, 12 * k, 7 * k, 2); c.restore();
    }
  });
  if (p.look === 'launch') { c.fillStyle = '#7b2d8e'; ell(c, -r * .7, -14 * k, 22 * k, 16 * k); c.fillStyle = '#d4a72c'; c.fillRect(-r * .7 - 22 * k, -16 * k, 44 * k, 4 * k); emoji(c, '🍇', -r * .7, -36 * k, 22 * k); }
  if (p.look === 'hyper') { c.fillStyle = '#c1121f'; c.fillRect(-r * .95, -12, 40 * k, 14); c.fillStyle = '#ffd23f'; poly(c, [-r * .95 - 4, -12, -r * .95 + 40 * k + 4, -12, -r * .95 + 20 * k, -30]); }
  if (p.look === 'loops') { // cabeza de dragón
    c.fillStyle = '#d62828'; ell(c, r * .75, -18 * k, 18 * k, 12 * k); c.fillStyle = '#ffd23f'; circ(c, r * .8, -22 * k, 3 * k);
  }
  p.topH = Math.max(...pts.map(q => -q[1])) + 20 + (p.look === 'loops' ? 40 * k : 0);
}

function drawPlaceSprite(c, p, t) {
  const r = p.r, k = r / 120;
  switch (p.look || p.type) {
    case 'hyper': case 'loops': case 'launch': case 'wood': case 'mine': case 'kids': drawTrackWorld(c, p, t); break;
    case 'tower': {
      pad(c, r, '#d9c29a');
      c.fillStyle = '#b08d57'; poly(c, [-70, 10, 70, 10, 52, -20, -52, -20]); c.fillStyle = '#9a7a48'; poly(c, [-52, -20, 52, -20, 36, -46, -36, -46]); c.fillStyle = '#87693c'; poly(c, [-36, -46, 36, -46, 22, -66, -22, -66]);
      c.fillStyle = '#cfd3d6'; c.fillRect(-8, -300, 16, 250); c.fillStyle = '#9aa3a8'; c.fillRect(-8, -300, 4, 250);
      c.fillStyle = '#e9c46a'; poly(c, [-22, -300, 22, -300, 12, -318, -12, -318]);
      emoji(c, '🦅', 0, -330, 26);
      const cy = (t + p.seed * 9) % 9; let h;
      if (cy < 5) h = lerp(70, 280, cy / 5); else if (cy < 6) h = 280; else if (cy < 6.6) { const q = (cy - 6) / .6; h = lerp(280, 70, q * q); } else h = 70;
      c.fillStyle = '#e63946'; rr(c, -30, -h - 6, 60, 12, 4);
      c.fillStyle = '#ffd23f'; for (let i = -2; i <= 2; i++) circ(c, i * 11, -h - 10, 3.5);
      p.topH = 345; break;
    }
    case 'volcano': {
      pad(c, r, '#5aa04a');
      c.fillStyle = '#6b4a3a'; poly(c, [-r * .9, 10, -r * .25, -150 * k, r * .1, -150 * k, r * .65, 10]);
      c.fillStyle = '#5a3c2e'; poly(c, [-r * .5, 10, -r * .2, -110 * k, -r * .05, 10]);
      c.fillStyle = '#ff7b00'; ell(c, -r * .08, -150 * k, r * .18, 7 * k); c.fillStyle = '#ffd23f'; ell(c, -r * .08, -150 * k, r * .09, 3.5 * k);
      c.fillStyle = 'rgba(120,120,120,.45)'; for (let i = 0; i < 3; i++) { const q = (t * .3 + i / 3) % 1; circ(c, -r * .08 + Math.sin(q * 6 + i) * 8, -160 * k - q * 70, (8 + q * 16) * k); }
      c.strokeStyle = '#4aa3df'; c.lineWidth = 9 * k; c.lineCap = 'round';
      c.beginPath(); c.moveTo(r * .05, -140 * k); c.quadraticCurveTo(r * .35, -60 * k, r * .55, r * .18); c.stroke();
      c.fillStyle = '#4aa3df'; ell(c, r * .55, r * .25, r * .32, r * .13);
      const q = (t * .25 + p.seed) % 1; const bx = lerp(r * .05, r * .55, q), by = lerp(-140 * k, r * .18, q * q);
      c.fillStyle = '#8b5a2b'; ell(c, bx, by, 10 * k, 5 * k);
      if (q > .85) { c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 6; i++) circ(c, r * .55 + Math.cos(i) * 18 * k * (q - .8) * 6, r * .2 - Math.abs(Math.sin(i * 2)) * 30 * k * (q - .8) * 5, 4 * k); }
      p.topH = 175 * k + 30; break;
    }
    case 'flume': {
      pad(c, r, '#7aa85a');
      c.fillStyle = '#8c6a4a'; c.beginPath(); c.moveTo(-r * .9, 10); c.quadraticCurveTo(-r * .3, -170 * k, r * .3, -90 * k); c.quadraticCurveTo(r * .7, -40 * k, r * .9, 10); c.fill();
      c.fillStyle = '#5b8c3a'; circ(c, -r * .45, -80 * k, 18 * k); circ(c, -r * .2, -110 * k, 14 * k);
      c.strokeStyle = '#4aa3df'; c.lineWidth = 8 * k; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-r * .8, 0); c.lineTo(-r * .3, -120 * k); c.lineTo(r * .1, -110 * k); c.lineTo(r * .6, 0); c.stroke();
      c.fillStyle = '#4aa3df'; ell(c, r * .65, r * .15, r * .28, r * .1);
      const q = (t * .15 + p.seed) % 1; let lx, ly;
      if (q < .5) { lx = lerp(-r * .8, -r * .3, q * 2); ly = lerp(0, -120 * k, q * 2); } else if (q < .7) { lx = lerp(-r * .3, r * .1, (q - .5) * 5); ly = -115 * k; } else { const z = (q - .7) / .3; lx = lerp(r * .1, r * .6, z); ly = lerp(-110 * k, 0, z * z); }
      c.fillStyle = '#7a4a1f'; rr(c, lx - 10 * k, ly - 9 * k, 20 * k, 7 * k, 3);
      p.topH = 160 * k + 20; break;
    }
    case 'rapids': {
      pad(c, r, '#c08552');
      c.fillStyle = '#a0522d'; poly(c, [-r * .95, -5, -r * .7, -60 * k, -r * .4, -30 * k, -r * .2, -75 * k, r * .1, -40 * k, r * .4, -70 * k, r * .7, -35 * k, r * .95, -5]);
      c.strokeStyle = '#4aa3df'; c.lineWidth = 20 * k; c.beginPath(); c.ellipse(0, 0, r * .72, r * .34, 0, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.setLineDash([6, 10]); c.lineDashOffset = -t * 30; c.beginPath(); c.ellipse(0, 0, r * .72, r * .34, 0, 0, TAU); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 3; i++) { const a = t * .5 + i * TAU / 3 + p.seed * 6; const x = Math.cos(a) * r * .72, y = Math.sin(a) * r * .34; c.fillStyle = '#ffb703'; ell(c, x, y, 13 * k, 8 * k); c.fillStyle = '#e63946'; ell(c, x, y, 7 * k, 4 * k); }
      p.topH = 90 * k + 20; break;
    }
    case 'swing': {
      pad(c, r, '#bfe3a8');
      c.strokeStyle = '#7a4a1f'; c.lineWidth = 7; line(c, -55, 8, 0, -125); line(c, 55, 8, 0, -125);
      const ang = Math.sin(t * 1.6 + p.seed * 6) * .9;
      c.save(); c.translate(0, -125); c.rotate(ang);
      c.strokeStyle = '#555'; c.lineWidth = 5; line(c, 0, 0, 0, 85);
      c.fillStyle = '#8b5a2b'; c.beginPath(); c.moveTo(-60, 78); c.quadraticCurveTo(0, 112, 60, 78); c.lineTo(52, 92); c.quadraticCurveTo(0, 118, -52, 92); c.closePath(); c.fill();
      c.fillStyle = '#e63946'; c.fillRect(-60, 76, 120, 4);
      c.restore(); c.fillStyle = '#ffd23f'; circ(c, 0, -125, 6);
      p.topH = 150; break;
    }
    case 'spin': case 'carousel': {
      pad(c, r, p.look === 'carousel' ? '#ffe5b4' : '#d9d9d9');
      c.fillStyle = p.color; ell(c, 0, -4, r * .85, r * .42);
      const n = 8, items = [];
      for (let i = 0; i < n; i++) { const a = t * 1.3 + i * TAU / n; const el = p.theme === 'snake' ? 30 + Math.sin(a * 2) * 18 : p.theme === 'planes' ? 24 : 6; items.push({ x: Math.cos(a) * r * .65, y: Math.sin(a) * r * .32 - el, z: Math.sin(a) }); }
      items.sort((a, b) => a.z - b.z);
      const drawItem = it => {
        c.strokeStyle = '#666'; c.lineWidth = 2; line(c, 0, -30, it.x, it.y);
        if (p.theme === 'planes') { c.fillStyle = '#ffbe0b'; ell(c, it.x, it.y, 9, 5); c.fillStyle = '#e63946'; c.fillRect(it.x - 3, it.y - 9, 6, 18); }
        else { c.fillStyle = ['#ffd23f', '#e63946', '#06d6a0', '#3a86ff'][Math.abs(Math.round(it.x)) % 4]; rr(c, it.x - 9, it.y - 7, 18, 12, 4); }
      };
      items.filter(i => i.z < 0).forEach(drawItem);
      if (p.theme === 'snake') { c.strokeStyle = '#2a9d8f'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(30, -30, -30, -50, 0, -80); c.stroke(); c.fillStyle = '#2a9d8f'; ell(c, 6, -86, 16, 10); c.fillStyle = '#ffd23f'; circ(c, 12, -90, 3); c.fillStyle = '#e63946'; poly(c, [-6, -96, 0, -112, 6, -96]); }
      else if (p.theme === 'pagoda') { c.fillStyle = '#888'; c.fillRect(-5, -70, 10, 70); c.fillStyle = '#c1121f'; poly(c, [-34, -64, 34, -64, 0, -90]); c.fillStyle = '#ffd23f'; c.fillRect(-26, -66, 52, 4); }
      else if (p.look === 'carousel') { c.fillStyle = '#ddd'; c.fillRect(-4, -60, 8, 60); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4a261' : '#fff'; poly(c, [0, -95, Math.cos(i / 8 * Math.PI) * -r * .9, -55 + Math.sin(i / 8 * Math.PI) * 6, Math.cos((i + 1) / 8 * Math.PI) * -r * .9, -55 + Math.sin((i + 1) / 8 * Math.PI) * 6]); } }
      else { c.fillStyle = '#888'; c.fillRect(-5, -60, 10, 60); c.fillStyle = p.color; circ(c, 0, -62, 10); }
      items.filter(i => i.z >= 0).forEach(drawItem);
      p.topH = p.theme === 'snake' ? 120 : 100; break;
    }
    case 'dome': {
      pad(c, r, '#cfd8dc');
      c.fillStyle = p.color; rr(c, -r * .8, -55, r * 1.6, 60, 6);
      c.fillStyle = p.theme === 'sea' ? '#a8dadc' : '#ff006e'; c.beginPath(); c.ellipse(0, -55, r * .6, 45, 0, Math.PI, TAU); c.fill();
      c.fillStyle = '#333'; rr(c, -12, -32, 24, 37, 4);
      emoji(c, p.theme === 'sea' ? '🐠' : '🏙️', -r * .5, -28, 20); emoji(c, p.theme === 'sea' ? '🐙' : '🚕', r * .5, -28, 20);
      p.topH = 112; break;
    }
    case 'boats': {
      pad(c, r, '#a3c48a');
      c.fillStyle = '#7d8b6a'; poly(c, [-r * .7, -10, r * .7, -10, r * .5, -45, -r * .5, -45]); c.fillStyle = '#6c7a5a'; poly(c, [-r * .5, -45, r * .5, -45, r * .3, -80, -r * .3, -80]); c.fillStyle = '#5b6a4a'; poly(c, [-r * .3, -80, r * .3, -80, 0, -120]);
      c.fillStyle = '#4aa3df'; ell(c, 0, r * .18, r * .85, r * .25);
      for (let i = 0; i < 2; i++) { const x = Math.sin(t * .6 + i * 3) * r * .55; c.fillStyle = '#c1121f'; ell(c, x, r * .2, 14, 6); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, r * .16); c.quadraticCurveTo(x + 18, r * .16 - 26, x + 34, r * .16 - 4 + Math.sin(t * 5) * 3); c.stroke(); }
      p.topH = 135; break;
    }
    case 'food': {
      pad(c, r, '#e2d2b0');
      c.fillStyle = p.wall; c.fillRect(-r * .75, -70, r * 1.5, 72);
      c.fillStyle = p.roof; poly(c, [-r * .9, -66, r * .9, -66, r * .6, -100, -r * .6, -100]);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : p.roof; c.fillRect(-r * .75 + i * r * 1.5 / 8, -48, r * 1.5 / 8, 10); }
      c.fillStyle = '#5a3a1e'; rr(c, -12, -32, 24, 34, 3);
      c.fillStyle = '#bde0fe'; c.fillRect(-r * .6, -32, 18, 16); c.fillRect(r * .6 - 18, -32, 18, 16);
      c.fillStyle = '#fff'; circ(c, 0, -118, 20); emoji(c, p.emoji, 0, -117, 24);
      p.topH = 150; break;
    }
    case 'kiosk': {
      pad(c, r, '#e2d2b0');
      c.fillStyle = '#fff'; rr(c, -24, -30, 48, 30, 4); c.fillStyle = p.color; c.fillRect(-24, -30, 48, 7);
      c.fillStyle = '#555'; c.fillRect(-2, -66, 4, 36);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff' : p.color; poly(c, [0, -76, -34 + i * 68 / 6, -56, -34 + (i + 1) * 68 / 6, -56]); }
      emoji(c, p.emoji, 0, -14, 18);
      p.topH = 90; break;
    }
    case 'wc': {
      pad(c, r, '#e2d2b0');
      c.fillStyle = '#e0f2f1'; c.fillRect(-32, -52, 64, 54); c.fillStyle = '#26a69a'; poly(c, [-38, -50, 38, -50, 28, -68, -28, -68]);
      c.fillStyle = '#3d5a80'; rr(c, -24, -32, 18, 34, 2); rr(c, 6, -32, 18, 34, 2);
      c.fillStyle = '#fff'; rr(c, -18, -92, 36, 24, 6); emoji(c, '🚻', 0, -80, 18);
      p.topH = 100; break;
    }
  }
}

function drawGate(c, t) {
  const x = GATE.x, y = GATE.y + 40;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.15)'; ell(c, 0, 4, 190, 20);
  c.fillStyle = '#f1e3c2'; c.fillRect(-180, -130, 50, 132); c.fillRect(130, -130, 50, 132);
  c.fillStyle = '#c1121f'; poly(c, [-188, -128, -122, -128, -155, -170]); poly(c, [122, -128, 188, -128, 155, -170]);
  c.fillStyle = '#1d6fb8'; rr(c, -140, -140, 280, 40, 12);
  outlinedText(c, 'PortAventura Park', 0, -120, 22, '#ffd23f', '#0b3a5c');
  c.fillStyle = '#ffd23f'; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; circ(c, Math.cos(a) * -120, -150 - Math.sin(a) * 16, 4 + Math.sin(t * 4 + i) * 1.2); }
  c.restore();
}

/* =========================================================
   ESTADO DEL JUEGO
   ========================================================= */
const SAVE_KEY = 'adrianPA_v1';
let saved = { stamps: {}, height: 1.20 };
try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e) { } }

let S, A, PA, MA, cam, trail, npcs, bubbles, scene = null, parts = [];
function newDay() {
  S = { mode: 'world', t: 0, time: 600, money: 60, full: 80, bladder: 10, joy: 75, rides: [], eats: [], wc: 0, spent: 0, zone: null, chatT: 40, warn: {}, refill: false, height: saved.height, poo: 0, pooLoad: 0, lastDrink: 600 };
  A = { x: GATE.x, y: GATE.y - 200, face: 'up', walk: false, path: null, goal: null, target: null };
  PA = { x: A.x - 26, y: A.y + 34, face: 'up', walk: false }; MA = { x: A.x + 26, y: A.y + 40, face: 'up', walk: false };
  cam = { x: A.x, y: A.y };
  resetTrail(0, 1);
  bubbles = [];
  npcs = Array.from({ length: 55 }, () => makeNpc());
  RIDES.forEach(rollQueue);
}
function resetTrail(dx, dy) { trail = []; for (let i = 0; i < 40; i++) trail.push({ x: A.x + dx * (40 - i) * 3, y: A.y + dy * (40 - i) * 3 }); const a = trail[trail.length - 13], b = trail[trail.length - 23]; PA.x = a.x - 24; PA.y = a.y; MA.x = b.x + 24; MA.y = b.y; }
function rollQueue(p) { p.queue = Math.random() < .45 ? 0 : rint(2, 3 + Math.round(p.pop * 1.4)); p.qT = rnd(40, 90); }
function makeNpc() {
  const e = edges[(Math.random() * edges.length) | 0];
  return { a: e[0], b: e[1], u: Math.random(), off: rnd(-18, 18), L: randLook(Math.random() < .3), sp: rnd(35, 65), x: 0, y: 0, face: 'down', prev: -1 };
}

/* ---------- UI refs ---------- */
const hudEl = $('#hud'), actionBtn = $('#action'), toastEl = $('#toast'), panel = $('#panel'), panelCard = $('#panelCard'), mapModal = $('#mapModal'), mapCv = $('#mapCv');
let toastTimer = 0;
function toast(msg, ms = 2600) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms); }
function say(who, msg) { showNote(who, msg); }
const fmtTime = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const fmtH = h => h.toFixed(2).replace('.', ',') + ' m';

/* ---------- voz: lee frases en voz alta ----------
   En la app (Android/iOS) usa la voz del móvil con el plugin TextToSpeech;
   en el navegador usa la voz del propio navegador. */
const NATIVE_TTS = !!(window.Capacitor && window.Capacitor.nativePromise && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const forSpeech = s => String(s).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
// Voces: Mamá = mujer · Papá = hombre (si el móvil tiene; si no, voz más grave) · Adrian = voz aguda
const VOICE_CFG = { mama: { g: 'f', pitch: 1.05 }, papa: { g: 'm', pitch: 0.9, pitchNoMale: 0.65 }, adrian: { g: 'f', pitch: 1.6 } };
const voices = { f: null, m: null };
const V_MALE = /eed|eef|jorge|pablo|diego|juan|enrique|carlos|[aá]lvaro|eddy|reed|rocko|grandpa/i, V_MALE_PREF = /jorge|pablo|diego|eed|eef/i;
const V_FEMALE = /eea|eec|m[oó]nica|helena|laura|elvira|marisol|paulina|luc[ií]a|flo\b|sandy|shelley|grandma/i, V_FEMALE_PREF = /m[oó]nica|helena|laura|elvira|eea|eec/i;
const V_FUNNY = /eddy|reed|rocko|grandpa|grandma|flo\b|sandy|shelley/i;
function pickVoices(list) { // list: [{ id, name, lang, local }]
  const es = list.filter(v => /^es/i.test(v.lang));
  const score = (v, pref) => (/^es[-_]es/i.test(v.lang) ? 2 : 0) + (v.local ? 1 : 0) + (pref.test(v.name) ? 4 : 0) - (V_FUNNY.test(v.name) ? 6 : 0);
  const best = (re, pref) => es.filter(v => re.test(v.name)).sort((a, b) => score(b, pref) - score(a, pref))[0] || null;
  voices.m = best(V_MALE, V_MALE_PREF); voices.f = best(V_FEMALE, V_FEMALE_PREF);
}
try {
  if (NATIVE_TTS) window.Capacitor.nativePromise('TextToSpeech', 'getSupportedVoices', {}).then(r => pickVoices((r && r.voices || []).map((v, i) => ({ id: i, name: `${v.name} ${v.voiceURI}`, lang: v.lang || '', local: v.localService })))).catch(() => { });
  else if (window.speechSynthesis) {
    const load = () => pickVoices(speechSynthesis.getVoices().map(v => ({ id: v, name: `${v.name} ${v.voiceURI}`, lang: v.lang || '', local: v.localService })));
    load(); speechSynthesis.onvoiceschanged = load;
  }
} catch (e) { }
function speak(msg, who = 'mama') {
  const s = forSpeech(msg); if (!s) return;
  const cfg = VOICE_CFG[who] || VOICE_CFG.mama;
  const v = voices[cfg.g] || voices.f || voices.m;
  const pitch = who === 'papa' && !voices.m ? cfg.pitchNoMale : cfg.pitch;
  try {
    if (NATIVE_TTS) {
      const cap = window.Capacitor;
      cap.nativePromise('TextToSpeech', 'stop', {}).catch(() => { })
        .then(() => cap.nativePromise('TextToSpeech', 'speak', { text: s, lang: v ? v.lang : 'es-ES', rate: 0.9, pitch, volume: 1, voice: v ? v.id : -1, category: 'ambient' })).catch(() => { });
    } else if (window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(s); u.lang = v ? v.lang : 'es-ES'; u.rate = 0.9; u.pitch = pitch;
      if (v) u.voice = v.id;
      speechSynthesis.speak(u);
    }
  } catch (e) { }
}
// Solo voz (frases sueltas)
function talk(who, msg) { speak(msg, who); }
// Voz + texto corto con botones 🔊 (repetir) y ✖ (cerrar)
const noteEl = $('#note'), noteTxt = $('#noteTxt');
const WHO_EMOJI = { papa: '👨', mama: '👩', adrian: '🧒' };
let noteLast = null;
function showNote(who, msg) { noteLast = { who, msg }; noteTxt.textContent = `${WHO_EMOJI[who] || ''} ${msg}`; noteEl.hidden = false; speak(msg, who); }
$('#noteHear').onclick = () => { if (noteLast) speak(noteLast.msg, noteLast.who); };
$('#noteClose').onclick = () => { noteEl.hidden = true; };

/* ---------- entrada ---------- */
const keys = {};
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); keys[k] = true;
  if ((k === 'e' || k === ' ' || k === 'enter') && S && S.mode === 'world' && nearPlace) { e.preventDefault(); openPlace(nearPlace); }
  if (k === 'm' && S && S.mode === 'world') openMap();
});
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
/* Control tipo Google Maps:
   arrastrar = mover la pantalla · dos dedos = zoom · doble toque = Adrian anda hasta allí */
let joy = null; // dedo que arrastra la pantalla
const touches = new Map(); let pinch = null, lastTap = null;
function screenToWorld(sx, sy) { return { x: (sx - VW / 2) / ZOOM + cam.x, y: (sy - VH / 2) / ZOOM + cam.y }; }
function startPinch() {
  const [a, b] = [...touches.values()];
  pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, uz0: UZ };
  if (joy) joy.moved = true; // ya no cuenta como toque
}
cv.addEventListener('pointerdown', e => {
  if (!S) return;
  if (S.mode === 'scene') { if (scene && scene.tap) scene.tap(); return; }
  if (S.mode !== 'world') return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  if (touches.size === 1) joy = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
  else if (touches.size === 2) startPinch();
});
cv.addEventListener('pointermove', e => {
  const tp = touches.get(e.pointerId); if (!tp) return;
  const px = tp.x, py = tp.y; tp.x = e.clientX; tp.y = e.clientY;
  if (S.mode !== 'world') return;
  if (pinch && touches.size >= 2) {
    const [a, b] = [...touches.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, w = screenToWorld(mx, my);
    UZ = clamp(pinch.uz0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0, 0.5, 2.2); ZOOM = BASE_ZOOM * UZ;
    cam.x = w.x - (mx - VW / 2) / ZOOM; cam.y = w.y - (my - VH / 2) / ZOOM; // zoom alrededor de los dedos
    S.camFollow = false; return;
  }
  if (!joy || e.pointerId !== joy.id) return;
  joy.x = e.clientX; joy.y = e.clientY;
  if (!joy.moved && Math.hypot(joy.x - joy.sx, joy.y - joy.sy) > 10) joy.moved = true;
  if (joy.moved) { cam.x -= (tp.x - px) / ZOOM; cam.y -= (tp.y - py) / ZOOM; S.camFollow = false; }
});
function endJoy(e) {
  if (!touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch = null;
  if (!joy || e.pointerId !== joy.id) return;
  const now = performance.now();
  if (!joy.moved && now - joy.t0 < 350 && S.mode === 'world') {
    // un toque no hace nada; dos toques seguidos en el mismo sitio = andar hasta allí
    if (lastTap && now - lastTap.t < 400 && Math.hypot(joy.x - lastTap.x, joy.y - lastTap.y) < 40) { lastTap = null; worldTap(screenToWorld(joy.x, joy.y)); }
    else lastTap = { t: now, x: joy.x, y: joy.y };
  }
  joy = null;
}
cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);

function placeAt(w) {
  let best = null;
  PLACES.forEach(p => {
    const inSprite = w.x > p.x - p.r && w.x < p.x + p.r && w.y > p.y - (p.topH || 100) && w.y < p.y + p.r * .55;
    if (inSprite && (!best || p.y > best.y)) best = p;
  });
  return best;
}
function worldTap(w) {
  const p = placeAt(w);
  if (p) goTo(p);
  else if (Math.hypot(w.x - A.x, w.y - A.y) < 180) { A.path = null; A.goal = null; A.after = null; A.target = w; } // cerca: va directo
  else { // lejos: va por los caminos y al final hasta el punto tocado
    A.path = route(nearestNode(A.x, A.y), nearestNode(w.x, w.y)).map(i => ({ x: nodes[i].x, y: nodes[i].y }));
    A.goal = null; A.target = null; A.after = w;
  }
}
function goTo(p) {
  const from = nearestNode(A.x, A.y);
  const path = route(from, p.doorNode).map(i => ({ x: nodes[i].x, y: nodes[i].y }));
  A.path = path; A.goal = p; A.target = null; A.after = null;
  toast(`🚶 Vamos a ${p.type === 'wc' ? 'los servicios' : p.name}`);
}

/* =========================================================
   UPDATE DEL MUNDO
   ========================================================= */
let nearPlace = null;
function updateWorld(dt) {
  S.t += dt;
  // ---- movimiento de Adrian
  let mx = 0, my = 0;
  if (keys['arrowleft'] || keys['a']) mx -= 1; if (keys['arrowright'] || keys['d']) mx += 1;
  if (keys['arrowup'] || keys['w']) my -= 1; if (keys['arrowdown'] || keys['s']) my += 1;
  if (mx || my) { A.path = null; A.goal = null; A.target = null; A.after = null; }
  let auto = false;
  if (!mx && !my && A.path) {
    while (A.path.length && Math.hypot(A.path[0].x - A.x, A.path[0].y - A.y) < 10) A.path.shift();
    if (!A.path.length) { const g = A.goal; A.path = null; A.goal = null; if (g) { openPlace(g); return; } if (A.after) { A.target = A.after; A.after = null; } }
    else { const dx = A.path[0].x - A.x, dy = A.path[0].y - A.y, m = Math.hypot(dx, dy); mx = dx / m; my = dy / m; auto = true; }
  } else if (!mx && !my && A.target) {
    const dx = A.target.x - A.x, dy = A.target.y - A.y, m = Math.hypot(dx, dy);
    if (m < 8) A.target = null; else { mx = dx / m; my = dy / m; }
  }
  const mm = Math.hypot(mx, my); if (mm > 1) { mx /= mm; my /= mm; }
  const urgent = S.bladder >= 100;
  const speed = 160 * (urgent ? .6 : 1);
  A.walk = mm > .05;
  if (A.walk) {
    const ox = A.x, oy = A.y;
    A.x += mx * speed * dt; A.y += my * speed * dt;
    if (!auto) collide(A);
    if (A.target && Math.hypot(A.x - ox, A.y - oy) < speed * dt * .3) A.target = null;
    if (Math.abs(mx) > Math.abs(my)) A.face = mx < 0 ? 'left' : 'right'; else A.face = my < 0 ? 'up' : 'down';
    const last = trail[trail.length - 1];
    if (Math.hypot(A.x - last.x, A.y - last.y) > 3) { trail.push({ x: A.x, y: A.y }); if (trail.length > 80) trail.shift(); }
  }
  followParent(PA, 12, dt, -24); followParent(MA, 22, dt, 24);
  // ---- cámara
  // la pantalla sigue a Adrian mientras anda (o al pulsar 🎯); si se arrastra con el dedo, se queda donde la dejen
  const vw = VW / ZOOM, vh = VH / ZOOM;
  if (A.walk) S.camFollow = true;
  if (S.camFollow !== false && !(joy && joy.moved) && !pinch) { cam.x = lerp(cam.x, A.x, Math.min(1, dt * 6)); cam.y = lerp(cam.y, A.y - 20, Math.min(1, dt * 6)); }
  cam.x = clamp(cam.x, vw / 2, Math.max(vw / 2, WW - vw / 2)); cam.y = clamp(cam.y, vh / 2, Math.max(vh / 2, WH - vh / 2));
  // ---- NPCs
  npcs.forEach(n => updateNpc(n, dt));
  // ---- colas
  RIDES.forEach(p => { p.qT -= dt; if (p.qT <= 0) rollQueue(p); });
  // ---- reloj y necesidades
  const gm = dt * 0.8; // minutos de juego por segundo
  passTime(gm);
  // ---- zona
  const z = zoneAt(A.x, A.y);
  if (z !== S.zone) { S.zone = z; $('#zoneName').textContent = `${z.emoji} ${z.name}`; if (S.t > 1) toast(`¡Bienvenidos a ${z.name}! ${z.emoji}`); }
  // ---- lugar cercano
  nearPlace = null; let bd = 1e9;
  PLACES.forEach(p => { const d = Math.hypot(A.x - p.door.x, A.y - p.door.y); const dx = (A.x - p.x) / p.r, dy = (A.y - p.y) / (p.r * .55); if ((d < 70 || dx * dx + dy * dy < 1.6) && d < bd) { bd = d; nearPlace = p; } });
  if (nearPlace) { actionBtn.hidden = false; const p = nearPlace; actionBtn.textContent = p.type === 'ride' ? `🎢 Subir a ${p.name}` : p.type === 'wc' ? '🚻 Ir al servicio' : `🍴 Entrar en ${p.name}`; }
  else actionBtn.hidden = true;
  chatter(dt);
  if (S.time >= 1200) endDay();
}
function passTime(gm) {
  S.time += gm;
  S.full = clamp(S.full - gm * .3, 0, 100);
  S.bladder = clamp(S.bladder + gm * .24, 0, 100);
  let dj = -gm * .02;
  if (S.bladder > 85) dj -= gm * .35; if (S.full < 15) dj -= gm * .3;
  S.joy = clamp(S.joy + dj, 0, 100);
  // caca (invisible): lo que come se va "digiriendo" poco a poco
  const dg = Math.min(S.pooLoad, gm * .5); S.pooLoad -= dg; S.poo = clamp(S.poo + dg, 0, 100);
  if (S.money < 5 && !S.refill) { S.refill = true; S.money += 20; say('papa', '¡Toma, 20 € más! 💶'); }
}
function collide(o) {
  o.x = clamp(o.x, 40, WW - 40); o.y = clamp(o.y, 70, WH - 30);
  let ex = (o.x - CX) / (LAKE.rx + 14), ey = (o.y - CY) / (LAKE.ry + 14), d = Math.hypot(ex, ey);
  if (d < 1) { o.x = CX + ex / d * (LAKE.rx + 14); o.y = CY + ey / d * (LAKE.ry + 14); }
  for (const p of PLACES) {
    const rx = p.r * .8, ry = p.r * .42; ex = (o.x - p.x) / rx; ey = (o.y - p.y) / ry; d = Math.hypot(ex, ey);
    if (d < 1 && d > 0) { o.x = p.x + ex / d * rx; o.y = p.y + ey / d * ry; }
  }
  for (const t of trees) { const dx = o.x - t.x, dy = o.y - t.y, dd = Math.hypot(dx, dy); if (dd < 12 && dd > 0) { o.x = t.x + dx / dd * 12; o.y = t.y + dy / dd * 12; } }
}
function followParent(P_, k, dt, ox) {
  const tp = trail[Math.max(0, trail.length - 1 - k)];
  const dx = tp.x + ox - P_.x, dy = tp.y - P_.y, m = Math.hypot(dx, dy);
  P_.walk = m > 2;
  if (m > 1) { const sp = Math.min(m, Math.max(150, m * 4) * dt); P_.x += dx / m * sp; P_.y += dy / m * sp; if (Math.abs(dx) > Math.abs(dy)) P_.face = dx < 0 ? 'left' : 'right'; else P_.face = dy < 0 ? 'up' : 'down'; }
}
function updateNpc(n, dt) {
  const a = nodes[n.a], b = nodes[n.b]; const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  n.u += n.sp * dt / len;
  if (n.u >= 1) {
    n.u = 0; n.prev = n.a; n.a = n.b;
    const opts = adj[n.a].map(e => e.to).filter(x => x !== n.prev);
    n.b = opts.length ? pick(opts) : n.prev;
  }
  const A2 = nodes[n.a], B2 = nodes[n.b]; const l2 = Math.hypot(B2.x - A2.x, B2.y - A2.y) || 1;
  const px = -(B2.y - A2.y) / l2, py = (B2.x - A2.x) / l2;
  n.x = lerp(A2.x, B2.x, n.u) + px * n.off; n.y = lerp(A2.y, B2.y, n.u) + py * n.off;
  const dx = B2.x - A2.x, dy = B2.y - A2.y;
  n.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}
const IDLE = ['¡Qué guay es este parque!', '¿A cuál subimos ahora?', '¡Qué calor hace! ☀️', 'No te separes, Adrian 😉', '¡Mira cuánta gente!', '¿Hacemos una foto? 📸', '¡Me encanta PortAventura!'];
function chatter(dt) {
  S.chatT -= dt;
  const w = S.warn;
  // avisos: uno cada vez, con unos segundos entre uno y otro para que no se pisen
  const free = S.t >= (S.talkT || 0), busy = () => { S.talkT = S.t + 6; };
  if (!free) { }
  else if (S.bladder >= 100 && !w.b3) { w.b3 = w.b2 = w.b1 = 1; busy(); say('adrian', '¡No aguanto más! 😣'); }
  else if (S.bladder > 85 && !w.b2) { w.b2 = w.b1 = 1; busy(); say('adrian', '¡Tengo mucho pipí! 🚽'); setTimeout(() => S && say('papa', '¡Vamos al baño!'), 2200); }
  else if (S.bladder > 62 && !w.b1) { w.b1 = 1; busy(); say('mama', '¿Quieres hacer pipí? 🚻'); setTimeout(() => S && say('adrian', 'Un poco'), 2200); }
  else if (S.poo > 60 && !w.c1) { w.c1 = 1; busy(); say('adrian', 'Hacer caca 🚽'); setTimeout(() => S && say('mama', '¡Vamos al baño!'), 2200); }
  else if (S.full < 12 && !w.f2) { w.f2 = w.f1 = 1; busy(); say('papa', '¡A comer ya! 🍔'); }
  else if (S.full < 30 && !w.f1) { w.f1 = 1; busy(); say('adrian', 'Tengo hambre 🍔'); setTimeout(() => S && say('mama', 'Vamos a comer'), 2200); }
  if (S.bladder < 40) { w.b1 = w.b2 = w.b3 = 0; }
  if (S.poo < 30) { w.c1 = 0; }
  if (S.full > 50) { w.f1 = w.f2 = 0; }
  // frases sueltas: solo voz, más o menos cada minuto, según lo que pase
  if (S.chatT <= 0 && S.t >= (S.talkT || 0)) {
    S.chatT = rnd(50, 70);
    let near = null, nd = 1e9; RIDES.forEach(p => { const d = Math.hypot(p.x - A.x, p.y - A.y); if (d < nd) { nd = d; near = p; } });
    const par = pick(['papa', 'mama']), opts = [];
    if (S.time - S.lastDrink > 60) { opts.push([par, '¿Quieres beber?']); opts.push(['adrian', 'Beber']); }
    if (S.bladder > 50) { opts.push([par, '¿Quieres hacer pipí?']); opts.push(['adrian', 'Hacer pipí']); }
    if (S.poo > 50) opts.push(['adrian', 'Hacer caca']);
    if (S.full < 50 && S.time < 1140) { opts.push([par, '¿Quieres comer?']); opts.push(['adrian', 'Comer']); }
    if (S.full < 70 && S.time >= 1140) { opts.push([par, '¿Quieres cenar?']); opts.push(['adrian', 'Cenar']); }
    if (S.rides.length >= 3 || S.joy < 40) opts.push([par, '¿Quieres descansar?']);
    if (near && nd < 450) { opts.push([par, `¿Quieres subir a ${near.name}?`]); opts.push(['adrian', `Subir a ${near.name}`]); }
    if (!opts.length) opts.push([par, '¿Quieres beber?']);
    const [who, msg] = pick(opts); talk(who, msg);
  }
}

/* =========================================================
   RENDER DEL MUNDO
   ========================================================= */
function renderWorld(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#3d7a2c'; ctx.fillRect(0, 0, cv.width, cv.height);
  const z = ZOOM * DPR, vw = VW / ZOOM, vh = VH / ZOOM, vx = cam.x - vw / 2, vy = cam.y - vh / 2;
  ctx.setTransform(z, 0, 0, z, -vx * z, -vy * z);
  const sx = Math.max(0, vx), sy = Math.max(0, vy), ex = Math.min(WW, vx + vw), ey = Math.min(WH, vy + vh);
  if (ex > sx && ey > sy) ctx.drawImage(ground, sx * GS, sy * GS, (ex - sx) * GS, (ey - sy) * GS, sx, sy, ex - sx, ey - sy);
  // brillos y barcos en el lago
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 18; i++) { const a = i * 2.4, rr2 = (i % 5) / 5 * .8; const x = CX + Math.cos(a) * LAKE.rx * rr2, y = CY + Math.sin(a) * LAKE.ry * rr2; ell(ctx, x + Math.sin(t + i) * 6, y, 8 + Math.sin(t * 2 + i) * 3, 1.5); }
  for (let i = 0; i < 3; i++) {
    const a = t * .05 + i * TAU / 3, x = CX + Math.cos(a) * LAKE.rx * .6, y = CY + Math.sin(a) * LAKE.ry * .6;
    ctx.fillStyle = '#fff'; poly(ctx, [x - 18, y, x + 18, y, x + 12, y + 8, x - 12, y + 8]); ctx.fillStyle = ['#e63946', '#ffd23f', '#1d6fb8'][i]; poly(ctx, [x, y - 36, x, y - 2, x + 18, y - 4]);
  }
  const vis = (x, y, m) => x > vx - m && x < vx + vw + m && y > vy - m && y < vy + vh + m + 300;
  const list = [];
  trees.forEach(tr => { if (vis(tr.x, tr.y, 80)) list.push({ y: tr.y, f: () => drawTree(ctx, tr, t) }); });
  PLACES.forEach(p => {
    if (!vis(p.x, p.y, p.r + 60)) return;
    list.push({ y: p.y + p.r * .3, f: () => { ctx.save(); ctx.translate(p.x, p.y); drawPlaceSprite(ctx, p, t); ctx.restore(); } });
    if (p.type === 'ride' && p.queue > 0) {
      const n = Math.min(6, Math.ceil(p.queue / 1.5)), tx = -p.dir.y, ty = p.dir.x;
      for (let i = 0; i < n; i++) { const L = p.qLooks[i]; const qx = p.door.x + tx * (26 + i * 20) - p.dir.x * 6, qy = p.door.y + ty * (26 + i * 20) * .6 - p.dir.y * 6; list.push({ y: qy, f: () => drawPerson(ctx, qx, qy, L, t, false, tx > 0 ? 'left' : 'right') }); }
    }
  });
  if (vis(GATE.x, GATE.y, 250)) list.push({ y: GATE.y + 40, f: () => drawGate(ctx, t) });
  npcs.forEach(n => { if (vis(n.x, n.y, 40)) list.push({ y: n.y, f: () => drawPerson(ctx, n.x, n.y, n.L, t, true, n.face) }); });
  list.push({ y: PA.y, f: () => drawPerson(ctx, PA.x, PA.y, PAPA, t, PA.walk, PA.face) });
  list.push({ y: MA.y, f: () => drawPerson(ctx, MA.x, MA.y, MAMA, t, MA.walk, MA.face) });
  const dance = S.bladder >= 92 && !A.walk;
  list.push({ y: A.y, f: () => { drawPerson(ctx, A.x, A.y, ADRIAN, t, A.walk, A.face, dance ? 1 : 0); } });
  list.sort((a, b) => a.y - b.y).forEach(o => o.f());
  // marcador de Adrian
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 1.5;
  const my = A.y - 58 + Math.sin(t * 5) * 2; poly(ctx, [A.x - 6, my, A.x + 6, my, A.x, my + 8]); ctx.stroke();
  text(ctx, 'Adrian', A.x, my - 9, 11, '#fff');
  // destino
  if (A.goal) { const d = A.goal.door; ctx.strokeStyle = 'rgba(255,210,63,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(d.x, d.y, 26 + Math.sin(t * 6) * 4, 14, 0, 0, TAU); ctx.stroke(); }
  // carteles
  PLACES.forEach(p => {
    if (!vis(p.x, p.y, p.r + 80)) return;
    const y = p.y - (p.topH || 100) - 16;
    const z2 = ZONE[p.zone];
    let sub = '';
    if (p.type === 'ride') sub = p.queue > 0 ? `⏳ ${p.queue} s` : '✅ Sin cola';
    if (p.type === 'wc') { label(ctx, p.x, y + 26, '🚻 Servicios', '#26a69a', ''); return; }
    label(ctx, p.x, y, (p.emoji ? p.emoji + ' ' : '') + p.name, p.type === 'ride' ? '#0b3a5c' : '#b5452b', sub);
  });
  // bocadillos
  bubbles = bubbles.filter(b => b.until > S.t);
  bubbles.forEach(b => { const o = b.who === 'adrian' ? A : b.who === 'papa' ? PA : MA; const h = b.who === 'adrian' ? 66 : 54; drawBubble(ctx, o.x, o.y - h, b.msg, 12); });
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function label(c, x, y, s, bg, sub) {
  c.font = '800 13px ui-rounded, "Segoe UI", system-ui, sans-serif';
  const w = Math.max(c.measureText(s).width, sub ? 60 : 0) + 16, h = sub ? 36 : 22;
  c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, x - w / 2 + 2, y - h + 2, w, h, 8);
  c.fillStyle = bg; rr(c, x - w / 2, y - h, w, h, 8);
  text(c, s, x, y - h + 11, 13, '#fff');
  if (sub) text(c, sub, x, y - 10, 12, sub.startsWith('✅') ? '#8ff0a4' : '#ffd23f');
}

/* =========================================================
   PANELES (atracciones, comida, servicios)
   ========================================================= */
function showPanel(html) { toastEl.classList.remove('show'); panelCard.innerHTML = html; panel.hidden = false; actionBtn.hidden = true; panelCard.scrollTop = 0; }
function closePanel() { panel.hidden = true; if (S.mode === 'panel') S.mode = 'world'; }
panel.addEventListener('pointerdown', e => { if (e.target === panel && S.mode === 'panel') closePanel(); });

function openPlace(p, quiet) {
  S.mode = 'panel'; joy = null; A.path = null; A.goal = null; A.target = null;
  const z = ZONE[p.zone];
  if (p.type === 'ride') return rideCard(p);
  if (p.type === 'wc') {
    const msg = S.bladder < 15 ? 'Ahora no quiero hacer pipí' : S.bladder > 80 ? 'Tengo mucho pipí' : 'Vamos ahora y pipí se acabó';
    showPanel(`<div class="big-emoji">🚻</div><h2>Servicios</h2><span class="zone-tag" style="background:#26a69a">${z.name}</span>
      <div class="info ${S.bladder > 80 ? 'bad' : ''}">🚽 Ganas de ir al baño: <b>${Math.round(S.bladder)}%</b><br>Adrian: “${msg}” <button data-act="hear" title="Escuchar" style="border:none;background:#fff;border-radius:50%;width:40px;height:40px;font-size:22px;vertical-align:middle;box-shadow:0 2px 4px rgba(0,0,0,.2)">🔊</button></div>
      <button class="btn" data-act="wc">🚽 Ir al servicio</button><button class="btn ghost" data-act="close">Volver al parque</button>`);
    bindPanel({ wc: () => startWC(p), hear: () => speak(msg, 'adrian') });
    speak(msg, 'adrian'); return;
  }
  // comida
  const full = S.full >= 95;
  const items = p.menu.map((m, i) => `<button data-i="${i}" ${S.money < m.p || (full && !m.dr) ? 'disabled' : ''}><span class="e">${m.e}</span>${m.n}<br><span class="p">${m.p} €</span></button>`).join('');
  showPanel(`<div class="big-emoji">${p.emoji}</div><h2>${p.name}</h2><span class="zone-tag" style="background:#b5452b">${z.name}</span>
    <div class="info">💶 Dinero: <b>${S.money} €</b> · 🍔 Barriga: <b>${Math.round(S.full)}%</b>${full ? '<br>¡Adrian está lleno! Solo puede beber algo.' : ''}</div>
    <div class="menu">${items}</div><p class="small">Las bebidas dan ganas de ir al baño 😉</p>
    <button class="btn ghost" data-act="close">Volver al parque</button>`);
  panelCard.querySelectorAll('.menu button').forEach(b => b.onclick = () => { const m = p.menu[+b.dataset.i]; speak(m.n, 'adrian'); startEat(p, m); });
  bindPanel({});
  if (!quiet) speak(`${p.name}. Elige qué quieres comprar. ${p.menu.map(m => m.n).join('. ')}`, 'mama');
}
function bindPanel(acts) {
  panelCard.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const a = b.dataset.act; if (a === 'close') closePanel(); else if (acts[a]) acts[a](); });
}
function rideCard(p, again) {
  const z = ZONE[p.zone], h = S.height;
  const okAdult = h >= p.minA; // Adrian siempre sube con Papá y Mamá
  let block = '', voice = 'Sube con Papá y Mamá';
  if (S.bladder >= 85) { block = '🚽 Primero hacer pipí'; voice = 'Primero hacer pipí'; }
  else if (S.full <= 8) { block = '🍔 Primero comer'; voice = 'Primero comer'; }
  const req = p.minA > 0 ? fmtH(p.minA) : 'Sin altura mínima';
  const heightMsg = !okAdult ? `<div class="info bad">📏 Adrian mide ${fmtH(h)} y necesita ${fmtH(p.minA)}. ¡Cuando crezca un poco podrá subir!</div>` : '';
  if (!okAdult) voice = 'Eres pequeño. No puedes subir';
  const q = p.queue > 0 ? `⏳ Cola: <b>${p.queue} segundos</b> (${p.queue} personas delante)` : '✅ <b>¡Sin cola!</b> Pasa directamente';
  const times = saved.stamps[p.id] || 0;
  const dis = c => (block || !c) ? 'disabled' : '';
  showPanel(`<div class="big-emoji">${p.emoji}</div><h2>${p.name}</h2><span class="zone-tag">${z.emoji} ${z.name}</span>
    <p>${p.desc}</p>
    <div class="info">📏 Altura: <b>${req}</b><br>${q}<br>⚡ Intensidad: ${'🔥'.repeat(p.int)}${times ? `<br>🏅 Has subido ${times} ${times === 1 ? 'vez' : 'veces'}` : ''}</div>
    ${heightMsg}${block ? `<div class="info bad">${block}</div>` : ''}
    <button class="btn orange" data-act="both" ${dis(okAdult)}>👨‍👩‍👦 Subir con Papá y Mamá</button>
    <button class="btn ghost" data-act="close">Volver al parque</button>`);
  bindPanel({ both: () => startRide(p, ['papa', 'mama']) });
  speak(`${p.name}. ${voice}`, 'mama');
}

/* =========================================================
   ESCENAS
   ========================================================= */
function enterScene(sc) { toastEl.classList.remove('show'); noteEl.hidden = true; scene = sc; S.mode = 'scene'; panel.hidden = true; actionBtn.hidden = true; hudEl.hidden = true; parts = []; }
function leaveScene() { scene = null; S.mode = 'world'; hudEl.hidden = false; }
function backToDoor(p) { A.x = p.door.x; A.y = p.door.y; A.face = 'down'; resetTrail(p.dir.x, p.dir.y); cam.x = A.x; cam.y = A.y; }

function sky(c, z, dark) {
  const g = c.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, dark ? '#0b1d3a' : z.sky[0]); g.addColorStop(1, dark ? '#29466b' : z.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  if (!dark) { c.fillStyle = 'rgba(255,255,255,.8)'; const t = S.t; for (let i = 0; i < 4; i++) { const x = ((i * 260 + t * 12) % (VW + 200)) - 100, y = 60 + i * 37; ell(c, x, y, 40, 14); ell(c, x + 25, y - 8, 26, 12); } }
}
function sceneTitle(c, s, sub) {
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, 10, 10 + safeTop(), VW - 20, sub ? 62 : 42, 14);
  outlinedText(c, s, VW / 2, 31 + safeTop(), 20, '#fff');
  if (sub) text(c, sub, VW / 2, 56 + safeTop(), 14, '#ffd23f');
}
function safeTop() { return 12; }
function ridersOf(comp) { return [ADRIAN, ...comp.map(x => LOOKS[x])]; }
function updParts(dt) {
  parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g ?? 900) * dt; p.life -= dt; });
  parts = parts.filter(p => p.life > 0);
}
function drawParts(c) { parts.forEach(p => { c.globalAlpha = clamp(p.life * 2, 0, 1); c.fillStyle = p.col; circ(c, p.x, p.y, p.r); }); c.globalAlpha = 1; }
function splash(x, y, n, power = 1) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rnd(-1.2, 1.2); const v = rnd(150, 520) * power; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.6, 1.3), r: rnd(2, 6), col: pick(['#bfe9ff', '#ffffff', '#7cc8f2']) }); } }

/* ---------- Cola ---------- */
function startRide(p, comp) {
  S.mode = 'scene';
  const wait = p.queue, N = wait;
  const people = Array.from({ length: N }, () => randLook(Math.random() < .3));
  const z = ZONE[p.zone];
  const fam = ridersOf(comp);
  let elapsed = 0;
  enterScene({
    tap() { },
    update(dt) {
      elapsed += dt;
      if (wait === 0 ? elapsed > 1.6 : elapsed >= wait + .5) {
        passTime(wait * 1.5);
        rollQueue(p);
        enterScene(makeRideScene(p, comp));
      }
    },
    draw(c, t) {
      sky(c, z, false);
      const gy = VH * .55; c.fillStyle = z.ground; c.fillRect(0, gy, VW, VH - gy);
      // atracción al fondo
      const sz = Math.min(VW * .55 / (p.r * 2), VH * .4 / (p.topH || 150));
      c.save(); c.translate(VW * .74, gy + 10); c.scale(sz, sz); drawPlaceSprite(c, p, t); c.restore();
      // recorrido de la cola
      const cs = clamp(Math.min(VW, VH) / 330, 1.1, 2);
      const pts = [[VW * .66, VH * .92], [VW * .07, VH * .92], [VW * .07, VH * .8], [VW * .58, VH * .8], [VW * .58, VH * .68], [VW * .07, VH * .68]];
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = '#8d6e63'; c.lineWidth = 30 * cs; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      c.strokeStyle = '#e2d2b0'; c.lineWidth = 25 * cs; c.stroke();
      // entrada
      c.fillStyle = '#c1121f'; c.fillRect(VW * .66 + 8, VH * .92 - 46 * cs, 8, 46 * cs); c.fillRect(VW * .66 + 44 * cs, VH * .92 - 46 * cs, 8, 46 * cs);
      c.fillStyle = '#ffd23f'; rr(c, VW * .66, VH * .92 - 56 * cs, 52 * cs + 8, 14 * cs, 4); text(c, 'ENTRADA', VW * .66 + 26 * cs + 4, VH * .92 - 49 * cs, 9 * cs, '#7a0000');
      const segL = []; let tot = 0; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segL.push(l); tot += l; }
      const at = d => { if (d < 0) return { x: pts[0][0] - d, y: pts[0][1], face: 'right' }; for (let i = 0; i < segL.length; i++) { if (d <= segL[i]) { const q = d / segL[i]; const x = lerp(pts[i][0], pts[i + 1][0], q), y = lerp(pts[i][1], pts[i + 1][1], q); const dx = pts[i][0] - pts[i + 1][0], dy = pts[i][1] - pts[i + 1][1]; return { x, y, face: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down') }; } d -= segL[i]; } return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], face: 'right' }; };
      const sp = 26 * cs;
      const e = Math.min(elapsed, wait); const fr = e % 1; const st = Math.floor(e) + smooth(Math.min(1, fr / .45));
      const draws = [];
      people.forEach((L, i) => { const slot = i - st; if (slot < -1.2) return; const q = at(slot * sp); draws.push({ y: q.y, f: () => { c.globalAlpha = clamp(1 + slot, 0, 1); drawPerson(c, q.x, q.y, Object.assign({}, L, { s: L.s * cs }), t, fr < .45 && e < wait, q.face); c.globalAlpha = 1; } }); });
      fam.forEach((L, j) => { const slot = N + j - st + (wait === 0 ? -Math.min(1, elapsed) * 1.5 : 0); const q = at(slot * sp); draws.push({ y: q.y + .1, f: () => drawPerson(c, q.x, q.y, Object.assign({}, L, { s: L.s * cs }), t, fr < .45 && e < wait, q.face) }); });
      draws.sort((a, b) => a.y - b.y).forEach(d => d.f());
      const a0 = at((N - st) * sp); outlinedText(c, '⬇ Adrian', a0.x, a0.y - 70 * cs * .84, 13 * cs * .9, '#ffd23f');
      // texto
      const left = Math.max(0, Math.ceil(wait - elapsed));
      sceneTitle(c, `Cola de ${p.name}`, wait ? `${Math.max(0, N - Math.floor(e))} personas delante de Adrian` : '');
      c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, VW / 2 - 95, 90, 190, 70, 18);
      if (wait) { text(c, 'Tiempo de espera', VW / 2, 108, 14, '#555'); outlinedText(c, `⏳ ${left} s`, VW / 2, 138, 30, '#e63946', '#fff'); }
      else outlinedText(c, '¡Sin cola! 🎉', VW / 2, 125, 26, '#2a9d8f', '#fff');
    }
  });
}

/* ---------- Atracciones ---------- */
function makeRideScene(p, comp) {
  const k = p.look;
  if (['hyper', 'loops', 'launch', 'wood', 'mine', 'kids', 'volcano', 'flume'].includes(k)) return trackScene(p, comp);
  if (k === 'tower') return towerScene(p, comp);
  if (k === 'rapids') return rapidsScene(p, comp);
  if (k === 'swing') return swingScene(p, comp);
  if (k === 'dome') return domeScene(p, comp);
  if (k === 'boats') return boatsScene(p, comp);
  return spinScene(p, comp);
}
function rideDone(p, comp) {
  const fam = comp.length;
  let joy = 6 + p.int * 2 + (fam ? 4 : 0);
  let extra = '';
  if (p.int >= 4 && S.full > 88) { joy -= 8; extra = '<div class="info warn">🤢 Adrian acababa de comer mucho y se ha mareado un poco…</div>'; }
  if (['volcano', 'flume', 'rapids', 'boats'].includes(p.look)) extra += '<div class="info">💦 ¡Habéis acabado empapados!</div>';
  S.joy = clamp(S.joy + joy, 0, 100); S.bladder = clamp(S.bladder + 3, 0, 100); S.full = clamp(S.full - 3, 0, 100);
  passTime(8);
  S.rides.push(p.id);
  const first = !saved.stamps[p.id];
  saved.stamps[p.id] = (saved.stamps[p.id] || 0) + 1; persist();
  backToDoor(p);
  leaveScene(); S.mode = 'panel';
  const doneTxt = `${p.name} se acabó`;
  const famTxt = fam === 2 ? 'con Papá y Mamá' : fam ? `con ${comp[0] === 'papa' ? 'Papá' : 'Mamá'}` : 'solo';
  showPanel(`<div class="big-emoji">${p.emoji}</div><h2>¡${p.name}!</h2>
    <div class="stars">${'⭐'.repeat(Math.min(5, 2 + p.int))}</div>
    <p style="text-align:center;font-size:20px;font-weight:800">Adrian: “${doneTxt}”</p>
    <p style="text-align:center">Ha subido ${famTxt}. 😊 Alegría +${Math.max(0, joy)}</p>
    ${first ? `<div class="info">🏅 ¡Nuevo sello en el pasaporte! (${Object.keys(saved.stamps).filter(id => RIDES.some(r => r.id === id)).length}/${RIDES.length})</div>` : ''}${extra}
    <button class="btn orange" data-act="again">🔁 ¡Otra vez!</button>
    <button class="btn" data-act="close">🚶 Seguir paseando</button>`);
  bindPanel({ again: () => rideCard(p, true) });
  speak(doneTxt, 'adrian');
}
function rideHUD(c, p, extra) { sceneTitle(c, `${p.emoji} ${p.name}`, extra); }
function carRiders(c, riders, x0, dx, y, sc, hands, face = 'down') {
  riders.forEach((L, i) => {
    const hx = x0 + i * dx;
    if (hands) { c.strokeStyle = L.skin; c.lineWidth = 3 * sc; c.lineCap = 'round'; line(c, hx - 5 * sc, y + 4 * sc, hx - 9 * sc, y - 12 * sc); line(c, hx + 5 * sc, y + 4 * sc, hx + 9 * sc, y - 12 * sc); }
    drawHead(c, hx, y, L, sc * .9, face);
  });
}

function trackScene(p, comp) {
  const riders = ridersOf(comp);
  const look = p.look, water = look === 'volcano' || look === 'flume';
  const prof = water ? PROF.splash : PROF[look];
  const hf = { hyper: .62, loops: .48, launch: .48, wood: .5, mine: .42, kids: .32, volcano: .55, flume: .48 }[look];
  let maxh = 0; for (let u = 0; u <= 1; u += .01) maxh = Math.max(maxh, prof(u));
  const W = VW, H = VH, base = H * .84, kk = H * hf / maxh, x0 = W * .03, x1 = W * .97;
  const loops = LOOPS[look] || [];
  const pts = []; let li = 0;
  for (let i = 0; i <= 240; i++) {
    const u = i / 240, x = lerp(x0, x1, u), y = base - prof(u) * kk; pts.push([x, y]);
    if (li < loops.length && u >= loops[li].u) { const R = Math.min(H * .11, W * .085) * (loops[li].R / 34), cx = x, cy = y - R; for (let j = 1; j <= 48; j++) { const th = Math.PI / 2 - j / 48 * TAU; pts.push([cx + R * Math.cos(th), cy + R * Math.sin(th)]); } li++; }
  }
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1];
  let iPeak = 0; for (let i = 0; i < pts.length * .5; i++) if (pts[i][1] < pts[iPeak][1]) iPeak = i;
  const g = 1500 * (H / 800), chain = H * .17, cs = clamp(Math.min(W, H) / 380, 1, 2);
  const launch = look === 'launch';
  const hAt = s => { const i = idxAt(s); return base - pts[i][1]; };
  function idxAt(s) { let lo = 0, hi = L.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= s) lo = m; else hi = m - 1; } return Math.min(lo, pts.length - 2); }
  function posAt(s) { s = clamp(s, 0, total); const i = idxAt(s); const q = (s - L[i]) / ((L[i + 1] - L[i]) || 1); return { x: lerp(pts[i][0], pts[i + 1][0], q), y: lerp(pts[i][1], pts[i + 1][1], q), a: Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) }; }
  const poolStart = water ? x0 + (x1 - x0) * .66 : 1e9;
  let s = 0, v = 0, E = 0, launched = false, wait = 1.0, end = 0, splashed = false, shake = 0, maxv = 1;
  const carLen = 40 * cs;
  const others = [randLook(), randLook(true), randLook(), randLook()];
  const z = ZONE[p.zone];
  return {
    tap() { },
    update(dt) {
      if (wait > 0) { wait -= dt; return; }
      if (end) { end += dt; v = Math.max(0, v - v * 3 * dt); s = Math.min(total, s + v * dt); if (end > 1.6) rideDone(p, comp); return; }
      const h = hAt(s);
      if (launch) {
        if (!launched) { const v0 = Math.sqrt(2 * g * (maxh * kk - h)) * 1.05 + 120; v += v0 / .7 * dt; if (v >= v0) { launched = true; E = .5 * v * v + g * h; } }
        else v = Math.sqrt(Math.max(2 * (E - g * h), (H * .12) ** 2));
      } else if (s < L[iPeak]) { v = chain; }
      else { if (!E) E = .5 * chain * chain + g * (base - pts[iPeak][1]); v = Math.sqrt(Math.max(2 * (E - g * h), (H * .1) ** 2)); }
      if (E) E -= E * .02 * dt;
      const pos = posAt(s);
      if (water && pos.x > poolStart) { if (!splashed) { splashed = true; splash(pos.x, base, 90, cs); shake = .5; } v = Math.max(H * .08, v - v * 2.2 * dt); E = .5 * v * v + g * h; }
      s += v * dt; maxv = Math.max(maxv, v);
      if (s >= total - 1) { s = total; end = .001; }
      if (v > H * .9) shake = Math.max(shake, .1);
      shake = Math.max(0, shake - dt);
      updParts(dt);
    },
    draw(c, t) {
      c.save();
      if (shake > 0) c.translate(rnd(-4, 4), rnd(-4, 4));
      sky(c, z, false);
      // decorado de fondo
      if (look === 'volcano') { c.fillStyle = '#6b4a3a'; poly(c, [W * .05, base, W * .3, base - H * .62, W * .42, base - H * .62, W * .7, base]); c.fillStyle = '#ff7b00'; ell(c, W * .36, base - H * .62, W * .06, 6); c.fillStyle = 'rgba(120,120,120,.4)'; for (let i = 0; i < 4; i++) { const q = (t * .25 + i / 4) % 1; circ(c, W * .36, base - H * .62 - q * 120, 10 + q * 30); } }
      if (look === 'flume' || look === 'mine') { c.fillStyle = look === 'mine' ? '#9c4f2b' : '#8c6a4a'; poly(c, [0, base, W * .15, base - H * .35, W * .35, base - H * .25, W * .55, base - H * .45, W * .8, base - H * .2, W, base - H * .3, W, base]); }
      if (look === 'hyper') { c.fillStyle = '#c5d3dd'; for (let i = 0; i < 4; i++) poly(c, [W * (.1 + i * .25) - 80, base, W * (.1 + i * .25), base - H * (.25 + (i % 2) * .12), W * (.1 + i * .25) + 80, base]); }
      c.fillStyle = z.ground; c.fillRect(0, base, W, H - base);
      if (water) { c.fillStyle = '#3b9ae0'; c.fillRect(poolStart - 20, base - 8, W - poolStart + 20, 30); c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 8; i++) ell(c, poolStart + ((i * 70 + t * 40) % (W - poolStart)), base - 4, 14, 2); }
      // soportes
      c.strokeStyle = p.sup || '#888'; c.lineWidth = 3;
      for (let i = 0; i < pts.length; i += 6) { if (pts[i][1] < base - 4) line(c, pts[i][0], pts[i][1] + 3, pts[i][0], base); }
      if (look === 'wood') { c.lineWidth = 1.5; for (let i = 0; i + 6 < pts.length; i += 6) { line(c, pts[i][0], base, pts[i + 6][0], pts[i + 6][1]); line(c, pts[i + 6][0], base, pts[i][0], pts[i][1]); } }
      // vía
      const trackCol = p.track || '#555';
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (water) { c.strokeStyle = '#3b9ae0'; c.lineWidth = 16; } else { c.strokeStyle = trackCol; c.lineWidth = 7; }
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      c.strokeStyle = water ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke();
      if (p.track2) { // segundo tren de Stampida
        c.strokeStyle = p.track2; c.lineWidth = 7; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y + 18) : c.moveTo(x, y + 18)); c.stroke();
        const ps = posAt(Math.max(0, s - 30 + Math.sin(t * 2) * 25));
        c.save(); c.translate(ps.x, ps.y + 18 - 8 * cs); c.rotate(ps.a); c.fillStyle = '#1d4ed8'; rr(c, -20 * cs, -6 * cs, 40 * cs, 12 * cs, 4); carRiders(c, others.slice(0, 2), -8 * cs, 14 * cs, -12 * cs, cs, v > H * .7); c.restore();
      }
      // tren
      const fast = v > H * .7;
      for (let j = 2; j >= 0; j--) {
        const ps = posAt(s - j * carLen);
        c.save(); c.translate(ps.x, ps.y - 8 * cs); c.rotate(ps.a);
        const rs = j === 0 ? riders : others.slice(j, j + 2);
        carRiders(c, rs, -(rs.length - 1) * 6 * cs, 12 * cs, -12 * cs, cs, fast);
        if (water) { c.fillStyle = look === 'flume' ? '#7a4a1f' : '#8b5a2b'; c.beginPath(); c.moveTo(-22 * cs, -6 * cs); c.lineTo(22 * cs, -6 * cs); c.quadraticCurveTo(24 * cs, 8 * cs, 0, 8 * cs); c.quadraticCurveTo(-24 * cs, 8 * cs, -22 * cs, -6 * cs); c.fill(); }
        else { c.fillStyle = j === 0 ? '#ffd23f' : (p.track === '#ffb703' ? '#e63946' : '#ffd23f'); rr(c, -19 * cs, -6 * cs, 38 * cs, 12 * cs, 4); c.fillStyle = trackCol; c.fillRect(-19 * cs, 2 * cs, 38 * cs, 3 * cs); }
        c.restore();
      }
      drawParts(c);
      const head = posAt(s);
      if (fast) outlinedText(c, ['¡AAAAH!', '¡UAAAU!'][Math.floor(t * 1.5) % 2], head.x, head.y - 50 * cs, 18 * cs, '#fff', '#e63946');
      if (wait > 0) outlinedText(c, wait > .5 ? '¡Abrochaos los cinturones!' : '¡Allá vamos!', W / 2, H * .42, 22, '#fff', '#0b3a5c');
      if (!launch && s < L[iPeak] && wait <= 0) text(c, 'clac · clac · clac…', head.x, head.y - 44 * cs, 13, '#333');
      if (launch && !launched && wait <= 0) outlinedText(c, '3… 2… 1… ¡LANZAMIENTO!', W / 2, H * .42, 22, '#ffd23f', '#7b2d8e');
      if (splashed && end < 1) outlinedText(c, '¡SPLASH! 💦', W / 2, H * .4, 34, '#fff', '#1d7fb8');
      c.restore();
      const kmh = Math.round(v / (H / 800) / 9 * ((p.kmh || 80) / 135));
      rideHUD(c, p, `💨 ${kmh} km/h`);
    }
  };
}

function towerScene(p, comp) {
  const riders = ridersOf(comp), z = ZONE.mex; let T = 0;
  const others = Array.from({ length: 6 }, () => randLook());
  return {
    tap() { },
    update(dt) { T += dt; if (T > 8.6) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, base = H * .9, top = H * .24, cs = clamp(Math.min(W, H) / 380, 1, 2);
      let y, txt = '';
      if (T < .8) y = base - 40; else if (T < 4.8) { y = lerp(base - 40, top + 40, smooth((T - .8) / 4)); txt = 'Subiendo… 😬'; } else if (T < 6.4) { y = top + 40; txt = T < 5.3 ? '3…' : T < 5.8 ? '2…' : '1…'; } else if (T < 7) { const q = (T - 6.4) / .6; y = lerp(top + 40, base - 140, q * q); txt = '¡¡AAAAAAH!!'; } else { const q = clamp((T - 7) / .8, 0, 1); y = lerp(base - 140, base - 40, smooth(q)); txt = T < 7.8 ? '¡Uffff!' : '¡Otra vez!'; }
      c.save(); if (T > 6.4 && T < 7.1) c.translate(rnd(-5, 5), rnd(-5, 5));
      sky(c, z, false);
      c.fillStyle = '#b08d57'; poly(c, [W * .05, base, W * .35, base, W * .3, base - H * .1, W * .1, base - H * .1]); poly(c, [W * .65, base, W * .95, base, W * .9, base - H * .14, W * .7, base - H * .14]);
      c.fillStyle = z.ground; c.fillRect(0, base, W, H - base);
      c.fillStyle = '#cfd3d6'; c.fillRect(W / 2 - 14, top, 28, base - top); c.fillStyle = '#9aa3a8'; c.fillRect(W / 2 - 14, top, 7, base - top);
      c.fillStyle = '#e9c46a'; poly(c, [W / 2 - 40, top, W / 2 + 40, top, W / 2 + 20, top - 30, W / 2 - 20, top - 30]); emoji(c, '🦅', W / 2, top - 52, 40);
      text(c, '86 m', W / 2 + 70, top + 10, 16, '#333');
      // asientos
      const all = [...riders, ...others].slice(0, 6), sp = 26 * cs;
      c.fillStyle = '#e63946'; rr(c, W / 2 - 90 * cs, y - 6, 180 * cs, 14, 5);
      all.forEach((L, i) => {
        const x = W / 2 + (i - 2.5) * sp;
        c.strokeStyle = L.pants; c.lineWidth = 4 * cs; c.lineCap = 'round'; const sw = T > 6.4 && T < 7 ? -8 : Math.sin(t * 4 + i) * 3; line(c, x - 3 * cs, y + 8, x - 3 * cs + sw, y + 24 * cs); line(c, x + 3 * cs, y + 8, x + 3 * cs - sw, y + 24 * cs);
        c.fillStyle = L.shirt; rr(c, x - 7 * cs, y - 20 * cs, 14 * cs, 16 * cs, 4);
        drawHead(c, x, y - 28 * cs, L, cs * .95);
      });
      outlinedText(c, '⬇ Adrian', W / 2 - 2.5 * sp, y - 58 * cs, 13 * cs, '#ffd23f');
      if (txt) outlinedText(c, txt, W / 2, H * .5, 30, '#fff', '#e63946');
      c.restore();
      rideHUD(c, p, `Altura: ${Math.round(clamp((base - 40 - y) / (base - top - 80), 0, 1) * 86)} m`);
    }
  };
}

function rapidsScene(p, comp) {
  const riders = ridersOf(comp), z = ZONE.fw; let T = 0, rot = 0, sp = 0, wf = false;
  const seats = [...riders, ...Array.from({ length: 6 - riders.length }, () => randLook(Math.random() < .4))];
  return {
    tap() { },
    update(dt) { T += dt; rot += dt * (.6 + Math.sin(T * 1.3) * .9); sp += dt; if (Math.random() < dt * 2.2) splash(VW / 2 + rnd(-80, 80), VH * .6 + rnd(-30, 30), 14, .6); if (T > 4 && !wf) { wf = true; } if (wf && T < 5.5) for (let i = 0; i < 3; i++) parts.push({ x: VW / 2 + rnd(-60, 60), y: VH * .2, vx: rnd(-20, 20), vy: rnd(100, 300), life: 1, r: rnd(2, 5), col: '#cfefff' }); updParts(dt); if (T > 9) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 380, 1, 2);
      c.fillStyle = '#a0522d'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#8b4513'; for (let i = 0; i < 12; i++) { const x = ((i * 120 - T * 140) % (W + 240) + W + 240) % (W + 240) - 120; poly(c, [x, 0, x + 80, 0, x + 40, H * .3]); poly(c, [x + 30, H, x + 110, H, x + 70, H * .78]); }
      c.fillStyle = '#2f8fd6'; c.fillRect(0, H * .3, W, H * .5);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
      for (let i = 0; i < 30; i++) { const x = ((i * 97 - T * 260) % (W + 100) + W + 100) % (W + 100) - 50, y = H * .32 + (i * 53 % (H * .46)); c.beginPath(); c.arc(x, y, 12, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      c.fillStyle = '#6b6b6b'; for (let i = 0; i < 5; i++) { const x = ((i * 300 - T * 260) % (W + 300) + W + 300) % (W + 300) - 150; ell(c, x, H * (.35 + (i % 3) * .2), 26, 14); }
      if (wf && T < 6) { c.fillStyle = 'rgba(200,235,255,.7)'; c.fillRect(W / 2 - 60, 0, 120, H * .55); outlinedText(c, '¡CASCADA! 💦', W / 2, H * .25, 30, '#fff', '#1d7fb8'); }
      const rx = W / 2 + Math.sin(T * .7) * W * .12, ry = H * .58 + Math.sin(T * 2.1) * 12;
      c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, rx, ry + 10, 82 * cs, 46 * cs);
      c.fillStyle = '#ffb703'; ell(c, rx, ry, 78 * cs, 44 * cs); c.fillStyle = '#e63946'; ell(c, rx, ry, 58 * cs, 30 * cs); c.fillStyle = '#ffd23f'; ell(c, rx, ry, 18 * cs, 10 * cs);
      const hs = seats.map((L, i) => { const a = rot + i * TAU / 6; return { L, x: rx + Math.cos(a) * 52 * cs, y: ry + Math.sin(a) * 26 * cs - 14 * cs, me: i === 0 }; }).sort((a, b) => a.y - b.y);
      hs.forEach(h => { c.fillStyle = h.L.shirt; rr(c, h.x - 8 * cs, h.y, 16 * cs, 14 * cs, 4); drawHead(c, h.x, h.y - 4 * cs, h.L, cs); if (h.me) outlinedText(c, 'Adrian', h.x, h.y - 22 * cs, 11 * cs, '#ffd23f'); });
      drawParts(c);
      rideHUD(c, p, '¡Agarraos fuerte!');
    }
  };
}

function swingScene(p, comp) {
  const riders = ridersOf(comp), z = ZONE.pol; let T = 0, ang = 0;
  const seats = [randLook(), ...riders, randLook(), randLook(true)].slice(0, 5);
  return {
    tap() { },
    update(dt) { T += dt; const amp = T < 6 ? Math.min(1.3, .1 + T * .25) : Math.max(0, 1.3 - (T - 6) * .5); ang = amp * Math.sin(T * 1.9); if (T > 9.2) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 380, 1, 2), px = W / 2, py = H * .2, Lr = H * .45, base = H * .92;
      sky(c, z, false);
      c.fillStyle = '#4aa3df'; c.fillRect(0, base - 30, W, 40); c.fillStyle = z.ground; c.fillRect(0, base, W, H - base);
      c.strokeStyle = '#7a4a1f'; c.lineWidth = 14; line(c, px, py, px - W * .3, base); line(c, px, py, px + W * .3, base);
      c.save(); c.translate(px, py); c.rotate(ang);
      c.strokeStyle = '#555'; c.lineWidth = 8; line(c, 0, 0, 0, Lr);
      const hw = Math.min(W * .42, 200 * cs);
      seats.forEach((L, i) => { const x = (i - 2) * hw / 2.6; drawHead(c, x, Lr - 18 * cs, L, cs * 1.1); if (Math.abs(ang) > 1) { c.strokeStyle = L.skin; c.lineWidth = 3 * cs; line(c, x - 6 * cs, Lr - 12 * cs, x - 10 * cs, Lr - 30 * cs); line(c, x + 6 * cs, Lr - 12 * cs, x + 10 * cs, Lr - 30 * cs); } });
      c.fillStyle = '#8b5a2b'; c.beginPath(); c.moveTo(-hw, Lr - 10); c.quadraticCurveTo(0, Lr + 40 * cs, hw, Lr - 10); c.lineTo(hw * .9, Lr + 10 * cs); c.quadraticCurveTo(0, Lr + 60 * cs, -hw * .9, Lr + 10 * cs); c.closePath(); c.fill();
      c.fillStyle = '#e63946'; c.fillRect(-hw, Lr - 12, hw * 2, 6); c.fillStyle = '#ffd23f'; for (let i = -4; i <= 4; i++) circ(c, i * hw / 5, Lr + 8 * cs, 4);
      outlinedText(c, '⬇ Adrian', -hw / 2.6, Lr - 52 * cs, 12 * cs, '#ffd23f');
      c.restore();
      c.fillStyle = '#ffd23f'; circ(c, px, py, 12);
      if (Math.abs(ang) > 1.1) outlinedText(c, '¡WIIIII!', W / 2, H * .1 + 60, 30, '#fff', '#e63946');
      rideHUD(c, p, '');
    }
  };
}

function spinScene(p, comp) {
  const riders = ridersOf(comp), z = ZONE[p.zone]; let T = 0, ang = 0;
  const n = 8, cars = Array.from({ length: n }, (_, i) => i === 0 ? riders : [randLook(Math.random() < .5), randLook()].slice(0, 1 + (i % 2)));
  return {
    tap() { },
    update(dt) { T += dt; const w = T < 5 ? Math.min(2.4, T * .7) : Math.max(0, 2.4 - (T - 5) * .9); ang += w * dt * (p.int >= 3 ? 1.2 : .8); if (T > 8.2) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 380, 1, 2), cx = W / 2, cy = H * .62, R = Math.min(W * .4, H * .32);
      sky(c, z, false);
      c.fillStyle = z.ground; c.fillRect(0, H * .5, W, H * .5);
      c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, cx, cy + 14, R * 1.08, R * .48);
      c.fillStyle = p.color || '#e63946'; ell(c, cx, cy, R * 1.05, R * .45);
      const items = cars.map((rs, i) => { const a = ang + i * TAU / n; const el = p.theme === 'snake' ? 60 + Math.sin(a * 2 + T) * 45 : p.theme === 'planes' ? 50 + Math.sin(T * 1.5 + i) * 20 : 10 + Math.sin(T * 3 + i) * 6; return { rs, x: cx + Math.cos(a) * R * .8, y: cy + Math.sin(a) * R * .34 - el * cs, z: Math.sin(a), me: i === 0 }; });
      const drawCar = it => {
        c.strokeStyle = '#666'; c.lineWidth = 3; line(c, cx, cy - 80 * cs, it.x, it.y);
        if (p.theme === 'planes') { c.fillStyle = '#ffbe0b'; ell(c, it.x, it.y + 6 * cs, 26 * cs, 10 * cs); c.fillStyle = '#e63946'; c.fillRect(it.x - 6 * cs, it.y - 4 * cs, 12 * cs, 26 * cs); }
        else { c.fillStyle = it.me ? '#ffd23f' : ['#06d6a0', '#3a86ff', '#ff006e', '#fb5607'][Math.abs(Math.round(it.x)) % 4]; rr(c, it.x - 24 * cs, it.y - 4 * cs, 48 * cs, 20 * cs, 6); }
        carRiders(c, it.rs, it.x - (it.rs.length - 1) * 7 * cs, 14 * cs, it.y - 8 * cs, cs, T > 2 && T < 6);
        if (it.me) outlinedText(c, 'Adrian', it.x, it.y - 30 * cs, 11 * cs, '#ffd23f');
      };
      items.filter(i => i.z < 0).sort((a, b) => a.y - b.y).forEach(drawCar);
      if (p.theme === 'snake') { c.strokeStyle = '#2a9d8f'; c.lineWidth = 26 * cs; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx, cy); c.bezierCurveTo(cx + 60 * cs, cy - 60 * cs, cx - 60 * cs, cy - 110 * cs, cx, cy - 150 * cs); c.stroke(); c.fillStyle = '#2a9d8f'; ell(c, cx + 10 * cs, cy - 160 * cs, 34 * cs, 22 * cs); c.fillStyle = '#ffd23f'; circ(c, cx + 22 * cs, cy - 168 * cs, 5 * cs); c.fillStyle = '#e63946'; poly(c, [cx - 12 * cs, cy - 178 * cs, cx, cy - 210 * cs, cx + 12 * cs, cy - 178 * cs]); }
      else if (p.theme === 'pagoda') { c.fillStyle = '#888'; c.fillRect(cx - 8 * cs, cy - 110 * cs, 16 * cs, 110 * cs); c.fillStyle = '#c1121f'; poly(c, [cx - 70 * cs, cy - 100 * cs, cx + 70 * cs, cy - 100 * cs, cx, cy - 150 * cs]); }
      else if (p.look === 'carousel') { c.fillStyle = '#ddd'; c.fillRect(cx - 6, cy - 120 * cs, 12, 120 * cs); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#f4a261' : '#fff'; poly(c, [cx, cy - 170 * cs, cx - R * 1.1 + i * R * .22, cy - 100 * cs, cx - R * 1.1 + (i + 1) * R * .22, cy - 100 * cs]); } }
      else { c.fillStyle = '#888'; c.fillRect(cx - 8 * cs, cy - 100 * cs, 16 * cs, 100 * cs); c.fillStyle = p.color; circ(c, cx, cy - 100 * cs, 16 * cs); }
      items.filter(i => i.z >= 0).sort((a, b) => a.y - b.y).forEach(drawCar);
      if (T > 3 && T < 6.5) { for (let i = 0; i < 3; i++) emoji(c, '💫', W / 2 + Math.cos(t * 4 + i * 2) * 60, H * .22 + Math.sin(t * 4 + i * 2) * 15, 26); }
      rideHUD(c, p, T > 3 && T < 6 ? '¡Qué mareo!' : '');
    }
  };
}

function domeScene(p, comp) {
  const riders = ridersOf(comp); let T = 0;
  const sea = p.theme === 'sea';
  const crowd = Array.from({ length: 14 }, () => randLook(Math.random() < .4));
  const fish = Array.from({ length: 14 }, () => ({ e: pick(sea ? ['🐠', '🐟', '🐡', '🦀', '🐙', '🪼', '🐢'] : ['🚕', '🚌', '🚗', '🎈', '⭐', '🔎', '🧩']), y: rnd(.15, .85), sp: rnd(.08, .25), o: Math.random(), s: rnd(24, 46) }));
  return {
    tap() { },
    update(dt) { T += dt; if (T > 8.5) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 380, 1, 2);
      c.fillStyle = '#0d0d1a'; c.fillRect(0, 0, W, H);
      const sx = W * .06, sy = H * .1, sw = W * .88, sh = H * .5;
      c.save(); c.beginPath(); c.rect(sx, sy, sw, sh); c.clip();
      c.translate(Math.sin(t * 9) * 3, Math.cos(t * 7) * 3);
      const g = c.createLinearGradient(0, sy, 0, sy + sh);
      if (sea) { g.addColorStop(0, '#2a9df4'); g.addColorStop(1, '#03254c'); } else { g.addColorStop(0, '#ffcf6e'); g.addColorStop(1, '#ff6b6b'); }
      c.fillStyle = g; c.fillRect(sx - 10, sy - 10, sw + 20, sh + 20);
      if (!sea) { c.fillStyle = '#5b2a86'; for (let i = 0; i < 12; i++) { const bx = ((i * 90 - T * 120) % (sw + 180) + sw + 180) % (sw + 180) + sx - 90, bh = 60 + (i * 37 % 120); c.fillRect(bx, sy + sh - bh, 70, bh); c.fillStyle = '#ffe66d'; for (let j = 0; j < 4; j++) c.fillRect(bx + 10 + (j % 2) * 30, sy + sh - bh + 12 + Math.floor(j / 2) * 24, 12, 12); c.fillStyle = '#5b2a86'; } }
      else { c.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 30; i++) circ(c, sx + (i * 61 % sw), sy + sh - ((T * 60 + i * 47) % sh), 3 + i % 4); c.fillStyle = '#c2a05a'; c.fillRect(sx, sy + sh - 20, sw, 20); }
      fish.forEach(f => { const x = sx + sw - ((T * f.sp * sw * 1.3 + f.o * sw) % (sw + 80)); emoji(c, f.e, x, sy + f.y * sh + Math.sin(t * 2 + f.o * 9) * 8, f.s * cs * .8); });
      if (T > 4 && T < 6.5) emoji(c, sea ? '🐋' : '🏆', sx + sw * (1.2 - (T - 4) / 2.5), sy + sh * .45, 90 * cs);
      c.restore();
      c.strokeStyle = '#333'; c.lineWidth = 6; c.strokeRect(sx, sy, sw, sh);
      // público
      const shake = Math.sin(t * 14) * 3;
      const all = [...crowd.slice(0, 5), ...riders, ...crowd.slice(5)];
      const perRow = 7;
      for (let r = 1; r >= 0; r--) for (let i = 0; i < perRow; i++) {
        const idx = r * perRow + i; const L = all[idx]; if (!L) continue;
        const x = W * (.1 + i * .8 / (perRow - 1)), y = H * (.74 + r * .12) + shake;
        c.fillStyle = '#5a1a1a'; rr(c, x - 22 * cs, y - 6 * cs, 44 * cs, 34 * cs, 8);
        drawHead(c, x, y - 4 * cs, L, cs * 1.3, 'up');
        if (riders.includes(L) && L === ADRIAN) outlinedText(c, 'Adrian', x, y - 26 * cs, 12 * cs, '#ffd23f');
      }
      rideHUD(c, p, sea ? '🌊 Bajando al fondo del mar…' : '🔎 ¡Busca las pistas!');
    }
  };
}

function boatsScene(p, comp) {
  const riders = ridersOf(comp), z = ZONE.chi; let T = 0, shots = 0;
  return {
    tap() { shots++; const cs = clamp(Math.min(VW, VH) / 380, 1, 2); for (let i = 0; i < 20; i++) parts.push({ x: VW * .5 + 50 * cs, y: VH * .62, vx: rnd(250, 420), vy: rnd(-420, -250), life: 1, r: rnd(2, 5), col: '#cfefff', g: 700 }); },
    update(dt) { T += dt; if (Math.random() < dt * 1.5) for (let i = 0; i < 18; i++) parts.push({ x: VW * rnd(.7, .95), y: VH * .35, vx: rnd(-380, -200), vy: rnd(-200, 0), life: 1.2, r: rnd(2, 5), col: '#cfefff', g: 600 }); updParts(dt); if (T > 9) rideDone(p, comp); },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 380, 1, 2);
      sky(c, z, false);
      c.fillStyle = '#7d8b6a'; poly(c, [W * .55, H * .5, W * .98, H * .5, W * .9, H * .35, W * .63, H * .35]); c.fillStyle = '#6c7a5a'; poly(c, [W * .63, H * .35, W * .9, H * .35, W * .83, H * .22, W * .7, H * .22]); c.fillStyle = '#5b6a4a'; poly(c, [W * .7, H * .22, W * .83, H * .22, W * .765, H * .1]);
      emoji(c, '🗿', W * .8, H * .38, 44 * cs);
      c.fillStyle = '#2f8fd6'; c.fillRect(0, H * .5, W, H * .5);
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; for (let i = 0; i < 20; i++) { const x = ((i * 97 - T * 80) % (W + 100) + W + 100) % (W + 100) - 50, y = H * .55 + (i * 53 % (H * .4)); c.beginPath(); c.arc(x, y, 10, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      const bx = W * .45, by = H * .68 + Math.sin(t * 2) * 6;
      c.fillStyle = '#c1121f'; c.beginPath(); c.moveTo(bx - 90 * cs, by); c.lineTo(bx + 90 * cs, by); c.quadraticCurveTo(bx + 80 * cs, by + 34 * cs, bx, by + 34 * cs); c.quadraticCurveTo(bx - 80 * cs, by + 34 * cs, bx - 90 * cs, by); c.fill();
      c.fillStyle = '#ffd23f'; c.fillRect(bx - 90 * cs, by - 4, 180 * cs, 6);
      carRiders(c, riders, bx - (riders.length - 1) * 16 * cs, 32 * cs, by - 16 * cs, cs * 1.3, false);
      c.fillStyle = '#555'; rr(c, bx + 50 * cs, by - 30 * cs, 30 * cs, 10 * cs, 3);
      drawParts(c);
      outlinedText(c, 'Toca la pantalla para disparar agua 💦', W / 2, H * .93, 15, '#fff', '#1d7fb8');
      rideHUD(c, p, shots ? `Disparos: ${shots}` : '¡Cuidado con los chorros!');
    }
  };
}

/* ---------- Servicio ---------- */
function startWC(p) {
  const q = S.bladder > 40 && Math.random() < .45 ? rint(1, 3) : 0;
  const people = Array.from({ length: q }, () => randLook(Math.random() < .3));
  const before = S.bladder, caca = S.poo > 50; let T = 0;
  enterScene({
    tap() { },
    update(dt) { T += dt; if (T > q + 5) { S.bladder = 0; S.poo = 0; S.wc++; S.joy = clamp(S.joy + (before > 60 ? 6 : 2), 0, 100); passTime(5 + q); backToDoor(p); leaveScene(); S.warn = {}; say('adrian', caca ? 'Caca se acabó 🚽' : 'Pipí se acabó 🚽'); } },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 170, 1.6, 3.2);
      const fl = H * .7; // línea entre pared y suelo
      c.fillStyle = '#e8f6f8'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#cde7ec'; c.lineWidth = 2; for (let x = 0; x < W; x += 34) line(c, x, 0, x, fl); for (let y = 0; y < fl; y += 34) line(c, 0, y, W, y);
      c.fillStyle = '#bfa58a'; c.fillRect(0, fl, W, H - fl);
      // puertas un poco más altas que Mamá
      const doors = 3, dh = 66 * cs, dw = Math.min(W * .24, 38 * cs);
      const tq = T - q, inside = tq > .8 && tq < 3.6;
      const signs = ['🚹', '🚻', '🚺'];
      for (let i = 0; i < doors; i++) {
        const cx = W * (.2 + i * .3), x = cx - dw / 2;
        c.fillStyle = '#3d5a80'; c.fillRect(x, fl - dh, dw, dh);
        c.fillStyle = i === 1 && inside ? '#e63946' : '#06d6a0'; circ(c, x + dw - 7 * cs, fl - dh * .45, 3 * cs);
        c.fillStyle = '#fff'; circ(c, cx, fl - dh * .74, 11 * cs); emoji(c, signs[i], cx, fl - dh * .74, 14 * cs);
      }
      const qx = W * .5 + 22 * cs, gap = Math.min(30 * cs, (W - 20 * cs - qx) / (q + .5));
      people.forEach((L, i) => { const slot = i - Math.min(q, T); if (slot < -.6) return; c.globalAlpha = clamp(1 + slot * 1.6, 0, 1); drawPerson(c, qx + slot * gap, H * .86, Object.assign({}, L, { s: L.s * cs }), t, false, 'left'); c.globalAlpha = 1; });
      let ax;
      if (tq < 0) ax = qx + (q - Math.min(q, T)) * gap;
      else if (tq < .8) ax = lerp(qx, W * .5, tq / .8);
      else ax = W * .5;
      if (!inside) drawPerson(c, ax, H * .86, Object.assign({}, ADRIAN, { s: ADRIAN.s * cs }), t, tq < .8 && tq >= 0, tq < 0 ? 'left' : tq > 3.6 ? 'down' : 'up', tq < 0 && before > 80 ? 1 : 0);
      drawPerson(c, W * .14, H * .9, Object.assign({}, MAMA, { s: MAMA.s * cs }), t, false, 'right');
      if (tq < 0) sceneTitle(c, '🚻 Servicios', `Hay ${q} ${q === 1 ? 'persona' : 'personas'} esperando… ${Math.ceil(-tq)} s`);
      else if (inside) { sceneTitle(c, '🚻 Servicios', ''); outlinedText(c, tq < 2.6 ? '🎵 la la la…' : '¡FLUSSSH! 🌊', W / 2, H * .25, 26, '#fff', '#1d7fb8'); }
      else if (tq >= 3.6) { sceneTitle(c, '🧼 ¡Lávate las manos!', ''); outlinedText(c, '¡Qué alivio! 😌', W / 2, H * .25, 30, '#fff', '#2a9d8f'); emoji(c, '🫧', W / 2 + Math.sin(t * 3) * 30, H * .62, 13 * cs); }
      else sceneTitle(c, '🚻 Servicios', '');
    }
  });
}

/* ---------- Comer ---------- */
const DESSERTS = ['Crema catalana', 'Helado', 'Churros', 'Algodón de azúcar'];
function startEat(p, item) {
  S.money -= item.p; S.spent += item.p;
  let T = 0;
  enterScene({
    tap() { },
    update(dt) {
      T += dt;
      if (T > 4) {
        S.full = clamp(S.full + item.f, 0, 100); S.joy = clamp(S.joy + item.j, 0, 100);
        S.bladder = clamp(S.bladder + (item.dr ? 18 : 4), 0, 100);
        S.eats.push(item.n); passTime(item.dr ? 6 : 20);
        if (item.dr) S.lastDrink = S.time; else S.pooLoad += item.f;
        backToDoor(p); leaveScene(); openPlace(p, true);
        const act = item.dr ? 'Beber' : DESSERTS.includes(item.n) ? 'Postre' : S.time >= 1140 ? 'Cenar' : 'Comer';
        say('adrian', `${act} se acabó ${item.e}`);
      }
    },
    draw(c, t) {
      const W = VW, H = VH, cs = clamp(Math.min(W, H) / 170, 1.6, 3.2); // misma escala que el baño
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe8c2'); g.addColorStop(1, '#f3c98b'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#c98b5a'; c.fillRect(0, H * .62, W, H * .38);
      emoji(c, p.emoji, W * .15, Math.max(H * .2, 125), 40); emoji(c, '🪴', W * .88, H * .5, 22 * cs);
      const ty = H * .62;
      [[MAMA, W / 2 - 34 * cs], [ADRIAN, W / 2], [PAPA, W / 2 + 34 * cs]].forEach(([L, x]) => drawPerson(c, x, ty - 4, Object.assign({}, L, { s: L.s * cs }), t, false, 'down'));
      // mesa a la medida de la familia
      c.fillStyle = '#fff'; rr(c, W / 2 - 60 * cs, ty - 12 * cs, 120 * cs, 14 * cs, 3 * cs); c.fillStyle = '#8b5a2b'; c.fillRect(W / 2 - 54 * cs, ty + 2 * cs, 4 * cs, 34 * cs); c.fillRect(W / 2 + 50 * cs, ty + 2 * cs, 4 * cs, 34 * cs);
      const sz = Math.max(0, 1 - T / 3.6);
      c.fillStyle = '#eee'; ell(c, W / 2, ty - 11 * cs, 11 * cs, 3 * cs);
      if (sz > .05) emoji(c, item.e, W / 2, ty - 17 * cs, 16 * cs * (.3 + .7 * sz));
      if (Math.floor(T * 2) % 2 === 0 && T < 3.6) outlinedText(c, item.dr ? '¡Glu, glu! 🥤' : '¡Ñam, ñam! 😋', W / 2, ty - 58 * cs, 22, '#fff', '#b5452b');
      sceneTitle(c, `${p.name}`, `${item.e} ${item.n} · ${item.p} €`);
    }
  });
}

/* =========================================================
   MAPA
   ========================================================= */
let mapScale = 1;
function openMap() {
  if (S.mode !== 'world') return;
  S.mode = 'map'; mapModal.hidden = false; actionBtn.hidden = true;
  requestAnimationFrame(drawMap);
}
function drawMap() {
  const w = mapCv.clientWidth || 300, h = w * WH / WW, d = Math.min(2, window.devicePixelRatio || 1);
  mapCv.width = w * d; mapCv.height = h * d; mapCv.style.height = h + 'px';
  const c = mapCv.getContext('2d'); mapScale = w / WW;
  c.setTransform(d * mapScale, 0, 0, d * mapScale, 0, 0);
  c.drawImage(ground, 0, 0, WW, WH);
  ZONES.forEach(z => { const a = (z.a0 + z.a1) / 2, q = P(a, 1460); c.globalAlpha = .75; text(c, z.name, clamp(q.x, 500, WW - 500), clamp(q.y, 110, WH - 90), 130, '#0b3a5c', 'center', 900); c.globalAlpha = 1; });
  PLACES.forEach(p => {
    const col = p.type === 'ride' ? '#e63946' : p.type === 'wc' ? '#26a69a' : '#ff9f1c';
    const R = p.type === 'ride' ? 88 : 70;
    c.fillStyle = col; circ(c, p.x, p.y, R);
    c.fillStyle = '#fff'; circ(c, p.x, p.y, R - 12);
    emoji(c, p.type === 'wc' ? '🚻' : p.emoji, p.x, p.y + 6, R * 1.05);
    if (p.type === 'ride' && saved.stamps[p.id]) emoji(c, '✅', p.x + R * .8, p.y - R * .8, 60);
  });
  c.fillStyle = '#e63946'; c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(A.x, A.y, 70, 0, TAU); c.fill(); c.stroke();
  text(c, 'A', A.x, A.y + 6, 84, '#fff', 'center', 900);
}
mapCv.addEventListener('pointerdown', e => {
  const r = mapCv.getBoundingClientRect(); const x = (e.clientX - r.left) / mapScale, y = (e.clientY - r.top) / mapScale;
  let best = null, bd = 140; PLACES.forEach(p => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } });
  if (best) { closeMap(); goTo(best); }
});
function closeMap() { mapModal.hidden = true; if (S.mode === 'map') S.mode = 'world'; }
function nearestOf(type) { let best = null, bd = 1e9; PLACES.forEach(p => { if (type(p)) { const d = Math.hypot(p.x - A.x, p.y - A.y); if (d < bd) { bd = d; best = p; } } }); return best; }
$('#mapClose').onclick = closeMap;
$('#mapWc').onclick = () => { closeMap(); goTo(nearestOf(p => p.type === 'wc')); };
$('#mapFood').onclick = () => { closeMap(); goTo(nearestOf(p => p.type === 'food' || p.type === 'kiosk')); };
$('#btnMap').onclick = openMap;
$('#btnMe').onclick = () => { if (S && S.mode === 'world') S.camFollow = true; };
actionBtn.onclick = () => { if (nearPlace && S.mode === 'world') openPlace(nearPlace); };

/* ---------- Pasaporte ---------- */
$('#btnPass').onclick = () => {
  if (S.mode !== 'world') return; S.mode = 'panel';
  const got = RIDES.filter(r => saved.stamps[r.id]).length;
  const st = RIDES.map(r => `<div class="stamp ${saved.stamps[r.id] ? 'got' : ''}"><span class="e">${r.emoji}</span>${r.name}${saved.stamps[r.id] ? `<br>×${saved.stamps[r.id]}` : ''}</div>`).join('');
  const hs = HEIGHTS.map(h => `<button data-h="${h}" class="${Math.abs(h - S.height) < .001 ? 'sel' : ''}">${fmtH(h)}</button>`).join('');
  showPanel(`<h2>🏅 Pasaporte de Adrian</h2><p><b>${got}/${RIDES.length}</b> atracciones conseguidas</p>
    <div class="info">Hoy: 🎢 ${S.rides.length} viajes · 🍽️ ${S.eats.length} comidas · 🚻 ${S.wc} visitas al baño · 💶 ${S.spent} € gastados</div>
    <div class="stamps">${st}</div>
    <h3>📏 Altura de Adrian</h3><div class="heights">${hs}</div>
    <button class="btn ghost" data-act="reset">Borrar sellos</button>
    <button class="btn" data-act="close">Cerrar</button>`);
  panelCard.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { S.height = saved.height = +b.dataset.h; persist(); panelCard.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('sel', x === b)); toast(`Adrian mide ${fmtH(S.height)}`); });
  bindPanel({ reset: () => { if (confirm('¿Borrar todos los sellos del pasaporte?')) { saved.stamps = {}; persist(); closePanel(); } } });
};

/* ---------- Fin del día ---------- */
function endDay() {
  S.mode = 'end'; actionBtn.hidden = true;
  const uniq = [...new Set(S.rides)].map(id => PLACES.find(p => p.id === id));
  showPanel(`<div class="big-emoji">🎆</div><h2>¡El parque cierra!</h2>
    <p>Son las 20:00. ¡Qué día tan increíble en PortAventura!</p>
    <div class="info">🎢 Viajes: <b>${S.rides.length}</b> (${uniq.length} atracciones distintas)<br>🍽️ Comidas y bebidas: <b>${S.eats.length}</b><br>🚻 Visitas al baño: <b>${S.wc}</b><br>💶 Dinero gastado: <b>${S.spent} €</b><br>😊 Alegría final: <b>${Math.round(S.joy)}%</b></div>
    <p>${uniq.map(p => p.emoji).join(' ') || 'Mañana hay que subir a más atracciones 😉'}</p>
    <p style="font-weight:800">Adrian: “¡Ha sido el mejor día de mi vida! ¿Volvemos mañana?” 🥰</p>
    <button class="btn big orange" data-act="again">🎟️ ¡Volver otro día!</button>`);
  bindPanel({ again: () => { panel.hidden = true; newDay(); } });
  noteEl.hidden = true; speak('PortAventura se acabó', 'adrian');
}

/* ---------- HUD ---------- */
const bFull = $('#bFull'), bWc = $('#bWc'), bJoy = $('#bJoy'), barWc = $('#barWc'), clockEl = $('#clock'), moneyEl = $('#money');
function hud() {
  clockEl.textContent = '🕙 ' + fmtTime(S.time);
  moneyEl.textContent = `💶 ${S.money} €`;
  bFull.style.width = S.full + '%'; bFull.style.background = S.full < 25 ? '#e63946' : S.full < 50 ? '#ff9f1c' : '#2fbf71';
  bWc.style.width = S.bladder + '%'; bWc.style.background = S.bladder > 80 ? '#e63946' : S.bladder > 55 ? '#ff9f1c' : '#4aa3df';
  barWc.classList.toggle('alert', S.bladder > 80);
  bJoy.style.width = S.joy + '%'; bJoy.style.background = S.joy < 30 ? '#e63946' : '#ffbe0b';
}

/* ---------- Pantalla de inicio ---------- */
const HEIGHTS = [1.00, 1.10, 1.20, 1.30, 1.40, 1.50];
(function title() {
  const box = $('#heights');
  box.innerHTML = HEIGHTS.map(h => `<button data-h="${h}">${fmtH(h)}</button>`).join('');
  const sel = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('sel', Math.abs(+b.dataset.h - saved.height) < .001));
  box.querySelectorAll('button').forEach(b => b.onclick = () => { saved.height = +b.dataset.h; persist(); sel(); });
  sel();
  $('#btnStart').onclick = () => {
    $('#title').hidden = true; $('#title').classList.remove('show'); hudEl.hidden = false;
    newDay(); S.zone = null;
    setTimeout(() => { say('papa', '¡Bienvenido a PortAventura, Adrian!'); setTimeout(() => S && say('adrian', '¡Bien! 🎉'), 1800); }, 500);
    toast('Arrastra para mirar · Toca dos veces para andar', 4000);
  };
})();

/* =========================================================
   BUCLE PRINCIPAL
   ========================================================= */
let last = performance.now(), gt = 0, titleCam = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; gt += dt;
  try {
    if (!S) { // fondo animado detrás del título
      if (!cam) { cam = { x: CX, y: CY }; npcs = Array.from({ length: 40 }, () => makeNpc()); bubbles = []; A = { x: -999, y: -999 }; PA = { x: -999, y: -999 }; MA = { x: -999, y: -999 }; trail = [{ x: 0, y: 0 }]; }
      titleCam += dt * .05; cam.x = CX + Math.cos(titleCam) * 700; cam.y = CY + Math.sin(titleCam) * 520;
      npcs.forEach(n => updateNpc(n, dt));
      renderTitleBg(gt);
    } else if (S.mode === 'world') { updateWorld(dt); if (S.mode === 'world' || S.mode === 'panel') renderWorld(gt); hud(); }
    else if (S.mode === 'scene' && scene) { scene.update(dt); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); if (scene) scene.draw(ctx, gt); else renderWorld(gt); }
    else { npcs.forEach(n => updateNpc(n, dt)); renderWorld(gt); hud(); }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
function renderTitleBg(t) {
  const fakeS = { bladder: 0, t };
  const keep = S; S = fakeS; renderWorld(t); S = keep;
}
requestAnimationFrame(frame);
if (location.hash === '#debug') window.DBG = { get S() { return S; }, get A() { return A; }, PLACES, openPlace, startRide, startWC, startEat, goTo, endDay };

// Evitar zoom / scroll en iOS
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
})();
