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
let emoHook = null;
function emoji(c, e, x, y, size) { if (emoHook && emoHook(c, e, x, y, size)) return; c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(e, x, y); }

/* ---------- screen ---------- */
let UIZ = 1; // tamaño de botones y ventanas (1 en el móvil, hasta 1,6 en tablet)
let VW = 0, VH = 0, DPR = 1, ZOOM = 1, BASE_ZOOM = 1, UZ = 1, ZM = 1; // UZ = zoom con dos dedos · ZM = zoom de cada planta del hotel (1 en el parque)
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, Math.min(window.innerWidth, window.innerHeight) < 600 ? 1.5 : 2); // móvil: 1,5 (menos puntos que pintar, más fluido); tablet: 2
  VW = window.innerWidth; VH = window.innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  BASE_ZOOM = clamp(Math.min(VW, VH) / 430, 0.8, 1.6);
  ZOOM = BASE_ZOOM * UZ * ZM;
  // tablets: botones, barras, mensajes y ventanas crecen con la pantalla (en el móvil se quedan igual: 1)
  UIZ = clamp(Math.min(VW, VH) / 560, 1, 1.6); document.documentElement.style.setProperty('--uiz', UIZ);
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
    p1: [M('Paella', '🥘', 9, 30, 0, 6), M('Fideuá', '🍤', 9, 30, 0, 6), M('Ensalada', '🥗', 6, 25, 0, 4), M('Gazpacho', '🍅', 6, 25, 0, 4)],
    p2: [M('Pescado frito', '🐟', 11, 35, 0, 6), M('Calamares', '🦑', 10, 35, 0, 6), M('Merluza a la plancha', '🐟', 12, 35, 0, 5), M('Pollo al horno', '🍗', 10, 35, 0, 6)],
    pos: [M('Crema catalana', '🍮', 5, 12, 0, 8), M('Flan', '🍮', 4, 12, 0, 7), M('Helado de vainilla', '🍨', 4, 12, 0, 9), M('Fruta', '🍎', 3, 10, 0, 5)] },
  { id: 'heladeria', type: 'kiosk', name: 'Heladería del Port', zone: 'med', a: 78, d: 830, r: 45, color: '#ff8fab', emoji: '🍦',
    menu: [M('Helado', '🍦', 4, 10, 0, 12), M('Granizado', '🧊', 4, 5, 1, 10), M('Churros', '🥖', 5, 20, 0, 10), M('Agua', '💧', 2, 0, 1, 2)] },
  { id: 'charro', type: 'food', name: 'Hacienda El Charro', zone: 'mex', a: 60, d: 1300, r: 75, wall: '#f6d7a7', roof: '#b5452b', emoji: '🌯',
    p1: [M('Nachos', '🧀', 7, 30, 0, 7), M('Sopa de tortilla', '🥣', 6, 25, 0, 4), M('Guacamole', '🥑', 6, 25, 0, 5), M('Ensalada', '🥗', 6, 25, 0, 4)],
    p2: [M('Fajitas', '🫓', 12, 35, 0, 7), M('Burrito', '🌯', 11, 35, 0, 7), M('Chili con carne', '🌶️', 11, 35, 0, 5), M('Alitas al horno', '🍗', 10, 35, 0, 7)],
    pos: [M('Churros', '🥖', 5, 12, 0, 9), M('Arroz con leche', '🍚', 4, 12, 0, 7), M('Helado de chocolate', '🍫', 4, 12, 0, 9), M('Flan', '🍮', 4, 12, 0, 7)] },
  { id: 'cantina', type: 'food', name: 'La Cantina', zone: 'mex', a: 45, d: 820, r: 70, wall: '#f2a65a', roof: '#2a9d8f', emoji: '🌮',
    p1: [M('Macarrones', '🍝', 7, 30, 0, 7), M('Quesadilla', '🧀', 7, 30, 0, 6), M('Entremeses de fiambre', '🥓', 8, 25, 0, 5), M('Ensalada', '🥗', 6, 25, 0, 4)],
    p2: [M('Tacos', '🌮', 10, 35, 0, 8), M('Enchiladas', '🌯', 10, 35, 0, 6), M('Pollo al horno', '🍗', 10, 35, 0, 6), M('Costillas', '🍖', 12, 35, 0, 7)],
    pos: [M('Natillas', '🍮', 4, 12, 0, 7), M('Yogur', '🥛', 3, 10, 0, 5), M('Helado de fresa', '🍓', 4, 12, 0, 9), M('Fruta', '🍎', 3, 10, 0, 5)] },
  { id: 'reggae', type: 'food', name: 'Reggae Café', zone: 'pol', a: 133, d: 1320, r: 80, wall: '#d9b380', roof: '#4a7c2a', emoji: '🍍',
    p1: [M('Ensalada tropical', '🥗', 7, 25, 0, 5), M('Macarrones', '🍝', 7, 30, 0, 7), M('Crema de verduras', '🥣', 6, 25, 0, 4), M('Entremeses de fiambre', '🥓', 8, 25, 0, 5)],
    p2: [M('Pollo al horno', '🍗', 10, 35, 0, 6), M('Brochetas', '🍢', 10, 35, 0, 7), M('Pescado frito', '🐟', 11, 35, 0, 6), M('Hamburguesa', '🍔', 10, 35, 0, 8)],
    pos: [M('Piña', '🍍', 3, 10, 0, 6), M('Macedonia', '🍇', 4, 10, 0, 6), M('Helado de coco', '🥥', 4, 12, 0, 9), M('Yogur', '🥛', 3, 10, 0, 5)] },
  { id: 'granmuralla', type: 'food', name: 'Restaurante Gran Muralla', zone: 'chi', a: 235, d: 820, r: 70, wall: '#f4e1c1', roof: '#c1121f', emoji: '🥡',
    p1: [M('Arroz tres delicias', '🍚', 7, 30, 0, 6), M('Rollitos', '🥟', 6, 25, 0, 6), M('Sopa china', '🍜', 6, 25, 0, 5), M('Tallarines', '🍜', 7, 30, 0, 7)],
    p2: [M('Pollo al limón', '🍗', 10, 35, 0, 6), M('Cerdo agridulce', '🥩', 10, 35, 0, 6), M('Ternera con verduras', '🥩', 11, 35, 0, 5), M('Gambas', '🦐', 12, 35, 0, 6)],
    pos: [M('Helado frito', '🍨', 5, 12, 0, 9), M('Lichis', '🍒', 4, 10, 0, 6), M('Helado de vainilla', '🍨', 4, 12, 0, 9), M('Fruta', '🍎', 3, 10, 0, 5)] },
  { id: 'palomitas', type: 'kiosk', name: 'Kiosco de Palomitas', zone: 'ses', a: 250, d: 1250, r: 40, color: '#ffbe0b', emoji: '🍿',
    menu: [M('Palomitas', '🍿', 5, 15, 0, 9), M('Algodón de azúcar', '🍭', 4, 8, 0, 12), M('Refresco', '🥤', 3, 0, 1, 5), M('Agua', '💧', 2, 0, 1, 2)] },
  { id: 'saloon', type: 'food', name: 'Long Branch Saloon', zone: 'fw', a: 295, d: 820, r: 75, wall: '#b07a45', roof: '#6b3e1f', emoji: '🍔',
    p1: [M('Macarrones', '🍝', 7, 30, 0, 7), M('Sopa', '🥣', 6, 25, 0, 4), M('Ensalada', '🥗', 6, 25, 0, 4), M('Entremeses de fiambre', '🥓', 8, 25, 0, 5)],
    p2: [M('Hamburguesa', '🍔', 10, 35, 0, 8), M('Alitas al horno', '🍗', 10, 35, 0, 7), M('Costillas', '🍖', 12, 35, 0, 7), M('Pollo al horno', '🍗', 10, 35, 0, 6)],
    pos: [M('Brownie', '🍫', 5, 12, 0, 9), M('Tarta de manzana', '🥧', 5, 12, 0, 8), M('Helado de chocolate', '🍦', 4, 12, 0, 9), M('Tarta de queso', '🍰', 5, 12, 0, 8)] },

  // ---- SERVICIOS
  { id: 'wc_med', type: 'wc', name: 'Servicios', zone: 'med', a: 100, d: 830, r: 40 },
  { id: 'wc_mex', type: 'wc', name: 'Servicios', zone: 'mex', a: 8, d: 1280, r: 40 },
  { id: 'wc_pol', type: 'wc', name: 'Servicios', zone: 'pol', a: 160, d: 820, r: 40 },
  { id: 'wc_chi', type: 'wc', name: 'Servicios', zone: 'chi', a: 215, d: 1290, r: 40 },
  { id: 'wc_ses', type: 'wc', name: 'Servicios', zone: 'ses', a: 266, d: 1270, r: 40 },
  { id: 'wc_fw', type: 'wc', name: 'Servicios', zone: 'fw', a: 340, d: 820, r: 40 },

  // ---- HOTEL (fuera del parque, junto a la entrada; su camino sale de la puerta principal)
  { id: 'hotel', type: 'hotel', name: 'Hotel Jaime I', zone: 'med', a: 117.9, d: 1711, r: 110, emoji: '🏨', link: 'gate' },

  // ---- ZONAS DE FUMADORES (una en cada tierra)
  { id: 'smk_mex', type: 'smoke', name: 'Zona de fumadores', zone: 'mex', a: 30, d: 1320, r: 35, emoji: '🚬' },
  { id: 'smk_med', type: 'smoke', name: 'Zona de fumadores', zone: 'med', a: 89, d: 830, r: 35, emoji: '🚬' },
  { id: 'smk_pol', type: 'smoke', name: 'Zona de fumadores', zone: 'pol', a: 148, d: 830, r: 35, emoji: '🚬' },
  { id: 'smk_chi', type: 'smoke', name: 'Zona de fumadores', zone: 'chi', a: 225, d: 830, r: 35, emoji: '🚬' },
  { id: 'smk_ses', type: 'smoke', name: 'Zona de fumadores', zone: 'ses', a: 252, d: 830, r: 35, emoji: '🚬' },
  { id: 'smk_fw', type: 'smoke', name: 'Zona de fumadores', zone: 'fw', a: 307, d: 830, r: 35, emoji: '🚬' },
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
  link(p.doorNode, p.link === 'gate' ? gateNode : (p.outer ? outer : inner).nodeAt(p.a));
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
// la familia (skill personajes): Adrian ≈ 1,48 m, Papá ≈ 1,80 m, Mamá ≈ 1,66 m (s = altura en unidades / 42)
const ADRIAN = { s: .917, skin: '#f3cfaa', hair: '#3a2516', eye: '#6b4423', shirt: '#1f1f22', pants: '#5b8fd6', shorts: true, shoe: '#2e3440', style: 'cap', cap: '#ffb703', capA: true, fringe: true, ph: 0 };
const PAPA = { s: 1.12, skin: '#efc6a4', hair: '#8a8580', eye: '#5a3a1e', shirt: '#5b7f95', polo: true, pants: '#d8c9a8', shorts: true, shoe: '#f8f9fa', stripes: true, style: 'shaved', beard: true, beardCol: '#8a8580', beardDark: '#4a4440', ph: 1.5 };
const MAMA = { s: 1.03, skin: '#f3cfaa', hair: '#3b2416', eye: '#5a3a1e', shirt: '#2a9d8f', pants: '#4a7be0', shorts: true, shoe: '#f1e3cf', style: 'long', glasses: true, smile: true, ph: 3 };
const LOOKS = { adrian: ADRIAN, papa: PAPA, mama: MAMA };
PLACES.forEach(p => p.qLooks = Array.from({ length: 6 }, () => randLook(Math.random() < .35)));

// cabeza suelta con el estilo nuevo (asientos de atracciones, nadando...), centrada en (0, 0), de radio ≈ 6,4 (antes 7,5)
const HEAD_K = 1.9;
function drawHeadAt(c, L, face) {
  const m = c.getTransform(), k = Math.hypot(m.a, m.b) / DPR * HEAD_K;
  c.save(); c.scale(HEAD_K, HEAD_K); c.translate(0, 32.6);
  if (face === 'left') { PM = -1; c.scale(-1, 1); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  headReal(c, L, face === 'left' || face === 'right' ? 'right' : face === 'up' ? 'up' : 'down', 1, k >= 1.2);
  PM = 1; c.restore();
}
function drawHead(c, x, y, L, sc, face = 'down') { c.save(); c.translate(x, y); c.scale(sc, sc); drawHeadAt(c, L, face); c.restore(); }
/* ---------- personas con el estilo "más real" (skill personajes, 11/12/2026) ----------
   La figura se dibuja en "unidades de muestra" (mide unas 38) y BODY la lleva a 42 × L.s (1 m ≈ 26).
   Luz siempre de arriba a la izquierda. La cabeza crece si la persona se ve pequeña en pantalla (headSize). */
const BODY = 1.105;
function headSize(k) { const t = clamp((2.5 - k) / 1.5, 0, 1); return { hs: 1.2 + .25 * t, lw: 1 + .25 * t }; }
function ellR(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); } // óvalo que se puede girar
const SHADE_C = new Map();
function shade(col, f) { // f > 0 aclara (hacia blanco), f < 0 oscurece (hacia negro)
  const key = col + f; let r = SHADE_C.get(key); if (r) return r;
  let h = col.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h, 16), m = v => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f));
  r = '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => m(v).toString(16).padStart(2, '0')).join(''); SHADE_C.set(key, r); return r;
}
let PM = 1; // -1 cuando la figura está dada la vuelta (mirando a la izquierda): así la luz sigue viniendo de la izquierda
function pg(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0 * PM, y0, x1 * PM, y1); st.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function pr(c, x, y, r0, r1, st) { const g = c.createRadialGradient(x * PM, y, r0, x * PM, y, r1); st.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function qpath(c, pts, close = true) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); } if (close) c.closePath(); }
// como limb2, pero devuelve la articulación (codo o rodilla) y el final, para pintar cada tramo de un color
function joint(ax, ay, bx, by, l1, l2, bend) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01;
  if (d > l1 + l2 - .01) { const k = (l1 + l2 - .01) / d; dx *= k; dy *= k; d = l1 + l2 - .01; }
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + bend * a;
  return { jx: ax + Math.cos(b) * l1, jy: ay + Math.sin(b) * l1, ex: ax + dx, ey: ay + dy };
}
const SHOES = ['#f1f3f5', '#343a40', '#495057', '#e9ecef', '#1d3557'];
function drawPerson(c, x, y, L, t, walking, face = 'down', dance = 0) {
  c.save(); c.translate(x, y); c.scale(L.s, L.s);
  if (dance) c.rotate(Math.sin(t * 18) * .12);
  personReal(c, L, walking ? Math.sin(t * 8.5 * (L === ADRIAN || L === PAPA || L === MAMA ? WALK / 90 : 1) + (L.ph || 0)) : 0, face, dance ? t : null, null); // pasos al ritmo de WALK
  c.restore();
}
// una persona de pie que estira un brazo hacia (hx, hy) (pulsar un botón, la pulsera, coger algo). Devuelve dónde queda la mano
function drawPersonArm(c, x, y, L, s, t, side, hx, hy, face = 'down') {
  c.save(); c.translate(x, y); c.scale(s, s);
  const sideView = face === 'left' || face === 'right', mir = face === 'left' ? -1 : 1;
  const r = { side: sideView ? 0 : side, x: hx * (sideView ? mir : 1) / BODY, y: hy / BODY, hand: null };
  personReal(c, L, 0, face, null, r);
  c.restore();
  const h = r.hand || { x: r.x, y: r.y };
  return { x: x + h.x * (sideView ? mir : 1) * BODY * s, y: y + h.y * BODY * s };
}
function personReal(c, L, sw, face, danceT, reach) {
  const m = c.getTransform(), k = Math.hypot(m.a, m.b) / DPR * BODY;
  let { hs, lw } = headSize(k); hs *= 1 + clamp((.95 - L.s) * .5, 0, .15); // los niños pequeños, cabeza algo mayor
  const fine = k >= 1.2, side = face === 'left' || face === 'right';
  c.scale(BODY, BODY); c.lineCap = 'round'; c.lineJoin = 'round';
  c.save(); c.scale(1, .26); c.fillStyle = pr(c, 0, 0, 0, 7.5, [[0, 'rgba(0,0,0,.30)'], [1, 'rgba(0,0,0,0)']]); circ(c, 0, 0, 7.5); c.restore(); // sombra suave
  if (side) { PM = face === 'left' ? -1 : 1; if (PM < 0) c.scale(-1, 1); sideBody(c, L, sw, danceT, reach, hs, lw, fine); }
  else frontBody(c, L, sw, face === 'up', danceT, reach, hs, lw, fine);
  PM = 1;
}
function clothes(L) {
  const skin = L.skin, bare = L.shirt === skin, suit = !!L.trunks && !bare;
  return { skin, skD: shade(skin, -.14), skL: shade(skin, .3), bare, suit, legsBare: L.pants === skin, shoe: L.shoe || SHOES[((L.ph || 0) * 7 | 0) % 5] };
}
function shoeFront(c, L, C, sx, fy, dark, fine) {
  const sc = dark ? shade(C.shoe, -.15) : C.shoe, y = fy + 1.6, light = parseInt(C.shoe.slice(1, 3), 16) > 140;
  c.fillStyle = pg(c, sx - 1.7, 0, sx + 1.7, 0, [[0, shade(sc, .3)], [1, shade(sc, -.2)]]);
  qpath(c, [[sx - 1.55, y - .55], [sx - 1.7, y - 1.5, sx - .9, y - 2.1], [sx + .9, y - 2.1], [sx + 1.7, y - 1.5, sx + 1.55, y - .55]]); c.fill();
  c.fillStyle = light ? '#8e959e' : '#e9ecef'; rrPath(c, sx - 1.75, y - .75, 3.5, .78, .38); c.fill();
  if (L.stripes) { c.strokeStyle = '#1b1b1b'; c.lineWidth = .16; const o = sx < 0 ? -1 : 1; for (let i = 0; i < 3; i++) line(c, sx + o * (.5 + i * .35), y - .8, sx + o * (.85 + i * .35), y - 1.75); }
  if (fine) { c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .12; line(c, sx - .4, y - 1.85, sx + .4, y - 1.85); }
}
function handAt(c, C, ex, ey, wx, wy, dark, thumb, o) {
  const dx = wx - ex, dy = wy - ey, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, hx = wx + ux * 1.15, hy = wy + uy * 1.15;
  c.fillStyle = dark ? C.skD : C.skin; ellR(c, hx, hy, .9, 1.3, Math.atan2(uy, ux) - Math.PI / 2);
  if (thumb) { c.fillStyle = dark ? shade(C.skin, -.24) : C.skD; ellR(c, hx - o * .55, hy - .35, .33, .65, o * .4); }
  return { x: hx, y: hy };
}
// pelo largo que cae por detrás (de frente se pinta antes que el cuerpo)
function hairBack(c, L, hs) {
  if (L.style !== 'long') return;
  const hy = -32.6; c.save(); c.translate(0, hy + 3); c.scale(hs, hs); c.translate(0, -(hy + 3));
  c.fillStyle = pg(c, -4, 0, 4, 0, [[0, shade(L.hair, .12)], [1, shade(L.hair, -.25)]]);
  qpath(c, [[-3.7, hy - 1.5], [-4.3, hy + 3, -4.0, hy + 6.4], [0, hy + 7.2, 4.0, hy + 6.4], [4.3, hy + 3, 3.7, hy - 1.5]]); c.fill();
  c.restore();
}
function frontHips(c, L, C) {
  const pants = L.pants;
  // cadera: pantalón, bañador o nada
  const hipCol = L.trunks || (C.legsBare ? null : pants);
  if (hipCol) { c.fillStyle = pg(c, -4, 0, 4, 0, [[0, shade(hipCol, .15)], [1, shade(hipCol, -.15)]]); qpath(c, [[-3.95, -18.8], [3.95, -18.8], [3.9, -14.8], [.5, -14.9], [0, -15.6], [-.5, -14.9], [-3.9, -14.8]]); c.fill(); }
}
// un brazo de frente: hombro → codo → muñeca, con brillo o sombra y la mano. Devuelve la mano
function frontArm(c, C, o, sh, el, wr, lw, back, fine) {
  const dark = o > 0;
  c.strokeStyle = dark ? C.skD : C.skin; c.lineWidth = 1.85 * lw; line(c, sh[0], sh[1], el[0], el[1]); c.lineWidth = 1.55 * lw; line(c, el[0], el[1], wr[0], wr[1]);
  if (fine) { c.strokeStyle = dark ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.35)'; c.lineWidth = .45; c.beginPath(); c.moveTo(sh[0] - o * .45, sh[1]); c.lineTo(el[0] - o * .5, el[1]); c.lineTo(wr[0] - o * .45, wr[1]); c.stroke(); }
  return handAt(c, C, el[0], el[1], wr[0], wr[1], dark, !back, o);
}
function frontTorso(c, L, C, back, fine) {
  // tronco: camiseta con mangas, torso al aire o bañador
  const body = [[-1.6, -28.3], [-3.6, -28.0, -4.9, -27.2], [-5.3, -25.8, -4.4, -24.0], [-4.2, -20.5, -4.15, -17.3], [0, -16.7, 4.15, -17.3], [4.2, -20.5, 4.4, -24.0], [5.3, -25.8, 4.9, -27.2], [3.6, -28.0, 1.6, -28.3], [0, -27.6, -1.6, -28.3]];
  if (C.bare || C.suit) {
    c.fillStyle = pg(c, -5, -26, 5, -18, [[0, C.skL], [.45, C.skin], [1, C.skD]]); qpath(c, body); c.fill();
    if (C.suit) { c.fillStyle = pg(c, -5, -26, 5, -18, [[0, shade(L.shirt, .2)], [1, shade(L.shirt, -.2)]]); qpath(c, [[-3.9, -25.2], [0, -24.0, 3.9, -25.2], [4.2, -20.5, 4.15, -17.3], [0, -16.7, -4.15, -17.3], [-4.2, -20.5, -3.9, -25.2]]); c.fill(); c.strokeStyle = L.shirt; c.lineWidth = .5; line(c, -2.6, -25.0, -3.0, -27.8); line(c, 2.6, -25.0, 3.0, -27.8); }
    else if (fine && !back) { c.strokeStyle = 'rgba(150,90,60,.25)'; c.lineWidth = .18; c.beginPath(); c.moveTo(-2.8, -24.2); c.quadraticCurveTo(-1.4, -23.4, -.2, -24.0); c.moveTo(.2, -24.0); c.quadraticCurveTo(1.4, -23.4, 2.8, -24.2); c.stroke(); c.fillStyle = 'rgba(150,90,60,.35)'; circ(c, 0, -19.4, .2); }
  } else {
    const sh = L.shirt;
    qpath(c, [[-1.6, -28.3], [-3.6, -28.0, -4.9, -27.2], [-6.9, -23.0], [-4.95, -22.3], [-4.35, -24.2], [-4.2, -20.5, -4.15, -17.3], [0, -16.7, 4.15, -17.3], [4.2, -20.5, 4.35, -24.2], [4.95, -22.3], [6.9, -23.0], [4.9, -27.2], [3.6, -28.0, 1.6, -28.3], [0, -27.0, -1.6, -28.3]]);
    c.fillStyle = pg(c, -5, -26, 6, -18, [[0, shade(sh, .18)], [.45, sh], [1, shade(sh, -.28)]]); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; ellR(c, 0, -16.95, 4.0, .35);
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = .18;
      [[-3.8, -23.8, -2.6, -22.2, -3.3, -20.4], [3.9, -23.6, 2.9, -21.6, 3.5, -19.6], [-1.6, -18.0, -.4, -18.9, .9, -17.9]].forEach(([a, b, d, e, f, g]) => { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(d, e, f, g); c.stroke(); });
      c.strokeStyle = shade(sh, -.3); c.lineWidth = .22; line(c, -6.85, -23.0, -4.95, -22.3); line(c, 6.85, -23.0, 4.95, -22.3);
    }
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = .3; c.beginPath(); c.moveTo(-3.6, -26.6); c.quadraticCurveTo(-3.0, -23.5, -3.3, -20.5); c.stroke(); // brillo
    if (back) { c.strokeStyle = shade(sh, -.3); c.lineWidth = .3; c.beginPath(); c.moveTo(-1.6, -28.3); c.quadraticCurveTo(0, -27.9, 1.6, -28.3); c.stroke(); }
    else if (L.polo) {
      c.fillStyle = shade(sh, .12); poly(c, [-1.7, -28.4, -.1, -27.0, -1.1, -26.2, -2.6, -27.7]); poly(c, [1.7, -28.4, .1, -27.0, 1.1, -26.2, 2.6, -27.7]);
      c.strokeStyle = shade(sh, -.3); c.lineWidth = .16; line(c, 0, -27.0, 0, -24.6); c.fillStyle = '#f1f3f5'; circ(c, 0, -26.3, .17); circ(c, 0, -25.3, .17);
    } else { c.strokeStyle = shade(sh, -.3); c.lineWidth = .35; c.beginPath(); c.moveTo(-1.6, -28.3); c.quadraticCurveTo(0, -27.0, 1.6, -28.3); c.stroke(); }
    if (L.sunglasses && !back) { c.fillStyle = '#1b1b1b'; ellR(c, -.55, -24.7, .5, .36); ellR(c, .55, -24.7, .5, .36); c.strokeStyle = '#1b1b1b'; c.lineWidth = .12; line(c, -.1, -24.85, .1, -24.85); c.fillStyle = 'rgba(255,255,255,.4)'; circ(c, -.7, -24.85, .12); }
  }
  c.fillStyle = pg(c, 0, -29.8, 0, -27.8, [[0, C.skD], [1, C.skin]]); rrPath(c, -1.05, -29.9, 2.1, 2.1, .5); c.fill(); // cuello
}
function frontBody(c, L, sw, back, danceT, reach, hs, lw, fine) {
  const C = clothes(L), pants = L.pants;
  // piernas y zapatos
  [-1, 1].forEach(o => {
    const p = o * sw, lift = Math.max(0, -p) * 1.3, fx = o * 2.0, fy = -1.6 - lift, kx = o * 2.2, ky = -9.4 - lift * .5, dark = o > 0;
    const pc = dark ? shade(pants, -.18) : pants, sc = dark ? C.skD : C.skin;
    if (C.legsBare || L.shorts) {
      c.strokeStyle = sc; c.lineWidth = 2.9; line(c, o * 2.05, -15.5, kx, ky); c.lineWidth = 2.4; line(c, kx, ky, fx, fy - .3);
      if (fine) { c.fillStyle = 'rgba(0,0,0,.08)'; ellR(c, kx, ky, .9, .6); }
      if (!C.legsBare) { c.strokeStyle = pg(c, -4, 0, 4, 0, [[0, shade(pc, .18)], [1, shade(pc, -.12)]]); c.lineWidth = 3.9; line(c, o * 2.05, -16.6, o * 2.2, ky - 1.3); if (fine) { c.strokeStyle = shade(pc, -.25); c.lineWidth = .2; line(c, o * 2.2 - 1.8, ky - .55, o * 2.2 + 1.8, ky - .55); } }
    } else {
      c.strokeStyle = pg(c, -4, 0, 4, 0, [[0, shade(pc, .18)], [1, shade(pc, -.12)]]); c.lineWidth = 3.5; line(c, o * 2.05, -16.6, kx, ky); c.lineWidth = 3.0; line(c, kx, ky, fx, fy - .2);
      if (fine) { c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = .2; c.beginPath(); c.moveTo(kx - 1.1, ky - .2); c.quadraticCurveTo(kx, ky + .4, kx + 1.1, ky - .2); c.stroke(); }
    }
    if (o < 0 && fine) { c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = .3; line(c, -3.4, -15.5, -3.1, -4); }
    shoeFront(c, L, C, fx, fy, dark, fine);
  });
  frontHips(c, L, C);
  if (!back) hairBack(c, L, hs);
  // brazos (detrás de las mangas)
  let hand = null;
  [-1, 1].forEach(o => {
    const sh = [o * 5.6, -24.2]; let el, wr;
    if (danceT != null) { el = [o * 7.2, -27.6]; wr = [o * 7.8, -31.5 + Math.sin(danceT * 18) * 1.5 * o]; }
    else if (reach && reach.side === o) { const j = joint(sh[0], sh[1], reach.x, reach.y, 5.1, 5.0, o); el = [j.jx, j.jy]; wr = [j.ex, j.ey]; }
    else { const a = -o * sw; el = [o * 6.1, -19.9]; wr = [o * 5.75, -15.6 - Math.max(0, a) * 1.5]; }
    const h = frontArm(c, C, o, sh, el, wr, lw, back, fine);
    if (reach && reach.side === o) hand = h;
  });
  if (reach) reach.hand = hand;
  frontTorso(c, L, C, back, fine);
  headReal(c, L, back ? 'up' : 'down', hs, fine);
}
// pierna de perfil: cadera (hx, hy), rodilla y pie (j); rot = giro del zapato (0 = de pie)
function sideLeg(c, L, C, hx, hy, j, dark, rot = 0) {
  const pants = L.pants, pc = dark ? shade(pants, -.2) : pants, sc = dark ? C.skD : C.skin;
  if (C.legsBare || L.shorts) {
    c.strokeStyle = sc; c.lineWidth = 2.8; line(c, hx, hy + .6, j.jx, j.jy); c.lineWidth = 2.3; line(c, j.jx, j.jy, j.ex, j.ey);
    if (!C.legsBare) { c.strokeStyle = pc; c.lineWidth = 3.7; line(c, hx, hy, lerp(hx, j.jx, .82), lerp(hy, j.jy, .82)); }
  } else { c.strokeStyle = pc; c.lineWidth = 3.4; line(c, hx, hy, j.jx, j.jy); c.lineWidth = 2.9; line(c, j.jx, j.jy, j.ex, j.ey); }
  // zapato de perfil, la punta hacia delante
  const sh = dark ? shade(C.shoe, -.18) : C.shoe, light = parseInt(C.shoe.slice(1, 3), 16) > 140;
  c.save(); c.translate(j.ex, j.ey); c.rotate(rot); const x = 0, y = 1.4;
  c.fillStyle = pg(c, x - 1, y - 2, x + 2, y, [[0, shade(sh, .3)], [1, shade(sh, -.2)]]);
  qpath(c, [[x - 1.2, y - .5], [x - 1.3, y - 2.1, x - .2, y - 2.2], [x + .9, y - 1.6], [x + 2.6, y - 1.3, x + 2.5, y - .5]]); c.fill();
  c.fillStyle = light ? '#8e959e' : '#e9ecef'; rrPath(c, x - 1.35, y - .75, 4.0, .78, .38); c.fill();
  if (L.stripes) { c.strokeStyle = '#1b1b1b'; c.lineWidth = .16; for (let i = 0; i < 3; i++) line(c, x - .3 + i * .45, y - .8, x + .1 + i * .45, y - 1.8); }
  c.restore();
}
function sideHips(c, L, C) { const hipCol = L.trunks || (C.legsBare ? null : L.pants); if (hipCol) { c.fillStyle = pg(c, -3, 0, 3, 0, [[0, shade(hipCol, .15)], [1, shade(hipCol, -.15)]]); qpath(c, [[-2.5, -18.8], [2.6, -18.8], [2.7, -15.6], [-2.4, -15.4]]); c.fill(); } }
// brazo de perfil desde el hombro sh hasta (tx, ty), con el codo hacia atrás. Devuelve la mano
function sideArm(c, C, sh, tx, ty, l1, l2, lw, dark) { const j = joint(sh.x, sh.y, tx, ty, l1, l2, 1); c.strokeStyle = dark ? C.skD : C.skin; c.lineWidth = 1.8 * lw; line(c, sh.x, sh.y, j.jx, j.jy); c.lineWidth = 1.5 * lw; line(c, j.jx, j.jy, j.ex, j.ey); return handAt(c, C, j.jx, j.jy, j.ex, j.ey, dark, false, 1); }
function sideTorso(c, L, C, fine) {
  const top = [[-1.0, -28.4], [-2.6, -28.0, -2.7, -25.5], [-2.6, -20, -2.5, -17.2], [2.7, -17.2], [3.0, -21, 2.9, -24.2], [2.6, -27.6, 1.2, -28.4]];
  if (C.bare || C.suit) {
    c.fillStyle = pg(c, -3, -26, 3, -18, [[0, C.skL], [.5, C.skin], [1, C.skD]]); qpath(c, top); c.fill();
    if (C.suit) { c.fillStyle = pg(c, -3, -26, 3, -18, [[0, shade(L.shirt, .2)], [1, shade(L.shirt, -.2)]]); qpath(c, [[-2.65, -25.0], [2.95, -24.6], [3.0, -21, 2.7, -17.2], [-2.5, -17.2], [-2.6, -20, -2.65, -25.0]]); c.fill(); c.strokeStyle = L.shirt; c.lineWidth = .5; line(c, .4, -24.8, .6, -28.0); }
  } else {
    const shc = L.shirt; c.fillStyle = pg(c, -3, -26, 3, -18, [[0, shade(shc, .18)], [.5, shc], [1, shade(shc, -.28)]]); qpath(c, top); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; ellR(c, .1, -17.0, 2.7, .3);
    if (fine) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .18; c.beginPath(); c.moveTo(-1.6, -19.5); c.quadraticCurveTo(-.4, -20.2, .9, -19.2); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = .3; c.beginPath(); c.moveTo(-1.9, -26.5); c.quadraticCurveTo(-1.6, -23.5, -1.8, -20.5); c.stroke();
    if (L.polo) { c.fillStyle = shade(shc, .12); poly(c, [-.9, -28.6, 1.6, -28.5, 1.9, -27.3, -.6, -27.6]); c.fillStyle = '#f1f3f5'; circ(c, 2.45, -26.4, .16); circ(c, 2.6, -25.4, .16); }
    if (L.sunglasses) { c.fillStyle = '#1b1b1b'; ellR(c, 2.75, -24.9, .35, .42); c.strokeStyle = '#1b1b1b'; c.lineWidth = .12; line(c, 2.6, -25.3, 1.4, -25.9); }
  }
  c.fillStyle = pg(c, 0, -29.8, 0, -27.8, [[0, C.skD], [1, C.skin]]); rrPath(c, -.8, -29.9, 1.9, 2.1, .5); c.fill(); // cuello
}
function sideSleeve(c, L, C, fine) {
  if (!C.bare && !C.suit) { // manga sobre el brazo de delante
    c.fillStyle = pg(c, -2, -28, 2.5, -22, [[0, shade(L.shirt, .15)], [1, shade(L.shirt, -.2)]]); qpath(c, [[-1.5, -27.6], [1.0, -28.6, 2.2, -27.0], [1.9, -23.2], [-1.0, -23.0], [-1.9, -25.5, -1.5, -27.6]]); c.fill();
    if (fine) { c.strokeStyle = shade(L.shirt, -.3); c.lineWidth = .2; line(c, -1.0, -23.0, 1.9, -23.2); }
  }
}
function sideBody(c, L, sw, danceT, reach, hs, lw, fine) {
  const C = clothes(L);
  [[-sw || 0, true], [sw || 0, false]].forEach(([s, dark]) => sideLeg(c, L, C, .2, -16.6, joint(.2, -16.6, s * 3.4, -1.6 - Math.max(0, -s) * 1.2, 7.65, 7.65, -1), dark));
  sideHips(c, L, C);
  const sh = { x: .4, y: -25.4 }, tgt = s => danceT != null ? [1.5 + s * .5, -32 + Math.sin(danceT * 18) * 1.2 * s] : [.2 - s * 3.2, -15.6];
  { const t = tgt(-sw || 0); sideArm(c, C, sh, t[0], t[1], 4.6, 4.4, lw, true); } // brazo del otro lado (detrás)
  sideTorso(c, L, C, fine);
  const hand = reach ? sideArm(c, C, sh, reach.x, reach.y, 5.1, 5.0, lw, false) : (t => sideArm(c, C, sh, t[0], t[1], 4.6, 4.4, lw, false))(tgt(sw || 0));
  sideSleeve(c, L, C, fine);
  if (reach) reach.hand = hand;
  headReal(c, L, 'right', hs, fine);
}
// cabeza: de frente ('down'), de espaldas ('up') o de perfil mirando a la derecha ('right'; a la izquierda ya viene dada la vuelta)
function headReal(c, L, face, hs, fine) {
  const hy = -32.6, st = L.style, hair = L.hair, C = clothes(L);
  const hairG = (x0, x1) => pg(c, x0, hy - 4, x1, hy, [[0, shade(hair, .2)], [1, shade(hair, -.2)]]);
  c.save(); c.translate(0, hy + 3); c.scale(hs, hs); c.translate(0, -(hy + 3));
  if (face === 'right') headSide(c, L, C, hy, st, hairG, fine);
  else if (face === 'up') headBack(c, L, C, hy, st, hairG, fine);
  else headFront(c, L, C, hy, st, hairG, fine);
  c.restore();
}
function stubble(c, L, pathFn) { c.save(); pathFn(); c.clip(); c.fillStyle = L.hair; c.globalAlpha = .38; c.fill(); c.restore(); }
function capFront(c, L, hy) {
  c.fillStyle = pg(c, -3.5, hy - 5, 3.5, hy - 2, [[0, shade(L.cap, .3)], [.5, L.cap], [1, shade(L.cap, -.18)]]);
  qpath(c, [[-3.6, hy - 1.95], [-3.75, hy - 5.3, 0, hy - 5.35], [3.75, hy - 5.3, 3.6, hy - 1.95]]); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .13; c.beginPath(); c.moveTo(0, hy - 5.3); c.quadraticCurveTo(-1.7, hy - 3.9, -2.0, hy - 2.0); c.moveTo(0, hy - 5.3); c.quadraticCurveTo(1.7, hy - 3.9, 2.0, hy - 2.0); c.stroke();
  c.fillStyle = shade(L.cap, -.12); circ(c, 0, hy - 5.3, .28);
  c.fillStyle = 'rgba(255,255,255,.45)'; ellR(c, -1.7, hy - 3.9, .5, .85, -.6);
  if (L.capA) { c.fillStyle = '#e63946'; circ(c, 0, hy - 3.3, .6); c.fillStyle = '#fff'; c.font = '900 .85px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('A', 0, hy - 3.0); }
  c.fillStyle = shade(L.cap, -.4); qpath(c, [[-3.5, hy - 2.0], [0, hy - .55, 3.5, hy - 2.0], [0, hy - 1.3, -3.5, hy - 2.0]]); c.fill();
  c.fillStyle = pg(c, 0, hy - 2.4, 0, hy - .9, [[0, shade(L.cap, .15)], [1, shade(L.cap, -.1)]]); qpath(c, [[-3.7, hy - 2.05], [-1.5, hy - 2.6, 0, hy - 2.6], [1.5, hy - 2.6, 3.7, hy - 2.05], [0, hy - .85, -3.7, hy - 2.05]]); c.fill();
}
function headFront(c, L, C, hy, st, hairG, fine) {
  const hair = L.hair, haired = st !== 'bald' && st !== 'shaved';
  if (haired && st !== 'long') { c.fillStyle = shade(hair, -.15); ellR(c, 0, hy - .8, 3.6, 3.3); }
  c.fillStyle = C.skD; ellR(c, -3.25, hy + .2, .62, .95); ellR(c, 3.25, hy + .2, .62, .95);
  c.fillStyle = 'rgba(160,90,60,.45)'; ellR(c, -3.2, hy + .25, .28, .55); ellR(c, 3.2, hy + .25, .28, .55);
  const face = () => qpath(c, [[-3.3, hy - .8], [-3.35, hy + 2.3, -1.4, hy + 3.3], [0, hy + 3.75, 1.4, hy + 3.3], [3.35, hy + 2.3, 3.3, hy - .8], [3.25, hy - 4.1, 0, hy - 4.2], [-3.25, hy - 4.1, -3.3, hy - .8]]);
  c.fillStyle = pr(c, -1.0, hy - 1.0, .3, 4.6, [[0, C.skL], [.55, C.skin], [1, C.skD]]); face(); c.fill();
  if (st === 'shaved') { c.save(); face(); c.clip(); c.globalAlpha = .38; c.fillStyle = L.hair; qpath(c, [[-3.6, hy + .2], [-3.6, hy - 5], [3.6, hy - 5], [3.6, hy + .2], [3.05, hy + .2], [3.0, hy - 1.5], [1.6, hy - 2.9, 0, hy - 2.8], [-1.6, hy - 2.9, -3.0, hy - 1.5], [-3.05, hy + .2]]); c.fill(); c.restore(); } // pelo rapado
  if (st === 'bald' || st === 'shaved') { c.fillStyle = 'rgba(255,255,255,.35)'; ellR(c, -1.2, hy - 3.2, 1.0, .5, -.3); }
  if (st === 'cap') {
    c.fillStyle = hair; qpath(c, [[-3.3, hy - 1.9], [-2.5, hy - 1.2], [-2.9, hy + .3], [-3.35, hy - .2]]); c.fill(); qpath(c, [[3.3, hy - 1.9], [2.5, hy - 1.2], [2.9, hy + .3], [3.35, hy - .2]]); c.fill();
    if (L.fringe) { c.fillStyle = hairG(-3, 3); qpath(c, [[-2.8, hy - 2.1], [-2.0, hy - 1.0], [-1.3, hy - 1.6], [-.4, hy - .9], [.5, hy - 1.5], [1.6, hy - 1.1], [2.6, hy - 2.1]]); c.fill(); }
  } else if (haired) {
    c.fillStyle = hairG(-3, 3);
    qpath(c, [[-3.45, hy + (st === 'long' ? 2 : -.3)], [-3.7, hy - 4.6, 0, hy - 4.75], [3.7, hy - 4.6, 3.45, hy + (st === 'long' ? 2 : -.3)], [3.1, hy - 1.2], [2.0, hy - 3.0, .3, hy - 2.9], [-1.0, hy - 2.6, -1.8, hy - 2.9], [-2.8, hy - 2.4, -3.1, hy - 1.2]]); c.fill();
    if (st === 'long') { [-1, 1].forEach(o => { c.fillStyle = pg(c, o * 4, 0, o * 2.6, 0, [[0, shade(hair, o < 0 ? .1 : -.2)], [1, shade(hair, -.05)]]); qpath(c, [[o * 3.4, hy - 1.6], [o * 4.1, hy + 2, o * 3.9, hy + 5.4], [o * 2.8, hy + 5.1], [o * 3.0, hy + 2, o * 2.6, hy - 1.4]]); c.fill(); }); if (fine) { c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = .15; c.beginPath(); c.moveTo(-1.5, hy - 4.2); c.quadraticCurveTo(-3.2, hy - 2, -3.5, hy + 3); c.stroke(); } }
    if (st === 'bun') { c.fillStyle = hairG(-1.5, 1.5); circ(c, 0, hy - 5.0, 1.55); }
    if (fine) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = .2; c.beginPath(); c.moveTo(-2.2, hy - 3.3); c.quadraticCurveTo(-1, hy - 4.3, .6, hy - 4.2); c.stroke(); }
  }
  if (st === 'cap') { c.fillStyle = 'rgba(80,40,10,.22)'; ellR(c, 0, hy - 1.75, 3.0, .7); } // sombra de la visera
  // ojos y cejas
  const brow = st === 'shaved' || st === 'bald' ? (L.beardDark || shade(hair, -.3)) : shade(hair, -.1);
  [-1, 1].forEach(o => {
    const ex = o * 1.25, ey = hy - .2;
    c.fillStyle = '#fff'; ellR(c, ex, ey, .74, .52);
    c.fillStyle = L.eye || '#5a3a1e'; circ(c, ex + .05, ey + .03, .42); c.fillStyle = '#1b1b1b'; circ(c, ex + .05, ey + .03, .2);
    c.fillStyle = '#fff'; circ(c, ex - .08, ey - .12, .12);
    c.strokeStyle = '#3a2414'; c.lineWidth = .14; c.beginPath(); c.ellipse(ex, ey, .76, .54, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.strokeStyle = brow; c.lineWidth = .26; c.beginPath(); c.moveTo(ex - o * .55, ey - .9); c.quadraticCurveTo(ex, ey - 1.2, ex + o * .6, ey - .95); c.stroke();
  });
  if (L.glasses) { c.strokeStyle = L.glassesCol || '#2b2b2b'; c.lineWidth = .24; [-1.25, 1.25].forEach(ex => { rrPath(c, ex - .95, hy - .85, 1.9, 1.35, .45); c.stroke(); }); line(c, -.3, hy - .3, .3, hy - .3); line(c, -2.2, hy - .5, -3.2, hy - .2); line(c, 2.2, hy - .5, 3.2, hy - .2); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-2.0, hy - .7, .5, .3); c.fillRect(.5, hy - .7, .5, .3); }
  if (L.shades) { c.fillStyle = '#1b1b1b'; rrPath(c, -2.25, hy - .9, 2.0, 1.35, .5); c.fill(); rrPath(c, .25, hy - .9, 2.0, 1.35, .5); c.fill(); c.strokeStyle = '#1b1b1b'; c.lineWidth = .25; line(c, -.3, hy - .4, .3, hy - .4); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-1.9, hy - .7, .6, .25); c.fillRect(.6, hy - .7, .6, .25); }
  c.strokeStyle = 'rgba(170,100,70,.7)'; c.lineWidth = .17; c.beginPath(); c.moveTo(-.35, hy + 1.2); c.quadraticCurveTo(0, hy + 1.45, .35, hy + 1.2); c.stroke(); // nariz
  c.fillStyle = 'rgba(255,255,255,.35)'; ellR(c, -.05, hy + .95, .14, .2);
  if (L.beard) { // barba de 3-4 días: sombra suave dentro de la cara (mandíbula, barbilla y bigote) con puntitos
    const bc = L.beardCol || hair, bd = L.beardDark || shade(bc, -.4);
    c.save(); face(); c.clip(); c.fillStyle = bc; c.globalAlpha = .42;
    qpath(c, [[-3.4, hy + .3], [-3.4, hy + 4.2], [3.4, hy + 4.2], [3.4, hy + .3], [2.7, hy + .8], [2.2, hy + 2.0, 1.2, hy + 2.05], [0, hy + 1.75, -1.2, hy + 2.05], [-2.2, hy + 2.0, -2.7, hy + .8]]); c.fill();
    qpath(c, [[-1.25, hy + 1.95], [0, hy + 1.5, 1.25, hy + 1.95], [0, hy + 1.8, -1.25, hy + 1.95]]); c.fill(); c.globalAlpha = 1;
    if (fine) { c.fillStyle = bd; c.globalAlpha = .45; for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = .3 + (i % 9) / 9 * .7, bx = Math.cos(a) * 3.0 * r, by = hy + 2.9 + Math.sin(a) * .9 * r; if (Math.abs(bx) > .9 || by > hy + 2.8) circ(c, bx, by, .06); } c.globalAlpha = 1; }
    c.restore();
  }
  if (L.smile) { c.fillStyle = '#7a2e2a'; qpath(c, [[-1.0, hy + 2.05], [0, hy + 2.25, 1.0, hy + 2.05], [0, hy + 3.15, -1.0, hy + 2.05]]); c.fill(); c.fillStyle = '#fff'; qpath(c, [[-.85, hy + 2.1], [0, hy + 2.28, .85, hy + 2.1], [0, hy + 2.55, -.85, hy + 2.1]]); c.fill(); }
  else { c.strokeStyle = '#a8473a'; c.lineWidth = .22; c.beginPath(); c.moveTo(-.85, hy + 2.15); c.quadraticCurveTo(0, hy + 2.85, .85, hy + 2.15); c.stroke(); c.fillStyle = 'rgba(200,90,80,.25)'; ellR(c, 0, hy + 2.75, .45, .15); }
  [-1, 1].forEach(o => { c.fillStyle = pr(c, o * 1.9, hy + 1.2, 0, .9, [[0, 'rgba(240,120,110,.32)'], [1, 'rgba(240,120,110,0)']]); circ(c, o * 1.9, hy + 1.2, .9); });
  if (st === 'cap') capFront(c, L, hy);
}
function headBack(c, L, C, hy, st, hairG) {
  c.fillStyle = C.skD; ellR(c, -3.25, hy + .2, .62, .95); ellR(c, 3.25, hy + .2, .62, .95);
  const skull = () => { c.beginPath(); c.ellipse(0, hy - .4, 3.35, 3.95, 0, 0, TAU); };
  c.fillStyle = pr(c, -1.0, hy - 1.5, .3, 4.6, [[0, C.skL], [.55, C.skin], [1, C.skD]]); skull(); c.fill();
  if (st === 'shaved') stubble(c, L, skull);
  if (st === 'bald' || st === 'shaved') { c.fillStyle = 'rgba(255,255,255,.3)'; ellR(c, -1.2, hy - 2.8, 1.1, .7, -.3); }
  else {
    c.fillStyle = hairG(-3, 3); qpath(c, [[-3.45, hy + 1.6], [-3.9, hy - 4.6, 0, hy - 4.6], [3.9, hy - 4.6, 3.45, hy + 1.6], [0, hy + 2.6, -3.45, hy + 1.6]]); c.fill();
    if (st === 'long') { c.fillStyle = pg(c, -4, 0, 4, 0, [[0, shade(L.hair, .1)], [1, shade(L.hair, -.25)]]); qpath(c, [[-3.5, hy], [-4.2, hy + 4, -3.9, hy + 7.4], [0, hy + 8.0, 3.9, hy + 7.4], [4.2, hy + 4, 3.5, hy]]); c.fill(); }
    if (st === 'bun') { c.fillStyle = hairG(-1.5, 1.5); circ(c, 0, hy - 3.2, 1.6); }
    c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = .2; c.beginPath(); c.moveTo(-2, hy - 3.4); c.quadraticCurveTo(-.5, hy - 4.3, 1, hy - 4); c.stroke();
  }
  if (L.glasses) { c.strokeStyle = L.glassesCol || '#2b2b2b'; c.lineWidth = .22; line(c, -3.3, hy - .3, -2.6, hy - .2); line(c, 3.3, hy - .3, 2.6, hy - .2); }
  if (st === 'cap') {
    c.fillStyle = pg(c, -3.5, hy - 5, 3.5, hy - 2, [[0, shade(L.cap, .3)], [.5, L.cap], [1, shade(L.cap, -.18)]]);
    qpath(c, [[-3.6, hy - 1.6], [-3.75, hy - 5.3, 0, hy - 5.35], [3.75, hy - 5.3, 3.6, hy - 1.6], [0, hy - 1.0, -3.6, hy - 1.6]]); c.fill();
    c.fillStyle = shade(L.hair, -.1); ellR(c, 0, hy - 1.75, 1.0, .5); c.fillStyle = shade(L.cap, -.25); c.fillRect(-1.0, hy - 2.05, 2.0, .3); // hueco y cierre de la gorra
    c.fillStyle = shade(L.cap, -.12); circ(c, 0, hy - 5.3, .28);
  }
}
function headSide(c, L, C, hy, st, hairG, fine) {
  const hair = L.hair;
  const skull = () => qpath(c, [[-3.2, hy + .4], [-3.6, hy - 4.4, .4, hy - 4.25], [2.9, hy - 4.0, 3.05, hy - 1.4], [2.95, hy - .3], [3.6, hy + .95], [2.95, hy + 1.3], [3.05, hy + 2.0, 2.85, hy + 2.5], [2.9, hy + 3.5, 1.6, hy + 3.9], [0, hy + 4.0, -1.0, hy + 2.6], [-2.9, hy + 2.2, -3.2, hy + .4]]);
  if (st === 'long') { c.fillStyle = pg(c, -4, 0, 0, 0, [[0, shade(hair, -.2)], [1, shade(hair, .05)]]); qpath(c, [[-3.4, hy - 1], [-4.1, hy + 4, -3.7, hy + 6.8], [-1.6, hy + 6.6], [-1.1, hy + 3, -.9, hy + .4]]); c.fill(); }
  c.fillStyle = pr(c, .3, hy - 1.2, .3, 4.8, [[0, C.skL], [.55, C.skin], [1, C.skD]]); skull(); c.fill();
  if (st === 'shaved') stubble(c, L, () => qpath(c, [[-3.25, hy + .9], [-3.6, hy - 4.4, .4, hy - 4.25], [2.6, hy - 4.0, 2.8, hy - 2.4], [1.0, hy - 2.2], [-.4, hy - 1.0], [-1.6, hy + 1.6]]));
  if (st === 'bald' || st === 'shaved') { c.fillStyle = 'rgba(255,255,255,.35)'; ellR(c, .2, hy - 3.4, 1.1, .5, -.2); }
  c.fillStyle = C.skD; ellR(c, -.5, hy + .2, .6, .95); c.fillStyle = 'rgba(160,90,60,.45)'; ellR(c, -.45, hy + .25, .28, .55); // oreja
  if (st !== 'bald' && st !== 'shaved') {
    c.fillStyle = hairG(-3, 3);
    if (st === 'cap') { qpath(c, [[-3.3, hy - 1.6], [-3.5, hy + .9], [-2.0, hy + 1.3], [-1.2, hy - .2], [.2, hy - 1.6]]); c.fill(); qpath(c, [[.6, hy - 1.7], [1.4, hy - .3], [1.3, hy - 1.8]]); c.fill(); if (L.fringe) { qpath(c, [[1.6, hy - 2.0], [2.9, hy - 1.0], [3.1, hy - 2.0]]); c.fill(); } }
    else { qpath(c, [[2.7, hy - 2.4], [2.3, hy - 4.6, .3, hy - 4.6], [-3.9, hy - 4.4, -3.5, hy + .9], [-2.1, hy + 1.3], [-1.4, hy - 1.4, 1.0, hy - 1.9]]); c.fill(); if (st === 'bun') circ(c, -2.4, hy - 3.6, 1.5); if (fine) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = .2; c.beginPath(); c.moveTo(1.4, hy - 3.9); c.quadraticCurveTo(-.8, hy - 4.6, -2.6, hy - 3.2); c.stroke(); } }
  }
  if (L.beard) { const bc = L.beardCol || hair; c.save(); skull(); c.clip(); c.fillStyle = bc; c.globalAlpha = .42; qpath(c, [[-.9, hy + .5], [-1.0, hy + 2.5], [1.6, hy + 4.2], [3.4, hy + 3.6], [3.0, hy + 2.6], [2.3, hy + 2.45], [2.2, hy + 1.65], [3.0, hy + 1.35], [2.4, hy + 1.3], [1.0, hy + 1.6], [.2, hy + .8]]); c.fill(); c.globalAlpha = 1; if (fine) { c.fillStyle = L.beardDark || shade(bc, -.4); c.globalAlpha = .45; for (let i = 0; i < 14; i++) circ(c, -.6 + (i % 7) * .5, hy + 2.0 + (i / 7 | 0) * .9 + (i % 2) * .3, .06); c.globalAlpha = 1; } c.restore(); } // barba de 3-4 días
  const ex = 1.9, ey = hy - .15, brow = st === 'shaved' || st === 'bald' ? (L.beardDark || shade(hair, -.3)) : shade(hair, -.1);
  c.fillStyle = '#fff'; ellR(c, ex, ey, .45, .48); c.fillStyle = L.eye || '#5a3a1e'; circ(c, ex + .18, ey + .03, .32); c.fillStyle = '#1b1b1b'; circ(c, ex + .22, ey + .03, .15); c.fillStyle = '#fff'; circ(c, ex + .1, ey - .1, .09);
  c.strokeStyle = '#3a2414'; c.lineWidth = .14; c.beginPath(); c.ellipse(ex, ey, .48, .5, 0, Math.PI * 1.1, Math.PI * 1.95); c.stroke();
  c.strokeStyle = brow; c.lineWidth = .26; line(c, 1.3, hy - 1.15, 2.65, hy - 1.05);
  if (L.glasses) { c.strokeStyle = L.glassesCol || '#2b2b2b'; c.lineWidth = .24; rrPath(c, 1.25, hy - .8, 1.5, 1.3, .4); c.stroke(); line(c, 1.25, hy - .3, -.3, hy - .2); }
  if (L.smile) { c.fillStyle = '#7a2e2a'; qpath(c, [[2.1, hy + 2.05], [2.9, hy + 2.0], [2.6, hy + 2.7]]); c.fill(); c.fillStyle = '#fff'; qpath(c, [[2.2, hy + 2.06], [2.85, hy + 2.02], [2.7, hy + 2.25]]); c.fill(); }
  else { c.strokeStyle = '#a8473a'; c.lineWidth = .22; c.beginPath(); c.moveTo(2.15, hy + 2.35); c.quadraticCurveTo(2.5, hy + 2.5, 2.85, hy + 2.15); c.stroke(); }
  c.fillStyle = pr(c, 1.3, hy + 1.3, 0, .9, [[0, 'rgba(240,120,110,.32)'], [1, 'rgba(240,120,110,0)']]); circ(c, 1.3, hy + 1.3, .9);
  if (st === 'cap') {
    c.fillStyle = pg(c, -3.4, hy - 5, 3.3, hy - 2, [[0, shade(L.cap, .3)], [.5, L.cap], [1, shade(L.cap, -.18)]]);
    qpath(c, [[-3.45, hy - 1.3], [-3.6, hy - 5.3, .4, hy - 5.4], [3.3, hy - 5.0, 3.3, hy - 1.9]]); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .13; c.beginPath(); c.moveTo(.3, hy - 5.35); c.quadraticCurveTo(.8, hy - 3.5, .6, hy - 1.7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; ellR(c, -1.2, hy - 4.0, .5, .9, -.9);
    if (L.capA) { c.fillStyle = '#e63946'; circ(c, 2.0, hy - 3.2, .5); }
    c.fillStyle = shade(L.cap, -.12); circ(c, .3, hy - 5.35, .26);
    c.fillStyle = pg(c, 2.4, hy - 2.4, 6, hy - 1.2, [[0, shade(L.cap, .1)], [1, shade(L.cap, -.2)]]); qpath(c, [[2.2, hy - 2.3], [4.6, hy - 2.4, 6.0, hy - 1.6], [5.7, hy - 1.15], [4.0, hy - 1.5, 2.4, hy - 1.5]]); c.fill();
  }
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

/* ---------- SUELO "MÁS REAL" DEL PARQUE (skill escenarios, parte C) ----------
   El parque se dibuja en TROZOS de 256 × 256 unidades, píxel a píxel con ruido natural (como la muestra 2),
   a la resolución de la pantalla. Los trozos se calculan aparte (Web Worker) para no frenar el juego;
   mientras falta un trozo se ve el suelo de antes (ground). Solo se guardan los trozos cercanos. */
function makeGroundKit(G) {
  const { WW, WH, CX, CY, FY, LRX, LRY, ZN, SEGS, PLAZ, TS } = G;
  const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, o) => { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x * f + i * 17.3, y * f - i * 9.1); n += a; f *= 2.03; a *= .5; } return s / n; };
  const mix = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const ang = (x, y) => { let a = Math.atan2((y - CY) / FY, x - CX) * 57.2957795; while (a < 5) a += 360; while (a >= 365) a -= 360; return a; };
  const zi = a => { for (let i = 0; i < ZN.length; i++) if (a >= ZN[i][0] && a < ZN[i][1]) return i; return 1; };
  const O = [0, 0, 0], O2 = [0, 0, 0];
  // suelo de cada zona: 0 México tierra rojiza · 1 Mediterrània arena fina · 2 Polynesia selva · 3 China césped · 4 Sésamo césped alegre · 5 Far West tierra seca
  const SAND = [[190, 128, 86, 224, 168, 118], [228, 210, 170, 247, 233, 202], 0, 0, 0, [198, 158, 106, 228, 194, 142]];
  const GRASS = [0, 0, [50, 124, 50, 100, 168, 70], [98, 152, 82, 146, 192, 116], [108, 184, 88, 158, 216, 124], 0];
  function ground(m, x, y, o) {
    const n1 = fbm(x / 80, y / 80, 3);
    if (SAND[m]) {
      const s = SAND[m], k = .94 + .1 * vn(x / 6, y / 6);
      let r = mix(s[0], s[3], n1) * k, g = mix(s[1], s[4], n1) * k, b = mix(s[2], s[5], n1) * k;
      if (m === 5) { const dry = vn(x / 22 + 40, y / 22); if (dry < .3) { const t = (.3 - dry) * 1.2; r *= 1 - t; g *= 1 - t * 1.1; b *= 1 - t * 1.25; } } // manchas secas
      // piedrecitas sueltas (con brillo arriba a la izquierda y sombra abajo a la derecha)
      const cx = Math.floor(x / 7), cy = Math.floor(y / 7);
      if (hash(cx + 911, cy) > .9) {
        const px = cx * 7 + 2 + hash(cx, cy + 7) * 3, py = cy * 7 + 2 + hash(cx + 3, cy) * 3, dx = x - px, dy = y - py, d = dx * dx / 1.7 + dy * dy;
        if (d < 1.2) { const l = 1.05 - (dx + dy) * .12, t = 150 + hash(cx, cy) * 50; r = t * l; g = t * .93 * l; b = t * .82 * l; }
        else if ((dx - .6) * (dx - .6) / 1.7 + (dy - .6) * (dy - .6) < 1.4) { r *= .8; g *= .8; b *= .8; }
      }
      o[0] = r; o[1] = g; o[2] = b; return;
    }
    const s = GRASS[m], blade = vn(x * 1.6, y * .45) * .6 + vn(x * 3.1 + 7, y * .9) * .4, kb = .8 + .36 * blade;
    let r = mix(s[0], s[3], n1) * kb, g = mix(s[1], s[4], n1) * kb, b = mix(s[2], s[5], n1) * kb;
    if (m === 2) { const soil = fbm(x / 60 + 9, y / 60, 2); if (soil < .36) { const t = cl((.36 - soil) * 5, 0, .75); r = mix(r, 104, t); g = mix(g, 80, t); b = mix(b, 56, t); } } // tierra húmeda de la selva
    if (m === 4) { const fl = hash(Math.floor(x / 5) + 77, Math.floor(y / 5)); if (fl > .985) { const c = [[255, 214, 70], [255, 140, 170], [255, 255, 255]][Math.floor(fl * 1000) % 3]; r = c[0]; g = c[1]; b = c[2]; } } // florecitas
    o[0] = r; o[1] = g; o[2] = b;
  }
  // piezas del pavimento: (w × h, filas desplazadas off) → bisel con luz arriba a la izquierda
  function piece(x, y, w, h, off, jw, o, base, tv, joint) {
    const row = Math.floor(y / h), so = x + (row & 1) * off, col = Math.floor(so / w), fx = so - col * w, fy = y - row * h, e = Math.min(fx, w - fx, fy, h - fy);
    if (e < jw) { o[0] = joint[0]; o[1] = joint[1]; o[2] = joint[2]; return col * 31 + row; }
    const tone = (hash(col * 7 + 3, row * 13 + 1) - .5) * tv, n = vn(x / 3, y / 3);
    let k = .92 + .14 * n; if (fx < 1.4 || fy < 1.4) k *= 1.1; else if (w - fx < 1.4 || h - fy < 1.4) k *= .85;
    o[0] = (base[0] + tone) * k; o[1] = (base[1] + tone) * k; o[2] = (base[2] + tone * .8) * k; return col * 31 + row;
  }
  const SES_C = [[236, 208, 130], [226, 168, 170], [150, 190, 222], [160, 204, 146], [200, 178, 222]];
  function pave(m, x, y, o) {
    if (m === 0) piece(x, y, 14, 14, 0, .7, o, [196, 112, 74], 26, [186, 156, 124]); // barro cocido
    else if (m === 1) { piece(x, y, 8, 8, 4, .65, o, [206, 192, 166], 30, [124, 112, 96]); if (o[0] === 124 && hash(Math.floor(x), Math.floor(y)) < .2) { o[0] = 98; o[1] = 118; o[2] = 72; } } // adoquines claros (a veces musgo)
    else if (m === 2) piece(x, y, 10, 9, 5, .8, o, [124, 112, 102], 34, [70, 84, 52]); // piedra volcánica
    else if (m === 3) piece(x, y, 18, 12, 9, .8, o, [172, 172, 166], 22, [104, 104, 100]); // losas grises
    else if (m === 4) { const id = piece(x, y, 11, 11, 0, .8, o, [0, 0, 0], 0, [120, 116, 110]); if (o[0] !== 120) { const c = SES_C[Math.floor(hash(id, 5) * 5)]; o[0] = c[0] * (.92 + .14 * vn(x / 3, y / 3)); o[1] = c[1] * (.92 + .14 * vn(x / 3, y / 3)); o[2] = c[2] * (.92 + .14 * vn(x / 3, y / 3)); } } // losetas de goma de colores
    else { const n = fbm(x / 14, y / 14, 2), rut = 1 - .06 * cl((vn(x / 5, y / 40) - .6) * 4, 0, 1); o[0] = mix(196, 220, n) * rut; o[1] = mix(160, 186, n) * rut; o[2] = mix(112, 136, n) * rut; } // tierra pisada del oeste
  }
  return function tile(tx, ty, K) {
    const N = Math.round(TS * K), D = new Uint8ClampedArray(N * N * 4), x0 = tx * TS, y0 = ty * TS, M = 50;
    const segs = SEGS.filter(s => Math.max(s[0], s[2]) > x0 - M && Math.min(s[0], s[2]) < x0 + TS + M && Math.max(s[1], s[3]) > y0 - M && Math.min(s[1], s[3]) < y0 + TS + M);
    const plz = PLAZ.filter(p => p[0] + p[2] + M > x0 && p[0] - p[2] - M < x0 + TS && p[1] + p[3] + M > y0 && p[1] - p[3] - M < y0 + TS);
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const x = x0 + (px + .5) / K, y = y0 + (py + .5) / K, i = (py * N + px) * 4;
      let r, g, b;
      if (x < 30 || y < 30 || x > WW - 30 || y > WH - 30) { const n = fbm(x / 9, y / 9, 3), e = Math.min(x, y, WW - x, WH - y); const k = (.7 + .5 * n) * (e > 24 ? 1.15 : 1); r = 44 * k; g = 96 * k; b = 36 * k; } // seto del borde
      else {
        // distancia al camino (negativa dentro): tramos rectos y plazas de las puertas
        let pd = 1e9;
        for (const s of segs) { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy, t = cl(((x - s[0]) * dx + (y - s[1]) * dy) / L2, 0, 1), ex = x - s[0] - dx * t, ey = y - s[1] - dy * t, d = Math.sqrt(ex * ex + ey * ey) - 28; if (d < pd) pd = d; }
        for (const p of plz) { const e = Math.hypot((x - p[0]) / p[2], (y - p[1]) / p[3]), d = (e - 1) * p[3]; if (d < pd) pd = d; }
        const el = Math.hypot((x - CX) / LRX, (y - CY) / LRY), lu = (el - 1) * LRY; // distancia a la orilla del lago
        let a = ang(x, y) + (fbm(x / 260, y / 260, 2) - .5) * 16; if (a < 5) a += 360; else if (a >= 365) a -= 360; const m = zi(a);
        if (lu < 0) { // agua del lago: más honda en el centro, con reflejos suaves
          const dep = cl(-lu / 170, 0, 1), k = .95 + .1 * fbm(x / 40, y / 40, 2), c = vn(x / 7 + y / 30, y / 7) > .8 ? 1.08 : 1;
          r = mix(98, 28, dep) * k * c; g = mix(200, 116, dep) * k * c; b = mix(240, 182, dep) * k * c;
          if (lu > -5) { const t = (lu + 5) / 5; r = mix(r, 70, t * .5); g = mix(g, 110, t * .5); b = mix(b, 120, t * .5); }
        } else if (lu < 12) { // borde de piedra del lago, bloques con juntas
          const aa = Math.atan2((y - CY) / LRY, (x - CX) / LRX), blk = Math.floor(aa * 120), fx = aa * 120 - blk, top = lu < 2 ? 1.15 : lu > 10 ? .8 : 1;
          const t = fx < .06 ? 120 : (196 + (hash(blk, 3) - .5) * 24) * top * (.93 + .12 * vn(x / 3, y / 3)); r = t; g = t * .96; b = t * .88;
        } else if (lu < 34 || pd < 0) { // paseo del lago y caminos
          if (lu < 34) piece(x, y, 8, 8, 4, .65, O, [214, 200, 172], 28, [140, 126, 106]); else pave(m, x, y, O);
          r = O[0]; g = O[1]; b = O[2];
        } else if (pd < 5) { // bordillo con juntas cada 14 y brillo arriba
          const seg = Math.floor((x + y) / 14), fx = (x + y) / 14 - seg, top = pd < 1.2 ? 1.12 : pd > 3.8 ? .82 : 1, t = fx < .05 ? 124 : 188 * top * (.92 + .14 * vn(x / 4, y / 4));
          r = t; g = t * .97; b = t * .9;
        } else {
          ground(m, x, y, O); r = O[0]; g = O[1]; b = O[2];
          // mezcla suave con la zona de al lado (sin líneas rectas entre zonas)
          const z = ZN[m], d0 = a - z[0], d1 = z[1] - a;
          if (d0 < 4 || d1 < 4) { const m2 = d0 < 4 ? (m + ZN.length - 1) % ZN.length : (m + 1) % ZN.length, w = .5 * (1 - cl(Math.min(d0, d1), 0, 4) / 4); ground(m2, x, y, O2); r = mix(r, O2[0], w); g = mix(g, O2[1], w); b = mix(b, O2[2], w); }
          // oscurecimiento junto al bordillo y al lago (AO), con la sombra hacia abajo a la derecha
          const ao = Math.max(pd < 14 ? (1 - (pd - 5) / 9) * .2 : 0, lu < 44 ? (1 - (lu - 34) / 10) * .16 : 0); r *= 1 - ao; g *= 1 - ao; b *= 1 - ao * 1.1;
        }
      }
      const gr = (hash(Math.floor(x * K), Math.floor(y * K)) - .5) * 14;
      D[i] = r + gr; D[i + 1] = g + gr; D[i + 2] = b + gr * .8; D[i + 3] = 255;
    }
    return D;
  };
}
const GT = { TS: 256, cache: new Map(), queue: [], fly: new Set(), workers: [], kit: null, K: 0, frame: 0, ready: false };
function gtInit() {
  GT.ready = true;
  const G = { WW, WH, CX, CY, FY, LRX: LAKE.rx, LRY: LAKE.ry, TS: GT.TS, ZN: ZONES.map(z => [z.a0, z.a1]),
    SEGS: edges.map(([a, b]) => [nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y]),
    PLAZ: [...PLACES.map(p => [p.door.x, p.door.y, 42, 30]), [GATE.x, GATE.y + 10, 160, 70]] };
  try {
    const src = `const kit=(${makeGroundKit.toString()})(${JSON.stringify(G)});onmessage=e=>{const m=e.data,d=kit(m.tx,m.ty,m.K);postMessage({key:m.key,tx:m.tx,ty:m.ty,K:m.K,d},[d.buffer]);};`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), n = clamp((navigator.hardwareConcurrency || 2) - 1, 1, 3);
    for (let i = 0; i < n; i++) { const w = new Worker(url); w.busy = false; w.onmessage = e => { w.busy = false; gtDone(e.data); gtPump(); }; w.onerror = () => { GT.workers = []; GT.kit = makeGroundKit(G); }; GT.workers.push(w); }
  } catch (e) { GT.workers = []; GT.kit = makeGroundKit(G); }
}
function gtDone(m) {
  GT.fly.delete(m.key); if (m.K !== GT.K) return;
  const N = Math.round(GT.TS * m.K), c = document.createElement('canvas'); c.width = c.height = N;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.d.buffer || m.d), N, N), 0, 0);
  GT.cache.set(m.key, { c, tx: m.tx, ty: m.ty, K: m.K, used: GT.frame });
  // guardar solo los de la pantalla y una vuelta alrededor (muchos trozos llenan la memoria gráfica del móvil y todo va lento)
  const max = (Math.ceil(VW / ZOOM / GT.TS) + 3) * (Math.ceil(VH / ZOOM / GT.TS) + 3) + 2;
  if (GT.cache.size > max) [...GT.cache.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, GT.cache.size - max).forEach(([k, t]) => { GT.cache.delete(k); t.c.width = t.c.height = 0; }); // liberar su memoria ya
}
function gtPump() {
  if (GT.kit) { if (GT.queue.length && !GT.busyMain) { GT.busyMain = true; setTimeout(() => { const j = GT.queue.shift(); GT.busyMain = false; if (j && j.K === GT.K && !GT.cache.has(j.key)) { gtDone({ key: j.key, tx: j.tx, ty: j.ty, K: j.K, d: GT.kit(j.tx, j.ty, j.K) }); gtPump(); } }, 30); } return; }
  for (const w of GT.workers) { if (w.busy || !GT.queue.length) continue; const j = GT.queue.shift(); GT.fly.add(j.key); w.busy = true; w.postMessage(j); }
}
function drawParkGround(c, sx, sy, ex, ey) {
  if (!GT.ready) gtInit();
  GT.frame++;
  const k = ZOOM * DPR, K = [.75, 1, 1.25, 1.5, 2, 2.5].reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a);
  if (K !== GT.K) { GT.K = K; GT.queue.length = 0; }
  const TS = GT.TS, nx = Math.ceil(WW / TS), ny = Math.ceil(WH / TS);
  const tx0 = Math.max(0, Math.floor(sx / TS)), ty0 = Math.max(0, Math.floor(sy / TS)), tx1 = Math.min(nx - 1, Math.floor((ex - .01) / TS)), ty1 = Math.min(ny - 1, Math.floor((ey - .01) / TS));
  const have = [], old = []; let missing = false;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const t = GT.cache.get(K + ':' + tx + ':' + ty);
    if (t) { t.used = GT.frame; have.push(t); continue; }
    missing = true; let alt = null; for (const u of GT.cache.values()) if (u.tx === tx && u.ty === ty) { alt = u; break; } if (alt) { alt.used = GT.frame; old.push(alt); }
  }
  if (missing) c.drawImage(ground, sx * GS, sy * GS, (ex - sx) * GS, (ey - sy) * GS, sx, sy, ex - sx, ey - sy); // suelo de antes mientras llega el trozo
  const o = 1 / K; [...old, ...have].forEach(t => c.drawImage(t.c, t.tx * TS - o * .5, t.ty * TS - o * .5, TS + o, TS + o));
  // pedir los trozos que faltan (los de la pantalla primero, luego uno más alrededor)
  const ccx = (sx + ex) / 2, ccy = (sy + ey) / 2, want = [];
  for (let ty = ty0 - 1; ty <= ty1 + 1; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
    if (tx < 0 || ty < 0 || tx >= nx || ty >= ny) continue; const key = K + ':' + tx + ':' + ty;
    if (GT.cache.has(key) || GT.fly.has(key)) continue;
    const inView = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1; want.push({ key, tx, ty, K, d: Math.hypot((tx + .5) * TS - ccx, (ty + .5) * TS - ccy) - (inView ? 1e5 : 0) });
  }
  GT.queue = want.sort((a, b) => a.d - b.d); if (want.length) gtPump();
}

function drawTreeOld(c, t, time) {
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


/* ---------- PLANTAS "MÁS REALES" (skill escenarios, parte D) ----------
   Cada tipo de planta (3 versiones) se dibuja UNA vez como "foto" (con su sombra difuminada) a la resolución de la pantalla
   y luego solo se pinta la foto; se mece un poco inclinando la foto. Mientras no está hecha, se ve el dibujo de antes. */
const TSPR = new Map(); let tsprBudget = 0, tsprFrame = -1;
const TBOX = { x0: -46, y0: -118, w: 118, h: 140 }; // caja de cada planta en unidades (s = 1), con sitio para la sombra a la derecha
const LIGHT3 = (() => { const l = [-.55, -.65, .55], n = Math.hypot(...l); return l.map(v => v / n); })();
const rgbS = (r, g, b) => `rgb(${clamp(r, 0, 255) | 0},${clamp(g, 0, 255) | 0},${clamp(b, 0, 255) | 0})`;
function buildTreeSprite(kind, v, K) {
  const W = Math.ceil(TBOX.w * K), H = Math.ceil(TBOX.h * K), cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H;
  const c = cv2.getContext('2d'), shC = document.createElement('canvas'); shC.width = W; shC.height = H; const sg = shC.getContext('2d');
  const T = g => g.setTransform(K, 0, 0, K, -TBOX.x0 * K, -TBOX.y0 * K); T(c); T(sg); sg.fillStyle = '#000';
  const R = mulberry(kind.length * 977 + v * 131 + 7), rr2 = (a, b) => a + R() * (b - a), E = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
  const lg = (x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const shTree = (x, y, rx, ry) => { E(sg, x, y, rx, ry, -.25); sg.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 24; i++) { const a = rr2(0, TAU), d = rr2(.2, .9); sg.beginPath(); sg.arc(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, rr2(1, 2.4), 0, TAU); sg.fill(); } sg.globalCompositeOperation = 'source-over'; };
  const shTrunk = (len, wd) => { sg.beginPath(); sg.moveTo(-wd, 0); sg.lineTo(len, len * .42 - wd); sg.lineTo(len, len * .42 + wd); sg.lineTo(wd, wd); sg.closePath(); sg.fill(); };
  const trunk = (h, w0, w1) => { c.fillStyle = lg(-w0, 0, w0, 0, [[0, '#9a7050'], [.45, '#6e4c33'], [1, '#3e2a1c']]); c.beginPath(); c.moveTo(-w0, 0); c.quadraticCurveTo(-w1 * 1.2, -h * .55, -w1, -h); c.lineTo(w1, -h); c.quadraticCurveTo(w1 * 1.2, -h * .55, w0, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(30,18,10,.4)'; c.lineWidth = .35; for (let i = 0; i < 7; i++) { const xx = -w0 * .8 + i * w0 * .27; c.beginPath(); c.moveTo(xx, -1); c.bezierCurveTo(xx + .6, -h * .25, xx - .6, -h * .45, xx * .6, -h * .7); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.25)'; E(c, 0, -.4, w0 * 1.3, 1.3); };
  const crown = (cx, cy, Rr, pal, n) => { // copa hecha de muchos grupos de hojas iluminados según su orientación
    c.fillStyle = pal.dark; E(c, cx + 2, cy + 3, Rr * .92, Rr * .82);
    const cl = []; for (let i = 0; i < n; i++) { let u, w; do { u = rr2(-1, 1); w = rr2(-1, 1); } while (u * u + w * w > 1); const r = rr2(.55, 1), nz = Math.sqrt(Math.max(0, 1 - u * u - w * w)); cl.push({ x: cx + u * Rr * r, y: cy + w * Rr * .88 * r, n: [u, w, nz], z: nz * r, d: r }); }
    cl.sort((a, b) => a.z - b.z).forEach(k => {
      const lit = clamp(k.n[0] * LIGHT3[0] + k.n[1] * LIGHT3[1] + k.n[2] * LIGHT3[2], 0, 1), sh = (.22 + .78 * lit) * (.55 + .45 * k.d), j = rr2(-10, 10), lo = pal.lo, hi = pal.hi;
      const b = [lo[0] + (hi[0] - lo[0]) * sh + j, lo[1] + (hi[1] - lo[1]) * sh + j, lo[2] + (hi[2] - lo[2]) * sh + j * .5];
      for (let q = 0; q < 4; q++) { const a = rr2(0, TAU), o = rr2(0, 2.2), f = rr2(.85, 1.12); c.fillStyle = rgbS(b[0] * f, b[1] * f, b[2] * f); E(c, k.x + Math.cos(a) * o, k.y + Math.sin(a) * o, 2.6, 1.5, a); }
      if (lit > .75 && R() < .5) { c.fillStyle = pal.glint; E(c, k.x - .8, k.y - .8, 1.2, .7, rr2(0, TAU)); }
    });
  };
  if (kind === 'round' || kind === 'sakura') {
    const Rr = 22 + v * 2.5, cy = -46 - v * 3; shTree(13, 4, Rr + 2, 11); shTrunk(12, 2.5); trunk(-cy - Rr * .6, 4.4, 2);
    c.strokeStyle = '#5a3d29'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, cy + Rr * .7); c.quadraticCurveTo(-6, cy + Rr * .3, -10, cy); c.moveTo(.5, cy + Rr * .6); c.quadraticCurveTo(6, cy + Rr * .2, 10, cy - 4); c.stroke();
    crown(0, cy, Rr, kind === 'sakura' ? { dark: '#9c4a66', lo: [170, 70, 110], hi: [255, 214, 228], glint: 'rgba(255,255,255,.7)' } : { dark: '#244d1f', lo: [34, 74, 30], hi: [170, 216, 100], glint: 'rgba(235,255,190,.55)' }, 280 + v * 30);
    if (kind === 'sakura') for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,200,220,.9)'; E(c, rr2(-24, 30), rr2(-2, 8), 1.2, .7, rr2(0, TAU)); } // pétalos caídos
  } else if (kind === 'pine') {
    const s = 1 + v * .08; shTree(11, 3, 18 * s, 7); shTrunk(10, 2);
    c.fillStyle = lg(-3, 0, 3, 0, [[0, '#8a5d3d'], [1, '#3e281a']]); c.fillRect(-2.4, -14, 4.8, 14);
    [[0, 24, 20], [-13, 20, 17], [-25, 15, 14], [-35, 10, 11]].forEach(([oy, wd, hh]) => {
      wd *= s; hh *= s; const yb = -10 + oy * s, yt = yb - hh * 2;
      c.fillStyle = '#173d24'; c.beginPath(); c.moveTo(0, yt); c.lineTo(-wd, yb); c.lineTo(wd, yb); c.closePath(); c.fill();
      for (let i = 0; i < 120; i++) { const tt = Math.sqrt(R()), px = rr2(-1, 1) * wd * tt, py = yt + (yb - yt) * tt + rr2(-1, 1), side = px / wd, lit = clamp(.55 - side * .5 - (1 - tt) * .1 + rr2(-.1, .1), 0, 1);
        c.strokeStyle = rgbS(22 + 88 * lit, 62 + 108 * lit, 40 + 60 * lit); c.lineWidth = 1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + (px < 0 ? -1 : 1) * rr2(1.5, 3.5), py + rr2(1, 2.4)); c.stroke(); }
    });
  } else if (kind === 'palm') {
    const tx = 8 + v * 3, ty = -60 - v * 3; shTree(20, 5, 22, 8); shTrunk(20, 2);
    for (let i = 0; i < 16; i++) { const t0 = i / 16, t1 = (i + 1) / 16, P2 = t => [tx * t * t, ty * t], a = P2(t0), b = P2(t1), wd = 4.2 - t0 * 1.6;
      c.fillStyle = lg(a[0] - wd, 0, a[0] + wd, 0, [[0, '#c49a6c'], [.5, '#8f6a45'], [1, '#5a3f27']]); c.beginPath(); c.moveTo(a[0] - wd, a[1]); c.lineTo(b[0] - wd * .9, b[1]); c.lineTo(b[0] + wd * .9, b[1]); c.lineTo(a[0] + wd, a[1]); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(50,32,18,.55)'; c.lineWidth = .7; c.beginPath(); c.moveTo(a[0] - wd, a[1]); c.quadraticCurveTo(a[0], a[1] + 1.6, a[0] + wd, a[1]); c.stroke(); }
    const fr = []; for (let i = 0; i < 10; i++) fr.push({ ang: -Math.PI / 2 + (i - 4.5) * .55 + rr2(-.08, .08), len: rr2(30, 40) });
    fr.sort((a, b) => Math.sin(a.ang) - Math.sin(b.ang)).forEach(({ ang, len }) => {
      const ex = tx + Math.cos(ang) * len, ey = ty + Math.sin(ang) * len * .55 + len * .38, mx = tx + Math.cos(ang) * len * .5, my = ty + Math.sin(ang) * len * .25 - 7, lit = clamp(.55 - Math.cos(ang) * .35 - Math.sin(ang) * .3, .1, 1);
      for (let k = 1; k < 16; k++) { const t = k / 16, qx = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * mx + t * t * ex, qy = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * my + t * t * ey, l = (1 - t * .65) * 10;
        [1.25, -1.25].forEach((da, si) => { const lx = qx + Math.cos(ang + da) * l, ly = qy + Math.sin(ang + da) * l * .6 + l * .35, L2 = lit * (si ? .8 : 1.05);
          c.fillStyle = rgbS(30 + 110 * L2, 70 + 120 * L2, 25 + 55 * L2); c.beginPath(); c.moveTo(qx, qy); c.quadraticCurveTo((qx + lx) / 2 + .8, (qy + ly) / 2 - .8, lx, ly); c.quadraticCurveTo((qx + lx) / 2 - .4, (qy + ly) / 2 + .6, qx, qy + .6); c.fill(); }); }
      c.strokeStyle = rgbS(60 + 90 * lit, 80 + 90 * lit, 50); c.lineWidth = 1; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
    });
    [[-2, 2], [2, 2.6], [0, 3.8]].forEach(([dx, dy]) => { c.fillStyle = lg(tx + dx - 2, 0, tx + dx + 2, 0, [[0, '#8a6a3a'], [1, '#3e2a14']]); E(c, tx + dx, ty + dy, 2.3, 2.1); });
  } else if (kind === 'cactus') { // saguaro con costillas, brillo a la izquierda y espinas
    shTree(14, 3, 14, 5); shTrunk(18, 4);
    const arm = (x, y, w, h) => { c.fillStyle = lg(x - w / 2, 0, x + w / 2, 0, [[0, '#7cc77a'], [.4, '#3f9a4a'], [1, '#1e5a2a']]); rrPath(c, x - w / 2, y - h, w, h, w / 2); c.fill();
      c.strokeStyle = 'rgba(20,60,25,.45)'; c.lineWidth = .5; for (let i = 1; i < 4; i++) { const xx = x - w / 2 + i * w / 4; c.beginPath(); c.moveTo(xx, y - h + w * .4); c.lineTo(xx, y - 1); c.stroke(); }
      c.fillStyle = 'rgba(255,250,220,.8)'; for (let i = 0; i < h / 3; i++) { c.fillRect(x - w / 2 + (i % 4) * w / 4 + .6, y - h + 3 + i * 2.6, .5, .5); } };
    const h = 46 + v * 6, side = v === 1 ? -1 : 1;
    arm(-12 * side, -18, 8, 20 + v * 3); c.fillStyle = lg(0, -20, 0, -12, [[0, '#4fae58'], [1, '#2a7a36']]); rrPath(c, side > 0 ? -12 : 0, -20, 12, 6, 3); c.fill();
    arm(0, 0, 12, h);
    arm(12 * side, -26, 7, 16 + v * 4); rrPath(c, side > 0 ? 0 : -12, -27, 12, 5.5, 2.8); c.fillStyle = '#2f8a3c'; c.fill();
    c.fillStyle = '#ff6b9a'; E(c, 0, -h - 1, 3, 2); c.fillStyle = '#ffd1e0'; E(c, -1, -h - 1.6, 1.2, .8);
  } else if (kind === 'bamboo') { // grupo de cañas con nudos y hojas finas
    shTree(12, 3, 16, 6); shTrunk(16, 5);
    const canes = []; for (let i = 0; i < 7; i++) canes.push({ x: rr2(-10, 10), h: rr2(50, 74), b: rr2(-4, 4) }); canes.sort((a, b) => a.x - b.x);
    canes.forEach(k => { const steps = 6; for (let s2 = 0; s2 < steps; s2++) { const y0 = -k.h * s2 / steps, y1 = -k.h * (s2 + 1) / steps, x0 = k.x + k.b * (s2 / steps) ** 2, x1 = k.x + k.b * ((s2 + 1) / steps) ** 2;
      c.strokeStyle = lg(x0 - 2, 0, x0 + 2, 0, [[0, '#b8dc7a'], [.5, '#6aa84f'], [1, '#3a6a2a']]); c.lineWidth = 3.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1 + .6); c.stroke();
      c.fillStyle = '#4f7f35'; c.fillRect(x1 - 2, y1, 4, 1); } });
    for (let i = 0; i < 70; i++) { const k = canes[(R() * canes.length) | 0], y = -rr2(k.h * .35, k.h), x = k.x + k.b * (-y / k.h) ** 2, a = rr2(-.6, .6) + (R() < .5 ? 0 : Math.PI), L = rr2(7, 12), lit = clamp(.6 - Math.cos(a) * .3 + rr2(-.15, .15), 0, 1);
      c.fillStyle = rgbS(40 + 110 * lit, 90 + 110 * lit, 30 + 50 * lit); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * L * .5, y - 2.5, x + Math.cos(a) * L, y + Math.sin(a) * 3 + 2); c.quadraticCurveTo(x + Math.cos(a) * L * .5, y + .6, x, y + .8); c.fill(); }
  }
  // sombra difuminada debajo de la planta (si el aparato no difumina, se pinta sin difuminar y más suave)
  const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d');
  if ('filter' in o) { o.filter = `blur(${2.2 * K}px)`; o.globalAlpha = .36; } else o.globalAlpha = .26;
  o.drawImage(shC, 0, 0); o.filter = 'none'; o.globalAlpha = 1; o.drawImage(cv2, 0, 0); cv2.width = cv2.height = shC.width = shC.height = 0; // liberar memoria
  return { c: out, K };
}
function treeSprite(kind, v) {
  const k = ZOOM * DPR * 1.15, K = [.75, 1, 1.5, 2, 2.5, 3].reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a), key = kind + v + ':' + K;
  let sp = TSPR.get(key); if (sp) return sp;
  const f = GT.frame; if (f !== tsprFrame) { tsprFrame = f; tsprBudget = 1; } // como mucho 1 foto nueva por imagen (para que no se note un tirón)
  if (tsprBudget > 0) { tsprBudget--; sp = buildTreeSprite(kind, v, K); if (TSPR.size > 36) for (const kk of [...TSPR.keys()]) if (!kk.endsWith(':' + K)) { TSPR.get(kk).c.width = 0; TSPR.delete(kk); } TSPR.set(key, sp); return sp; }
  for (const [kk, s2] of TSPR) if (kk.startsWith(kind + v + ':')) return s2; // otra resolución mientras tanto
  return null;
}
/* CALIDAD AUTOMÁTICA (versión 26): las plantas "más reales" son muy pesadas para algunos móviles (Poco X3: 5-8 imágenes/s).
   Al andar por el parque se mide la fluidez; si va por debajo de 30 imágenes/s, se usan las plantas de antes (~35 imágenes/s)
   y se recuerda en este aparato (saved.lowq). Si va bien, se quedan las nuevas. */
const AQ = { warm: 0, t: 0, n: 0 };
function autoQuality(DT) {
  if (saved.lowq || AQ.done || !S || S.mode !== 'world' || S.loc === 'hotel') { AQ.warm = 0; AQ.t = 0; AQ.n = 0; return; }
  if (AQ.warm < 4) { AQ.warm += DT; return; } // 4 s para que se preparen el suelo y las plantas
  AQ.t += DT; AQ.n++;
  if (AQ.t < 5) return; // medir 5 s
  if (AQ.n / AQ.t < 30) { saved.lowq = true; persist(); for (const s2 of TSPR.values()) s2.c.width = 0; TSPR.clear(); }
  else AQ.done = true; // va bien: no se vuelve a medir hasta abrir otra vez el juego
}
function drawTree(c, t, time) {
  if (saved.lowq) return drawTreeOld(c, t, time); // aparato lento: plantas de antes
  const sp = treeSprite(t.kind, Math.floor(t.ph * 10) % 3); if (!sp) return drawTreeOld(c, t, time);
  const sw = Math.sin(time * 1.2 + t.ph) * (t.kind === 'palm' || t.kind === 'bamboo' ? .02 : .01); // se mece un poco
  c.save(); c.translate(t.x, t.y); c.transform(1, 0, sw, 1, 0, 0); c.scale(t.s, t.s); c.drawImage(sp.c, TBOX.x0, TBOX.y0, TBOX.w, TBOX.h); c.restore();
}

/* ---------- EDIFICIOS con relieve (skill escenarios, parte D): pared con luz a la izquierda y textura, tejado con tejas,
   ventanas con cristal y reflejo, puertas de madera, oscurecimiento en la base y sombra suave ---------- */
let STUCCO = null;
function stuccoPat(c) { // textura de pared (estuco), una sola vez
  if (!STUCCO) { const t = document.createElement('canvas'); t.width = t.height = 64; const g = t.getContext('2d'), R = mulberry(5);
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? `rgba(0,0,0,${.05 + R() * .08})` : `rgba(255,255,255,${.05 + R() * .1})`; g.fillRect(R() * 64, R() * 64, 1 + R() * 1.5, 1 + R() * 1.5); }
    STUCCO = c.createPattern(t, 'repeat'); }
  return STUCCO;
}
const lgC = (c, x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
function bWall(c, x, y, w, h, col) {
  c.fillStyle = lgC(c, x, 0, x + w, 0, [[0, shade(col, .1)], [.6, col], [1, shade(col, -.16)]]); c.fillRect(x, y, w, h);
  c.save(); c.globalAlpha = .5; c.fillStyle = stuccoPat(c); c.fillRect(x, y, w, h); c.restore();
  c.fillStyle = lgC(c, 0, y + h - 9, 0, y + h, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.22)']]); c.fillRect(x, y + h - 9, w, 9); // base más oscura
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, 1.5, h);
}
function bRoof(c, pts, col) { // tejado con degradado, filas de tejas y alero con sombra
  const ys = pts.filter((_, i) => i % 2).sort((a, b) => a - b), y0 = ys[0], y1 = ys[ys.length - 1];
  c.save(); c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath();
  c.fillStyle = lgC(c, 0, y0, 0, y1, [[0, shade(col, .14)], [1, shade(col, -.12)]]); c.fill(); c.clip();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; for (let y = y0 + 5; y < y1; y += 5) { c.beginPath(); c.moveTo(-400, y); c.lineTo(400, y); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,.1)'; for (let y = y0, r = 0; y < y1; y += 5, r++) for (let x = -200 + (r % 2) * 4; x < 200; x += 8) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 5); c.stroke(); }
  c.fillStyle = lgC(c, -200, 0, 200, 0, [[0, 'rgba(255,255,255,.14)'], [.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.12)']]); c.fillRect(-400, y0, 800, y1 - y0);
  c.restore();
}
function bWin(c, x, y, w, h) {
  c.fillStyle = '#f4f1ea'; c.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
  c.fillStyle = lgC(c, x, y, x + w, y + h, [[0, '#d8f0ff'], [.5, '#8fc9ec'], [1, '#4f8fb8']]); c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x + w * .15, y + h); c.lineTo(x + w * .45, y); c.lineTo(x + w * .6, y); c.lineTo(x + w * .3, y + h); c.fill();
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y, w, 1.2); c.fillStyle = '#f4f1ea'; c.fillRect(x + w / 2 - .6, y, 1.2, h);
}
function bDoor(c, x, y, w, h) {
  c.fillStyle = lgC(c, x, 0, x + w, 0, [[0, '#8a5a32'], [.5, '#6b4223'], [1, '#4a2c17']]); rrPath(c, x, y, w, h, 3); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .8; c.strokeRect(x + 3, y + 4, w / 2 - 4, h * .4); c.strokeRect(x + w / 2 + 1, y + 4, w / 2 - 4, h * .4);
  c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x + w / 2 + 3, y + h * .6, 1.4, 0, TAU); c.fill();
}
function bShadow(c, w, d) { const g = c.createRadialGradient(10, 4, 4, 10, 4, w); g.addColorStop(0, 'rgba(0,0,0,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(10, 4, w, d, 0, 0, TAU); c.fill(); }
function bSign(c, x, y, r, p, sz) { // letrero redondo con el dibujo del sitio
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.arc(x + 2, y + 2, r, 0, TAU); c.fill();
  c.fillStyle = lgC(c, 0, y - r, 0, y + r, [[0, '#ffffff'], [1, '#e3ddd0']]); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = p; c.lineWidth = 2.5; c.stroke(); emoji(c, sz.e, x, y + 1, sz.s);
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
function pad(c, r, col) { c.fillStyle = 'rgba(0,0,0,.15)'; ell(c, 0, 6, r, r * .55); c.fillStyle = shade(col, -.22); ell(c, 0, 2, r, r * .52); const g = c.createRadialGradient(-r * .3, -r * .2, r * .1, 0, 0, r); g.addColorStop(0, shade(col, .1)); g.addColorStop(1, shade(col, -.08)); c.fillStyle = g; ell(c, 0, 0, r - 2, r * .52 - 2); c.save(); c.beginPath(); c.ellipse(0, 0, r - 2, r * .52 - 2, 0, 0, TAU); c.clip(); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 1; for (let x = -r; x < r; x += 12) { c.beginPath(); c.moveTo(x, -r); c.lineTo(x, r); c.stroke(); } for (let y = -r * .52; y < r * .52; y += 8) { c.beginPath(); c.moveTo(-r, y); c.lineTo(r, y); c.stroke(); } c.restore(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, r - 2, r * .52 - 2, 0, Math.PI * 1.05, Math.PI * 1.6); c.stroke(); }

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
      pad(c, r, '#e2d2b0'); bShadow(c, r * .95, 16);
      bWall(c, -r * .75, -70, r * 1.5, 72, p.wall);
      bRoof(c, [-r * .9, -66, r * .9, -66, r * .6, -100, -r * .6, -100], p.roof);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-r * .75, -66, r * 1.5, 4); // sombra del alero
      for (let i = 0; i < 8; i++) { const x = -r * .75 + i * r * 1.5 / 8, w = r * 1.5 / 8; c.fillStyle = lgC(c, 0, -50, 0, -38, [[0, i % 2 ? '#ffffff' : shade(p.roof, .1)], [1, i % 2 ? '#dcdcdc' : shade(p.roof, -.15)]]); c.beginPath(); c.moveTo(x, -50); c.lineTo(x + w, -50); c.lineTo(x + w, -40); c.quadraticCurveTo(x + w / 2, -36, x, -40); c.closePath(); c.fill(); } // toldo
      bDoor(c, -12, -32, 24, 34);
      bWin(c, -r * .6, -32, 18, 16); bWin(c, r * .6 - 18, -32, 18, 16);
      bSign(c, 0, -118, 20, p.roof, { e: p.emoji, s: 24 });
      p.topH = 150; break;
    }
    case 'kiosk': {
      pad(c, r, '#e2d2b0'); bShadow(c, 34, 10);
      c.fillStyle = lgC(c, -24, 0, 24, 0, [[0, '#ffffff'], [1, '#d9d4c8']]); rr(c, -24, -30, 48, 30, 4); c.fillStyle = lgC(c, 0, -30, 0, -23, [[0, shade(p.color, .12)], [1, shade(p.color, -.15)]]); c.fillRect(-24, -30, 48, 7);
      c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(-24, -4, 48, 4);
      c.fillStyle = lgC(c, -2, 0, 2, 0, [[0, '#8a949c'], [1, '#3a4248']]); c.fillRect(-2, -66, 4, 36);
      for (let i = 0; i < 6; i++) { c.fillStyle = lgC(c, 0, -76, 0, -56, [[0, i % 2 ? '#ffffff' : shade(p.color, .12)], [1, i % 2 ? '#d8d8d8' : shade(p.color, -.18)]]); poly(c, [0, -76, -34 + i * 68 / 6, -56, -34 + (i + 1) * 68 / 6, -56]); }
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(4, -50, 34, 6, 0, 0, Math.PI); c.fill();
      emoji(c, p.emoji, 0, -14, 18);
      p.topH = 90; break;
    }
    case 'wc': {
      pad(c, r, '#e2d2b0'); bShadow(c, 44, 12);
      bWall(c, -32, -52, 64, 54, '#e0f2f1');
      bRoof(c, [-38, -50, 38, -50, 28, -68, -28, -68], '#26a69a'); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-32, -50, 64, 3);
      [-24, 6].forEach(x => { c.fillStyle = lgC(c, x, 0, x + 18, 0, [[0, '#4f6f95'], [1, '#2c4466']]); rr(c, x, -32, 18, 34, 2); c.fillStyle = '#d8dee6'; c.fillRect(x + 13, -16, 2, 4); });
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.arc(2, -78, 14, 0, TAU); c.fill(); c.fillStyle = '#fff'; rr(c, -18, -92, 36, 24, 6); emoji(c, '🚻', 0, -80, 18);
      p.topH = 100; break;
    }
    case 'hotel': {
      pad(c, r, '#d9c7a7');
      bShadow(c, r * 1.05, 22);
      bWall(c, -r * .8, -210, r * 1.35, 212, '#f1e3c2'); bWall(c, r * .55, -210, r * .25, 212, '#dccaa2');
      for (let f = 0; f < 7; f++) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-r * .8, -40 - f * 24 + 4, r * 1.6, 2); for (let i = 0; i < 6; i++) { const wy = -40 - f * 24, wx = -r * .7 + i * r * 1.4 / 6 + 4; bWin(c, wx, wy - 14, 16, 12); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(wx - 1, wy - 1, 18, 2); } }
      c.fillStyle = lgC(c, 0, -236, 0, -210, [[0, '#2a4a72'], [1, '#14263f']]); rr(c, -r * .62, -236, r * 1.24, 26, 6); text(c, 'HOTEL JAIME I', 0, -223, 17, '#ffd166');
      c.fillStyle = lgC(c, 0, -26, 0, -18, [[0, '#c1121f'], [1, '#7a0610']]); c.fillRect(-34, -26, 68, 8); c.fillStyle = '#6c757d'; c.fillRect(-30, -18, 3, 18); c.fillRect(27, -18, 3, 18);
      c.fillStyle = lgC(c, -24, -18, 24, 2, [[0, 'rgba(200,232,250,.95)'], [1, 'rgba(110,170,210,.95)']]); c.fillRect(-24, -18, 48, 20); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-20, -18, 6, 20); c.fillStyle = '#495057'; c.fillRect(-1, -18, 2, 20);
      [[-r * .95, -2], [r * .95, -2]].forEach(([x, y], i) => drawTree(c, { x, y, kind: 'palm', s: 1.05, ph: i * 3.3 }, 0));
      p.topH = 250; break;
    }
    case 'smoke': {
      pad(c, r, '#d6d3cc');
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-24, -2, 40, 5);
      c.fillStyle = '#2b3033'; c.fillRect(-24, -11, 2.4, 11); c.fillRect(4, -11, 2.4, 11);
      [[-26, -16, 5], [-26, -26, 4]].forEach(([x, y, h]) => { c.fillStyle = lgC(c, 0, y, 0, y + h, [[0, '#d39a62'], [1, '#7a4f2b']]); c.fillRect(x, y, 34, h); }); // banco
      c.fillStyle = lgC(c, 16, 0, 26, 0, [[0, '#a7b2ba'], [1, '#4f5a63']]); rr(c, 16, -22, 10, 22, 3); c.fillStyle = '#2b3033'; ell(c, 21, -22, 5, 2); // cenicero
      c.fillStyle = lgC(c, -1, 0, 2, 0, [[0, '#8a949c'], [1, '#3a4248']]); c.fillRect(-1, -60, 3, 34); c.fillStyle = '#fff'; rr(c, -16, -76, 34, 20, 5); emoji(c, '🚬', 1, -66, 14);
      p.topH = 80; break;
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
let saved = { stamps: {}, name: '', surname: '', age: '' };
try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e) { } }

let S, A, PA, MA, cam, trail, npcs, bubbles, scene = null, parts = [];
function newDay() {
  S = { mode: 'world', t: 0, time: 600, money: 60, full: 80, bladder: 10, joy: 75, rides: [], eats: [], wc: 0, spent: 0, zone: null, chatT: 40, warn: {}, refill: false, poo: 0, pooLoad: 0, lastDrink: 600, bag: fullBag(), needT: rnd(150, 200) };
  A = { x: GATE.x, y: GATE.y - 200, face: 'up', walk: false, path: null, goal: null, target: null };
  S.loc = 'park'; ZM = 1; ZOOM = BASE_ZOOM * UZ; setPijama(false);
  PA = { x: A.x - 26, y: A.y + 34, face: 'up', walk: false }; MA = { x: A.x + 26, y: A.y + 40, face: 'up', walk: false };
  cam = { x: A.x, y: A.y };
  resetTrail(0, 1);
  bubbles = [];
  npcs = Array.from({ length: 55 }, () => makeNpc());
  RIDES.forEach(rollQueue);
}
function resetTrail(dx, dy) { trail = []; for (let i = 0; i < 40; i++) trail.push({ x: A.x + dx * (40 - i) * 3, y: A.y + dy * (40 - i) * 3 }); const a = trail[trail.length - 13], b = trail[trail.length - 23]; PA.x = a.x - 24; PA.y = a.y; MA.x = b.x + 24; MA.y = b.y; }
// cola en segundos: a veces sin cola; si no, de 10 s a 1 minuto (más larga en las más famosas)
function rollQueue(p) { p.queue = Math.random() < .3 ? 0 : rint(10, Math.min(60, 20 + p.pop * 10)); p.qT = rnd(40, 90); }
const queuePeople = w => w ? clamp(Math.round(w / 4), 2, 15) : 0; // personas delante (avanza una cada pocos segundos)
function makeNpc() {
  const e = edges[(Math.random() * edges.length) | 0];
  return { a: e[0], b: e[1], u: Math.random(), off: rnd(-18, 18), L: randLook(Math.random() < .3), sp: rnd(35, 65), x: 0, y: 0, face: 'down', prev: -1 };
}

/* ---------- UI refs ---------- */
const hudEl = $('#hud'), actionBtn = $('#action'), toastEl = $('#toast'), panel = $('#panel'), panelCard = $('#panelCard'), mapModal = $('#mapModal'), mapCv = $('#mapCv');
let toastTimer = 0;
function toast(msg, ms = 2600) { toastEl.textContent = msg; icoize(toastEl); toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms); }
function say(who, msg) { showNote(who, msg); }
const fmtTime = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

/* ---------- voz: lee frases en voz alta ----------
   En la app (Android/iOS) usa la voz del móvil con el plugin TextToSpeech;
   en el navegador usa la voz del propio navegador. */
const NATIVE_TTS = !!(window.Capacitor && window.Capacitor.nativePromise && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const forSpeech = s => String(s).replace(/Jaime I\b/g, 'Jaime primero').replace(/\bAdrian\b/g, 'Adrián').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
// Voces: Mamá = mujer · Papá = hombre (si el móvil tiene; si no, voz más grave) · Adrian = voz aguda
const VOICE_CFG = { mama: { g: 'f', pitch: 1.05 }, papa: { g: 'm', pitch: 0.9, pitchNoMale: 0.65 }, adrian: { g: 'f', pitch: 1.6 }, camarero: { g: 'm', pitch: 1.05, pitchNoMale: 0.8 }, recep: { g: 'f', pitch: 1.25 }, socorrista: { g: 'm', pitch: 1.0, pitchNoMale: .75 } };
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
// Cola de voz: una frase no empieza hasta que termina la anterior (así no se pisan)
const speakQ = []; let speakBusy = false;
function speak(msg, who = 'mama') {
  const s = forSpeech(msg); if (!s) return;
  const last = speakQ[speakQ.length - 1]; if (last && last.s === s && last.who === who) return; // no repetir la misma frase seguida
  speakQ.push({ s, who });
  if (!speakBusy) nextSpeak();
}
function nextSpeak() {
  const it = speakQ.shift(); if (!it) { speakBusy = false; return; }
  speakBusy = true;
  let done = false, tm = 0;
  const fin = () => { if (done) return; done = true; clearTimeout(tm); setTimeout(nextSpeak, 250); };
  // solo por si el móvil nunca avisa de que ha terminado: margen grande, porque la primera frase puede tardar en arrancar (carga de la voz)
  tm = setTimeout(fin, 15000 + it.s.length * 150);
  const cfg = VOICE_CFG[it.who] || VOICE_CFG.mama;
  const v = voices[cfg.g] || voices.f || voices.m;
  const pitch = cfg.pitchNoMale && !voices.m ? cfg.pitchNoMale : cfg.pitch;
  try {
    if (NATIVE_TTS) {
      window.Capacitor.nativePromise('TextToSpeech', 'speak', { text: it.s, lang: v ? v.lang : 'es-ES', rate: 0.9, pitch, volume: 1, voice: v ? v.id : -1, category: 'ambient' }).then(fin, fin);
    } else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(it.s); u.lang = v ? v.lang : 'es-ES'; u.rate = 0.9; u.pitch = pitch;
      if (v) u.voice = v.id;
      u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
    } else fin();
  } catch (e) { fin(); }
}
// Solo voz (frases sueltas)
function talk(who, msg) { speak(msg, who); }
// Voz + texto corto con botones 🔊 (repetir) y ✖ (cerrar)
/* ---------- ICONOS dibujados (skill ventanas): en lugar de emojis en la barra de arriba, botones y mensajes ---------- */
const ICO_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gBl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc3ff"/><stop offset="1" stop-color="#1f74c7"/></linearGradient>
<linearGradient id="gOr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#e88b00"/></linearGradient>
<linearGradient id="gRo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a7a"/><stop offset="1" stop-color="#c8202a"/></linearGradient>
<linearGradient id="gGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7c3cf"/><stop offset="1" stop-color="#5d6b78"/></linearGradient>
<linearGradient id="gPiel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe2c6"/><stop offset="1" stop-color="#e9b98f"/></linearGradient>
<linearGradient id="gGorra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd166"/><stop offset="1" stop-color="#e09a00"/></linearGradient>
</defs></svg>`;
const ICONS = {
  reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#3a3a3a" stroke-width="2.2"/><path d="M12 6v6l4 2" stroke="#3a3a3a" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  barriga: '<svg viewBox="0 0 24 24"><path d="M3 11c0-4 4-6 9-6s9 2 9 6z" fill="url(#gOr)"/><rect x="2.5" y="12" width="19" height="3" rx="1.5" fill="#5a8f2e"/><path d="M3 16h18c0 2-2 3.5-4 3.5H7c-2 0-4-1.5-4-3.5z" fill="#c9792b"/><circle cx="9" cy="8" r=".8" fill="#fff"/><circle cx="13" cy="7.5" r=".8" fill="#fff"/></svg>',
  pipi: '<svg viewBox="0 0 24 24"><path d="M12 3C9 8 6 11 6 15a6 6 0 0 0 12 0c0-4-3-7-6-12z" fill="url(#gBl)"/><ellipse cx="9.5" cy="14" rx="1.3" ry="2.4" fill="rgba(255,255,255,.7)"/></svg>',
  alegria: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="url(#gOr)"/><circle cx="8.5" cy="10" r="1.4" fill="#5a3a10"/><circle cx="15.5" cy="10" r="1.4" fill="#5a3a10"/><path d="M7.5 14c2 3 7 3 9 0" stroke="#5a3a10" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
  mapa: '<svg viewBox="0 0 32 32"><path d="M3 7l8-3 10 3 8-3v21l-8 3-10-3-8 3z" fill="#e9f3d6" stroke="#5d6b78" stroke-width="1.2"/><path d="M11 4v21M21 7v21" stroke="#9aa5ad" stroke-width="1.2"/><path d="M5 18c3-2 5 2 8 0s5-6 9-4 4 1 6 0" stroke="#2f86d6" stroke-width="2" fill="none"/><circle cx="17" cy="12" r="2.6" fill="url(#gRo)"/></svg>',
  medalla: '<svg viewBox="0 0 32 32"><path d="M10 3h4l3 8h-4zM22 3h-4l-3 8h4z" fill="url(#gBl)"/><circle cx="16" cy="19" r="9" fill="url(#gOr)" stroke="#c07f00" stroke-width="1.2"/><path d="M16 13l1.8 3.7 4 .6-2.9 2.8.7 4L16 22.2l-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#fff6d0"/></svg>',
  mochila: '<svg viewBox="0 0 32 32"><path d="M11 8a5 5 0 0 1 10 0" stroke="#7a2b2b" stroke-width="2" fill="none"/><rect x="6" y="8" width="20" height="21" rx="6" fill="url(#gRo)"/><rect x="10" y="18" width="12" height="8" rx="3" fill="#a8202a"/><rect x="14" y="17" width="4" height="3" rx="1" fill="#ffd27a"/><path d="M9 11c1-1.5 3-2 5-2" stroke="rgba(255,255,255,.6)" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
  engranaje: '<svg viewBox="0 0 32 32"><path d="M16 4l2.4 3.2 3.9-.9.9 3.9L26.4 12l-1.6 3.6 1.6 3.6-3.2 2.1-.9 3.9-3.9-.9L16 28l-2.4-3.2-3.9.9-.9-3.9L5.6 19.2 7.2 15.6 5.6 12l3.2-2.1.9-3.9 3.9.9z" fill="url(#gGr)"/><circle cx="16" cy="16" r="4.6" fill="#fff" stroke="#5d6b78" stroke-width="1.2"/></svg>',
  altavoz: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#2f86d6"/><path d="M16 8c2 2 2 6 0 8M18.5 5.5c3.5 3.5 3.5 9.5 0 13" stroke="#2f86d6" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="#c8202a" stroke-width="3.2" stroke-linecap="round"/></svg>',
  si: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#fff" opacity=".95"/><circle cx="16" cy="16" r="12" fill="#2fbf71"/><path d="M9.5 16.5l4.5 4.5 8.5-9" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  no: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#e63946"/><path d="M11 11l10 10M21 11L11 21" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>',
  // caras de la familia (rasgos de la skill personajes)
  mama: '<svg viewBox="0 0 40 40"><path d="M7 22c0-13 26-13 26 0v12H7z" fill="#3b2416"/><circle cx="20" cy="20" r="11" fill="url(#gPiel)"/><path d="M9 18c2-9 20-9 22 0-6-4-16-4-22 0z" fill="#3b2416"/><rect x="12.3" y="18" width="6" height="4.4" rx="1.8" fill="none" stroke="#2b2b2b" stroke-width="1.3"/><rect x="21.7" y="18" width="6" height="4.4" rx="1.8" fill="none" stroke="#2b2b2b" stroke-width="1.3"/><path d="M18.3 19.6h3.4" stroke="#2b2b2b" stroke-width="1.2"/><circle cx="15.3" cy="20.2" r="1" fill="#3a2414"/><circle cx="24.7" cy="20.2" r="1" fill="#3a2414"/><path d="M16 25c2 2.4 6 2.4 8 0z" fill="#7a2e2a"/></svg>',
  papa: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="url(#gPiel)"/><path d="M9 17c1-9 21-9 22 0-6-3-16-3-22 0z" fill="rgba(138,133,128,.45)"/><ellipse cx="15" cy="11" rx="3.5" ry="1.6" fill="rgba(255,255,255,.5)"/><path d="M9.5 22c1 7 5 10 10.5 10s9.5-3 10.5-10c-2 3-5 3.5-6 3-2-1.5-7-1.5-9 0-1 .5-4 0-6-3z" fill="rgba(138,133,128,.55)"/><circle cx="15.5" cy="19.5" r="1.1" fill="#3a2414"/><circle cx="24.5" cy="19.5" r="1.1" fill="#3a2414"/><path d="M13.5 16.5h4M22.5 16.5h4" stroke="#4a4440" stroke-width="1.2" stroke-linecap="round"/><path d="M16.5 26c2 1.6 5 1.6 7 0" stroke="#a8473a" stroke-width="1.4" fill="none" stroke-linecap="round"/><ellipse cx="8.4" cy="21" rx="1.6" ry="2.4" fill="#e9b98f"/><ellipse cx="31.6" cy="21" rx="1.6" ry="2.4" fill="#e9b98f"/></svg>',
  adrian: '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="11" fill="url(#gPiel)"/><path d="M10 19l3 3 2-3 3 2 3-2 3 2 2-2 4 2 1-4z" fill="#3a2516"/><path d="M8.5 18c0-8 23-8 23 0z" fill="url(#gGorra)"/><path d="M8 18.5c6-2 18-2 24 0-1 2-23 2-24 0z" fill="#e8a200"/><circle cx="20" cy="13.5" r="2" fill="#e63946"/><circle cx="16" cy="23" r="1.1" fill="#3a2414"/><circle cx="24" cy="23" r="1.1" fill="#3a2414"/><path d="M16.5 27.5c2 1.6 5 1.6 7 0" stroke="#a8473a" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
};
const IB = n => `<span class="ico-b">${ICONS[n] || ''}</span>`; // icono dentro de un botón
document.body.insertAdjacentHTML('afterbegin', ICO_DEFS);
document.querySelectorAll('[data-ico]').forEach(e => { e.innerHTML = ICONS[e.dataset.ico] || ''; });
/* ---------- DIBUJOS GRANDES de las ventanas (skill ventanas, A2 grupo 2): en lugar del emoji de arriba de cada ventana ---------- */
// todos en una caja de 64 × 64; luz de arriba a la izquierda; usan los degradados de ICO_DEFS
const BIG_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gVe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ee37a"/><stop offset="1" stop-color="#2f8f3b"/></linearGradient>
<linearGradient id="gMa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c89062"/><stop offset="1" stop-color="#7a4b2a"/></linearGradient>
<linearGradient id="gAm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset="1" stop-color="#f2b705"/></linearGradient>
<linearGradient id="gMo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c79bff"/><stop offset="1" stop-color="#6a2fc4"/></linearGradient>
<linearGradient id="gAg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fdcff"/><stop offset="1" stop-color="#1c8fd0"/></linearGradient>
<linearGradient id="gBla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5dbe1"/></linearGradient>
</defs></svg>`;
const S64 = b => `<svg viewBox="0 0 64 64">${b}</svg>`, SH = '<ellipse cx="32" cy="58" rx="20" ry="3.5" fill="rgba(0,0,0,.15)"/>', GL = (x, y, w, h) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="rgba(255,255,255,.45)"/>`;
const faceB = (extra, hair, top) => S64(`${SH}${hair || ''}<circle cx="32" cy="32" r="17" fill="url(#gPiel)"/>${top || ''}<circle cx="25.5" cy="32" r="2" fill="#3a2414"/><circle cx="38.5" cy="32" r="2" fill="#3a2414"/><path d="M25 40c4 3.5 10 3.5 14 0" stroke="#a8473a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="21" cy="37" r="3" fill="rgba(240,120,110,.25)"/><circle cx="43" cy="37" r="3" fill="rgba(240,120,110,.25)"/>${extra || ''}`);
Object.assign(ICONS, {
  // atracciones
  montana: S64(`${SH}<path d="M4 56L24 18l10 16 6-8 20 30z" fill="url(#gGr)"/><path d="M24 18l-6 12 4-2 3 4 3-5 4 7z" fill="#fff"/><path d="M40 26l-4 6 3-1 2 3 2-2z" fill="#fff"/>`),
  dragon: S64(`${SH}<path d="M8 50c8-2 10-14 18-14s8 12 16 10 8-16 4-24" stroke="url(#gVe)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M14 44l-2-6 5 3M24 36l0-7 4 6M36 44l2-7 3 6" fill="#e63946"/><circle cx="46" cy="18" r="9" fill="url(#gVe)"/><path d="M52 20l9 2-8 3z" fill="#2f8f3b"/><circle cx="48" cy="15" r="2.2" fill="#fff"/><circle cx="48.6" cy="15" r="1.1" fill="#111"/><path d="M41 10l-3-6 6 4M47 9l1-7 3 7" fill="#f2b705"/>`),
  canoa: S64(`<path d="M2 50c10-4 20 4 30 0s20-4 30 0v10H2z" fill="url(#gAg)"/><path d="M8 40h48c-4 8-12 10-24 10S12 48 8 40z" fill="url(#gMa)"/><path d="M12 42h40" stroke="rgba(255,255,255,.4)" stroke-width="1.5"/><path d="M40 16L26 52" stroke="#7a4b2a" stroke-width="3" stroke-linecap="round"/><ellipse cx="25" cy="54" rx="4" ry="2" fill="#7a4b2a"/>`),
  farolillo: S64(`${SH}<path d="M32 4v8" stroke="#8a5a32" stroke-width="2"/><rect x="22" y="10" width="20" height="5" rx="2" fill="#f2b705"/><ellipse cx="32" cy="32" rx="18" ry="17" fill="url(#gRo)"/><path d="M22 18c-3 9-3 19 0 28M32 15v34M42 18c3 9 3 19 0 28" stroke="#a8202a" stroke-width="1.5" fill="none"/><rect x="22" y="47" width="20" height="5" rx="2" fill="#f2b705"/><path d="M28 52l-2 8M32 52v9M36 52l2 8" stroke="#f2b705" stroke-width="1.5"/>${GL(24, 24, 4, 7)}`),
  uvas: S64(`${SH}<path d="M32 6c0 6 2 8 4 10" stroke="#5a3a1e" stroke-width="2.4" fill="none"/><path d="M36 10c6-6 16-4 18 2-6 2-12 2-18-2z" fill="url(#gVe)"/>${[[24, 22], [34, 22], [44, 22], [29, 31], [39, 31], [24, 40], [34, 40], [29, 49]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="url(#gMo)"/><circle cx="${x - 2}" cy="${y - 2.5}" r="1.8" fill="rgba(255,255,255,.55)"/>`).join('')}`),
  volcan: S64(`${SH}<path d="M4 58l18-34h20l18 34z" fill="url(#gMa)"/><path d="M22 24h20l-4 6-4-2-3 5-3-4-3 3z" fill="#e63946"/><path d="M28 24c-2-8 0-12 4-14 4 2 6 6 4 14" fill="#ff8a00"/><circle cx="24" cy="10" r="5" fill="rgba(120,120,120,.6)"/><circle cx="18" cy="5" r="4" fill="rgba(140,140,140,.5)"/><path d="M33 30l-3 12 4-4 1 8" stroke="#ff8a00" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  velero: S64(`<path d="M2 52c10-3 20 3 30 0s20-3 30 0v10H2z" fill="url(#gAg)"/><path d="M10 46h44l-6 8H16z" fill="url(#gRo)"/><path d="M32 6v40" stroke="#7a4b2a" stroke-width="2.4"/><path d="M34 8l18 34H34z" fill="url(#gBla)"/><path d="M30 14L14 42h16z" fill="url(#gBla)"/><path d="M32 6l10 4-10 3z" fill="#e63946"/>`),
  pez: S64(`<path d="M10 32c8-14 30-16 40 0-10 16-32 14-40 0z" fill="url(#gOr)"/><path d="M50 32l12-10v20z" fill="#e88b00"/><path d="M24 20c-2 8-2 16 0 24M34 19c-2 8-2 18 0 26" stroke="#fff" stroke-width="4"/><circle cx="18" cy="29" r="3.2" fill="#fff"/><circle cx="17.5" cy="29" r="1.6" fill="#111"/>${GL(28, 23, 8, 2.5)}`),
  flor: S64(`${SH}${[0, 72, 144, 216, 288].map(a => `<ellipse cx="32" cy="18" rx="10" ry="14" fill="url(#gRo)" transform="rotate(${a} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="6" fill="#ffd27a"/><path d="M32 32l10-8" stroke="#f2b705" stroke-width="2.5"/><circle cx="43" cy="23" r="2" fill="#f2b705"/>`),
  montanarusa: S64(`${SH}<path d="M4 50c8 0 8-36 18-36s10 30 18 30 6-20 14-20 6 26 6 26" stroke="#e63946" stroke-width="3.5" fill="none"/><path d="M10 50v8M22 14v44M40 44v14M54 24v34" stroke="#f2b705" stroke-width="2"/><rect x="16" y="8" width="12" height="7" rx="2" fill="url(#gBl)" transform="rotate(-8 22 12)"/><circle cx="19" cy="15" r="1.6" fill="#333"/><circle cx="26" cy="14" r="1.6" fill="#333"/>`),
  avion: S64(`<path d="M6 34l50-12c4-1 6 3 2 5L10 40z" fill="url(#gBla)"/><path d="M28 30l-8-16h6l14 13zM30 36l-4 14h6l8-15z" fill="url(#gBl)"/><path d="M10 38L4 28h5l6 7z" fill="#1f74c7"/>${[38, 44, 50].map(x => `<circle cx="${x}" cy="${29 - (x - 38) * .2}" r="1.5" fill="#5d6b78"/>`).join('')}`),
  coche: S64(`${SH}<path d="M6 46v-8c0-3 2-5 5-5h6l6-10h18l8 10h6c3 0 4 2 4 5v8z" fill="url(#gRo)"/><path d="M25 26h7v8H20zM35 26h5l6 8H35z" fill="#bfe3fa"/><circle cx="18" cy="47" r="6" fill="#2b2b2b"/><circle cx="18" cy="47" r="2.5" fill="#bbb"/><circle cx="46" cy="47" r="6" fill="#2b2b2b"/><circle cx="46" cy="47" r="2.5" fill="#bbb"/>${GL(16, 37, 6, 1.6)}`),
  sombrero: S64(`${SH}<ellipse cx="32" cy="42" rx="28" ry="9" fill="url(#gMa)"/><path d="M18 40c0-16 4-26 14-26s14 10 14 26c-8 3-20 3-28 0z" fill="url(#gMa)"/><path d="M18 36c8 3 20 3 28 0v4c-8 3-20 3-28 0z" fill="#4a2c17"/><path d="M32 14c-3 4-3 10-2 14" stroke="#4a2c17" stroke-width="1.5" fill="none"/>${GL(24, 24, 3, 6)}`),
  hacha: S64(`${SH}<path d="M20 58L44 10" stroke="url(#gMa)" stroke-width="6" stroke-linecap="round"/><path d="M38 8c10-2 18 6 16 16l-14-6z" fill="url(#gGr)"/><path d="M40 18l14 6" stroke="#fff" stroke-width="2"/>`),
  tronco: S64(`${SH}<rect x="8" y="22" width="44" height="26" rx="13" fill="url(#gMa)"/><ellipse cx="52" cy="35" rx="8" ry="13" fill="#e2b98c"/><ellipse cx="52" cy="35" rx="5" ry="8" fill="none" stroke="#a8713f" stroke-width="1.5"/><ellipse cx="52" cy="35" rx="2" ry="3.5" fill="none" stroke="#a8713f" stroke-width="1.5"/><path d="M14 30h28M16 40h24" stroke="rgba(60,30,10,.4)" stroke-width="1.5"/>`),
  flotador: S64(`${SH}<circle cx="32" cy="32" r="22" fill="#fff"/>${[0, 90, 180, 270].map(a => `<path d="M32 10a22 22 0 0 1 15.6 6.4L41 23a13 13 0 0 0-9-4z" fill="#e63946" transform="rotate(${a} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="12" fill="#8fdcff"/><circle cx="32" cy="32" r="22" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="1.5"/>${GL(22, 18, 6, 3)}`),
  aguila: S64(`<path d="M2 30c10-6 20-6 30 4 10-10 20-10 30-4-8 0-14 6-18 12H20C16 36 10 30 2 30z" fill="url(#gMa)"/><circle cx="32" cy="30" r="8" fill="#fff"/><path d="M38 30l7 3-7 3z" fill="#f2b705"/><circle cx="34" cy="28" r="1.6" fill="#111"/><path d="M26 42l6 12 6-12z" fill="#7a4b2a"/>`),
  pico: S64(`${SH}<path d="M18 56L42 16" stroke="url(#gMa)" stroke-width="6" stroke-linecap="round"/><path d="M14 18c12-10 30-10 42 4-14-4-28-4-42-4z" fill="url(#gGr)"/>`),
  serpiente: S64(`${SH}<path d="M10 52c14 0 24-4 24-12s-20-6-20-16 14-12 26-10" stroke="url(#gVe)" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="44" cy="14" r="7" fill="url(#gVe)"/><circle cx="46" cy="12" r="1.6" fill="#111"/><path d="M50 16l8 2-3 1 3 2z" fill="#e63946"/>${[[16, 51], [26, 47], [22, 30], [30, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#f2b705"/>`).join('')}`),
  caballo: S64(`${SH}<path d="M20 58V40c0-16 6-28 20-30l6-6 2 8c6 4 8 10 6 14l-8 2-6-4c-2 6 0 14 2 26z" fill="url(#gMa)"/><path d="M38 10c-6 2-12 10-14 22" stroke="#3b2416" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="44" cy="18" r="1.8" fill="#111"/>`),
  // comida y sitios
  paella: S64(`${SH}<ellipse cx="32" cy="36" rx="28" ry="14" fill="#5d6b78"/><ellipse cx="32" cy="34" rx="25" ry="11" fill="url(#gAm)"/>${[[20, 32], [40, 36], [30, 40]].map(([x, y]) => `<path d="M${x} ${y}c3-5 9-5 10 0-3 2-7 2-10 0z" fill="#ff7a4a"/>`).join('')}<path d="M44 28l6 0-3 5z" fill="#ffe14a"/><circle cx="26" cy="30" r="2" fill="#4caf50"/><circle cx="36" cy="30" r="2" fill="#e63946"/><path d="M4 36H0M64 36h-4" stroke="#5d6b78" stroke-width="4" stroke-linecap="round"/>`),
  helado: S64(`<path d="M22 30l10 30 10-30z" fill="url(#gOr)"/><path d="M24 34l14 6M23 40l12 6M36 32l-8 14" stroke="#b8742a" stroke-width="1.2"/><path d="M18 30c-2-8 4-12 8-12 0-8 12-10 14-2 6 0 8 8 6 14z" fill="#fff6e0"/><path d="M20 26c4 2 20 2 26 0" stroke="#f0d6a6" stroke-width="2" fill="none"/>${GL(26, 20, 4, 2.5)}`),
  burrito: S64(`${SH}<rect x="10" y="20" width="44" height="26" rx="13" fill="#f3d9a4" transform="rotate(-20 32 33)"/><path d="M44 18c8 2 10 10 6 14" fill="#e63946"/><path d="M46 20l4 4M42 22l6 2" stroke="#4caf50" stroke-width="2"/><path d="M14 36l30-12" stroke="rgba(150,110,60,.4)" stroke-width="1.5"/>`),
  taco: S64(`${SH}<path d="M10 32c4-6 10-8 14-6 4-6 12-6 16 0 4-2 10 0 14 6" stroke="#4caf50" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M14 34c6-4 30-4 36 0" stroke="#e63946" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M14 38c6-3 30-3 36 0" stroke="#8a4a1a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M6 54a26 22 0 0 1 52 0z" fill="url(#gAm)" transform="translate(0 -2)"/><path d="M12 50a20 16 0 0 1 40 0" stroke="rgba(255,255,255,.5)" stroke-width="2" fill="none"/>`),
  pina: S64(`${SH}<path d="M32 22c-4-8-10-10-14-10 4 4 8 8 10 12M32 22c0-8 0-14 0-18 2 4 2 12 2 18M32 22c4-8 10-10 14-10-4 4-8 8-10 12" fill="url(#gVe)" stroke="#2f8f3b" stroke-width="2"/><ellipse cx="32" cy="40" rx="15" ry="18" fill="url(#gAm)"/><path d="M20 30l24 22M44 30L20 52M18 40l20 18M46 40L26 58" stroke="rgba(160,100,0,.5)" stroke-width="1.5"/>`),
  cajachina: S64(`${SH}<path d="M12 22h40l-6 34H18z" fill="url(#gBla)"/><path d="M12 22l6-10h28l6 10z" fill="#eef1f4"/><path d="M26 34h12v8H26z" fill="#e63946"/><path d="M30 10l6-8M34 10l4-8" stroke="#8a5a32" stroke-width="2"/>`),
  palomitas: S64(`${SH}<path d="M16 26h32l-5 32H21z" fill="#fff"/><path d="M19 26l3 32h5l-2-32zM31 26v32h5V26zM44 26l-4 32h-4l3-32z" fill="#e63946"/>${[[18, 22], [26, 16], [34, 18], [42, 14], [46, 22], [30, 24], [38, 24], [22, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff6d0"/><circle cx="${x - 1}" cy="${y - 1.5}" r="1.4" fill="#fff"/>`).join('')}`),
  hamburguesa: S64(`${SH}<path d="M10 30c0-14 44-14 44 0z" fill="url(#gOr)"/><rect x="8" y="30" width="48" height="5" rx="2.5" fill="#4caf50"/><rect x="10" y="35" width="44" height="7" rx="3" fill="#7a3a18"/><path d="M8 42h48l-4 4H12z" fill="#ffd23f"/><path d="M10 46h44c0 6-6 8-10 8H20c-4 0-10-2-10-8z" fill="#c9792b"/>${[[22, 20], [32, 18], [42, 21]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="1" fill="#fff6d0"/>`).join('')}`),
  hotel: S64(`${SH}<rect x="12" y="12" width="40" height="46" rx="3" fill="url(#gBla)"/><rect x="10" y="8" width="44" height="6" rx="2" fill="#1d3557"/>${[18, 28, 38].map(y => [18, 29, 40].map(x => `<rect x="${x}" y="${y}" width="7" height="6" rx="1" fill="#8fdcff"/>`).join('')).join('')}<rect x="27" y="46" width="10" height="12" fill="#7a4b2a"/><circle cx="32" cy="4" r="0" />`),
  fumar: S64(`${SH}<rect x="6" y="38" width="44" height="8" rx="2" fill="#fff"/><rect x="6" y="38" width="12" height="8" rx="2" fill="#e8a64a"/><rect x="48" y="38" width="6" height="8" fill="#e63946"/><path d="M54 34c4-4 0-8 4-12M50 32c3-3 0-6 3-9" stroke="#9aa5ad" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  wc: S64(`<rect x="4" y="6" width="56" height="52" rx="10" fill="url(#gBl)"/><path d="M32 12v40" stroke="#fff" stroke-width="2"/><circle cx="18" cy="18" r="4" fill="#fff"/><path d="M12 26h12v12h-2v12h-3V38h-2v12h-3V38h-2z" fill="#fff"/><circle cx="46" cy="18" r="4" fill="#fff"/><path d="M42 25h8l4 15h-4v10h-3V40h-2v10h-3V40h-4z" fill="#fff"/>${GL(18, 10, 10, 2)}`),
  // ventanas del parque infantil, piscina y hotel
  ola: S64(`<path d="M2 40c6-14 20-22 30-14-8 0-10 8-4 12 8 4 18-2 34-2v24H2z" fill="url(#gAg)"/><path d="M8 36c6-10 16-14 22-10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M2 50c10-4 20 4 30 0s20-4 30 0" stroke="rgba(255,255,255,.6)" stroke-width="2" fill="none"/>`),
  camiseta: S64(`${SH}<path d="M22 8l-16 10 6 12 6-3v29h28V27l6 3 6-12-16-10c-2 5-6 7-10 7s-8-2-10-7z" fill="url(#gRo)"/>${GL(26, 20, 4, 8)}`),
  gamba: S64(`${SH}<path d="M48 18c-20-6-36 8-30 26 2 6 10 10 16 6-8-2-12-10-8-18 4-8 14-10 22-6z" fill="#ff7a4a"/>${[0, 1, 2, 3].map(i => `<path d="M${22 + i * 5} ${24 + i * 2}c3 4 3 8 0 12" stroke="#c94a20" stroke-width="1.5" fill="none"/>`).join('')}<path d="M48 18l10-8M48 18l12-2" stroke="#c94a20" stroke-width="1.5"/><circle cx="44" cy="20" r="1.6" fill="#111"/>`),
  red: S64(`${SH}<path d="M32 6L6 56M32 6l26 50M32 6v50M32 6L18 56M32 6l14 50" stroke="#e63946" stroke-width="2.2"/><path d="M26 18h12M20 30h24M14 42h36M8 54h48" stroke="#e63946" stroke-width="2.2"/><circle cx="32" cy="6" r="4" fill="url(#gRo)"/>`),
  telecabina: S64(`<path d="M2 12l60 8" stroke="#5d6b78" stroke-width="2"/><path d="M32 16v10" stroke="#5d6b78" stroke-width="2"/><rect x="22" y="12" width="20" height="6" rx="2" fill="#5d6b78"/><rect x="16" y="26" width="32" height="28" rx="6" fill="url(#gAm)"/><rect x="20" y="31" width="10" height="9" rx="2" fill="#8fdcff"/><rect x="34" y="31" width="10" height="9" rx="2" fill="#8fdcff"/><rect x="16" y="46" width="32" height="4" fill="#e63946"/>`),
  balanza: S64(`${SH}<path d="M32 10v44M20 56h24" stroke="url(#gMa)" stroke-width="4" stroke-linecap="round"/><path d="M8 18h48" stroke="#7a4b2a" stroke-width="3" stroke-linecap="round"/><path d="M12 18l-6 16h12zM52 18l-6 16h12z" fill="none" stroke="#9aa5ad" stroke-width="1.5"/><path d="M4 34c2 6 14 6 16 0zM44 34c2 6 14 6 16 0z" fill="url(#gOr)"/><circle cx="32" cy="10" r="4" fill="url(#gOr)"/>`),
  cubiertos: S64(`<circle cx="32" cy="34" r="20" fill="url(#gBla)"/><circle cx="32" cy="34" r="13" fill="none" stroke="#d5dbe1" stroke-width="2"/><path d="M6 14v14c0 3 3 4 3 4v24M10 14v12M14 14v14c0 3-3 4-3 4" stroke="#9aa5ad" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M56 12c-6 4-6 18 0 20v24" stroke="#9aa5ad" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),
  sol: S64(`${[...Array(12)].map((_, i) => `<path d="M32 2l3 9h-6z" fill="#f2b705" transform="rotate(${i * 30} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="16" fill="url(#gAm)"/><circle cx="26" cy="30" r="1.8" fill="#8a5a00"/><circle cx="38" cy="30" r="1.8" fill="#8a5a00"/><path d="M26 37c3 3 9 3 12 0" stroke="#8a5a00" stroke-width="2" fill="none" stroke-linecap="round"/>${GL(26, 24, 4, 2.5)}`),
  espejo: S64(`${SH}<ellipse cx="32" cy="28" rx="18" ry="24" fill="url(#gMa)"/><ellipse cx="32" cy="28" rx="14" ry="20" fill="url(#gAg)"/><path d="M24 16l10 26M30 12l8 20" stroke="rgba(255,255,255,.6)" stroke-width="3"/>`),
  fuegos: S64(`<rect width="64" height="64" rx="12" fill="#1d2b4a"/>${[[20, 22, '#ffd23f'], [44, 18, '#ff6b9a'], [34, 40, '#6fe3ff']].map(([x, y, col]) => [...Array(10)].map((_, i) => `<path d="M${x} ${y}l${(Math.cos(i * .63) * 11).toFixed(1)} ${(Math.sin(i * .63) * 11).toFixed(1)}" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`).join('')).join('')}`),
  cronometro: S64(`${SH}<rect x="28" y="4" width="8" height="6" rx="2" fill="#5d6b78"/><circle cx="32" cy="34" r="22" fill="url(#gBla)" stroke="#5d6b78" stroke-width="3"/><path d="M32 34V18M32 34l10 6" stroke="#e63946" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="34" r="2.5" fill="#333"/>`),
  puerta: S64(`${SH}<rect x="14" y="6" width="36" height="52" rx="3" fill="url(#gMa)"/><rect x="19" y="11" width="26" height="18" rx="2" fill="none" stroke="rgba(60,30,10,.35)" stroke-width="2"/><rect x="19" y="34" width="26" height="19" rx="2" fill="none" stroke="rgba(60,30,10,.35)" stroke-width="2"/><circle cx="42" cy="32" r="2.6" fill="#f2b705"/>`),
  campana: S64(`${SH}<rect x="8" y="48" width="48" height="6" rx="3" fill="url(#gMa)"/><path d="M12 48c0-14 9-22 20-22s20 8 20 22z" fill="url(#gAm)"/><circle cx="32" cy="22" r="3.5" fill="#c99700"/>${GL(22, 36, 4, 6)}`),
  ascensor: S64(`<rect x="10" y="4" width="44" height="56" rx="6" fill="url(#gGr)"/><path d="M32 4v56" stroke="#5d6b78" stroke-width="2"/><path d="M32 14l-8 10h16zM32 50l-8-10h16z" fill="#fff"/>`),
  coctel: S64(`${SH}<path d="M14 12h36L32 34z" fill="url(#gOr)"/><path d="M32 34v18M22 54h20" stroke="#bfe3fa" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="12" r="6" fill="#4caf50"/><path d="M20 8l14 20" stroke="#e63946" stroke-width="2"/>`),
  cerveza: S64(`${SH}<rect x="14" y="16" width="28" height="40" rx="4" fill="url(#gAm)"/><path d="M42 24h6c4 0 4 16 0 16h-6" stroke="#d5dbe1" stroke-width="4" fill="none"/><path d="M12 18c0-8 32-8 32 0-2 4-30 4-32 0z" fill="#fff"/>${GL(20, 34, 2, 12)}`),
  nadar: S64(`<path d="M2 42c8-4 16 4 24 0s16-4 24 0 10 2 12 0v22H2z" fill="url(#gAg)"/><circle cx="24" cy="30" r="7" fill="url(#gPiel)"/><path d="M18 26c0-6 12-6 12 0z" fill="#e63946"/><path d="M32 36c6-8 14-12 22-10" stroke="#e9b98f" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  grifo: S64(`${SH}<path d="M10 22h28c6 0 10 4 10 10v4h-8v-4c0-2-1-2-2-2H10z" fill="url(#gGr)"/><rect x="18" y="12" width="12" height="6" rx="2" fill="#5d6b78"/><path d="M44 42c-3 6-3 10 0 12 3-2 3-6 0-12z" fill="url(#gBl)"/>`),
  vater: S64(`${SH}<rect x="16" y="6" width="22" height="18" rx="3" fill="url(#gBla)"/><path d="M10 28h40c0 12-8 18-16 18v10H24V46c-8-2-14-8-14-18z" fill="url(#gBla)"/><ellipse cx="30" cy="28" rx="20" ry="5" fill="#eef1f4" stroke="#c9ced6" stroke-width="1.5"/>`),
  ducha: S64(`<path d="M14 58V14c0-6 4-8 10-8h10" stroke="#9aa5ad" stroke-width="4" fill="none"/><path d="M28 8h18l4 8H24z" fill="url(#gGr)"/>${[[28, 24], [34, 28], [40, 24], [46, 30], [30, 36], [38, 40], [44, 38], [34, 48]].map(([x, y]) => `<path d="M${x} ${y}l-1 4" stroke="#6fc3ff" stroke-width="2.4" stroke-linecap="round"/>`).join('')}`),
  sofa: S64(`${SH}<rect x="10" y="18" width="44" height="20" rx="6" fill="url(#gMo)"/><rect x="4" y="30" width="12" height="20" rx="5" fill="#6a2fc4"/><rect x="48" y="30" width="12" height="20" rx="5" fill="#6a2fc4"/><rect x="14" y="34" width="36" height="14" rx="4" fill="url(#gMo)"/>`),
  cama: S64(`${SH}<rect x="4" y="20" width="8" height="34" rx="2" fill="url(#gMa)"/><rect x="10" y="34" width="50" height="14" rx="3" fill="url(#gBla)"/><rect x="12" y="28" width="16" height="9" rx="4" fill="#fff"/><path d="M28 32h30v10H28z" fill="url(#gBl)"/><rect x="54" y="36" width="6" height="18" rx="2" fill="url(#gMa)"/>`),
  tele: S64(`${SH}<rect x="6" y="10" width="52" height="34" rx="4" fill="#2b2b2b"/><rect x="10" y="14" width="44" height="26" rx="2" fill="url(#gAg)"/><path d="M14 18l10 10M18 16l12 12" stroke="rgba(255,255,255,.4)" stroke-width="2"/><path d="M24 44l-4 10M40 44l4 10M18 54h28" stroke="#5d6b78" stroke-width="3" stroke-linecap="round"/>`),
  repetir: S64(`<path d="M14 30a18 18 0 0 1 32-10" stroke="url(#gBl)" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M48 10v14H34z" fill="#1f74c7"/><path d="M50 34a18 18 0 0 1-32 10" stroke="url(#gBl)" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M16 54V40h14z" fill="#1f74c7"/>`),
  vaso: S64(`${SH}<path d="M18 14h28l-4 42H22z" fill="url(#gRo)"/><path d="M16 10h32v6H16z" fill="#fff"/><path d="M34 2l-2 14" stroke="#fff" stroke-width="3"/>${GL(24, 32, 2.5, 12)}`),
  osito: S64(`${SH}<circle cx="18" cy="16" r="7" fill="url(#gMa)"/><circle cx="46" cy="16" r="7" fill="url(#gMa)"/><circle cx="32" cy="26" r="16" fill="url(#gMa)"/><ellipse cx="32" cy="48" rx="15" ry="11" fill="url(#gMa)"/><ellipse cx="32" cy="32" rx="7" ry="5" fill="#e2b98c"/><circle cx="32" cy="30" r="2.2" fill="#3b2416"/><circle cx="26" cy="22" r="2" fill="#111"/><circle cx="38" cy="22" r="2" fill="#111"/>`),
  banador: S64(`${SH}<path d="M12 12h40l-2 14 4 26H38l-6-18-6 18H10l4-26z" fill="url(#gBl)"/><path d="M12 18h40" stroke="#fff" stroke-width="3"/><path d="M30 18l-2 6M34 18l2 6" stroke="#fff" stroke-width="1.5"/>`),
  descansar: S64(`${SH}<rect x="4" y="36" width="56" height="12" rx="3" fill="url(#gBla)"/><circle cx="14" cy="32" r="6" fill="url(#gPiel)"/><path d="M20 32h30v6H20z" fill="url(#gBl)"/><path d="M40 14h8l-8 8h8M50 4h6l-6 6h6" stroke="#5d6b78" stroke-width="2" fill="none"/>`),
  // gente del hotel y del parque (caras)
  recep: faceB('<rect x="20" y="49" width="24" height="6" rx="3" fill="#1d3557"/><path d="M28 50l4 4 4-4" fill="#fff"/>', '<circle cx="32" cy="12" r="6" fill="#2b1d14"/>', '<path d="M15 30c1-14 33-14 34 0-6-6-28-6-34 0z" fill="#2b1d14"/>'),
  camarero: faceB('', '', '<path d="M14 22c-2-10 6-14 10-12 2-6 14-6 16 0 4-2 12 2 10 12z" fill="#fff" stroke="#d5dbe1" stroke-width="1.5"/><rect x="16" y="20" width="32" height="5" fill="#eef1f4"/>'),
  camareroP: faceB('<path d="M24 52l8 3 8-3-8-3z" fill="#1b1b1b"/>', '', '<path d="M15 28c1-12 33-12 34 0-6-5-28-5-34 0z" fill="#1b1b1b"/>'),
  socorrista: faceB('', '', '<path d="M14 26c0-14 36-14 36 0z" fill="#e63946"/><path d="M29 12h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="#fff" transform="translate(0 -1) scale(1)"/>'),
});
// emoji → dibujo (sin el selector de variante U+FE0F)
const EMO_ICO = { '🏔': 'montana', '🐉': 'dragon', '🛶': 'canoa', '🏮': 'farolillo', '🍇': 'uvas', '🌋': 'volcan', '⛵': 'velero', '🐠': 'pez', '🌺': 'flor', '🎢': 'montanarusa', '✈': 'avion', '🚗': 'coche', '🤠': 'sombrero', '🪓': 'hacha', '🪵': 'tronco', '🛟': 'flotador', '🦅': 'aguila', '⛏': 'pico', '🐍': 'serpiente', '🐴': 'caballo',
  '🥘': 'paella', '🍦': 'helado', '🌯': 'burrito', '🌮': 'taco', '🍍': 'pina', '🥡': 'cajachina', '🍿': 'palomitas', '🍔': 'hamburguesa', '🏨': 'hotel', '🚬': 'fumar', '🚻': 'wc',
  '🌊': 'ola', '👕': 'camiseta', '🍤': 'gamba', '🕸': 'red', '🚡': 'telecabina', '⚖': 'balanza', '🍽': 'cubiertos', '☀': 'sol', '🪞': 'espejo', '🎆': 'fuegos', '⏱': 'cronometro', '🚪': 'puerta', '🛎': 'campana', '↕': 'ascensor', '🍹': 'coctel', '🍺': 'cerveza', '🏊': 'nadar', '💧': 'pipi', '📺': 'tele', '🔁': 'repetir', '🚰': 'grifo', '🚽': 'vater', '🚿': 'ducha', '🛋': 'sofa', '🛌': 'descansar', '🛏': 'cama', '🥤': 'vaso', '🧸': 'osito', '🩳': 'banador', '🎒': 'mochila',
  '👩‍💼': 'recep', '🧑‍🍳': 'camarero', '🤵': 'camareroP', '⛑': 'socorrista', '👨': 'papa', '👩': 'mama', '🧒': 'adrian' };
const emoIco = e => ICONS[EMO_ICO[String(e || '').replace(/️/g, '').trim()]];
document.body.insertAdjacentHTML('afterbegin', BIG_DEFS);
ICONS.moneda = S64(`${SH}<circle cx="32" cy="32" r="22" fill="url(#gAm)"/><circle cx="32" cy="32" r="17" fill="none" stroke="#c99700" stroke-width="2"/><path d="M40 22c-8-4-16 0-16 10s8 14 16 10M20 29h14M20 35h14" stroke="#8a5a00" stroke-width="3.2" fill="none" stroke-linecap="round"/>${GL(24, 20, 5, 2.5)}`);
document.querySelectorAll('[data-ico]').forEach(e => { e.innerHTML = ICONS[e.dataset.ico] || ''; }); // otra vez, ya con los dibujos grandes (mapa, botones)
const IH = n => `<span class="ico-h">${ICONS[n] || ''}</span>`, II = n => `<span class="ico-i">${ICONS[n] || ''}</span>`; // en títulos y dentro del texto
/* dibujos en el canvas (mapa): el SVG como imagen, con sus degradados dentro */
const ICO_DEFS_IN = (ICO_DEFS + BIG_DEFS).replace(/<\/?svg[^>]*>/g, ''), icoImgs = {};
function icoImg(k) {
  let im = icoImgs[k];
  if (!im && ICONS[k]) { im = icoImgs[k] = new Image(); im.onload = () => { if (typeof S !== 'undefined' && S && S.mode === 'map') drawMap(); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICONS[k].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" ').replace(/(<svg[^>]*>)/, '$1' + ICO_DEFS_IN)); }
  return im && im.complete && im.naturalWidth ? im : null;
}
function drawIco(c, e, x, y, size) { const k = icoKey(e); const im = k && icoImg(k); if (im) c.drawImage(im, x - size / 2, y - size / 2, size, size); else if (!k) emoji(c, e, x, y, size * .7); }
/* ---------- A2 tanda 4a: más dibujos (hotel y mensajes) y emojis → dibujos en ventanas, mensajes y carteles ---------- */
Object.assign(ICONS, {
  arena: S64(`<path d="M16 6h32M16 58h32" stroke="url(#gMa)" stroke-width="6" stroke-linecap="round"/><path d="M20 9c0 14 10 17 10 23S20 41 20 55h24c0-14-10-17-10-23s10-9 10-23z" fill="rgba(200,235,255,.75)" stroke="#9aa5ad" stroke-width="2"/><path d="M24 18h16c-2 6-6 8-8 10-2-2-6-4-8-10zM22 53c2-8 8-10 10-12 2 2 8 4 10 12z" fill="url(#gAm)"/><path d="M32 30v12" stroke="#f2b705" stroke-width="1.6"/>`),
  dedo: S64(`<path d="M24 34V12c0-4 6-4 6 0v16l2-1c2-3 6-2 6 1 2-2 6-1 6 2 2-1 6 0 6 3v12c0 8-6 14-14 14h-2c-6 0-10-4-14-10l-6-10c-2-4 2-7 5-4z" fill="url(#gPiel)" stroke="#c98a5e" stroke-width="2" stroke-linejoin="round"/><path d="M26 6l-4-4M32 6l3-4M20 10l-5-1" stroke="#f2b705" stroke-width="2.5" stroke-linecap="round"/>`),
  gotas: S64(`${[[22, 18, 1], [42, 28, .8], [26, 42, .7]].map(([x, y, k]) => `<path d="M${x} ${y - 14 * k}c${-9 * k} ${12 * k} ${-11 * k} ${18 * k} ${-11 * k} ${22 * k}a${11 * k} ${11 * k} 0 0 0 ${22 * k} 0c0-${4 * k} ${-2 * k}-${10 * k} ${-11 * k}-${22 * k}z" fill="url(#gBl)"/><ellipse cx="${x - 4 * k}" cy="${y + 4 * k}" rx="${2.5 * k}" ry="${4 * k}" fill="rgba(255,255,255,.5)"/>`).join('')}`),
  luna: S64(`<path d="M40 6a26 26 0 1 0 18 40A22 22 0 0 1 40 6z" fill="url(#gAm)"/><circle cx="24" cy="30" r="3" fill="rgba(200,140,0,.35)"/><circle cx="32" cy="46" r="4" fill="rgba(200,140,0,.3)"/><path d="M50 14l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#ffe680"/>`),
  diente: S64(`${SH}<path d="M14 18c0-10 10-12 18-8 8-4 18-2 18 8 0 10-4 14-4 24 0 10-4 14-6 14-4 0-4-14-8-14s-4 14-8 14c-2 0-6-4-6-14 0-10-4-14-4-24z" fill="url(#gBla)" stroke="#c9ced6" stroke-width="2"/>${GL(24, 18, 4, 6)}`),
  peine: S64(`<rect x="8" y="20" width="48" height="12" rx="4" fill="url(#gRo)"/>${[...Array(10)].map((_, i) => `<rect x="${11 + i * 4.4}" y="31" width="2.4" height="16" rx="1.2" fill="#d23a4a"/>`).join('')}${GL(22, 24, 10, 1.6)}`),
  crema: S64(`${SH}<rect x="20" y="16" width="24" height="40" rx="7" fill="url(#gOr)"/><rect x="26" y="6" width="12" height="11" rx="2" fill="#f8f9fa"/><circle cx="32" cy="36" r="7" fill="#fff6d0"/>${[0, 60, 120, 180, 240, 300].map(a => `<path d="M32 26v-3" stroke="#fff6d0" stroke-width="2" transform="rotate(${a} 32 36)"/>`).join('')}${GL(25, 30, 2, 9)}`),
  jabon: S64(`${SH}<rect x="10" y="28" width="44" height="24" rx="10" fill="url(#gRo)"/>${GL(24, 34, 9, 2.5)}<circle cx="22" cy="18" r="7" fill="rgba(180,225,255,.6)" stroke="#8fdcff" stroke-width="1.5"/><circle cx="38" cy="12" r="5" fill="rgba(180,225,255,.6)" stroke="#8fdcff" stroke-width="1.5"/><circle cx="46" cy="22" r="3.5" fill="rgba(180,225,255,.6)" stroke="#8fdcff" stroke-width="1.5"/>`),
  burbujas: S64(`${[[22, 36, 14], [44, 22, 10], [46, 46, 7], [18, 12, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(180,225,255,.55)" stroke="#5fb8ec" stroke-width="2"/><ellipse cx="${x - r * .35}" cy="${y - r * .4}" rx="${r * .3}" ry="${r * .18}" fill="#fff"/>`).join('')}`),
  nino: S64(`<rect x="8" y="4" width="48" height="56" rx="10" fill="url(#gBl)"/><circle cx="32" cy="16" r="6" fill="#fff"/><path d="M23 25h18v17h-4v14h-4V42h-2v14h-4V42h-4z" fill="#fff"/>${GL(24, 9, 10, 2)}`),
  nina: S64(`<rect x="8" y="4" width="48" height="56" rx="10" fill="url(#gRo)"/><circle cx="32" cy="16" r="6" fill="#fff"/><path d="M27 24h10l7 22h-6v10h-4V46h-4v10h-4V46h-6z" fill="#fff"/>${GL(24, 9, 10, 2)}`),
  palmera: S64(`${SH}<path d="M30 58c2-14 2-28 6-38" stroke="url(#gMa)" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M36 18c-8-8-20-8-28 0 10-2 18 0 22 4M36 18c2-10 10-14 20-12-8 2-14 6-16 12M36 18c8-4 18-2 22 6-8-2-14-2-20 0M36 18c-4 6-4 14-10 20 2-8 4-14 6-18" fill="url(#gVe)" stroke="#2f8f3b" stroke-width="2.5" stroke-linejoin="round"/><circle cx="34" cy="21" r="3" fill="#7a4b2a"/><circle cx="39" cy="22" r="3" fill="#7a4b2a"/>`),
  playa: S64(`<rect width="64" height="64" rx="12" fill="#8fdcff"/><path d="M0 40c10-4 20 4 32 0s22-4 32 0v12H0z" fill="#1c8fd0"/><path d="M0 50c16-6 40-6 64 0v14H0z" fill="#f4d7a1"/><circle cx="50" cy="14" r="7" fill="#ffd23f"/><path d="M18 56L28 22" stroke="#7a4b2a" stroke-width="2.5"/><path d="M8 28c6-12 30-10 34 0z" fill="url(#gRo)"/><path d="M18 26c3-6 10-8 10-8s4 4 4 9" stroke="#fff" stroke-width="2.5" fill="none"/>`),
  tiovivo: S64(`${SH}<path d="M6 22L32 6l26 16z" fill="url(#gRo)"/><path d="M6 22h52v4H6z" fill="#f2b705"/><path d="M14 26v26M32 26v26M50 26v26" stroke="#f2b705" stroke-width="2.4"/><path d="M8 52h48v5H8z" fill="url(#gMa)"/><path d="M24 40c0-6 4-8 8-8h6l2-4 2 6-4 2v6h-4l-2 4h-8z" fill="#fff" stroke="#c9ced6" stroke-width="1.5"/><circle cx="32" cy="5" r="3" fill="#f2b705"/>`),
  estrella: S64(`<path d="M32 4l8 18 20 2-15 13 5 20-18-11-18 11 5-20L4 24l20-2z" fill="url(#gAm)" stroke="#e0a000" stroke-width="2" stroke-linejoin="round"/>${GL(26, 22, 4, 3)}`),
  fiesta: S64(`<path d="M8 58l12-36 22 22z" fill="url(#gOr)"/><path d="M14 40l10 10M17 31l14 14" stroke="#e63946" stroke-width="3"/>${[[34, 12, '#e63946'], [48, 20, '#1f74c7'], [44, 8, '#4caf50'], [54, 32, '#f2b705'], [28, 22, '#9d4edd']].map(([x, y, col]) => `<rect x="${x}" y="${y}" width="5" height="3" rx="1" fill="${col}" transform="rotate(${x * 7} ${x} ${y})"/>`).join('')}<path d="M30 30c4-8 10-10 16-8M36 36c6-4 12-4 18 0" stroke="#e63946" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  candado: S64(`${SH}<path d="M20 28v-8a12 12 0 0 1 24 0v8" stroke="#9aa5ad" stroke-width="6" fill="none"/><rect x="12" y="28" width="40" height="28" rx="6" fill="url(#gAm)"/><circle cx="32" cy="40" r="4" fill="#8a5a00"/><path d="M32 42v7" stroke="#8a5a00" stroke-width="3" stroke-linecap="round"/>${GL(20, 33, 4, 2)}`),
  wifi: S64(`<path d="M8 26a34 34 0 0 1 48 0M16 34a22 22 0 0 1 32 0M24 42a10 10 0 0 1 16 0" stroke="url(#gBl)" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="32" cy="51" r="5" fill="#1f74c7"/>`),
  lupa: S64(`<path d="M40 40l16 16" stroke="url(#gMa)" stroke-width="9" stroke-linecap="round"/><circle cx="26" cy="26" r="18" fill="rgba(180,225,255,.6)" stroke="url(#gGr)" stroke-width="6"/><path d="M16 20a12 12 0 0 1 8-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  cafe: S64(`${SH}<path d="M12 26h34v14c0 9-7 14-17 14S12 49 12 40z" fill="url(#gBla)"/><path d="M46 30h4c6 0 6 12 0 12h-5" stroke="#d5dbe1" stroke-width="4" fill="none"/><ellipse cx="29" cy="27" rx="16" ry="4" fill="#6b3d1e"/><path d="M22 18c-3-4 3-6 0-10M30 18c-3-4 3-6 0-10M38 18c-3-4 3-6 0-10" stroke="#c9ced6" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  leche: S64(`${SH}<path d="M18 10h28l-3 46H21z" fill="rgba(220,240,255,.7)" stroke="#bcd6ea" stroke-width="2"/><path d="M19 22h26l-2 34H21z" fill="#fff"/>${GL(25, 34, 2, 10)}`),
  abajo: S64(`<path d="M24 6h16v28h12L32 58 12 34h12z" fill="url(#gBl)" stroke="#1f74c7" stroke-width="2" stroke-linejoin="round"/>`),
  planta: S64(`${SH}<path d="M20 40h24l-4 18H24z" fill="url(#gOr)"/><path d="M32 40c0-10 0-18-2-26M32 38c-6-6-14-6-18-4 6 0 12 2 16 6M32 36c4-8 12-12 20-10-6 2-12 6-16 12" stroke="#2f8f3b" stroke-width="2.5" fill="none"/><path d="M30 14c-6-2-10 2-10 6 6 0 10-2 10-6zM14 34c0-6 6-6 8-4-2 4-6 4-8 4zM52 26c-2 6-8 6-10 4 2-4 6-5 10-4z" fill="url(#gVe)"/>`),
  camara: S64(`${SH}<rect x="6" y="18" width="52" height="34" rx="6" fill="url(#gGr)"/><path d="M20 18l4-8h16l4 8z" fill="#5d6b78"/><circle cx="32" cy="35" r="12" fill="#2b2b2b"/><circle cx="32" cy="35" r="7" fill="url(#gBl)"/><circle cx="29" cy="32" r="2" fill="#fff"/><rect x="46" y="22" width="7" height="4" rx="1" fill="#ffd23f"/>`),
});
Object.assign(EMO_ICO, { '⏳': 'arena', '⌛': 'arena', '👆': 'dedo', '💦': 'gotas', '🌙': 'luna', '🦷': 'diente', '💇': 'peine', '🧴': 'crema', '🧼': 'jabon', '🫧': 'burbujas', '🚹': 'nino', '🚺': 'nina', '🌴': 'palmera', '🏖': 'playa', '🎠': 'tiovivo', '⭐': 'estrella', '🎉': 'fiesta', '🔒': 'candado', '📶': 'wifi', '🔎': 'lupa', '☕': 'cafe', '🥛': 'leche', '⬇': 'abajo', '🪴': 'planta', '📸': 'camara',
  '✅': 'si', '✓': 'si', '❌': 'no', '✖': 'cerrar', '🔊': 'altavoz', '⚙': 'engranaje', '🍴': 'cubiertos', '💶': 'moneda', '🏅': 'medalla', '🏆': 'medalla', '🗺': 'mapa', '🕒': 'reloj', '🕙': 'reloj', '🔔': 'campana', '😊': 'alegria', '😋': 'alegria', '😉': 'alegria', '🥰': 'alegria', '😌': 'alegria', '😎': 'alegria' });
const icoKey = e => ICONS[e] ? e : EMO_ICO[String(e || '').replace(/️/g, '').trim()];
// en un trozo de página (ventana, mensaje, aviso): cada emoji que ya tiene dibujo se cambia por el dibujo
const EMO_RX = /\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*/gu, EMO_T = /\p{Extended_Pictographic}/u;
function icoize(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) ns.push(w.currentNode);
  ns.forEach(n => {
    const t = n.nodeValue, p = n.parentNode; if (!p || !EMO_T.test(t) || p.closest('svg, .big-emoji, .stamp .e')) return;
    const fr = document.createDocumentFragment(); let last = 0, any = false;
    t.replace(EMO_RX, (m, off) => {
      const k = icoKey(m); if (!k) return m; any = true;
      const lead = !t.slice(0, off).trim() && !n.previousSibling, sp = document.createElement('span');
      sp.className = lead && p.closest('h2, h3') ? 'ico-h' : lead && p.closest('.btn') ? 'ico-b' : 'ico-i'; sp.innerHTML = ICONS[k];
      fr.append(t.slice(last, off), sp); last = off + m.length; if (lead && sp.className !== 'ico-i' && t[last] === ' ') last++;
      return m;
    });
    if (any) { fr.append(t.slice(last)); p.replaceChild(fr, n); }
  });
}
// en el canvas: si el texto empieza por un emoji con dibujo, se dibuja el icono delante del texto
const LEAD_RX = /^(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u;
function leadIco(s) { const m = LEAD_RX.exec(s || ''), k = m && icoKey(m[1]); return k ? { k, rest: s.slice(m[0].length) } : null; }
function icoLine(c, s, x, y, size, weight, draw) {
  const L = leadIco(s); if (!L) return draw(s, x);
  c.font = `${weight} ${size}px ui-rounded, "Segoe UI", system-ui, sans-serif`;
  const tw = c.measureText(L.rest).width, is = size * 1.3, g = size * .3, x0 = x - (is + g + tw) / 2;
  drawIco(c, L.k, x0 + is / 2, y, is); draw(L.rest, x0 + is + g + tw / 2);
}
/* ---------- A2 tanda 4b + parte B: comida, bebida y lo que quedaba (dibujos en lugar de emojis, también en el canvas) ---------- */
const PLT = `<ellipse cx="32" cy="46" rx="28" ry="11" fill="rgba(0,0,0,.12)"/><ellipse cx="32" cy="43" rx="28" ry="11" fill="url(#gBla)"/><ellipse cx="32" cy="43" rx="19" ry="7" fill="#eef1f4" stroke="#d5dbe1" stroke-width="1.2"/><path d="M8 40c4-5 12-7 18-7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`;
const BOWL = (top, col) => S64(`${SH}${top}<path d="M6 30h52c0 14-12 24-26 24S6 44 6 30z" fill="${col || 'url(#gBla)'}"/><ellipse cx="32" cy="30" rx="26" ry="5" fill="none" stroke="#fff" stroke-width="2"/>${GL(16, 38, 3, 6)}`);
const BLOB = (x, y, r, f, g = .5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/><circle cx="${x - r * .35}" cy="${y - r * .4}" r="${r * .3}" fill="rgba(255,255,255,${g})"/>`;
const strip = n => (ICONS[n] || '').replace(/<\/?svg[^>]*>/g, '');
Object.assign(ICONS, {
  pollo: S64(`${PLT}<path d="M14 40c-4-10 4-20 16-20s16 10 12 16c-4 8-22 10-28 4z" fill="url(#gOr)"/><path d="M38 38l10 6" stroke="#f3e6d0" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="44" r="3.4" fill="#f3e6d0"/><circle cx="48" cy="48" r="3" fill="#f3e6d0"/><path d="M20 28c3-3 9-4 13-1" stroke="#ffd79a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M18 36c4 2 10 2 14 0" stroke="rgba(150,70,0,.35)" stroke-width="1.5" fill="none"/>`),
  pasta: S64(`${PLT}${[[20, 38], [26, 34], [32, 38], [38, 34], [44, 38], [24, 42], [30, 43], [38, 42], [32, 31], [42, 44]].map(([x, y], i) => `<path d="M${x - 4} ${y}q4 -${4 + i % 2} 8 0" stroke="#e8a83a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${x - 3} ${y - 1}q3 -3 6 0" stroke="#ffe08a" stroke-width="1.4" fill="none"/>`).join('')}<path d="M24 36c4-3 10-2 14 1M28 41c3-2 8-2 10 0" stroke="#d6362f" stroke-width="2.4" fill="none" stroke-linecap="round"/>${[[30, 30], [36, 36], [24, 40]].map(([x, y]) => `<rect x="${x}" y="${y}" width="2" height="2" fill="#fff6d0"/>`).join('')}`),
  ensalada: BOWL(`${[[18, 26, '#7ccf5a'], [28, 22, '#4caf50'], [40, 24, '#8fdc6a'], [48, 28, '#4caf50'], [24, 28, '#a6e38a']].map(([x, y, col]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="6" fill="${col}"/>`).join('')}${BLOB(32, 26, 4.5, '#e63946')}${BLOB(44, 22, 3.5, '#e63946')}<ellipse cx="22" cy="22" rx="4" ry="2" fill="#ff9f1c"/>`),
  pescado: S64(`${PLT}<path d="M14 38c6-10 24-12 34-2-10 10-28 10-34 2z" fill="url(#gGr)"/><path d="M48 36l10-7v14z" fill="#8a96a3"/><path d="M24 31l2 12M30 30l2 13M36 31l2 11" stroke="#d6362f" stroke-width="1.6" opacity=".7"/><circle cx="20" cy="36" r="1.8" fill="#222"/><path d="M40 40c4 0 6-2 8-4" stroke="#fff" stroke-width="1.2" fill="none"/><ellipse cx="50" cy="44" rx="4" ry="2.4" fill="#ffe14a"/>`),
  flan: S64(`${PLT}<path d="M18 40l4-18h20l4 18c-4 3-24 3-28 0z" fill="url(#gAm)"/><ellipse cx="32" cy="22" rx="10" ry="3.5" fill="#8a4a12"/><path d="M22 22c0 4 2 8 2 12M42 22c0 4-2 6-2 10M32 25v6" stroke="#8a4a12" stroke-width="3" fill="none" stroke-linecap="round"/>${GL(25, 32, 2, 5)}`),
  copahelado: S64(`${SH}<path d="M14 30h36c0 10-8 16-18 16S14 40 14 30z" fill="rgba(210,235,250,.8)" stroke="#bcd6ea" stroke-width="1.5"/><path d="M32 46v8M22 56h20" stroke="#bcd6ea" stroke-width="3" stroke-linecap="round"/>${BLOB(24, 24, 8, '#f5d6e0', .6)}${BLOB(40, 24, 8, '#7b4a2a', .35)}${BLOB(32, 16, 8, '#fff6e0', .7)}<circle cx="34" cy="7" r="3.5" fill="#e63946"/>`),
  aceitunas: S64(`${PLT}${[[20, 38], [30, 34], [40, 38], [26, 44], [36, 44], [46, 43]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.2" fill="url(#gVe)"/><ellipse cx="${x - 2}" cy="${y - 1.6}" rx="1.6" ry="1" fill="rgba(255,255,255,.6)"/><circle cx="${x + 2.5}" cy="${y}" r="1" fill="#e63946"/>`).join('')}`),
  manzana: S64(`${SH}<path d="M32 18c-10-6-24 0-22 16s12 24 22 20c10 4 20-6 22-20S42 12 32 18z" fill="url(#gRo)"/><path d="M32 18c0-6 2-10 4-12" stroke="#6b4423" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M36 12c6-4 12-2 14 2-6 2-10 2-14-2z" fill="url(#gVe)"/>${GL(21, 28, 4, 6)}`),
  cereales: BOWL(`<ellipse cx="32" cy="30" rx="25" ry="5" fill="#fff"/>${[[16, 28], [24, 26], [32, 27], [40, 25], [48, 28], [28, 30], [38, 30], [20, 31]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#e8a83a" stroke="#b8742a" stroke-width="1"/>`).join('')}<path d="M44 20l12-12" stroke="#c9ced6" stroke-width="3" stroke-linecap="round"/>`, 'url(#gBl)'),
  bacon: S64(`${PLT}${[0, 1].map(i => `<path d="M12 ${34 + i * 8}c6-5 10 3 16-1s10-4 16 0 8 2 10 0" stroke="#b5452e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M12 ${34 + i * 8}c6-5 10 3 16-1s10-4 16 0 8 2 10 0" stroke="#f3c2a4" stroke-width="1.6" fill="none"/>`).join('')}`),
  cruasan: S64(`${SH}<path d="M8 42c2-14 14-24 24-24s22 10 24 24c-6-2-8-6-12-6-4 6-8 8-12 8s-8-2-12-8c-4 0-6 4-12 6z" fill="url(#gOr)"/><path d="M22 24c2 6 4 12 4 18M32 20v22M42 24c-2 6-4 12-4 18" stroke="#b8642a" stroke-width="2" fill="none"/>${GL(26, 26, 4, 2)}`),
  huevofrito: S64(`${PLT}<path d="M12 40c0-8 8-10 14-12 6-4 16-2 20 2 6 2 8 8 4 12-4 6-14 6-20 6s-18 0-18-8z" fill="#fff"/>${BLOB(32, 36, 7, 'url(#gAm)', .7)}`),
  calamar: S64(`${PLT}${[[20, 38], [32, 34], [44, 38], [26, 44], [40, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="5" fill="none" stroke="url(#gOr)" stroke-width="4.5"/><path d="M${x - 5} ${y - 3}a7 5 0 0 1 6-2" stroke="#ffe8b0" stroke-width="1.4" fill="none"/>`).join('')}<path d="M48 30l6-4 2 6z" fill="#ffe14a"/>`),
  baguette: S64(`${SH}<rect x="4" y="26" width="56" height="16" rx="8" fill="url(#gOr)" transform="rotate(-18 32 34)"/>${[16, 28, 40].map(x => `<path d="M${x} ${42 - (x - 16) * .33}l6 -9" stroke="#fff0c8" stroke-width="2.4" stroke-linecap="round"/>`).join('')}`),
  queso: S64(`${SH}<path d="M6 42l30-24 22 12v18H6z" fill="url(#gAm)"/><path d="M6 42h52v12H6z" fill="#f2b705"/><path d="M6 42l30-24 22 12" fill="none" stroke="#fff3a0" stroke-width="2"/>${[[20, 48, 3], [36, 46, 2.4], [48, 50, 2], [38, 32, 2.6], [28, 38, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d29a00"/>`).join('')}`),
  chocolate: S64(`${SH}<rect x="12" y="8" width="40" height="48" rx="3" fill="#6b3a1e"/>${[0, 1, 2].map(r => [0, 1].map(k => `<rect x="${15 + k * 18}" y="${11 + r * 15}" width="16" height="13" rx="2" fill="#7f4a28"/><path d="M${16 + k * 18} ${12 + r * 15}h14" stroke="#9a6440" stroke-width="1.5"/>`).join('')).join('')}<path d="M12 40l40-10v26H12z" fill="#e63946"/><path d="M12 44l40-10" stroke="#fff" stroke-width="1.5" opacity=".5"/>`),
  carne: S64(`${SH}<path d="M14 40c-6-12 4-26 18-24s16 14 12 22c-4 10-24 12-30 2z" fill="url(#gMa)"/><path d="M40 40l12 10" stroke="#f3e6d0" stroke-width="5" stroke-linecap="round"/><circle cx="54" cy="50" r="3.4" fill="#f3e6d0"/><circle cx="51" cy="54" r="3" fill="#f3e6d0"/><path d="M20 26c4-4 12-4 16 0" stroke="#e8b48a" stroke-width="2" fill="none"/>`),
  sopa: BOWL(`<ellipse cx="32" cy="30" rx="25" ry="5" fill="#f0b45a"/><path d="M18 30c4-2 6 2 10 0s6-2 10 0 6 2 8 0" stroke="#ffe08a" stroke-width="2" fill="none"/><path d="M24 22c-3-4 3-6 0-10M34 22c-3-4 3-6 0-10" stroke="#c9ced6" stroke-width="2" fill="none" stroke-linecap="round"/>`, 'url(#gRo)'),
  naranja: S64(`${SH}${BLOB(32, 34, 20, 'url(#gOr)', .35)}<path d="M32 14c2-4 6-6 10-6-2 4-6 6-10 6z" fill="url(#gVe)"/>${[[24, 30], [38, 28], [30, 42], [42, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#d97a00"/>`).join('')}`),
  pan: S64(`${SH}<path d="M10 30c0-10 8-16 22-16s22 6 22 16v24H10z" fill="url(#gOr)"/><path d="M14 30c0-8 6-12 18-12s18 4 18 12v22H14z" fill="#fff3d6"/>${GL(22, 26, 4, 2)}`),
  tomate: S64(`${SH}${BLOB(32, 36, 19, 'url(#gRo)', .45)}<path d="M32 18l-8-4 6 6-8 2 10 1-2 6 4-6 4 6-2-6 10-1-8-2 6-6z" fill="#2f8f3b"/>`),
  arroz: S64(`${PLT}<path d="M14 40c0-10 8-16 18-16s18 6 18 16c-6 4-30 4-36 0z" fill="#fffaf0"/>${[...Array(18)].map((_, i) => `<ellipse cx="${18 + (i * 7) % 28}" cy="${28 + Math.floor(i / 4) * 3}" rx="1.8" ry="1" fill="#e9e2d0" transform="rotate(${i * 40} ${18 + (i * 7) % 28} ${28 + Math.floor(i / 4) * 3})"/>`).join('')}<circle cx="40" cy="30" r="2" fill="#4caf50"/>`),
  empanadilla: S64(`${PLT}<path d="M12 40a20 16 0 0 1 40 0z" fill="url(#gOr)"/>${[16, 22, 28, 34, 40, 46].map(x => `<path d="M${x} 40l2 -4" stroke="#b8642a" stroke-width="2" stroke-linecap="round"/>`).join('')}${GL(26, 30, 5, 2)}`),
  filete: S64(`${PLT}<path d="M14 40c0-8 10-12 18-12 10 0 18 4 18 10s-10 10-20 10-16-2-16-8z" fill="url(#gMa)"/><path d="M20 36l20 0M22 42l20-2M26 32l14 4" stroke="#4a2c17" stroke-width="2" opacity=".6"/>`),
  piruleta: S64(`<path d="M32 36v26" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M32 36v26" stroke="#d5dbe1" stroke-width="1"/><circle cx="32" cy="22" r="18" fill="url(#gRo)"/><path d="M32 22m-12 0a12 12 0 1 1 24 0a8 8 0 1 1-16 0a4 4 0 1 1 8 0" stroke="#fff" stroke-width="3" fill="none"/>`),
  tarta: S64(`${PLT}<path d="M16 40V24l30-8v24z" fill="#fff6e0"/><path d="M16 30l30-8M16 35l30-8" stroke="#f5a0b8" stroke-width="3"/><path d="M16 24l30-8 4 4-30 8z" fill="#ffd6e0"/><circle cx="36" cy="16" r="3.5" fill="#e63946"/>`),
  pulpo: S64(`${SH}<path d="M12 30c0-14 9-22 20-22s20 8 20 22c0 8-40 8-40 0z" fill="url(#gMo)"/>${[14, 22, 30, 38, 46].map((x, i) => `<path d="M${x + 2} 34c-2 8 ${i % 2 ? 6 : -6} 12 ${i % 2 ? 2 : -2} 20" stroke="#8f4fe0" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}<circle cx="26" cy="24" r="3" fill="#fff"/><circle cx="38" cy="24" r="3" fill="#fff"/><circle cx="26" cy="24" r="1.5" fill="#111"/><circle cx="38" cy="24" r="1.5" fill="#111"/>${GL(24, 14, 5, 3)}`),
  cazuela: S64(`${SH}<path d="M8 28h48v12c0 8-10 14-24 14S8 48 8 40z" fill="url(#gOr)"/><ellipse cx="32" cy="28" rx="24" ry="6" fill="#c0501e"/><ellipse cx="32" cy="28" rx="20" ry="4.5" fill="#e07a3a"/>${BLOB(26, 27, 3, '#f2c65a')}${BLOB(38, 28, 3, '#f2c65a')}<path d="M4 32h4M56 32h4" stroke="#b8642a" stroke-width="4" stroke-linecap="round"/><path d="M26 18c-3-4 3-6 0-10M38 18c-3-4 3-6 0-10" stroke="#c9ced6" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  pizza: S64(`${SH}<path d="M32 58L6 14c16-8 36-8 52 0z" fill="url(#gAm)"/><path d="M6 14c16-8 36-8 52 0l-3 5c-14-7-32-7-46 0z" fill="#d68a3a"/>${[[28, 26], [40, 28], [32, 40], [22, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#d6362f"/><circle cx="${x - 1.2}" cy="${y - 1.3}" r="1.2" fill="rgba(255,255,255,.4)"/>`).join('')}<circle cx="36" cy="20" r="1.6" fill="#2f8f3b"/><circle cx="26" cy="34" r="1.6" fill="#2f8f3b"/>`),
  patatas: S64(`${SH}${[18, 24, 30, 36, 42, 27, 39].map((x, i) => `<rect x="${x}" y="${8 + (i % 3) * 3}" width="5" height="26" rx="2" fill="url(#gAm)" transform="rotate(${(i - 3) * 4} ${x} 34)"/>`).join('')}<path d="M14 26h36l-4 30H18z" fill="url(#gRo)"/><path d="M14 26c6 6 30 6 36 0" stroke="#fff" stroke-width="2" fill="none"/>${GL(22, 40, 2, 8)}`),
  hielo: S64(`<rect x="12" y="12" width="40" height="40" rx="8" fill="rgba(200,235,255,.8)" stroke="#8fdcff" stroke-width="2"/><path d="M18 20l8-6M18 28l14-12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  aguacate: S64(`${SH}<path d="M32 6c-8 0-10 12-14 20s-6 28 14 28 18-20 14-28S40 6 32 6z" fill="#3d6b2a"/><path d="M32 10c-6 0-8 10-11 17s-4 23 11 23 14-16 11-23S38 10 32 10z" fill="#cde68a"/><circle cx="32" cy="38" r="8" fill="url(#gMa)"/><circle cx="29" cy="35" r="2" fill="rgba(255,255,255,.4)"/>`),
  guindilla: S64(`<path d="M14 18c4 18 18 32 40 38-22 4-38-10-44-34z" fill="url(#gRo)"/><path d="M12 20c-2-6 2-12 8-12 0 4-2 8-8 12z" fill="url(#gVe)"/><path d="M18 24c4 10 12 20 26 26" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/>`),
  fresa: S64(`${SH}<path d="M32 58c-12-6-20-18-20-30 0-6 6-10 20-10s20 4 20 10c0 12-8 24-20 30z" fill="url(#gRo)"/><path d="M18 18l14 4 14-4-6 6 6 4-14-2-14 2 6-4z" fill="#2f8f3b"/>${[[22, 30], [32, 32], [42, 30], [26, 40], [38, 40], [32, 48]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1" ry="1.6" fill="#ffe14a"/>`).join('')}`),
  brocheta: S64(`<path d="M8 56L56 8" stroke="#c89062" stroke-width="2.4" stroke-linecap="round"/>${[[18, 46, '#8a4a1a'], [28, 36, '#4caf50'], [38, 26, '#8a4a1a'], [48, 16, '#e63946']].map(([x, y, col]) => `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${col}"/><rect x="${x - 4}" y="${y - 4}" width="4" height="3" rx="1" fill="rgba(255,255,255,.35)"/>`).join('')}`),
  coco: S64(`${SH}<circle cx="32" cy="34" r="20" fill="url(#gMa)"/><path d="M14 30a20 20 0 0 1 36 0 20 8 0 0 1-36 0z" fill="#fff8ec"/><circle cx="26" cy="22" r="2" fill="#4a2c17"/><circle cx="34" cy="20" r="2" fill="#4a2c17"/>`),
  cerezas: S64(`${SH}<path d="M22 38c4-16 10-26 18-30M42 40c-2-14-2-24-2-32" stroke="#4a7a2a" stroke-width="2.4" fill="none"/><path d="M40 8c6-4 14-2 16 4-6 2-12 0-16-4z" fill="url(#gVe)"/>${BLOB(22, 44, 10, 'url(#gRo)')}${BLOB(42, 46, 10, 'url(#gRo)')}`),
  tartaleta: S64(`${PLT}<path d="M12 36h40l-4 8H16z" fill="url(#gOr)"/><ellipse cx="32" cy="36" rx="20" ry="6" fill="#d68a3a"/><ellipse cx="32" cy="35" rx="16" ry="4.5" fill="#b0306a"/>${[[26, 34], [34, 35], [40, 33]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff" opacity=".5"/>`).join('')}`),
  platano: S64(`${SH}<path d="M10 20c4 24 22 36 46 30-2-4-6-4-10-4-18 2-28-10-30-26z" fill="url(#gAm)"/><path d="M14 22c4 18 16 26 32 26" stroke="#d9a800" stroke-width="2" fill="none"/><path d="M8 16l6 4" stroke="#6b4423" stroke-width="4" stroke-linecap="round"/>`),
  pretzel: S64(`${SH}<path d="M32 50c-14-10-24-18-20-28 4-8 14-6 20 4 6-10 16-12 20-4 4 10-6 18-20 28M18 46l14-20 14 20" stroke="url(#gMa)" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${[[18, 24], [44, 22], [32, 44]].map(([x, y]) => `<rect x="${x}" y="${y}" width="2" height="2" fill="#fff"/>`).join('')}`),
  perrito: S64(`${SH}<rect x="6" y="28" width="52" height="18" rx="9" fill="url(#gOr)"/><rect x="4" y="25" width="56" height="10" rx="5" fill="#c0501e"/><path d="M10 28c6-4 8 4 14 0s8-4 14 0 8 4 14 0" stroke="#ffd23f" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),
  magdalena: S64(`${SH}<path d="M14 32h36l-5 24H19z" fill="url(#gRo)"/><path d="M20 32l2 24M28 32l1 24M36 32l-1 24M44 32l-2 24" stroke="#c0304a" stroke-width="1.4"/><path d="M12 32c-2-10 8-14 12-12 2-8 14-8 16 0 6-2 14 2 12 12z" fill="#fff0f4"/><circle cx="32" cy="12" r="3.5" fill="#e63946"/>${[[22, 26, '#4caf50'], [34, 22, '#1f74c7'], [42, 28, '#f2b705']].map(([x, y, col]) => `<rect x="${x}" y="${y}" width="4" height="1.6" rx=".8" fill="${col}"/>`).join('')}`),
  galleta: S64(`${SH}<circle cx="32" cy="32" r="22" fill="url(#gOr)"/>${[[24, 24], [38, 22], [42, 36], [28, 40], [32, 30], [20, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#5a3218"/>`).join('')}${GL(24, 18, 6, 2.5)}`),
  huevo: S64(`${SH}<path d="M32 6c-12 0-20 20-20 32 0 10 8 18 20 18s20-8 20-18C52 26 44 6 32 6z" fill="url(#gBla)"/>${GL(24, 22, 4, 7)}`),
  patata: S64(`${SH}<path d="M12 34c-2-10 8-18 20-18s22 4 22 14-8 20-22 20S14 44 12 34z" fill="url(#gMa)"/>${[[24, 28], [40, 26], [34, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#5a3218"/>`).join('')}`),
  zumo: S64(`${SH}<rect x="16" y="14" width="30" height="42" rx="3" fill="url(#gOr)"/><path d="M16 14l4-6h22l4 6z" fill="#f8f9fa"/><circle cx="31" cy="36" r="8" fill="#ffd23f"/><path d="M38 8V2h6" stroke="#fff" stroke-width="2.4" fill="none"/>`),
  tortita: S64(`${PLT}<ellipse cx="32" cy="36" rx="20" ry="7" fill="url(#gOr)"/><ellipse cx="32" cy="32" rx="20" ry="7" fill="#e8b46a"/><ellipse cx="32" cy="28" rx="20" ry="7" fill="#f0c47a"/><path d="M26 26c4 0 8 2 8 6" stroke="#8a4a12" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  // atracciones por dentro y decoración
  ciudad: S64(`<rect x="6" y="24" width="14" height="34" fill="url(#gGr)"/><rect x="22" y="10" width="16" height="48" fill="url(#gBl)"/><rect x="40" y="20" width="18" height="38" fill="url(#gGr)"/>${[14, 22, 30, 38, 46].map(y => `<rect x="26" y="${y}" width="3" height="3" fill="#ffe680"/><rect x="31" y="${y}" width="3" height="3" fill="#ffe680"/>`).join('')}`),
  taxi: S64(`${SH}<path d="M6 46v-8c0-3 2-5 5-5h6l6-10h18l8 10h6c3 0 4 2 4 5v8z" fill="url(#gAm)"/><rect x="26" y="16" width="12" height="6" rx="2" fill="#2b2b2b"/><path d="M25 26h7v8H20zM35 26h5l6 8H35z" fill="#bfe3fa"/><circle cx="18" cy="47" r="6" fill="#2b2b2b"/><circle cx="46" cy="47" r="6" fill="#2b2b2b"/>`),
  mareo: S64(`${[[20, 22], [44, 18], [32, 44]].map(([x, y]) => `<path d="M${x} ${y - 10}l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="url(#gAm)"/>`).join('')}<path d="M10 40c8 8 20 10 30 4" stroke="#f2b705" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`),
  ballena: S64(`<path d="M6 36c0-14 20-20 34-14 10 4 12 12 20 8-2 8-8 10-12 10-6 8-18 10-28 8C10 46 6 42 6 36z" fill="url(#gBl)"/><path d="M8 40c10 6 26 6 36 2" stroke="#d8eefa" stroke-width="4" fill="none"/><circle cx="18" cy="32" r="2" fill="#111"/><path d="M26 18c-2-6-6-8-10-8M26 18c0-6 2-10 6-12" stroke="#8fdcff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`),
  moai: S64(`${SH}<path d="M18 58V22c0-12 6-18 14-18s14 6 14 18v36z" fill="url(#gGr)"/><rect x="18" y="20" width="28" height="5" fill="#5d6b78"/><path d="M26 30h4M36 30h4" stroke="#3a444e" stroke-width="3"/><path d="M32 30v12l-4 2" stroke="#3a444e" stroke-width="2.4" fill="none"/><path d="M26 48h12" stroke="#3a444e" stroke-width="3"/>`),
  ramo: S64(`${SH}<path d="M22 58l10-24 10 24z" fill="url(#gVe)"/>${[[22, 22, 'url(#gRo)'], [34, 16, '#ffd23f'], [44, 24, '#c79bff'], [30, 28, '#ff8fab'], [40, 32, '#fff']].map(([x, y, col]) => `<circle cx="${x}" cy="${y}" r="7" fill="${col}"/><circle cx="${x}" cy="${y}" r="2.4" fill="#f2b705"/>`).join('')}`),
  perro: S64(`${SH}<ellipse cx="32" cy="44" rx="16" ry="10" fill="url(#gOr)"/><circle cx="32" cy="26" r="14" fill="url(#gOr)"/><ellipse cx="18" cy="26" rx="5" ry="10" fill="#8a5a32"/><ellipse cx="46" cy="26" rx="5" ry="10" fill="#8a5a32"/><circle cx="26" cy="24" r="2" fill="#111"/><circle cx="38" cy="24" r="2" fill="#111"/><ellipse cx="32" cy="31" rx="4" ry="3" fill="#3b2416"/><path d="M32 34v3c0 3 4 3 4 0" stroke="#e63946" stroke-width="2" fill="none"/>`),
  corredor: S64(`<rect x="4" y="4" width="56" height="56" rx="10" fill="url(#gVe)"/><circle cx="38" cy="14" r="5" fill="#fff"/><path d="M34 22l-10 6-4 8M34 22l-4 14 8 6 2 12M30 36l-8 8-8 0M34 24l8 6 8-2" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  pezglobo: S64(`${BLOB(30, 32, 18, 'url(#gAm)', .4)}${[...Array(10)].map((_, i) => `<path d="M${30 + Math.cos(i * .63) * 18} ${32 + Math.sin(i * .63) * 18}l${Math.cos(i * .63) * 6} ${Math.sin(i * .63) * 6}" stroke="#d29a00" stroke-width="2"/>`).join('')}<path d="M48 32l12-8v16z" fill="#f2b705"/><circle cx="22" cy="28" r="3" fill="#fff"/><circle cx="22" cy="28" r="1.5" fill="#111"/>`),
  cangrejo: S64(`${SH}<ellipse cx="32" cy="38" rx="18" ry="12" fill="url(#gRo)"/><path d="M16 34c-6-4-8-12-4-18M48 34c6-4 8-12 4-18" stroke="#d6362f" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 14l4 4 4-6zM56 14l-4 4-4-6z" fill="#e63946"/>${[-1, 1].map(s => [0, 1, 2].map(i => `<path d="M${32 + s * 14} ${42 + i * 3}l${s * 10} ${4 + i * 2}" stroke="#d6362f" stroke-width="2.4" stroke-linecap="round"/>`).join('')).join('')}<circle cx="27" cy="30" r="2" fill="#111"/><circle cx="37" cy="30" r="2" fill="#111"/>`),
  medusa: S64(`<path d="M12 30c0-12 9-20 20-20s20 8 20 20c-6 3-34 3-40 0z" fill="rgba(240,160,220,.85)"/>${[18, 26, 34, 42].map((x, i) => `<path d="M${x} 32c${i % 2 ? 4 : -4} 8 ${i % 2 ? -4 : 4} 14 0 24" stroke="#e07ad0" stroke-width="2.4" fill="none"/>`).join('')}${GL(24, 18, 6, 3)}`),
  tortuga: S64(`<ellipse cx="30" cy="34" rx="20" ry="14" fill="url(#gVe)"/><path d="M30 22l8 6-3 9h-10l-3-9z" fill="none" stroke="#2a6b2a" stroke-width="2"/><circle cx="54" cy="30" r="6" fill="#9ccc65"/><circle cx="56" cy="28" r="1.4" fill="#111"/>${[[14, 46], [42, 46], [16, 22], [42, 22]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#9ccc65"/>`).join('')}`),
  trofeo: S64(`${SH}<path d="M18 8h28v12c0 10-6 16-14 16s-14-6-14-16z" fill="url(#gAm)"/><path d="M18 12h-6c0 8 4 12 8 12M46 12h6c0 8-4 12-8 12" stroke="#f2b705" stroke-width="3" fill="none"/><path d="M28 36h8v8h-8z" fill="#d29a00"/><rect x="20" y="44" width="24" height="10" rx="2" fill="url(#gMa)"/>${GL(25, 16, 3, 6)}`),
  // ventanas y avisos
  fuego: S64(`<path d="M32 4c4 10 18 16 18 32a18 18 0 0 1-36 0c0-8 4-12 8-16 0 6 2 8 4 8 0-10 2-18 6-24z" fill="url(#gOr)"/><path d="M32 30c2 6 8 8 8 14a8 8 0 0 1-16 0c0-6 6-8 8-14z" fill="#ffe14a"/>`),
  rayo: S64(`<path d="M36 4L12 36h16l-4 24 26-34H34z" fill="url(#gAm)" stroke="#e0a000" stroke-width="2" stroke-linejoin="round"/>`),
  globo: S64(`<path d="M32 46c-1 6 2 10-2 16" stroke="#9aa5ad" stroke-width="1.5" fill="none"/><ellipse cx="32" cy="24" rx="16" ry="20" fill="url(#gRo)"/><path d="M29 44h6l-3 4z" fill="#d6362f"/>${GL(25, 16, 4, 7)}`),
  nota: S64(`<path d="M24 46V12l28-6v34" stroke="url(#gMo)" stroke-width="4" fill="none"/><ellipse cx="18" cy="46" rx="8" ry="6" fill="url(#gMo)"/><ellipse cx="46" cy="40" rx="8" ry="6" fill="url(#gMo)"/><path d="M24 18l28-6" stroke="#6a2fc4" stroke-width="5"/>`),
  bien: S64(`<path d="M20 30h8l8-18c4 0 6 4 4 10l-2 6h12c4 0 6 4 4 8l-6 16c-1 3-3 4-6 4H20z" fill="url(#gPiel)" stroke="#c98a5e" stroke-width="2" stroke-linejoin="round"/><rect x="8" y="28" width="12" height="30" rx="3" fill="url(#gBl)"/>`),
  hola: S64(`<path d="M22 34V14c0-4 6-4 6 0v14V8c0-4 6-4 6 0v20V10c0-4 6-4 6 0v20V16c0-4 6-4 6 0v22c0 12-6 20-16 20-8 0-12-6-16-12l-6-10c-2-4 2-7 5-4z" fill="url(#gPiel)" stroke="#c98a5e" stroke-width="2" stroke-linejoin="round"/><path d="M52 8c4 2 6 6 6 10M8 12c-2 4-2 8 0 12" stroke="#f2b705" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  mareado: S64(`<circle cx="32" cy="32" r="26" fill="url(#gVe)"/><path d="M20 28l6-4M38 24l6 4M20 24l6 4M38 28l6-4" stroke="#1e5a1e" stroke-width="2.4" stroke-linecap="round"/><path d="M22 44c4-4 8 2 10-2s6-2 10 2" stroke="#1e5a1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>${GL(22, 16, 7, 3)}`),
  nervios: S64(`<circle cx="32" cy="32" r="26" fill="url(#gAm)"/><circle cx="23" cy="26" r="3" fill="#5a3a00"/><circle cx="41" cy="26" r="3" fill="#5a3a00"/><rect x="18" y="38" width="28" height="10" rx="4" fill="#fff" stroke="#5a3a00" stroke-width="2"/><path d="M25 38v10M32 38v10M39 38v10M18 43h28" stroke="#5a3a00" stroke-width="1.4"/>${GL(22, 16, 7, 3)}`),
  viento: S64(`<path d="M6 24h34a8 8 0 1 0-8-8M6 36h46a8 8 0 1 1-8 8M6 48h24" stroke="url(#gBl)" stroke-width="5" fill="none" stroke-linecap="round"/>`),
  entrada: S64(`<path d="M6 18h52v8a6 6 0 0 0 0 12v8H6v-8a6 6 0 0 0 0-12z" fill="url(#gOr)"/><path d="M42 18v28" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><path d="M14 28h20M14 34h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  atardecer: S64(`<rect width="64" height="64" rx="12" fill="#ffb26b"/><circle cx="32" cy="40" r="14" fill="url(#gAm)"/><path d="M0 42h64v22H0z" fill="#1c8fd0"/><path d="M6 48h20M36 52h22M14 56h16" stroke="#ffd27a" stroke-width="2" stroke-linecap="round"/>`),
  silencio: S64(`<path d="M8 24h10l14-12v40L18 40H8z" fill="url(#gBl)"/><path d="M40 24l16 16M56 24L40 40" stroke="#e63946" stroke-width="5" stroke-linecap="round"/>`),
  papelera: S64(`${SH}<path d="M14 16h36l-4 40H18z" fill="url(#gGr)"/><rect x="10" y="10" width="44" height="7" rx="3" fill="#5d6b78"/><path d="M26 6h12" stroke="#5d6b78" stroke-width="4" stroke-linecap="round"/><path d="M24 24l2 26M32 24v26M40 24l-2 26" stroke="rgba(255,255,255,.5)" stroke-width="2"/>`),
  movil: S64(`<rect x="18" y="4" width="28" height="56" rx="6" fill="#2b2b2b"/><rect x="21" y="10" width="22" height="40" rx="2" fill="url(#gAg)"/><circle cx="32" cy="55" r="2" fill="#666"/><path d="M4 32h10M10 26l6 6-6 6" stroke="#4caf50" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  parar: S64(`<rect x="8" y="8" width="48" height="48" rx="10" fill="url(#gRo)"/><rect x="22" y="22" width="20" height="20" rx="3" fill="#fff"/>`),
  puzle: S64(`<path d="M8 8h18a6 6 0 1 1 12 0h18v18a6 6 0 1 0 0 12v18H38a6 6 0 1 0-12 0H8V38a6 6 0 1 1 0-12z" fill="url(#gVe)" stroke="#2f8f3b" stroke-width="2"/>`),
  autobus: S64(`${SH}<rect x="6" y="14" width="52" height="34" rx="6" fill="url(#gAm)"/><rect x="10" y="18" width="10" height="12" rx="2" fill="#bfe3fa"/><rect x="23" y="18" width="10" height="12" rx="2" fill="#bfe3fa"/><rect x="36" y="18" width="10" height="12" rx="2" fill="#bfe3fa"/><rect x="49" y="18" width="6" height="20" rx="2" fill="#bfe3fa"/><circle cx="18" cy="49" r="5" fill="#2b2b2b"/><circle cx="46" cy="49" r="5" fill="#2b2b2b"/>`),
  cactus: S64(`${SH}<path d="M26 58V14a6 6 0 0 1 12 0v44z" fill="url(#gVe)"/><path d="M26 34h-8a4 4 0 0 1-4-4V20M38 30h8a4 4 0 0 0 4-4V18" stroke="#3f9a3f" stroke-width="7" fill="none" stroke-linecap="round"/>`),
  etiqueta: S64(`<path d="M8 8h24l26 26-24 24L8 32z" fill="url(#gOr)"/><circle cx="20" cy="20" r="4" fill="#fff"/>`),
  andar: S64(`<circle cx="34" cy="10" r="6" fill="url(#gPiel)"/><path d="M32 20l-4 18 8 8 2 14M28 38l-6 10-6 10M32 22l-10 8-2 8M32 22l8 10 8 2" stroke="url(#gBl)" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
});
ICONS.familia = S64(`<g transform="translate(-7 -6) scale(1.1)">${strip('papa')}</g><g transform="translate(27 -6) scale(1.1)">${strip('mama')}</g><g transform="translate(10 18) scale(1.1)">${strip('adrian')}</g>`);
Object.assign(EMO_ICO, { '🍗': 'pollo', '🍝': 'pasta', '🥗': 'ensalada', '🐟': 'pescado', '🍮': 'flan', '🍨': 'copahelado', '🫒': 'aceitunas', '🍎': 'manzana', '🥣': 'cereales', '🥓': 'bacon', '🥐': 'cruasan', '🍳': 'huevofrito', '🦑': 'calamar', '🥖': 'baguette', '🧀': 'queso', '🍫': 'chocolate', '🍖': 'carne', '🍜': 'sopa', '🍊': 'naranja', '🍞': 'pan', '🍅': 'tomate', '🍚': 'arroz', '🥟': 'empanadilla', '🥩': 'filete', '🍭': 'piruleta', '🍰': 'tarta', '🐙': 'pulpo', '🍲': 'cazuela', '🍕': 'pizza', '🍟': 'patatas', '🧊': 'hielo', '🥑': 'aguacate', '🌶': 'guindilla', '🍓': 'fresa', '🍢': 'brocheta', '🥥': 'coco', '🦐': 'gamba', '🍒': 'cerezas', '🥧': 'tartaleta', '🍌': 'platano', '🥨': 'pretzel', '🌭': 'perrito', '🧁': 'magdalena', '🍪': 'galleta', '🥚': 'huevo', '🥔': 'patata', '🧃': 'zumo', '🫓': 'tortita',
  '🏙': 'ciudad', '🚕': 'taxi', '💫': 'mareo', '🐋': 'ballena', '🗿': 'moai', '💐': 'ramo', '🐶': 'perro', '🏃': 'corredor', '🐡': 'pezglobo', '🦀': 'cangrejo', '🪼': 'medusa', '🐢': 'tortuga', '🏆': 'trofeo',
  '🔥': 'fuego', '⚡': 'rayo', '🎈': 'globo', '🎵': 'nota', '👍': 'bien', '👋': 'hola', '🤢': 'mareado', '😬': 'nervios', '💨': 'viento', '🎟': 'entrada', '🌅': 'atardecer', '🌇': 'atardecer', '🔇': 'silencio', '🗑': 'papelera', '📲': 'movil', '⏹': 'parar', '🧩': 'puzle', '🚌': 'autobus', '🌵': 'cactus', '🏷': 'etiqueta', '🚶': 'andar', '👨‍👩‍👦': 'familia' });
// en el canvas, emoji(...) dibuja el icono si ya tiene dibujo (así no sale ningún emoji en el mundo del juego si hay dibujo)
const EMO_KC = new Map();
emoHook = (c, e, x, y, size) => {
  let k = EMO_KC.get(e); if (k === undefined) { k = icoKey(e) || null; EMO_KC.set(e, k); } if (!k) return false;
  const im = icoImg(k); if (im) c.drawImage(im, x - size * .6, y - size * .6, size * 1.2, size * 1.2); return true;
};
setTimeout(() => Object.keys(ICONS).forEach(icoImg), 300); // preparar las imágenes de todos los dibujos

const noteEl = $('#note'), noteTxt = $('#noteTxt'); const noteFace = $('#noteFace');
const WHO_EMOJI = { papa: '👨', mama: '👩', adrian: '🧒', camarero: '🧑‍🍳', recep: '👩‍💼', socorrista: '⛑️' };
let noteLast = null;
function showNote(who, msg) { noteLast = { who, msg }; const fi = ICONS[who] || emoIco(WHO_EMOJI[who]); if (fi) noteFace.innerHTML = fi; else noteFace.textContent = WHO_EMOJI[who] || ''; /* cara dibujada (o el emoji si aún no hay dibujo) */ noteTxt.textContent = msg; icoize(noteTxt); noteEl.hidden = false; noteUnderBars(); speak(msg, who); }
// el mensaje va siempre justo debajo de las barras (🍔 🚽 😊), así no tapa la alegría
function noteUnderBars() { const b = !hudEl.hidden && $('#hud .bars'); noteEl.style.top = b ? Math.round((b.getBoundingClientRect().bottom + 8 * UIZ) / UIZ) + 'px' : ''; } // en tablet el mensaje está ampliado (UIZ)
addEventListener('resize', () => { if (!noteEl.hidden) noteUnderBars(); });
$('#noteHear').onclick = () => { if (noteLast) speak(noteLast.msg, noteLast.who); };
$('#noteClose').onclick = () => { noteEl.hidden = true; };

/* ---------- entrada ---------- */
const keys = {};
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); keys[k] = true;
  if ((k === 'e' || k === ' ' || k === 'enter') && S && S.mode === 'world' && S.loc !== 'hotel' && nearPlace) { e.preventDefault(); openPlace(nearPlace); }
  if (k === 'm' && S && S.mode === 'world' && S.loc !== 'hotel') openMap();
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
  if (S.mode === 'scene') { if (scene && scene.drag) scene.drag(e.clientX, e.clientY, 'down'); if (scene && scene.tap) scene.tap(e.clientX, e.clientY); return; }
  if (S.mode !== 'world') return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  if (touches.size === 1) joy = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
  else if (touches.size === 2) startPinch();
});
cv.addEventListener('pointermove', e => {
  if (S && S.mode === 'scene' && scene && scene.drag && e.buttons) { scene.drag(e.clientX, e.clientY, 'move'); return; } // escenas que se juegan arrastrando el dedo (columpio)
  const tp = touches.get(e.pointerId); if (!tp) return;
  const px = tp.x, py = tp.y; tp.x = e.clientX; tp.y = e.clientY;
  if (S.mode !== 'world') return;
  if (pinch && touches.size >= 2) {
    const [a, b] = [...touches.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, w = screenToWorld(mx, my);
    UZ = clamp(pinch.uz0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0, 0.5, 2.2); ZOOM = BASE_ZOOM * UZ * ZM;
    cam.x = w.x - (mx - VW / 2) / ZOOM; cam.y = w.y - (my - VH / 2) / ZOOM; // zoom alrededor de los dedos
    S.camFollow = false; return;
  }
  if (!joy || e.pointerId !== joy.id) return;
  joy.x = e.clientX; joy.y = e.clientY;
  if (!joy.moved && Math.hypot(joy.x - joy.sx, joy.y - joy.sy) > 10) joy.moved = true;
  if (joy.moved) { cam.x -= (tp.x - px) / ZOOM; cam.y -= (tp.y - py) / ZOOM; S.camFollow = false; }
});
function endJoy(e) {
  if (S && S.mode === 'scene' && scene && scene.drag) scene.drag(e.clientX, e.clientY, 'up');
  if (!touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch = null;
  if (!joy || e.pointerId !== joy.id) return;
  const now = performance.now();
  if (!joy.moved && now - joy.t0 < 350 && S.mode === 'world') {
    // un toque en un sitio = pregunta "¿Ir a…?"; dos toques seguidos en el suelo = andar hasta allí
    const inHotel = S.loc === 'hotel', tp = inHotel ? hotelSpotAt(screenToWorld(joy.x, joy.y)) : placeAt(screenToWorld(joy.x, joy.y));
    if (tp) { lastTap = null; inHotel ? hotelAsk(tp) : askGo(tp); }
    else if (lastTap && now - lastTap.t < 400 && Math.hypot(joy.x - lastTap.x, joy.y - lastTap.y) < 40) { lastTap = null; (S.loc === 'hotel' ? hotelWalk : worldTap)(screenToWorld(joy.x, joy.y)); }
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
// camino más corto: mira en qué calle está Adrian y en qué calle está el destino, y elige por qué extremo
// de cada calle salir y llegar (así no vuelve hacia atrás para luego ir hacia delante)
function nearestEdge(p) {
  let best = null, bd = 1e9;
  edges.forEach(([a, b]) => { const n1 = nodes[a], n2 = nodes[b], dx = n2.x - n1.x, dy = n2.y - n1.y, l2 = dx * dx + dy * dy || 1, q = clamp(((p.x - n1.x) * dx + (p.y - n1.y) * dy) / l2, 0, 1), d = Math.hypot(n1.x + dx * q - p.x, n1.y + dy * q - p.y); if (d < bd) { bd = d; best = [a, b]; } });
  return best;
}
const pathLen = ids => ids.reduce((s, id, i) => i ? s + Math.hypot(nodes[id].x - nodes[ids[i - 1]].x, nodes[id].y - nodes[ids[i - 1]].y) : 0, 0);
function bestRoute(from, to, toIds) {
  let best = null, bc = Infinity;
  nearestEdge(from).forEach(s => toIds.forEach(e => {
    const ids = route(s, e), c = Math.hypot(nodes[s].x - from.x, nodes[s].y - from.y) + pathLen(ids) + (to ? Math.hypot(nodes[e].x - to.x, nodes[e].y - to.y) : 0);
    if (c < bc) { bc = c; best = ids; }
  }));
  return best.map(i => ({ x: nodes[i].x, y: nodes[i].y }));
}
function worldTap(w) {
  const p = placeAt(w);
  if (p) goTo(p);
  else if (Math.hypot(w.x - A.x, w.y - A.y) < 180) { A.path = null; A.goal = null; A.after = null; A.target = w; } // cerca: va directo
  else { // lejos: va por los caminos y al final hasta el punto tocado
    A.path = bestRoute(A, w, nearestEdge(w));
    A.goal = null; A.target = null; A.after = w;
  }
}
// ventana "¿Ir a …?" con Sí / No
let askT = 0;
function askGo(p) {
  S.mode = 'panel'; askT = performance.now();
  const name = p.type === 'wc' ? 'al baño' : p.type === 'smoke' ? 'a la zona de fumadores' : p.type === 'hotel' ? `al ${p.name}` : `a ${p.name}`;
  showPanel(`<div class="big-emoji">${p.type === 'wc' ? '🚻' : p.emoji}</div><h2 style="text-align:center">¿Ir ${name}?</h2>
    <div class="row"><button class="btn big" data-act="yes">${IB('si')}Sí</button><button class="btn big ghost" data-act="close">${IB('no')}No</button></div>`);
  bindPanel({ yes: () => { closePanel(); goTo(p); } });
  speak(`¿Ir ${name}?`, 'mama');
}
function goTo(p) {
  const path = bestRoute(A, null, [p.doorNode]);
  A.path = path; A.goal = p; A.target = null; A.after = null;
  toast(`🚶 Vamos ${p.type === 'wc' ? 'a los servicios' : p.type === 'smoke' ? 'a la zona de fumadores' : p.type === 'hotel' ? 'al ' + p.name : 'a ' + p.name}`);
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
  const speed = WALK * (urgent ? .6 : 1);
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
  // la pantalla sigue a Adrian mientras anda ; si se arrastra con el dedo, se queda donde la dejen
  const vw = VW / ZOOM, vh = VH / ZOOM;
  if (A.walk) S.camFollow = true;
  if (S.camFollow !== false && !(joy && joy.moved) && !pinch) { cam.x = lerp(cam.x, A.x, Math.min(1, dt * 6)); cam.y = lerp(cam.y, A.y - 20, Math.min(1, dt * 6)); }
  cam.x = clamp(cam.x, vw / 2, Math.max(vw / 2, WW - vw / 2)); cam.y = clamp(cam.y, vh / 2, Math.max(vh / 2, WH - vh / 2));
  // ---- NPCs
  npcs.forEach(n => updateNpc(n, dt));
  // ---- colas
  RIDES.forEach(p => { p.qT -= dt; if (p.qT <= 0) rollQueue(p); });
  // ---- reloj y necesidades
  const gm = dt * 0.4; // minutos de juego por segundo (la mitad que antes: el día dura más)
  passTime(gm);
  // ---- zona
  const z = zoneAt(A.x, A.y);
  if (z !== S.zone) { S.zone = z; $('#zoneName').textContent = `${z.emoji} ${z.name}`; if (S.t > 1) { toast(`¡Bienvenidos a ${z.name}! ${z.emoji}`); const zs = S.zoneSaid || (S.zoneSaid = {}); if (S.t - (zs[z.name] ?? -99) > 30) { zs[z.name] = S.t; speak(`¡Bienvenidos a ${z.name}!`, 'mama'); } } }
  // ---- lugar cercano
  nearPlace = null; let bd = 1e9;
  PLACES.forEach(p => { const d = Math.hypot(A.x - p.door.x, A.y - p.door.y); const dx = (A.x - p.x) / p.r, dy = (A.y - p.y) / (p.r * .55); if ((d < 70 || dx * dx + dy * dy < 1.6) && d < bd) { bd = d; nearPlace = p; } });
  if (nearPlace) { actionBtn.hidden = false; const p = nearPlace; actionBtn.textContent = p.type === 'ride' ? `🎢 Subir a ${p.name}` : p.type === 'wc' ? '🚻 Ir al servicio' : p.type === 'smoke' ? '🚬 Zona de fumadores' : p.type === 'hotel' ? '🏨 Entrar en el hotel' : `🍴 Entrar en ${p.name}`; }
  else actionBtn.hidden = true;
  chatter(dt);
  // el parque va a cerrar: aviso para buscar la salida e ir al hotel (se repite cada 2,5 min)
  if (S.time >= 1170 && S.t >= (S.closeT || 0) && S.t >= (S.talkT || 0)) {
    S.closeT = S.t + 150; S.talkT = S.t + 8;
    say('papa', S.time >= 1200 ? 'El parque está cerrado. Hay que ir al hotel. Busca la salida del parque.' : 'El parque va a cerrar. Hay que ir al hotel. Busca la salida del parque.');
  }
}
function passTime(gm) {
  S.time += gm;
  // 19:00: empieza a anochecer (una vez al día)
  if (S.time >= 1140 && S.time < 1200 && !S.duskWarn) { S.duskWarn = true; say('papa', 'Se está haciendo de noche. El parque va a cerrar pronto.'); }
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
// Papá y Mamá siguen el rastro de Adrian a su mismo ritmo (sin tirones): no se paran a cada paso
// y solo se giran cuando cambian claramente de dirección (antes temblaban)
function followParent(P_, k, dt, ox) {
  const tp = trail[Math.max(0, trail.length - 1 - k)];
  const dx = tp.x + ox - P_.x, dy = tp.y - P_.y, m = Math.hypot(dx, dy);
  const base = S.loc === 'hotel' ? walkSpeed() : WALK;
  let moved = false;
  if (m > 1.5) {
    const sp = Math.min(m, base * (m > 40 ? 1.6 : m > 20 ? 1.2 : 1) * dt); // si se queda atrás, aprieta un poco el paso
    P_.x += dx / m * sp; P_.y += dy / m * sp; moved = sp > base * dt * .15;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (m > 4) { if (ax > ay * 1.4) P_.face = dx < 0 ? 'left' : 'right'; else if (ay > ax * 1.4) P_.face = dy < 0 ? 'up' : 'down'; }
  }
  P_.walkT = moved ? .25 : Math.max(0, (P_.walkT || 0) - dt); // sigue con el paso un momento: no se para y arranca a cada rato
  P_.walk = P_.walkT > 0;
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
  else if (S.bladder >= 100 && !w.b3) { if (needPopup('pipi', 'adrian', '¡No aguanto más!')) { w.b3 = w.b2 = w.b1 = 1; busy(); } }
  else if (S.bladder > 85 && !w.b2) { if (needPopup('pipi', 'adrian', '¡Tengo mucho pipí!')) { w.b2 = w.b1 = 1; busy(); } }
  else if (S.bladder > 62 && !w.b1) { if (needPopup('pipi', 'mama', '¿Quieres hacer pipí?')) { w.b1 = 1; busy(); } }
  else if (S.poo > 60 && !w.c1) { if (needPopup('caca', 'adrian', 'Hacer caca')) { w.c1 = 1; busy(); } }
  else if (S.full < 12 && !w.f2) { if (needPopup('comer', 'papa', '¡A comer ya!')) { w.f2 = w.f1 = 1; busy(); } }
  else if (S.full < 30 && !w.f1) { if (needPopup('comer', 'adrian', 'Tengo hambre')) { w.f1 = 1; busy(); } }
  if (S.bladder < 40) { w.b1 = w.b2 = w.b3 = 0; }
  if (S.poo < 30) { w.c1 = 0; }
  if (S.full > 50) { w.f1 = w.f2 = 0; }
  // preguntas de beber / comer / pipí / caca: con ventana de opciones, más o menos cada 3 minutos
  S.needT -= dt;
  if (S.needT <= 0 && S.t >= (S.talkT || 0)) {
    const par = pick(['papa', 'mama']), opts = [];
    if (S.time - S.lastDrink > 60) { opts.push(['beber', par, '¿Quieres beber?']); opts.push(['beber', 'adrian', 'Beber']); }
    if (S.bladder > 50) { opts.push(['pipi', par, '¿Quieres hacer pipí?']); opts.push(['pipi', 'adrian', 'Hacer pipí']); }
    if (S.poo > 50) opts.push(['caca', 'adrian', 'Hacer caca']);
    if (S.full < 50 && S.time < 1140) { opts.push(['comer', par, '¿Quieres comer?']); opts.push(['comer', 'adrian', 'Comer']); }
    if (S.full < 70 && S.time >= 1140) { opts.push(['comer', par, '¿Quieres cenar?']); opts.push(['comer', 'adrian', 'Cenar']); }
    if (!opts.length) opts.push(['beber', par, '¿Quieres beber?']);
    const [kind, who, msg] = pick(opts);
    if (needPopup(kind, who, msg)) { S.needT = rnd(160, 200); busy(); S.chatT = Math.max(S.chatT, 30); }
  }
  // frases sueltas: solo voz, más o menos cada minuto (subir a una atracción, descansar)
  if (S.chatT <= 0 && S.t >= (S.talkT || 0)) {
    S.chatT = rnd(50, 70);
    let near = null, nd = 1e9; RIDES.forEach(p => { const d = Math.hypot(p.x - A.x, p.y - A.y); if (d < nd) { nd = d; near = p; } });
    const par = pick(['papa', 'mama']), opts = [];
    if (S.rides.length >= 3 || S.joy < 40) opts.push([par, '¿Quieres descansar?']);
    if (near && nd < 450) { opts.push([par, `¿Quieres subir a ${near.name}?`]); opts.push(['adrian', `Subir a ${near.name}`]); }
    if (opts.length) { const [who, msg] = pick(opts); talk(who, msg); }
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
  if (ex > sx && ey > sy) { if (titleBg) ctx.drawImage(ground, sx * GS, sy * GS, (ex - sx) * GS, (ey - sy) * GS, sx, sy, ex - sx, ey - sy); else drawParkGround(ctx, sx, sy, ex, ey); } // suelo por trozos (antes: ground); en el título, el de antes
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
  parkNight(t, vis);
  // carteles
  PLACES.forEach(p => {
    if (!vis(p.x, p.y, p.r + 80)) return;
    const y = p.y - (p.topH || 100) - 16;
    const z2 = ZONE[p.zone];
    let sub = '';
    if (p.type === 'ride') sub = p.queue > 0 ? `⏳ ${p.queue} s` : '✅ Sin cola';
    if (p.type === 'wc') { label(ctx, p.x, y + 26, '🚻 Servicios', '#26a69a', ''); return; }
    label(ctx, p.x, y, (p.emoji ? p.emoji + ' ' : '') + p.name, p.type === 'ride' ? '#0b3a5c' : p.type === 'smoke' ? '#6c757d' : p.type === 'hotel' ? '#6a4c93' : '#b5452b', sub);
  });
  // bocadillos
  bubbles = bubbles.filter(b => b.until > S.t);
  bubbles.forEach(b => { const o = b.who === 'adrian' ? A : b.who === 'papa' ? PA : MA; const h = b.who === 'adrian' ? 66 : 54; drawBubble(ctx, o.x, o.y - h, b.msg, 12); });
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function label(c, x, y, s, bg, sub) {
  c.font = '800 13px ui-rounded, "Segoe UI", system-ui, sans-serif';
  const L = leadIco(s), tw = c.measureText(L ? L.rest : s).width + (L ? 20 : 0), w = Math.max(tw, sub ? 60 : 0) + 16, h = sub ? 36 : 22;
  c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, x - w / 2 + 2, y - h + 2, w, h, 8);
  c.fillStyle = bg; rr(c, x - w / 2, y - h, w, h, 8);
  if (L) { drawIco(c, L.k, x - tw / 2 + 8, y - h + 11, 17); text(c, L.rest, x + 10, y - h + 11, 13, '#fff'); } else text(c, s, x, y - h + 11, 13, '#fff');
  if (sub) text(c, sub, x, y - 10, 12, sub.startsWith('✅') ? '#8ff0a4' : '#ffd23f');
}

/* =========================================================
   PANELES (atracciones, comida, servicios)
   ========================================================= */
function showPanel(html) { toastEl.classList.remove('show'); panelCard.innerHTML = html; { const be = panelCard.querySelector('.big-emoji'), ic = be && emoIco(be.textContent); if (ic) be.innerHTML = ic; } icoize(panelCard); /* dibujos en lugar de emojis */ panel.hidden = false; actionBtn.hidden = true; panelCard.scrollTop = 0; }
function closePanel() { panel.hidden = true; if (S.mode === 'panel') S.mode = 'world'; }
panel.addEventListener('pointerdown', e => { if (e.target === panel && S.mode === 'panel' && performance.now() - askT > 600) closePanel(); });

function openPlace(p, quiet) {
  S.mode = 'panel'; joy = null; A.path = null; A.goal = null; A.target = null;
  const z = ZONE[p.zone];
  if (p.type === 'ride') return rideCard(p);
  if (p.type === 'smoke') return startSmoke(p);
  if (p.type === 'hotel') return enterHotel();
  if (p.type === 'wc') {
    const msg = S.bladder < 15 ? 'Ahora no quiero hacer pipí' : S.bladder > 80 ? 'Tengo mucho pipí' : 'Vamos ahora y pipí se acabó';
    // ganas de pipí con palabras y gotitas (no en %): pocas / algunas / muchas
    const gw = S.bladder < 35 ? { t: 'Pocas ganas de pipí', d: '💧' } : S.bladder <= 80 ? { t: 'Algunas ganas de pipí', d: '💧💧' } : { t: 'Muchas ganas de pipí', d: '💧💧💧' };
    showPanel(`<div class="big-emoji">🚻</div><h2>Servicios</h2><span class="zone-tag" style="background:#26a69a">${z.name}</span>
      <div class="info ${S.bladder > 80 ? 'bad' : ''}">🚽 <b>${gw.t}</b> ${gw.d}<br>Adrian: “${msg}” <button data-act="hear" title="Escuchar" style="border:none;background:#fff;border-radius:50%;width:40px;height:40px;font-size:22px;vertical-align:middle;box-shadow:0 2px 4px rgba(0,0,0,.2)">🔊</button></div>
      <button class="btn" data-act="wc">🚽 Ir al servicio</button><button class="btn ghost" data-act="close">Volver al parque</button>`);
    bindPanel({ wc: () => startWC(p), hear: () => { speak(gw.t, 'mama'); speak(msg, 'adrian'); } });
    speak(gw.t, 'mama'); speak(msg, 'adrian'); return;
  }
  if (p.type === 'food') return restaurant(p);
  // kioscos (el dinero o la barriga ya no impiden comprar)
  const items = p.menu.map((m, i) => `<button data-i="${i}"><span class="e">${m.e}</span>${m.n}<br><span class="p">${m.p} €</span></button>`).join('');
  showPanel(`<div class="big-emoji">${p.emoji}</div><h2>${p.name}</h2><span class="zone-tag" style="background:#b5452b">${z.name}</span>
    <div class="info">🍔 Barriga: <b>${Math.round(S.full)}%</b></div>
    <div class="menu">${items}</div><p class="small">Las bebidas dan ganas de ir al baño 😉</p>
    <button class="btn blue" data-act="refill">🎒 Llenar la mochila</button>
    <button class="btn ghost" data-act="close">Volver al parque</button>`);
  panelCard.querySelectorAll('.menu button').forEach(b => b.onclick = () => { const m = p.menu[+b.dataset.i]; speak(m.n, 'adrian'); startEat(p, m); });
  bindPanel({ refill: refillBag });
  if (!quiet) speak(`${p.name}. Elige qué quieres comprar. ${p.menu.map(m => m.n).join('. ')}`, 'mama');
}
function bindPanel(acts) {
  panelCard.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const a = b.dataset.act; if (a === 'close') closePanel(); else if (acts[a]) acts[a](); });
}
/* VENTANA DE ELEGIR (formato único para todo lo nuevo): dibujo grande arriba, la pregunta centrada,
   un botón grande por opción (con su dibujo o emoji) y "Ahora no" abajo. Mamá lee la pregunta y las opciones;
   al elegir, Adrian dice lo que ha elegido. Las preguntas de sí o no usan "✅ Sí / ❌ No" (como hotelAsk).
   opts: [{ id, label: '👨 Papá', cls: 'blue', icon: '<svg…>', style: 'background:…', say: 'Con Papá' }] */
function choicePanel(emoji, q, opts, pick, o = {}) {
  S.mode = 'panel'; askT = performance.now();
  showPanel(`<div class="big-emoji">${emoji}</div><h2 style="text-align:center">${q}</h2>
    ${opts.map(p => `<button class="btn big ${p.cls || ''}" style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:10px;${p.style || ''}" data-ch="${p.id}">${p.icon || ''}<span>${p.label}</span></button>`).join('')}
    ${o.noCancel ? '' : `<button class="btn ghost" data-act="close">${o.cancel || 'Ahora no'}</button>`}`);
  panelCard.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { const p = opts.find(x => x.id === b.dataset.ch); closePanel(); speak(p.say || p.label.replace(/^\S+\s+/, ''), 'adrian'); pick(p.id); });
  bindPanel({});
  speak(o.voice || q, 'mama');
}
// ¿con quién va? (mismos botones y frases siempre): solo, Papá, Mamá o los dos
const WHO_OPTS = { solo: { id: 'solo', label: 'Yo solo', icon: IB('adrian'), say: 'Yo solo' }, papa: { id: 'papa', label: 'Con Papá', icon: IB('papa'), cls: 'blue', say: 'Con Papá' }, mama: { id: 'mama', label: 'Con Mamá', icon: IB('mama'), say: 'Con Mamá' }, ambos: { id: 'ambos', label: 'Con Papá y Mamá', icon: `<span class="ico-b fam">${ICONS.papa}${ICONS.adrian}${ICONS.mama}</span>`, cls: 'orange', say: 'Con Papá y Mamá' } }; // caras dibujadas (skill ventanas)
function whoPanel(emoji, q, ids, pick, o = {}) {
  const opts = ids.map(i => WHO_OPTS[i]);
  choicePanel(emoji, q, opts, pick, Object.assign({ voice: q + ' ' + opts.map(p => p.say).join('. ') }, o));
}
function rideCard(p, again) {
  const z = ZONE[p.zone];
  const okAdult = true; // sin límite de altura (decisión del usuario): Adrian siempre sube con Papá y Mamá
  let block = '', voice = 'Sube con Papá y Mamá';
  if (S.time >= 1200) { block = '🌙 El parque está cerrado'; voice = 'El parque está cerrado. Vamos al hotel.'; }
  else if (S.bladder >= 85) { block = '🚽 Primero hacer pipí'; voice = 'Primero hacer pipí'; }
  else if (S.full <= 8) { block = '🍔 Primero comer'; voice = 'Primero comer'; }
  const q = p.queue > 0 ? `⏳ Cola: <b>${p.queue} segundos</b> (${queuePeople(p.queue)} personas delante)` : '✅ <b>¡Sin cola!</b> Pasa directamente';
  const times = saved.stamps[p.id] || 0;
  const dis = c => (block || !c) ? 'disabled' : '';
  showPanel(`<div class="big-emoji">${p.emoji}</div><h2>${p.name}</h2><span class="zone-tag">${z.emoji} ${z.name}</span>
    <p>${p.desc}</p>
    <div class="info">${q}<br>⚡ Intensidad: ${'🔥'.repeat(p.int)}${times ? `<br>🏅 Has subido ${times} ${times === 1 ? 'vez' : 'veces'}` : ''}</div>
    ${block ? `<div class="info bad">${block}</div>` : ''}
    <button class="btn orange" data-act="both" ${dis(okAdult)}>👨‍👩‍👦 Subir con Papá y Mamá</button>
    <button class="btn ghost" data-act="close">Volver al parque</button>`);
  bindPanel({ both: () => startRide(p, ['papa', 'mama']) });
  speak(`${p.name}. ${voice}`, 'mama');
}

/* =========================================================
   ESCENAS
   ========================================================= */
function enterScene(sc) { sndStopAll(); toastEl.classList.remove('show'); noteEl.hidden = true; scene = sc; S.mode = 'scene'; panel.hidden = true; actionBtn.hidden = true; hudEl.hidden = true; parts = []; }
function leaveScene() { sndStopAll(); scene = null; S.mode = 'world'; hudEl.hidden = false; if (S.loc === 'hotel') actionBtn.hidden = true; }
function backToDoor(p) { A.x = p.door.x; A.y = p.door.y; A.face = 'down'; resetTrail(p.dir.x, p.dir.y); cam.x = A.x; cam.y = A.y; }

function sky(c, z, dark) {
  const DL = dayLight();
  if (DL.night) { nightSky(c, VW, VH, S.t); return; }
  const g = c.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, dark ? '#0b1d3a' : z.sky[0]); g.addColorStop(1, dark ? '#29466b' : z.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  if (!dark && DL.warm > .01) { const g2 = c.createLinearGradient(0, 0, 0, VH); g2.addColorStop(0, `rgba(90,40,120,${.5 * DL.warm})`); g2.addColorStop(1, `rgba(255,120,40,${.6 * DL.warm})`); c.fillStyle = g2; c.fillRect(0, 0, VW, VH); }
  if (!dark && DL.dark > .01) { c.fillStyle = `rgba(8,16,48,${DL.dark * .8})`; c.fillRect(0, 0, VW, VH); }
  if (!dark) { c.fillStyle = 'rgba(255,255,255,.8)'; const t = S.t; for (let i = 0; i < 4; i++) { const x = ((i * 260 + t * 12) % (VW + 200)) - 100, y = 60 + i * 37; ell(c, x, y, 40, 14); ell(c, x + 25, y - 8, 26, 12); } }
}
// cuadro con relieve dibujado en el canvas (skill ventanas): degradado, borde de abajo más oscuro, brillo y sombra
function reliefBox(c, x, y, w, h, r, top, bottom, edge) {
  c.fillStyle = 'rgba(0,0,0,.22)'; rr(c, x, y + 5, w, h, r); c.fillStyle = edge; rr(c, x, y + 3, w, h, r);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; rr(c, x, y, w, h, r);
  const g2 = c.createLinearGradient(0, y, 0, y + h * .5); g2.addColorStop(0, 'rgba(255,255,255,.35)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; rr(c, x + 6, y + 3, w - 12, h * .45, r * .7);
}
// reloj de arena dibujado (en lugar del emoji ⏳)
function hourglass(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#8a5a32'; c.fillRect(-7, -10, 14, 2.4); c.fillRect(-7, 7.6, 14, 2.4);
  c.fillStyle = 'rgba(200,230,245,.9)'; c.beginPath(); c.moveTo(-5.5, -7.6); c.lineTo(5.5, -7.6); c.lineTo(1, 0); c.lineTo(5.5, 7.6); c.lineTo(-5.5, 7.6); c.lineTo(-1, 0); c.closePath(); c.fill();
  c.fillStyle = '#f2b705'; c.beginPath(); c.moveTo(-3.6, -4.5); c.lineTo(3.6, -4.5); c.lineTo(.6, -.6); c.lineTo(-.6, -.6); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-5, 7.6); c.lineTo(5, 7.6); c.lineTo(0, 3.5); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = .8; c.beginPath(); c.moveTo(-4.4, -6.5); c.lineTo(-1.6, -1.6); c.stroke(); c.restore();
}
// barra del título de las escenas: con relieve y más grande en la tablet
function sceneTitle(c, s, sub) {
  const u = UIZ, w = Math.min(VW - 20, 520 * u), x = (VW - w) / 2, y = 10 + safeTop(), h = (sub ? 62 : 42) * u;
  reliefBox(c, x, y, w, h, 14 * u, 'rgba(32,58,82,.86)', 'rgba(14,32,50,.9)', 'rgba(5,15,25,.9)');
  icoLine(c, s, VW / 2, y + 21 * u, 20 * u, 900, (t, cx) => outlinedText(c, t, cx, y + 21 * u, 20 * u, '#fff'));
  if (sub) icoLine(c, sub, VW / 2, y + 46 * u, 14 * u, 800, (t, cx) => text(c, t, cx, y + 46 * u, 14 * u, '#ffd23f'));
}
// cuadro de espera "Esperando el turno · faltan N" con el reloj de arena y los segundos
function waitBox(c, W, ahead, left) {
  const u = UIZ, w = 220 * u, h = 72 * u, x = W / 2 - w / 2, y = 80 * u + (u - 1) * 30;
  reliefBox(c, x, y, w, h, 18 * u, '#ffffff', '#efe8da', '#cfc4ae');
  text(c, `Esperando el turno · faltan ${ahead}`, W / 2, y + 18 * u, 14 * u, '#555');
  const tw = (`${left} s`.length * 17 + 30) * u; hourglass(c, W / 2 - tw / 2 + 10 * u, y + 48 * u, 1.35 * u);
  outlinedText(c, `${left} s`, W / 2 + 14 * u, y + 48 * u, 30 * u, '#e63946', '#fff');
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
  const wait = p.queue, N = queuePeople(wait), step = wait ? wait / N : 1;
  const people = Array.from({ length: N }, () => randLook(Math.random() < .3));
  const z = ZONE[p.zone];
  const fam = ridersOf(comp);
  let elapsed = 0;
  enterScene({
    tap() { },
    update(dt) {
      elapsed += dt;
      if (wait === 0 ? elapsed > 1.6 : elapsed >= wait + .5) {
        passTime(wait * .5);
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
      const e = Math.min(elapsed, wait) / step; const fr = e % 1; const st = Math.floor(e) + smooth(Math.min(1, fr / .45));
      const draws = [];
      people.forEach((L, i) => { const slot = i - st; if (slot < -1.2) return; const q = at(slot * sp); draws.push({ y: q.y, f: () => { c.globalAlpha = clamp(1 + slot, 0, 1); drawPerson(c, q.x, q.y, Object.assign({}, L, { s: L.s * cs }), t, fr < .45 && elapsed < wait, q.face); c.globalAlpha = 1; } }); });
      fam.forEach((L, j) => { const slot = N + j - st + (wait === 0 ? -Math.min(1, elapsed) * 1.5 : 0); const q = at(slot * sp); draws.push({ y: q.y + .1, f: () => drawPerson(c, q.x, q.y, Object.assign({}, L, { s: L.s * cs }), t, fr < .45 && elapsed < wait, q.face) }); });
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
    ${first ? `<div class="info">${II('medalla')} ¡Nuevo sello en el pasaporte! (${Object.keys(saved.stamps).filter(id => RIDES.some(r => r.id === id)).length}/${RIDES.length})</div>` : ''}${extra}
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
  let sR = null, sW = null, ck = 0; // sonidos: traqueteo, viento, clac-clac de la subida
  const carLen = 40 * cs;
  const others = [randLook(), randLook(true), randLook(), randLook()];
  const z = ZONE[p.zone];
  return {
    tap() { },
    update(dt) {
      if (wait > 0) { wait -= dt; return; }
      if (!sR) { sR = loopNoise({ freq: 160, vol: .05 }); sW = loopNoise({ f: 'bandpass', freq: 800, q: .6, vol: .0001 }); }
      if (end) { sR.set(.02); sW.set(.0001); end += dt; v = Math.max(0, v - v * 3 * dt); s = Math.min(total, s + v * dt); if (end > 1.6) rideDone(p, comp); return; }
      const h = hAt(s);
      if (launch) {
        if (!launched && v === 0) sfx.whoosh(1.4);
        if (!launched) { const v0 = Math.sqrt(2 * g * (maxh * kk - h)) * 1.05 + 120; v += v0 / .7 * dt; if (v >= v0) { launched = true; E = .5 * v * v + g * h; } }
        else v = Math.sqrt(Math.max(2 * (E - g * h), (H * .12) ** 2));
      } else if (s < L[iPeak]) { v = chain; }
      else { if (!E) E = .5 * chain * chain + g * (base - pts[iPeak][1]); v = Math.sqrt(Math.max(2 * (E - g * h), (H * .1) ** 2)); }
      if (E) E -= E * .02 * dt;
      const pos = posAt(s);
      if (water && pos.x > poolStart) { if (!splashed) { splashed = true; splash(pos.x, base, 90, cs); shake = .5; sfx.splash(1.3); } v = Math.max(H * .08, v - v * 2.2 * dt); E = .5 * v * v + g * h; }
      s += v * dt; maxv = Math.max(maxv, v);
      { const sp = Math.min(1, v / H); sR.set(.04 + .2 * sp, 110 + 260 * sp); sW.set(Math.max(.0001, (sp - .45) * .3), 500 + 1500 * sp); }
      if (!launch && s < L[iPeak]) { ck -= dt; if (ck <= 0) { ck = .16; sfx.clack(); } }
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
    update(dt) { const T0 = T; T += dt; if (cross(T0, T, .8)) this.hm = loopTone(65, { vol: .09, lp: 260 }); if (cross(T0, T, 4.8) && this.hm) this.hm.stop(); [4.8, 5.3, 5.8].forEach(k => { if (cross(T0, T, k)) sfx.beep(); }); if (cross(T0, T, 6.4)) sfx.whoosh(.7); if (cross(T0, T, 7)) sfx.thump(); if (T > 8.6) rideDone(p, comp); },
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
    update(dt) { if (!this.w) { this.w = loopNoise({ freq: 1100, vol: .11 }); this.d = loopDrops(24, [250, 1000], .045); } if (cross(T, T + dt, 4)) sfx.splash(1.4); T += dt; rot += dt * (.6 + Math.sin(T * 1.3) * .9); sp += dt; if (Math.random() < dt * 2.2) splash(VW / 2 + rnd(-80, 80), VH * .6 + rnd(-30, 30), 14, .6); if (T > 4 && !wf) { wf = true; } if (wf && T < 5.5) for (let i = 0; i < 3; i++) parts.push({ x: VW / 2 + rnd(-60, 60), y: VH * .2, vx: rnd(-20, 20), vy: rnd(100, 300), life: 1, r: rnd(2, 5), col: '#cfefff' }); updParts(dt); if (T > 9) rideDone(p, comp); },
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
    update(dt) { T += dt; const amp = T < 6 ? Math.min(1.3, .1 + T * .25) : Math.max(0, 1.3 - (T - 6) * .5); ang = amp * Math.sin(T * 1.9); const ph = Math.cos(T * 1.9); if (this.ph !== undefined && Math.sign(ph) !== Math.sign(this.ph)) { if (amp > .4) sfx.whoosh(.6); else sfx.creak(); } this.ph = ph; if (T > 9.2) rideDone(p, comp); },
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
    update(dt) { if (!this.m) { this.m = loopMusic(FAIR, .2, .06); this.mo = loopTone(55, { vol: .05, lp: 200 }); } T += dt; const w = T < 5 ? Math.min(2.4, T * .7) : Math.max(0, 2.4 - (T - 5) * .9); this.mo.set(.02 + w * .02, 45 + w * 15); ang += w * dt * (p.int >= 3 ? 1.2 : .8); if (T > 8.2) rideDone(p, comp); },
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
    update(dt) { if (!this.m) this.m = loopMusic(CARTOON, .28, .05); T += dt; if (T > 8.5) rideDone(p, comp); },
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
    tap() { shots++; sfx.splash(.6); const cs = clamp(Math.min(VW, VH) / 380, 1, 2); for (let i = 0; i < 20; i++) parts.push({ x: VW * .5 + 50 * cs, y: VH * .62, vx: rnd(250, 420), vy: rnd(-420, -250), life: 1, r: rnd(2, 5), col: '#cfefff', g: 700 }); },
    update(dt) { if (!this.w) { this.w = loopNoise({ freq: 700, vol: .08 }); this.d = loopDrops(14, [250, 900], .04); } T += dt; if (Math.random() < dt * 1.5) for (let i = 0; i < 18; i++) parts.push({ x: VW * rnd(.7, .95), y: VH * .35, vx: rnd(-380, -200), vy: rnd(-200, 0), life: 1.2, r: rnd(2, 5), col: '#cfefff', g: 600 }); updParts(dt); if (T > 9) rideDone(p, comp); },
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

/* ---------- Zona de fumadores: Mamá fuma un cigarro (20 segundos) ---------- */
const SMOKE_T = 20;
function startSmoke(p) {
  let T = 0; const puffs = [];
  // ciclo de 5 s: sube la mano (0-0,6), calada (0,6-2), baja la mano (2-2,6), echa el humo (2,6-3,8)
  const handAt = tt => { const k = tt % 5; return k < .6 ? smooth(k / .6) : k < 2 ? 1 : k < 2.6 ? 1 - smooth((k - 2) / .6) : 0; };
  enterScene({
    tap() { },
    update(dt) {
      if (!T) sfx.lighter();
      T += dt;
      const W = VW, H = VH, k = Math.min(W * .7, H * .55) / 48, s = MAMA.s * k, fx = W / 2, fy = H * .86;
      const h = handAt(T), hx = fx + lerp(13, 4.5, h) * s, hy = fy + lerp(-17, -31.5, h) * s;
      const tip = { x: hx + (h > .5 ? 3.5 : 4) * s, y: hy - (h > .5 ? .2 : 1.6) * s }; // punta encendida
      if (T < SMOKE_T && Math.random() < dt * 4) puffs.push({ x: tip.x, y: tip.y, r: .5 * s, vx: rnd(-.3, .6) * s, vy: -2.2 * s, gr: .5 * s, life: 0, max: 2.5 });
      const ex = (T % 5) - 2.6; // echa el humo por la boca
      if (T < SMOKE_T && ex > 0 && ex < 1.2 && Math.random() < dt * 14) puffs.push({ x: fx + 3 * s, y: fy - 31 * s, r: .7 * s, vx: rnd(3, 5) * s, vy: rnd(-.6, .2) * s, gr: 1.2 * s, life: 0, max: 2.2 });
      puffs.forEach(o => { o.life += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.gr * dt; });
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life > puffs[i].max) puffs.splice(i, 1);
      if (T > SMOKE_T + 1) { passTime(7); backToDoor(p); leaveScene(); say('mama', 'Fumar se acabó 🚬'); }
    },
    draw(c, t) {
      const W = VW, H = VH, z = ZONE[p.zone];
      sky(c, z, false);
      c.fillStyle = z.ground; c.fillRect(0, H * .72, W, H);
      const k = Math.min(W * .7, H * .55) / 48, s = MAMA.s * k, fx = W / 2, fy = H * .86;
      // banco, cenicero y cartel (a la misma escala que Mamá)
      c.fillStyle = '#8b5a2b'; c.fillRect(fx - 33 * k, fy - 32 * k, 21 * k, 3 * k); c.fillRect(fx - 33 * k, fy - 24 * k, 21 * k, 3.5 * k); c.fillRect(fx - 31 * k, fy - 21 * k, 2 * k, 13 * k); c.fillRect(fx - 16 * k, fy - 21 * k, 2 * k, 13 * k);
      c.fillStyle = '#6c757d'; rr(c, fx + 16 * k, fy - 26 * k, 7 * k, 22 * k, 2 * k); c.fillStyle = '#adb5bd'; ell(c, fx + 19.5 * k, fy - 26 * k, 4.5 * k, 1.6 * k);
      c.fillStyle = '#555'; c.fillRect(fx + 27 * k, fy - 50 * k, 1.6 * k, 42 * k); c.fillStyle = '#fff'; rr(c, fx + 20 * k, fy - 60 * k, 15 * k, 11 * k, 2 * k); emoji(c, '🚬', fx + 27.5 * k, fy - 54.5 * k, 7 * k);
      // Mamá de cuerpo entero (como drawPerson, con el brazo del cigarro movido)
      const L = MAMA, h = handAt(T);
      c.save(); c.translate(fx, fy); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 0, 0, 9, 3.2);
      c.lineCap = 'round'; c.strokeStyle = L.pants; c.lineWidth = 4.4; line(c, -3, -13, -3, -2); line(c, 3, -13, 3, -2);
      c.fillStyle = '#333'; circ(c, -3, -1.6, 2.3); circ(c, 3, -1.6, 2.3);
      c.fillStyle = L.shirt; rr(c, -7, -27, 14, 15.5, 5);
      c.strokeStyle = L.skin; c.lineWidth = 3.3; line(c, -7, -24, -9, -15);
      const hx = lerp(13, 4.5, h), hy = lerp(-17, -31.5, h), ex = lerp(11, 11, h), ey = lerp(-19, -24, h);
      c.beginPath(); c.moveTo(7, -24); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
      c.translate(0, -34.5); drawHeadAt(c, L, 'down'); c.translate(0, 34.5);
      // cigarro entre los dedos
      c.save(); c.translate(hx, hy); c.rotate(h > .5 ? 0 : -.35);
      c.fillStyle = '#d4a373'; c.fillRect(-1.2, -.5, 1.4, 1); c.fillStyle = '#fff'; c.fillRect(.2, -.5, 3.2, 1);
      c.fillStyle = Math.sin(t * 6) > 0 ? '#ff6b35' : '#e63946'; c.fillRect(3.4, -.5, .6, 1);
      c.restore();
      c.restore();
      // humo
      puffs.forEach(o => { c.globalAlpha = Math.max(0, .5 * (1 - o.life / o.max)); c.fillStyle = '#e9ecef'; circ(c, o.x, o.y, o.r); });
      c.globalAlpha = 1;
      // contador de tiempo arriba
      const left = Math.max(0, Math.ceil(SMOKE_T - T));
      sceneTitle(c, '🚬 Zona de fumadores', '');
      c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, VW / 2 - 95, 80, 190, 70, 18);
      text(c, 'Mamá está fumando', VW / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, VW / 2, 128, 30, '#e63946', '#fff');
    }
  });
}

/* ---------- Servicio ---------- */
// Adrian toca la puerta: 🚹 Hombres (entra con Papá), 🚻 Familiar (entran los tres), 🚺 Mujeres (no puede)
function startWC(p) {
  const q = S.bladder > 40 && Math.random() < .45 ? rint(1, 3) : 0;
  const people = Array.from({ length: q }, () => randLook(Math.random() < .3));
  const before = S.bladder, caca = S.poo > 50;
  let T = 0, door = -1, T0 = 0, asked = false, women = 0;
  const geo = () => { const W = VW, H = VH, cs = clamp(Math.min(W, H) / 170, 1.6, 3.2); return { W, H, cs, fl: H * .7, dh: 66 * cs, dw: Math.min(W * .24, 38 * cs) }; };
  enterScene({
    tap(x, y) {
      if (T < q || door >= 0 || x == null) return;
      const { W, cs, fl, dh, dw } = geo();
      for (let i = 0; i < 3; i++) {
        const cx = W * (.2 + i * .3);
        if (x > cx - dw / 2 - 6 && x < cx + dw / 2 + 6 && y > fl - dh - 6 && y < fl + 40 * cs) {
          if (i === 2) { women = T; speak('Eso es solo para mujeres. Ahí puede entrar Mamá.', 'mama'); }
          else { door = i; T0 = T; sfx.click(); }
          return;
        }
      }
    },
    update(dt) {
      T += dt;
      if (T >= q && door < 0 && !asked) { asked = true; speak('Elige el baño', 'mama'); }
      if (door >= 0) { if (cross(T - dt - T0, T - T0, 1.0)) sfx.pee(2); if (cross(T - dt - T0, T - T0, 3.1)) sfx.flush(); if (cross(T - dt - T0, T - T0, 3.6)) sfx.click(); }
      if (door >= 0 && T - T0 > 5) { S.bladder = 0; S.poo = 0; S.wc++; S.joy = clamp(S.joy + (before > 60 ? 6 : 2), 0, 100); passTime(5 + q); backToDoor(p); leaveScene(); S.warn = {}; say('adrian', caca ? 'Caca se acabó 🚽' : 'Pipí se acabó 🚽'); }
    },
    draw(c, t) {
      const { W, H, cs, fl, dh, dw } = geo();
      c.fillStyle = '#e8f6f8'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#cde7ec'; c.lineWidth = 2; for (let x = 0; x < W; x += 34) line(c, x, 0, x, fl); for (let y = 0; y < fl; y += 34) line(c, 0, y, W, y);
      c.fillStyle = '#bfa58a'; c.fillRect(0, fl, W, H - fl);
      // puertas un poco más altas que Mamá
      const tq = door >= 0 ? T - T0 : -1, inside = tq > .8 && tq < 3.6, choosing = T >= q && door < 0;
      const signs = ['🚹', '🚻', '🚺'];
      for (let i = 0; i < 3; i++) {
        const cx = W * (.2 + i * .3), x = cx - dw / 2;
        if (choosing && i < 2) { c.fillStyle = `rgba(255,210,63,${.5 + .4 * Math.sin(t * 5)})`; rr(c, x - 5, fl - dh - 5, dw + 10, dh + 10, 6); }
        c.fillStyle = '#3d5a80'; c.fillRect(x, fl - dh, dw, dh);
        c.fillStyle = i === door && inside ? '#e63946' : '#06d6a0'; circ(c, x + dw - 7 * cs, fl - dh * .45, 3 * cs);
        c.fillStyle = '#fff'; circ(c, cx, fl - dh * .74, 11 * cs); emoji(c, signs[i], cx, fl - dh * .74, 14 * cs);
      }
      const qx = W * .5 + 30 * cs, gap = Math.min(30 * cs, (W - 20 * cs - qx) / (q + .5));
      people.forEach((L, i) => { const slot = i - Math.min(q, T); if (slot < -.6) return; c.globalAlpha = clamp(1 + slot * 1.6, 0, 1); drawPerson(c, qx + slot * gap, H * .86, Object.assign({}, L, { s: L.s * cs }), t, false, 'left'); c.globalAlpha = 1; });
      // la familia: en la cola, esperando a elegir, andando hasta la puerta, dentro y saliendo
      const fam = [ADRIAN, PAPA, MAMA], goes = door === 0 ? [ADRIAN, PAPA] : fam;
      const qEnd = qx + (q - Math.min(q, T)) * gap, dx = W * (.2 + Math.max(0, door) * .3);
      fam.forEach((L, j) => {
        const base = qEnd + j * 15 * cs, by = H * .86 + (j ? 3 * cs : 0), go = door >= 0 && goes.includes(L);
        let x = base, face = 'left', walk = false;
        if (go) {
          const k = goes.indexOf(L), off = (k - (goes.length - 1) / 2);
          if (tq < .8) { x = lerp(base, dx + off * 6 * cs, tq / .8); face = 'up'; walk = true; }
          else if (inside) return;
          else { x = dx + off * 16 * cs; face = 'down'; }
        } else if (door >= 0) face = 'up';
        drawPerson(c, x, by, Object.assign({}, L, { s: L.s * cs }), t, walk, face, !j && door < 0 && before > 80 ? 1 : 0);
      });
      const tag = door === 0 ? '🚹 Hombres' : door === 1 ? '🚻 Familiar' : '🚻 Servicios';
      if (T < q) sceneTitle(c, tag, `Hay ${q} ${q === 1 ? 'persona' : 'personas'} esperando… ${Math.ceil(q - T)} s`);
      else if (choosing) {
        sceneTitle(c, '🚻 Elige el baño', 'Toca una puerta');
        if (women && T - women < 3.5) { c.fillStyle = 'rgba(255,255,255,.95)'; rr(c, 12, H * .14, W - 24, 64, 14); text(c, '👩 Eso es solo para mujeres.', W / 2, H * .14 + 20, 17, '#9b1c1c'); text(c, 'Ahí puede entrar Mamá.', W / 2, H * .14 + 44, 17, '#9b1c1c'); }
      }
      else if (inside) { sceneTitle(c, tag, ''); outlinedText(c, tq < 2.6 ? '🎵 la la la…' : '¡FLUSSSH! 🌊', W / 2, H * .25, 26, '#fff', '#1d7fb8'); }
      else if (tq >= 3.6) { sceneTitle(c, '🧼 ¡Lávate las manos!', ''); outlinedText(c, '¡Qué alivio! 😌', W / 2, H * .25, 30, '#fff', '#2a9d8f'); emoji(c, '🫧', W / 2 + Math.sin(t * 3) * 30, H * .62, 13 * cs); }
      else sceneTitle(c, tag, '');
    }
  });
}

/* ---------- Restaurante: primero se pide todo al camarero, luego se come ---------- */
const KID_DRINKS = [M('Agua', '💧', 2, 0, 1, 2), M('Zumo de naranja', '🍊', 3, 5, 1, 6), M('Batido de chocolate', '🥤', 4, 10, 1, 9), M('Horchata', '🥛', 3, 5, 1, 6)];
const ADULT_DRINKS = [M('Coca-Cola', '🥤', 3, 0, 1, 0), M('Cerveza', '🍺', 3, 0, 1, 0), M('Agua', '💧', 2, 0, 1, 0), M('Aquarius', '🧃', 3, 0, 1, 0)];
const COFFEES = [M('Café', '☕', 2, 0, 1, 0), M('Café con leche', '☕', 2, 0, 1, 0), M('Bombón', '☕', 2, 0, 1, 0)];
const COFFEES_MAMA = [...COFFEES, M('Café tocado de Baileys', '☕', 3, 0, 1, 0)];
const FAMILY = ['adrian', 'papa', 'mama'];
const whoName = w => w === 'adrian' ? kidName() : w === 'papa' ? 'Papá' : 'Mamá';
function restaurant(p) {
  const steps = [
    { k: 'p1', ask: 'el primero', title: '1️⃣ Primer plato', list: { adrian: p.p1, papa: p.p1, mama: p.p1 } },
    { k: 'p2', ask: 'el segundo', title: '2️⃣ Segundo plato', list: { adrian: p.p2, papa: p.p2, mama: p.p2 } },
    { k: 'pos', ask: 'el postre', title: '🍨 Postre o helado', list: { adrian: p.pos, papa: p.pos, mama: p.pos } },
    { k: 'beb', ask: 'la bebida', title: '🥤 Bebida', list: { adrian: KID_DRINKS, papa: ADULT_DRINKS, mama: ADULT_DRINKS } },
  ];
  const cafe = [{ k: 'cafe', ask: 'el café', title: '☕ Café', list: { papa: COFFEES, mama: COFFEES_MAMA } }];
  const order = { p1: {}, p2: {}, pos: {}, beb: {}, cafe: {} };
  // el camarero pregunta, uno a uno; al acabar la lista llama a done()
  const askAll = (list, done, first) => {
    const turns = []; list.forEach(st => FAMILY.forEach(w => { if (st.list[w]) turns.push([st, w]); }));
    let i = 0;
    const show = () => {
      const [st, who] = turns[i], items = st.list[who];
      const forTxt = who === 'adrian' ? `🧒 De ${kidName()}` : who === 'papa' ? '👨 De Papá' : '👩 De Mamá';
      const msg = `Elige ${st.ask} de ${whoName(who)}`;
      showPanel(`<div class="big-emoji">🧑‍🍳</div><h2>${p.name}</h2>
        <div class="info" style="font-size:20px;text-align:center"><b>${st.title}</b><br>${forTxt}</div>
        <div class="menu">${items.map((m, j) => `<button data-i="${j}"><span class="e">${m.e}</span>${m.n}<br><span class="p">${m.p} €</span></button>`).join('')}</div>
        ${first && i === 0 ? '<button class="btn blue" data-act="refill">🎒 Llenar la mochila</button>' : ''}
        ${first ? '<button class="btn ghost" data-act="close">Volver al parque</button>' : ''}`);
      panelCard.querySelectorAll('.menu button').forEach(b => b.onclick = () => {
        const m = items[+b.dataset.i]; order[st.k][who] = m; speak(m.n, 'adrian');
        panelCard.querySelectorAll('.menu button').forEach(x => x.disabled = true);
        setTimeout(() => { if (!panelCard.contains(b)) return; i++; if (i < turns.length) show(); else { panel.hidden = true; done(); } }, 1200);
      });
      bindPanel({ refill: refillBag });
      const prev = turns[i - 1], read = (!prev || prev[0].list[prev[1]] !== items) ? '. ' + items.map(m => m.n).join('. ') : '';
      speak((first && i === 0 ? `${p.name}. ` : '') + msg + read, 'camarero');
    };
    show();
  };
  const pay = k => { const v = Object.values(order[k]).reduce((a, m) => a + m.p, 0); S.money = Math.max(0, S.money - v); S.spent += v; };
  // se sientan y comen: primero, segundo, postre y la bebida; después, el café de los papás
  const sitAndEat = () => {
    ['p1', 'p2', 'pos', 'beb'].forEach(pay);
    const phases = ['p1', 'p2', 'pos', 'beb', 'pick', 'cafe', 'end'];
    let ph = 0, T = 0, wait = 0;
    enterScene({
      tap() { },
      update(dt) {
        if (phases[ph] === 'pick') return; // eligiendo el café
        T += dt;
        const k = phases[ph], eatT = k === 'beb' || k === 'cafe' ? 3 : 4;
        if (!wait && k !== 'end' && T < eatT - .3 && Math.floor(T / .6) !== Math.floor((T - dt) / .6)) (k === 'beb' || k === 'cafe') ? sfx.glu() : sfx.bite();
        if (k === 'end') { if (T > 2.5) { backToDoor(p); leaveScene(); closePanel(); } return; }
        if (T > eatT && !wait) {
          wait = 1;
          const mine = order[k].adrian;
          if (mine) {
            S.full = clamp(S.full + mine.f, 0, 100); S.joy = clamp(S.joy + mine.j, 0, 100);
            S.bladder = clamp(S.bladder + (mine.dr ? 18 : 4), 0, 100);
            S.eats.push(mine.n);
            if (mine.dr) S.lastDrink = S.time; else S.pooLoad += mine.f;
            say('adrian', `${mine.n} se acabó ${mine.e}`);
          }
          passTime(k === 'beb' || k === 'cafe' ? 5 : 15);
        }
        if (wait && T > eatT + 2.2) {
          ph++; T = 0; wait = 0;
          if (phases[ph] === 'pick') { noteEl.hidden = true; askAll(cafe, () => { pay('cafe'); ph++; T = 0; }, false); }
          if (phases[ph] === 'end') say('adrian', `${S.time >= 1140 ? 'Cenar' : 'Comer'} se acabó 🍽️`);
        }
      },
      draw(c, t) {
        const k = phases[ph], eatT = k === 'beb' || k === 'cafe' ? 3 : 4;
        const left = Math.max(0, 1 - T / (eatT - .3));
        const food = ['p1', 'p2', 'pos'].includes(k) ? order[k] : {};
        const cups = k === 'cafe' ? order.cafe : ['pick', 'end'].includes(k) ? {} : order.beb;
        const cupSz = k === 'beb' || k === 'cafe' ? left : 1;
        drawTable(c, t, p, { food, foodSz: left, cups, cupSz, msg: (k === 'beb' || k === 'cafe') ? '¡Glu, glu! 🥤' : ['p1', 'p2', 'pos'].includes(k) ? '¡Ñam, ñam! 😋' : '', eating: T < eatT - .3 && !wait });
      }
    });
  };
  askAll(steps, sitAndEat, true);
}

/* Mesa con sillas: personas, mesa, sillas y comida a la misma escala */
function drawTable(c, t, p, o) {
  const W = VW, H = VH, u = clamp(Math.min(W / 150, (H - 90) / 62), 1.6, 4); // u = unos 3,7 cm
  const fy = Math.min(H * .9, H * .5 + 45 * u); // suelo bajo la mesa
  // pared y suelo
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe8c2'); g.addColorStop(1, '#f3c98b'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#c98b5a'; c.fillRect(0, fy - 16 * u, W, H); // suelo
  c.fillStyle = '#b07a45'; c.fillRect(0, fy - 16 * u, W, 2 * u); // zócalo
  // ventana y planta
  c.fillStyle = '#fff'; rr(c, W * .06, fy - 62 * u, 26 * u, 22 * u, 2 * u); c.fillStyle = '#9fd8f5'; rr(c, W * .06 + 1.5 * u, fy - 60.5 * u, 23 * u, 19 * u, 1.5 * u);
  emoji(c, p.emoji, W * .06 + 13 * u, fy - 51 * u, 12 * u);
  emoji(c, '🪴', W * .92, fy - 24 * u, 16 * u);
  // pizarra del menú y lámpara
  c.fillStyle = '#6b3e1f'; rr(c, W * .94 - 30 * u, fy - 66 * u, 26 * u, 20 * u, 1.5 * u); c.fillStyle = '#2f3e46'; rr(c, W * .94 - 29 * u, fy - 65 * u, 24 * u, 18 * u, 1 * u);
  text(c, 'MENÚ', W * .94 - 17 * u, fy - 61 * u, 4 * u, '#fff'); c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) c.fillRect(W * .94 - 25 * u, fy - (57 - i * 3.5) * u, 16 * u, .8 * u);
  c.strokeStyle = '#555'; c.lineWidth = 1.5; line(c, W / 2, 0, W / 2, fy - 70 * u); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(W / 2, fy - 64 * u, 7 * u, Math.PI, TAU); c.fill();
  // sillas (respaldo) detrás de cada uno
  const cx = W / 2, seat = { mama: 14, adrian: 19, papa: 14 }, xs = { mama: cx - 38 * u, adrian: cx, papa: cx + 38 * u };
  const L = { adrian: ADRIAN, papa: PAPA, mama: MAMA };
  FAMILY.forEach(w => { const x = xs[w], sy = fy - seat[w] * u; c.fillStyle = '#8b5a2b'; rr(c, x - 10 * u, sy - 22 * u, 20 * u, 24 * u, 2 * u); c.fillStyle = '#a0522d'; rr(c, x - 8 * u, sy - 20 * u, 16 * u, 14 * u, 1.5 * u); });
  // familia sentada (la cadera en el asiento)
  FAMILY.forEach(w => { const s = L[w].s * u; drawPerson(c, xs[w], fy - seat[w] * u + 13 * s, Object.assign({}, L[w], { s }), t, false, 'down'); });
  // mesa (75 cm de alto) con mantel
  const top = fy - 20 * u, tw = 124 * u;
  c.fillStyle = '#e9e9e9'; rr(c, cx - tw / 2, top, tw, 3 * u, 1 * u);
  c.fillStyle = '#fff'; c.fillRect(cx - tw / 2, top + 1.5 * u, tw, 14 * u);
  c.fillStyle = '#e63946'; for (let x = cx - tw / 2; x < cx + tw / 2; x += 8 * u) c.fillRect(x, top + 12 * u, 4 * u, 3.5 * u);
  c.fillStyle = '#6b3e1f'; c.fillRect(cx - tw / 2 + 4 * u, top + 15.5 * u, 3 * u, 4.5 * u); c.fillRect(cx + tw / 2 - 7 * u, top + 15.5 * u, 3 * u, 4.5 * u);
  // plato delante de cada uno y vaso o taza al lado
  FAMILY.forEach(w => {
    const x = xs[w], m = o.food[w], d = o.cups[w];
    c.fillStyle = '#fff'; ell(c, x, top + .5 * u, 9 * u, 2.4 * u); c.strokeStyle = '#ccc'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, top + .5 * u, 9 * u, 2.4 * u, 0, 0, TAU); c.stroke();
    const fz = typeof o.foodSz === 'object' ? o.foodSz[w] : o.foodSz, cz = typeof o.cupSz === 'object' ? o.cupSz[w] : o.cupSz;
    if (m && fz > .05) foodIcon(c, m.e, x, top - 4.5 * u, 10 * u * (.35 + .65 * fz));
    if (d && cz > .05) emoji(c, d.e, x + 13 * u, top - 3.5 * u, 7 * u * (.4 + .6 * cz));
  });
  if (o.msg && o.eating && Math.floor(t * 2) % 2 === 0) outlinedText(c, o.msg, cx, fy - 58 * u, 22, '#fff', '#b5452b');
  sceneTitle(c, p.name, '');
}

/* ---------- Comer ---------- */
const DESSERTS = ['Crema catalana', 'Helado', 'Churros', 'Algodón de azúcar'];
function startEat(p, item) {
  S.money = Math.max(0, S.money - item.p); S.spent += item.p;
  let T = 0;
  enterScene({
    tap() { },
    update(dt) {
      T += dt;
      if (T < 3.6 && Math.floor(T / .6) !== Math.floor((T - dt) / .6)) item.dr ? sfx.glu() : sfx.bite();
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
      const left = Math.max(0, 1 - T / 3.6);
      drawTable(c, t, p, { food: item.dr ? {} : { adrian: item }, foodSz: left, cups: item.dr ? { adrian: item } : {}, cupSz: left, msg: item.dr ? '¡Glu, glu! 🥤' : '¡Ñam, ñam! 😋', eating: T < 3.6 });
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
  const w = mapCv.clientWidth || 300, h = w * WH / WW, d = Math.min(2, window.devicePixelRatio || 1) * UIZ;
  mapCv.width = w * d; mapCv.height = h * d; mapCv.style.height = h + 'px';
  const c = mapCv.getContext('2d'); mapScale = w / WW;
  c.setTransform(d * mapScale, 0, 0, d * mapScale, 0, 0);
  c.drawImage(ground, 0, 0, WW, WH);
  ZONES.forEach(z => { const a = (z.a0 + z.a1) / 2, q = P(a, 1460); c.globalAlpha = .75; text(c, z.name, clamp(q.x, 500, WW - 500), clamp(q.y, 110, WH - 90), 130, '#0b3a5c', 'center', 900); c.globalAlpha = 1; });
  PLACES.forEach(p => {
    const col = p.type === 'ride' ? '#e63946' : p.type === 'wc' ? '#26a69a' : p.type === 'smoke' ? '#6c757d' : p.type === 'hotel' ? '#6a4c93' : '#ff9f1c';
    const R = p.type === 'ride' ? 88 : p.type === 'smoke' ? 55 : 70;
    c.fillStyle = col; circ(c, p.x, p.y, R);
    c.fillStyle = '#fff'; circ(c, p.x, p.y, R - 12);
    drawIco(c, p.type === 'wc' ? 'wc' : p.emoji, p.x, p.y, (R - 12) * 1.9);
    if (p.type === 'ride' && saved.stamps[p.id]) drawIco(c, 'si', p.x + R * .8, p.y - R * .8, 76);
  });
  c.fillStyle = '#e63946'; c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(A.x, A.y, 70, 0, TAU); c.fill(); c.stroke();
  text(c, 'A', A.x, A.y + 6, 84, '#fff', 'center', 900);
}
mapCv.addEventListener('pointerdown', e => {
  const r = mapCv.getBoundingClientRect(); const k = WW / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; // vale también con el mapa ampliado en tablet
  let best = null, bd = 140; PLACES.forEach(p => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } });
  if (best) { closeMap(); goTo(best); }
});
function closeMap() { mapModal.hidden = true; if (S.mode === 'map') S.mode = 'world'; }
function nearestOf(type) { let best = null, bd = 1e9; PLACES.forEach(p => { if (type(p)) { const d = Math.hypot(p.x - A.x, p.y - A.y); if (d < bd) { bd = d; best = p; } } }); return best; }
$('#mapClose').onclick = closeMap;
$('#mapWc').onclick = () => { closeMap(); goTo(nearestOf(p => p.type === 'wc')); };
$('#mapFood').onclick = () => { closeMap(); goTo(nearestOf(p => p.type === 'food' || p.type === 'kiosk')); };
$('#mapHotel').onclick = () => { closeMap(); goTo(PLACES.find(p => p.id === 'hotel')); };
$('#btnMap').onclick = () => { if (S && S.loc === 'hotel') { if (S.mode === 'world') hotelMenu(); } else openMap(); };
actionBtn.onclick = () => {
  if (S.loc === 'hotel' && S.harea === 'buffet' && S.mode === 'world') { hotelGo('mesa'); return; } // comedor: ✅ Ya está → a la mesa
  if (nearPlace && S.mode === 'world' && S.loc !== 'hotel') openPlace(nearPlace);
};

/* ---------- Mochila de Papá ---------- */
const BAG = [
  { k: 'agua', n: 'Agua', e: '💧', dr: 1, f: 0, j: 3, max: 3, p: 1 },
  { k: 'platano', n: 'Plátano', e: '🍌', f: 15, j: 5, max: 2, p: 1 },
  { k: 'bocadillo', n: 'Bocadillo', e: '🥖', f: 35, j: 5, max: 2, p: 3 },
  { k: 'cruasan', n: 'Cruasán', e: '🥐', f: 20, j: 7, max: 2, p: 2 },
  { k: 'rosquilletas', n: 'Rosquilletas', e: '🥨', f: 15, j: 6, max: 2, p: 2 },
];
const fullBag = () => { const b = {}; BAG.forEach(x => b[x.k] = x.max); return b; };
function openBag(onlyFood) {
  if (S.mode !== 'world' && S.mode !== 'panel') return;
  S.mode = 'panel';
  const items = BAG.filter(b => !onlyFood || !b.dr);
  showPanel(`<div class="big-emoji">🎒</div><h2 style="text-align:center">Mochila de Papá</h2>
    <div class="menu">${items.map(b => `<button data-k="${b.k}" ${S.bag[b.k] > 0 ? '' : 'disabled'}><span class="e">${b.e}</span>${b.n}<br><span class="p">Quedan ${S.bag[b.k]}</span></button>`).join('')}</div>
    <p class="small">Se llena en los restaurantes, la heladería y las palomitas.</p>
    <button class="btn ghost" data-act="close">Cerrar</button>`);
  panelCard.querySelectorAll('.menu button').forEach(b => b.onclick = () => { const it = BAG.find(x => x.k === b.dataset.k); speak(it.n, 'adrian'); useBag(it); });
  bindPanel({});
  const left = items.filter(b => S.bag[b.k] > 0);
  speak(left.length ? 'La mochila. ' + left.map(b => b.n).join('. ') : 'La mochila está vacía', 'papa');
}
$('#btnBag').onclick = () => { if (S && S.mode === 'world') openBag(); };
function refillBag() {
  const cost = BAG.reduce((a, b) => a + (b.max - S.bag[b.k]) * b.p, 0);
  if (!cost) { speak('La mochila ya está llena', 'papa'); toast('🎒 La mochila ya está llena'); return; }
  S.bag = fullBag(); S.money = Math.max(0, S.money - cost); S.spent += cost;
  speak('Mochila llena', 'papa'); toast(`🎒 Mochila llena · ${cost} €`);
}
// Beber o comer de la mochila: cada toque, un trago o un mordisco (4 en total)
function useBag(it) {
  S.bag[it.k]--;
  let T = 0, bites = 0, anim = -9, endT = 0;
  enterScene({
    tap() { if (bites < 4 && T - anim > .9) { bites++; anim = T; it.dr ? sfx.glu() : sfx.bite(); if (bites === 4) endT = T + 1.6; } },
    update(dt) {
      T += dt;
      if (endT && T > endT) {
        if (it.dr) { S.bladder = clamp(S.bladder + 18, 0, 100); S.lastDrink = S.time; passTime(3); }
        else { S.full = clamp(S.full + it.f, 0, 100); S.pooLoad += it.f; S.bladder = clamp(S.bladder + 4, 0, 100); passTime(5); }
        S.joy = clamp(S.joy + it.j, 0, 100); S.eats.push(it.n);
        leaveScene(); say('adrian', it.dr ? 'Beber se acabó 💧' : `${it.n} se acabó ${it.e}`);
      }
    },
    draw(c, t) {
      const W = VW, H = VH, z = ZONE[S.zone ? S.zone.id : 'med'] || ZONES[0];
      sky(c, z, false); c.fillStyle = z.ground; c.fillRect(0, H * .72, W, H);
      const k = Math.min(W * .8, H * .62) / 38, s = ADRIAN.s * k, fx = W / 2, fy = H * .88;
      const a = T - anim, h = a < .3 ? smooth(a / .3) : a < .7 ? 1 : a < 1 ? 1 - smooth((a - .7) / .3) : 0; // mano a la boca
      const L = ADRIAN;
      c.save(); c.translate(fx, fy); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 0, 0, 9, 3.2);
      c.lineCap = 'round'; c.strokeStyle = L.pants; c.lineWidth = 4.4; line(c, -3, -13, -3, -2); line(c, 3, -13, 3, -2);
      c.fillStyle = '#333'; circ(c, -3, -1.6, 2.3); circ(c, 3, -1.6, 2.3);
      c.fillStyle = L.shirt; rr(c, -7, -27, 14, 15.5, 5);
      c.strokeStyle = L.skin; c.lineWidth = 3.3; line(c, -7, -24, -9, -15);
      const hx = lerp(12, 4, h), hy = lerp(-17, -29, h);
      c.beginPath(); c.moveTo(7, -24); c.lineTo(11, lerp(-19, -24, h)); c.lineTo(hx, hy); c.stroke();
      c.translate(0, -34.5); drawHeadAt(c, L, 'down'); c.translate(0, 34.5);
      const left = 1 - Math.min(bites, 4) / 4;
      if (it.dr) { // botella de agua (medio litro: unos 6 de alto)
        c.save(); c.translate(hx + 1.5, hy - 2); c.rotate(h * -1.9);
        c.fillStyle = 'rgba(200,235,255,.75)'; rr(c, -1.6, -3.5, 3.2, 7, 1);
        c.fillStyle = '#4aa3df'; const lv = 6.4 * Math.max(left, a < 1 ? left + .25 * (1 - h) : left); rr(c, -1.4, 3.3 - Math.min(6.4, lv), 2.8, Math.min(6.4, lv), .8);
        c.fillStyle = '#1d7fb8'; c.fillRect(-1, -4.6, 2, 1.2);
        c.restore();
      } else if (left > 0) emoji(c, it.e, hx + 2, hy - 2, 7 * (.4 + .6 * left));
      c.restore();
      if (a < .9 && bites) outlinedText(c, it.dr ? '¡Glu, glu! 💧' : '¡Ñam! 😋', W / 2, H * .25, 26, '#fff', '#1d7fb8');
      sceneTitle(c, `🎒 ${it.n}`, bites < 4 ? (it.dr ? '👆 Toca la pantalla para beber' : '👆 Toca la pantalla para comer') : '');
      outlinedText(c, `${Math.min(bites, 4)} / 4`, W / 2, H * .18, 24, '#fff', '#1d7fb8');
    }
  });
}
// Ventana con opciones cuando alguien pregunta por beber, comer, pipí o caca
function needPopup(kind, who, msg) {
  if (S.mode !== 'world') return false;
  S.mode = 'panel';
  const food = BAG.some(b => !b.dr && S.bag[b.k] > 0), opts = [];
  if (kind === 'beber') { if (S.bag.agua > 0) opts.push(['bagdrink', '💧 Agua de la mochila', 'Agua de la mochila']); opts.push(['rest', '🍽️ Ir a un restaurante', 'Ir a un restaurante']); }
  else if (kind === 'comer') { if (food) opts.push(['bageat', '🎒 Comida de la mochila', 'Comida de la mochila']); opts.push(['rest', '🍽️ Ir a un restaurante', 'Ir a un restaurante']); opts.push(['ice', '🍦 Ir a la heladería', 'Ir a la heladería']); }
  else opts.push(['wc', '🚻 Ir al baño', 'Ir al baño']);
  opts.push(['no', '❌ Ahora no', 'Ahora no']);
  showPanel(`<div class="big-emoji">${WHO_EMOJI[who]}</div><h2 style="text-align:center">${msg}</h2>
    ${opts.map(o => `<button class="btn big ${o[0] === 'no' ? 'ghost' : o[0] === 'wc' ? 'blue' : 'orange'}" style="font-size:21px;padding:16px" data-act="${o[0]}">${o[1]}</button>`).join('')}`);
  const go = p => { closePanel(); if (p) goTo(p); };
  bindPanel({
    bagdrink: () => { closePanel(); useBag(BAG[0]); },
    bageat: () => openBag(true),
    rest: () => go(nearestOf(p => p.type === 'food')),
    ice: () => go(PLACES.find(p => p.id === 'heladeria')),
    wc: () => go(nearestOf(p => p.type === 'wc')),
    no: () => { closePanel(); speak('Ahora no', 'adrian'); },
  });
  speak(msg, who); speak(opts.map(o => o[2]).join('. '), who === 'adrian' ? 'mama' : who);
  return true;
}

/* ---------- SONIDOS: los crea el propio juego (sin archivos ni derechos de autor) ----------
   Volumen de los efectos más bajo que la voz. Se pueden quitar en ⚙️ Mis datos. */
const SND = { ctx: null, master: null, loops: [], nb: null };
const sndOn = () => saved.sound !== false;
function actx() {
  try {
    if (!SND.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      SND.ctx = new AC(); SND.master = SND.ctx.createGain(); SND.master.gain.value = .35; SND.master.connect(SND.ctx.destination);
    }
    if (SND.ctx.state === 'suspended') SND.ctx.resume();
  } catch (e) { return null; }
  return SND.ctx;
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => actx(), { passive: true }));
function noiseBuf(c) { if (!SND.nb) { SND.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = SND.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return SND.nb; }
// un tono: f = frecuencia, dur = duración (s); o: type, vol, when, to (frecuencia final), a (ataque)
function tone(f, dur, o = {}) {
  if (!sndOn()) return; const c = actx(); if (!c) return;
  const t0 = c.currentTime + (o.when || 0), osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || .3, t0 + (o.a || .01)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  osc.connect(g); g.connect(SND.master); osc.start(t0); osc.stop(t0 + dur + .05);
}
// un ruido filtrado (agua, viento, cisterna…): o: f (tipo de filtro), freq, freqTo, q, vol, when, a
function noise(dur, o = {}) {
  if (!sndOn()) return; const c = actx(); if (!c) return;
  const t0 = c.currentTime + (o.when || 0), src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf(c); src.loop = true;
  fl.type = o.f || 'lowpass'; fl.frequency.setValueAtTime(o.freq || 1000, t0); if (o.freqTo) fl.frequency.exponentialRampToValueAtTime(o.freqTo, t0 + dur); fl.Q.value = o.q || 1;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || .3, t0 + (o.a || .01)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  src.connect(fl); fl.connect(g); g.connect(SND.master); src.start(t0, Math.random()); src.stop(t0 + dur + .05);
}
// sonido continuo (se para al cambiar de escena): devuelve { set(vol, freq), stop() }
function loopNoise(o = {}) {
  const dummy = { set() { }, stop() { } };
  if (!sndOn()) return dummy; const c = actx(); if (!c) return dummy;
  const src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf(c); src.loop = true; fl.type = o.f || 'lowpass'; fl.frequency.value = o.freq || 800; fl.Q.value = o.q || 1;
  g.gain.value = .0001; g.gain.setTargetAtTime(o.vol || .15, c.currentTime, .15);
  src.connect(fl); fl.connect(g); g.connect(SND.master); src.start(0, Math.random());
  const h = { set(v, f) { g.gain.setTargetAtTime(Math.max(.0001, v), c.currentTime, .08); if (f) fl.frequency.setTargetAtTime(f, c.currentTime, .08); }, stop() { try { g.gain.setTargetAtTime(.0001, c.currentTime, .08); src.stop(c.currentTime + .4); } catch (e) { } } };
  SND.loops.push(h); return h;
}
function loopTone(f, o = {}) {
  const dummy = { set() { }, stop() { } };
  if (!sndOn()) return dummy; const c = actx(); if (!c) return dummy;
  const osc = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
  osc.type = o.type || 'sawtooth'; osc.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = o.lp || 400;
  g.gain.value = .0001; g.gain.setTargetAtTime(o.vol || .08, c.currentTime, .2);
  osc.connect(fl); fl.connect(g); g.connect(SND.master); osc.start();
  const h = { set(v, fr) { g.gain.setTargetAtTime(Math.max(.0001, v), c.currentTime, .1); if (fr) osc.frequency.setTargetAtTime(fr, c.currentTime, .1); }, stop() { try { g.gain.setTargetAtTime(.0001, c.currentTime, .08); osc.stop(c.currentTime + .4); } catch (e) { } } };
  SND.loops.push(h); return h;
}
// musiquita que se repite (feria, dibujos de la tele)
function loopMusic(notes, step = .22, vol = .07, type = 'triangle') {
  if (!sndOn()) return { stop() { } };
  let i = 0; const play = () => { const n = notes[i % notes.length]; if (n) tone(n, step * .9, { type, vol }); i++; };
  play(); const id = setInterval(play, step * 1000);
  const h = { set() { }, stop() { clearInterval(id); } }; SND.loops.push(h); return h;
}
const cross = (a, b, k) => a < k && b >= k; // ¿ha pasado justo ahora por el segundo k?
// chorro de agua: ruido que tiembla (o.wob veces por segundo) + burbujitas (o.bub por segundo, tono entre o.bf)
function stream(dur, o = {}) {
  if (!sndOn()) return; const c = actx(); if (!c) return;
  const w = o.when || 0, t0 = c.currentTime + w, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  src.buffer = noiseBuf(c); src.loop = true; fl.type = o.f || 'bandpass'; fl.frequency.value = o.freq || 1500; fl.Q.value = o.q || 1;
  const v = o.vol || .2, up = Math.min(o.a || .12, dur / 3), down = Math.min(o.r || .35, dur / 2);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + up); g.gain.setValueAtTime(v, t0 + dur - down); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  lfo.type = 'triangle'; lfo.frequency.value = o.wob || 8; lg.gain.value = v * (o.depth || .45); lfo.connect(lg); lg.connect(g.gain);
  src.connect(fl); fl.connect(g); g.connect(SND.master); src.start(t0, Math.random()); src.stop(t0 + dur + .05); lfo.start(t0); lfo.stop(t0 + dur + .05);
  const n = Math.floor(dur * (o.bub || 0)), bf = o.bf || [500, 1500];
  for (let i = 0; i < n; i++) { const f = rnd(bf[0], bf[1]); tone(f, rnd(.03, .07), { vol: o.bv || .05, when: w + Math.random() * (dur - .1), to: f * rnd(1.4, 2), a: .004 }); }
}
// goteo continuo (ducha): gotitas sueltas mientras dure la escena
function loopDrops(rate = 14, bf = [1800, 4200], vol = .035) {
  if (!sndOn()) return { stop() { } };
  const id = setInterval(() => { for (let i = 0; i < rate / 10; i++) { const f = rnd(bf[0], bf[1]); tone(f, rnd(.02, .05), { vol, when: Math.random() * .1, to: f * 1.7, a: .003 }); } }, 100);
  const h = { set() { }, stop() { clearInterval(id); } }; SND.loops.push(h); return h;
}
function sndStopAll() { SND.loops.forEach(h => h.stop()); SND.loops = []; }
const FAIR = [523, 659, 784, 659, 523, 659, 784, 1047, 988, 784, 659, 587, 523, 0, 392, 0];
const CARTOON = [659, 784, 880, 784, 659, 0, 523, 587, 659, 0, 784, 880, 988, 1047, 0, 0];
const sfx = {
  click() { noise(.035, { f: 'highpass', freq: 2500, vol: .35 }); },
  bip() { tone(1900, .09, { type: 'square', vol: .12 }); tone(2400, .14, { type: 'square', vol: .12, when: .13 }); },
  unlock() { noise(.05, { f: 'bandpass', freq: 1800, q: 2, vol: .4 }); tone(180, .07, { type: 'square', vol: .08, when: .03 }); },
  door() { noise(.6, { f: 'lowpass', freq: 500, vol: .18, a: .15 }); },
  ding() { tone(1318, 1.2, { vol: .22 }); tone(2637, .6, { vol: .06 }); tone(1047, 1.5, { vol: .22, when: .38 }); tone(2093, .7, { vol: .05, when: .38 }); },
  // cisterna: clic del botón, golpe de agua con gorgoteo y luego el depósito que se vuelve a llenar
  flush() {
    noise(.04, { f: 'bandpass', freq: 1400, q: 2, vol: .5 }); tone(140, .06, { type: 'square', vol: .05 });
    stream(2.3, { freq: 700, q: .5, vol: .5, wob: 4, depth: .3, when: .2, a: .15, r: 1, bub: 45, bf: [160, 520], bv: .09 });
    noise(2.0, { f: 'lowpass', freq: 600, freqTo: 180, vol: .3, when: .2, a: .1 });
    stream(2.6, { f: 'highpass', freq: 2600, vol: .05, wob: 2, depth: .2, when: 2.1, a: .5, r: 1 });
  },
  // pipí: chorrito fino que cae en agua (empieza, sigue y se corta)
  pee(dur = 2) { stream(dur, { freq: 3000, q: 2.2, vol: .15, wob: 9, depth: .5, a: .25, r: .4, bub: 28, bf: [1300, 2600], bv: .045 }); },
  tap() { stream(1.5, { freq: 1700, q: .7, vol: .2, wob: 12, depth: .35, a: .1, r: .3, bub: 35, bf: [600, 1500], bv: .05 }); }, // grifo
  splash(p = 1) { noise(.3, { f: 'lowpass', freq: 3000, freqTo: 500, vol: .45 * p }); stream(.8, { freq: 1100, q: .5, vol: .2 * p, wob: 5, a: .02, r: .6, bub: 40 * p, bf: [350, 1300], bv: .07 * p }); },
  whoosh(dur = .9) { noise(dur, { f: 'bandpass', freq: 350, freqTo: 2600, q: 1.4, vol: .35, a: dur * .4 }); },
  clack() { noise(.025, { f: 'bandpass', freq: 1700, q: 3, vol: .5 }); tone(130, .04, { type: 'square', vol: .06 }); },
  beep() { tone(880, .18, { type: 'square', vol: .1 }); },
  thump() { tone(90, .35, { type: 'sine', vol: .45, to: 45 }); noise(.25, { freq: 300, vol: .3 }); },
  bite() { noise(.07, { f: 'bandpass', freq: 2600, q: 1.5, vol: .3 }); noise(.05, { f: 'bandpass', freq: 1800, vol: .2, when: .09 }); },
  glu() { for (let i = 0; i < 3; i++) tone(420 - i * 60, .09, { vol: .18, when: i * .13, to: 260 }); },
  lighter() { noise(.03, { f: 'highpass', freq: 3000, vol: .4 }); noise(.35, { f: 'bandpass', freq: 700, vol: .2, when: .05, a: .08 }); },
  scratch() { noise(.13, { f: 'bandpass', freq: rnd(3600, 5600), q: 3, vol: .14, a: .04 }); }, // cepillo: ras-ras
  creak() { tone(180, .5, { type: 'sawtooth', vol: .04, to: 260 }); },
  rustle() { noise(.6, { f: 'bandpass', freq: 3000, q: .8, vol: .12, a: .1 }); },
  birds() { for (let i = 0; i < 6; i++) { const w = i * .45 + Math.random() * .2; tone(2800 + Math.random() * 900, .09, { vol: .08, when: w, to: 3800 }); tone(3200 + Math.random() * 600, .08, { vol: .07, when: w + .12, to: 2600 }); } },
  pssh() { noise(.3, { f: 'highpass', freq: 1800, vol: .3, a: .02 }); },
};

/* ---------- DÍA Y NOCHE: atardece a las 19:00 y es de noche a las 20:00 ---------- */
function dayLight() {
  const m = S && S.time;
  if (!(m >= 0)) return { dark: 0, warm: 0, night: false };
  if (m >= 1200) return { dark: .7, warm: 0, night: true };
  if (m >= 1140) { const k = (m - 1140) / 60; return { dark: .7 * smooth(k), warm: Math.sin(k * Math.PI), night: k > .75 }; }
  if (m < 540) { const k = clamp((m - 480) / 60, 0, 1); return { dark: .4 * (1 - smooth(k)), warm: .8 * (1 - k), night: false }; }
  return { dark: 0, warm: 0, night: false };
}
const STARS = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * .6, r: .6 + Math.random() * 1.4, ph: Math.random() * 6 }));
function nightSky(c, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050b1f'); g.addColorStop(.6, '#13254a'); g.addColorStop(1, '#2b3f6b');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  STARS.forEach(s => { c.globalAlpha = .45 + .55 * Math.abs(Math.sin(t * 1.3 + s.ph)); c.fillStyle = '#fff'; circ(c, s.x * W, s.y * H, s.r); });
  c.globalAlpha = 1;
  const mx = W * .82, my = Math.max(H * .2, 125), mr = Math.min(W, H) * .05;
  c.fillStyle = 'rgba(255,250,220,.15)'; circ(c, mx, my, mr * 1.8);
  c.fillStyle = '#fff6d5'; circ(c, mx, my, mr); c.fillStyle = 'rgba(200,190,160,.5)'; circ(c, mx - mr * .3, my - mr * .2, mr * .2); circ(c, mx + mr * .25, my + mr * .3, mr * .14);
}
let LAMPS = null;
function lampSpots() {
  if (LAMPS) return LAMPS; LAMPS = [];
  edges.forEach(([a, b]) => { const A2 = nodes[a], B2 = nodes[b], l = Math.hypot(B2.x - A2.x, B2.y - A2.y), n = Math.floor(l / 170); for (let i = 1; i <= n; i++) { const q = i / (n + 1); LAMPS.push({ x: lerp(A2.x, B2.x, q) + (B2.y - A2.y) / l * 34, y: lerp(A2.y, B2.y, q) - (B2.x - A2.x) / l * 34 }); } });
  return LAMPS;
}
// oscurece el parque y enciende farolas, ventanas y luces de las atracciones
function parkNight(t, vis) {
  const DL = dayLight(); if (DL.dark < .01 && DL.warm < .01) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (DL.warm > .01) { ctx.fillStyle = `rgba(255,120,40,${.16 * DL.warm})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.fillStyle = `rgba(6,12,45,${DL.dark})`; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.restore();
  const on = clamp((DL.dark - .2) / .4, 0, 1); if (on <= 0) return;
  ctx.fillStyle = '#2b2d42'; lampSpots().forEach(L => { if (vis(L.x, L.y, 90)) ctx.fillRect(L.x - 1.2, L.y - 26, 2.4, 26); }); // postes de las farolas
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  lampSpots().forEach(L => { if (!vis(L.x, L.y, 90)) return; const g = ctx.createRadialGradient(L.x, L.y - 8, 2, L.x, L.y - 8, 55); g.addColorStop(0, `rgba(255,180,80,${.38 * on})`); g.addColorStop(1, 'rgba(255,180,80,0)'); ctx.fillStyle = g; circ(ctx, L.x, L.y - 8, 55); ctx.fillStyle = `rgba(255,230,160,${on})`; circ(ctx, L.x, L.y - 27, 3.5); });
  PLACES.forEach(p => {
    if (!vis(p.x, p.y, p.r + 80)) return;
    if (p.type === 'ride') { const n = 10, cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff']; for (let i = 0; i < n; i++) { const a = i / n * TAU, on2 = (Math.floor(t * 4) + i) % 3 !== 0; if (!on2) continue; ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = .9 * on; circ(ctx, p.x + Math.cos(a) * p.r * .9, p.y - (p.topH || 100) * .5 + Math.sin(a) * p.r * .35, 4); } ctx.globalAlpha = 1; }
    else { const g = ctx.createRadialGradient(p.x, p.y - 30, 5, p.x, p.y - 30, p.r * 1.1); g.addColorStop(0, `rgba(255,200,120,${.4 * on})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; circ(ctx, p.x, p.y - 30, p.r * 1.1); }
  });
  ctx.restore();
}

/* =========================================================
   HOTEL JAIME I  (juego aparte, enlazado con el parque)
   Mismo control que el parque: arrastrar = mirar · dos dedos = zoom ·
   doble toque = andar · un toque en algo = "¿…?" Sí / No.
   Misma escala que el parque: 1 metro ≈ 26 (Papá ≈ 1,85 m, Mamá ≈ 1,70 m, Adrian ≈ 1,30 m).
   Medidas reales: puerta 0,9 × 2,1 m · cama 1 × 2 m · armario 1,2 × 2,2 m · mostrador 1,1 m de alto.
   ========================================================= */
const HOTEL_NAME = 'Hotel Jaime I';
const RECEP = { s: 1.05, skin: '#eac09a', hair: '#2b1d14', shirt: '#1d3557', pants: '#1d3557', style: 'bun', ph: 2 };
const PIJAMA = { shirt: '#8ecae6', pants: '#8ecae6' }, ROPA = { shirt: ADRIAN.shirt, pants: ADRIAN.pants };
const ROPA_PA = { shirt: PAPA.shirt, pants: PAPA.pants }, ROPA_MA = { shirt: MAMA.shirt, pants: MAMA.pants };
function setPijama(on) { S.pijama = on; S.banador = false; Object.assign(ADRIAN, on ? PIJAMA : ROPA); ADRIAN.style = on ? 'short' : 'cap'; /* en pijama, sin gorra */ [ADRIAN, PAPA, MAMA].forEach(L => delete L.trunks); Object.assign(PAPA, ROPA_PA); Object.assign(MAMA, ROPA_MA); }
// bañador: Adrian rojo, Papá azul oscuro y Mamá bañador entero naranja (piernas y brazos al aire)
function setBanador() {
  setPijama(false); S.banador = true;
  Object.assign(ADRIAN, { shirt: ADRIAN.skin, pants: ADRIAN.skin, trunks: '#e63946', style: 'short' }); // en la piscina, sin gorra
  Object.assign(PAPA, { shirt: PAPA.skin, pants: PAPA.skin, trunks: '#264653' });
  Object.assign(MAMA, { shirt: '#e76f51', pants: MAMA.skin, trunks: '#e76f51' });
}
const myRoom = () => saved.hotel ? saved.hotel.room : 0;
const myFloor = () => Math.floor(myRoom() / 100);
const roomNum = (f, i) => f * 100 + i;
const isNight = () => S.time >= 1260;
let hotelObjs = [];

// caja vista desde arriba en 3/4: base (x, y, ancho, fondo) y altura h
function box3(c, x, y, w, d, h, top, front) { c.fillStyle = front; c.fillRect(x, y + d - h, w, h); c.fillStyle = top; c.fillRect(x, y - h, w, d); }
// persona con un brazo que se mueve hasta la mano (hx, hy), en unidades de la persona; side = -1 brazo izquierdo, 1 derecho

const HA = {
  lobby: { w: 640, h: 300, zm: 1.35, wallH: 75 },
  floor: { w: 1000, h: 100, zm: 1.6, wallH: 75 },
  room: { w: 280, h: 160, zm: 2.0, wallH: 75 },
  buffet: { w: 820, h: 320, zm: 2.0, wallH: 75 },
  kids: { w: 760, h: 420, zm: 1.7, wallH: 75 },
  pool: { w: 900, h: 520, zm: 1.5, wallH: 75 },
};
const DOOR_X = i => 120 + (i - 1) * 88; // puertas del pasillo


/* ---------- TEXTURAS DEL HOTEL, PARQUE INFANTIL Y PISCINAS (skill escenarios, parte E) ----------
   Cada material es un trozo pequeño que se repite sin que se note (ruido "periódico"), hecho una vez a la resolución de la pantalla. */
const TEXP = new Map();
function texPat(c, kind, base) {
  const K = clamp(Math.round(ZOOM * DPR * 2) / 2, 1, 3), key = kind + (base || '') + K; let p = TEXP.get(key); if (p) return p;
  const PS = { marble: [60, 60], carpet: [40, 40], parquet: [48, 144], parquet14: [56, 168], bath: [20, 20], stucco: [64, 64], deck: [52, 52], grass: [64, 64] }[kind];
  const PW = Math.round(PS[0] * K), PH = Math.round(PS[1] * K), cv2 = document.createElement('canvas'); cv2.width = PW; cv2.height = PH;
  const g = cv2.getContext('2d'), img = g.createImageData(PW, PH), D = img.data;
  const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const md = (a, n) => ((a % n) + n) % n;
  const vnP = (x, y, nx, ny) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), X0 = md(xi, nx), X1 = md(xi + 1, nx), Y0 = md(yi, ny), Y1 = md(yi + 1, ny), a = hash(X0, Y0), b = hash(X1, Y0), cc = hash(X0, Y1), d = hash(X1, Y1); return a + (b - a) * u + (cc - a) * v + (a - b - cc + d) * u * v; };
  const nP = (x, y, cell) => vnP(x / cell, y / cell, Math.round(PS[0] / cell), Math.round(PS[1] / cell)); // ruido que se repite cada PS
  const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], B = base ? hx(base) : [0, 0, 0];
  for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
    const x = (px + .5) / K, y = (py + .5) / K, i = (py * PW + px) * 4, gr = (hash(px * 3 + 1, py * 7 + 2) - .5) * 8;
    let r, gg, b;
    if (kind === 'marble') { // baldosas de mármol de 30, con vetas, bisel y juntas
      const tx = Math.floor(x / 30), ty = Math.floor(y / 30), fx = x - tx * 30, fy = y - ty * 30, e = Math.min(fx, 30 - fx, fy, 30 - fy);
      const t0 = (tx + ty) % 2 ? [236, 228, 214] : [226, 216, 196], w = nP(x + tx * 7, y, 6) * 8, vein = Math.abs(Math.sin((x * .6 + y * .9 + w * 2.2) / 3.2 + tx * 2 + ty)), vk = vein > .985 ? .9 : vein > .96 ? .96 : 1;
      let k = (.96 + .06 * nP(x, y, 4)) * vk; if (e < .5) { r = 176; gg = 166; b = 150; } else { if (fx < 1.2 || fy < 1.2) k *= 1.04; else if (30 - fx < 1.2 || 30 - fy < 1.2) k *= .93; r = t0[0] * k; gg = t0[1] * k; b = t0[2] * k; }
    } else if (kind === 'carpet') { // moqueta: fibras y un poco de dibujo
      const f = nP(x, y, 1) * .6 + nP(x, y, .5) * .4, k = .84 + .3 * f, m = nP(x, y, 10) * .1; r = B[0] * (k + m); gg = B[1] * (k + m); b = B[2] * (k + m);
    } else if (kind === 'parquet' || kind === 'parquet14') { // tablas con vetas y juntas, desplazadas
      const pw = kind === 'parquet' ? 12 : 14, pl = pw * 6, col = Math.floor(x / pw), off = (col % 4) * pl / 4, row = Math.floor((y + off) / pl), fx = x - col * pw, fy = (y + off) - row * pl;
      const tone = (hash(md(col, PS[0] / pw), md(row, Math.round(PS[1] / pl))) - .5) * 26, grain = Math.sin((fx * 1.3 + nP(x, y * .2, 4) * 6) * 1.6) * .5 + .5, k = .9 + .1 * grain;
      if (fx < .45 || fy < .45) { r = 120; gg = 86; b = 58; } else { r = (198 + tone) * k; gg = (156 + tone * .8) * k; b = (116 + tone * .6) * k; if (fx < 1.4) { r *= 1.05; gg *= 1.05; b *= 1.05; } }
    } else if (kind === 'bath') { // azulejos de 10 con junta clara y brillo
      const tx = Math.floor(x / 10), ty = Math.floor(y / 10), fx = x - tx * 10, fy = y - ty * 10, e = Math.min(fx, 10 - fx, fy, 10 - fy), t0 = (tx + ty) % 2 ? [208, 231, 229] : [226, 242, 241];
      if (e < .45) { r = 244; gg = 246; b = 244; } else { const sh = fx + fy < 5 ? 1.04 : 1; r = t0[0] * sh; gg = t0[1] * sh; b = t0[2] * sh; }
    } else if (kind === 'stucco') { // pared de estuco suave
      const k = .95 + .05 * nP(x, y, 8) + .04 * (nP(x, y, 1.5) - .5); r = B[0] * k; gg = B[1] * k; b = B[2] * k;
    } else if (kind === 'deck') { // losas de piedra de 26 junto a la piscina
      const tx = Math.floor(x / 26), ty = Math.floor(y / 26), fx = x - tx * 26, fy = y - ty * 26, e = Math.min(fx, 26 - fx, fy, 26 - fy), tone = (hash(md(tx, 2), md(ty, 2)) - .5) * 14, n = nP(x, y, 3);
      if (e < .6) { r = 180; gg = 168; b = 148; } else { let k = .93 + .1 * n; if (fx < 1.4 || fy < 1.4) k *= 1.05; else if (26 - fx < 1.4 || 26 - fy < 1.4) k *= .9; r = (234 + tone) * k; gg = (224 + tone) * k; b = (204 + tone) * k; }
      if (hash(Math.floor(x * 2), Math.floor(y * 2)) > .985) { r *= .85; gg *= .85; b *= .85; } // poros de la piedra
    } else { // césped
      const g1 = nP(x, y, 16), blade = nP(x * 1.6, y * .45, 1) * .6 + nP(x * 3.1, y * .9, 1) * .4, kb = .8 + .36 * blade;
      r = (86 + 50 * g1) * kb; gg = (150 + 42 * g1) * kb; b = (64 + 26 * g1) * kb;
    }
    D[i] = r + gr; D[i + 1] = gg + gr; D[i + 2] = b + gr * .8; D[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  p = c.createPattern(cv2, 'repeat'); p.setTransform(new DOMMatrix([1 / K, 0, 0, 1 / K, 0, 0]));
  if (TEXP.size > 24) TEXP.clear(); TEXP.set(key, p); return p;
}
// La textura se pinta UNA vez en una foto (del tamaño del trozo) y luego solo se copia: en móviles lentos (Poco X3)
// rellenar con el patrón en cada imagen costaba 5-10 imágenes/s (11/12/2026). Se ve igual (mismo patrón, misma posición).
const TEXI = new Map();
function texFill(c, kind, x, y, w, h, base) {
  const K = clamp(Math.round(ZOOM * DPR * 2) / 2, 1, 3), key = kind + (base || '') + x + ',' + y + ',' + w + ',' + h + '@' + K;
  let cv2 = TEXI.get(key);
  if (!cv2) {
    if (TEXI.size > 10) { TEXI.forEach(v => { v.width = v.height = 0; }); TEXI.clear(); } // liberar la memoria de las fotos viejas
    cv2 = document.createElement('canvas'); cv2.width = Math.ceil(w * K); cv2.height = Math.ceil(h * K);
    const g = cv2.getContext('2d'); g.setTransform(K, 0, 0, K, -x * K, -y * K); g.fillStyle = texPat(g, kind, base); g.fillRect(x, y, w, h);
    TEXI.set(key, cv2);
  }
  c.drawImage(cv2, x, y, w, h);
}
// sombra suave donde la pared se junta con el suelo (y la pared algo más oscura abajo)
function wallAO(c, x, w) {
  let g = c.createLinearGradient(0, 0, 0, 12); g.addColorStop(0, 'rgba(40,25,10,.26)'); g.addColorStop(1, 'rgba(40,25,10,0)'); c.fillStyle = g; c.fillRect(x, 0, w, 12);
  g = c.createLinearGradient(0, -22, 0, -6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); c.fillStyle = g; c.fillRect(x, -22, w, 16);
}

/* ---------- dibujo de cada planta (paredes y suelo) ---------- */
function liftDoor(c, x, num) { // puerta de ascensor: 1,4 m de ancho y 2,2 m de alto
  c.fillStyle = '#6c757d'; c.fillRect(x - 3, -60, 42, 60); c.fillStyle = '#adb5bd'; c.fillRect(x, -57, 36, 57);
  c.strokeStyle = '#6c757d'; c.lineWidth = .8; line(c, x + 18, -57, x + 18, 0);
  c.fillStyle = '#212529'; rr(c, x + 10, -68, 16, 6, 1.5); text(c, String(num), x + 18, -65, 5, '#ff6b35');
}
function hotelBack(c, t) {
  const ar = HA[S.harea], W = ar.w, H = ar.h, WH = ar.wallH;
  if (S.harea === 'lobby') {
    texFill(c, 'stucco', 0, -WH, W, WH, '#f4ead6');
    c.fillStyle = '#d9c7a7'; c.fillRect(0, -6, W, 6);
    texFill(c, 'marble', 0, 0, W, H); wallAO(c, 0, W); // mármol
    c.fillStyle = '#9d0208'; rr(c, 250, 140, 120, 60, 6); c.fillStyle = '#d00000'; rr(c, 255, 145, 110, 50, 5); c.strokeStyle = '#ffd166'; c.lineWidth = 1; c.strokeRect(260, 150, 100, 40); // alfombra
    c.fillStyle = '#1d3557'; rr(c, 80, -60, 80, 16, 4); text(c, 'RECEPCIÓN', 120, -52, 8, '#ffd166');
    c.fillStyle = '#fff'; c.fillRect(220, -60, 110, 42); c.fillStyle = '#9fd8f5'; c.fillRect(223, -57, 104, 36); // ventana
    c.fillStyle = '#7cc46a'; c.fillRect(223, -30, 104, 9); emoji(c, '🌴', 250, -34, 18); emoji(c, '🎢', 300, -38, 14);
    text(c, HOTEL_NAME.toUpperCase(), 428, -70, 7, '#b08900');
    liftDoor(c, 380, 0); liftDoor(c, 440, 0);
    c.fillStyle = '#495057'; rr(c, 423, -34, 8, 11, 2); c.fillStyle = '#ffd166'; circ(c, 427, -31, 1.5); circ(c, 427, -26, 1.5);
    c.fillStyle = '#6b3e1f'; c.fillRect(537, -58, 76, 58); c.fillStyle = '#8b5e3c'; c.fillRect(540, -55, 34, 55); c.fillRect(576, -55, 34, 55); // comedor
    c.fillStyle = '#ffd166'; circ(c, 571, -27, 1.6); circ(c, 579, -27, 1.6);
    c.fillStyle = '#1d3557'; rr(c, 548, -70, 54, 10, 3); text(c, 'COMEDOR', 575, -65, 6.5, '#ffd166');
    c.fillStyle = '#d9c7a7'; c.fillRect(-10, -WH, 10, H + WH); c.fillRect(W, -WH, 10, H + WH);
    c.fillStyle = '#6b5b4b'; c.fillRect(-10, H, W + 20, 8);
    c.fillStyle = '#495057'; rr(c, 270, H - 18, 80, 20, 3); text(c, 'BIENVENIDOS', 310, H - 8, 6.5, '#ffd166'); // felpudo
    c.fillStyle = 'rgba(160,210,240,.85)'; c.fillRect(270, H, 80, 8); c.fillStyle = '#495057'; c.fillRect(309, H, 2, 8);
    [[130, 'PARQUE INFANTIL', '#2a9d8f'], [520, 'PISCINAS', '#0077b6']].forEach(([x, s, col]) => { c.fillStyle = col; rr(c, x - 36, H - 18, 72, 20, 3); text(c, s, x, H - 8, 6, '#fff'); c.fillStyle = 'rgba(160,210,240,.85)'; c.fillRect(x - 36, H, 72, 8); c.fillStyle = '#495057'; c.fillRect(x - 1, H, 2, 8); }); // puertas de cristal al exterior
  } else if (S.harea === 'floor') {
    const f = S.hfloor;
    texFill(c, 'stucco', 0, -WH, W, WH, '#efe3cf');
    c.fillStyle = '#c9b48f'; c.fillRect(0, -6, W, 6);
    texFill(c, 'carpet', 0, 0, W, H, '#7b2d26'); wallAO(c, 0, W); // moqueta
    c.fillStyle = '#9d4a3f'; c.fillRect(0, 14, W, 3); c.fillRect(0, H - 17, W, 3);
    for (let x = 30; x < W; x += 50) { c.fillStyle = '#a4573f'; poly(c, [x, H / 2 - 6, x + 6, H / 2, x, H / 2 + 6, x - 6, H / 2]); }
    liftDoor(c, 20, f);
    c.fillStyle = '#1d3557'; rr(c, 66, -46, 14, 9, 2); text(c, `${f}`, 73, -41.5, 6, '#ffd166');
    for (let i = 1; i <= 10; i++) {
      const cx = DOOR_X(i), n = roomNum(f, i);
      c.fillStyle = '#5c3d2e'; c.fillRect(cx - 15, -57, 30, 57); c.fillStyle = '#8b5e3c'; c.fillRect(cx - 13, -55, 26, 55); // puerta 0,9 × 2,1 m
      c.fillStyle = '#ffd166'; circ(c, cx + 9, -28, 1.4);
      c.fillStyle = '#fff'; rr(c, cx - 10, -67, 20, 8, 2); text(c, String(n), cx, -63, 6, '#1d3557');
      c.fillStyle = '#212529'; rr(c, cx + 17, -31, 4, 7, 1); c.fillStyle = S.doorOpen === n ? '#06d6a0' : '#e63946'; circ(c, cx + 19, -29, .9); // lector de la pulsera
      c.fillStyle = 'rgba(255,214,102,.55)'; circ(c, cx + 44, -48, 3.5); // aplique
    }
    c.fillStyle = '#c9b48f'; c.fillRect(-10, -WH, 10, H + WH); c.fillRect(W, -WH, 10, H + WH);
    c.fillStyle = '#5c4033'; c.fillRect(-10, H, W + 20, 8);
  } else if (S.harea === 'buffet') {
    buffetBack(c, t);
  } else if (S.harea === 'kids') {
    kidsBack(c, t);
  } else if (S.harea === 'pool') {
    poolBack(c, t);
  } else {
    // habitación: 7 m de ancho (con el aseo a la derecha)
    texFill(c, 'stucco', 0, -WH, 200, WH, '#f7efe2');
    c.fillStyle = '#e8d9bf'; c.fillRect(0, -6, 200, 6);
    texFill(c, 'parquet', 0, 0, 200, H); // parquet
    c.fillStyle = '#d6eef0'; c.fillRect(200, -WH, W - 200, WH); // azulejos del aseo
    c.strokeStyle = '#bfe0e4'; c.lineWidth = .5; for (let x = 200; x < W; x += 9) line(c, x, -WH, x, 0); for (let y = -WH; y < 0; y += 9) line(c, 200, y, W, y);
    texFill(c, 'bath', 200, 0, W - 200, 92);
    texFill(c, 'parquet', 200, 92, W - 200, H - 92); wallAO(c, 0, W);
    const night = isNight() || S.time < 480;
    c.fillStyle = '#fff'; c.fillRect(52, -62, 96, 34); c.fillStyle = night ? '#0b1d3a' : '#9fd8f5'; c.fillRect(55, -59, 90, 28); // ventana
    emoji(c, night ? '🌙' : '☀️', 128, -51, 9);
    c.fillStyle = '#e76f51'; c.fillRect(46, -64, 8, 38); c.fillRect(146, -64, 8, 38); // cortinas
    c.fillStyle = '#212529'; rr(c, 160, -50, 32, 19, 1.5); c.fillStyle = '#343a40'; c.fillRect(162, -48, 28, 15); // tele (1,2 m)
    c.fillStyle = '#adb5bd'; rr(c, 214, -50, 22, 18, 2); c.fillStyle = '#e3f2fd'; rr(c, 216, -48, 18, 14, 1.5); // espejo
    c.fillStyle = '#e8d9bf'; c.fillRect(-10, -WH, 10, H + WH); c.fillRect(W, -WH, 10, H + WH);
    c.fillStyle = '#5c4033'; c.fillRect(-10, H, W + 20, 8);
    c.fillStyle = '#5c3d2e'; c.fillRect(15, H - 3, 30, 11); c.fillStyle = '#8b5e3c'; c.fillRect(17, H - 1, 26, 9); // puerta al pasillo
  }
}

/* ---------- cosas de cada planta: dónde tocar, a dónde ir y qué pasa ---------- */
function buildHotelObjs() {
  const o = [];
  if (S.harea === 'lobby') {
    o.push({ id: 'recep', label: '🛎️ Recepción', ask: '¿Ir a recepción?', hit: [40, 12, 160, 84], spot: { x: 120, y: 114 }, block: [40, 70, 160, 26], ys: 96, act: recepcion,
      draw(c) { box3(c, 40, 70, 160, 26, 29, '#7f5539', '#9c6644'); c.fillStyle = '#b08968'; c.fillRect(40, 82, 160, 2); c.fillStyle = '#212529'; rr(c, 128, 32, 14, 10, 1); c.fillStyle = '#4cc9f0'; c.fillRect(129.5, 33.5, 11, 7); emoji(c, '🛎️', 170, 38, 7); } });
    o.push({ id: 'lift', label: '↕️ Ascensor', ask: '¿Ir al ascensor?', hit: [374, -72, 108, 82], spot: { x: 428, y: 26 }, act: elevatorPanel });
    o.push({ id: 'comedor', label: '🍽️ Comedor', ask: '¿Ir al comedor?', hit: [534, -74, 82, 84], spot: { x: 575, y: 26 }, act: comedorAsk });
    o.push({ id: 'salida', label: '🎢 Salida al parque', ask: '¿Ir al parque de atracciones?', hit: [262, 250, 96, 60], spot: { x: 310, y: 286 }, act: exitHotel });
    o.push({ id: 'piscinas', label: '🏊 Piscinas', ask: '¿Ir a las piscinas?', hit: [482, 250, 76, 60], spot: { x: 520, y: 286 }, act: enterPool });
    o.push({ id: 'infantil', label: '🧸 Parque infantil', ask: '¿Ir al parque infantil?', hit: [92, 250, 76, 60], spot: { x: 130, y: 286 }, act: enterPlayground });
    o.push({ id: 'sofa', block: [440, 196, 60, 22], ys: 218, draw(c) { c.fillStyle = '#1d3557'; c.fillRect(440, 182, 60, 10); box3(c, 440, 196, 60, 22, 11, '#457b9d', '#1d3557'); c.fillStyle = '#a8dadc'; rr(c, 443, 188, 26, 8, 3); rr(c, 471, 188, 26, 8, 3); } });
    o.push({ id: 'mesa', block: [452, 232, 36, 16], ys: 248, draw(c) { box3(c, 452, 232, 36, 16, 11, '#b08968', '#7f5539'); emoji(c, '💐', 470, 218, 10); } });
    [[20, 20], [620, 20], [20, 280], [620, 280]].forEach(([x, y]) => o.push({ id: 'planta', block: [x - 7, y - 5, 14, 10], ys: y + 5, draw(c) { c.fillStyle = '#b5651d'; rr(c, x - 7, y - 9, 14, 13, 2); emoji(c, '🪴', x, y - 22, 26); } }));
  } else if (S.harea === 'floor') {
    const f = S.hfloor;
    o.push({ id: 'lift', label: '↕️ Ascensor', ask: '¿Ir al ascensor?', hit: [14, -74, 50, 84], spot: { x: 38, y: 26 }, act: elevatorPanel });
    for (let i = 1; i <= 10; i++) {
      const cx = DOOR_X(i), n = roomNum(f, i);
      o.push({ id: 'd' + n, ask: `¿Ir a la ${n}?`, hit: [cx - 18, -72, 44, 82], spot: { x: cx + 22, y: 24 }, act: () => n === myRoom() ? nfcScene(n) : say('mama', `Esta no es tu habitación. Tu habitación es la ${myRoom()}`) });
    }
  } else if (S.harea === 'buffet') {
    buffetObjs(o);
  } else if (S.harea === 'kids') {
    kidsObjs(o);
  } else if (S.harea === 'pool') {
    poolObjs(o);
  } else {
    // camas (1 × 2 m) contra la pared: Papá, Adrian (en medio) y Mamá
    [0, 1, 2].forEach(i => {
      const x = 40 + i * 42, w = 28, col = ['#457b9d', '#e63946', '#2a9d8f'][i];
      const ob = { id: i === 1 ? 'cama' : 'cama' + i, block: [x, 0, w, 58], ys: 58, draw(c) {
        c.fillStyle = '#6b4226'; c.fillRect(x - 1, -18, w + 2, 22); c.fillStyle = '#8b5e3c'; c.fillRect(x + 1, -16, w - 2, 18); // cabecero
        box3(c, x, 4, w, 54, 12, '#ffffff', '#8b5e3c'); c.fillStyle = '#f1f1f1'; rr(c, x + 3, -6, w - 6, 9, 3); // colchón y almohada
        c.fillStyle = col; c.fillRect(x, 8, w, 32); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, 8, w, 3); // manta
      } };
      if (i === 1) Object.assign(ob, { label: '🛏️ Tu cama', ask: () => isNight() ? '¿Ir a dormir?' : '¿Acostarse a descansar?', hit: [x, -18, w, 76], spot: { x: x + w / 2, y: 72 }, act: bedAct });
      o.push(ob);
    });
    [[70, 4], [112, 4]].forEach(([x, y]) => o.push({ id: 'mesilla', block: [x - 1, y - 4, 12, 10], ys: y + 6, draw(c) { box3(c, x - 1, y - 4, 12, 10, 12, '#a0522d', '#8b4513'); c.fillStyle = '#ffd166'; circ(c, x + 5, y - 19, 3); c.fillStyle = '#6c757d'; c.fillRect(x + 4.5, y - 17, 1, 3); } }));
    // armario (1,3 × 2,2 m, 0,5 de fondo) contra la pared de arriba, a la izquierda de las camas, visto de frente
    o.push({ id: 'armario', label: '👕 Armario', ask: '¿Ir al armario?', hit: [2, -50, 35, 66], spot: { x: 20, y: 30 }, block: [2, 0, 35, 14], ys: 14, act: wardrobeMenu,
      draw(c) {
        const x = 2, w = 35, y0 = -46, y1 = 14, m = x + w / 2;
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 1, y1, w, 3); // sombra en el suelo
        box3(c, x, 0, w, 14, 60, '#6e4a30', '#a0703f');
        c.fillStyle = '#5c3d2e'; c.fillRect(x - 1, y0 - 3, w + 2, 4); // cornisa
        c.fillStyle = '#4a2f22'; c.fillRect(x, y1 - 4, w, 4); // zócalo
        [x + 2, m + .5].forEach(dx => { // dos puertas con cuarterones
          const dw = w / 2 - 2.5;
          c.fillStyle = '#b07a46'; c.fillRect(dx, y0 + 2, dw, y1 - y0 - 8);
          c.strokeStyle = '#7a5232'; c.lineWidth = .7;
          c.strokeRect(dx + 2, y0 + 5, dw - 4, 22); c.strokeRect(dx + 2, y0 + 31, dw - 4, 26);
          c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(dx + 1, y0 + 3, 1.6, y1 - y0 - 10); // brillo de la madera
        });
        c.strokeStyle = '#5c3d2e'; c.lineWidth = .9; line(c, m, y0 + 1, m, y1 - 5); // raja entre puertas
        c.fillStyle = '#ffd166'; rr(c, m - 3, y0 + 26, 1.6, 7, .8); rr(c, m + 1.4, y0 + 26, 1.6, 7, .8); // tiradores dorados
        c.fillStyle = '#fff3c4'; c.fillRect(m - 2.6, y0 + 26.6, .6, 3); c.fillRect(m + 1.8, y0 + 26.6, .6, 3);
      } });
    o.push({ id: 'tele', label: '📺 Tele', ask: '¿Ver la tele?', hit: [156, -54, 40, 28], spot: { x: 176, y: 86 }, act: tvScene });
    // aseo: tabiques bajos (cortados para ver dentro) con el hueco de la puerta
    o.push({ id: 'tabique1', block: [198, 0, 5, 56], ys: 56, draw(c) { box3(c, 198, 0, 5, 56, 10, '#f7efe2', '#e8d9bf'); } });
    o.push({ id: 'tabique2', block: [198, 92, 82, 5], ys: 97, draw(c) { box3(c, 198, 92, 82, 5, 10, '#f7efe2', '#e8d9bf'); } });
    o.push({ id: 'vater', label: '🚽', ask: () => S.poo > 50 ? '¿Hacer caca?' : '¿Hacer pipí?', hit: [248, -20, 30, 50], spot: { x: 224, y: 72 }, ys: 24, act: roomWC,
      draw(c) { c.fillStyle = '#fff'; rr(c, 256, -14, 16, 12, 2); c.fillStyle = '#f1f3f5'; ell(c, 264, 10, 7, 9); c.fillStyle = '#dee2e6'; ell(c, 264, 10, 4.5, 6.5); c.fillStyle = '#fff'; c.fillRect(260, 15, 8, 9); } });
    o.push({ id: 'lavabo', label: '🚰', ask: '¿Ir al lavabo?', hit: [208, -52, 34, 72], spot: { x: 224, y: 72 }, ys: 16, act: sinkMenu,
      draw(c) { c.fillStyle = '#fff'; rr(c, 214, -3, 20, 11, 2); c.fillStyle = '#cfe8ff'; ell(c, 224, 2, 6.5, 3); c.fillStyle = '#adb5bd'; c.fillRect(223, -8, 2, 5); c.fillStyle = '#e9ecef'; c.fillRect(221, 8, 6, 8); } });
    o.push({ id: 'ducha', label: '🚿', ask: '¿Ducharse?', hit: [240, 40, 40, 52], spot: { x: 224, y: 72 }, ys: 90, act: showerScene,
      draw(c) { c.fillStyle = '#f8f9fa'; c.fillRect(244, 52, 34, 38); c.fillStyle = '#ced4da'; ell(c, 261, 72, 3, 1.5); c.fillStyle = 'rgba(173,216,230,.5)'; c.fillRect(242, 24, 2.5, 66); c.fillStyle = '#adb5bd'; c.fillRect(274, 10, 1.5, 28); circ(c, 271, 12, 2.5); } });
    o.push({ id: 'puerta', label: '🚪 Pasillo', ask: '¿Salir al pasillo?', hit: [8, 132, 46, 34], spot: { x: 30, y: 148 }, act: roomExit });
  }
  hotelObjs = o;
}

/* ---------- entrar, salir y cambiar de planta ---------- */
function loadArea(name, floor, pos, trailDir = [0, 1]) {
  S.loc = 'hotel'; S.harea = name; S.hfloor = floor;
  A.x = pos.x; A.y = pos.y; A.path = null; A.goal = null; A.target = null; A.after = null; A.hgoal = null; A.face = 'down';
  ZM = HA[name].zm; ZOOM = BASE_ZOOM * UZ * ZM;
  buildHotelObjs();
  trail = []; for (let i = 0; i < 40; i++) trail.push({ x: A.x + trailDir[0] * (40 - i) * 1.2, y: A.y + trailDir[1] * (40 - i) * 1.2 });
  PA.x = A.x + trailDir[0] * 14 - 10; PA.y = A.y + trailDir[1] * 14; MA.x = A.x + trailDir[0] * 26 + 10; MA.y = A.y + trailDir[1] * 26;
  hotelCollide(PA); hotelCollide(MA);
  cam.x = A.x; cam.y = A.y; S.camFollow = true;
  actionBtn.hidden = true;
  $('#zoneName').textContent = name === 'lobby' ? `🏨 ${HOTEL_NAME}` : name === 'floor' ? `🏨 Planta ${floor}` : name === 'buffet' ? '🍽️ Comedor' : name === 'kids' ? '🧸 Parque infantil' : name === 'pool' ? '🏊 Piscinas' : `🏨 Habitación ${myRoom()}`;
}
function enterHotel() {
  S.mode = 'world';
  loadArea('lobby', 0, { x: 310, y: 262 }, [0, 1]);
  say('mama', saved.hotel ? `Hemos llegado al ${HOTEL_NAME}` : `Hemos llegado al ${HOTEL_NAME}. Vamos a recepción.`);
}
function exitHotel() {
  if (S.pijama || S.banador) { say('mama', 'Primero vestirse'); return; }
  if (S.time >= 1200) { say('mama', 'El parque está cerrado. Abre mañana. Primero hay que dormir.'); return; }
  S.loc = 'park'; ZM = 1; ZOOM = BASE_ZOOM * UZ;
  const p = PLACES.find(x => x.id === 'hotel');
  backToDoor(p); S.zone = null; S.camFollow = true;
  say('papa', S.time >= 1200 ? 'El parque está cerrado' : '¡Vamos al parque de atracciones!');
}
function roomExit() {
  if (S.pijama) { say('mama', 'Primero vestirse'); return; }
  S.doorOpen = 0;
  loadArea('floor', myFloor(), { x: DOOR_X(myRoom() % 100) + 22, y: 34 }, [1, 0]);
}

/* ---------- moverse por el hotel ---------- */
function hotelSpotAt(w) {
  let best = null;
  hotelObjs.forEach(o => { if (!o.ask || !o.hit) return; const [x, y, ww, hh] = o.hit; if (w.x > x && w.x < x + ww && w.y > y && w.y < y + hh && (!best || (o.ys || 0) > (best.ys || 0))) best = o; });
  return best;
}
const askText = o => typeof o.ask === 'function' ? o.ask() : o.ask;
function hotelAsk(o) {
  S.mode = 'panel'; askT = performance.now();
  const q = askText(o);
  showPanel(`<div class="big-emoji">${(o.label || '🚪').split(' ')[0]}</div><h2 style="text-align:center">${q}</h2>
    <div class="row"><button class="btn big" data-act="yes">${IB('si')}Sí</button><button class="btn big ghost" data-act="close">${IB('no')}No</button></div>`);
  bindPanel({ yes: () => { closePanel(); hotelGo(o); } });
  speak(q, 'mama');
}
function hotelGo(o) { if (typeof o === 'string') o = hotelObjs.find(x => x.id === o); if (!o) return; hotelRoute({ x: o.spot.x, y: o.spot.y }); A.hgoal = o; S.camFollow = true; }
function hotelWalk(w) { const ar = HA[S.harea]; A.hgoal = null; hotelRoute(outOfBlocks({ x: clamp(w.x, 6, ar.w - 6), y: clamp(w.y, 5, ar.h - 3) })); }
// un punto dentro de un objeto se lleva a su borde más cercano (si no, Adrian se queda empujando contra él sin llegar nunca)
function outOfBlocks(p) {
  const q = { x: p.x, y: p.y };
  for (let n = 0; n < 3; n++) hotelObjs.forEach(ob => {
    if (!ob.block) return; const [x, y, w, h] = ob.block, m = 7;
    if (q.x > x - m && q.x < x + w + m && q.y > y - m && q.y < y + h + m) {
      const dl = q.x - (x - m), dr = x + w + m - q.x, dt = q.y - (y - m), db = y + h + m - q.y, mn = Math.min(dl, dr, dt, db);
      if (mn === dl) q.x = x - m; else if (mn === dr) q.x = x + w + m; else if (mn === dt) q.y = y - m; else q.y = y + h + m;
    }
  });
  return q;
}
// en el comedor, para cambiar de fila de mostradores se rodean por el pasillo de la derecha
function hotelRoute(to) {
  if (A.lying) poolStandUp();
  A.via = [to];
  if (S.harea === 'buffet' && S.bufRows) {
    const lo = Math.min(A.y, to.y), hi = Math.max(A.y, to.y);
    const rows = S.bufRows.filter(r => lo < r.y && hi > r.y + 20); // mostradores que hay entre medias
    const blocked = rows.some(r => { const x = A.x + (to.x - A.x) * ((r.y + 10 - A.y) / ((to.y - A.y) || 1)); return x > r.x0 - 8 && x < r.x1 + 8; });
    if (blocked) {
      const L = Math.max(16, Math.min(...rows.map(r => r.x0)) - 14), Rx = Math.max(...rows.map(r => r.x1)) + 14;
      const X = Math.abs(A.x - L) + Math.abs(to.x - L) <= Math.abs(A.x - Rx) + Math.abs(to.x - Rx) ? L : Rx;
      A.via = [{ x: X, y: A.y }, { x: X, y: to.y }, to];
    }
  } else if (S.harea === 'kids') A.via = kidsDetour(A, to);
  else if (S.harea === 'pool') { // se rodean las piscinas en las que no está ni va a entrar
    const tg = poolTarget(to);
    A.via = poolPath(A, tg, [POOL.big, POOL.kid].filter(r => !inRect(A, r) && !inRect(tg, r, 1)).map(r => [r[0], r[1], r[0] + r[2], r[1] + r[3]]));
  } else A.via = poolPath(A, to); // NORMA: en todas las demás zonas (recepción, pasillo, habitación y las nuevas) se rodean los muebles
  A.target = A.via.shift();
}
// parque infantil: si un juego (o el banco, o un árbol) está en medio, se rodea por el lado más corto
function segHitsRect(ax, ay, bx, by, r) { // ¿el tramo a→b cruza el rectángulo r = [x0, y0, x1, y1]? devuelve dónde (0..1) o null
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - r[0]], [dx, r[2] - ax], [-dy, ay - r[1]], [dy, r[3] - ay]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const k = q / p; if (p < 0) t0 = Math.max(t0, k); else t1 = Math.min(t1, k);
    if (t0 > t1) return null;
  }
  return t0;
}
function kidsDetour(from, to, extra = []) { // extra: más zonas que rodear [x0, y0, x1, y1] (p. ej. las piscinas)
  const ar = HA[S.harea], m = 9, out = [];
  const rects = hotelObjs.filter(o => o.block).map(o => [o.block[0] - m, o.block[1] - m, o.block[0] + o.block[2] + m, o.block[1] + o.block[3] + m]).concat(extra.map(r => [r[0] - m, r[1] - m, r[2] + m, r[3] + m]));
  let cur = { x: from.x, y: from.y };
  for (let n = 0; n < 6; n++) {
    let hit = null, ht = 2;
    rects.forEach(r => { const t = segHitsRect(cur.x, cur.y, to.x, to.y, [r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1]); if (t != null && t < ht) { ht = t; hit = r; } }); // pasar rozando el borde no cuenta
    if (!hit) break;
    const [x0, y0, x1, y1] = hit; let wp;
    if (cur.y <= y0 || cur.y >= y1) { // llega por arriba o por abajo: rodear por la izquierda o la derecha
      const X = Math.abs(cur.x - x0) + Math.abs(to.x - x0) <= Math.abs(cur.x - x1) + Math.abs(to.x - x1) ? x0 : x1;
      wp = cur.y <= y0 ? [{ x: X, y: y0 }, { x: X, y: y1 }] : [{ x: X, y: y1 }, { x: X, y: y0 }];
    } else { // llega por un lado: rodear por arriba o por abajo
      const Y = Math.abs(cur.y - y0) + Math.abs(to.y - y0) <= Math.abs(cur.y - y1) + Math.abs(to.y - y1) ? y0 : y1;
      wp = cur.x <= x0 ? [{ x: x0, y: Y }, { x: x1, y: Y }] : [{ x: x1, y: Y }, { x: x0, y: Y }];
    }
    wp.forEach(p => { p.x = clamp(p.x, 6, ar.w - 6); p.y = clamp(p.y, 5, ar.h - 3); out.push(p); });
    cur = wp[wp.length - 1];
  }
  out.push(to);
  return out;
}
// zona de piscinas: camino más corto pasando por las esquinas de los obstáculos (tumbonas, palmeras, piscinas…)
function poolPath(from, to, extra = []) {
  const ar = HA[S.harea], m = 9;
  const inside = (p, r) => p.x > r[0] && p.x < r[2] && p.y > r[1] && p.y < r[3];
  const rects = hotelObjs.filter(o => o.block).map(o => [o.block[0] - m, o.block[1] - m, o.block[0] + o.block[2] + m, o.block[1] + o.block[3] + m])
    .concat(extra.map(r => [r[0] - m, r[1] - m, r[2] + m, r[3] + m]));
  const push = p => { const q = { x: p.x, y: p.y }; for (let k = 0; k < 3; k++) rects.forEach(r => { if (!inside(q, r)) return; const d = [q.x - r[0], r[2] - q.x, q.y - r[1], r[3] - q.y], mn = Math.min(...d); if (mn === d[0]) q.x = r[0] - 1; else if (mn === d[1]) q.x = r[2] + 1; else if (mn === d[2]) q.y = r[1] - 1; else q.y = r[3] + 1; }); return q; };
  const st = push(from), en = push(to), pre = Math.hypot(st.x - from.x, st.y - from.y) > .5 ? [st] : []; // si está pegado a algo, primero se separa
  const free = (a, b) => rects.every(r => segHitsRect(a.x, a.y, b.x, b.y, [r[0] + .5, r[1] + .5, r[2] - .5, r[3] - .5]) == null);
  if (free(st, en)) return pre.concat([en]);
  from = st; to = en;
  const nodes = [from, to];
  rects.forEach(r => [[r[0] - 1, r[1] - 1], [r[2] + 1, r[1] - 1], [r[0] - 1, r[3] + 1], [r[2] + 1, r[3] + 1]].forEach(([x, y]) => {
    const p = { x, y }; if (x > 4 && x < ar.w - 4 && y > 3 && y < ar.h - 2 && !rects.some(q => inside(p, q))) nodes.push(p);
  }));
  const n = nodes.length, dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false); dist[0] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === 1) break; done[u] = true;
    for (let v = 0; v < n; v++) { if (done[v]) continue; const d = dist[u] + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y); if (d < dist[v] && free(nodes[u], nodes[v])) { dist[v] = d; prev[v] = u; } }
  }
  if (prev[1] < 0) return pre.concat([to]);
  const out = []; for (let v = 1; v > 0; v = prev[v]) out.unshift({ x: nodes[v].x, y: nodes[v].y });
  return pre.concat(out);
}
function hotelCollide(o) {
  const ar = HA[S.harea];
  o.x = clamp(o.x, 6, ar.w - 6); o.y = clamp(o.y, 5, ar.h - 3);
  for (const ob of hotelObjs) {
    if (!ob.block) continue;
    const [x, y, w, h] = ob.block, m = 4;
    if (o.x > x - m && o.x < x + w + m && o.y > y - m && o.y < y + h + m) {
      const dl = o.x - (x - m), dr = x + w + m - o.x, dt = o.y - (y - m), db = y + h + m - o.y, mn = Math.min(dl, dr, dt, db);
      if (mn === dl) o.x = x - m; else if (mn === dr) o.x = x + w + m; else if (mn === dt) o.y = y - m; else o.y = y + h + m;
    }
  }
}
function updateHotel(dt) {
  S.t += dt;
  const ar = HA[S.harea];
  let mx = 0, my = 0;
  if (keys['arrowleft'] || keys['a']) mx -= 1; if (keys['arrowright'] || keys['d']) mx += 1;
  if (keys['arrowup'] || keys['w']) my -= 1; if (keys['arrowdown'] || keys['s']) my += 1;
  if ((mx || my) && A.lying) poolStandUp();
  if (mx || my) { A.target = null; A.hgoal = null; A.via = null; }
  else if (A.target) {
    const dx = A.target.x - A.x, dy = A.target.y - A.y, m = Math.hypot(dx, dy);
    if (m < 4 && A.via && A.via.length) A.target = A.via.shift();
    else if (m < 4) { A.target = null; A.run = false; const g = A.hgoal; A.hgoal = null; if (g) { A.face = 'up'; A.walk = false; g.act(); return; } }
    else { mx = dx / m; my = dy / m; }
  }
  const mm = Math.hypot(mx, my); if (mm > 1) { mx /= mm; my /= mm; }
  A.walk = mm > .05;
  if (A.walk) {
    const ox = A.x, oy = A.y, sp = S.harea === 'pool' ? poolSpeed() : walkSpeed(); // mismo ritmo en pantalla que en el parque de atracciones
    const d0 = A.target ? Math.hypot(A.target.x - A.x, A.target.y - A.y) : 0;
    A.x += mx * sp * dt; A.y += my * sp * dt; hotelCollide(A);
    if (A.target && Math.hypot(A.x - ox, A.y - oy) < sp * dt * .2) { // atascado: probar de lado
      A.x = ox + (Math.abs(mx) > Math.abs(my) ? 0 : Math.sign(mx || 1)) * sp * dt; A.y = oy + (Math.abs(mx) > Math.abs(my) ? Math.sign(my || 1) : 0) * sp * dt; hotelCollide(A);
    }
    // si casi no avanza durante un rato, se para (y si ya estaba al lado de lo que iba a hacer, lo hace)
    if (A.target && d0 - Math.hypot(A.target.x - A.x, A.target.y - A.y) < sp * dt * .3) A.stuckT = (A.stuckT || 0) + dt; else A.stuckT = 0; // no se acerca al sitio
    if (A.stuckT > .7) {
      A.stuckT = 0; const g = A.hgoal; A.target = null; A.via = null; A.hgoal = null; A.run = false; A.walk = false;
      if (g && g.spot && Math.hypot(A.x - g.spot.x, A.y - g.spot.y) < 30) { A.face = 'up'; g.act(); return; }
    }
    if (Math.abs(mx) > Math.abs(my)) A.face = mx < 0 ? 'left' : 'right'; else A.face = my < 0 ? 'up' : 'down';
    const last = trail[trail.length - 1];
    if (Math.hypot(A.x - last.x, A.y - last.y) > 2) { trail.push({ x: A.x, y: A.y }); if (trail.length > 80) trail.shift(); }
  }
  if (S.harea === 'kids') {
    benchParents();
    if (S.mode === 'world' && S.time >= 1260) { say('mama', 'El parque infantil cierra. Vamos al hotel.'); exitPlayground(); }
    if (S.t > (S.birdT || 0)) { S.birdT = S.t + rnd(12, 22); if (!dayLight().night) sfx.birds(); }
  } else if (S.harea === 'pool') poolUpdate(dt);
  else if (S.bufSolo) seatParents(); else { followParent(PA, 9, dt, -12); followParent(MA, 16, dt, 12); hotelCollide(PA); hotelCollide(MA); }
  const vw = VW / ZOOM, vh = VH / ZOOM;
  if (A.walk) S.camFollow = true;
  if (S.camFollow !== false && !(joy && joy.moved) && !pinch) { cam.x = lerp(cam.x, A.x, Math.min(1, dt * 6)); cam.y = lerp(cam.y, A.y - 20 - 70 / ZOOM, Math.min(1, dt * 6)); } // Adrian un poco más abajo: la pared y sus carteles quedan bajo las barras
  const top = -ar.wallH - 30 - 135 / ZOOM, bot = ar.h + 30; // 135 px arriba para las barras (comida, pipí, alegría)
  cam.x = ar.w + 40 < vw ? ar.w / 2 : clamp(cam.x, vw / 2 - 30, ar.w + 30 + 75 / ZOOM - vw / 2); // 75 px a la derecha para los botones
  cam.y = bot - top < vh ? (top + bot) / 2 : clamp(cam.y, top + vh / 2, bot - vh / 2);
  const ya = S.harea === 'buffet' && S.plate && S.plate.length > 0;
  actionBtn.hidden = !ya; if (ya && actionBtn.textContent !== '✅ Ya está') actionBtn.textContent = '✅ Ya está';
  passTime(dt * 0.4);
  // 3) si es muy tarde y no se acuesta, Mamá se lo recuerda cada 2 minutos
  if (S.time >= 1320 && S.t >= (S.bedT || 0) && S.t >= (S.talkT || 0)) {
    S.bedT = S.t + 120; S.talkT = S.t + 8;
    const falta = [];
    if (!S.pijama) falta.push('ponerse el pijama');
    if (!(S.teethT >= 1140)) falta.push('lavarse los dientes');
    falta.push('ir a dormir');
    say('mama', `Es muy tarde. Hay que ${falta.length > 1 ? falta.slice(0, -1).join(', ') + ' e ' + falta[falta.length - 1] : falta[0]}.`);
  }
}
function renderHotel(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#3a2e28'; ctx.fillRect(0, 0, cv.width, cv.height);
  const z = ZOOM * DPR, vw = VW / ZOOM, vh = VH / ZOOM, vx = cam.x - vw / 2, vy = cam.y - vh / 2;
  ctx.setTransform(z, 0, 0, z, -vx * z, -vy * z);
  hotelBack(ctx, t);
  const list = [];
  hotelObjs.forEach(o => { if (o.draw) list.push({ y: o.ys, f: () => o.draw(ctx, t) }); });
  if (S.harea === 'lobby') list.push({ y: 62, f: () => drawPerson(ctx, 120, 62, RECEP, t, false, 'down') });
  const pool = S.harea === 'pool'; // en las piscinas, Papá y Mamá están tumbados en las tumbonas
  list.push({ y: PA.y, f: () => pool ? drawPoolBody(ctx, PA, PAPA, t) : drawPerson(ctx, PA.x, PA.y, PAPA, t, PA.walk, PA.face) });
  list.push({ y: MA.y, f: () => pool ? drawPoolBody(ctx, MA, MAMA, t) : drawPerson(ctx, MA.x, MA.y, MAMA, t, MA.walk, MA.face) });
  list.push({ y: A.y, f: () => { if (pool) drawPoolAdrian(ctx, t); else drawPerson(ctx, A.x, A.y, ADRIAN, t, A.walk, A.face); if (S.harea === 'buffet' && S.trayHeld) drawHandTray(ctx); } });
  list.sort((a, b) => a.y - b.y).forEach(o => o.f());
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 1;
  const my = A.y - 52 + Math.sin(t * 5) * 2; poly(ctx, [A.x - 4, my, A.x + 4, my, A.x, my + 6]); ctx.stroke();
  if (A.hgoal) { ctx.strokeStyle = 'rgba(255,210,63,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(A.hgoal.spot.x, A.hgoal.spot.y, 12 + Math.sin(t * 6) * 2, 6, 0, 0, TAU); ctx.stroke(); }
  { const DL = dayLight(); if ((S.harea === 'kids' || S.harea === 'pool') && (DL.dark > .01 || DL.warm > .01)) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,120,40,${.16 * DL.warm})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = `rgba(6,12,45,${DL.dark})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); } if (S.harea === 'kids') kidsLights(ctx, t); else if (DL.dark > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(40,20,10,${DL.dark * .35})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = `rgba(255,160,60,${DL.dark * .12})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); } }
  hotelObjs.forEach(o => { if (!o.label || !o.hit || o.label.length < 3 || o.nolabel) return; const [x, y, w] = o.hit; ctx.save(); ctx.translate(x + w / 2, y - 2); ctx.scale(1 / ZM, 1 / ZM); label(ctx, 0, 0, o.label, '#6a4c93', ''); ctx.restore(); });
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawPlateHUD();
}
function hotelMenu() {
  S.mode = 'panel';
  const list = hotelObjs.filter(o => o.ask && o.label && o.label.length > 2 && !o.nolabel);
  if (S.harea === 'room') ['vater', 'lavabo', 'ducha'].forEach(id => { const o = hotelObjs.find(x => x.id === id); if (o && !list.includes(o)) list.push(o); });
  if (S.harea === 'floor' && saved.hotel) { const o = hotelObjs.find(x => x.id === 'd' + myRoom()); if (o) list.push(Object.assign({}, o, { label: `🚪 Habitación ${myRoom()}` })); }
  if (S.harea === 'pool') { // piscinas: una sola "Ducha" en el menú, la más cercana a Adrian
    const sh = list.filter(o => o.id.startsWith('ducha')), dd = o => Math.hypot(o.spot.x - A.x, o.spot.y - A.y);
    if (sh.length > 1) { const near = sh.reduce((a, b) => dd(a) <= dd(b) ? a : b); for (let i = list.length - 1; i >= 0; i--) if (list[i].id.startsWith('ducha') && list[i] !== near) list.splice(i, 1); }
  }
  const nm = { vater: '🚽 Váter', lavabo: '🚰 Lavabo', ducha: '🚿 Ducha' };
  showPanel(`<h2>🏨 ${HOTEL_NAME}</h2><p class="hint">¿A dónde vamos?</p>
    ${list.map((o, i) => `<button class="btn" data-go="${i}">${nm[o.id] || o.label}</button>`).join('')}
    <button class="btn ghost" data-act="close">Cerrar</button>`);
  panelCard.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const o = list[+b.dataset.go]; closePanel(); hotelAsk(o); });
  bindPanel({});
}

/* ---------- Recepción: registro (solo la primera vez) y pulsera ---------- */
function typeNames(who, done) {
  const v = { n: '', s: '' }; let cur = 'n';
  const whoTxt = who === 'adrian' ? 'del niño' : who === 'papa' ? 'de Papá' : 'de Mamá';
  const render = () => {
    showPanel(`<div class="big-emoji">👩‍💼</div><h2 style="text-align:center">Registro · Datos ${whoTxt}</h2>
      <div class="field"><label>Nombre</label><div class="box ${cur === 'n' ? 'on' : ''}" data-f="n">${v.n}</div></div>
      <div class="field"><label>Apellidos</label><div class="box ${cur === 's' ? 'on' : ''}" data-f="s">${v.s}</div></div>
      <div class="kb">${KB_LETTERS.map(k => `<button data-k="${k}">${k}</button>`).join('')}<button class="wide" data-k=" ">␣ Espacio</button><button class="wide" data-k="del">⌫ Borrar</button></div>
      <button class="btn big orange" data-act="ok">✅ Siguiente</button>`);
    panelCard.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { cur = b.dataset.f; render(); speak(cur === 'n' ? 'Escribe el nombre' : 'Escribe los apellidos', 'recep'); });
    panelCard.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'del') v[cur] = v[cur].slice(0, -1);
      else if (v[cur].length < 30 && !(k === ' ' && (!v[cur] || v[cur].endsWith(' ')))) v[cur] += k;
      render();
    });
    bindPanel({ ok: () => {
      if (!v.n.trim()) { cur = 'n'; render(); speak('Escribe el nombre', 'recep'); return; }
      if (!v.s.trim()) { cur = 's'; render(); speak('Escribe los apellidos', 'recep'); return; }
      done({ n: v.n.trim(), s: v.s.trim() });
    } });
  };
  render();
  speak(who === 'adrian' ? 'Escribe tu nombre y tus apellidos' : `Ahora escribe el nombre y los apellidos ${whoTxt}`, 'recep');
}
function recepcion() {
  S.mode = 'panel';
  if (saved.hotel) { speak(`Hola, ${kidName()}. Vuestra habitación es la ${myRoom()}. Está en el piso ${myFloor()}.`, 'recep'); showBand(false); return; }
  const who = ['adrian', 'papa', 'mama'], names = {}; let i = 0;
  speak(`Bienvenidos al ${HOTEL_NAME}. Vamos a hacer el registro.`, 'recep');
  const next = () => {
    if (i >= 3) { saved.hotel = { room: roomNum(rint(5, 7), rint(1, 10)), names }; persist(); showBand(true); return; }
    const w = who[i]; typeNames(w, val => { names[w] = val; i++; next(); });
  };
  next();
}
function showBand(first) {
  S.mode = 'panel';
  showPanel(`<div class="big-emoji">👩‍💼</div><h2 style="text-align:center">${first ? '¡Registro hecho!' : HOTEL_NAME}</h2>
    <div class="band"><span>📶</span><b>${myRoom()}</b></div>
    <div class="info" style="text-align:center;font-size:18px">Habitación <b>${myRoom()}</b> · Piso <b>${myFloor()}</b><br>Para abrir la puerta, acerca la pulsera.</div>
    <button class="btn big" data-act="close">👍 Gracias</button>`);
  bindPanel({});
  if (first) speak(`Esta es vuestra pulsera. Vuestra habitación es la ${myRoom()}. Está en el piso ${myFloor()}. Para abrir la puerta, acerca la pulsera.`, 'recep');
}

/* ---------- Escenas: medidas comunes ---------- */
// escala para que lo que mide wu × hu (en unidades) quepa en pantalla, dejando sitio arriba para el título
function fitCs(W, H, wu, hu, topPx = 120) { return Math.max(.8, Math.min(W * .92 / wu, (H * .88 - topPx) / hu)); }
const AT = (L, cs) => Object.assign({}, L, { s: L.s * cs });
function timedScene(o) {
  let T = 0, ended = false;
  enterScene({
    tap(x, y) { if (o.tap) o.tap(x, y, T); },
    update(dt) { T += dt; if (o.update) o.update(dt, T); if (!ended && T > o.secs + .6) { ended = true; leaveScene(); o.end(); } },
    draw(c, t) {
      const W = VW, H = VH, cs = fitCs(W, H, o.fit[0], o.fit[1], o.label ? 165 : 90);
      o.draw(c, t, T, cs, W, H, H * .88);
      sceneTitle(c, o.title, o.sub ? o.sub(T) : '');
      if (o.label) {
        const left = Math.max(0, Math.ceil(o.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        text(c, o.label, W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff');
      }
    }
  });
}
// fondo con pared y suelo: la pared llega hasta fl (pie de la pared), la gente pisa en y
function wallBg(c, W, H, fl, wall, floor, tile) {
  c.fillStyle = wall; c.fillRect(0, 0, W, fl);
  if (tile) { c.strokeStyle = tile; c.lineWidth = 1.5; for (let x = 0; x < W; x += tile.length > 7 ? 26 : 26) line(c, x, 0, x, fl); for (let y = fl; y > 0; y -= 26) line(c, 0, y, W, y); }
  c.fillStyle = floor; c.fillRect(0, fl, W, H - fl);
  c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, fl, W, 3);
}
function backInRoom(id) { const o = hotelObjs.find(x => x.id === id); if (o) { A.x = o.spot.x; A.y = o.spot.y; A.face = 'down'; trail = trail.map(() => ({ x: A.x + 10, y: A.y })); PA.x = A.x + 14; PA.y = A.y + 6; MA.x = A.x + 24; MA.y = A.y + 2; hotelCollide(PA); hotelCollide(MA); cam.x = A.x; cam.y = A.y; } }

/* ---------- Ascensor: Adrian pulsa el botón de su piso ---------- */
function elevatorPanel() {
  if (!saved.hotel) { say('mama', 'Primero hay que ir a recepción'); return; }
  const cur = S.harea === 'lobby' ? 0 : S.hfloor, goal = cur === 0 ? myFloor() : 0;
  S.mode = 'panel';
  showPanel(`<h2 style="text-align:center">↕️ Ascensor</h2>
    <div class="info" style="text-align:center;font-size:18px">Estás en la planta <b>${cur}</b><br>🏷️ Tu habitación: <b>${myRoom()}</b></div>
    <div class="lift">${[7, 6, 5, 4, 3, 2, 1, 0].map(n => `<button data-n="${n}" class="${n === cur ? 'here' : ''}">${n}</button>`).join('')}</div>
    <button class="btn ghost" data-act="close">Salir del ascensor</button>`);
  panelCard.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
    const n = +b.dataset.n;
    if (n === cur) speak('Ya estamos en esta planta', 'mama');
    else if (n !== goal) speak('Ese no es tu piso. Pulsa tu piso correcto.', 'mama');
    else { b.classList.add('on'); speak(String(n), 'adrian'); setTimeout(() => { if (panelCard.contains(b)) liftScene(cur, n); }, 700); }
  });
  bindPanel({});
  speak(cur === 0 ? '¿A qué piso vamos?' : '¿Bajamos? Pulsa el cero', 'mama');
}
function liftScene(from, to) {
  panel.hidden = true;
  const per = 1.1, dur = Math.abs(to - from) * per; let T = 0;
  enterScene({
    tap() { },
    update(dt) {
      if (!T) { sfx.door(); this.hm = loopTone(80, { vol: .06, lp: 240, type: 'triangle' }); }
      if (cross(T, T + dt, dur)) { this.hm.stop(); sfx.ding(); }
      if (cross(T, T + dt, dur + 1.2)) sfx.door();
      T += dt;
      if (T > dur + 2.2) {
        leaveScene();
        if (to === 0) loadArea('lobby', 0, { x: 428, y: 30 }, [1, 0]);
        else { loadArea('floor', to, { x: 38, y: 34 }, [1, 0]); say('mama', `Busca la habitación ${myRoom()}`); }
      }
    },
    draw(c, t) {
      // cabina de 2 m de ancho y 2,3 m de alto, vista por dentro
      const W = VW, H = VH, cs = fitCs(W, H, 62, 64, 140), y = H * .88, cw = 52 * cs, ch = 60 * cs, cx = W / 2;
      const fNow = T < dur ? from + Math.sign(to - from) * Math.floor(T / per) : to;
      c.fillStyle = '#343a40'; c.fillRect(0, 0, W, H); // hueco del ascensor
      c.fillStyle = '#495057'; c.fillRect(cx - cw / 2 - 6 * cs, y - ch - 6 * cs, cw + 12 * cs, ch + 10 * cs);
      c.fillStyle = '#ced4da'; c.fillRect(cx - cw / 2, y - ch, cw, ch - 5 * cs); // pared del fondo
      c.fillStyle = '#b8c0c8'; poly(c, [cx - cw / 2, y - ch, cx - cw / 2 + 6 * cs, y - ch + 5 * cs, cx - cw / 2 + 6 * cs, y - 10 * cs, cx - cw / 2, y - 5 * cs]);
      poly(c, [cx + cw / 2, y - ch, cx + cw / 2 - 6 * cs, y - ch + 5 * cs, cx + cw / 2 - 6 * cs, y - 10 * cs, cx + cw / 2, y - 5 * cs]);
      c.fillStyle = '#868e96'; c.fillRect(cx - cw / 2, y - 5 * cs, cw, 5 * cs + 2); // suelo
      c.fillStyle = '#dee2e6'; c.fillRect(cx - cw / 2 + 6 * cs, y - 24 * cs, cw - 12 * cs, 1.5 * cs); // barandilla a 0,9 m
      c.fillStyle = '#fff8e1'; c.fillRect(cx - cw / 4, y - ch + 1 * cs, cw / 2, 1.5 * cs); // luz del techo
      [[MAMA, -15], [ADRIAN, 0], [PAPA, 15]].forEach(([L, dx]) => drawPerson(c, cx + dx * cs, y - 1 * cs, AT(L, cs), t, false, 'down'));
      // pantallita dentro y número grande arriba
      c.fillStyle = '#212529'; rr(c, cx - 5 * cs, y - ch + 4 * cs, 10 * cs, 5 * cs, 1 * cs); text(c, String(fNow), cx, y - ch + 6.5 * cs, 3.5 * cs, '#ff6b35');
      c.fillStyle = '#212529'; rr(c, W / 2 - 55, 80, 110, 60, 10);
      outlinedText(c, `${to > from ? '▲' : '▼'} ${fNow}`, W / 2, 110, 32, '#ff6b35', '#000');
      if (T > dur && T < dur + 1.3) outlinedText(c, '¡DING! 🔔', W / 2, 165, 24, '#fff', '#1d3557');
      if (T > dur + 1.2) { const k = clamp((T - dur - 1.2) / .9, 0, 1); c.fillStyle = `rgba(255,255,255,${k})`; c.fillRect(0, 0, W, H); }
      sceneTitle(c, '↕️ Ascensor', T < dur ? (to > from ? 'Subiendo…' : 'Bajando…') : `Planta ${to}`);
    }
  });
}

/* ---------- Puerta: Adrian acerca la pulsera con la mano y la puerta se abre ---------- */
function nfcScene(n) {
  let T = 0, tapT = -1;
  enterScene({
    tap() { if (tapT < 0) tapT = Math.max(T, 1.4); },
    update(dt) {
      T += dt;
      if (tapT >= 0) { const a0 = T - dt - tapT, a1 = T - tapT; if (cross(a0, a1, .8)) sfx.bip(); if (cross(a0, a1, 1.15)) sfx.unlock(); if (cross(a0, a1, 1.3)) sfx.creak(); }
      if (tapT >= 0 && T - tapT > 3.6) { leaveScene(); S.doorOpen = n; loadArea('room', myFloor(), { x: 30, y: 136 }, [1, 0]); say('mama', 'Hemos llegado a la habitación'); }
    },
    draw(c, t) {
      const W = VW, H = VH, cs = fitCs(W, H, 110, 70, 100), y = H * .88, fl = y - 6 * cs;
      wallBg(c, W, H, fl, '#efe3cf', '#7b2d26');
      c.fillStyle = '#c9b48f'; c.fillRect(0, fl - 3 * cs, W, 3 * cs);
      c.fillStyle = '#d9c7a7'; c.fillRect(0, fl - 72 * cs, W, 2 * cs); // moldura del techo (2,8 m)
      c.fillStyle = 'rgba(255,214,102,.6)'; circ(c, W / 2 - 52 * cs, fl - 46 * cs, 3 * cs); c.fillStyle = '#b08968'; c.fillRect(W / 2 - 53 * cs, fl - 44 * cs, 2 * cs, 4 * cs); // aplique
      c.fillStyle = '#6b4226'; c.fillRect(W / 2 + 22 * cs, fl - 58 * cs, 26 * cs, 18 * cs); c.fillStyle = '#9fd8f5'; c.fillRect(W / 2 + 23.5 * cs, fl - 56.5 * cs, 23 * cs, 15 * cs); c.fillStyle = '#7cc46a'; c.fillRect(W / 2 + 23.5 * cs, fl - 47 * cs, 23 * cs, 5.5 * cs); // cuadro
      const dx = W / 2 - 30 * cs, dw = 23 * cs, dh = 55 * cs; // puerta 0,9 × 2,1 m
      const a = tapT >= 0 ? T - tapT : -1, open = clamp((a - 1.3) / .9, 0, 1);
      c.fillStyle = '#5c3d2e'; c.fillRect(dx - 2 * cs, fl - dh - 2 * cs, dw + 4 * cs, dh + 2 * cs);
      c.fillStyle = '#ffe8b0'; c.fillRect(dx, fl - dh, dw, dh); // luz de la habitación
      c.fillStyle = '#8b5e3c'; c.fillRect(dx, fl - dh, dw * (1 - open * .8), dh);
      c.fillStyle = '#ffd166'; circ(c, dx + dw * (1 - open * .8) - 3 * cs, fl - 28 * cs, 1.2 * cs);
      c.fillStyle = '#fff'; rr(c, dx + dw / 2 - 8 * cs, fl - dh - 11 * cs, 16 * cs, 7 * cs, 1.5 * cs); text(c, String(n), dx + dw / 2, fl - dh - 7.5 * cs, 4.5 * cs, '#1d3557');
      // lector de la pulsera a 1 m de altura
      const rx = dx + dw + 4 * cs, ry = fl - 30 * cs, ok = a > .8;
      c.fillStyle = '#212529'; rr(c, rx, ry, 4 * cs, 7 * cs, 1 * cs);
      c.fillStyle = ok ? '#06d6a0' : '#e63946'; circ(c, rx + 2 * cs, ry + 1.8 * cs, .9 * cs);
      // la familia llega andando y se pone junto a la puerta
      const walkIn = smooth(clamp(T / 1.3, 0, 1)), goIn = a > 2.3 ? smooth(clamp((a - 2.3) / 1.1, 0, 1)) : 0;
      const adX = rx + 10 * cs, base = [[ADRIAN, adX], [PAPA, adX + 24 * cs], [MAMA, adX + 44 * cs]];
      base.forEach(([L, bx], i) => {
        let x = lerp(W + 30 * cs + i * 18 * cs, bx, walkIn); const s = L.s * cs;
        if (goIn) x = lerp(bx, dx + dw / 2, goIn);
        c.globalAlpha = goIn > .75 ? clamp((1 - goIn) * 4, 0, 1) : 1;
        if (L === ADRIAN && a >= 0 && !goIn) {
          const k = a < .7 ? smooth(a / .7) : a < 1.6 ? 1 : 1 - smooth(clamp((a - 1.6) / .5, 0, 1));
          const hx = lerp(-9, (rx + 2 * cs - x) / s, k), hy = lerp(-15, (ry + 4 * cs - y) / s, k);
          const hand = drawPersonArm(c, x, y, L, s, t, -1, hx, hy, 'left');
          c.fillStyle = '#4361ee'; rr(c, hand.x + 0 * s, hand.y + 1 * s, 3.2 * s, 2.6 * s, .8 * s); // pulsera en la muñeca
        } else drawPerson(c, x, y, AT(L, cs), t, walkIn < 1 || goIn > 0, goIn ? 'up' : 'left');
        c.globalAlpha = 1;
      });
      if (ok && a < 2) outlinedText(c, '¡Bip! ✅', W / 2, 165, 26, '#fff', '#06a77d');
      sceneTitle(c, `🚪 Habitación ${n}`, T > 1.4 && tapT < 0 ? '👆 Toca la pantalla para acercar la pulsera' : '');
    }
  });
  speak('Acerca la pulsera a la puerta', 'mama');
}

/* ---------- Escenas de la habitación (todo a escala) ---------- */
function roomWC(spotId = 'vater') { // también el aseo de la piscina (spotId = 'aseos')
  const caca = S.poo > 50, before = S.bladder;
  timedScene({
    title: '🚽 Aseo', secs: 7, fit: [100, 66],
    update(dt, T) { if (cross(T - dt, T, 1.6) || cross(T - dt, T, 4.6)) sfx.click(); if (cross(T - dt, T, 1.9)) sfx.pee(1.4); if (cross(T - dt, T, 3.4)) sfx.flush(); if (cross(T - dt, T, 5.6)) sfx.tap(); },
    draw(c, t, T, cs, W, H, y) {
      const fl = y - 6 * cs; wallBg(c, W, H, fl, '#d6eef0', '#e0f2f1', '#bfe0e4');
      const door = W / 2 - 24 * cs, sink = W / 2 + 22 * cs, dw = 23 * cs, dh = 55 * cs;
      const inside = T > 1.6 && T < 4.6, opened = T < 1.6 || T > 4.6;
      c.fillStyle = '#adb5bd'; c.fillRect(door - dw / 2 - 2 * cs, fl - dh - 2 * cs, dw + 4 * cs, dh + 2 * cs);
      c.fillStyle = opened ? '#f1f3f5' : '#ffffff'; c.fillRect(door - dw / 2, fl - dh, dw, dh);
      if (opened) { c.fillStyle = '#fff'; rr(c, door - 6 * cs, fl - 21 * cs, 12 * cs, 9 * cs, 1.5 * cs); c.fillStyle = '#f1f3f5'; ell(c, door, fl - 11 * cs, 8 * cs, 2.5 * cs); c.fillRect(door - 4 * cs, fl - 11 * cs, 8 * cs, 11 * cs); }
      else { c.fillStyle = '#e9ecef'; c.fillRect(door - dw / 2 + 2 * cs, fl - dh + 2 * cs, dw - 4 * cs, dh - 4 * cs); c.fillStyle = '#adb5bd'; circ(c, door + dw / 2 - 3 * cs, fl - 28 * cs, 1.2 * cs); }
      c.fillStyle = '#adb5bd'; rr(c, sink - 9 * cs, fl - 52 * cs, 18 * cs, 16 * cs, 2 * cs); c.fillStyle = '#e3f2fd'; rr(c, sink - 8 * cs, fl - 51 * cs, 16 * cs, 14 * cs, 1.5 * cs); // espejo
      c.fillStyle = '#fff'; rr(c, sink - 10 * cs, fl - 23 * cs, 20 * cs, 5 * cs, 1.5 * cs); c.fillStyle = '#e9ecef'; c.fillRect(sink - 3 * cs, fl - 18 * cs, 6 * cs, 18 * cs); // lavabo a 0,85 m
      let ax = T < 1.4 ? lerp(W + 20 * cs, door, T / 1.4) : T > 4.6 ? lerp(door, sink + 8 * cs, clamp((T - 4.6) / 1, 0, 1)) : door;
      if (!inside) drawPerson(c, ax, y, AT(ADRIAN, cs), t, T < 1.4 || (T > 4.6 && T < 5.6), T < 1.6 ? 'left' : T > 5.6 ? 'left' : 'right');
      if (inside) outlinedText(c, T < 3.4 ? '🎵 la la la…' : '¡FLUSSSH! 🌊', W / 2, 170, 26, '#fff', '#1d7fb8');
      if (T > 5.6) { outlinedText(c, '🧼 ¡Lávate las manos!', W / 2, 170, 24, '#fff', '#2a9d8f'); emoji(c, '🫧', sink, fl - 26 * cs - Math.sin(t * 3) * 2 * cs, 7 * cs); }
    },
    end() { S.bladder = 0; S.poo = 0; S.wc++; S.joy = clamp(S.joy + (before > 60 ? 6 : 2), 0, 100); S.warn = {}; passTime(5); backInRoom(spotId); say('adrian', caca ? 'Caca se acabó 🚽' : 'Pipí se acabó 🚽'); if (spotId === 'vater') routineDone('pipi'); }
  });
}
function teethScene() { closeUpScene('dientes', () => { S.teethT = S.time; passTime(3); backInRoom('lavabo'); say('adrian', 'Lavarse los dientes se acabó 🦷'); routineDone('dientes'); }); }
function showerScene() {
  const drops = [];
  timedScene({
    title: '🚿 Ducha', label: 'Duchándose', secs: 30, fit: [50, 62],
    update(dt) { if (!this.w) { this.w = loopNoise({ f: 'bandpass', freq: 2400, q: .5, vol: .09 }); this.d = loopDrops(16); } if (Math.random() < dt * 40) drops.push({ x: rnd(-1, 1), y: 0, v: rnd(.8, 1.2) }); drops.forEach(d => d.y += d.v * dt * 1.6); for (let i = drops.length - 1; i >= 0; i--) if (drops[i].y > 1) drops.splice(i, 1); },
    draw(c, t, T, cs, W, H, y) {
      const fl = y - 6 * cs; wallBg(c, W, H, fl, '#d6eef0', '#e0f2f1', '#bfe0e4');
      const x = W / 2, sw = 36 * cs; // plato de ducha de 1,4 m
      c.fillStyle = '#f8f9fa'; c.fillRect(x - sw / 2, y - 3 * cs, sw, 4 * cs);
      c.fillStyle = '#adb5bd'; c.fillRect(x + 12 * cs, fl - 56 * cs, 1.5 * cs, 26 * cs); c.fillRect(x + 4 * cs, fl - 56 * cs, 9 * cs, 1.5 * cs); circ(c, x + 4 * cs, fl - 54 * cs, 3 * cs); // alcachofa a 2,1 m
      drawPerson(c, x, y - 1 * cs, AT(ADRIAN, cs), t, false, 'down');
      c.strokeStyle = 'rgba(80,170,230,.85)'; c.lineWidth = 1 * cs;
      drops.forEach(d => { const dx = x + 4 * cs + d.x * 8 * cs, dy = fl - 52 * cs + d.y * 52 * cs; line(c, dx, dy, dx, dy + 3 * cs); });
      c.fillStyle = 'rgba(205,232,245,.82)'; c.fillRect(x - sw / 2, y - 24 * cs, sw, 22 * cs); // mampara esmerilada
      c.strokeStyle = '#adb5bd'; c.lineWidth = 1; c.strokeRect(x - sw / 2, y - 24 * cs, sw, 22 * cs);
      c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 5; i++) circ(c, x + Math.sin(t + i) * 14 * cs, fl - 40 * cs - ((t * 8 + i * 7) % 20) * cs, 3.5 * cs);
    },
    end() { S.joy = clamp(S.joy + 5, 0, 100); passTime(10); backInRoom('ducha'); say('adrian', 'Ducha se acabó 🚿'); }
  });
}
function tvScene() {
  timedScene({
    title: '📺 Ver la tele', label: 'Viendo la tele', secs: 30, fit: [96, 68],
    update() { if (!this.m) this.m = loopMusic(CARTOON, .3, .045); },
    draw(c, t, T, cs, W, H, y) {
      const fl = y - 16 * cs; wallBg(c, W, H, fl, '#f7efe2', '#c8a27a');
      const tw = 36 * cs, th = 21 * cs, tx = W / 2 - tw / 2, ty = fl - 50 * cs; // tele de 1,4 m colgada en la pared
      c.fillStyle = '#212529'; rr(c, tx - 1.5 * cs, ty - 1.5 * cs, tw + 3 * cs, th + 3 * cs, 1 * cs);
      c.save(); c.beginPath(); c.rect(tx, ty, tw, th); c.clip();
      c.fillStyle = '#8ecae6'; c.fillRect(tx, ty, tw, th); c.fillStyle = '#7cc46a'; c.fillRect(tx, ty + th * .72, tw, th * .28);
      emoji(c, '☀️', tx + tw * .85, ty + th * .2, th * .22);
      const bx = tx + ((t * 30 * cs / 4) % tw), by = ty + th * .72 - Math.abs(Math.sin(t * 3)) * th * .45;
      c.fillStyle = '#e63946'; circ(c, bx, by - th * .06, th * .07);
      emoji(c, '🐶', tx + tw * .3 + Math.sin(t * 2) * tw * .12, ty + th * .6, th * .25);
      c.restore();
      // la familia sentada en el borde de la cama (0,5 m), de espaldas
      const seat = y - 13 * cs;
      [[MAMA, -17], [ADRIAN, 0], [PAPA, 17]].forEach(([L, dx]) => { const s = L.s * cs; drawPerson(c, W / 2 + dx * cs, seat + 13 * s, AT(L, cs), t, false, 'up'); });
      c.fillStyle = '#ffffff'; rr(c, W / 2 - 34 * cs, seat, 68 * cs, 4 * cs, 1.5 * cs); c.fillStyle = '#e63946'; c.fillRect(W / 2 - 34 * cs, seat + 3 * cs, 68 * cs, 6 * cs);
      c.fillStyle = '#8b5e3c'; c.fillRect(W / 2 - 35 * cs, seat + 9 * cs, 70 * cs, 4 * cs); c.fillRect(W / 2 - 33 * cs, seat + 13 * cs, 2 * cs, 0);
    },
    end() { S.joy = clamp(S.joy + 8, 0, 100); passTime(15); backInRoom('tele'); say('adrian', 'Tele se acabó 📺'); }
  });
}
// armario: elegir qué ponerse (lo que no lleva puesto): vestirse, pijama o bañador
function wardrobeMenu() {
  const now = S.pijama ? 'pijama' : S.banador ? 'banador' : 'ropa';
  const opts = [{ id: 'ropa', label: '👕 Vestirse' }, { id: 'pijama', label: '🛌 Ponerse el pijama' }, { id: 'banador', label: '🩳 Ponerse el bañador' }].filter(o => o.id !== now);
  choicePanel('👕', '¿Qué te pones?', opts, k => wardrobeScene(k), { voice: '¿Qué te pones? ' + opts.map(o => o.label.slice(3)).join('. ') });
}
function wardrobeScene(kind) {
  if (!kind) kind = S.pijama ? 'ropa' : 'pijama';
  const toPj = kind === 'pijama', what = kind === 'pijama' ? 'Ponerse el pijama' : kind === 'banador' ? 'Ponerse el bañador' : 'Vestirse';
  let done = false;
  timedScene({
    title: '👕 ' + what, secs: 4, fit: [80, 62],
    update(dt, T) { if (cross(T - dt, T, .2)) sfx.creak(); if (cross(T - dt, T, 1.6)) sfx.rustle(); if (T > 2 && !done) { done = true; if (kind === 'banador') setBanador(); else setPijama(toPj); } },
    draw(c, t, T, cs, W, H, y) {
      const fl = y - 6 * cs; wallBg(c, W, H, fl, '#f7efe2', '#c8a27a');
      const wx = W / 2 - 16 * cs, ww = 31 * cs, wh = 57 * cs; // armario 1,2 × 2,2 m
      c.fillStyle = '#6b4226'; c.fillRect(wx - ww / 2, fl - wh, ww, wh);
      c.fillStyle = '#3a2e28'; c.fillRect(wx - ww / 2 + 1.5 * cs, fl - wh + 1.5 * cs, ww - 3 * cs, wh - 3 * cs);
      c.fillStyle = '#adb5bd'; c.fillRect(wx - ww / 2 + 2 * cs, fl - wh + 7 * cs, ww - 4 * cs, 1 * cs);
      ['#e63946', '#8ecae6', '#2a9d8f', '#ffb703'].forEach((col, i) => { c.fillStyle = col; rr(c, wx - ww / 2 + 3 * cs + i * 6.5 * cs, fl - wh + 8 * cs, 5.5 * cs, 13 * cs, 1 * cs); });
      c.fillStyle = '#8b5e3c'; c.fillRect(wx + ww / 2, fl - wh, 4 * cs, wh); // puerta abierta
      if (T > 1.6 && T < 2.4) { c.fillStyle = 'rgba(255,255,255,.85)'; circ(c, W / 2 + 18 * cs, y - 18 * cs, 22 * cs * (1 - Math.abs(T - 2) * 2.5)); }
      drawPerson(c, W / 2 + 18 * cs, y, AT(ADRIAN, cs), t, false, 'down');
    },
    end() { passTime(3); backInRoom('armario'); say('adrian', `${what} se acabó 👕`); }
  });
}
// camas (1 × 2 m) vistas desde los pies: cabeza en la almohada y manta
function drawBedsFront(c, W, cs, y, who, t, sleeping) {
  const n = who.length, bw = 26 * cs, gap = 12 * cs, x0 = W / 2 - (n * bw + (n - 1) * gap) / 2, len = 40 * cs, top = y - len;
  who.forEach((L, i) => {
    const x = x0 + i * (bw + gap);
    c.fillStyle = '#6b4226'; rr(c, x - 1 * cs, top - 12 * cs, bw + 2 * cs, 14 * cs, 2 * cs); // cabecero
    c.fillStyle = '#8b5e3c'; c.fillRect(x - 1 * cs, y - 2 * cs, bw + 2 * cs, 5 * cs); // pie de la cama
    c.fillStyle = '#ffffff'; rr(c, x, top, bw, len, 2 * cs);
    c.fillStyle = '#f1f1f1'; rr(c, x + 3 * cs, top + 2 * cs, bw - 6 * cs, 10 * cs, 3 * cs); // almohada
    drawHead(c, x + bw / 2, top + 8 * cs, L, L.s * cs, 'down');
    if (sleeping) { c.fillStyle = L.skin; c.fillRect(x + bw / 2 - 5 * L.s * cs, top + 7.5 * cs, 10 * L.s * cs, 2.2 * cs); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x + bw / 2 - 4 * cs, top + 8.4 * cs, 2.6 * cs, .7 * cs); c.fillRect(x + bw / 2 + 1.4 * cs, top + 8.4 * cs, 2.6 * cs, .7 * cs); }
    c.fillStyle = L === ADRIAN ? '#e63946' : L === PAPA ? '#457b9d' : '#2a9d8f'; rr(c, x - 1 * cs, top + 15 * cs, bw + 2 * cs, len - 15 * cs, 2 * cs); // manta
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x - 1 * cs, top + 15 * cs, bw + 2 * cs, 2.5 * cs);
    if (sleeping) { const k = (t * .6 + i * .33) % 1; c.globalAlpha = 1 - k; text(c, 'z', x + bw * .8 + k * 6 * cs, top - k * 14 * cs, (4 + k * 4) * cs, '#fff'); c.globalAlpha = 1; }
  });
}
function bedAct() {
  if (!isNight()) {
    timedScene({
      title: '🛏️ Descansar', label: 'Descansando', secs: 20, fit: [50, 56],
      draw(c, t, T, cs, W, H, y) { wallBg(c, W, H, y - 46 * cs, '#f7efe2', '#c8a27a'); drawBedsFront(c, W, cs, y, [ADRIAN], t, T > 2); },
      end() { S.joy = clamp(S.joy + 10, 0, 100); passTime(20); backInRoom('cama'); say('adrian', 'Descansar se acabó 🛏️'); }
    });
    return;
  }
  const falta = [];
  if (!S.pijama) falta.push('ponerse el pijama');
  if (!(S.teethT >= 1140)) falta.push('lavarse los dientes');
  if (falta.length) { say('mama', `Antes hay que ${falta.join(' y ')}`); return; }
  sleepScene();
}
function sleepScene() {
  let T = 0, offT = -1, done = false;
  const SLEEP = 60;
  const geo = () => { const W = VW, H = VH, cs = fitCs(W, H, 112, 60, 170), y = H * .88; return { W, H, cs, y, sw: { x: W / 2 + 46 * cs, y: y - 76 * cs, w: 7 * cs, h: 10 * cs } }; };
  enterScene({
    tap(x, y) { if (offT >= 0) return; const { sw } = geo(), pad = 30; if (x > sw.x - pad && x < sw.x + sw.w + pad && y > sw.y - pad && y < sw.y + sw.h + pad) { offT = T; sfx.click(); } },
    update(dt) {
      T += dt;
      if (offT >= 0 && T - offT > SLEEP + 3.5 && !done) {
        done = true; newMorning(); leaveScene(); backInRoom('cama');
        say('mama', 'Ya ha salido el sol. Es por la mañana.'); sfx.birds();
        setTimeout(() => S && S.mode === 'world' && routinePopup(), 400);
      }
    },
    draw(c, t) {
      const { W, H, cs, y, sw } = geo(), a = offT >= 0 ? T - offT : -1;
      wallBg(c, W, H, y - 46 * cs, '#f7efe2', '#c8a27a');
      c.fillStyle = '#fff'; c.fillRect(W / 2 - 50 * cs, y - 82 * cs, 34 * cs, 22 * cs); c.fillStyle = a > SLEEP ? '#9fd8f5' : '#0b1d3a'; c.fillRect(W / 2 - 48.5 * cs, y - 80.5 * cs, 31 * cs, 19 * cs); // ventana
      emoji(c, a > SLEEP ? '☀️' : '🌙', W / 2 - 33 * cs, y - 71 * cs, 9 * cs);
      drawBedsFront(c, W, cs, y, [PAPA, ADRIAN, MAMA], t, a > 1);
      c.fillStyle = '#fff'; rr(c, sw.x, sw.y, sw.w, sw.h, 1.5 * cs); c.fillStyle = '#ced4da'; rr(c, sw.x + sw.w * .25, sw.y + sw.h * (a >= 0 ? .52 : .13), sw.w * .5, sw.h * .35, 1 * cs); // interruptor
      if (a < 0) { c.strokeStyle = `rgba(255,190,11,${.5 + .5 * Math.sin(t * 6)})`; c.lineWidth = 4; c.strokeRect(sw.x - 8, sw.y - 8, sw.w + 16, sw.h + 16); emoji(c, '👆', sw.x + sw.w / 2, sw.y + sw.h + 24, 26); }
      let dark = 0; if (a >= 0) dark = a < SLEEP ? Math.min(.82, a * 2) : Math.max(0, .82 - (a - SLEEP) / 3 * .82);
      if (dark > 0) { c.fillStyle = `rgba(5,10,30,${dark})`; c.fillRect(0, 0, W, H); }
      if (a < 0) sceneTitle(c, '🌙 A dormir', '👆 Toca el interruptor para apagar la luz');
      else if (a < SLEEP) {
        sceneTitle(c, '🌙 Durmiendo', '');
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        text(c, 'Luz apagada', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${Math.max(0, Math.ceil(SLEEP - a))} s`, W / 2, 128, 30, '#e63946', '#fff');
      } else sceneTitle(c, '☀️ ¡Buenos días!', '');
    }
  });
  speak('Apaga la luz', 'mama');
}
/* ---------- Frente al espejo: Adrian visto de cerca (cara, brazos y manos) ---------- */
// cara detallada: radio R; o = { eyes: 'open'|'closed', mouth: 'smile'|'open', foam, messy, wet, t }
function drawFace(c, x, y, R, o) {
  const skin = ADRIAN.skin, hair = ADRIAN.hair, sh = '#e0b48f';
  // orejas
  c.fillStyle = skin; ell(c, x - R * .96, y + R * .08, R * .2, R * .27); ell(c, x + R * .96, y + R * .08, R * .2, R * .27);
  c.fillStyle = sh; ell(c, x - R * .96, y + R * .08, R * .1, R * .16); ell(c, x + R * .96, y + R * .08, R * .1, R * .16);
  // cara (un poco ovalada) con sombra suave en la barbilla
  c.fillStyle = skin; ell(c, x, y, R * .95, R * 1.05);
  c.fillStyle = 'rgba(200,130,90,.15)'; ell(c, x, y + R * .78, R * .55, R * .2);
  // pelo: más o menos despeinado
  const m = o.messy || 0;
  c.fillStyle = hair;
  c.beginPath(); c.arc(x, y - R * .08, R * 1.03, Math.PI * 1.04, Math.PI * 1.96); // casquete
  c.lineTo(x + R * .99, y - R * .12); c.quadraticCurveTo(x + R * .9, y - R * .4, x + R * .72, y - R * .42);
  for (let i = 0; i < 5; i++) { const x1 = x + R * (.72 - (i + .5) * .288), x2 = x + R * (.72 - (i + 1) * .288); c.quadraticCurveTo(x1, y - R * (.27 + (i % 2) * .05), x2, y - R * .44); } // flequillo en ondas
  c.quadraticCurveTo(x - R * .9, y - R * .4, x - R * .99, y - R * .12); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = R * .07; c.beginPath(); c.arc(x - R * .1, y - R * .2, R * .75, Math.PI * 1.25, Math.PI * 1.55); c.stroke(); // brillo
  if (m > .02) for (let i = 0; i < 7; i++) { // mechones de punta
    const a = Math.PI * (1.12 + i * .13), bx = x + Math.cos(a) * R * .92, by = y - R * .25 + Math.sin(a) * R * .8, len = R * (.22 + (i % 3) * .1) * m;
    c.beginPath(); c.moveTo(bx - R * .1, by + R * .05); c.lineTo(bx + Math.cos(a + (i % 2 ? .4 : -.4)) * len, by + Math.sin(a + (i % 2 ? .4 : -.4)) * len); c.lineTo(bx + R * .1, by + R * .05); c.fill();
  }
  // cejas
  c.strokeStyle = hair; c.lineWidth = R * .07; c.lineCap = 'round';
  line(c, x - R * .48, y - R * .3, x - R * .2, y - R * .34); line(c, x + R * .2, y - R * .34, x + R * .48, y - R * .3);
  // ojos
  if (o.eyes === 'closed') { c.strokeStyle = '#3a2e28'; c.lineWidth = R * .06; c.beginPath(); c.arc(x - R * .34, y - R * .1, R * .13, .15 * Math.PI, .85 * Math.PI); c.stroke(); c.beginPath(); c.arc(x + R * .34, y - R * .1, R * .13, .15 * Math.PI, .85 * Math.PI); c.stroke(); }
  else [-1, 1].forEach(sd => { c.fillStyle = '#fff'; ell(c, x + sd * R * .34, y - R * .08, R * .16, R * .19); c.fillStyle = '#5b3a1e'; circ(c, x + sd * R * .34, y - R * .06, R * .11); c.fillStyle = '#111'; circ(c, x + sd * R * .34, y - R * .06, R * .06); c.fillStyle = '#fff'; circ(c, x + sd * R * .31, y - R * .1, R * .03); });
  // nariz y mofletes
  c.fillStyle = sh; ell(c, x, y + R * .16, R * .09, R * .07);
  c.fillStyle = 'rgba(255,120,120,.3)'; circ(c, x - R * .55, y + R * .25, R * .14); circ(c, x + R * .55, y + R * .25, R * .14);
  // boca
  const my = y + R * .48;
  if (o.mouth === 'open') {
    c.fillStyle = '#7a2e2e'; ell(c, x, my, R * .24, R * .15);
    c.fillStyle = '#fff'; c.fillRect(x - R * .17, my - R * .12, R * .34, R * .07);
  } else { c.strokeStyle = '#b5523b'; c.lineWidth = R * .06; c.beginPath(); c.arc(x, my - R * .1, R * .22, .2 * Math.PI, .8 * Math.PI); c.stroke(); }
  if (o.foam) { c.fillStyle = 'rgba(255,255,255,.95)'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + (o.t || 0); circ(c, x + Math.cos(a) * R * .22, my + Math.sin(a) * R * .11, R * (.05 + .05 * o.foam)); } }
  if (o.wet) { c.fillStyle = 'rgba(120,190,240,.85)'; [[-.5, .05], [.45, .3], [-.2, .62], [.3, -.2], [.62, .55]].forEach(([dx, dy], i) => { if (i / 5 < o.wet) { ell(c, x + dx * R, y + dy * R, R * .04, R * .065); } }); }
}
// brazo con hombro, codo y mano (dos huesos), manga del color de la camiseta
function drawArm(c, sx, sy, tx, ty, side, R, sleeve) {
  const L1 = R * 1.15, L2 = R * 1.05;
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const mx = L1 + L2 - 1;
  if (d > mx) { tx = sx + dx / d * mx; ty = sy + dy / d * mx; dx = tx - sx; dy = ty - sy; d = mx; }
  const a = Math.atan2(dy, dx), b = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e1 = { x: sx + Math.cos(a + b) * L1, y: sy + Math.sin(a + b) * L1 }, e2 = { x: sx + Math.cos(a - b) * L1, y: sy + Math.sin(a - b) * L1 };
  const e = (side > 0 ? e1.x > e2.x : e1.x < e2.x) ? e1 : e2; // el codo hacia fuera
  c.lineCap = 'round';
  c.strokeStyle = sleeve; c.lineWidth = R * .42; line(c, sx, sy, e.x, e.y);
  c.strokeStyle = ADRIAN.skin; c.lineWidth = R * .3; line(c, e.x, e.y, tx, ty);
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = R * .3; line(c, e.x, e.y, lerp(e.x, tx, .3), lerp(e.y, ty, .3));
  // mano
  const ha = Math.atan2(ty - e.y, tx - e.x);
  c.save(); c.translate(tx, ty); c.rotate(ha);
  c.fillStyle = ADRIAN.skin; ell(c, R * .12, 0, R * .26, R * .21);
  c.fillStyle = '#e8b896'; ell(c, R * .1, side * R * .2, R * .11, R * .07); // pulgar
  c.restore();
  return { x: tx, y: ty, a: ha };
}
// baño visto desde el espejo: azulejos, toallero y lavabo delante
function mirrorBg(c, W, H, t, water) {
  c.fillStyle = '#d6eef0'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#bfe0e4'; c.lineWidth = 1.5; for (let x = 0; x < W; x += 34) line(c, x, 0, x, H); for (let y = 0; y < H; y += 34) line(c, 0, y, W, y);
  c.fillStyle = '#adb5bd'; c.fillRect(W * .06, H * .3, W * .2, 4); c.fillStyle = '#fff'; rr(c, W * .08, H * .3, W * .16, H * .16, 4); c.fillStyle = '#8ecae6'; c.fillRect(W * .08, H * .42, W * .16, H * .02); // toalla
  c.fillStyle = '#868e96'; rr(c, W * .78, H * .18, W * .1, H * .38, 6); c.fillStyle = '#ced4da'; rr(c, W * .79, H * .19, W * .08, H * .36, 5); // puerta
}
function mirrorFg(c, W, H, ct, water, t) {
  const bh = Math.max(18, H * .045);
  c.fillStyle = '#b08968'; c.fillRect(0, ct + bh, W, H - ct - bh); // mueble de madera
  c.fillStyle = '#9c6644'; c.fillRect(0, ct + bh, W, 4);
  c.strokeStyle = '#8b5e3c'; c.lineWidth = 2; c.strokeRect(W * .08, ct + bh + 12, W * .4, H - ct - bh - 20); c.strokeRect(W * .52, ct + bh + 12, W * .4, H - ct - bh - 20);
  c.fillStyle = '#e9ecef'; circ(c, W * .45, ct + bh + (H - ct - bh) / 2, 4); circ(c, W * .55, ct + bh + (H - ct - bh) / 2, 4);
  c.fillStyle = '#f8f9fa'; c.fillRect(0, ct, W, bh); c.fillStyle = '#dee2e6'; c.fillRect(0, ct + bh - 3, W, 3); // encimera
  c.fillStyle = '#dee2e6'; ell(c, W / 2, ct + bh * .45, W * .18, bh * .38); c.fillStyle = '#cfe8ff'; ell(c, W / 2, ct + bh * .5, W * .16, bh * .28); // pila
  c.fillStyle = '#adb5bd'; rr(c, W / 2 - 6, ct - 30, 12, 32, 3); rr(c, W / 2 - 6, ct - 30, 36, 10, 4); c.fillStyle = '#ced4da'; c.fillRect(W / 2 - 4, ct - 28, 3, 28); // grifo
  if (water) { c.fillStyle = 'rgba(120,190,240,.75)'; c.fillRect(W / 2 + 22, ct - 20, 5, bh * .5 + 20); }
}
// escena de cerca: kind = 'cara' | 'dientes' | 'peinar'
function closeUpScene(kind, done) {
  const secs = kind === 'cara' ? 15 : kind === 'dientes' ? 20 : 12;
  const drops = [];
  timedScene({
    title: kind === 'cara' ? '💦 Lavarse la cara' : kind === 'dientes' ? '🦷 Lavarse los dientes' : '💇 Peinarse',
    label: kind === 'cara' ? 'Lavándose la cara' : kind === 'dientes' ? 'Cepillando los dientes' : 'Peinándose', secs, fit: [10, 10],
    update(dt, T) {
      this.k = (this.k || 0) - dt;
      if (this.k <= 0 && T < secs) {
        if (kind === 'dientes') { this.k = T > secs - 3 ? 9 : .2; if (T > secs - 3) sfx.tap(); else sfx.scratch(); }
        else if (kind === 'peinar') { this.k = .7; sfx.rustle(); }
        else { this.k = 1.3; sfx.splash(.35); }
      }
      drops.forEach(d => { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 900 * dt; d.l -= dt; }); for (let i = drops.length - 1; i >= 0; i--) if (drops[i].l < 0) drops.splice(i, 1); },
    draw(c, t, T, cs, W, H) {
      const R = Math.min(W * .2, (H - 190) * .2), hx = W / 2, hy = Math.max(175 + R * 1.2, H * .43), ct = Math.min(H * .84, hy + R * 2.5);
      let water = false;
      // manos: dónde van según la acción
      let lh = { x: hx - R * 1.3, y: ct + R * 1.6 }, rh = { x: hx + R * 1.3, y: ct + R * 1.6 }, face = { eyes: 'open', mouth: 'smile', t: t * 4 }, tool = null;
      if (kind === 'cara') {
        if (T < 12) {
          const k = T % 3;
          water = true;
          if (k < .8) { const p = smooth(k / .8); lh = { x: lerp(hx - R * .75, hx - R * .3, p), y: lerp(hy + R * .2, ct + R * .15, p) }; rh = { x: lerp(hx + R * .75, hx + R * .3, p), y: lerp(hy + R * .2, ct + R * .15, p) }; }
          else if (k < 1.2) { lh = { x: hx - R * .3, y: ct + R * .15 }; rh = { x: hx + R * .3, y: ct + R * .15 }; tool = 'agua'; }
          else if (k < 1.9) { const p = smooth((k - 1.2) / .7); lh = { x: lerp(hx - R * .3, hx - R * .62, p), y: lerp(ct + R * .15, hy + R * .2, p) }; rh = { x: lerp(hx + R * .3, hx + R * .62, p), y: lerp(ct + R * .15, hy + R * .2, p) }; tool = p < .9 ? 'agua' : null; }
          else { lh = { x: hx - R * .66 + Math.sin(t * 20) * R * .05, y: hy + R * .15 }; rh = { x: hx + R * .66 - Math.sin(t * 20) * R * .05, y: hy + R * .15 }; face.eyes = 'closed'; if (Math.random() < .5) drops.push({ x: hx + rnd(-R, R) * .7, y: hy + R * .4, vx: rnd(-80, 80), vy: rnd(-200, -60), l: .8 }); }
          face.wet = clamp(T / 6, 0, 1);
        } else { // secarse con la toalla
          const p = Math.sin((T - 12) * 6) * .25;
          lh = { x: hx - R * .7, y: hy + R * (.1 + p) }; rh = { x: hx + R * .7, y: hy + R * (.1 + p) }; face.eyes = 'closed'; tool = 'toalla'; face.wet = Math.max(0, 1 - (T - 12) / 2.5);
        }
      } else if (kind === 'dientes') {
        const wig = Math.sin(t * 18) * R * .12;
        rh = { x: hx + R * .55 + wig, y: hy + R * .62 }; tool = 'cepillo'; face.mouth = 'open'; face.foam = clamp((T - 2) / 8, 0, 1);
        if (T > secs - 3) { water = true; face.foam = Math.max(0, 1 - (T - secs + 3) / 2); rh = { x: hx + R * 1.3, y: ct + R * 1.6 }; tool = null; face.mouth = 'smile'; }
      } else { // peinarse: el peine pasa por el pelo de lado a lado
        const k = (T % 2) / 2, p = Math.sin(k * Math.PI);
        rh = { x: lerp(hx + R * .9, hx - R * .5, k), y: hy - R * (.9 + .2 * p) }; lh = { x: hx - R * 1.05, y: hy - R * .1 }; tool = 'peine';
        face.messy = clamp(1 - T / (secs - 2), 0, 1);
      }
      mirrorBg(c, W, H, t, water);
      // cuerpo: camiseta y cuello
      const sy = hy + R * 1.45, shirt = ADRIAN.shirt;
      c.fillStyle = ADRIAN.skin; c.fillRect(hx - R * .28, hy + R * .8, R * .56, R * .7);
      c.fillStyle = shirt; c.beginPath(); c.moveTo(hx - R * 1.5, H); c.lineTo(hx - R * 1.45, sy + R * .25); c.quadraticCurveTo(hx - R * 1.4, sy - R * .05, hx - R * .9, sy - R * .1); c.lineTo(hx + R * .9, sy - R * .1); c.quadraticCurveTo(hx + R * 1.4, sy - R * .05, hx + R * 1.45, sy + R * .25); c.lineTo(hx + R * 1.5, H); c.fill();
      c.fillStyle = ADRIAN.skin; c.beginPath(); c.moveTo(hx - R * .32, sy - R * .1); c.lineTo(hx, sy + R * .3); c.lineTo(hx + R * .32, sy - R * .1); c.fill(); // cuello de pico
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(hx - R * .05, sy + R * .35, R * .1, H);
      drawFace(c, hx, hy, R, face);
      // brazos y lo que llevan en la mano
      const L = drawArm(c, hx - R * 1.2, sy + R * .15, lh.x, lh.y, -1, R, shirt);
      const Rr = drawArm(c, hx + R * 1.2, sy + R * .15, rh.x, rh.y, 1, R, shirt);
      if (tool === 'agua') { c.fillStyle = 'rgba(120,190,240,.8)'; ell(c, L.x + R * .18, L.y - R * .05, R * .2, R * .09); ell(c, Rr.x - R * .18, Rr.y - R * .05, R * .2, R * .09); }
      if (tool === 'toalla') { c.fillStyle = '#ffffff'; rr(c, hx - R * .95, hy + R * (.05 + Math.sin((T - 12) * 6) * .25), R * 1.9, R * .7, R * .12); c.fillStyle = '#8ecae6'; c.fillRect(hx - R * .95, hy + R * (.6 + Math.sin((T - 12) * 6) * .25), R * 1.9, R * .08); }
      if (tool === 'cepillo') { c.save(); c.translate(Rr.x, Rr.y); c.rotate(Math.PI); c.fillStyle = '#4361ee'; rr(c, -R * .05, -R * .06, R * .75, R * .12, R * .05); c.fillStyle = '#fff'; c.fillRect(R * .55, -R * .14, R * .2, R * .09); c.restore(); }
      if (tool === 'peine') { c.save(); c.translate(Rr.x, Rr.y); c.rotate(Math.PI * .95); c.fillStyle = '#6b4226'; rr(c, -R * .1, -R * .07, R * .6, R * .1, R * .03); for (let i = 0; i < 8; i++) c.fillRect(-R * .06 + i * R * .07, R * .02, R * .03, R * .12); c.restore(); }
      c.fillStyle = 'rgba(120,190,240,.85)'; drops.forEach(d => ell(c, d.x, d.y, 3, 5));
      mirrorFg(c, W, H, ct, water, t);
    },
    end() { done(); }
  });
}
function faceWashScene() { closeUpScene('cara', () => { passTime(3); backInRoom('lavabo'); say('adrian', 'Lavarse la cara se acabó 💦'); routineDone('cara'); }); }
function combScene() { closeUpScene('peinar', () => { passTime(2); backInRoom('lavabo'); say('adrian', 'Peinarse se acabó 💇'); routineDone('peinar'); }); }
// en el lavabo se elige: dientes, cara o peinarse
function sinkMenu() {
  S.mode = 'panel';
  showPanel(`<div class="big-emoji">🪞</div><h2 style="text-align:center">¿Qué quieres hacer?</h2>
    <button class="btn big" style="font-size:21px" data-act="dientes">🦷 Lavarse los dientes</button>
    <button class="btn big" style="font-size:21px" data-act="cara">💦 Lavarse la cara</button>
    <button class="btn big" style="font-size:21px" data-act="peinar">💇 Peinarse</button>
    <button class="btn ghost" data-act="close">Nada</button>`);
  bindPanel({ dientes: () => { closePanel(); teethScene(); }, cara: () => { closePanel(); faceWashScene(); }, peinar: () => { closePanel(); combScene(); } });
  speak('¿Qué quieres hacer? Lavarse los dientes. Lavarse la cara. Peinarse.', 'mama');
}
/* Rutina de la mañana: pipí, cara, dientes y peinarse, en el orden que elija Adrian */
const ROUTINE = [['pipi', '🚽 Hacer pipí', 'vater'], ['cara', '💦 Lavarse la cara', 'cara'], ['dientes', '🦷 Lavarse los dientes', 'dientes'], ['peinar', '💇 Peinarse', 'peinar']];
function routineGo(k) {
  if (k === 'pipi') return hotelGo('vater');
  const o = hotelObjs.find(x => x.id === 'lavabo'); if (!o) return;
  hotelGo({ spot: o.spot, act: k === 'cara' ? faceWashScene : k === 'dientes' ? teethScene : combScene });
}
function routineDone(k) {
  if (!S.routine || S.routine[k] === undefined) return;
  S.routine[k] = true;
  setTimeout(() => { if (S && S.mode === 'world' && S.loc === 'hotel') routinePopup(); }, 1500);
}
function routinePopup() {
  const left = ROUTINE.filter(r => S.routine && !S.routine[r[0]]);
  if (!left.length) { S.routine = null; say('mama', '¡Muy bien! Ya está todo.'); setTimeout(() => { if (S && S.mode === 'world') morningPopup(); }, 1500); return; }
  S.mode = 'panel';
  const first = left.length === 4;
  showPanel(`<div class="big-emoji">☀️</div><h2 style="text-align:center">${first ? '¿Qué haces primero?' : '¿Y ahora qué?'}</h2>
    ${left.map(r => `<button class="btn big" style="font-size:21px" data-go="${r[0]}">${r[0] === 'pipi' && S.poo > 50 ? '🚽 Hacer caca' : r[1]}</button>`).join('')}`);
  panelCard.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { closePanel(); routineGo(b.dataset.go); });
  speak((first ? '¿Qué haces primero? ' : '¿Y ahora qué? ') + left.map(r => forSpeech(r[0] === 'pipi' && S.poo > 50 ? 'Hacer caca' : r[1])).join('. '), 'mama');
}

function newMorning() {
  S.day = (S.day || 1) + 1; S.time = 480; S.lastDrink = 480;
  S.bladder = 75; S.full = 35; S.poo = Math.max(S.poo, 55); S.joy = 85;
  S.bag = fullBag(); S.warn = {}; S.closeT = 0; S.refill = false; S.teethT = 0; S.duskWarn = false;
  S.routine = { pipi: false, cara: false, dientes: false, peinar: false };
  RIDES.forEach(rollQueue);
}
function morningPopup() {
  S.mode = 'panel';
  const opts = [['ducha', '🚿 Ducharse']];
  if (S.pijama) opts.push(['armario', '👕 Vestirse']);
  opts.push(['tele', '📺 Ver la tele']);
  showPanel(`<div class="big-emoji">☀️</div><h2 style="text-align:center">¿Qué quieres hacer?</h2>
    ${opts.map(o => `<button class="btn big" style="font-size:21px" data-go="${o[0]}">${o[1]}</button>`).join('')}
    <button class="btn ghost" data-act="close">Quedarse en la habitación</button>`);
  panelCard.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { closePanel(); hotelGo(b.dataset.go); });
  bindPanel({});
  speak('¿Qué quieres hacer? ' + opts.map(o => forSpeech(o[1])).join('. '), 'mama');
}

/* ---------- COMEDOR BUFFET del hotel (Entrega 3B) ----------
   Antes de entrar: ¿desayunar, comer o cenar? (con horario) → el camarero pregunta la habitación →
   Adrian anda por las mesas de bandejas y toca lo que quiere (solo lo suyo) → "✅ Ya está" → a la mesa a comer.
   Papá y Mamá no cogen nada: en la mesa tienen un plato ya servido (al azar) y hacen como que comen. */
const B = (n, e, f, dr = 0) => M(n, e, 0, f, dr, dr ? 2 : 4);
const BUF_DESAYUNO = [
  ['🥛 Bebidas y cereales', [B('Leche con Cola Cao', '🍫', 4, 1), B('Leche', '🥛', 3, 1), B('Zumo de naranja', '🍊', 2, 1), B('Agua', '💧', 0, 1), B('Cereales', '🥣', 14), B('Yogur', '🥛', 8), B('Fruta', '🍎', 6)]],
  ['🍳 Calientes', [B('Huevos revueltos', '🍳', 16), B('Bacon', '🥓', 12), B('Salchichas', '🌭', 14), B('Tostadas con mantequilla', '🍞', 12), B('Tostadas con mermelada', '🍞', 12)]],
  ['🥐 Bollería', [B('Cruasán', '🥐', 12), B('Magdalena', '🧁', 10), B('Galletas', '🍪', 8)]],
];
const BUF_COMIDA = [
  ['🥗 Entrantes', [B('Ensalada', '🥗', 8), B('Tomate rallado', '🍅', 6), B('Aceitunas', '🫒', 5), B('Quesos', '🧀', 10), B('Jamón', '🍖', 12), B('Anchoas', '🐟', 8), B('Sopa', '🍲', 12), B('Garbanzos con verduras', '🍲', 20)]],
  ['🍝 Platos', [B('Macarrones con tomate', '🍝', 25), B('Espaguetis', '🍝', 25), B('Paella', '🥘', 25), B('Fideuá', '🍜', 25), B('Pollo asado', '🍗', 22), B('Pizza', '🍕', 22), B('Hamburguesa', '🍔', 22), B('Croquetas', '🥟', 15), B('Calamares', '🦑', 15), B('Pescado rebozado', '🐟', 18), B('Patatas fritas', '🍟', 12), B('Tortilla de patatas', '🥚', 18)]],
  ['🍨 Postres y bebidas', [B('Helado', '🍨', 10), B('Flan', '🍮', 10), B('Natillas', '🍮', 10), B('Fruta', '🍎', 6), B('Tarta', '🍰', 12), B('Polo', '🍭', 6), B('Agua', '💧', 0, 1), B('Zumo de naranja', '🍊', 2, 1)]],
];
const MEALS = {
  desayuno: { verb: 'Desayunar', name: 'Desayuno', e: '🥐', from: 480, to: 630, hours: '8:00 – 10:30', say: 'El desayuno es de ocho a diez y media.', rows: BUF_DESAYUNO },
  comida: { verb: 'Comer', name: 'Comida', e: '🍝', from: 780, to: 930, hours: '13:00 – 15:30', say: 'La comida es de una a tres y media.', rows: BUF_COMIDA },
  cena: { verb: 'Cenar', name: 'Cena', e: '🍽️', from: 1200, to: 1320, hours: '20:00 – 22:00', say: 'La cena es de ocho a diez de la noche.', rows: BUF_COMIDA },
};
const CAMARERO = { s: 1.12, skin: '#d9a47e', hair: '#1b1b1b', shirt: '#ffffff', pants: '#212529', style: 'short', ph: 4 };
const BUF_X = 60, BUF_Y = [40, 130, 220], TRAY = 30; // mostradores: ~1,15 m por bandeja, 0,9 m de alto; pasillo a la izquierda
const BUF_TABLE = { x: 600, y: 170 }; // nuestra mesa
const mealOpen = k => S.time >= MEALS[k].from && S.time < MEALS[k].to;

// en recepción: ¿qué vamos a hacer?
function comedorAsk() {
  if (!saved.hotel) { say('mama', 'Primero hay que ir a recepción'); return; }
  if (S.banador) { say('mama', 'Al comedor no se va en bañador. Primero vestirse.'); return; }
  S.mode = 'panel';
  showPanel(`<div class="big-emoji">🍽️</div><h2 style="text-align:center">Comedor</h2><p class="hint" style="text-align:center">¿Qué vamos a hacer?</p>
    ${Object.entries(MEALS).map(([k, m]) => `<button class="btn big" style="font-size:21px" data-m="${k}">${m.e} ${m.verb}<br><span style="font-size:14px;opacity:.85">${m.hours}</span></button>`).join('')}
    <button class="btn ghost" data-act="close">Volver</button>`);
  panelCard.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    const k = b.dataset.m, m = MEALS[k]; speak(m.verb, 'adrian'); closePanel();
    if (mealOpen(k)) return buffetDoor(k);
    const now = Object.keys(MEALS).find(mealOpen);
    if (now) say('mama', `Ahora no es hora de ${m.verb.toLowerCase()}. Ahora es hora de ${MEALS[now].verb.toLowerCase()}.`);
    else { const nx = Object.values(MEALS).find(x => x.from > S.time) || MEALS.desayuno; say('mama', `El comedor está cerrado. ${nx.say}`); }
  });
  bindPanel({});
  speak('¿Desayunar, comer o cenar?', 'mama');
}
// el camarero de la puerta pregunta el número de habitación
function buffetDoor(k) {
  S.mode = 'panel';
  const mine = myRoom(), opts = [mine];
  while (opts.length < 4) { const n = roomNum(rint(5, 7), rint(1, 10)); if (!opts.includes(n)) opts.push(n); }
  opts.sort(() => Math.random() - .5);
  showPanel(`<div class="big-emoji">🤵</div><h2 style="text-align:center">¿Qué habitación?</h2>
    <div class="info" style="text-align:center;font-size:17px">${MEALS[k].e} ${MEALS[k].name} · Toca el número de tu habitación</div>
    <div class="menu">${opts.map(n => `<button data-n="${n}"><span class="e">🚪</span>${n}</button>`).join('')}</div>
    <button class="btn ghost" data-act="close">Volver</button>`);
  panelCard.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
    const n = +b.dataset.n;
    if (n !== mine) { speak('Esa no es tu habitación', 'camarero'); speak(`Tu habitación es la ${mine}`, 'mama'); return; }
    speak(String(n), 'adrian'); panelCard.querySelectorAll('[data-n]').forEach(x => x.disabled = true);
    setTimeout(() => { if (!panelCard.contains(b)) return; closePanel(); speak('Muy bien. Adelante. Que aproveche.', 'camarero'); enterBuffet(k); }, 1100);
  });
  bindPanel({});
  speak('Hola. ¿Qué habitación?', 'camarero');
}
function enterBuffet(k) {
  S.meal = k; S.plate = []; S.trayHeld = false; S.bufSolo = false;
  loadArea('buffet', 0, { x: 70, y: 290 }, [0, 1]);
  say('mama', 'Coge lo que quieras. Cuando acabes, pulsa Ya está.');
}
function buffetExit() {
  S.plate = null; S.trayHeld = false; S.bufSolo = false; sfx.door();
  loadArea('lobby', 0, { x: 575, y: 40 }, [0, 1]);
}
// coger una bandeja
function buffetTake(it) {
  if (S.plate.includes(it)) { say('mama', `Ya tienes ${it.n.toLowerCase()}`); return; }
  S.plate.push(it); S.trayHeld = true; speak(it.n, 'adrian'); tone(1900, .18, { vol: .05 }); tone(2500, .14, { vol: .03, when: .05 });
}
const lc1 = s => s.charAt(0).toLowerCase() + s.slice(1);
// cosas del comedor: mostradores con bandejas, nuestra mesa, mesas de otra gente, camarero y salida
function buffetObjs(o) {
  const ar = HA.buffet, rows = MEALS[S.meal || 'comida'].rows;
  S.bufRows = rows.map(([, items], r) => ({ y: BUF_Y[r], x0: BUF_X - 3, x1: BUF_X - 3 + items.length * TRAY + 6 }));
  rows.forEach(([title, items], r) => {
    const y = BUF_Y[r], len = items.length * TRAY + 6;
    o.push({ id: 'mostrador' + r, block: [BUF_X - 3, y, len, 20], ys: y + 20, draw(c) {
      box3(c, BUF_X - 3, y, len, 20, 24, '#dee2e6', '#8b5e3c');
      c.fillStyle = '#6b4226'; c.fillRect(BUF_X - 3, y + 18, len, 2);
      c.fillStyle = '#1d3557'; rr(c, BUF_X - 3, y - 40, Math.min(len, 92), 11, 3); text(c, title, BUF_X + 2, y - 34.5, 6.5, '#ffd166', 'left');
      items.forEach((it, i) => {
        const tx = BUF_X + i * TRAY;
        c.fillStyle = '#adb5bd'; rr(c, tx + 1, y - 24, 26, 17, 2); c.fillStyle = '#ced4da'; rr(c, tx + 2, y - 23, 24, 15, 2); // bandeja
        foodIcon(c, it.e, tx + 14, y - 17, 15);
        if (S.plate && S.plate.includes(it)) { c.fillStyle = '#06d6a0'; circ(c, tx + 25, y - 23, 3.6); text(c, '✓', tx + 25, y - 23, 5, '#fff'); }
        // nombre en el frente del mostrador (en 1-3 líneas)
        const lines = []; it.n.split(' ').forEach(w => { if (lines.length && (lines[lines.length - 1] + ' ' + w).length <= 11) lines[lines.length - 1] += ' ' + w; else lines.push(w); });
        lines.slice(0, 3).forEach((s, j) => text(c, s, tx + 14, y + 3.5 + j * 5.6, 4.6, '#fff'));
      });
    } });
    items.forEach((it, i) => {
      const tx = BUF_X + i * TRAY;
      o.push({ id: 'b' + r + '_' + i, label: it.e === '🫒' ? '🍽️' : it.e, nolabel: true, ask: () => `¿Coger ${lc1(it.n)}?`, hit: [tx - 1, y - 28, TRAY, 52], spot: { x: tx + 14, y: y + 34 }, act: () => buffetTake(it) });
    });
  });
  // nuestra mesa (con 3 sillas)
  const tx = BUF_TABLE.x, ty = BUF_TABLE.y;
  o.push({ id: 'mesa', label: '🍽️ Nuestra mesa', ask: '¿Ir a la mesa a comer?', hit: [tx - 14, ty - 34, 88, 74], spot: { x: tx + 30, y: ty + 44 }, block: [tx, ty, 60, 30], ys: ty + 30, act: buffetTable,
    draw(c) {
      [[tx + 8, ty - 8], [tx + 30, ty - 8], [tx + 52, ty - 8]].forEach(([x, y]) => { c.fillStyle = '#6b4226'; c.fillRect(x - 7, y - 20, 14, 18); c.fillStyle = '#8b5e3c'; c.fillRect(x - 6, y - 19, 12, 10); });
      box3(c, tx, ty, 60, 30, 20, '#ffffff', '#e9ecef'); c.fillStyle = '#e63946'; for (let x = tx; x < tx + 60; x += 6) c.fillRect(x, ty + 26, 3, 3);
      [tx + 12, tx + 30, tx + 48].forEach(x => { c.fillStyle = '#fff'; ell(c, x, ty - 12, 7, 3); c.strokeStyle = '#ccc'; c.lineWidth = .5; c.beginPath(); c.ellipse(x, ty - 12, 7, 3, 0, 0, TAU); c.stroke(); });
    } });
  // mesas de otros huéspedes
  [[520, 60], [720, 60], [720, 250], [520, 262]].forEach(([x, y], k) => {
    const g1 = randLook(Math.random() < .3), g2 = randLook(Math.random() < .3);
    o.push({ id: 'otra' + k, block: [x, y, 44, 24], ys: y + 24, draw(c, t) {
      drawPerson(c, x + 10, y - 2, g1, t, false, 'down'); drawPerson(c, x + 34, y - 2, g2, t, false, 'down');
      box3(c, x, y, 44, 24, 20, '#ffffff', '#e9ecef'); emoji(c, (S.meal === 'desayuno' ? ['🥐', '🍳', '🥣', '🍞'] : ['🍝', '🥗', '🍗', '🍕'])[k], x + 12, y - 12, 8); emoji(c, '🥤', x + 33, y - 12, 7);
    } });
  });
  // camarero junto a la puerta y salida a recepción
  o.push({ id: 'camarero', block: [100, 270, 14, 10], ys: 280, draw(c, t) { drawPerson(c, 107, 280, CAMARERO, t, false, 'up'); } });
  o.push({ id: 'salida', label: '🚪 Recepción', ask: '¿Volver a recepción?', hit: [20, ar.h - 30, 80, 40], spot: { x: 60, y: ar.h - 12 }, act: buffetExit });
}
// algunos móviles no tienen el dibujo 🫒: las aceitunas se pintan a mano
function foodIcon(c, e, x, y, size) {
  if (e !== '🫒') return emoji(c, e, x, y, size);
  const r = size * .2; [[-.25, .1], [.22, .12], [0, -.15]].forEach(([dx, dy]) => { c.fillStyle = '#6a8a1f'; ell(c, x + dx * size, y + dy * size, r * 1.25, r); c.fillStyle = '#a9c44a'; ell(c, x + dx * size - r * .3, y + dy * size - r * .3, r * .35, r * .25); });
}
function buffetBack(c, t) {
  const ar = HA.buffet, W = ar.w, H = ar.h, WH = ar.wallH;
  texFill(c, 'stucco', 0, -WH, W, WH, '#fbefd9');
  c.fillStyle = '#d9b98a'; c.fillRect(0, -6, W, 6);
  texFill(c, 'parquet14', 0, 0, W, H); wallAO(c, 0, W); // parquet
  const night = isNight() || S.time < 480;
  [500, 660].forEach(x => { c.fillStyle = '#fff'; c.fillRect(x, -62, 110, 42); c.fillStyle = night ? '#0b1d3a' : '#9fd8f5'; c.fillRect(x + 3, -59, 104, 36); if (!night) { c.fillStyle = '#4ea8de'; c.fillRect(x + 3, -36, 104, 13); } emoji(c, night ? '🌙' : '🌴', x + 25, -42, 14); }); // ventanas al mar
  c.fillStyle = '#1d3557'; rr(c, 170, -66, 170, 20, 4); text(c, `BUFFET · ${MEALS[S.meal || 'comida'].name.toUpperCase()}`, 255, -56, 9, '#ffd166');
  [120, 400].forEach(x => { c.fillStyle = 'rgba(255,214,102,.6)'; circ(c, x, -44, 4); c.fillStyle = '#b08968'; c.fillRect(x - 1, -40, 2, 5); });
  c.fillStyle = '#d9b98a'; c.fillRect(-10, -WH, 10, H + WH); c.fillRect(W, -WH, 10, H + WH);
  c.fillStyle = '#5c4033'; c.fillRect(-10, H, W + 20, 8);
  c.fillStyle = '#5c3d2e'; c.fillRect(35, H - 3, 50, 11); c.fillStyle = '#8b5e3c'; c.fillRect(37, H - 1, 22, 9); c.fillRect(61, H - 1, 22, 9); // puerta a recepción
}
// bandeja de Adrian en pantalla (lo que lleva cogido)
function drawPlateHUD() {
  if (S.harea !== 'buffet' || !S.plate) return;
  const W = VW, y = VW > VH ? VH - 64 : VH - 150, s = S.plate.map(i => i.e === '🫒' ? 'aceitunas' : i.e).join(' ') || '— vacía —';
  ctx.font = '800 15px ui-rounded, "Segoe UI", system-ui, sans-serif';
  const w = Math.min(W - 20, ctx.measureText('🍽️ Tu bandeja:  ' + s).width + 40);
  ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, W / 2 - w / 2, y, w, 34, 12);
  text(ctx, `🍽️ Tu bandeja:  ${s}`, W / 2, y + 17, 15, '#1d3557');
}
function buffetTable() {
  if (!S.plate || !S.plate.length) { say('mama', 'Primero coge algo de comer'); return; }
  buffetEat();
}
// se sientan y comen lo que ha cogido Adrian, uno a uno; Papá y Mamá hacen como que comen
function buffetEat() {
  const m = MEALS[S.meal], items = S.plate.slice();
  const pool = m.rows.flatMap(r => r[1]).filter(x => !x.dr && x.f >= 10);
  const pp = pick(pool); let pm = pick(pool); while (pm === pp && pool.length > 1) pm = pick(pool);
  const cupP = S.meal === 'desayuno' ? COFFEES[1] : pick([ADULT_DRINKS[1], ADULT_DRINKS[2]]), cupM = S.meal === 'desayuno' ? COFFEES[1] : ADULT_DRINKS[2];
  const total = items.reduce((a, it) => a + (it.dr ? 3 : 4) + .8, 0);
  let i = 0, T = 0, all = 0, wait = 0;
  const place = { name: `🍽️ ${m.name}`, emoji: '🌴' };
  enterScene({
    tap() { },
    update(dt) {
      all += dt;
      if (wait > 0) { wait -= dt; if (wait <= 0) { i++; T = 0; if (i >= items.length) { leaveScene(); buffetMore(); } } return; }
      const it = items[i], eatT = it.dr ? 3 : 4;
      T += dt;
      if (T < eatT - .3 && Math.floor(T / .6) !== Math.floor((T - dt) / .6)) it.dr ? sfx.glu() : sfx.bite();
      if (T > eatT) {
        S.full = clamp(S.full + it.f, 0, 100); S.joy = clamp(S.joy + it.j, 0, 100);
        S.bladder = clamp(S.bladder + (it.dr ? 18 : 4), 0, 100); S.eats.push(it.n);
        if (it.dr) S.lastDrink = S.time; else S.pooLoad += it.f;
        passTime(it.dr ? 3 : 8);
        say('adrian', `${it.n} se acabó ${it.e === '🫒' ? '' : it.e}`);
        wait = .8;
      }
    },
    draw(c, t) {
      const it = items[Math.min(i, items.length - 1)], eatT = it.dr ? 3 : 4, left = wait > 0 ? 0 : Math.max(0, 1 - T / (eatT - .3));
      const par = Math.max(.15, 1 - all / total * .85); // los papás van comiendo poco a poco
      drawTable(c, t, place, {
        food: { adrian: it.dr ? null : it, papa: pp, mama: pm }, foodSz: { adrian: left, papa: par, mama: par },
        cups: { adrian: it.dr ? it : null, papa: cupP, mama: cupM }, cupSz: { adrian: left, papa: par, mama: par },
        msg: it.dr ? '¡Glu, glu! 🥤' : '¡Ñam, ñam! 😋', eating: wait <= 0 && T < eatT - .3,
      });
      outlinedText(c, `${Math.min(i + 1, items.length)} / ${items.length}`, VW / 2, 98, 20, '#fff', '#1d7fb8');
    }
  });
}
// ¿va Adrian solo a por más o con Papá y Mamá?
function soloAsk() {
  showPanel(`<div class="big-emoji">🍽️</div><h2 style="text-align:center">¿Vas tú solo o con Papá y Mamá?</h2>
    <button class="btn big" data-act="solo">🧒 Yo solo</button>
    <button class="btn big blue" data-act="todos">👨‍👩‍👦 Con Papá y Mamá</button>`);
  bindPanel({
    solo: () => { closePanel(); S.bufSolo = true; seatParents(); speak('Yo solo', 'adrian'); say('mama', 'Vale. Te esperamos en la mesa.'); },
    todos: () => { closePanel(); S.bufSolo = false; speak('Con Papá y Mamá', 'adrian'); },
  });
  speak('¿Vas tú solo o con Papá y Mamá?', 'mama');
}
// Papá y Mamá sentados en nuestra mesa
function seatParents() {
  const { x, y } = BUF_TABLE;
  PA.x = x + 8; PA.y = y - 6; MA.x = x + 52; MA.y = y - 6; PA.walk = MA.walk = false; PA.face = MA.face = 'down';
}
// bandeja que lleva Adrian en las manos, con lo que ha cogido
function drawHandTray(c) {
  const s = ADRIAN.s, x = A.x, y = A.y - 15 * s, w = 22, h = 8;
  c.fillStyle = ADRIAN.skin; circ(c, x - w / 2 - .5, y + 1, 1.8); circ(c, x + w / 2 + .5, y + 1, 1.8); // manos
  c.fillStyle = '#868e96'; rr(c, x - w / 2, y - h / 2, w, h, 1.5); c.fillStyle = '#ced4da'; rr(c, x - w / 2 + 1, y - h / 2 + .8, w - 2, h - 2, 1.2);
  (S.plate || []).slice(0, 6).forEach((it, i) => { const col = i % 3, row = Math.floor(i / 3); foodIcon(c, it.e, x - 6.5 + col * 6.5, y - 1.5 - row * 4.5, 6); });
}
// ¿algo más o se acabó?
function buffetMore() {
  S.plate = []; backInRoom('mesa'); S.mode = 'panel';
  const m = MEALS[S.meal];
  showPanel(`<div class="big-emoji">🍽️</div><h2 style="text-align:center">¿Quieres algo más o se acabó?</h2>
    <button class="btn big" data-act="more">🍽️ Coger algo más</button>
    <button class="btn big orange" data-act="done">✅ Se acabó</button>`);
  bindPanel({
    more: () => { speak('Algo más', 'adrian'); soloAsk(); },
    done: () => { closePanel(); buffetExit(); say('adrian', `${m.verb} se acabó ${m.e}`); },
  });
  speak('¿Quieres algo más o se acabó?', 'mama');
}

/* ---------- PARQUE INFANTIL del hotel (Fase 4, primera parte) ----------
   Puerta en recepción → zona 'kids' (al aire libre, de 9:00 a 21:00). Papá y Mamá se sientan en el banco
   y Adrian va solo a los juegos. A veces hay otro niño y hay que esperar el turno (5-20 s).
   En cada juego Adrian toca la pantalla para jugar (subir, empujar, trepar…) y luego juega con contador.
   Al acabar: "[juego] se acabó". */
const kidsOpen = () => S.time >= 540 && S.time < 1260;
const BENCH = { x: 655, y: 372 };
function benchParents() { PA.x = BENCH.x + 14; PA.y = BENCH.y + 4; MA.x = BENCH.x + 36; MA.y = BENCH.y + 4; PA.walk = MA.walk = false; PA.face = MA.face = 'down'; }
function enterPlayground() {
  if (!kidsOpen()) { say('mama', S.time < 540 ? 'El parque infantil está cerrado. Abre a las nueve.' : 'El parque infantil está cerrado. Abre mañana.'); return; }
  sfx.door();
  loadArea('kids', 0, { x: 380, y: 34 }, [0, -1]);
  benchParents(); S.birdT = S.t + 2;
  say('mama', 'Nosotros nos sentamos en el banco. Ve a jugar.');
}
function exitPlayground() { sfx.door(); loadArea('lobby', 0, { x: 130, y: 262 }, [0, 1]); }

/* ---------- PISCINAS del hotel (Fase 4, segunda parte: primera entrega) ----------
   Puerta en recepción → zona 'pool' (al aire libre, de 10:00 a 19:00). Hay que ir en bañador (armario de la habitación).
   Al llegar, Mamá le pone crema solar. Antes de meterse en el agua hay que ducharse (lo dice el socorrista).
   Piscina grande: Adrian sabe nadar pero NUNCA va solo: se pregunta con Papá, con Mamá o con los dos.
   Piscina infantil (40 cm) con seta y chorros: se pregunta solo, con Papá, con Mamá o con los dos.
   Quien le acompaña se mete en el agua a su lado; el otro se queda tumbado en la tumbona.
   Si Adrian corre cerca del agua, el socorrista pita: "No se corre". Se anda con doble toque; en el agua va más despacio.
   Luz del sol desde arriba a la izquierda: las sombras caen abajo a la derecha. */
const poolOpen = () => S.time >= 600 && S.time < 1140;
const POOL = { big: [60, 150, 460, 230], kid: [600, 262, 220, 140], seta: { x: 710, y: 332 } }; // [x, y, ancho, fondo]: 17,7 × 8,8 m y 8,5 × 5,4 m
const POOL_SHOWERS = [{ id: 'ducha1', x: 300, y: 112 }, { id: 'ducha2', x: 596, y: 222 }];
const POOL_TUMB = { papa: { x: 640, y: 452 }, mama: { x: 705, y: 452 } }; // tumbonas de Papá y Mamá (2 × 0,7 m)
const inRect = (p, r, m = 0) => p.x > r[0] - m && p.x < r[0] + r[2] + m && p.y > r[1] - m && p.y < r[1] + r[3] + m;
const poolAt = p => inRect(p, POOL.big) ? 'big' : inRect(p, POOL.kid) ? 'kid' : null;
const waterDist = p => Math.min(...[POOL.big, POOL.kid].map(r => Math.hypot(Math.max(r[0] - p.x, 0, p.x - r[0] - r[2]), Math.max(r[1] - p.y, 0, p.y - r[1] - r[3]))));
const SHADOW = 'rgba(40,30,10,.16)';
// Papá y Mamá: tumbados en su tumbona, o con Adrian en el agua si le acompañan (S.poolWith = { pool, who: ['papa', 'mama'] })
function poolParents(dt = 0, reset = false) {
  [[PA, 'papa'], [MA, 'mama']].forEach(([P, key]) => {
    const home = { x: POOL_TUMB[key].x + 26, y: POOL_TUMB[key].y + 9 };
    const comp = S.poolWith && S.poolWith.who.includes(key);
    if (reset || (!comp && P.lying)) { P.lying = true; P.x = home.x; P.y = home.y; P.walk = false; P.face = 'down'; return; }
    let tx = home.x, ty = home.y;
    if (comp) { const off = S.poolWith.who.length === 2 ? (key === 'papa' ? -20 : 20) : 20; tx = A.x + off; ty = A.y + 6; P.lying = false; }
    const dx = tx - P.x, dy = ty - P.y, m = Math.hypot(dx, dy), w = poolAt(P), sp = w === 'big' ? 55 : w === 'kid' ? 70 : 120;
    if (!comp && m < 4) { P.lying = true; P.x = home.x; P.y = home.y; P.walk = false; return; }
    P.walk = m > 6;
    if (P.walk && dt) { const k = Math.min(m, sp * dt) / m; P.x += dx * k; P.y += dy * k; P.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
    else if (!P.walk) P.face = A.face;
  });
}
function enterPool() {
  if (!saved.hotel) { say('mama', 'Primero hay que ir a recepción'); return; }
  if (!poolOpen()) { say('mama', S.time < 600 ? 'La piscina está cerrada. Abre a las diez.' : 'La piscina está cerrada. Abre mañana.'); return; }
  if (!S.banador) { say('mama', 'Primero hay que ponerse el bañador. Está en el armario de la habitación.'); return; }
  sfx.door();
  loadArea('pool', 0, { x: 450, y: 30 }, [0, -1]);
  S.showered = false; S.setaSaid = false; S.whistleT = 0; S.poolWith = null; A.run = false; poolParents(0, true); S.birdT = S.t + 3;
  say('mama', 'Primero, crema solar. Así el sol no te quema.');
  creamScene();
}
function exitPool() { sfx.door(); A.run = false; A.lying = false; S.poolWith = null; PA.lying = MA.lying = false; loadArea('lobby', 0, { x: 520, y: 262 }, [0, 1]); }
// punto del borde por donde entraría al agua (se para un poco antes)
function poolEdge(to) {
  let best = null;
  [POOL.big, POOL.kid].forEach(r => { const k = segHitsRect(A.x, A.y, to.x, to.y, [r[0], r[1], r[0] + r[2], r[1] + r[3]]); if (k != null && (best == null || k < best)) best = k; });
  const k = Math.max(0, (best == null ? 1 : best) - 14 / (Math.hypot(to.x - A.x, to.y - A.y) || 1));
  return { x: A.x + (to.x - A.x) * k, y: A.y + (to.y - A.y) * k };
}
// ¿a dónde va? Sin ducharse no entra al agua. Para entrar hay que decir con quién va. Si va lejos por fuera del agua, corre.
function poolTarget(to) {
  const w = poolAt(to);
  if (w && !poolAt(A)) {
    if (!S.showered) { to = poolEdge(to); say('socorrista', 'Antes de bañarse hay que ducharse.'); }
    else if (!S.poolWith || S.poolWith.pool !== w) {
      const goal = to; to = poolEdge(to);
      if (w === 'big') say('socorrista', 'Los niños no pueden nadar solos.');
      A.hgoal = { spot: to, act: () => poolWhoAsk(w, goal) };
    }
  }
  A.run = !poolAt(A) && !poolAt(to) && Math.hypot(to.x - A.x, to.y - A.y) > 170;
  return to;
}
// tumbarse en una tumbona libre; al mandarle a otro sitio se levanta
function poolLieDown(x, y) { A.lying = true; A.lieSpot = { x: x + 26, y: y + 30 }; A.x = x + 26; A.y = y + 9; A.face = 'down'; A.walk = false; sfx.rustle(); S.joy = clamp(S.joy + 3, 0, 100); say('mama', 'Muy bien. A descansar un poco.'); }
function poolStandUp() { A.lying = false; if (A.lieSpot) { A.x = A.lieSpot.x; A.y = A.lieSpot.y; } sfx.rustle(); say('adrian', 'Descansar se acabó 😎'); }
// con quién va: a la grande nunca solo; a la infantil, también solo
function poolWhoAsk(w, goal) {
  const big = w === 'big';
  whoPanel(big ? '🏊' : '💦', big ? '¿Con quién vas a la piscina grande?' : '¿Con quién vas a la piscina pequeña?', big ? ['papa', 'mama', 'ambos'] : ['solo', 'papa', 'mama', 'ambos'], id => {
    const who = id === 'ambos' ? ['papa', 'mama'] : id === 'solo' ? [] : [id];
    S.poolWith = { pool: w, who };
    if (!who.length) say('mama', 'Vale. Te miramos desde la tumbona.');
    else say(who.length === 2 ? 'mama' : who[0], who.length === 2 ? '¡Vamos! Nos bañamos contigo.' : '¡Vamos! Me baño contigo.');
    hotelRoute(goal);
  });
}
// andar: el mismo ritmo en pantalla en todas las zonas (WALK a zoom 1). Antes 160; el usuario lo quería bastante más lento (12/12)
const WALK = 60; // 11/12/2026: de 90 a 60 (el usuario lo quiere más lento)
const walkSpeed = () => WALK / (HA[S.harea].zm || 1);
function poolSpeed() { const w = poolAt(A); return w === 'big' ? 50 : w === 'kid' ? 65 : A.run ? walkSpeed() * 1.3 : walkSpeed(); } // corriendo, solo un poco más rápido
function whistle() { tone(2950, .16, { type: 'square', vol: .06 }); tone(2950, .55, { type: 'square', vol: .06, when: .22 }); tone(3150, .55, { type: 'square', vol: .03, when: .22 }); }
function poolUpdate(dt) {
  poolParents(dt);
  if (S.mode === 'world' && S.time >= 1140) { say('socorrista', 'La piscina cierra. Hay que salir del agua.'); exitPool(); return; }
  if (A.run && A.walk && waterDist(A) < 26 && S.t > (S.whistleT || 0)) { // corre por el borde: el socorrista pita
    whistle(); S.whistleT = S.t + 6; A.run = false;
    say('socorrista', '¡No se corre en la piscina! Hay que andar despacio.');
  }
  const w = poolAt(A);
  if (!w && S.poolWith && waterDist(A) > 30 && !(A.hgoal && A.hgoal.act)) S.poolWith = null; // sale del agua: los papás vuelven a la tumbona
  if (w) {
    S.joy = clamp(S.joy + dt * .6, 0, 100);
    if (A.walk && Math.random() < dt * 1.1) sfx.splash(.22);
    if (w === 'kid' && Math.hypot(A.x - POOL.seta.x, A.y - POOL.seta.y) < 24) {
      if (Math.random() < dt * 2) sfx.splash(.35);
      if (!S.setaSaid) { S.setaSaid = true; say('adrian', '¡Qué fresquita! 💦'); }
    }
  }
  if (S.t > (S.birdT || 0)) { S.birdT = S.t + rnd(12, 22); if (!dayLight().night) sfx.birds(); }
}

/* --- dibujo de las personas en la piscina --- */
// tumbado boca arriba (la cabeza a la izquierda), respirando despacio; los adultos con gafas de sol
function drawLying(c, x, y, L, t) {
  c.save(); c.translate(x + 20 * L.s, y - 3); c.rotate(-Math.PI / 2);
  c.scale(1, 1 + Math.sin(t * 1.3 + L.ph) * .012);
  drawPerson(c, 0, 0, Object.assign({}, L, { ph: 0, shades: L.s > .95 }), t, false, 'down'); // los adultos, con gafas de sol
  c.restore();
}
// nadando (vista desde arriba en 3/4): cabeza y brazos fuera; cuerpo y piernas que patalean, vistos a través del agua
function drawSwimmer(c, x, y, L, t, moving, face) {
  const s = L.s, ph = L.ph || 0, dir = face === 'left' ? -1 : face === 'right' ? 1 : 0, vdir = face === 'up' ? -1 : face === 'down' ? 1 : 0;
  c.save(); c.translate(x, y);
  // estela y ondas
  if (moving) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = .9; for (let i = 1; i <= 3; i++) { const bx = -dir * i * 7 * s, by = -vdir * i * 5 * s - 6 * s; c.beginPath(); c.moveTo(bx - (vdir ? 6 : 3) * i * s * .6, by - (dir ? 3 : 0) * i * s * .6); c.lineTo(bx, by); c.lineTo(bx + (vdir ? 6 : 3) * i * s * .6, by + (dir ? 3 : 0) * i * s * .6); c.stroke(); } }
  for (let i = 0; i < 2; i++) { const k = ((t * .7 + i * .5 + ph * .1) % 1); c.strokeStyle = `rgba(255,255,255,${.55 * (1 - k)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -6 * s, (9 + k * 13) * s, (3.2 + k * 4.5) * s, 0, 0, TAU); c.stroke(); }
  // cuerpo bajo el agua (borroso y teñido de azul): tronco, bañador y piernas pataleando
  c.globalAlpha = .42;
  const kick = moving ? Math.sin(t * 9 + ph) : Math.sin(t * 3 + ph) * .4;
  c.strokeStyle = L.skin; c.lineCap = 'round'; c.lineWidth = 2.8 * s;
  line(c, -2.6 * s, 8 * s, (-3.2 - kick * 1.5) * s, 19 * s); line(c, 2.6 * s, 8 * s, (3.2 + kick * 1.5) * s, 19 * s);
  c.fillStyle = L.skin; rr(c, -6 * s, -4 * s, 12 * s, 13 * s, 5 * s);
  if (L.trunks) { c.fillStyle = L.trunks; rr(c, -6 * s, 4.5 * s, 12 * s, 5 * s, 2 * s); if (L.shirt !== L.skin) { c.fillStyle = L.shirt; rr(c, -6 * s, -4 * s, 12 * s, 10 * s, 4 * s); } }
  c.globalAlpha = 1;
  c.fillStyle = 'rgba(20,110,170,.25)'; ell(c, 0, 6 * s, 9 * s, 13 * s); // el agua tiñe el cuerpo
  // brazos: braza de crol (uno fuera del agua y otro dentro) o flotando
  c.strokeStyle = L.skin; c.lineWidth = 2.2 * s;
  const arm = (sx, a, out) => { const hx = sx * (8 + 6 * Math.cos(a)) * s, hy = (-6 - 10 * Math.max(0, Math.sin(a)) * out) * s; c.globalAlpha = out && Math.sin(a) > 0 ? 1 : .55; line(c, sx * 6 * s, -5 * s, hx, hy); c.fillStyle = L.skin; circ(c, hx, hy, 1.9 * s); c.globalAlpha = 1; return { x: hx, y: hy }; };
  if (moving) {
    const a = t * 6.5 + ph, h1 = arm(-1, a, 1), h2 = arm(1, a + Math.PI, 1);
    [h1, h2].forEach((h, i) => { if (Math.sin(a + i * Math.PI) < -.7) for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(255,255,255,.85)'; circ(c, h.x + (k - 1) * 1.6 * s, h.y - 2 * s - ((t * 8 + k) % 1) * 4 * s, .8 * s); } }); // gotas al meter la mano
  } else { const a = Math.sin(t * 4 + ph) * 2; arm(-1, Math.PI * .5 + a * .1, 0); arm(1, Math.PI * .5 - a * .1, 0); }
  // cabeza fuera del agua, con brillo de mojado
  c.save(); c.translate(0, -14 * s); c.scale(s, s); drawHeadAt(c, L, face || 'down'); c.restore();
  c.restore();
  // línea del agua alrededor del cuello
  c.fillStyle = 'rgba(120,205,240,.6)'; ell(c, x, y - 5 * s, 9.5 * s, 3.2 * s);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .8; c.beginPath(); c.ellipse(x, y - 5 * s, 9.5 * s, 3.2 * s, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
}
// en la piscina infantil (40 cm): andando con el agua por las rodillas, con ondas y gotas al andar
function drawWading(c, x, y, L, t, walking, face) {
  const s = L.s;
  drawPerson(c, x, y, L, t, walking, face);
  c.fillStyle = 'rgba(150,215,245,.78)'; ell(c, x, y - 4 * s, 10 * s, 3.4 * s);
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = .8; c.beginPath(); c.ellipse(x, y - 4 * s, 10 * s, 3.4 * s, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  for (let i = 0; i < 2; i++) { const k = ((t * .9 + i * .5) % 1); c.strokeStyle = `rgba(255,255,255,${.6 * (1 - k)})`; c.beginPath(); c.ellipse(x, y - 4 * s, (10 + k * 9) * s, (3.4 + k * 3) * s, 0, 0, TAU); c.stroke(); }
  if (walking) for (let k = 0; k < 4; k++) { const q = ((t * 3 + k * .25) % 1); c.fillStyle = `rgba(255,255,255,${.9 * (1 - q)})`; circ(c, x + (k - 1.5) * 4 * s, y - 5 * s - Math.sin(q * Math.PI) * 6 * s, .8 * s); }
}
// cualquiera en la piscina: tumbado, nadando, en el agua baja o andando (corriendo si corre)
function drawPoolBody(c, P, L, t, run) {
  if (P.lying) return drawLying(c, P.x, P.y, L, t);
  const w = poolAt(P);
  if (w === 'big') drawSwimmer(c, P.x, P.y, L, t, P.walk, P.face);
  else if (w === 'kid') drawWading(c, P.x, P.y, L, t, P.walk, P.face);
  else drawPerson(c, P.x, P.y, L, run ? t * 1.6 : t, P.walk, P.face);
}
function drawPoolAdrian(c, t) { drawPoolBody(c, A, ADRIAN, t, A.run); }

/* --- dibujo de la zona --- */
// vaso de piscina: sombra, borde de piedra en losas, agua con el fondo de gresite, rayas, reflejos de luz que se mueven y brillos
function drawPoolWater(c, r, t, deep) {
  const [x, y, w, h] = r;
  c.fillStyle = SHADOW; rr(c, x - 5, y - 3, w + 16, h + 16, 10); // sombra en el suelo
  c.fillStyle = '#f6f1e7'; rr(c, x - 8, y - 8, w + 16, h + 16, 9); // borde de piedra
  c.fillStyle = '#e2d8c4'; rr(c, x - 8, y + h + 3, w + 16, 5, 3);
  c.strokeStyle = '#e0d5c0'; c.lineWidth = .6;
  for (let i = x + 18; i < x + w; i += 26) { line(c, i, y - 8, i, y); line(c, i, y + h, i, y + h + 8); }
  for (let j = y + 18; j < y + h; j += 26) { line(c, x - 8, j, x, j); line(c, x + w, j, x + w + 8, j); }
  c.save(); rrPath(c, x, y, w, h, 5); c.clip();
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, deep ? '#8fdcf4' : '#b4e9f8'); g.addColorStop(1, deep ? '#1b86bd' : '#86d4ef');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  // gresite del fondo (se mueve un poco con el agua)
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = .6;
  for (let i = x; i < x + w; i += 13) { const o = Math.sin(t * 1.2 + i * .05) * 1.2; line(c, i + o, y, i - o, y + h); }
  for (let j = y; j < y + h; j += 13) { const o = Math.sin(t * 1.1 + j * .07) * 1.2; line(c, x, j + o, x + w, j - o); }
  if (deep) { c.fillStyle = 'rgba(10,50,110,.4)'; const my = y + h / 2; c.fillRect(x + 40, my - 2, w - 80, 4); c.fillRect(x + 40, my - 9, 3, 18); c.fillRect(x + w - 43, my - 9, 3, 18); } // raya del fondo con sus "T"
  // reflejos de la luz en el fondo (redes que se mueven)
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.1;
  for (let j = y + 8; j < y + h; j += 20) { c.beginPath(); for (let i = x; i <= x + w; i += 10) { const yy = j + Math.sin(i * .09 + t * 1.5 + j) * 3 + Math.sin(i * .21 - t * 1.1) * 2; if (i === x) c.moveTo(i, yy); else c.lineTo(i, yy); } c.stroke(); }
  // sombra del borde por dentro (arriba y a la izquierda) y brillos del sol en la superficie
  let sg = c.createLinearGradient(0, y, 0, y + 12); sg.addColorStop(0, 'rgba(0,40,80,.28)'); sg.addColorStop(1, 'rgba(0,40,80,0)'); c.fillStyle = sg; c.fillRect(x, y, w, 12);
  sg = c.createLinearGradient(x, 0, x + 10, 0); sg.addColorStop(0, 'rgba(0,40,80,.18)'); sg.addColorStop(1, 'rgba(0,40,80,0)'); c.fillStyle = sg; c.fillRect(x, y, 10, h);
  for (let i = 0; i < Math.floor(w * h / 2200); i++) { const px = x + ((i * 97.3) % w), py = y + ((i * 41.7) % h), a = .5 + .5 * Math.sin(t * 2.4 + i * 1.7); c.fillStyle = `rgba(255,255,255,${.55 * a})`; ell(c, px + Math.sin(t + i) * 3, py, 3 + a * 2, .8); }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; rrPath(c, x + .5, y + .5, w - 1, h - 1, 5); c.stroke(); // línea del agua
}
// escalerilla de acero: dos barras curvas con brillo y los peldaños que se ven bajo el agua
function poolLadder(c, lx, ly) {
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; for (let k = 1; k <= 3; k++) line(c, lx - 1, ly + k * 5, lx + 13, ly + k * 5);
  [lx, lx + 12].forEach(px => { c.lineCap = 'round'; c.strokeStyle = '#8d99a6'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, ly + 14); c.lineTo(px, ly); c.quadraticCurveTo(px, ly - 9, px - 7, ly - 9); c.stroke(); c.strokeStyle = '#f1f3f5'; c.lineWidth = .7; c.beginPath(); c.moveTo(px - .5, ly + 14); c.lineTo(px - .5, ly); c.quadraticCurveTo(px - .5, ly - 8, px - 6, ly - 8.5); c.stroke(); });
}
function poolBack(c, t) {
  const ar = HA.pool, W = ar.w, H = ar.h, WH = ar.wallH;
  // fachada del hotel: ventanas con marco y reflejo, apliques y puerta de cristal
  texFill(c, 'stucco', 0, -WH, W, WH, '#f4ead6'); c.fillStyle = '#e9dcc3'; c.fillRect(0, -WH, W, 6); c.fillStyle = '#d9c7a7'; c.fillRect(0, -8, W, 8);
  for (let x = 30; x < W - 40; x += 90) {
    if ((x > 370 && x < 500) || (x > 540 && x < 600)) continue; // puerta del hotel y aseos
    c.fillStyle = '#fff'; c.fillRect(x - 2, -60, 48, 34); c.fillStyle = '#9fd8f5'; c.fillRect(x + 1, -57, 42, 28);
    c.fillStyle = 'rgba(255,255,255,.45)'; poly(c, [x + 1, -40, x + 16, -57, x + 24, -57, x + 1, -33]); c.fillStyle = '#fff'; c.fillRect(x + 21, -57, 2, 28);
    c.fillStyle = '#d9c7a7'; c.fillRect(x - 4, -26, 52, 3);
  }
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(416, -62, 68, 62); c.fillStyle = '#6c757d'; c.fillRect(418, -60, 64, 60);
  c.fillStyle = 'rgba(160,210,240,.9)'; c.fillRect(421, -57, 28, 57); c.fillRect(451, -57, 28, 57); c.fillStyle = 'rgba(255,255,255,.4)'; poly(c, [421, -30, 440, -57, 446, -57, 421, -22]); poly(c, [451, -30, 470, -57, 476, -57, 451, -22]);
  c.fillStyle = '#adb5bd'; c.fillRect(445, -34, 2, 10); c.fillRect(453, -34, 2, 10); // tiradores
  c.fillStyle = '#1d3557'; rr(c, 406, -73, 88, 11, 3); text(c, 'HOTEL JAIME I', 450, -67.5, 6.5, '#ffd166');
  [380, 520].forEach(x => { c.fillStyle = '#495057'; c.fillRect(x - 2, -52, 4, 8); c.fillStyle = 'rgba(255,214,102,.75)'; circ(c, x, -54, 3); }); // apliques
  // aseos: puerta de madera con cartel 🚻 (0,9 × 2,1 m)
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(569, -59, 36, 59); c.fillStyle = '#5c3d2e'; c.fillRect(570, -58, 32, 58); c.fillStyle = '#8b5e3c'; c.fillRect(572, -56, 28, 56);
  c.fillStyle = '#7a4f33'; c.fillRect(575, -52, 22, 20); c.fillRect(575, -28, 22, 24); c.fillStyle = '#ffd166'; circ(c, 595, -28, 1.5);
  c.fillStyle = '#1d7fb8'; rr(c, 566, -72, 40, 11, 3); text(c, 'ASEOS', 586, -66.5, 6, '#fff'); emoji(c, '🚻', 586, -45, 10);
  // suelo de baldosa antideslizante con juntas y tonos variados
  texFill(c, 'deck', 0, 0, W, H - 22); wallAO(c, 0, W); // losas de piedra
  // jardineras con flores junto a la fachada
  [[40, 140], [600, 160]].forEach(([x, w]) => { c.fillStyle = '#8d6e63'; c.fillRect(x, 0, w, 10); c.fillStyle = '#6d4c41'; c.fillRect(x, 8, w, 3); for (let i = 0; i < w / 9; i++) { c.fillStyle = i % 2 ? '#4f8f3f' : '#5fa34d'; circ(c, x + 5 + i * 9, 1, 5); c.fillStyle = ['#ff6b6b', '#ffd166', '#f15bb5', '#fff'][i % 4]; circ(c, x + 5 + i * 9 + 1.5, -1.5, 1.6); } });
  // charcos: el suelo mojado junto a las piscinas y debajo de las duchas
  c.fillStyle = 'rgba(120,150,170,.12)'; [[110, 392, 60, 7], [330, 140, 40, 6], [640, 412, 50, 6], [300, 122, 16, 7], [596, 232, 16, 7]].forEach(([x, y, w, h]) => ell(c, x, y, w, h));
  // césped y seto al fondo
  c.fillStyle = '#7cc46a'; c.fillRect(0, H - 22, W, 22); c.fillStyle = '#6fb75e'; for (let x = 0; x < W; x += 40) c.fillRect(x, H - 22, 20, 22);
  for (let x = 6; x < W; x += 15) { c.fillStyle = '#3f7d3a'; circ(c, x, H - 6, 9); c.fillStyle = '#4f9447'; circ(c, x - 2, H - 9, 6); }
  // piscina grande: escalones a la izquierda, escalerillas a la derecha, marcas de profundidad
  drawPoolWater(c, POOL.big, t, true);
  const [bx, by, bw, bh] = POOL.big;
  for (let i = 0; i < 3; i++) { c.fillStyle = `rgba(255,255,255,${.5 - i * .14})`; c.fillRect(bx + i * 10, by + 60, 10, 110); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(bx + i * 10 + 9, by + 60, 1.2, 110); }
  poolLadder(c, bx + bw - 34, by + 2); poolLadder(c, bx + bw - 34, by + bh - 16);
  const mark = (x, y, s) => { c.fillStyle = '#1d3557'; rr(c, x - 13, y - 3.6, 26, 7.2, 2); text(c, s, x, y, 5, '#fff'); };
  mark(bx + 26, by - 4, '1,20 m'); mark(bx + bw / 2, by - 4, '1,60 m'); mark(bx + bw - 60, by - 4, '2,00 m');
  // piscina infantil, con sus chorros en arco
  drawPoolWater(c, POOL.kid, t, false);
  const [kx, ky, kw, kh] = POOL.kid; mark(kx + 26, ky - 4, '0,40 m');
  [[kx, ky + 30, 1], [kx, ky + 100, 1], [kx + kw, ky + 70, -1]].forEach(([jx, jy, d], i) => {
    c.fillStyle = '#ced4da'; rr(c, jx - (d > 0 ? 7 : 1), jy - 3, 8, 6, 2); c.fillStyle = '#8d99a6'; circ(c, jx + d * 1, jy, 1.6); // boquilla
    const L2 = 44, Hh = 24;
    c.strokeStyle = 'rgba(225,245,255,.55)'; c.lineWidth = 2.6; c.beginPath(); for (let k = 0; k <= 16; k++) { const q = k / 16, px = jx + d * q * L2, py = jy - Math.sin(q * Math.PI) * Hh; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke();
    for (let k = 0; k < 10; k++) { const q = ((t * 1.3 + k / 10 + i * .3) % 1); c.fillStyle = 'rgba(255,255,255,.95)'; circ(c, jx + d * q * L2, jy - Math.sin(q * Math.PI) * Hh, 1.2); }
    const sx = jx + d * L2; for (let k = 0; k < 2; k++) { const q = ((t * 1.6 + k * .5 + i * .2) % 1); c.strokeStyle = `rgba(255,255,255,${.8 * (1 - q)})`; c.lineWidth = .8; c.beginPath(); c.ellipse(sx, jy, 3 + q * 8, 1.2 + q * 3, 0, 0, TAU); c.stroke(); }
  });
  // cartel "No correr" con su poste y sombra
  c.fillStyle = SHADOW; ell(c, 566, 149, 8, 2.5); c.fillStyle = '#6c757d'; c.fillRect(561, 140, 2, 9);
  c.fillStyle = '#fff'; rr(c, 538, 118, 48, 23, 3); c.strokeStyle = '#e63946'; c.lineWidth = 1.4; rrPath(c, 539.5, 119.5, 45, 20, 2.5); c.stroke();
  emoji(c, '🏃', 550, 129.5, 9); c.strokeStyle = '#e63946'; c.lineWidth = 1.4; c.beginPath(); c.arc(550, 129.5, 6.5, 0, TAU); c.stroke(); line(c, 545.5, 125, 554.5, 134);
  text(c, 'NO', 570, 126, 5.2, '#e63946'); text(c, 'CORRER', 570, 133, 4.4, '#e63946');
}
/* ---------- BAR DE LA PISCINA (chiringuito, todo incluido) ----------
   Abajo a la izquierda de la zona de piscinas: barra con techo de cañizo y terraza. De 10:00 a 19:00, se puede ir en bañador.
   1) En la barra el camarero pregunta: Adrian elige 2 o 3 RACIONES para compartir y la bebida de Papá y Mamá (Coca-Cola o cerveza); él, agua.
   2) Paga con la PULSERA (todo incluido): toca la pantalla → sube el brazo al lector → bip, luz verde. "Todo incluido. ¡Gracias!"
   3) Se sientan en la terraza y comen: cada ración va bajando ("[ración] se acabó"), luego beben y "Comer se acabó".
   Las escenas se dibujan en unidades (1 m ≈ 26) con el suelo en y = 0. */
const TAPAS = [
  { id: 'morro', n: 'Morro frito', e: '🥓', f: 14, j: 7 },
  { id: 'calamares', n: 'Calamares', e: '🦑', f: 14, j: 8 },
  { id: 'patatas', n: 'Patatas fritas', e: '🍟', f: 12, j: 8 },
  { id: 'sepia', n: 'Sepia a la plancha', e: '🦑', f: 13, j: 6 },
  { id: 'bravas', n: 'Patatas bravas', e: '🥔', f: 13, j: 8 },
];
const BAR_DRINKS = { coca: { id: 'coca', n: 'Coca-Cola', e: '🥤' }, cerveza: { id: 'cerveza', n: 'Cerveza', e: '🍺' }, mojito: { id: 'mojito', n: 'Mojito', e: '🍹' }, agua: { id: 'agua', n: 'Agua', e: '💧' } };
const barOpen = () => S.time >= 600 && S.time < 1140;
// una ración en su plato: (x, y) centro del plato, r = radio; k = lo que queda (1 lleno, 0 vacío)
function tapaDraw(c, id, x, y, r, k = 1) {
  c.fillStyle = 'rgba(0,0,0,.12)'; ell(c, x + r * .08, y + r * .1, r * 1.02, r * .34);
  c.fillStyle = '#ffffff'; ell(c, x, y, r, r * .32); c.fillStyle = '#eef1f3'; ell(c, x, y + r * .03, r * .72, r * .22); c.strokeStyle = '#d0d5da'; c.lineWidth = r * .03; c.beginPath(); c.ellipse(x, y, r, r * .32, 0, 0, TAU); c.stroke();
  const N = { morro: 14, calamares: 11, patatas: 22, sepia: 9, bravas: 13 }[id], vis = Math.ceil(N * clamp(k, 0, 1));
  const pcs = []; for (let i = 0; i < N; i++) { const a = i * 2.39996, d = Math.sqrt((i + .5) / N) * .72; pcs.push({ i, px: x + Math.cos(a) * d * r * .82, py: y - r * .05 + Math.sin(a) * d * r * .2 - (1 - d) * r * .12 }); }
  pcs.slice(0, vis).sort((a, b) => a.py - b.py).forEach(({ i, px, py }) => {
    const rot = (i * 1.7) % TAU;
    c.save(); c.translate(px, py); c.rotate(rot * .35 - .2);
    if (id === 'morro') { // tiras de morro frito, doradas y rizadas, con sal
      c.lineCap = 'round'; c.strokeStyle = '#8a4513'; c.lineWidth = r * .14; c.beginPath(); c.moveTo(-r * .16, 0); c.quadraticCurveTo(0, -r * .14, r * .16, r * .02); c.stroke();
      c.strokeStyle = '#d98b3a'; c.lineWidth = r * .07; c.stroke(); c.fillStyle = '#fff'; [[-.09, -.05], [.03, -.08], [.12, -.02], [-.03, -.1]].forEach(([sx, sy]) => circ(c, r * sx, r * sy, r * .018)); // granitos de sal
    } else if (id === 'calamares') { // anillas rebozadas
      c.strokeStyle = '#c98f2e'; c.lineWidth = r * .1; c.beginPath(); c.ellipse(0, 0, r * .17, r * .1, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#f3d68a'; c.lineWidth = r * .04; c.beginPath(); c.ellipse(-r * .01, -r * .015, r * .16, r * .09, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    } else if (id === 'patatas') { // palitos de patata frita
      c.fillStyle = '#d9a400'; rr(c, -r * .26, -r * .05, r * .52, r * .1, r * .03); c.fillStyle = '#f7d046'; rr(c, -r * .26, -r * .05, r * .52, r * .06, r * .03);
    } else if (id === 'sepia') { // trozos a la plancha con marcas, ajo y perejil
      c.fillStyle = '#efe2c6'; rr(c, -r * .2, -r * .1, r * .4, r * .2, r * .07); c.strokeStyle = '#8d5524'; c.lineWidth = r * .03; for (let g = -1; g <= 1; g++) line(c, g * r * .1 - r * .04, -r * .08, g * r * .1 + r * .04, r * .08);
      c.fillStyle = '#2d6a4f'; circ(c, -r * .08, -r * .03, r * .025); circ(c, r * .1, r * .02, r * .025); c.fillStyle = '#fff'; circ(c, r * .02, -r * .05, r * .02);
    } else { // bravas: tacos dorados con salsa brava y alioli
      c.fillStyle = '#c47f2c'; rr(c, -r * .12, -r * .1, r * .24, r * .2, r * .04); c.fillStyle = '#e8b05a'; rr(c, -r * .12, -r * .1, r * .24, r * .12, r * .04);
      if (i % 3 !== 2) { c.fillStyle = '#c0392b'; ell(c, -r * .02, -r * .08, r * .1, r * .045); }
      if (i % 2 === 0) { c.fillStyle = '#fffbe6'; circ(c, r * .06, -r * .1, r * .035); }
    }
    c.restore();
  });
  if (vis > N * .3 && (id === 'calamares' || id === 'sepia')) { c.fillStyle = '#ffd60a'; c.beginPath(); c.ellipse(x + r * .68, y - r * .02, r * .15, r * .08, -.4, 0, Math.PI); c.fill(); c.fillStyle = '#fff3a0'; c.beginPath(); c.ellipse(x + r * .68, y - r * .02, r * .11, r * .05, -.4, 0, Math.PI); c.fill(); } // limón
}
// dibujo de cada ración para los botones (se pinta en un lienzo pequeño)
const TAPA_IMG = {};
function tapaIcon(id) {
  if (!TAPA_IMG[id]) { const cv2 = document.createElement('canvas'); cv2.width = 184; cv2.height = 124; const c2 = cv2.getContext('2d'); c2.scale(2, 2); c2.fillStyle = '#fff3e0'; c2.fillRect(0, 0, 92, 62); tapaDraw(c2, id, 46, 36, 38, 1); TAPA_IMG[id] = cv2.toDataURL(); }
  return `<img src="${TAPA_IMG[id]}" width="92" height="62" style="flex:none;border-radius:10px">`;
}
// bebida en su vaso: (x, y) = base del vaso; k = lo que queda
function drinkDraw(c, id, x, y, s = 1, k = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.12)'; ell(c, .4, .3, 2.6, .7);
  if (id === 'cerveza') { // cerveza: vaso que se abre hacia arriba, cerveza dorada y espuma
    const lv = -7 * k; c.fillStyle = '#e9a800'; poly(c, [-1.7, 0, 1.7, 0, 2.3 * (.3 + .7 * k) + .4, lv, -2.3 * (.3 + .7 * k) - .4, lv]);
    if (k > .1) { c.fillStyle = '#fffbea'; rr(c, -2.4 - .3 * k, lv - 1.6, 4.8 + .6 * k, 1.9, .9); } c.fillStyle = 'rgba(255,255,255,.6)'; for (let b = 0; b < 4; b++) circ(c, -1 + b * .7, lv * (.3 + b * .15), .18);
    c.strokeStyle = 'rgba(180,220,240,.9)'; c.lineWidth = .35; poly2(c, [-1.8, 0, -2.6, -8.5, 2.6, -8.5, 1.8, 0]);
  } else if (id === 'coca') { // vaso con Coca-Cola, hielo, limón y pajita
    const lv = -7.5 * k; c.fillStyle = '#3b1f12'; c.fillRect(-2.2, lv, 4.4, -lv); if (k > .2) { c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, -1.6, lv - .2, 1.4, 1.2, .3); rr(c, .3, lv + .4, 1.3, 1.2, .3); c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(1.6, lv, 1.2, Math.PI, TAU); c.fill(); }
    c.strokeStyle = '#e63946'; c.lineWidth = .4; line(c, -.6, -2, 1.4, -10.5); c.strokeStyle = 'rgba(180,220,240,.9)'; c.lineWidth = .35; poly2(c, [-2.3, 0, -2.3, -8.5, 2.3, -8.5, 2.3, 0]);
  } else if (id === 'mojito') { // vaso alto: hielo picado, hierbabuena, rodajas de lima y pajita verde
    const lv = -9 * k; c.fillStyle = 'rgba(214,240,200,.85)'; c.fillRect(-2, lv, 4, -lv);
    if (k > .15) { c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 6; i++) rr(c, -1.7 + (i % 3) * 1.1, lv + .3 + Math.floor(i / 3) * 1.6, 1, 1, .3); c.fillStyle = '#2d6a4f'; ell(c, -.8, -1.6, 1, .5); ell(c, .9, -3, 1, .5); c.fillStyle = '#52b788'; ell(c, -.2, -4.5, 1.1, .5); c.fillStyle = '#80b918'; circ(c, .5, -1.2, .8); c.fillStyle = '#d9ed92'; circ(c, .5, -1.2, .55); }
    c.fillStyle = '#80b918'; c.beginPath(); c.arc(2.3, -10, 1.3, 0, Math.PI); c.fill(); c.fillStyle = '#d9ed92'; c.beginPath(); c.arc(2.3, -10, .9, 0, Math.PI); c.fill(); // rodaja de lima en el borde
    c.fillStyle = '#2d6a4f'; ell(c, -1.3, -10.6, 1.3, .6); c.strokeStyle = '#52b788'; c.lineWidth = .4; line(c, .6, -2, -1.4, -12.5);
    c.strokeStyle = 'rgba(180,220,240,.9)'; c.lineWidth = .35; poly2(c, [-2.1, 0, -2.1, -10.2, 2.1, -10.2, 2.1, 0]);
  } else { // botellita de agua
    c.fillStyle = 'rgba(190,230,250,.75)'; rr(c, -1.8, -7.5, 3.6, 7.5, .8); c.fillStyle = 'rgba(120,190,230,.8)'; c.fillRect(-1.8, -7.5 * k, 3.6, 7.5 * k);
    c.fillStyle = 'rgba(190,230,250,.9)'; poly(c, [-1.8, -7.5, 1.8, -7.5, .9, -9.2, -.9, -9.2]); c.fillStyle = '#1d7fb8'; rr(c, -.9, -10.4, 1.8, 1.3, .3);
    c.fillStyle = '#fff'; c.fillRect(-1.8, -5, 3.6, 2); c.fillStyle = '#1d7fb8'; c.fillRect(-1.8, -4.4, 3.6, .7);
  }
  c.restore();
}
function poly2(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
// fondo de las escenas del bar: cielo, piscina al fondo con su borde, palmera y suelo de baldosa
function barBg(c, W, H, oy, u) {
  sky(c, { sky: ['#8ecae6', '#dff3ff'] }, false);
  const hz = oy - 40 * u;
  c.fillStyle = '#4fb6e3'; c.fillRect(0, hz - 8 * u, W, 8 * u); c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = (S.t * 8) % (24 * u) - 24 * u; x < W; x += 24 * u) c.fillRect(x, hz - 5 * u, 10 * u, .8 * u);
  c.fillStyle = '#f8f9fa'; c.fillRect(0, hz, W, 2 * u);
  c.fillStyle = '#efe6d6'; c.fillRect(0, hz + 2 * u, W, H); c.fillStyle = 'rgba(160,140,110,.22)'; for (let x = 0; x < W; x += 14 * u) c.fillRect(x, hz + 2 * u, .5 * u, H);
  // palmeras al fondo, detrás de la piscina
  [[.1, 1], [.9, -1], [.55, 1]].forEach(([f, d], i) => {
    const bx = W * f, by = hz - 8 * u, hgt = (110 - i * 18) * u, tx = bx + d * 14 * u, ty = by - hgt;
    c.strokeStyle = '#8d6e4a'; c.lineWidth = 6 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + d * 2 * u, by - hgt * .5, tx, ty); c.stroke();
    c.strokeStyle = '#a5825a'; c.lineWidth = 1 * u; for (let k = 1; k < 9; k++) { const q = k / 9, x = (1 - q) * (1 - q) * bx + 2 * (1 - q) * q * (bx + d * 2 * u) + q * q * tx, y = by - hgt * q; line(c, x - 3 * u, y, x + 3 * u, y); }
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .5 + Math.sin(S.t * .8 + k + i) * .04, L = 38 * u;
      c.strokeStyle = k % 2 ? '#2d6a4f' : '#40916c'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(tx, ty); const ex = tx + Math.cos(a) * L * 1.1, ey = ty + Math.sin(a) * L * .5 + L * .35; c.quadraticCurveTo(tx + Math.cos(a) * L * .6, ty + Math.sin(a) * L * .6 - 6 * u, ex, ey); c.stroke();
      c.lineWidth = 1.2 * u; for (let j = 1; j < 6; j++) { const q = j / 6, px = tx + (ex - tx) * q, py = ty + (ey - ty) * q - Math.sin(q * Math.PI) * 8 * u; line(c, px, py, px + Math.cos(a + 1.2) * 6 * u * (1 - q * .5), py + 5 * u); line(c, px, py, px + Math.cos(a - 1.2) * 6 * u * (1 - q * .5), py + 5 * u); } }
    c.fillStyle = '#6b4226'; circ(c, tx - 2 * u, ty + 3 * u, 2.4 * u); circ(c, tx + 2.5 * u, ty + 3.5 * u, 2.4 * u);
  });
}
const BARMAN = { s: 1.08, skin: '#e0ac69', hair: '#3b2a1a', shirt: '#48cae4', pants: '#1d3557', style: 'short', beard: true, ph: 1 };
// el chiringuito visto de frente (escenas): barra de madera, grifos de cerveza, nevera, botellas, techo de cañizo
function barFront(c, t, ok) {
  c.fillStyle = 'rgba(0,0,0,.14)'; ell(c, 95, 1, 80, 4);
  c.fillStyle = '#c8a27a'; c.fillRect(32, -72, 126, 72); c.fillStyle = '#b58b5e'; for (let x = 36; x < 158; x += 8) c.fillRect(x, -72, 1, 72); // pared de tablas
  [[-62, '#2a9d8f'], [-48, '#e63946']].forEach(([y]) => { c.fillStyle = '#7a4f33'; c.fillRect(40, y + 6, 60, 2); }); // estantes
  for (let i = 0; i < 7; i++) { const bx = 44 + i * 8; c.fillStyle = ['#2d6a4f', '#9d0208', '#ffb703', '#1d7fb8', '#6a4c93', '#2d6a4f', '#e76f51'][i]; rr(c, bx, -64, 3, 8, 1); rr(c, bx + .8, -66, 1.4, 3, .4); rr(c, bx + 2, -50, 3, 8, 1); } // botellas
  c.fillStyle = '#dee2e6'; rr(c, 116, -58, 30, 46, 2); c.fillStyle = 'rgba(160,210,240,.8)'; rr(c, 118, -56, 26, 40, 1.5); // nevera
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { c.fillStyle = ['#e63946', '#ffd166', '#06d6a0'][i]; rr(c, 120 + j * 6, -54 + i * 13, 4, 9, 1); }
  drawPerson(c, 95, -4, BARMAN, t, false, 'down'); // camarero detrás de la barra
  c.fillStyle = '#ffffff'; c.fillRect(89, -16, 12, 10); // delantal
  // barra (1,1 m) de madera con encimera
  c.fillStyle = '#8b5e3c'; c.fillRect(30, -29, 130, 29); c.fillStyle = '#7a4f33'; for (let x = 34; x < 160; x += 9) c.fillRect(x, -26, 1.2, 26);
  c.fillStyle = '#f1e3c8'; rr(c, 27, -32, 136, 4, 1.2); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(29, -31.4, 132, .8);
  // grifos de cerveza y lector de la pulsera
  c.fillStyle = '#adb5bd'; c.fillRect(126, -42, 10, 10); [128, 134].forEach(x => { c.fillStyle = '#6c757d'; c.fillRect(x - .6, -46, 1.2, 6); c.fillStyle = '#212529'; rr(c, x - 1, -52, 2, 6, .6); });
  c.fillStyle = '#212529'; rr(c, 47, -38, 8, 6, 1); c.fillStyle = '#495057'; rr(c, 48, -37, 6, 3, .5); c.fillStyle = ok ? '#06d6a0' : '#e63946'; circ(c, 53, -33.5, .8);
  if (ok) { c.fillStyle = 'rgba(6,214,160,.35)'; circ(c, 53, -33.5, 2.5); }
  // techo de cañizo con postes y cartel
  c.fillStyle = '#8d6e4a'; c.fillRect(28, -86, 4, 86); c.fillRect(158, -86, 4, 86);
  c.fillStyle = '#c9a66b'; c.fillRect(20, -92, 150, 9); c.strokeStyle = '#a8844c'; c.lineWidth = .6; for (let x = 21; x < 170; x += 2.2) line(c, x, -92, x + .5, -83);
  c.fillStyle = '#d8b67a'; for (let x = 20; x < 170; x += 3) poly(c, [x, -83, x + 3, -83, x + 1.5, -79 - (x % 7) * .4]); // flecos de paja
  c.fillStyle = '#1d7fb8'; rr(c, 76, -102, 38, 11, 3); text(c, 'BAR 🍹', 95, -96.5, 6.5, '#fff');
}
// 1) pedir en la barra (ventanas de siempre), 2) pagar con la pulsera, 3) comer en la terraza
function barStart() {
  if (!barOpen()) { say('camarero', 'El bar está cerrado. Abre mañana a las diez.'); return; }
  const order = { tapas: [], drinks: { adrian: BAR_DRINKS.agua } };
  say('camarero', '¡Hola! Todo incluido. ¿Qué queréis?');
  const pickTapa = n => {
    const left = TAPAS.filter(tp => !order.tapas.includes(tp));
    const opts = left.map(tp => ({ id: tp.id, label: tp.n, icon: tapaIcon(tp.id), say: tp.n, style: 'background:#fff3e0;color:#333;box-shadow:0 4px 0 #e0c9a6;font-size:19px' }));
    const q = n === 0 ? '¿Qué ración quieres?' : '¿Qué otra ración quieres?';
    choicePanel('🍤', q, opts, id => {
      order.tapas.push(TAPAS.find(tp => tp.id === id));
      if (order.tapas.length >= 4) pickDrink('papa'); else askMore();
    }, { noCancel: n > 0, voice: q + ' ' + left.map(tp => tp.n).join('. ') });
  };
  // después de cada ración (hasta 4): la ventana de Sí / No de siempre
  const askMore = () => {
    const q = '¿Quieres otra ración?'; S.mode = 'panel'; askT = performance.now();
    showPanel(`<div class="big-emoji">🍤</div><h2 style="text-align:center">${q}</h2>
    <div class="row"><button class="btn big" data-act="yes">${IB('si')}Sí</button><button class="btn big ghost" data-act="no">${IB('no')}No</button></div>`);
    bindPanel({ yes: () => { closePanel(); speak('Sí', 'adrian'); pickTapa(order.tapas.length); }, no: () => { closePanel(); speak('No', 'adrian'); pickDrink('papa'); } });
    speak(q, 'mama');
  };
  const pickDrink = who => {
    const q = who === 'papa' ? '¿Qué bebe Papá?' : '¿Qué bebe Mamá?';
    choicePanel(who === 'papa' ? '👨' : '👩', q, [{ id: 'coca', label: '🥤 Coca-Cola', say: 'Coca-Cola' }, { id: 'cerveza', label: '🍺 Cerveza', cls: 'orange', say: 'Cerveza' }, { id: 'mojito', label: '🍹 Mojito', cls: 'blue', say: 'Mojito' }], id => {
      order.drinks[who] = BAR_DRINKS[id];
      if (who === 'papa') pickDrink('mama'); else { say('camarero', 'Y para ti, agua.'); barPayScene(order); }
    }, { noCancel: true, voice: q + ' Coca-Cola, cerveza o mojito.' });
  };
  pickTapa(0);
}
function barPayScene(order) {
  let T = 0, tapT = -1, idle = 0, hintOn = true, nextVoice = 10, said = false;
  const HC = 'Acerca la pulsera al lector';
  enterScene({
    tap() { if (tapT < 0 && T > 1.4) { tapT = T; hintOn = false; } },
    update(dt) {
      T += dt;
      if (tapT < 0 && T > 1.4) { idle += dt; if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; speak(HC, 'mama'); } else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; speak(HC, 'mama'); } }
      if (tapT >= 0) { const a0 = T - dt - tapT, a1 = T - tapT; if (cross(a0, a1, .8)) sfx.bip(); if (cross(a0, a1, 1.1) && !said) { said = true; say('camarero', 'Todo incluido. ¡Gracias! Os lo llevo a la mesa.'); } }
      if (tapT >= 0 && T - tapT > 3.4) { leaveScene(); barEatScene(order); }
    },
    draw(c, t) {
      const W = VW, H = VH, u = fitCs(W, H, 190, 112, 165), oy = H * .86, ox = W / 2 - 95 * u;
      barBg(c, W, H, oy, u);
      c.save(); c.translate(ox, oy); c.scale(u, u);
      const a = tapT >= 0 ? T - tapT : -1, ok = a > .8;
      barFront(c, t, ok);
      // la familia llega andando; Adrian acerca la pulsera al lector
      const walk = smooth(clamp(T / 1.3, 0, 1));
      [[MAMA, 4], [PAPA, 24], [ADRIAN, 52]].forEach(([L, bx], i) => {
        const x = lerp(-ox / u - 20 - i * 14, bx, walk);
        if (L === ADRIAN && a >= 0) {
          const k = a < .7 ? smooth(a / .7) : a < 1.6 ? 1 : 1 - smooth(clamp((a - 1.6) / .5, 0, 1));
          const hx = lerp(9, (52 - x) / L.s, k), hy = lerp(-15, (-36 - 0) / L.s, k);
          const hand = drawPersonArm(c, x, 2, L, L.s, t, 1, hx, hy, 'right');
          c.fillStyle = '#4361ee'; rr(c, hand.x - 1.6, hand.y + .6, 3.2, 2.4, .7); // pulsera
        } else drawPerson(c, x, 2, L, t, walk < 1, walk < 1 ? 'right' : L === ADRIAN ? 'up' : 'right');
      });
      c.restore();
      if (ok && a < 2.2) outlinedText(c, '¡Bip! ✅ Todo incluido', W / 2, oy - 120 * u, 24, '#fff', '#06a77d');
      if (tapT < 0 && T > 1.4 && hintOn) drawTapHint(c, ox + 66 * u, oy - 52 * u, Math.min(u, 2.2), t);
      sceneTitle(c, '🍹 Bar de la piscina', tapT < 0 && T > 1.4 ? '👆 Toca la pantalla para acercar la pulsera' : '');
    }
  });
  speak(HC, 'mama');
}
// terraza: mesa con sombrilla; las raciones en el centro y cada uno coge con la mano; luego beben
function barEatScene(order) {
  const n = order.tapas.length, COOK = 15 * n, names = order.tapas.map(tp => tp.n), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0];
  const phases = [{ k: 'cook' }, ...order.tapas.map(tp => ({ k: 'tapa', tp })), { k: 'beb' }, { k: 'end' }];
  let ph = 0, T = 0, wait = 0;
  const left = order.tapas.map(() => 1);
  const DUR = 4.5, BEB = 3;
  say('camarero', 'Cocinando ' + list.toLowerCase() + '.');
  enterScene({
    tap() { },
    update(dt) {
      T += dt; const P = phases[ph];
      if (P.k === 'end') { if (T > 2.6) { leaveScene(); backInRoom('bar'); poolParents(0, true); } return; }
      if (P.k === 'cook') {
        if (n > 1 && cross(T - dt, T, COOK / 2)) say('mama', 'Hay que esperar un poco. Están cocinando.');
        if (cross(T - dt, T, COOK - .6)) say('camarero', '¡Aquí tenéis! ¡Que aproveche!');
        if (T > COOK + 1) { ph++; T = 0; } return;
      }
      const dur = P.k === 'beb' ? BEB : DUR;
      if (!wait && T < dur - .3 && Math.floor(T / .6) !== Math.floor((T - dt) / .6)) P.k === 'beb' ? sfx.glu() : sfx.bite();
      if (P.k === 'tapa') left[ph - 1] = Math.max(0, 1 - T / (DUR - .3));
      if (T > dur && !wait) {
        wait = 1;
        if (P.k === 'tapa') { S.full = clamp(S.full + P.tp.f, 0, 100); S.joy = clamp(S.joy + P.tp.j, 0, 100); S.bladder = clamp(S.bladder + 4, 0, 100); S.pooLoad += P.tp.f; S.eats.push(P.tp.n); passTime(10); say('adrian', `${P.tp.n} se acabó ${P.tp.e}`); }
        else { S.bladder = clamp(S.bladder + 18, 0, 100); S.lastDrink = S.time; S.joy = clamp(S.joy + 3, 0, 100); S.eats.push('Agua'); passTime(5); say('adrian', 'Agua se acabó 💧'); }
      }
      if (wait && T > dur + 2.2) { ph++; T = 0; wait = 0; if (phases[ph].k === 'end') say('adrian', 'Comer se acabó 🍽️'); }
    },
    draw(c, t) {
      const W = VW, H = VH, u = fitCs(W, H, 140, 105, 165), oy = H * .86, ox = W / 2;
      barBg(c, W, H, oy, u);
      c.save(); c.translate(ox, oy); c.scale(u, u);
      // sombrilla de la terraza
      c.fillStyle = '#8d6e63'; c.fillRect(-1, -92, 2, 72); c.fillStyle = '#bcaaa4'; c.fillRect(-1, -92, .7, 72);
      for (let i = 0; i < 10; i++) { const a0 = i / 10, a1 = (i + 1) / 10; c.fillStyle = i % 2 ? '#fff' : '#1d7fb8'; poly(c, [0, -104, -66 + a0 * 132, -86 + Math.sin(a0 * Math.PI) * 5, -66 + a1 * 132, -86 + Math.sin(a1 * Math.PI) * 5]); }
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#1d7fb8' : '#fff'; c.beginPath(); c.arc(-66 + (i + .5) * 13.2, -86 + Math.sin((i + .5) / 10 * Math.PI) * 5, 3.3, 0, Math.PI); c.fill(); }
      // sillas de terraza (respaldo de lamas) y la familia sentada
      const seat = { mama: 14, adrian: 19, papa: 14 }, xs = { mama: -38, adrian: 0, papa: 38 }, L = { adrian: ADRIAN, papa: PAPA, mama: MAMA };
      FAMILY.forEach(w => { const x = xs[w], sy = -seat[w]; c.fillStyle = '#9aa3ab'; rr(c, x - 10, sy - 22, 20, 24, 2); c.fillStyle = '#e9ecef'; for (let k = 0; k < 4; k++) rr(c, x - 8, sy - 20 + k * 4, 16, 2.6, 1); });
      const P = phases[ph], top = -20, ti = ph - 1, cooking = P.k === 'cook', sp = n === 4 ? 17 : 20;
      const plates = order.tapas.map((tp, i) => ({ x: (i - (n - 1) / 2) * sp, tp, k: i < ti ? 0 : i === ti && P.k === 'tapa' ? left[i] : P.k === 'beb' || P.k === 'end' ? 0 : 1 }));
      const eating = !wait && !cooking && P.k !== 'end' && T < (P.k === 'beb' ? BEB : DUR) - .3;
      const dx = { mama: -52, adrian: n === 4 ? -41 : n === 2 ? 0 : 11, papa: 50 };
      FAMILY.forEach((w, wi) => {
        const Lw = L[w], s = Lw.s, x = xs[w], y = -seat[w] + 13 * s, side = w === 'papa' ? -1 : 1;
        const cyc = (t * 1.4 + wi * .33) % 1;
        let tx, ty;
        if (eating && P.k === 'tapa') { const pl = plates[ti], toMouth = cyc > .5; tx = toMouth ? side * 3 : (pl.x - x) / s; ty = toMouth ? -30 : (top - 2 - y) / s; }
        else if (eating && P.k === 'beb') { const up = cyc > .4; tx = up ? side * 3 : (dx[w] - x) / s; ty = up ? -30 : (top - 5 - y) / s; }
        else { tx = side * 9; ty = (top - 1 - y) / s; }
        const hand = drawPersonArm(c, x, y, Lw, s, t, side, tx, ty, 'down');
        if (eating && P.k === 'beb' && cyc > .4) drinkDraw(c, order.drinks[w].id, hand.x, hand.y + 2, .55, Math.max(.1, 1 - T / (BEB - .3)));
      });
      // mesa de terraza (75 cm) con mantel de cuadros azules
      const tw = 124;
      c.fillStyle = '#e9e9e9'; rr(c, -tw / 2, top, tw, 3, 1);
      c.fillStyle = '#fff'; c.fillRect(-tw / 2, top + 1.5, tw, 14);
      c.fillStyle = 'rgba(29,127,184,.55)'; for (let x = -tw / 2; x < tw / 2; x += 8) { c.fillRect(x, top + 1.5, 4, 14); } for (let yy = top + 3; yy < top + 15; yy += 6) c.fillRect(-tw / 2, yy, tw, 3);
      c.fillStyle = '#adb5bd'; c.fillRect(-tw / 2 + 5, top + 15.5, 3, 4.5); c.fillRect(tw / 2 - 8, top + 15.5, 3, 4.5);
      if (cooking) { // el camarero llega con la bandeja al final de la espera
        const a = T - (COOK - 3);
        if (a > 0) { const bx = lerp(VW / 2 / u + 20, 72, smooth(clamp(a / 2.2, 0, 1)) - (VW < VH ? 6 : 0)); drawPerson(c, bx, 0, BARMAN, t, a < 2.2, 'left'); c.fillStyle = '#ced4da'; ell(c, bx - 9, -37, 13, 3); order.tapas.forEach((tp, i) => tapaDraw(c, tp.id, bx - 16 + i * 5, -38, 3.6, 1)); }
      } else plates.forEach(pl => { if (pl.k > 0) tapaDraw(c, pl.tp.id, pl.x, top + .5, 8, pl.k); else { c.fillStyle = '#fff'; ell(c, pl.x, top + .5, 8, 2.6); c.fillStyle = '#eef1f3'; ell(c, pl.x, top + .6, 5.6, 1.8); } });
      const drinking = eating && P.k === 'beb';
      FAMILY.forEach((w, wi) => { if (drinking && ((t * 1.4 + wi * .33) % 1) > .4) return; const k = P.k === 'beb' ? Math.max(.1, 1 - T / (BEB - .3)) : P.k === 'end' ? .1 : 1; drinkDraw(c, order.drinks[w].id, dx[w], top + 1, .85, k); });
      c.restore();
      if (eating && Math.floor(t * 2) % 2 === 0) outlinedText(c, P.k === 'beb' ? '¡Glu, glu! 🥤' : '¡Ñam, ñam! 😋', W / 2, oy - 118 * u, 22, '#fff', '#b5452b');
      if (cooking && T < COOK - .6) { // reloj de espera: la barra se va llenando
        const bw = Math.min(W * .7, 300), bx = W / 2 - bw / 2, by = oy - 118 * u;
        c.font = '900 19px ui-rounded, "Segoe UI", system-ui, sans-serif'; const one = '🍳 Cocinando: ' + names.join(' · ');
        if (c.measureText(one).width < W * .92) outlinedText(c, one, W / 2, by - 15, 19, '#fff', '#b5452b'); // cabe en una línea (horizontal)
        else { outlinedText(c, '🍳 Cocinando:', W / 2, by - 24 - names.length * 21, 22, '#fff', '#b5452b'); names.forEach((ln, i) => outlinedText(c, ln, W / 2, by - 14 - (names.length - 1 - i) * 21, 17, '#fff', '#1d3557')); }
        c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, bx, by, bw, 16, 8); c.fillStyle = '#ffb703'; rr(c, bx + 2, by + 2, (bw - 4) * clamp(T / COOK, 0, 1), 12, 6);
      }
      sceneTitle(c, '🍹 Terraza del bar', cooking ? '' : P.k === 'tapa' ? P.tp.n : P.k === 'beb' ? 'A beber' : '');
    }
  });
}
// en la zona de piscinas (vista desde arriba): chiringuito con barra, techo de cañizo y terraza
function barObjs(o) {
  o.push({ id: 'bar', label: '🍹 Bar', ask: '¿Ir al bar?', hit: [56, 352, 196, 118], spot: { x: 155, y: 470 }, block: [64, 396, 182, 54], ys: 450, act: barStart, draw(c, t) {
    c.fillStyle = SHADOW; poly(c, [70, 450, 250, 450, 268, 470, 88, 470]);
    box3(c, 66, 396, 178, 12, 40, '#b58b5e', '#c8a27a'); // pared del fondo con estantes
    for (let i = 0; i < 14; i++) { c.fillStyle = ['#2d6a4f', '#9d0208', '#ffb703', '#1d7fb8', '#6a4c93', '#e76f51', '#06d6a0'][i % 7]; rr(c, 76 + i * 11, 376, 4, 9, 1); }
    c.fillStyle = '#dee2e6'; rr(c, 206, 368, 30, 38, 2); c.fillStyle = 'rgba(160,210,240,.85)'; rr(c, 208, 370, 26, 34, 1.5); // nevera
    drawPerson(c, 150, 428, BARMAN, t, false, 'down'); c.fillStyle = '#fff'; c.fillRect(144.5, 415, 11, 6); // camarero con delantal
    box3(c, 66, 436, 178, 14, 30, '#f1e3c8', '#8b5e3c'); c.fillStyle = '#7a4f33'; for (let x = 72; x < 244; x += 10) c.fillRect(x, 422, 1.2, 28); // barra
    c.fillStyle = '#adb5bd'; c.fillRect(190, 406, 8, 9); c.fillStyle = '#212529'; rr(c, 191, 398, 2, 7, .6); rr(c, 195, 398, 2, 7, .6); // grifos
    [96, 140, 184].forEach(x => { c.fillStyle = '#6c757d'; c.fillRect(x - .8, 452, 1.6, 12); c.fillStyle = '#e63946'; ell(c, x, 452, 6, 2.5); }); // taburetes
    c.fillStyle = '#8d6e4a'; [62, 244].forEach(x => c.fillRect(x - 2, 352, 4, 98)); // postes
    c.fillStyle = '#c9a66b'; c.fillRect(54, 346, 198, 12); c.strokeStyle = '#a8844c'; c.lineWidth = .6; for (let x = 55; x < 252; x += 2.4) line(c, x, 346, x + .6, 358); // techo de cañizo
    c.fillStyle = '#d8b67a'; for (let x = 54; x < 252; x += 3) poly(c, [x, 358, x + 3, 358, x + 1.5, 362 + (x % 7) * .5]);
    c.fillStyle = '#1d7fb8'; rr(c, 130, 336, 50, 13, 3); text(c, 'BAR 🍹', 155, 342.5, 8, '#fff');
  } });
  // terraza: mesas redondas con sillas y sombrilla; en una hay gente
  const looks = S.poolLooks || [];
  [[312, 462, true], [392, 462, false]].forEach(([x, y, busy], i) => o.push({ id: 'mesa' + i, block: [x - 12, y - 6, 24, 12], ys: y + 6, draw(c, t) {
    c.fillStyle = SHADOW; ell(c, x + 10, y + 8, 28, 9);
    [[-16, 0], [16, 0], [0, -12]].forEach(([dx, dy]) => { c.fillStyle = '#c9ccd1'; rr(c, x + dx - 5, y + dy - 10, 10, 12, 2); c.fillStyle = '#e9ecef'; rr(c, x + dx - 4, y + dy - 3, 8, 5, 1.5); });
    if (busy && looks[3]) { drawSeated(c, x - 16, y - 3, looks[3], looks[3].s, t, { arms: 'front' }); drawSeated(c, x + 16, y - 3, looks[6] || looks[3], (looks[6] || looks[3]).s, t, { arms: 'front' }); }
    c.fillStyle = '#adb5bd'; c.fillRect(x - 1.2, y - 10, 2.4, 14); c.fillStyle = '#f8f9fa'; ell(c, x, y - 10, 14, 5); c.fillStyle = '#dee2e6'; ell(c, x, y - 9, 14, 4.2); c.fillStyle = '#f8f9fa'; ell(c, x, y - 10.4, 13, 4.2);
    if (busy) { tapaDraw(c, 'calamares', x - 3, y - 11, 5, .7); drinkDraw(c, 'cerveza', x + 7, y - 10, .6, .6); }
    c.fillStyle = '#8d6e63'; c.fillRect(x - .8, y - 52, 1.6, 42);
    for (let k = 0; k < 8; k++) { const a0 = k / 8, a1 = (k + 1) / 8; c.fillStyle = k % 2 ? '#fff' : (i ? '#e76f51' : '#1d7fb8'); poly(c, [x, y - 60, x - 26 + a0 * 52, y - 47 + Math.sin(a0 * Math.PI) * 3, x - 26 + a1 * 52, y - 47 + Math.sin(a1 * Math.PI) * 3]); }
  } }));
}
function poolObjs(o) {
  const looks = S.poolLooks || (S.poolLooks = Array.from({ length: 7 }, (_, i) => { const L = randLook(i < 4); const tr = pick(['#264653', '#e9c46a', '#9b5de5', '#00bbf9', '#f15bb5', '#2a9d8f']); return Object.assign(L, { shirt: i % 3 === 2 ? tr : L.skin, pants: L.skin, trunks: tr }); }));
  o.push({ id: 'salida', label: '🏨 Hotel', ask: '¿Volver al hotel?', hit: [415, -66, 70, 76], spot: { x: 450, y: 22 }, act: exitPool });
  o.push({ id: 'aseos', label: '🚻 Baño', ask: () => S.poo > 50 ? '¿Hacer caca?' : '¿Hacer pipí?', hit: [562, -74, 48, 84], spot: { x: 586, y: 22 }, act: () => roomWC('aseos') });
  // duchas de acero con su plato y el agua que gotea
  POOL_SHOWERS.forEach(sh => o.push({ id: sh.id, label: '🚿 Ducha', ask: '¿Ducharse?', hit: [sh.x - 16, sh.y - 62, 32, 70], spot: { x: sh.x, y: sh.y + 3 }, ys: sh.y - 6, act: () => poolShower(sh),
    draw(c, t) {
      c.fillStyle = SHADOW; poly(c, [sh.x + 9, sh.y - 2, sh.x + 12, sh.y - 2, sh.x + 40, sh.y + 18, sh.x + 36, sh.y + 18]); // sombra de la columna
      c.fillStyle = '#b8c0c8'; rr(c, sh.x - 13, sh.y - 7, 26, 14, 3); c.fillStyle = '#dde2e6'; rr(c, sh.x - 12, sh.y - 7, 24, 11, 3); c.fillStyle = '#8d99a6'; ell(c, sh.x, sh.y - 1, 3, 1.4); // plato con desagüe
      c.fillStyle = '#8d99a6'; c.fillRect(sh.x + 9, sh.y - 62, 3, 60); c.fillStyle = '#eef1f3'; c.fillRect(sh.x + 9.4, sh.y - 62, 1, 60);
      c.fillStyle = '#8d99a6'; rr(c, sh.x, sh.y - 63, 12, 2.6, 1); c.fillStyle = '#6c757d'; ell(c, sh.x, sh.y - 59, 4.5, 1.8); c.fillStyle = '#adb5bd'; ell(c, sh.x, sh.y - 59.6, 3.6, 1.2); // brazo y alcachofa
      c.fillStyle = '#495057'; rr(c, sh.x + 7, sh.y - 34, 7, 4, 1.5); // pulsador
      c.fillStyle = 'rgba(140,200,235,.8)'; for (let i = 0; i < 4; i++) circ(c, sh.x - 2 + i * 1.4, sh.y - 56 + ((t * 40 + i * 13) % 52), .7); // gotitas
    } }));
  // socorrista en su silla alta (mira a un lado y a otro), con silbato y flotador de rescate
  const SOC = { s: 1.1, skin: '#d9a77c', hair: '#2b1d14', shirt: '#e63946', pants: '#ffd166', style: 'cap', cap: '#e63946', ph: 4 };
  o.push({ id: 'socorrista', block: [548, 292, 22, 12], ys: 304, draw(c, t) {
    c.fillStyle = SHADOW; poly(c, [548, 304, 570, 304, 600, 330, 578, 330]);
    c.lineCap = 'round'; c.strokeStyle = '#ced4da'; c.lineWidth = 3; line(c, 550, 304, 553, 262); line(c, 568, 304, 565, 262);
    c.strokeStyle = '#fff'; c.lineWidth = 1.6; line(c, 549.6, 304, 552.6, 262); line(c, 567.6, 304, 564.6, 262);
    c.strokeStyle = '#e9ecef'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const yy = 296 - k * 9; line(c, 551, yy, 567, yy); } // peldaños
    c.fillStyle = '#dee2e6'; rr(c, 546, 258, 26, 6, 2); c.fillStyle = '#fff'; rr(c, 546, 257, 26, 4, 2);
    c.fillStyle = '#e63946'; rr(c, 549, 236, 20, 9, 2); text(c, 'SOCORRISTA', 559, 240.5, 2.6, '#fff'); // respaldo con letrero
    const look = ['left', 'down', 'right', 'down'][Math.floor(t / 2.5) % 4];
    drawSeated(c, 559, 257, SOC, SOC.s, t, { arms: 'side', face: look });
    c.strokeStyle = '#212529'; c.lineWidth = .5; line(c, 557, 243, 561, 249); c.fillStyle = '#ffd166'; rr(c, 560, 248, 3.4, 2.2, 1); // silbato colgado
    c.fillStyle = '#ff6b35'; c.beginPath(); c.arc(542, 289, 6, 0, TAU); c.arc(542, 289, 3, 0, TAU, true); c.fill('evenodd');
    c.fillStyle = '#fff'; [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + .4; c.save(); c.translate(542 + Math.cos(a) * 4.5, 289 + Math.sin(a) * 4.5); c.rotate(a); c.fillRect(-1, -1.6, 2, 3.2); c.restore(); }); // flotador
  } });
  // tumbona de aluminio con colchoneta de rayas y respaldo levantado; sombra abajo a la derecha
  const tumb = (x, y, cush, towel, who, busy) => o.push({ id: 'tumbona', block: [x, y, 52, 18], ys: y + 2,
    ...(who || busy ? {} : { label: '🛋️ Tumbona', nolabel: true, ask: '¿Tumbarse en la tumbona?', hit: [x - 2, y - 4, 56, 26], spot: { x: x + 26, y: y + 30 }, act: () => poolLieDown(x, y) }), draw(c, t) {
    c.fillStyle = SHADOW; poly(c, [x + 4, y + 18, x + 56, y + 18, x + 62, y + 24, x + 10, y + 24]); poly(c, [x + 2, y + 2, x + 12, y + 2, x + 20, y + 12, x + 8, y + 14]);
    c.fillStyle = '#8d99a6'; [[x + 3, y + 15], [x + 47, y + 15]].forEach(([lx, ly]) => c.fillRect(lx, ly, 2.2, 5)); // patas
    c.fillStyle = '#ced4da'; rr(c, x, y + 4, 52, 13, 3); // marco
    c.fillStyle = cush; rr(c, x + 1.5, y + 5, 49, 10.5, 2.5); c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 16; i < 50; i += 6) c.fillRect(x + i, y + 5, 2.6, 10.5); // colchoneta de rayas
    c.fillStyle = '#b8c0c8'; poly(c, [x, y + 16, x + 14, y + 16, x + 13, y - 1, x + 1, y - 1]); c.fillStyle = cush; rr(c, x + 1.5, y, 11, 15, 2.5); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x + 2.5, y + 1, 2, 13); // respaldo
    if (towel) { c.fillStyle = towel; rr(c, x + 8, y + 3, 40, 12, 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 8, y + 5, 40, 1.4); c.fillRect(x + 8, y + 12, 40, 1.4); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x + 8, y + 13.5, 40, 1.5); }
    if (who) drawLying(c, x + 26, y + 9, who, t);
  } });
  // sombrilla de gajos con flecos; su sombra cae en el suelo abajo a la derecha
  const umbrella = (x, y, col) => o.push({ id: 'sombrilla', ys: y + 40, draw(c) { // el palo es fino: no bloquea el paso
    c.fillStyle = SHADOW; ell(c, x + 18, y + 10, 30, 11);
    c.fillStyle = '#6c757d'; ell(c, x, y, 5, 2); c.fillStyle = '#8d6e63'; c.fillRect(x - 1.1, y - 54, 2.2, 54); c.fillStyle = '#bcaaa4'; c.fillRect(x - 1.1, y - 54, .8, 54);
    const N = 10, R = 31, top = y - 62, rim = y - 47;
    for (let i = 0; i < N; i++) { const a0 = i / N, a1 = (i + 1) / N, x0 = x - R + a0 * 2 * R, x1 = x - R + a1 * 2 * R; c.fillStyle = i % 2 ? '#ffffff' : col; poly(c, [x, top, x0, rim + Math.sin(a0 * Math.PI) * 4, x1, rim + Math.sin(a1 * Math.PI) * 4]); }
    const g = c.createLinearGradient(x - R, top, x + R, rim); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
    c.fillStyle = g; poly(c, [x, top, x - R, rim, x - R * .5, rim + 3.5, x, rim + 4, x + R * .5, rim + 3.5, x + R, rim]);
    for (let i = 0; i < N; i++) { const a = (i + .5) / N; c.fillStyle = i % 2 ? col : '#ffffff'; c.beginPath(); c.arc(x - R + a * 2 * R, rim + Math.sin(a * Math.PI) * 4, 3.1, 0, Math.PI); c.fill(); } // flecos
    c.fillStyle = '#5d4037'; circ(c, x, top - 1, 1.8);
  } });
  tumb(POOL_TUMB.papa.x, POOL_TUMB.papa.y, '#90e0ef', '#457b9d', null, true); tumb(POOL_TUMB.mama.x, POOL_TUMB.mama.y, '#90e0ef', '#2a9d8f', null, true); umbrella(696, 446, '#e63946');
  tumb(780, 452, '#ffd6a5', '#f4a261', looks[4]); umbrella(806, 446, '#0077b6');
  [[70, 52], [140, 52], [210, 52]].forEach(([x, y], i) => { tumb(x, y, i < 3 ? '#caffbf' : '#ffd6a5', i % 3 === 1 ? '#e9c46a' : null, i === 1 ? looks[5] : i === 4 ? looks[6] : null); if (i % 2 === 0) umbrella(x + 60, y - 4, i < 3 ? '#2a9d8f' : '#e76f51'); });
  // palmeras: tronco curvo con anillos, hojas con foliolos, cocos y sombra de hojas en el suelo
  [[30, 470, 1], [870, 470, -1], [880, 245, -1], [30, 120, 1]].forEach(([x, y, lean], i) => o.push({ id: 'palmera' + i, block: [x - 5, y - 4, 10, 8], ys: y + 4, draw(c, t) {
    const tx = x + lean * 10, ty = y - 76;
    c.fillStyle = SHADOW; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; c.save(); c.translate(x + 26, y + 8); c.rotate(a); ell(c, 14, 0, 15, 3.5); c.restore(); }
    c.fillStyle = '#6d4c33'; ell(c, x, y, 6, 2.5);
    for (let k = 0; k < 10; k++) { const q = k / 10, px = x + lean * 10 * q * q, py = y - q * 76, w = 7 - q * 2; c.fillStyle = k % 2 ? '#9c7a54' : '#8d6e4a'; rr(c, px - w / 2, py - 8.5, w, 9, 2.5); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(px + w / 2 - 1.6, py - 8.5, 1.6, 9); }
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + Math.sin(t * .8 + k + i) * .06, len = 26 + (k % 3) * 3, ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .55 + 8, mx = tx + Math.cos(a) * len * .5, my = ty + Math.sin(a) * len * .3 - 6;
      c.strokeStyle = k % 2 ? '#2d6a4f' : '#40916c'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
      for (let f = 1; f < 9; f++) { const q = f / 9, px = (1 - q) * (1 - q) * tx + 2 * (1 - q) * q * mx + q * q * ex, py = (1 - q) * (1 - q) * ty + 2 * (1 - q) * q * my + q * q * ey, fl = 7 * (1 - q * .6); c.lineWidth = 1.6; line(c, px, py, px + Math.cos(a + 1.2) * fl, py + Math.sin(a + 1.2) * fl * .7 + 2); line(c, px, py, px + Math.cos(a - 1.2) * fl, py + Math.sin(a - 1.2) * fl * .7 + 2); }
    }
    c.fillStyle = '#6f4e37'; circ(c, tx - 2.5, ty + 3, 2.6); circ(c, tx + 2.5, ty + 4, 2.6); circ(c, tx, ty + 6, 2.6); c.fillStyle = 'rgba(255,255,255,.25)'; circ(c, tx - 3.2, ty + 2.2, .8);
  } }));
  // seta de agua (piscina infantil): tronco, sombrero con lunares y cortina de agua que cae alrededor
  const st = POOL.seta;
  o.push({ id: 'seta', ys: st.y + 2, draw(c, t) {
    c.fillStyle = 'rgba(0,60,100,.18)'; ell(c, st.x + 4, st.y + 1, 24, 8);
    for (let k = 0; k < 2; k++) { const q = ((t * 1.2 + k * .5) % 1); c.strokeStyle = `rgba(255,255,255,${.7 * (1 - q)})`; c.lineWidth = .9; c.beginPath(); c.ellipse(st.x, st.y, 20 + q * 10, 6 + q * 3.5, 0, 0, TAU); c.stroke(); } // ondas donde cae el agua
    const g = c.createLinearGradient(st.x - 4, 0, st.x + 4, 0); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#e0a93a'); c.fillStyle = g; rr(c, st.x - 4, st.y - 42, 8, 42, 3);
    const cg = c.createLinearGradient(0, st.y - 46, 0, st.y + 2); cg.addColorStop(0, 'rgba(230,248,255,.55)'); cg.addColorStop(1, 'rgba(230,248,255,.05)');
    c.fillStyle = cg; poly(c, [st.x - 22, st.y - 41, st.x + 22, st.y - 41, st.x + 23, st.y - 1, st.x - 23, st.y - 1]); // cortina de agua
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = ((t * 1.7 + i * .37) % 1); c.fillStyle = 'rgba(255,255,255,.9)'; circ(c, st.x + Math.cos(a) * 21.5, st.y - 41 + q * 41 + Math.sin(a) * 6 * q, .9); }
    const hg = c.createLinearGradient(st.x - 22, st.y - 56, st.x + 22, st.y - 40); hg.addColorStop(0, '#ff6b6b'); hg.addColorStop(1, '#b5171f');
    c.fillStyle = hg; c.beginPath(); c.ellipse(st.x, st.y - 42, 23, 13, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#9d0208'; c.beginPath(); c.ellipse(st.x, st.y - 42, 23, 3.2, 0, 0, Math.PI); c.fill(); // canto del sombrero
    c.fillStyle = '#fff'; [[-12, -47, 2.6], [1, -51, 2.2], [11, -46, 2.4], [-3, -44.5, 1.5], [17, -43.5, 1.3]].forEach(([dx, dy, r]) => ell(c, st.x + dx, st.y + dy, r * 1.2, r));
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(st.x - 8, st.y - 50, 8, 3, -.3, 0, TAU); c.fill();
  } });
  // pelota de playa flotando en la infantil y flotador en la grande
  o.push({ id: 'pelota', ys: POOL.kid[1] + 40, draw(c, t) {
    const x = POOL.kid[0] + 170 + Math.sin(t * .3) * 14, y = POOL.kid[1] + 40 + Math.sin(t * 1.7) * 1.2;
    c.fillStyle = 'rgba(0,60,100,.18)'; ell(c, x + 2, y + 5, 8, 2.5);
    ['#e63946', '#fff', '#ffd166', '#fff', '#00bbf9', '#fff'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 6.5, k * Math.PI / 3 + t * .4, (k + 1) * Math.PI / 3 + t * .4); c.fill(); });
    c.fillStyle = 'rgba(255,255,255,.5)'; circ(c, x - 2, y - 2.5, 1.6);
  } });
  o.push({ id: 'aro', ys: POOL.big[1] + 30, draw(c, t) {
    const x = POOL.big[0] + 190 + Math.sin(t * .2) * 30, y = POOL.big[1] + 30 + Math.sin(t * 1.4) * 1.2;
    c.fillStyle = 'rgba(0,60,100,.18)'; ell(c, x + 2, y + 4, 12, 4);
    c.fillStyle = '#f15bb5'; c.beginPath(); c.ellipse(x, y, 11, 5.5, 0, 0, TAU); c.ellipse(x, y, 5, 2.4, 0, 0, TAU, true); c.fill('evenodd');
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(x - 3, y - 3, 5, 1.4, -.2, 0, TAU); c.fill();
  } });
  // gente nadando en la grande y niños chapoteando en la infantil
  const [bx, by, bw] = POOL.big;
  [[by + 50, 0, 14], [by + 120, 2.5, 11], [by + 185, 5, 9]].forEach(([yy, ph, sp], i) => o.push({ id: 'nada' + i, ys: yy, draw(c, t) {
    const L = 2 * (bw - 120), d = ((t * sp + ph * 40) % L), go = d < L / 2, x = bx + 60 + (go ? d : L - d);
    drawSwimmer(c, x, yy, looks[i], t, true, go ? 'right' : 'left');
  } }));
  [[st.x - 40, st.y + 30, 0], [st.x + 46, st.y - 20, 1.7]].forEach(([x0, y0, ph], i) => o.push({ id: 'chapotea' + i, ys: y0, draw(c, t) {
    const x = x0 + Math.sin(t * .5 + ph) * 18, y = y0 + Math.cos(t * .4 + ph) * 8;
    drawWading(c, x, y, looks[2 + i], t, true, Math.cos(t * .5 + ph) > 0 ? 'right' : 'left');
  } }));
  barObjs(o); // chiringuito con barra y terraza (abajo a la izquierda)
  wsObjs(o); // torre de los toboganes de agua y su piscina de caída
}
/* ---------- TOBOGANES DE AGUA (piscinas, parte 2) ----------
   Torre arriba a la derecha de la zona de piscinas, con 3 toboganes que caen a su piscina:
   pequeño (2,6 m), de tubo en espiral (5 m) y alto y rápido (7 m). Hay que estar duchado.
   1) ¿Con quién vas? (solo, Papá, Mamá o los dos)  2) ¿A qué tobogán?  3) Escena de lado:
   cola por la escalera de la torre (10 s a 1 min, Adrian solo espera y avanza cuando se tira el de delante).
   Orden de la familia: con los dos → Papá, Adrian, Mamá; con uno → Adrian y luego ese papá o mamá.
   Arriba, semáforo: rojo mientras baja el de delante; verde → el monitor dice "Ya puedes" y Adrian TOCA para tirarse.
   Cae al agua (salpicadura), sale nadando por la escalerilla, "Tobogán se acabó" y "¿Otra vez o se acabó?".
   Toda la escena se dibuja en unidades (1 m ≈ 26) con el suelo en y = 0. */
POOL.slide = [650, 112, 150, 92]; // piscina de caída de los toboganes (no se nada en ella)
const WSLIDES = {
  peque: { id: 'peque', name: 'Tobogán pequeño', btn: 'Pequeño', H: 68, span: 92, dur: 2.2, col: '#ffd166', dark: '#d9a400' },
  tubo: { id: 'tubo', name: 'Tobogán de tubo', btn: 'De tubo', H: 130, span: 96, dur: 4.2, col: '#52b788', dark: '#2d6a4f', tube: true },
  alto: { id: 'alto', name: 'Tobogán alto', btn: 'Alto y rápido', H: 182, span: 165, dur: 2.6, col: '#e63946', dark: '#a4161a', waves: true },
};
// medidas de la escena: cola en el suelo (x 0..50), torre (50..96), tobogán, piscina y zona de salida
function wsGeo(sl) {
  const x0 = 50, TW = 46, H = sl.H, nF = Math.max(2, Math.round(H / 22)), rise = H / nF;
  const pts = [{ x: -600, y: 0 }, { x: x0 + 3, y: 0 }]; // suelo (la fila) y pie de la escalera
  for (let i = 0; i < nF; i++) pts.push({ x: i % 2 ? x0 + 3 : x0 + TW - 3, y: -(i + 1) * rise });
  pts.push({ x: x0 + TW - 6, y: -H });
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const Ltot = cum[cum.length - 1];
  const at = d => { // d = distancia desde arriba (0 = en el borde, listo para tirarse)
    const s = clamp(Ltot - d, 0, Ltot); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i];
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), face: b.x > a.x + .1 ? 'right' : b.x < a.x - .1 ? 'left' : 'up' };
  };
  const L = { x: x0 + TW, y: -H }, px = x0 + TW + sl.span - 10, E = { x: px + 4, y: -6 };
  let P;
  if (sl.tube) { // espiral: 2,25 vueltas bajando, luego tramo recto hasta el agua
    const R = 22, cx = L.x + R, yEnd = -30, turns = 2.25;
    P = q => {
      if (q < .75) { const k = q / .75, th = k * turns * TAU; return { x: cx - R * Math.cos(th), y: lerp(L.y, yEnd, k) }; }
      const k = (q - .75) / .25, sx = cx - R * Math.cos(turns * TAU); return { x: lerp(sx, E.x, k), y: lerp(yEnd, E.y, smooth(k)) };
    };
  } else P = q => {
    if (q > .9) return { x: E.x + 10 * (q - .9) / .1, y: E.y };
    const k = q / .9; let y = sl.waves ? lerp(L.y, E.y, 1 - Math.pow(1 - k, 1.7)) - 9 * Math.sin(k * Math.PI * 3) * Math.sin(k * Math.PI) * (1 - k) : lerp(L.y, E.y, smooth(k));
    return { x: lerp(L.x, E.x, k), y };
  };
  const PW = 116; // piscina de caída (el doble que antes)
  return { x0, TW, H, nF, rise, pts, at, Ltot, Lst: Ltot - cum[1], L, P, px, PW, PD: 34, wy: 5, deckX: px + PW + 2, wu: px + PW + 36, hu: H + 60 };
}
const WS_SP = 22; // separación entre personas en la fila del suelo (sin taparse)
const WS_CLIMB = 40; // velocidad al subir la escalera (de uno en uno)
// dibujo pequeño de cada tobogán para los botones de la ventana
function wsIcon(sl) {
  const top = sl.id === 'alto' ? 8 : sl.id === 'tubo' ? 18 : 32;
  const ch = sl.tube ? `<path d="M28 ${top} C46 ${top} 46 ${top + 9} 30 ${top + 9} C14 ${top + 9} 14 ${top + 18} 30 ${top + 18} C46 ${top + 18} 46 ${top + 27} 34 ${top + 27} Q50 ${top + 34} 70 50" stroke="${sl.dark}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M28 ${top} C46 ${top} 46 ${top + 9} 30 ${top + 9} C14 ${top + 9} 14 ${top + 18} 30 ${top + 18} C46 ${top + 18} 46 ${top + 27} 34 ${top + 27} Q50 ${top + 34} 70 50" stroke="${sl.col}" stroke-width="6" fill="none" stroke-linecap="round"/>`
    : sl.waves ? `<path d="M28 ${top} C40 ${top} 42 24 50 30 S60 40 66 42 L76 50" stroke="${sl.dark}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M28 ${top} C40 ${top} 42 24 50 30 S60 40 66 42 L76 50" stroke="${sl.col}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<path d="M28 ${top} Q52 ${top} 62 48 L74 50" stroke="${sl.dark}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M28 ${top} Q52 ${top} 62 48 L74 50" stroke="${sl.col}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 92 62" width="92" height="62" style="flex:none;background:#dff3ff;border-radius:10px">
    <rect x="0" y="54" width="92" height="8" fill="#e7dcc8"/><rect x="62" y="50" width="28" height="8" fill="#4fb6e3"/>
    <line x1="8" y1="${top}" x2="8" y2="56" stroke="#457b9d" stroke-width="2.5"/><line x1="28" y1="${top}" x2="28" y2="56" stroke="#457b9d" stroke-width="2.5"/>
    <polyline points="${Array.from({ length: Math.round((56 - top) / 9) + 1 }, (_, i) => `${i % 2 ? 26 : 10},${56 - i * 9}`).join(' ')}" stroke="#adb5bd" stroke-width="1.6" fill="none"/>
    <rect x="6" y="${top - 2}" width="24" height="3" fill="#3b6787"/><polygon points="4,${top - 3} 32,${top - 3} 18,${top - 11}" fill="${sl.col}"/>${ch}</svg>`;
}
// empieza: ducha hecha → ¿con quién? → ¿qué tobogán? → escena
function waterSlideStart() {
  if (!S.showered) { say('socorrista', 'Antes de bañarse hay que ducharse.'); return; }
  whoPanel('🌊', '¿Con quién vas a los toboganes?', ['solo', 'papa', 'mama', 'ambos'], id => {
    const who = id === 'ambos' ? ['papa', 'mama'] : id === 'solo' ? [] : [id];
    choicePanel('🌊', '¿A qué tobogán quieres tirarte?', Object.values(WSLIDES).map(sl => ({ id: sl.id, label: sl.btn, icon: wsIcon(sl), say: sl.name, style: `background:${sl.col};box-shadow:0 4px 0 ${sl.dark};color:${sl.id === 'peque' ? '#333' : '#fff'}` })),
      sid => wsPlay(WSLIDES[sid], who), { voice: '¿A qué tobogán quieres tirarte? Pequeño, de tubo o alto y rápido.' });
  });
}
// vuelve a la zona de piscinas junto a la torre; los papás que han venido vuelven andando a su tumbona
function wsBack(who) { S.poolWith = null; PA.lying = !who.includes('papa'); MA.lying = !who.includes('mama'); backInRoom('toboganes'); poolParents(); }
// pregunta del final
function wsAgain(sl, who) {
  choicePanel('🌊', '¿Otra vez o se acabó?', [{ id: 'otra', label: '🔁 Otra vez', cls: 'orange', say: 'Otra vez' }, { id: 'fin', label: '✅ Se acabó', say: 'Se acabó' }],
    id => { if (id === 'otra') wsPlay(sl, who); else wsBack(who); }, { noCancel: true });
}
// dibujo de la torre: postes, escalera en zigzag con barandillas, plataforma con tejadillo, semáforo
function wsTowerBack(c, g, sl, green) {
  const { x0, TW, H, pts } = g, MET = '#457b9d', MET2 = '#3b6787', HI = '#8ec5e6';
  const tube = (x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w; line(c, x1, y1, x2, y2); if (hi) { c.strokeStyle = hi; c.lineWidth = w * .3; line(c, x1 - w * .22, y1, x2 - w * .22, y2); } };
  c.fillStyle = SHADOW; ell(c, x0 + TW / 2 + 6, 2, TW / 2 + 12, 3.5);
  [x0 + TW - 1, x0 + 1].forEach((px, i) => { tube(px + 6, -3, px + 6, -H - 44, 2.4, MET2); }); // postes del fondo
  for (let y = -26; y > -H; y -= 26) { c.strokeStyle = 'rgba(59,103,135,.5)'; c.lineWidth = 1; line(c, x0 + 7, y, x0 + TW + 5, y - 26 < -H ? -H : y - 26); } // aspas
  // escalera: tramos con peldaños, barandilla y descansillos
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]; if (Math.abs(b.y - a.y) < .5) continue;
    c.strokeStyle = '#6c757d'; c.lineWidth = 2; line(c, a.x, a.y + 1.5, b.x, b.y + 1.5); // zanca
    const n = Math.max(2, Math.round(Math.abs(b.y - a.y) / 4.5)); c.strokeStyle = '#ced4da'; c.lineWidth = 1.4;
    for (let k = 1; k <= n; k++) { const q = k / n, sx = lerp(a.x, b.x, q), sy = lerp(a.y, b.y, q); line(c, sx - 2, sy, sx + 2, sy); }
    c.fillStyle = MET2; c.fillRect(Math.min(a.x, b.x) - 3, b.y - 1, 6, 2.5); // descansillo
  }
  [x0 + 1, x0 + TW - 1].forEach(px => { tube(px, 0, px, -H - 44, 3, MET, HI); c.fillStyle = '#6c757d'; ell(c, px, 0, 4, 1.4); }); // postes de delante
  // plataforma de arriba, barandilla y tejadillo de lona
  c.fillStyle = MET2; rr(c, x0 - 3, -H, TW + 6, 4, 1); c.fillStyle = HI; c.fillRect(x0 - 3, -H, TW + 6, 1);
  c.strokeStyle = MET; c.lineWidth = 1.4; line(c, x0 - 2, -H - 12, x0 + TW - 8, -H - 12); [x0 - 2, x0 + 12, x0 + 26].forEach(px => line(c, px, -H, px, -H - 12));
  c.fillStyle = sl.dark; poly(c, [x0 - 8, -H - 43, x0 + TW + 8, -H - 43, x0 + TW / 2, -H - 56]); c.fillStyle = sl.col; poly(c, [x0 - 6, -H - 44, x0 + TW + 6, -H - 44, x0 + TW / 2, -H - 55]); // tejadillo alto: el monitor cabe debajo
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? sl.col : '#fff'; c.beginPath(); c.arc(x0 - 6 + (i + .5) * (TW + 12) / 6, -H - 44, (TW + 12) / 12, 0, Math.PI); c.fill(); } // flecos
  // semáforo junto a la salida
  const sx = g.L.x + 4, sy = -H - 24; c.fillStyle = '#6c757d'; c.fillRect(sx - .8, sy + 8, 1.6, 20);
  c.fillStyle = '#212529'; rr(c, sx - 4, sy - 6, 8, 15, 2);
  c.fillStyle = green ? '#3a1010' : '#ff3b30'; circ(c, sx, sy - 2, 2.6); c.fillStyle = green ? '#34e07a' : '#0f3a1f'; circ(c, sx, sy + 5, 2.6);
  if (!green) { c.fillStyle = 'rgba(255,59,48,.35)'; circ(c, sx, sy - 2, 5); } else { c.fillStyle = 'rgba(52,224,122,.35)'; circ(c, sx, sy + 5, 5); }
}
function wsTowerFront(c, g) { // barandilla de delante de cada tramo (tapa un poco a la gente)
  for (let i = 1; i < g.pts.length - 1; i++) { const a = g.pts[i], b = g.pts[i + 1]; if (Math.abs(b.y - a.y) < .5) continue; c.strokeStyle = 'rgba(69,123,157,.9)'; c.lineWidth = 1.2; line(c, a.x, a.y - 11, b.x, b.y - 11); }
  c.strokeStyle = '#457b9d'; c.lineWidth = 1.4; line(c, g.x0 + 3, -11, g.x0 + 3, 0);
}
// el tobogán: canal con agua que corre, patas; o tubo con anillos y ventanitas
const WS_WIN = [[.1, .16], [.27, .33], [.43, .49], [.6, .66]];
function wsSlideDraw(c, g, sl, t, front) {
  const path = (q0, q1, n = 60) => { c.beginPath(); for (let i = 0; i <= n; i++) { const p = g.P(lerp(q0, q1, i / n)); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } };
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (!front) {
    for (let q = .08; q < .9; q += sl.tube ? .09 : .14) { const p = g.P(q); c.strokeStyle = '#8d99a6'; c.lineWidth = 2; line(c, p.x, p.y + 4, p.x, 0); c.fillStyle = '#6c757d'; ell(c, p.x, 0, 2.5, 1); } // patas
    if (!sl.tube) { path(0, 1); c.strokeStyle = sl.dark; c.lineWidth = 8; c.stroke(); c.save(); c.translate(0, -1.2); c.strokeStyle = sl.col; c.lineWidth = 6; c.stroke(); c.restore(); }
    else { path(.75, 1); c.strokeStyle = sl.dark; c.lineWidth = 8; c.stroke(); c.save(); c.translate(0, -1.2); c.strokeStyle = sl.col; c.lineWidth = 6; c.stroke(); c.restore(); }
    // agua que baja por el canal
    path(sl.tube ? .75 : 0, 1); c.save(); c.translate(0, -2.4); c.setLineDash([5, 9]); c.lineDashOffset = -t * 70; c.strokeStyle = 'rgba(220,245,255,.85)'; c.lineWidth = 1.2; c.stroke(); c.setLineDash([]); c.restore();
    return;
  }
  // lo que tapa al que baja: el lateral del canal y, si es de tubo, el tubo (con ventanitas)
  path(sl.tube ? .75 : 0, 1); c.save(); c.translate(0, -3); c.strokeStyle = sl.col; c.lineWidth = 3.4; c.stroke(); c.translate(0, -1.6); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .8; c.stroke(); c.restore();
  if (!sl.tube) return;
  c.save(); c.translate(0, -6); c.lineCap = 'butt';
  const cuts = [0, ...WS_WIN.flat(), .78];
  for (let i = 0; i < cuts.length - 1; i++) {
    path(cuts[i], cuts[i + 1], 24);
    if (i % 2 === 0) { c.strokeStyle = sl.dark; c.lineWidth = 17; c.stroke(); c.strokeStyle = sl.col; c.lineWidth = 15; c.stroke(); c.save(); c.translate(-1, -4.5); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2.4; c.stroke(); c.restore(); }
    else { c.strokeStyle = 'rgba(200,245,225,.3)'; c.lineWidth = 15; c.stroke(); c.save(); c.translate(0, -4.5); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.stroke(); c.restore(); }
  }
  for (let q = .03; q < .76; q += .035) { if (WS_WIN.some(([a, b]) => q > a - .01 && q < b + .01)) continue; const p = g.P(q); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = .8; line(c, p.x - 7.5, p.y, p.x + 7.5, p.y); } // anillos
  c.restore();
}
// piscina de caída vista de lado: paredes de gresite, agua con superficie que ondula y escalerilla a la derecha
function wsPoolBack(c, g) { const { px, PW, PD } = g; c.fillStyle = '#d6eef5'; c.fillRect(px, 0, PW, PD); c.fillStyle = '#e7dcc8'; c.fillRect(px - 4, -2, 4, PD + 2); c.fillRect(px + PW, -2, 4, PD + 2); }
function wsPoolFront(c, g, t) {
  const { px, PW, wy, PD } = g;
  c.fillStyle = 'rgba(60,170,225,.72)'; c.beginPath(); c.moveTo(px, PD); for (let x = 0; x <= PW; x += 3) c.lineTo(px + x, wy + Math.sin(x * .3 + t * 4) * .8); c.lineTo(px + PW, PD); c.fill();
  c.fillStyle = 'rgba(0,80,140,.18)'; c.fillRect(px, PD - 8, PW, 8); // más hondo, más oscuro
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = .8; c.beginPath(); for (let x = 0; x <= PW; x += 3) { const yy = wy + Math.sin(x * .3 + t * 4) * .8; if (x) c.lineTo(px + x, yy); else c.moveTo(px + x, yy); } c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = .5; for (let x = px + 6; x < px + PW; x += 6) line(c, x, wy + 3, x, PD); for (let y = wy + 6; y < PD; y += 6) line(c, px, y, px + PW, y); // gresite
  c.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 4; k++) { const x = px + ((t * 9 + k * 31) % PW); ell(c, x, wy + 9 + k * 5, 6, .8); } // reflejos de luz bajo el agua
  c.fillStyle = '#f6f1e7'; c.fillRect(px - 5, -2, 5, 3); c.fillRect(px + PW, -2, 18, 3); // bordes
  c.strokeStyle = '#8d99a6'; c.lineWidth = 1.4; c.lineCap = 'round'; [px + PW - 7, px + PW - 2].forEach(lx => { c.beginPath(); c.moveTo(lx, 14); c.lineTo(lx, -4); c.quadraticCurveTo(lx, -8, lx + 4, -8); c.stroke(); }); // escalerilla
  c.fillStyle = '#fff'; rr(c, px + PW / 2 - 15, -12, 30, 8, 2); text(c, 'ZONA DE CAÍDA', px + PW / 2, -8, 3.4, '#0077b6');
}
// dónde está una persona de la escena (para que la cámara siga a Adrian)
function wsPos(g, sl, p) {
  if (p.ph === 'queue') return p.climb ? g.at(p.d) : { x: p.x, y: 0 };
  if (p.ph === 'go') return g.L;
  if (p.ph === 'slide') return g.P(Math.min(1, Math.pow(p.t / sl.dur, sl.tube ? 1 : 1.4)));
  if (p.ph === 'splash') return { x: g.P(1).x + 6, y: g.wy };
  if (p.ph === 'swim') return { x: lerp(g.P(1).x + 6, g.px + g.PW - 10, clamp(p.t / p.swimT, 0, 1)), y: g.wy };
  if (p.ph === 'climb') return { x: g.px + g.PW - 4, y: 0 };
  return { x: lerp(g.px + g.PW - 4, p.ox, clamp(p.t / .8, 0, 1)), y: 0 };
}
// una persona de la escena según su fase
function wsDrawPerson(c, g, sl, p, t) {
  const L = p.L;
  if (p.ph === 'queue') {
    if (!p.climb) { drawPerson(c, p.x, 0, L, t, p.mv, 'right'); return; } // esperando en la fila del suelo
    const q = g.at(p.d); drawPerson(c, q.x, q.y, L, t, p.d > .5, p.d > .5 ? q.face : 'right'); return; // subiendo (solo uno en la escalera)
  }
  if (p.ph === 'go') { const k = smooth(clamp(p.t / .5, 0, 1)); drawSideSeated(c, lerp(g.L.x - 6, g.L.x + 1, k), g.L.y - 1.5, L, L.s, { kick: 1, hand: { x: 1, y: -9 } }); return; }
  if (p.ph === 'slide') {
    const q = Math.min(1, Math.pow(p.t / sl.dur, sl.tube ? 1 : 1.4)), a = g.P(q), b = g.P(Math.min(1, q + .01)), dx = b.x - a.x, dy = b.y - a.y, left = dx < -.01;
    c.save(); c.translate(a.x, a.y - 1.5); if (left) c.scale(-1, 1); c.rotate(Math.atan2(dy, Math.abs(dx) || .01) * .8);
    drawSideSeated(c, 0, 0, L, L.s, { kick: 1, lean: -1.0, hand: { x: -4, y: -20 } }); c.restore();
    if (!sl.tube && q > .1 && q < .85 && p.me) outlinedText(c, '¡Yujuuu!', a.x, a.y - 30, 7, '#fff', '#e76f51');
    for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(220,245,255,.9)'; circ(c, a.x - (left ? -1 : 1) * (4 + k * 3), a.y - 3 - ((t * 9 + k) % 1) * 3, .7); } // agua que salpica al bajar
    return;
  }
  if (p.ph === 'splash') { const k = p.t / .6; if (k > .5) drawSwimmer(c, g.P(1).x + 6, g.wy + 5 * L.s, L, t, false, 'right'); return; }
  if (p.ph === 'swim') { const x = lerp(g.P(1).x + 6, g.px + g.PW - 10, clamp(p.t / p.swimT, 0, 1)); drawSwimmer(c, x, g.wy + 5 * L.s, L, t, true, 'right'); return; }
  if (p.ph === 'climb') { const k = smooth(clamp(p.t / .9, 0, 1)); drawPerson(c, g.px + g.PW - 4, lerp(g.wy + 14, 0, k), L, t, true, 'up'); return; }
  if (p.ph === 'out') { const x = lerp(g.px + g.PW - 4, p.ox, clamp(p.t / .8, 0, 1)); drawPerson(c, x, 0, L, t, p.t < .8, p.t < .8 ? 'right' : 'left'); }
}
// monitor de la torre: de pie en la plataforma, detrás de la barandilla, con silbato; en verde señala el tobogán
const WS_MON = { s: 1.05, skin: '#c68863', hair: '#1b1b1b', shirt: '#ffd166', pants: '#1d3557', style: 'cap', cap: '#e63946', ph: 2 };
function wsMonitor(c, g, t, green) {
  const x = g.x0 + 10, y = -g.H, breathe = Math.sin(t * 2) * .4;
  const hx = green ? 13 : 9, hy = green ? -38 + Math.sin(t * 6) * 1.5 : -15 + breathe; // en verde, brazo arriba señalando el tobogán (sin tapar al que va a tirarse)
  drawPersonArm(c, x, y, WS_MON, WS_MON.s, t, 1, hx, hy, 'right');
  c.strokeStyle = '#e63946'; c.lineWidth = .5; line(c, x - 2, y - 30 * WS_MON.s, x + 1.5, y - 24 * WS_MON.s); // cordón del silbato
  c.fillStyle = '#c0c4c8'; rr(c, x + .5, y - 24.5 * WS_MON.s, 3, 1.8, .6);
  c.fillStyle = '#1d3557'; c.fillRect(x - 6 * WS_MON.s, y - 21 * WS_MON.s, 12 * WS_MON.s, 2.2); text(c, 'MONITOR', x, y - 19.9 * WS_MON.s, 1.6, '#fff'); // cinta con su nombre
  const MET = '#457b9d'; c.strokeStyle = MET; c.lineWidth = 1.4; c.lineCap = 'round'; line(c, g.x0 - 2, y - 12, g.x0 + g.TW - 8, y - 12); [g.x0 - 2, g.x0 + 12, g.x0 + 26].forEach(px => line(c, px, y, px, y - 12)); // barandilla por delante
}
function wsPlay(sl, who) {
  const g = wsGeo(sl), period = sl.dur + 2;
  const fam = who.length === 2 ? [['papa', PAPA], ['adrian', ADRIAN], ['mama', MAMA]] : [['adrian', ADRIAN], ...who.map(w => [w, w === 'papa' ? PAPA : MAMA])];
  const climbT = g.Lst / WS_CLIMB, cycle = climbT + 1.6, waitS = rint(10, 60); // cada uno: subir la escalera y tirarse
  const k = clamp(Math.round(waitS / cycle) - (who.length === 2 ? 1 : 0), 1, 6); // niños delante, según los segundos de espera
  const queue = []; // la cola: 0 = el primero (arriba)
  for (let i = 0; i < k; i++) queue.push({ L: Object.assign(randLook(true), { trunks: pick(['#264653', '#9b5de5', '#00bbf9', '#f15bb5', '#2a9d8f', '#ffb703']) }) });
  fam.forEach(([id, L]) => queue.push({ L, fam: id, me: id === 'adrian' }));
  for (let i = 0; i < 2; i++) queue.push({ L: Object.assign(randLook(true), { trunks: pick(['#264653', '#9b5de5', '#00bbf9', '#f15bb5']) }) });
  queue.forEach(p => { if (!p.fam) { p.L.shirt = p.L.skin; p.L.pants = p.L.skin; } p.ph = 'queue'; p.t = 0; });
  const slotX = i => g.x0 - 12 - (i - 1) * WS_SP; // sitio de cada uno en la fila del suelo (1 = el primero)
  const startClimb = p => { p.climb = true; p.d = g.Lst + Math.max(0, g.x0 + 3 - p.x); }; // va al pie de la escalera y sube
  queue.forEach((p, i) => { p.x = slotX(Math.max(1, i)); p.mv = false; if (i === 0) { p.climb = true; p.d = 0; } }); // el primero ya está arriba
  const me = queue.find(p => p.me), out = [], parts2 = []; // out = los que ya bajan o han bajado
  let green = false, greenT = 0, T = 0, ended = false, said = false, idle = 0, hintOn = false, nextVoice = 10, endT = -1;
  const cam = Object.assign({}, wsPos(g, sl, me)); // la cámara sigue a Adrian
  if (who.length === 2) say('papa', 'Yo voy delante. Mamá va detrás de ti.');
  else if (who.length === 1) say(who[0], 'Tú primero. Yo voy detrás.');
  speak('Hay que esperar el turno.', 'mama');
  const deckSlot = id => g.deckX + 6 + ({ papa: 0, adrian: 16, mama: 32 }[id] || 0); // separados, sin taparse
  const goFront = () => { const p = queue.shift(); p.ph = 'go'; p.t = 0; out.push(p); green = false; if (queue[0]) startClimb(queue[0]); if (p.me) { idle = 0; hintOn = false; } };
  const famDone = () => fam.every(([id]) => { const p = out.find(q => q.fam === id); return p && p.ph === 'out' && p.t > .8; });
  enterScene({
    tap() { if (queue[0] === me && green && me.climb && me.d < 1) goFront(); },
    update(dt) {
      T += dt;
      queue.forEach((p, i) => {
        if (p.climb) { p.d = Math.max(0, p.d - WS_CLIMB * dt); return; }
        const tx = slotX(i), dx = tx - p.x; p.mv = Math.abs(dx) > .5; if (p.mv) p.x += Math.sign(dx) * Math.min(Math.abs(dx), 30 * dt); // la fila avanza andando
      });
      const busy = out.some(p => p.ph === 'go' || p.ph === 'slide');
      if (!green && !busy && queue.length && queue[0].climb && queue[0].d < 1) { greenT += dt; if (greenT > .8) { green = true; greenT = 0; tone(880, .12, { type: 'sine', vol: .12 }); tone(1320, .15, { type: 'sine', vol: .1, when: .12 });
        if (queue[0] === me) { say('socorrista', 'Ya puedes.'); speak('Toca para tirarte', 'mama'); hintOn = true; idle = 0; nextVoice = 10; } } }
      if (green && queue[0] && queue[0] !== me) { greenT += dt; if (greenT > (queue[0].fam ? .9 : .5)) { greenT = 0; goFront(); } }
      if (green && queue[0] === me) { idle += dt; if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; speak('Toca para tirarte', 'mama'); } else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; speak('Toca para tirarte', 'mama'); } }
      out.forEach(p => {
        p.t += dt;
        if (p.ph === 'go' && p.t > .5) { p.ph = 'slide'; p.t = 0; noise(sl.dur + .2, { f: 'bandpass', freq: 600, freqTo: 1800, q: 1, vol: p.fam ? .22 : .08, a: .2 }); if (sl.tube && p.fam) noise(sl.dur, { f: 'bandpass', freq: 300, freqTo: 700, q: .8, vol: .14, a: .3 }); }
        else if (p.ph === 'slide' && p.t > sl.dur) { p.ph = 'splash'; p.t = 0; if (p.fam) sfx.splash(1.3); else sfx.splash(.4); const e = g.P(1); for (let i = 0; i < 26; i++) parts2.push({ x: e.x + 6, y: g.wy, vx: rnd(-30, 45), vy: rnd(-70, -25), life: 1 }); }
        else if (p.ph === 'splash' && p.t > .6) { p.ph = 'swim'; p.t = 0; p.swimT = (g.px + g.PW - 10 - g.P(1).x - 6) / 32; }
        else if (p.ph === 'swim' && p.t > p.swimT) { p.ph = 'climb'; p.t = 0; }
        else if (p.ph === 'climb' && p.t > .9) { p.ph = 'out'; p.t = 0; p.ox = p.fam ? deckSlot(p.fam) : g.deckX + 60; }
        else if (p.ph === 'out' && !p.fam && p.t > 1.2) p.ph = 'gone';
      });
      for (let i = out.length - 1; i >= 0; i--) if (out[i].ph === 'gone') out.splice(i, 1);
      parts2.forEach(q => { q.vy += 160 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt * 1.2; }); for (let i = parts2.length - 1; i >= 0; i--) if (parts2[i].life <= 0 || parts2[i].y > g.wy + 2) parts2.splice(i, 1);
      if (!said && famDone()) { said = true; endT = T; say('adrian', 'Tobogán se acabó 🌊'); }
      const f = wsPos(g, sl, me); cam.x = lerp(cam.x, f.x, Math.min(1, dt * 3)); cam.y = lerp(cam.y, f.y, Math.min(1, dt * 3));
      if (said && !ended && T - endT > 2.2) { ended = true; leaveScene(); passTime(4); S.joy = clamp(S.joy + 8, 0, 100); wsBack(who); wsAgain(sl, who); }
    },
    draw(c, t) {
      const W = VW, H = VH, u = Math.max(fitCs(W, H, g.wu, g.hu, 165), Math.min(W, H) / 170); // tamaño mínimo para que se vea bien a Adrian
      const oy = Math.max(H * .8, H * .58 - (cam.y - 20) * u);
      const ox = g.wu * u + 20 < W ? W / 2 - g.wu / 2 * u : clamp(W / 2 - cam.x * u, W - (g.wu + 6) * u, 30 * u);
      kidsBg(c, W, H, oy, u, 0);
      c.save(); c.translate(ox, oy); c.scale(u, u);
      c.fillStyle = '#e7dcc8'; c.fillRect(-ox / u, -1, W / u + 10, 40); c.fillStyle = 'rgba(160,140,110,.25)'; for (let x = -ox / u; x < W / u; x += 13) c.fillRect(x, -1, .5, 40); // suelo de baldosa
      c.strokeStyle = '#adb5bd'; c.lineWidth = 1; line(c, -ox / u, -9, g.x0 - 4, -9); for (let x = g.x0 - 6; x > -ox / u; x -= 14) line(c, x, -9, x, 0); // vallas de la cola
      wsPoolBack(c, g);
      wsTowerBack(c, g, sl, green);
      wsSlideDraw(c, g, sl, t, false);
      queue.forEach(p => wsDrawPerson(c, g, sl, p, t));
      wsTowerFront(c, g);
      wsMonitor(c, g, t, green);
      out.forEach(p => { if (p.ph === 'go' || p.ph === 'slide') wsDrawPerson(c, g, sl, p, t); });
      wsSlideDraw(c, g, sl, t, true);
      out.forEach(p => { if (p.ph === 'splash' || p.ph === 'swim') wsDrawPerson(c, g, sl, p, t); });
      wsPoolFront(c, g, t);
      parts2.forEach(q => { c.fillStyle = `rgba(230,248,255,${q.life})`; circ(c, q.x, q.y, 1.1); });
      out.forEach(p => { if (p.ph === 'climb' || p.ph === 'out') wsDrawPerson(c, g, sl, p, t); });
      const mq = me.ph === 'queue' ? wsPos(g, sl, me) : null;
      c.restore();
      if (mq && queue[0] === me && green && hintOn) drawTapHint(c, ox + (mq.x + 20) * u, oy + (mq.y - 32) * u, Math.min(u, 2.2), t);
      if (mq) { c.fillStyle = '#ffd23f'; c.strokeStyle = '#7a4b00'; c.lineWidth = 1; const ax = ox + mq.x * u, ay = oy + (mq.y - 48 * ADRIAN.s) * u + Math.sin(t * 5) * 2; poly(c, [ax - 5, ay, ax + 5, ay, ax, ay + 7]); c.stroke(); } // flecha encima de Adrian
      const pos = queue.indexOf(me);
      sceneTitle(c, `🌊 ${sl.name}`, pos > 0 ? 'Hay que esperar el turno…' : pos === 0 ? (green ? '👆 Toca para tirarte' : 'Espera el semáforo verde…') : '');
      if (pos > 0) {
        const q0 = queue[0], left = Math.max(1, Math.ceil(pos * cycle - (q0 && q0.climb ? (g.Lst - Math.min(g.Lst, q0.d)) / WS_CLIMB : 0)));
        waitBox(c, W, pos, left);
      }
    }
  });
}
// lo que le falta al que está bajando (para el contador de la cola)
function busyLeft(out, sl) { const p = out.find(q => q.ph === 'go' || q.ph === 'slide'); return p ? (p.ph === 'go' ? 0 : Math.min(sl.dur, p.t)) : 0; }
// en la zona de piscinas (vista desde arriba): torre, 3 toboganes y su piscina de caída
function wsObjs(o) {
  const [sx, sy, sw, sh] = POOL.slide;
  o.push({ id: 'caida', block: [sx - 8, sy - 8, sw + 16, sh + 16], ys: sy - 10, draw(c, t) {
    drawPoolWater(c, POOL.slide, t, false);
    c.fillStyle = '#fff'; rr(c, sx + 40, sy - 7, 70, 7, 2); text(c, 'ZONA DE CAÍDA', sx + 75, sy - 3.5, 4.6, '#0077b6');
    [[sx + 30, sy + 26], [sx + 82, sy + 48], [sx + 128, sy + 30]].forEach(([x, y], i) => { const q = ((t * .5 + i * .33) % 1); c.strokeStyle = `rgba(255,255,255,${.8 * (1 - q)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, 4 + q * 14, 2 + q * 5, 0, 0, TAU); c.stroke(); }); // ondas donde caen
  } });
  o.push({ id: 'toboganes', label: '🌊 Toboganes', ask: '¿Ir a los toboganes?', hit: [800, -40, 88, 156], spot: { x: 804, y: 74 }, block: [820, 60, 58, 46], ys: 106, act: waterSlideStart, draw(c, t) {
    // tres toboganes desde la torre hasta la piscina de caída
    const lane = (col, dark, pts, w) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]); c.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); c.strokeStyle = SHADOW; c.lineWidth = w; c.save(); c.translate(8, 10); c.stroke(); c.restore(); c.strokeStyle = dark; c.lineWidth = w; c.stroke(); c.strokeStyle = col; c.lineWidth = w - 3; c.stroke(); c.setLineDash([4, 7]); c.lineDashOffset = -t * 40; c.strokeStyle = 'rgba(230,248,255,.85)'; c.lineWidth = 1.1; c.stroke(); c.setLineDash([]); };
    lane('#ffd166', '#d9a400', [826, 58, 800, 70, 790, 110, 770, 140], 8);
    c.strokeStyle = '#2d6a4f'; c.lineWidth = 13; c.beginPath(); c.arc(812, 34, 16, 0, TAU); c.stroke(); c.strokeStyle = '#52b788'; c.lineWidth = 10; c.stroke(); // espiral del tubo
    lane('#52b788', '#2d6a4f', [800, 40, 760, 60, 740, 90, 720, 130], 13);
    lane('#e63946', '#a4161a', [850, 0, 820, -10, 760, 80, 690, 150], 8);
    // torre: postes, plataformas a 3 alturas y tejadillos
    c.fillStyle = SHADOW; poly(c, [822, 106, 878, 106, 900, 126, 844, 126]);
    [824, 874].forEach(x => { c.fillStyle = '#3b6787'; c.fillRect(x - 2, -70, 4, 176); c.fillStyle = '#8ec5e6'; c.fillRect(x - 2, -70, 1.2, 176); });
    [[60, '#ffd166'], [10, '#52b788'], [-40, '#e63946']].forEach(([yy, col]) => { box3(c, 820, yy + 40, 58, 10, 5, '#457b9d', '#3b6787'); c.fillStyle = col; poly(c, [816, yy + 22, 882, yy + 22, 849, yy + 8]); });
    c.strokeStyle = '#ced4da'; c.lineWidth = 1.2; for (let y = 104; y > -40; y -= 6) line(c, 830 + ((104 - y) % 24 < 12 ? 0 : 30), y, 848 + ((104 - y) % 24 < 12 ? 0 : 30), y); // escalera
    // niños en la escalera esperando y uno bajando
    const L1 = S.poolLooks; if (L1) { [[836, 92], [866, 66], [836, 40]].forEach(([x, y], i) => drawPerson(c, x, y, Object.assign({}, L1[(i + 1) % 7], { s: L1[(i + 1) % 7].s * .8 }), t, false, i % 2 ? 'left' : 'right')); }
  } });
}

// crema solar al llegar: Mamá se la pone en los brazos y los hombros
function creamScene() {
  timedScene({
    title: '🧴 Crema solar', secs: 5, fit: [70, 62],
    update(dt, T) { if (cross(T - dt, T, .5)) noise(.25, { f: 'bandpass', freq: 900, vol: .18 }); if (cross(T - dt, T, 1.2) || cross(T - dt, T, 2.6) || cross(T - dt, T, 3.8)) sfx.rustle(); },
    draw(c, t, T, cs, W, H, y) {
      sky(c, { sky: ['#8ecae6', '#dff3ff'] }, false);
      const fl = y - 6 * cs; c.fillStyle = '#efe6d6'; c.fillRect(0, fl, W, H - fl); c.fillStyle = '#4fb6e3'; c.fillRect(0, fl - 3 * cs, W, 5 * cs); // borde de la piscina al fondo
      const ax = W / 2 + 7 * cs, mx = W / 2 - 10 * cs;
      drawPerson(c, ax, y, AT(ADRIAN, cs), t, false, 'left');
      const rub = Math.sin(T * 9) * 2.5, sh = -24 * ADRIAN.s / MAMA.s;
      drawPersonArm(c, mx, y, MAMA, MAMA.s * cs, t, 1, 16 + rub * .4, sh + 3 + rub, 'right');
      emoji(c, '🧴', mx - 12 * cs, y - 4 * cs, 9 * cs);
      const left = 1 - clamp((T - 1) / 3.5, 0, 1); // la crema se extiende y desaparece
      if (left > 0) { c.fillStyle = `rgba(255,255,255,${.9 * left})`; [[-6, -22], [5, -21], [-8, -16], [7, -15], [0, -24]].forEach(([dx, dy]) => circ(c, ax + dx * ADRIAN.s * cs, y + dy * ADRIAN.s * cs, 1.6 * cs)); }
    },
    end() { passTime(3); backInRoom('salida'); poolParents(); say('adrian', 'Crema solar se acabó 🧴'); say('mama', 'Nosotros estamos en las tumbonas. Antes de bañarse hay que ducharse.'); }
  });
}
// ducha antes de meterse en el agua
function poolShower(sh) {
  const drops = [];
  timedScene({
    title: '🚿 Ducha', secs: 4, fit: [50, 66],
    update(dt, T) { if (!this.w) this.w = loopNoise({ f: 'bandpass', freq: 2400, q: .5, vol: .09 }); if (Math.random() < dt * 40) drops.push({ x: rnd(-1, 1), y: 0, v: rnd(.8, 1.2) }); drops.forEach(d => d.y += d.v * dt * 1.6); for (let i = drops.length - 1; i >= 0; i--) if (drops[i].y > 1) drops.splice(i, 1); },
    draw(c, t, T, cs, W, H, y) {
      sky(c, { sky: ['#8ecae6', '#dff3ff'] }, false);
      const fl = y - 6 * cs, x = W / 2; c.fillStyle = '#efe6d6'; c.fillRect(0, fl, W, H - fl);
      c.fillStyle = '#ced4da'; c.fillRect(x - 16 * cs, y - 2 * cs, 32 * cs, 3 * cs);
      c.fillStyle = '#adb5bd'; c.fillRect(x + 12 * cs, fl - 58 * cs, 2 * cs, 58 * cs + 6 * cs); c.fillRect(x + 2 * cs, fl - 58 * cs, 12 * cs, 1.6 * cs); c.fillStyle = '#6c757d'; ell(c, x + 3 * cs, fl - 56 * cs, 4 * cs, 1.6 * cs);
      drawPerson(c, x, y - 1 * cs, AT(ADRIAN, cs), t, false, 'down');
      c.strokeStyle = 'rgba(80,170,230,.85)'; c.lineWidth = 1 * cs;
      drops.forEach(d => { const dx = x + 3 * cs + d.x * 8 * cs, dy = fl - 54 * cs + d.y * 54 * cs; line(c, dx, dy, dx, dy + 3 * cs); });
    },
    end() { S.showered = true; passTime(2); backInRoom(sh.id); poolParents(); say('adrian', 'Ducha se acabó 🚿'); }
  });
}

// persona sentada (de frente): (x, y) = cadera. o.arms: 'up' (agarrado arriba), 'side', 'front' (agarrado delante), 'wave' (saluda), 'dig' (pala)
// sentado de frente (estilo nuevo). (x, y) = cadera. o.arms: 'side', 'up', 'front', 'wave' o 'dig' (con pala); o.kick mueve los pies
function drawSeated(c, x, y, L, S2, t, o = {}) {
  const k = o.kick || 0, a = o.arms || 'side', C = clothes(L);
  c.save(); c.translate(x, y); c.scale(S2 * BODY, S2 * BODY); c.lineCap = 'round'; c.lineJoin = 'round';
  const m = c.getTransform(), kk = Math.hypot(m.a, m.b) / DPR, { hs, lw } = headSize(kk), fine = kk >= 1.2;
  // piernas hacia delante (muslo corto por la perspectiva) y pies
  [-1, 1].forEach(s => {
    const dark = s > 0, kx = s * 2.3, ky = 2.4, fx = s * (2.5 + k * 1.3), fy = 7.0 - k * 2.6, pc = dark ? shade(L.pants, -.18) : L.pants, sc = dark ? C.skD : C.skin;
    c.strokeStyle = C.legsBare || L.shorts ? sc : pc; c.lineWidth = 2.6; line(c, kx, ky, fx, fy - .4);
    c.strokeStyle = C.legsBare ? sc : pg(c, -4, 0, 4, 0, [[0, shade(pc, .18)], [1, shade(pc, -.12)]]); c.lineWidth = 3.8; line(c, s * 2.0, -.6, kx, ky);
    shoeFront(c, L, C, fx, fy - 1.6, dark, fine);
    c.fillStyle = C.legsBare ? sc : pg(c, kx - 2, ky - 2, kx + 2, ky + 2, [[0, shade(pc, .22)], [1, shade(pc, -.1)]]); ellR(c, kx, ky - .2, 2.05, 1.75); // rodilla hacia delante (muslo visto de frente)
  });
  c.translate(0, 17); // desde aquí, las medidas de una persona de pie (cadera en y = -17)
  frontHips(c, L, C); hairBack(c, L, hs);
  const T = (ox, oy) => [ox / BODY, oy / BODY - 17]; // de las medidas antiguas (cadera en 0) a las nuevas
  const knee = s => [s * 3.6, -15.2], tg = { side: [knee(-1), knee(1)], up: [T(-7.5, -22), T(7.5, -22)], front: [[-2.4, -19.6], [2.4, -19.6]], wave: [knee(-1), T(11 + Math.sin(t * 9) * 2.5, -23)] }; // manos apoyadas en las piernas
  let dig = null; if (a === 'dig') { const p = o.dig || 0; dig = T(9 + Math.sin(p) * 3, -4 + Math.cos(p) * 3); }
  const hands = [-1, 1].map((s, i) => { const sh = [s * 5.6, -24.2], w = a === 'dig' ? (i ? dig : knee(-1)) : (tg[a] || tg.side)[i], j = joint(sh[0], sh[1], w[0], w[1], 5.1, 5.0, s); return frontArm(c, C, s, sh, [j.jx, j.jy], [j.ex, j.ey], lw, false, fine); });
  frontTorso(c, L, C, false, fine);
  const f = o.face || 'down';
  if (f === 'left' || f === 'right') { c.save(); if (f === 'left') { PM = -1; c.scale(-1, 1); } headReal(c, L, 'right', hs, fine); PM = 1; c.restore(); }
  else headReal(c, L, f === 'up' ? 'up' : 'down', hs, fine);
  c.restore();
  if (dig) { // pala roja en la mano
    const h = hands[1], hx = h.x * BODY, hy = (h.y + 17) * BODY;
    c.save(); c.translate(x, y); c.scale(S2, S2); c.strokeStyle = '#e63946'; c.lineWidth = 1.1; line(c, hx, hy, hx + 3, hy + 7); c.fillStyle = '#e63946'; poly(c, [hx + 1, hy + 6, hx + 6, hy + 6, hx + 5, hy + 11, hx + 2, hy + 11]); c.restore();
  }
}

// fondo de las escenas: cielo, árboles, fachada del hotel a lo lejos, valla y césped con suelo de goma
function kidsBg(c, W, H, y, cs, rubber) {
  sky(c, { sky: ['#8ecae6', '#dff3ff'] }, false);
  // hotel al fondo: fachada con cornisa, ventanas con marco y reflejo, y balcones con barandilla
  const hx = W * .62, top = y - 120 * cs;
  c.fillStyle = '#f4ead6'; c.fillRect(hx, top, W - hx, 110 * cs);
  c.fillStyle = '#e6d8bd'; c.fillRect(hx, top, 4 * cs, 110 * cs); // sombra del canto
  c.fillStyle = '#d9c7a7'; c.fillRect(hx - 2 * cs, top - 5 * cs, W - hx + 4 * cs, 6 * cs); c.fillStyle = '#c4b190'; c.fillRect(hx - 2 * cs, top, W - hx + 4 * cs, 1.2 * cs); // cornisa
  for (let i = 0; W * .65 + i * 22 * cs < W; i++) for (let j = 0; j < 3; j++) {
    const wx = W * .65 + i * 22 * cs, wy = y - 110 * cs + j * 30 * cs;
    c.fillStyle = '#fff'; c.fillRect(wx - 1.2 * cs, wy - 1.2 * cs, 14.4 * cs, 18.4 * cs);
    c.fillStyle = '#9fd8f5'; c.fillRect(wx, wy, 12 * cs, 16 * cs);
    c.fillStyle = 'rgba(255,255,255,.45)'; poly(c, [wx, wy + 9 * cs, wx + 7 * cs, wy, wx + 10 * cs, wy, wx, wy + 13 * cs]); // reflejo
    c.fillStyle = '#d9c7a7'; c.fillRect(wx - 3 * cs, wy + 17 * cs, 18 * cs, 1.6 * cs); // suelo del balcón
    c.fillStyle = '#fff'; c.fillRect(wx - 3 * cs, wy + 11.5 * cs, 18 * cs, 1 * cs); for (let b = 0; b <= 6; b++) c.fillRect(wx - 3 * cs + b * 3 * cs - .3 * cs, wy + 11.5 * cs, .6 * cs, 5.5 * cs); // barandilla
  }
  // árboles con volumen: tronco con sombra y copa de tres tonos
  [[.08, 34], [.25, 28], [.48, 38]].forEach(([f, r]) => {
    const tx = W * f, R = r * cs, cy = y - 18 * cs - R;
    c.fillStyle = '#7a5230'; c.fillRect(tx - 2.5 * cs, cy, 5 * cs, y - 10 * cs - cy); c.fillStyle = '#5e3d22'; c.fillRect(tx + .5 * cs, cy, 2 * cs, y - 10 * cs - cy);
    c.fillStyle = '#4a8a3d'; circ(c, tx + R * .18, cy + R * .12, R);
    c.fillStyle = '#5a9e4b'; circ(c, tx - R * .14, cy - R * .08, R * .84);
    c.fillStyle = '#72b85c'; circ(c, tx - R * .32, cy - R * .34, R * .44);
  });
  // césped con franjas y matitas
  c.fillStyle = '#7cc46a'; c.fillRect(0, y - 10 * cs, W, H);
  c.fillStyle = '#76bd64'; for (let x = 0; x < W; x += 60 * cs) c.fillRect(x, y - 10 * cs, 30 * cs, H);
  c.strokeStyle = '#5fa64f'; c.lineWidth = .8 * cs; c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const gx = (i * 137.5 * cs) % W, gy = y - 4 * cs + ((i * 53) % 11) / 11 * (H - y + 4 * cs); line(c, gx, gy, gx - 1.2 * cs, gy - 3 * cs); line(c, gx, gy, gx + .2 * cs, gy - 3.6 * cs); line(c, gx, gy, gx + 1.5 * cs, gy - 2.8 * cs); }
  // valla de madera blanca: tablas con punta, dos travesaños y sombra
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, y - 10 * cs, W, 1.6 * cs);
  c.fillStyle = '#e9ecef'; c.fillRect(0, y - 20.5 * cs, W, 1.8 * cs); c.fillRect(0, y - 14.5 * cs, W, 1.8 * cs);
  for (let x = 0; x < W + 9 * cs; x += 9 * cs) { c.fillStyle = '#fff'; poly(c, [x - 1.1 * cs, y - 10 * cs, x + 1.1 * cs, y - 10 * cs, x + 1.1 * cs, y - 22 * cs, x, y - 23.6 * cs, x - 1.1 * cs, y - 22 * cs]); c.fillStyle = '#dee2e6'; c.fillRect(x + .5 * cs, y - 22 * cs, .6 * cs, 12 * cs); }
  // suelo de goma con motitas
  if (rubber > 0) {
    c.fillStyle = '#e07a5f'; rr(c, W / 2 - rubber * cs, y - 4 * cs, rubber * 2 * cs, 8 * cs, 3 * cs);
    c.fillStyle = '#c9654b'; rr(c, W / 2 - rubber * cs, y + 2 * cs, rubber * 2 * cs, 2 * cs, 1 * cs);
    for (let i = 0; i < rubber * 1.2; i++) { c.fillStyle = i % 2 ? '#f0a48c' : '#c45c43'; circ(c, W / 2 - rubber * cs + ((i * 41.3) % (rubber * 2)) * cs, y - 3 * cs + ((i * 7) % 5) * cs, .45 * cs); }
  }
}

// los 6 juegos del parque infantil: cada uno tiene su propia escena (ver kidsAct)
const KIDS_EQ = {
  // el columpio tiene su propia escena (swingPlay): se juega arrastrando el dedo
  columpio: { id: 'columpio', name: 'Columpio', emoji: '🎠', secs: 30, fit: [150, 86] },
  // el tobogán tiene su propia escena (slidePlay): se elige entre 3 toboganes y se juega tocando la pantalla
  tobogan: { id: 'tobogan', name: 'Tobogán', emoji: '🎢', secs: 30 },
  // la red tiene su propia escena (netPlay): se elige pirámide o pared y se sube tocando la pantalla (como la escalera del tobogán)
  red: { id: 'red', name: 'Red de cuerda', emoji: '🕸️', secs: 30 },
  // la tirolina tiene su propia escena (zipPlay): se elige baja o alta, se sube tocando y se tira tocando (como el tobogán)
  tirolina: { id: 'tirolina', name: 'Tirolina', emoji: '🚡', secs: 30 },
  // el balancín tiene su propia escena (seesawPlay): se elige Papá o Mamá y cada toque = Adrian se impulsa y sube
  balancin: { id: 'balancin', name: 'Balancín', emoji: '⚖️', secs: 30 },
  // el arenero tiene su propia escena (sandPlay): cada toque = una palada al cubo; lleno, un toque = castillo
  arenero: { id: 'arenero', name: 'Arenero', emoji: '🏖️', secs: 30 },
};

/* ---------- COLUMPIO (vista de lado, se juega con el dedo) ----------
   Arrastrar a la derecha → el columpio va a la derecha; a la izquierda → a la izquierda.
   Lento = columpio lento; rápido = más rápido y más alto. Si deja de mover el dedo, va frenando hasta pararse.
   30 s desde que mueve el dedo por primera vez. Al final llega un niño a esperar su turno. */

// brazo o pierna de dos trozos (hombro-codo-mano o cadera-rodilla-pie); bend = hacia qué lado se dobla
function limb2(c, ax, ay, bx, by, l1, l2, bend) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01;
  if (d > l1 + l2 - .01) { const k = (l1 + l2 - .01) / d; dx *= k; dy *= k; d = l1 + l2 - .01; }
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + bend * a;
  const jx = ax + Math.cos(b) * l1, jy = ay + Math.sin(b) * l1;
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(jx, jy); c.lineTo(ax + dx, ay + dy); c.stroke();
  return { x: ax + dx, y: ay + dy };
}
// el mismo muñeco de siempre (misma cabeza, ropa y tamaño), sentado y visto de lado mirando a la derecha.
// (x, y) = cadera. o.kick: 1 piernas estiradas hacia delante, -1 dobladas hacia atrás. o.hand: dónde se agarran las manos
function drawSideSeated(c, x, y, L, S2, o = {}) {
  const k = clamp(o.kick || 0, -1, 1), q = (k + 1) / 2, lean = o.lean != null ? o.lean : -.05 - .26 * k;
  const hand = o.hand || { x: 1, y: -11.5 }, C = clothes(L);
  c.save(); c.translate(x, y); c.scale(S2 * BODY, S2 * BODY); c.lineCap = 'round'; c.lineJoin = 'round';
  const m = c.getTransform(), kk = Math.hypot(m.a, m.b) / DPR, { hs, lw } = headSize(kk), fine = kk >= 1.2;
  const thA = lerp(.38, -.18, q), shA = thA + lerp(1.95, .12, q);
  const legJ = (ox, oy) => { const jx = ox + Math.cos(thA) * 7.65, jy = oy + Math.sin(thA) * 7.65; return { jx, jy, ex: jx + Math.cos(shA) * 7.65, ey: jy + Math.sin(shA) * 7.65 }; };
  const sh = { x: .4 * Math.cos(lean) + 8.4 * Math.sin(lean), y: .4 * Math.sin(lean) - 8.4 * Math.cos(lean) }, hx = hand.x / BODY, hy = hand.y / BODY;
  sideLeg(c, L, C, -.6, -.4, legJ(-.6, -.4), true, shA - Math.PI / 2); // pierna del otro lado (detrás)
  sideArm(c, C, sh, hx - .5, hy, 5.1, 5.0, lw, true);
  c.save(); c.rotate(lean); c.translate(0, 17); sideTorso(c, L, C, fine); headReal(c, L, 'right', hs, fine); c.restore();
  sideLeg(c, L, C, .3, .2, legJ(.3, .2), false, shA - Math.PI / 2);
  c.save(); c.rotate(lean); c.translate(0, 17); sideHips(c, L, C); c.restore();
  sideArm(c, C, sh, hx + .5, hy, 5.1, 5.0, lw, false);
  c.save(); c.rotate(lean); c.translate(0, 17); sideSleeve(c, L, C, fine); c.restore();
  c.restore();
}
// cadena con eslabones
function swingChain(c, x1, y1, x2, y2, u) {
  c.lineCap = 'round'; c.strokeStyle = '#6c757d'; c.lineWidth = 1.3 * u; line(c, x1, y1, x2, y2);
  c.setLineDash([1.5 * u, 1.1 * u]); c.strokeStyle = '#dee2e6'; c.lineWidth = .7 * u; line(c, x1, y1, x2, y2); c.setLineDash([]);
}
// un asiento colgando de (px, py), girado ang (positivo = hacia la derecha), con su niño (o vacío)
function swingSeat(c, u, px, py, gy, ang, L, kick) {
  const R = 42 * u, sx = px + Math.sin(ang) * R;
  c.fillStyle = 'rgba(0,0,0,.16)'; ell(c, sx, gy, 9 * u * (1 - Math.abs(ang) * .3), 2 * u); // sombra en el suelo
  c.save(); c.translate(px, py); c.rotate(-ang);
  c.fillStyle = '#343a40'; rr(c, -2 * u, -1.5 * u, 4 * u, 3.5 * u, 1 * u); // enganche
  swingChain(c, 0, 0, 0, R, u);
  c.fillStyle = '#212529'; rr(c, -4.6 * u, R - .6 * u, 9.2 * u, 2.6 * u, 1.2 * u); c.fillStyle = '#495057'; rr(c, -4 * u, R - .4 * u, 8 * u, .7 * u, .3 * u); // asiento de goma
  if (L) { const sc = L.s * u; drawSideSeated(c, 0, R - 1.4 * u, L, sc, { kick, hand: { x: 1.2, y: -15 } }); } // manos agarradas a la cadena, a la altura del hombro
  c.restore();
}
// estructura en A vista desde un lado, con la viga hacia el fondo y los asientos colgando
function swingFrameDraw(c, u, x0, y, t, near, far) {
  const NP = { x: x0 - 18 * u, y: y - 60 * u }, D = { x: 40 * u, y: -16 * u }, FP = { x: NP.x + D.x, y: NP.y + D.y };
  // suelo de goma (en perspectiva) con motitas
  c.fillStyle = '#c9654b'; poly(c, [NP.x - 50 * u, y + 6 * u, NP.x + 50 * u, y + 6 * u, NP.x + 50 * u + D.x, y + 2 * u + D.y, NP.x - 50 * u + D.x, y + 2 * u + D.y]);
  c.fillStyle = '#e07a5f'; poly(c, [NP.x - 50 * u, y + 4 * u, NP.x + 50 * u, y + 4 * u, NP.x + 50 * u + D.x, y + D.y, NP.x - 50 * u + D.x, y + D.y]);
  for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#f0a48c' : '#c45c43'; const a = (i * .618) % 1, b = (i * .371) % 1; circ(c, NP.x - 50 * u + a * 100 * u + b * D.x, y + 4 * u + b * (D.y - 4 * u), .45 * u); }
  const tube = (x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w * u; line(c, x1, y1, x2, y2); c.strokeStyle = hi; c.lineWidth = w * .3 * u; line(c, x1 - w * .22 * u, y1, x2 - w * .22 * u, y2); };
  const aFrame = (P, gy, col, hi) => {
    tube(P.x, P.y, P.x - 27 * u, gy, 3, col, hi); tube(P.x, P.y, P.x + 27 * u, gy, 3, col, hi);
    c.fillStyle = '#6c757d'; ell(c, P.x - 27 * u, gy, 3 * u, 1.2 * u); ell(c, P.x + 27 * u, gy, 3 * u, 1.2 * u); // anclajes
    c.fillStyle = col; rr(c, P.x - 4 * u, P.y - 3 * u, 8 * u, 6 * u, 2 * u); c.fillStyle = '#ced4da'; circ(c, P.x - 1.6 * u, P.y, .8 * u); circ(c, P.x + 1.6 * u, P.y, .8 * u); // pieza de unión con tornillos
  };
  aFrame(FP, y + D.y, '#3b6787', '#6d9cbd'); // la A del fondo, más oscura
  tube(NP.x, NP.y, FP.x, FP.y, 3.6, '#457b9d', '#8ec5e6'); // viga
  const S1 = { x: NP.x + D.x * .3, y: NP.y + D.y * .3 }, S2 = { x: NP.x + D.x * .72, y: NP.y + D.y * .72 };
  swingSeat(c, u, S2.x, S2.y, y + D.y * .72, far.ang, far.L, far.kick); // asiento del fondo
  aFrame(NP, y, '#457b9d', '#8ec5e6'); // la A de delante
  swingSeat(c, u, S1.x, S1.y, y + D.y * .3, near.ang, near.L, near.kick); // asiento de Adrian
}
// mano dibujada que enseña el gesto: arrastrar a un lado y a otro
function drawSwipeHint(c, x, y, u, t) {
  const p = Math.sin(t * 2.6), hx = x + p * 34 * u;
  c.fillStyle = 'rgba(255,255,255,.85)'; rr(c, x - 52 * u, y - 13 * u, 104 * u, 26 * u, 13 * u);
  c.fillStyle = '#e63946'; poly(c, [x - 48 * u, y, x - 41 * u, y - 5 * u, x - 41 * u, y + 5 * u]); poly(c, [x + 48 * u, y, x + 41 * u, y - 5 * u, x + 41 * u, y + 5 * u]);
  c.strokeStyle = 'rgba(230,57,70,.35)'; c.lineWidth = 1.6 * u; c.setLineDash([2 * u, 2 * u]); line(c, x - 38 * u, y, x + 38 * u, y); c.setLineDash([]);
  emoji(c, '👆', hx, y + 3 * u, 18 * u);
}
/* ---------- Cola del parque infantil (común a tobogán, red, tirolina, columpio y balancín) ----------
   Fila de niños de pie junto al juego, como en las atracciones. Espera de 10 a 60 s.
   Cada niño hace UN turno. Al acabar sale del juego, BAJA por debajo de la fila, va por abajo hasta la altura del final
   de la fila y, al azar, o se pone el último o se va por la izquierda (así nunca pasa por delante de los que esperan).
   La fila siempre se ve entera: si cabe, a la izquierda del juego; si no (pantalla en vertical), da la vuelta y sigue
   en una segunda fila delante del juego, en el césped. Contador arriba: "faltan N" y "⏳ s".
   Posiciones de la fila en "puestos" (0 = el primero, junto al juego). Los que andan, en unidades de pantalla / cs. */
function kidsLine(turnT, o = {}) {
  const per = o.per || 1; // niños por turno (balancín: 2)
  const turns = clamp(Math.round(rint(10, 60) / turnT), 1, o.max || 5); // turnos delante de Adrian (contando el que está jugando)
  const Q = { line: [], walk: [], est: turnT, tA: 0, shown: 999, lay: null };
  for (let i = 0; i < (turns - 1) * per; i++) Q.line.push({ L: randLook(true), p: i });
  Q.line.push({ me: true, L: ADRIAN, pair: o.pair || null, p: Q.line.length });
  Q.slots = () => { let s = 0; return Q.line.map(m => { const x = s; s += m.pair ? 2 : 1; return x; }); }; // Adrian con Papá o Mamá ocupa dos puestos
  Q.endSlot = () => { const sl = Q.slots(); return sl.length ? sl[sl.length - 1] + (Q.line[Q.line.length - 1].pair ? 2 : 1) : 0; };
  // dónde está el puesto p (en pantalla), según cómo se ha colocado la fila
  Q.pos = p => {
    const Ly = Q.lay; if (!Ly) return { x: 0, y: 0, back: false };
    const { fx, y, cs, sp, turn, x1, y2 } = Ly;
    if (!turn) return { x: fx - p * sp, y: y - Math.max(0, p) * 2.2 * cs * (17 * cs - sp) / (9 * cs), back: false };
    if (p <= 1) return { x: lerp(fx, x1, Math.max(0, p)), y: lerp(y, y2, Math.max(0, p)), back: false };
    return { x: x1 + (p - 1) * sp, y: y2, back: true }; // fila de delante: mirando hacia el juego
  };
  const toU = q => ({ x: (q.x - Q.lay.fx) / Q.lay.cs, y: (q.y - Q.lay.y) / Q.lay.cs }); // de pantalla a unidades
  // acaba un turno: los que han jugado salen del juego (desde = sitio en pantalla de cada uno); entran los siguientes o le toca a Adrian
  Q.next = (done = [], from = []) => {
    if (Q.tA > 1) Q.est = lerp(Q.est, Q.tA, .5); // aprende lo que dura de verdad un turno (para el contador)
    Q.tA = 0;
    done.forEach((L, i) => { const u = Q.lay && from[i] ? toU(from[i]) : { x: 2, y: 0 }; Q.walk.push({ L, x: u.x, y: u.y, st: 0, back: Math.random() < .5 }); });
    if (Q.line[0] && Q.line[0].me) { Q.line.shift(); return { me: true }; }
    const kids = []; while (kids.length < per && Q.line.length && !Q.line[0].me) kids.push(Q.line.shift().L);
    if (!kids.length && Q.line[0] && Q.line[0].me) { Q.line.shift(); return { me: true }; }
    return { kids };
  };
  Q.ahead = () => { const i = Q.line.findIndex(m => m.me); return (i < 0 ? 0 : i) + per; }; // niños delante (contando los que juegan)
  Q.left = () => { // segundos que faltan (nunca sube, mínimo 1)
    const i = Q.line.findIndex(m => m.me), turnsLeft = Math.ceil((i < 0 ? 0 : i) / per);
    Q.shown = Math.max(1, Math.min(Q.shown, Math.ceil(turnsLeft * Q.est + Math.max(1, Q.est - Q.tA))));
    return Q.shown;
  };
  Q.update = dt => {
    Q.tA += dt;
    const sl = Q.slots();
    Q.line.forEach((m, i) => { const d = sl[i] - m.p; m.mv = Math.abs(d) > .04; if (m.mv) m.p += Math.sign(d) * Math.min(Math.abs(d), 1.4 * dt); }); // la fila avanza andando
    if (!Q.lay) return;
    const { cs, fx } = Q.lay, sp = 30 * dt; // andan a 30 unidades por segundo
    const lane = Math.min(Q.lay.turn ? 46 : 24, (VH - 14 - Q.lay.y) / cs); // camino por debajo de la fila (sin salirse de la pantalla)
    const step = (w, tx, ty) => { const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy); w.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); if (d <= sp) { w.x = tx; w.y = ty; return true; } w.x += dx / d * sp; w.y += dy / d * sp; return false; };
    for (let i = Q.walk.length - 1; i >= 0; i--) {
      const w = Q.walk[i];
      if (w.st === 0) { if (step(w, w.x, lane)) w.st = 1; } // 1) baja por debajo de la fila
      else if (w.st === 1) { // 2) por abajo hasta la altura del final de la fila (o se va por la izquierda)
        const tx = w.back ? toU(Q.pos(Q.endSlot())).x : -fx / cs - 40;
        if (step(w, tx, lane)) { if (w.back) w.st = 2; else Q.walk.splice(i, 1); }
      } else { // 3) sube y se pone el último
        const e = Q.endSlot(), q = toU(Q.pos(e));
        if (step(w, q.x, q.y)) { Q.line.push({ L: w.L, p: e }); Q.walk.splice(i, 1); }
      }
    }
  };
  // fx, y = sitio del primero de la fila (en pantalla)
  Q.draw = (c, fx, y, cs, t) => {
    const sl0 = Q.slots(), mi = Q.line.findIndex(m => m.me), meSlot = mi < 0 ? 0 : sl0[mi] + (Q.line[mi].pair ? 1 : 0);
    const fx0 = Math.max(fx, 12 * cs); // el primero, siempre dentro de la pantalla
    const turn = fx0 - 16 * cs < (meSlot + .4) * 10 * cs;
    const x1 = Math.max(14 * cs, fx0 - 4 * cs);
    const want = turn ? clamp((VW - 14 * cs - x1) / Math.max(1, meSlot), 11 * cs, 17 * cs) : clamp((fx0 - 16 * cs) / Math.max(1, meSlot + .4), 8 * cs, 17 * cs);
    Q.sp = Q.sp ? lerp(Q.sp, want, .05) : want;
    Q.lay = { fx: fx0, y, cs, sp: Q.sp, turn, x1, y2: Math.max(y + 12 * cs, Math.min(y + 26 * cs, VH - 3 * cs)) }; // la fila de delante nunca se sale por abajo (tablet en horizontal)
    const items = Q.line.map(m => { const q = Q.pos(m.p); return { m, x: q.x, y: q.y, back: q.back, walking: m.mv }; })
      .concat(Q.walk.map(w => ({ m: w, x: fx0 + w.x * cs, y: y + w.y * cs, walking: true, dir: w.dir })));
    items.sort((a, b) => a.y - b.y); // de atrás hacia delante
    items.forEach(({ m, x, y: yy, back, walking, dir }) => {
      if (x < -30 * cs || x > VW + 30 * cs) return;
      const face = dir || (back ? 'left' : 'right'); // quietos, mirando hacia el juego
      if (m.pair) { const q2 = Q.pos(m.p + 1); drawPerson(c, q2.x, q2.y, AT(m.pair, cs), t, walking, face); } // Papá o Mamá, detrás de Adrian
      drawPerson(c, x, yy, AT(m.L, cs), t, walking, face);
      if (m.me) { c.fillStyle = '#ffd23f'; c.strokeStyle = '#7a4b00'; c.lineWidth = 1; const ay = yy - 48 * ADRIAN.s * cs + Math.sin(t * 5) * 2; poly(c, [x - 5, ay, x + 5, ay, x, ay + 7]); c.stroke(); } // flecha encima de Adrian
    });
  };
  // cuadro de arriba mientras espera: "Esperando el turno · faltan N" y "⏳ N s"
  Q.box = (c, W) => {
    waitBox(c, W, Q.ahead(), Q.left());
  };
  return Q;
}
const KIDS_WAIT = 'Hay niños esperando. Hay que esperar el turno.';

function swingPlay(eq) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  const busy = Math.random() < .45, other2 = randLook(true), farKid = Math.random() < .5 ? randLook(true) : null, nextKid = randLook(true);
  let other = randLook(true);
  const Q = busy ? kidsLine(9) : null; // fila de niños (10-60 s): cada uno se columpia un rato
  const HINT = 'Mueve el dedo a un lado y a otro';
  let ph = busy ? 'wait' : 'play', T = 0, started = false, endT = 0, ended = false;
  let ang = 0, vel = 0, kick = 0, fingerX = null, lastMove = -9, spd = 0, sndT = 0, cs = 1;
  // tope de 90° a cada lado: nunca da la vuelta; con mucha fuerza frena suave antes de 90° y vuelve
  const SW_MAX = Math.PI / 2;
  const swCap = () => {
    ang = clamp(ang, -SW_MAX, SW_MAX);
    const vm = Math.sqrt(Math.max(0, 2 * 5.8 * Math.cos(ang))); // velocidad con la que justo llega a 90°
    if (Math.abs(vel) > vm && Math.sign(vel) === Math.sign(ang || vel)) vel = Math.sign(vel) * vm;
  };
  if (busy) say('mama', KIDS_WAIT); else speak(HINT, 'mama');
  const swingSnd = (a0, v0) => { // chirrido en cada punta y "fiuuu" al pasar por abajo si va rápido
    if (T - sndT < .3) return;
    if (Math.sign(v0) !== Math.sign(vel) && Math.abs(ang) > .15) { sfx.creak(); sndT = T; }
    else if (Math.sign(a0) !== Math.sign(ang) && Math.abs(vel) > 1.6) { sfx.whoosh(.3 + Math.min(.5, Math.abs(vel) * .1)); sndT = T; }
  };
  enterScene({
    drag(x, y, kind) {
      if (ph !== 'play') return;
      if (kind === 'down') { fingerX = x; return; }
      if (kind === 'up') { fingerX = null; return; }
      if (fingerX == null) { fingerX = x; return; }
      const dx = x - fingerX; fingerX = x;
      if (Math.abs(dx) < .5) return;
      if (!started && Math.abs(dx) > 1) { started = true; T = 0; }
      const now = performance.now() / 1000, dtm = Math.max(.008, now - (lastMove > 0 ? lastMove : now - .016)); lastMove = now;
      spd = lerp(spd, Math.abs(dx) / dtm, .3); // velocidad del dedo (px/s)
      const boost = .75 + .7 * clamp(spd / 1400, 0, 1); // rápido = más alto
      const a0 = ang, v0 = vel, na = clamp(ang + dx / (VW * .38) * .95 * boost, -SW_MAX, SW_MAX);
      vel = lerp(vel, (na - ang) / dtm, .5); ang = na; swCap(); swingSnd(a0, v0);
    },
    update(dt) {
      const T0 = T; T += dt;
      if (Q) Q.update(dt);
      if (ph === 'wait') { // acaba su turno al pasar por abajo y se baja; sube el siguiente de la fila
        if (Q.tA > 9 && Math.abs(Math.sin(gt * 2.4)) < .12) { const r = Q.next([other], [{ x: VW / 2, y: VH * .86 + 2 * cs }]); if (r.me) { ph = 'play'; T = 0; sndStopAll(); speak('Ahora te toca a ti. ' + HINT, 'mama'); } else other = r.kids[0]; }
        return;
      }
      const following = ph === 'play' && fingerX != null && performance.now() / 1000 - lastMove < .18;
      if (!following) { // suelto: péndulo que va frenando poco a poco
        const a0 = ang, v0 = vel;
        vel += (-5.8 * Math.sin(ang) - .42 * vel) * dt; ang += vel * dt; swCap();
        if (Math.abs(ang) < .004 && Math.abs(vel) < .02) { ang = 0; vel = 0; }
        swingSnd(a0, v0);
      }
      kick = lerp(kick, clamp(vel * .9, -1, 1), Math.min(1, dt * 8));
      if (ph === 'play' && started && T > eq.secs) { ph = 'end'; endT = 0; fingerX = null; say('adrian', `${eq.name} se acabó ${eq.emoji}`); }
      else if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay niños esperando su turno.'); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86, x0 = W / 2; cs = fitCs(W, H, eq.fit[0], eq.fit[1], 165);
      kidsBg(c, W, H, y, cs, 0);
      const farA = Math.sin(t * 2.4 + 1) * .55, autoA = Math.sin(t * 2.4) * .7;
      const far = farKid || ph === 'wait' ? { L: ph === 'wait' ? other2 : farKid, ang: farA, kick: Math.cos(t * 2.4 + 1) } : { L: null, ang: Math.sin(t * 1.3) * .04, kick: 0 };
      const near = ph === 'wait' ? { L: other, ang: autoA, kick: Math.cos(t * 2.4) } : { L: ADRIAN, ang, kick };
      swingFrameDraw(c, cs, x0, y, t, near, far);
      if (Q) Q.draw(c, x0 - 72 * cs, y + 2 * cs, cs, t);
      if (ph === 'end' && !Q) { const q = clamp(endT / 1.8, 0, 1); drawPerson(c, lerp(-20, x0 - 72 * cs, q), y + 2 * cs, AT(nextKid, cs), t, q < 1, 'right'); } // llega un niño a esperar
      if (ph === 'play' && !started) drawSwipeHint(c, x0, H * .93, Math.min(cs, 2.2), t);
      sceneTitle(c, `${eq.emoji} ${eq.name}`, ph === 'play' && !started ? `👆 ${HINT}` : ph === 'wait' ? 'Hay niños esperando. Esperar el turno…' : '');
      if (ph === 'wait') Q.box(c, W); // cola: faltan N y ⏳ s
      else if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        text(c, ph === 'wait' ? 'Esperando el turno' : 'Columpiándose', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff');
      }
    }
  });
}

/* ---------- TOBOGÁN (vista de lado; 3 toboganes; se juega tocando) ----------
   Tocar la pantalla = subir un escalón. Arriba, tocar = tirarse. Baja solo, aterriza y vuelve andando a la escalera.
   30 s desde el primer toque. Al acabar el tiempo: "Última vez" y se acaba al aterrizar. */
const SLIDES = {
  normal: { id: 'normal', name: 'Tobogán normal', btn: 'Normal', steps: 5, len: 50, col: '#ffd166', dark: '#d9a400', dur: 1.3, fit: [150, 82] },
  tubo: { id: 'tubo', name: 'Tobogán de tubo', btn: 'De tubo', steps: 6, len: 56, col: '#52b788', dark: '#2d6a4f', dur: 1.7, fit: [150, 92], tube: true, roof: true },
  alto: { id: 'alto', name: 'Tobogán alto', btn: 'Alto', steps: 8, len: 70, col: '#e63946', dark: '#a4161a', dur: 2.0, fit: [152, 106], waves: true, roof: true },
};
const SLIDE_WIN = [[.22, .34], [.48, .6]]; // ventanitas del tubo
// medidas de un tobogán: escalera (Rg), plataforma (PX, PY) y rampa (P)
function slideGeo(sl, u, x0, y) {
  const N = sl.steps, LX = x0 - 44 * u, Hh = N * 8 * u, PX = LX + 14 * u, PY = y - Hh, EX = PX + sl.len * u, EY = y - 6 * u;
  const Rg = s => ({ x: LX - 8 * u + 8 * u * s / N, y: y - 8 * u * s }); // punto de la escalera en el escalón s (0 = suelo, N = plataforma)
  const P = q => {
    if (q > .85) return { x: EX + 14 * u * (q - .85) / .15, y: EY };
    const k = q / .85; let py = lerp(PY, EY, smooth(k));
    if (sl.waves) py -= 3.5 * u * Math.sin(k * Math.PI * 4) * Math.sin(k * Math.PI); // ondas del tobogán alto
    return { x: lerp(PX, EX, k), y: py };
  };
  return { N, LX, Hh, PX, PY, EX, EY, Rg, P, B: Rg(0), Tp: Rg(N), foot: LX - 14 * u };
}
const slideWalkDur = sl => { const g = slideGeo(sl, 1, 0, 0); return (g.P(1).x + 3 - g.foot) / 34; };
function slideQ(st, sl) { return st < sl.dur ? .85 * Math.pow(st / sl.dur, 1.6) : .85 + .15 * smooth(clamp((st - sl.dur) / .45, 0, 1)); }

// el mismo muñeco de siempre, de lado mirando a la derecha, trepando: rodillas y codos que se doblan.
// (x, y) = cadera; f1, f2 = pies; h1, h2 = manos (en unidades del muñeco, respecto a la cadera). El 1 es el del otro lado (detrás).
function drawSideClimb(c, x, y, L, S2, o) {
  const lean = .15, C = clothes(L), P = p => ({ x: p.x / BODY, y: p.y / BODY });
  c.save(); c.translate(x, y); c.scale(S2 * BODY, S2 * BODY); c.lineCap = 'round'; c.lineJoin = 'round';
  const m = c.getTransform(), kk = Math.hypot(m.a, m.b) / DPR, { hs, lw } = headSize(kk), fine = kk >= 1.2;
  const sh = { x: .4 * Math.cos(lean) + 8.4 * Math.sin(lean), y: .4 * Math.sin(lean) - 8.4 * Math.cos(lean) };
  const f1 = P(o.f1), f2 = P(o.f2), h1 = P(o.h1), h2 = P(o.h2);
  sideLeg(c, L, C, 0, 0, joint(0, 0, f1.x, f1.y, 7.65, 7.65, -1), true);
  sideArm(c, C, sh, h1.x, h1.y, 5.6, 5.5, lw, true);
  c.save(); c.rotate(lean); c.translate(0, 17); sideTorso(c, L, C, fine); headReal(c, L, 'right', hs, fine); c.restore();
  sideLeg(c, L, C, .3, .2, joint(.3, .2, f2.x, f2.y, 7.65, 7.65, -1), false);  // brazos algo más largos al trepar, para llegar a las cuerdas y peldaños como antes
  c.save(); c.rotate(lean); c.translate(0, 17); sideHips(c, L, C); c.restore();
  sideArm(c, C, sh, h2.x, h2.y, 5.6, 5.5, lw, false);
  c.save(); c.rotate(lean); c.translate(0, 17); sideSleeve(c, L, C, fine); c.restore();
  c.restore();
}
// mano dibujada que enseña el gesto: tocar la pantalla (el dedo baja, toca y sale un círculo)
function drawTapHint(c, x, y, u, t) {
  const p = (t * 1.1) % 1, press = p < .25 ? p / .25 : p < .45 ? 1 : 1 - (p - .45) / .55, sz = 18 * u;
  c.fillStyle = 'rgba(255,255,255,.8)'; circ(c, x, y, 7 * u);
  if (p > .25 && p < .85) { const k = (p - .25) / .6; c.strokeStyle = `rgba(230,57,70,${1 - k})`; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(x, y, 5 * u + k * 12 * u, 0, TAU); c.stroke(); }
  emoji(c, '👆', x + 1.5 * u, y + sz * .5 + (1 - press) * 6 * u, sz);
}
// escalera, plataforma, barandillas y la parte de atrás de la rampa (antes del niño)
function slideBack(c, sl, g, u, y) {
  const MET = '#457b9d', MET2 = '#3b6787', HI = '#8ec5e6';
  const tube = (x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w * u; line(c, x1, y1, x2, y2); if (hi) { c.strokeStyle = hi; c.lineWidth = w * .3 * u; line(c, x1 - w * .22 * u, y1, x2 - w * .22 * u, y2); } };
  c.fillStyle = 'rgba(0,0,0,.14)'; ell(c, (g.LX + g.EX) / 2, y + 1 * u, (g.EX - g.LX) / 2 + 16 * u, 3 * u); // sombra
  // patas: dos bajo la plataforma, una al final de la rampa y otra en medio si es alto
  [g.LX + 1 * u, g.PX - 1 * u].forEach(px => { tube(px, g.PY + 3 * u, px, y, 2.6, MET, HI); c.fillStyle = '#6c757d'; ell(c, px, y, 3 * u, 1.1 * u); });
  const pe = g.P(.85); tube(pe.x - 4 * u, pe.y + 2 * u, pe.x - 4 * u, y, 2, MET, HI);
  if (sl.steps > 6) { const pm = g.P(.4); tube(pm.x, pm.y + 3 * u, pm.x, y, 2.4, MET, HI); c.fillStyle = '#6c757d'; ell(c, pm.x, y, 3 * u, 1.1 * u); }
  // escalera: barra del fondo, peldaños (la barra de delante se dibuja después del niño)
  const top = { x: g.Tp.x + 10 * u / g.N, y: g.Tp.y - 10 * u };
  tube(g.B.x + 3 * u, g.B.y - 2 * u, top.x + 3 * u, top.y - 2 * u, 1.8, MET2);
  c.strokeStyle = '#adb5bd'; c.lineWidth = 1.4 * u; c.lineCap = 'round';
  for (let i = 1; i < g.N; i++) { const p = g.Rg(i); line(c, p.x, p.y, p.x + 3 * u, p.y - 2 * u); }
  // barandilla del fondo y tejadillo
  tube(g.PX - 1 * u + 3 * u, g.PY - 2 * u, g.PX - 1 * u + 3 * u, g.PY - 13 * u, 1.6, MET2); tube(top.x + 3 * u, top.y - 2 * u, g.PX + 2 * u, g.PY - 13 * u, 1.4, MET2);
  if (sl.roof) {
    tube(g.LX + 1 * u, g.PY, g.LX + 1 * u, g.PY - 34 * u, 1.8, MET2); tube(g.PX - 1 * u, g.PY, g.PX - 1 * u, g.PY - 34 * u, 1.8, MET2);
    c.fillStyle = sl.dark; poly(c, [g.LX - 5 * u, g.PY - 33 * u, g.PX + 5 * u, g.PY - 33 * u, (g.LX + g.PX) / 2, g.PY - 45 * u]);
    c.fillStyle = sl.col; poly(c, [g.LX - 3 * u, g.PY - 34 * u, g.PX + 3 * u, g.PY - 34 * u, (g.LX + g.PX) / 2, g.PY - 44 * u]);
    c.fillStyle = 'rgba(255,255,255,.35)'; poly(c, [g.LX - 1 * u, g.PY - 35 * u, (g.LX + g.PX) / 2 - 2 * u, g.PY - 35 * u, (g.LX + g.PX) / 2 - 1 * u, g.PY - 42 * u]);
  }
  // plataforma
  c.fillStyle = MET2; rr(c, g.LX - 2 * u, g.PY, g.PX - g.LX + 3 * u, 3.5 * u, 1 * u); c.fillStyle = HI; c.fillRect(g.LX - 2 * u, g.PY, g.PX - g.LX + 3 * u, .8 * u);
  c.fillStyle = '#ced4da'; [g.LX + 1 * u, g.PX - 2 * u].forEach(bx => circ(c, bx, g.PY + 2 * u, .6 * u)); // tornillos
  // rampa: el fondo (si es de tubo, solo el final abierto)
  const path = (q0, q1) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const p = g.P(lerp(q0, q1, i / 40)); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } };
  c.lineCap = 'round'; c.lineJoin = 'round';
  path(sl.tube ? .85 : 0, 1); c.strokeStyle = sl.dark; c.lineWidth = 7 * u; c.stroke();
  c.save(); c.translate(0, -1.2 * u); c.strokeStyle = sl.col; c.lineWidth = 5 * u; c.stroke(); c.restore();
}
// lo que tapa al niño: la barra de delante de la escalera, el lateral de la rampa y el tubo (con ventanitas)
function slideFront(c, sl, g, u) {
  const MET = '#457b9d', HI = '#8ec5e6', top = { x: g.Tp.x + 10 * u / g.N, y: g.Tp.y - 10 * u };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = MET; c.lineWidth = 1.9 * u; line(c, g.B.x, g.B.y, top.x, top.y); c.strokeStyle = HI; c.lineWidth = .6 * u; line(c, g.B.x - .4 * u, g.B.y, top.x - .4 * u, top.y);
  c.strokeStyle = MET; c.lineWidth = 1.6 * u; line(c, top.x, top.y, g.PX - 1 * u, g.PY - 11 * u); line(c, g.PX - 1 * u, g.PY, g.PX - 1 * u, g.PY - 11 * u); // barandilla de delante
  const path = (q0, q1) => { c.beginPath(); for (let i = 0; i <= 30; i++) { const p = g.P(lerp(q0, q1, i / 30)); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } };
  // lateral de la rampa (tapa un poco al niño, como un tobogán de verdad)
  path(sl.tube ? .85 : 0, 1);
  c.save(); c.translate(0, -2.2 * u); c.strokeStyle = sl.col; c.lineWidth = 3.4 * u; c.stroke(); c.restore();
  c.save(); c.translate(0, -3.9 * u); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .8 * u; c.stroke(); c.restore();
  c.save(); c.translate(0, -.6 * u); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = .8 * u; c.stroke(); c.restore();
  if (!sl.tube) return;
  // tubo: trozos opacos y ventanitas transparentes por las que se ve al niño
  c.save(); c.translate(0, -9 * u); c.lineCap = 'butt';
  const cuts = [0, ...SLIDE_WIN.flat(), .85];
  for (let i = 0; i < cuts.length - 1; i++) {
    path(cuts[i], cuts[i + 1]);
    if (i % 2 === 0) { c.strokeStyle = sl.dark; c.lineWidth = 22 * u; c.stroke(); c.strokeStyle = sl.col; c.lineWidth = 20 * u; c.stroke(); c.save(); c.translate(0, -6.5 * u); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 3 * u; c.stroke(); c.restore(); }
    else { c.strokeStyle = 'rgba(200,245,225,.28)'; c.lineWidth = 20 * u; c.stroke(); c.save(); c.translate(0, -6.5 * u); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.2 * u; c.stroke(); c.restore(); } // ventanita (cristal con reflejo)
  }
  for (let q = .06; q < .85; q += .07) { if (SLIDE_WIN.some(([a, b]) => q > a - .01 && q < b + .01)) continue; const p = g.P(q), p2 = g.P(q + .01), an = Math.atan2(p2.y - p.y, p2.x - p.x) + Math.PI / 2; c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1 * u; line(c, p.x - Math.cos(an) * 10 * u, p.y - Math.sin(an) * 10 * u, p.x + Math.cos(an) * 10 * u, p.y + Math.sin(an) * 10 * u); } // anillos
  const a0 = g.P(0), a1 = g.P(.85); c.strokeStyle = sl.dark; c.lineWidth = 2 * u; c.beginPath(); c.ellipse(a0.x, a0.y, 3.5 * u, 11 * u, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(a1.x, a1.y, 3.5 * u, 11 * u, 0, 0, TAU); c.stroke(); // bocas
  c.restore();
}
// trepar (escalera del tobogán o red): kv = por qué tramo va (con decimales). Rg(s) = dónde pone los pies en el tramo s;
// hold(s) = dónde se agarra con las manos (puede pasar de N: barra o palo de arriba). Pies y manos se mueven por turnos.
function drawClimbPose(c, kv, Rg, hold, N, u, L) {
  const S2 = L.s * u, n = Math.floor(kv), f = kv - n, odd = n % 2;
  const lead = n + smooth(f), trail = n + smooth(clamp((f - .35) / .65, 0, 1)), lift = Math.sin(f * Math.PI);
  const ft = (s, up) => { const p = Rg(Math.min(s, N)); return { x: p.x - 1.5 * u - up * 3 * u, y: p.y - up * 2 * u }; };
  const fL = ft(lead, lift), fT = ft(trail, 0), hL = hold(n + 2.6 + smooth(clamp(f * 1.6, 0, 1))), hT = hold(n + 2.6 + smooth(clamp((f - .35) * 1.6, 0, 1)));
  const hip = { x: (fL.x + fT.x) / 2 - 6 * S2, y: Math.max(fL.y, fT.y) - 11 * S2 };
  const loc = p => ({ x: (p.x - hip.x) / S2, y: (p.y - hip.y) / S2 });
  const [f1, f2, h1, h2] = odd ? [fT, fL, hL, hT] : [fL, fT, hT, hL];
  drawSideClimb(c, hip.x, hip.y, L, S2, { f1: loc(f1), f2: loc(f2), h1: loc(h1), h2: loc(h2) });
}
// un niño en el tobogán: subiendo, sentado arriba, bajando o volviendo andando
function drawSlideKid(c, k, sl, g, u, t, L) {
  const S2 = L.s * u;
  if (k.ph === 'climb') {
    const hd = s => { if (s <= g.N) { const p = g.Rg(s); return { x: p.x - .5 * u, y: p.y }; } const p = g.Tp; return { x: p.x + Math.min(10, (s - g.N) * 8) * u / g.N - .5 * u, y: p.y - Math.min(9, (s - g.N) * 8) * u }; };
    drawClimbPose(c, k.kv, g.Rg, hd, g.N, u, L);
  } else if (k.ph === 'top') {
    drawSideSeated(c, g.PX - 1 * u, g.PY - 1.5 * u, L, S2, { kick: 1, hand: { x: 2, y: -7 } });
  } else if (k.ph === 'slide') {
    const q = slideQ(k.t, sl), p = g.P(q), p2 = g.P(Math.min(1, q + .01)), ang = q < .85 ? Math.atan2(p2.y - p.y, p2.x - p.x) : 0;
    c.save(); c.translate(p.x, p.y - 1.5 * u); c.rotate(ang * .8);
    const inTube = sl.tube && q < .85; // dentro del tubo va echado hacia atrás
    drawSideSeated(c, 0, 0, L, S2, { kick: 1, lean: inTube ? -1.05 : undefined, hand: inTube ? { x: -6, y: -4 } : q < .85 ? { x: -1, y: -24 } : { x: 3, y: -5 } }); c.restore();
    if (q < .8 && !sl.tube) outlinedText(c, '¡Yujuuu!', p.x, p.y - 36 * u, 4 * u + 8, '#fff', '#e76f51');
  } else { // walk
    const x0 = g.P(1).x + 3 * u, q = clamp(k.t / slideWalkDur(sl), 0, 1);
    drawPerson(c, lerp(x0, g.foot, q), g.B.y + 1 * u, AT(L, u), t, !k.stop && q < 1, k.stop ? 'down' : 'left');
  }
}
// avanza al niño; auto = lo hace solo (otro niño)
function slideKidUpdate(k, dt, sl, auto) {
  k.t += dt;
  if (k.ph === 'climb') {
    k.kv = Math.min(k.step, k.kv + dt * 3);
    if (auto && k.t > .5 && k.step < sl.steps) { k.step++; k.t = 0; }
    if (k.kv >= sl.steps) { k.ph = 'top'; k.t = 0; return 'top'; }
  } else if (k.ph === 'top') { if (auto && k.t > .8) { slideGo(k, sl); return 'go'; } }
  else if (k.ph === 'slide') { if (k.t > sl.dur + .45) { k.ph = 'walk'; k.t = 0; tone(160, .15, { type: 'sine', vol: .2, to: 80 }); return 'land'; } }
  else if (k.ph === 'walk' && !k.stop) { if (k.t > slideWalkDur(sl)) { k.ph = 'climb'; k.kv = 0; k.step = 0; k.t = 0; return 'foot'; } }
  return '';
}
function slideGo(k, sl) {
  k.ph = 'slide'; k.t = 0; sfx.whoosh(sl.dur + .3);
  if (sl.tube) noise(sl.dur + .2, { f: 'bandpass', freq: 300, freqTo: 900, q: .8, vol: .22, a: .2 }); // retumba dentro del tubo
}
const slideNew = () => ({ ph: 'climb', kv: 0, step: 0, t: 0 });

// dibujo pequeño de cada tobogán para los botones
function slideIcon(sl) {
  const top = sl.id === 'alto' ? 10 : sl.id === 'tubo' ? 20 : 26, ramp = sl.id === 'alto' ? 'M40 12 C50 12 50 26 58 28 S66 44 74 48 L88 56' : 'M40 ' + (top + 2) + ' Q58 ' + (top + 2) + ' 70 50 L88 56';
  let rungs = ''; for (let yy = 54; yy > top + 4; yy -= 7) rungs += `<line x1="${16 + (58 - yy) * .12}" y1="${yy}" x2="${24 + (58 - yy) * .12}" y2="${yy}"/>`;
  const chute = sl.tube ? `<path d="${ramp}" stroke="${sl.dark}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="${ramp}" stroke="${sl.col}" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="54" cy="31" r="2.5" fill="#d8f3e6"/><circle cx="64" cy="44" r="2.5" fill="#d8f3e6"/>`
    : `<path d="${ramp}" stroke="${sl.dark}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="${ramp}" stroke="${sl.col}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  const roof = sl.roof ? `<polygon points="14,${top - 8} 44,${top - 8} 29,${top - 18}" fill="${sl.col}" stroke="${sl.dark}" stroke-width="1.5"/><line x1="17" y1="${top}" x2="17" y2="${top - 8}" stroke="#3b6787" stroke-width="2"/><line x1="41" y1="${top}" x2="41" y2="${top - 8}" stroke="#3b6787" stroke-width="2"/>` : '';
  return `<svg viewBox="0 0 92 62" width="92" height="62" style="flex:none;background:#dff3ff;border-radius:10px">
    <rect x="0" y="56" width="92" height="6" fill="#e07a5f"/>${roof}
    <line x1="17" y1="${top}" x2="17" y2="58" stroke="#457b9d" stroke-width="2.5"/><line x1="41" y1="${top}" x2="41" y2="58" stroke="#457b9d" stroke-width="2.5"/>
    <g stroke="#457b9d" stroke-width="2"><line x1="14" y1="58" x2="${14 + (58 - top) * .12}" y2="${top}"/><line x1="22" y1="58" x2="${22 + (58 - top) * .12}" y2="${top}"/></g>
    <g stroke="#adb5bd" stroke-width="1.6">${rungs}</g>
    <rect x="14" y="${top}" width="28" height="3" fill="#3b6787"/>${chute}</svg>`;
}
// ventana para elegir el tobogán
function slidePick(eq) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  choicePanel('🎢', '¿A qué tobogán quieres subir?', Object.values(SLIDES).map(sl => ({ id: sl.id, label: sl.btn, icon: slideIcon(sl), say: sl.name, style: `background:${sl.col};box-shadow:0 4px 0 ${sl.dark};color:${sl.id === 'normal' ? '#333' : '#fff'}` })),
    id => slidePlay(eq, SLIDES[id]), { voice: '¿A qué tobogán quieres subir? Normal, de tubo o alto.' });
}
function slidePlay(eq, sl) {
  const HC = 'Toca la pantalla para subir la escalera', HT = 'Toca para tirarte';
  const busy = Math.random() < .45, nextKid = randLook(true);
  const Q = busy ? kidsLine(sl.steps * .5 + 1.3 + sl.dur + slideWalkDur(sl)) : null; // fila de niños (10-60 s)
  let other = busy ? Object.assign(slideNew(), { L: randLook(true) }) : null;
  let ph = busy ? 'wait' : 'play', T = 0, started = false, last = false, endT = 0, ended = false, cs = 1;
  const me = slideNew(); let G = null; // G = medidas del último dibujo (para saber por dónde sale el niño)
  let idle = 0, hintOn = !busy, nextVoice = 10, seenTop = false;
  const hintVoice = () => speak(me.ph === 'top' ? HT : HC, 'mama');
  if (busy) say('mama', KIDS_WAIT); else speak(HC, 'mama');
  const finish = () => { ph = 'end'; endT = 0; me.stop = true; if (me.ph !== 'walk') { me.ph = 'walk'; me.t = 99; } say('adrian', `${eq.name} se acabó ${eq.emoji}`); };
  enterScene({
    tap() {
      if (ph !== 'play') return;
      if (me.ph === 'climb' && me.step < sl.steps && me.kv > me.step - .45) {
        me.step++; idle = 0; hintOn = false; tone(420 + me.step * 55, .09, { type: 'triangle', vol: .12 }); sfx.clack();
        if (!started) { started = true; T = 0; }
      } else if (me.ph === 'top') { idle = 0; hintOn = false; slideGo(me, sl); }
    },
    update(dt) {
      T += dt; if (Q) Q.update(dt);
      if (ph === 'wait') {
        const evo = slideKidUpdate(other, dt, sl, true);
        if (evo === 'land') { const r = Q.next([other.L], [G && { x: G.P(1).x + 3 * cs, y: G.B.y + 1 * cs }]); if (r.me) { ph = 'play'; T = 0; other = null; hintOn = true; idle = 0; nextVoice = 10; speak('Ahora te toca a ti. ' + HC, 'mama'); } else other = Object.assign(slideNew(), { L: r.kids[0] }); } // un turno cada niño
        return;
      }
      if (ph === 'play') {
        const ev = slideKidUpdate(me, dt, sl, false);
        if (ev === 'top' && !seenTop) { seenTop = true; hintOn = true; idle = 0; nextVoice = 10; speak(HT, 'mama'); }
        if (me.ph === 'climb' || me.ph === 'top') { // si no toca: vuelve a salir la mano y Mamá lo repite
          idle += dt;
          if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; hintVoice(); }
          else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; hintVoice(); }
        } else { idle = 0; hintOn = false; }
        if (started && T > eq.secs && !last) { last = true; if (me.ph === 'walk' || (me.ph === 'climb' && me.step === 0)) finish(); else speak('Última vez', 'mama'); }
        else if (last && (ev === 'land' || (me.ph === 'climb' && me.step === 0))) finish();
        return;
      }
      if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay niños esperando su turno.'); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86; cs = fitCs(W, H, sl.fit[0], sl.fit[1], 165); const x0 = W / 2 + 6 * cs, g = slideGeo(sl, cs, x0, y); G = g;
      kidsBg(c, W, H, y, cs, 75);
      slideBack(c, sl, g, cs, y);
      if (other && other.ph !== 'walk') drawSlideKid(c, other, sl, g, cs, t, other.L);
      if (Q) Q.draw(c, g.LX - 28 * cs, y + 1 * cs, cs, t);
      if (ph !== 'wait' && me.ph !== 'walk') drawSlideKid(c, me, sl, g, cs, t, ADRIAN);
      slideFront(c, sl, g, cs);
      if (other && other.ph === 'walk') drawSlideKid(c, other, sl, g, cs, t, other.L); // volviendo andando: por delante del tobogán
      if (ph !== 'wait' && me.ph === 'walk') drawSlideKid(c, me, sl, g, cs, t, ADRIAN);
      if (ph === 'end' && !Q) { const q = clamp(endT / 1.8, 0, 1); drawPerson(c, lerp(-20, g.LX - 28 * cs, q), y + 1 * cs, AT(nextKid, cs), t, q < 1, 'right'); } // llega un niño a esperar
      const hu = Math.min(cs, 2.2);
      if (ph === 'play' && hintOn) {
        if (me.ph === 'climb') drawTapHint(c, Math.max(30, g.LX - 34 * cs), y - g.Hh - 22 * cs, hu, t);
        else if (me.ph === 'top') drawTapHint(c, g.PX + 26 * cs, g.PY - 20 * cs, hu, t);
      }
      const sub = ph === 'wait' ? 'Hay niños esperando. Esperar el turno…' : ph !== 'play' ? '' : me.ph === 'climb' ? `👆 Toca para subir (${me.step}/${sl.steps})` : me.ph === 'top' ? `👆 ${HT}` : '';
      sceneTitle(c, `🎢 ${sl.name}`, sub);
      if (ph === 'wait') Q.box(c, W); // cola: faltan N y ⏳ s
      else if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        if (last) outlinedText(c, '¡Última vez!', W / 2, 115, 26, '#e63946', '#fff');
        else { text(c, ph === 'wait' ? 'Esperando el turno' : 'Tirándose', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff'); }
      }
    }
  });
}

/* ---------- RED DE CUERDA (vista de lado; pirámide o pared; se sube tocando, igual que la escalera del tobogán) ----------
   Tocar = sube un tramo. Arriba saluda a Papá y Mamá ("¡Muy bien, Adrian!") y baja solo, despacio.
   30 s desde el primer toque. Al acabar el tiempo: "Última vez" y se acaba al volver al suelo. */
const NETS = {
  piramide: { id: 'piramide', name: 'Pirámide de cuerda', btn: 'Pirámide', steps: 6, col: '#e63946', dark: '#8d1b24', fit: [150, 90], dx: 10 },
  pared: { id: 'pared', name: 'Pared de cuerda', btn: 'Pared', steps: 5, col: '#f4a261', dark: '#a0582a', fit: [150, 94], dx: 10 },
};
// medidas: Rg(s) = dónde pone los pies en el tramo s (0 = suelo, N = arriba); hold(s) = dónde se agarra; sit = dónde se sienta arriba
function netGeo(nt, u, x0, y) {
  const N = nt.steps;
  if (nt.id === 'piramide') {
    const BL = { x: x0 - 45 * u, y }, BR = { x: x0 + 45 * u, y }, A = { x: x0, y: y - 62 * u };
    const Rg = s => { const k = s / N * .86; return { x: lerp(BL.x, A.x, k), y: lerp(y, A.y, k) }; };
    const top = Rg(N);
    const hold = s => { if (s <= N) return Rg(s); const q = Math.min(1, (s - N) / 2.6); return { x: lerp(top.x, A.x - 1.5 * u, q), y: lerp(top.y, A.y - 3 * u, q) }; };
    return { N, Rg, hold, BL, BR, A, sit: { x: top.x + 3 * u, y: top.y - 1 * u }, foot: BL.x - 8 * u, gy: y };
  }
  const D = { x: 22 * u, y: -11 * u }, Ab = { x: x0 - 34 * u, y }, B = { x: x0 - 20 * u, y: y - 50 * u }, dk = .3;
  const Rg = s => { const k = s / N; return { x: lerp(Ab.x, B.x, k) + D.x * dk, y: lerp(Ab.y, B.y, k) + D.y * dk }; };
  const top = Rg(N);
  const hold = s => { if (s <= N) return Rg(s); const q = Math.min(1, (s - N) / 2.6); return { x: top.x + 4 * u * q, y: top.y - 11 * u * q }; };
  return { N, Rg, hold, D, Ab, B, P2: { x: B.x + 30 * u, y: B.y }, sit: { x: top.x + 7 * u, y: top.y - 1 * u }, foot: Ab.x - 8 * u + D.x * dk, gy: y + D.y * dk };
}
// cuerda trenzada
function rope(c, x1, y1, x2, y2, u, col, dark, w = 1) {
  c.lineCap = 'round'; c.strokeStyle = dark; c.lineWidth = 1.5 * u * w; line(c, x1, y1, x2, y2);
  c.strokeStyle = col; c.lineWidth = 1 * u * w; line(c, x1, y1, x2, y2);
  c.setLineDash([1 * u, 1.2 * u]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .45 * u * w; line(c, x1, y1, x2, y2); c.setLineDash([]);
}
const knot = (c, x, y, u, col) => { c.fillStyle = col; circ(c, x, y, 1 * u); };
// lo de detrás del niño: palo, cuerdas, nudos, marco y plataforma
function netBack(c, nt, g, u, y) {
  const MET = '#457b9d', MET2 = '#3b6787', HI = '#8ec5e6', W1 = '#a0522d', W2 = '#7a3e1d', W3 = '#c58b5a';
  const tube = (x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w * u; line(c, x1, y1, x2, y2); if (hi) { c.strokeStyle = hi; c.lineWidth = w * .3 * u; line(c, x1 - w * .22 * u, y1, x2 - w * .22 * u, y2); } };
  if (nt.id === 'piramide') {
    const { A, BL, BR } = g;
    c.fillStyle = 'rgba(0,0,0,.14)'; ell(c, A.x, y + 1 * u, 52 * u, 3.5 * u);
    tube(A.x, y, A.x, A.y - 8 * u, 3, MET, HI); c.fillStyle = '#6c757d'; ell(c, A.x, y, 4 * u, 1.3 * u); // palo del centro
    const bx = j => lerp(BL.x, BR.x, j / 8);
    for (let j = 1; j <= 8; j++) rope(c, A.x, A.y, bx(j), y, u, nt.col, nt.dark);
    for (let i = 1; i <= g.N; i++) { const k = i / g.N * .86, yy = lerp(y, A.y, k); rope(c, lerp(BL.x, A.x, k), yy, lerp(BR.x, A.x, k), yy, u, nt.col, nt.dark); for (let j = 1; j < 8; j++) knot(c, lerp(bx(j), A.x, k), yy, u, nt.dark); }
    for (let j = 0; j <= 8; j++) { c.fillStyle = '#495057'; ell(c, bx(j), y + .5 * u, 1.8 * u, .8 * u); } // anclajes
    c.fillStyle = '#e63946'; circ(c, A.x, A.y - 9 * u, 2.8 * u); c.fillStyle = 'rgba(255,255,255,.5)'; circ(c, A.x - 1 * u, A.y - 10 * u, .9 * u); // bola de arriba
    c.fillStyle = MET2; rr(c, A.x - 3 * u, A.y - 2 * u, 6 * u, 4 * u, 1.2 * u); // pieza donde se atan las cuerdas
    return;
  }
  const { D, Ab, B, P2 } = g, gyB = y + D.y;
  c.fillStyle = 'rgba(0,0,0,.14)'; poly(c, [Ab.x - 4 * u, y + 2 * u, P2.x + 4 * u, y + 2 * u, P2.x + D.x + 4 * u, gyB, Ab.x + D.x - 4 * u, gyB]);
  // plataforma: postes del fondo, barandilla, suelo y frente de madera
  [B, P2].forEach(p => tube(p.x + D.x, p.y + D.y - 12 * u, p.x + D.x, gyB, 2.6, W2));
  tube(P2.x, P2.y - 12 * u, P2.x, y, 2.6, W1, W3);
  c.strokeStyle = W2; c.lineWidth = 1.6 * u; line(c, B.x + D.x, B.y + D.y - 12 * u, P2.x + D.x, P2.y + D.y - 12 * u); line(c, B.x + D.x, B.y + D.y - 6 * u, P2.x + D.x, P2.y + D.y - 6 * u);
  c.strokeStyle = W1; line(c, P2.x + D.x, P2.y + D.y - 12 * u, P2.x, P2.y - 12 * u); line(c, P2.x + D.x, P2.y + D.y - 6 * u, P2.x, P2.y - 6 * u);
  c.fillStyle = W3; poly(c, [B.x, B.y, P2.x, P2.y, P2.x + D.x, P2.y + D.y, B.x + D.x, B.y + D.y]);
  c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = .5 * u; for (let i = 1; i < 6; i++) { const q = i / 6; line(c, lerp(B.x, P2.x, q), B.y, lerp(B.x, P2.x, q) + D.x, B.y + D.y); } // tablas
  c.fillStyle = W1; c.fillRect(B.x, B.y, P2.x - B.x, 3.5 * u); c.fillStyle = W2; c.fillRect(B.x, B.y + 2.6 * u, P2.x - B.x, .9 * u);
  // pared de cuerda: marco (tronco arriba y abajo) y red
  rope(c, Ab.x + D.x, gyB, B.x + D.x, B.y + D.y, u, nt.col, nt.dark, 1.4); // borde del fondo
  for (let j = 1; j < 6; j++) { const q = j / 6; rope(c, Ab.x + D.x * q, y + D.y * q, B.x + D.x * q, B.y + D.y * q, u, nt.col, nt.dark); }
  for (let i = 1; i < g.N; i++) { const k = i / g.N, a = { x: lerp(Ab.x, B.x, k), y: lerp(Ab.y, B.y, k) }; rope(c, a.x, a.y, a.x + D.x, a.y + D.y, u, nt.col, nt.dark); for (let j = 1; j < 6; j++) knot(c, a.x + D.x * j / 6, a.y + D.y * j / 6, u, nt.dark); }
  c.lineCap = 'round'; c.strokeStyle = W2; c.lineWidth = 3.4 * u; line(c, Ab.x, y, Ab.x + D.x, gyB); c.strokeStyle = W1; c.lineWidth = 2.6 * u; line(c, Ab.x, y - .4 * u, Ab.x + D.x, gyB - .4 * u); // tronco del suelo
  c.strokeStyle = W2; c.lineWidth = 3 * u; line(c, B.x, B.y - 1 * u, B.x + D.x, B.y + D.y - 1 * u); // tronco de arriba
}
// lo que tapa un poco al niño: el borde de delante de la red (y el poste de la plataforma)
function netFront(c, nt, g, u, y) {
  if (nt.id === 'piramide') { rope(c, g.BL.x, y, g.A.x, g.A.y, u, nt.col, nt.dark, 1.4); return; }
  const { Ab, B } = g;
  c.lineCap = 'round'; c.strokeStyle = '#7a3e1d'; c.lineWidth = 2.8 * u; line(c, B.x, B.y - 12 * u, B.x, y); c.strokeStyle = '#a0522d'; c.lineWidth = 2 * u; line(c, B.x, B.y - 12 * u, B.x, y); c.strokeStyle = '#c58b5a'; c.lineWidth = .6 * u; line(c, B.x - .5 * u, B.y - 12 * u, B.x - .5 * u, y); // poste
  rope(c, Ab.x, y, B.x, B.y, u, nt.col, nt.dark, 1.4); // borde de delante
}
// un niño en la red: subiendo, arriba saludando o bajando
function drawNetKid(c, k, g, u, t, L) {
  if (k.ph === 'top') drawSeated(c, g.sit.x, g.sit.y, L, L.s * u, t, { arms: 'wave', face: 'down' });
  else drawClimbPose(c, k.kv, g.Rg, g.hold, g.N, u, L);
}
function netKidUpdate(k, dt, nt, auto) {
  k.t += dt;
  if (k.ph === 'climb') {
    k.kv = Math.min(k.step, k.kv + dt * 3);
    if (auto && k.t > .5 && k.step < nt.steps) { k.step++; k.t = 0; }
    if (k.kv >= nt.steps) { k.ph = 'top'; k.t = 0; return 'top'; }
  } else if (k.ph === 'top') { if (k.t > 2.8) { k.ph = 'down'; k.t = 0; } }
  else if (k.ph === 'down') {
    const k0 = k.kv; k.kv = Math.max(0, k.kv - dt * nt.steps / 3); // baja en unos 3 s
    if (!auto && Math.floor(k0) !== Math.floor(k.kv)) sfx.rustle();
    if (k.kv <= 0) { k.ph = 'climb'; k.step = 0; k.t = 0; return 'ground'; }
  }
  return '';
}
// dibujo pequeño de cada red para los botones
function netIcon(nt) {
  let s = '';
  if (nt.id === 'piramide') {
    for (let j = 0; j <= 6; j++) s += `<line x1="46" y1="8" x2="${12 + j * 68 / 6}" y2="57"/>`;
    for (let i = 1; i <= 4; i++) { const k = i / 5, yy = 57 - 49 * k; s += `<line x1="${12 + 34 * k}" y1="${yy}" x2="${80 - 34 * k}" y2="${yy}"/>`; }
    return `<svg viewBox="0 0 92 62" width="92" height="62" style="flex:none;background:#dff3ff;border-radius:10px"><rect x="0" y="56" width="92" height="6" fill="#e07a5f"/><line x1="46" y1="57" x2="46" y2="4" stroke="#457b9d" stroke-width="3"/><g stroke="${nt.dark}" stroke-width="2">${s}</g><circle cx="46" cy="4" r="3.5" fill="#e63946"/></svg>`;
  }
  for (let j = 0; j <= 4; j++) s += `<line x1="${14 + j * 4}" y1="57" x2="${28 + j * 4}" y2="${14 - j * 2.4}"/>`;
  for (let i = 1; i <= 4; i++) { const k = i / 5; s += `<line x1="${14 + 14 * k}" y1="${57 - 43 * k}" x2="${30 + 14 * k}" y2="${47.4 - 43 * k}"/>`; }
  return `<svg viewBox="0 0 92 62" width="92" height="62" style="flex:none;background:#dff3ff;border-radius:10px"><rect x="0" y="56" width="92" height="6" fill="#e07a5f"/>
    <polygon points="28,14 66,14 82,5 44,5" fill="#c58b5a"/><rect x="28" y="14" width="38" height="4" fill="#a0522d"/><line x1="66" y1="14" x2="66" y2="57" stroke="#a0522d" stroke-width="3"/><line x1="82" y1="5" x2="82" y2="52" stroke="#7a3e1d" stroke-width="3"/>
    <g stroke="${nt.dark}" stroke-width="2">${s}</g><line x1="28" y1="14" x2="28" y2="57" stroke="#a0522d" stroke-width="3"/></svg>`;
}
// ventana para elegir la red
function netPick(eq) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  choicePanel('🕸️', '¿A qué red quieres subir?', Object.values(NETS).map(nt => ({ id: nt.id, label: nt.btn, icon: netIcon(nt), say: nt.name, style: `background:${nt.col};box-shadow:0 4px 0 ${nt.dark};color:${nt.id === 'pared' ? '#333' : '#fff'}` })),
    id => netPlay(eq, NETS[id]), { voice: '¿A qué red quieres subir? Pirámide o pared.' });
}
function netPlay(eq, nt) {
  const HC = 'Toca la pantalla para subir la red';
  const busy = Math.random() < .45, nextKid = randLook(true);
  const Q = busy ? kidsLine(nt.steps * .5 + 6.3) : null; // fila de niños (10-60 s)
  let other = busy ? Object.assign(slideNew(), { L: randLook(true) }) : null;
  let ph = busy ? 'wait' : 'play', T = 0, started = false, last = false, endT = 0, ended = false, cs = 1;
  const me = slideNew(); let G = null;
  let idle = 0, hintOn = !busy, nextVoice = 10;
  if (busy) say('mama', KIDS_WAIT); else speak(HC, 'mama');
  const finish = () => { ph = 'end'; endT = 0; say('adrian', `${eq.name} se acabó ${eq.emoji}`); };
  enterScene({
    tap() {
      if (ph !== 'play' || me.ph !== 'climb' || me.step >= nt.steps || me.kv < me.step - .45) return;
      me.step++; idle = 0; hintOn = false; tone(420 + me.step * 55, .09, { type: 'triangle', vol: .12 }); sfx.rustle();
      if (!started) { started = true; T = 0; }
    },
    update(dt) {
      T += dt; if (Q) Q.update(dt);
      if (ph === 'wait') {
        const evo = netKidUpdate(other, dt, nt, true);
        if (evo === 'ground') { const r = Q.next([other.L], [G && { x: G.foot, y: G.gy + 1 * cs }]); if (r.me) { ph = 'play'; T = 0; other = null; hintOn = true; idle = 0; nextVoice = 10; speak('Ahora te toca a ti. ' + HC, 'mama'); } else other = Object.assign(slideNew(), { L: r.kids[0] }); } // un turno cada niño
        return;
      }
      if (ph === 'play') {
        const ev = netKidUpdate(me, dt, nt, false);
        if (ev === 'top') speak('¡Muy bien, Adrian!', 'mama');
        if (me.ph === 'climb') { // si no toca: vuelve a salir la mano y Mamá lo repite
          idle += dt;
          if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; speak(HC, 'mama'); }
          else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; speak(HC, 'mama'); }
        } else { idle = 0; hintOn = false; }
        if (started && T > eq.secs && !last) { last = true; if (me.ph === 'climb' && me.step === 0) finish(); else speak('Última vez', 'mama'); }
        else if (last && ev === 'ground') finish();
        return;
      }
      if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay niños esperando su turno.'); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86; cs = fitCs(W, H, nt.fit[0], nt.fit[1], 165); const x0 = W / 2 + nt.dx * cs, g = netGeo(nt, cs, x0, y); G = g;
      kidsBg(c, W, H, y, cs, 75);
      netBack(c, nt, g, cs, y);
      if (other) drawNetKid(c, other, g, cs, t, other.L);
      if (Q) Q.draw(c, g.foot - 16 * cs, g.gy + 1 * cs, cs, t);
      if (ph === 'wait') { }
      else if (ph === 'end') drawPerson(c, g.foot, g.gy + 1 * cs, AT(ADRIAN, cs), t, false, 'down');
      else drawNetKid(c, me, g, cs, t, ADRIAN);
      netFront(c, nt, g, cs, y);
      if (ph === 'end' && !Q) { const q = clamp(endT / 1.8, 0, 1); drawPerson(c, lerp(-20, g.foot - 16 * cs, q), g.gy + 1 * cs, AT(nextKid, cs), t, q < 1, 'right'); } // llega un niño a esperar
      if (ph === 'play' && hintOn && me.ph === 'climb') drawTapHint(c, Math.max(30, g.Rg(0).x - 30 * cs), g.Rg(g.N).y - 10 * cs, Math.min(cs, 2.2), t);
      const sub = ph === 'wait' ? 'Hay niños esperando. Esperar el turno…' : ph !== 'play' ? '' : me.ph === 'climb' ? `👆 Toca para subir (${me.step}/${nt.steps})` : me.ph === 'top' ? '👋 ¡Hola, Papá y Mamá!' : 'Bajando…';
      sceneTitle(c, `🕸️ ${nt.name}`, sub);
      if (ph === 'wait') Q.box(c, W); // cola: faltan N y ⏳ s
      else if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        if (last) outlinedText(c, '¡Última vez!', W / 2, 115, 26, '#e63946', '#fff');
        else { text(c, ph === 'wait' ? 'Esperando el turno' : 'Trepando', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff'); }
      }
    }
  });
}

/* ---------- TIROLINA (vista de lado; baja o alta; se juega tocando, igual que el tobogán) ----------
   Tocar = subir un escalón. Arriba, sentado en el asiento redondo, tocar = tirarse. Choca con el tope del muelle,
   rebota, se baja y vuelve andando tirando del asiento hasta la plataforma. 30 s desde el primer toque.
   Al acabar el tiempo: "Última vez" y se acaba al bajarse del asiento. */
const ZIPS = {
  baja: { id: 'baja', name: 'Tirolina baja', btn: 'Baja', steps: 4, len: 110, dur: 2.5, seat: '#4361ee', seatD: '#2b3a9e', col: '#4361ee', dark: '#2b3a9e', wood: true, fit: [168, 104] },
  alta: { id: 'alta', name: 'Tirolina alta', btn: 'Alta', steps: 7, len: 130, dur: 2.2, seat: '#e63946', seatD: '#a4161a', col: '#e63946', dark: '#a4161a', wood: false, fit: [188, 128] },
};
const ZIP_R = 42; // largo de la cuerda del asiento
// medidas: escalera (Rg), plataforma (LX..PX, PY), polea al salir (S) y al llegar (E), postes (A, B) y tope
function zipGeo(z, u, x0, y) {
  const N = z.steps, Hh = N * 8 * u, LX = x0 - (z.len + 46) / 2 * u + 14 * u, PX = LX + 14 * u, PY = y - Hh, R = ZIP_R * u;
  const Rg = s => ({ x: LX - 8 * u + 8 * u * s / N, y: y - 8 * u * s });
  const S = { x: PX + 4 * u, y: PY - 2 * u - R }, E = { x: PX + 4 * u + z.len * u, y: y - 10 * u - R };
  const dl = Math.hypot(E.x - S.x, E.y - S.y), dir = { x: (E.x - S.x) / dl, y: (E.y - S.y) / dl };
  const at = k => ({ x: S.x + dir.x * k * u, y: S.y + dir.y * k * u });
  const T = q => ({ x: lerp(S.x, E.x, q), y: lerp(S.y, E.y, q) });
  return { N, Hh, LX, PX, PY, R, Rg, S, E, dir, T, A: at(-9), B: at(dl / u + 15), stop: { x: E.x + dir.x * 4.5 * u, y: E.y + dir.y * 4.5 * u }, Tp: Rg(N), foot: LX - 14 * u, ang: Math.atan2(dir.y, dir.x) };
}
const zipBackDur = z => { const g = zipGeo(z, 1, 0, 0); return (g.E.x - 8 - g.foot) / 40; };
// dónde está el asiento según lo que hace el niño k: q (0 = salida, 1 = tope), sw (balanceo; + = hacia delante), who (quién va sentado)
function zipSeatState(k, z, t) {
  const bounce = tb => ({ q: 1 - .05 * Math.abs(Math.sin(tb * 7)) * Math.exp(-tb * 3), sw: -.22 * Math.exp(-tb * 8) + .5 * Math.sin(tb * 4.5) * Math.exp(-tb * 1.6) });
  if (k.ph === 'top') return { q: 0, sw: 0, who: k };
  if (k.ph === 'ride') { const r = clamp(k.t / z.dur, 0, 1); return { q: Math.pow(r, 1.5), sw: -.22 * smooth(Math.min(1, k.t / .6)), who: k }; }
  if (k.ph === 'arrive') return Object.assign(bounce(k.t), { who: k });
  if (k.ph === 'off') return Object.assign(bounce(k.t + 1.6), { who: null });
  if (k.ph === 'back') { const g = zipGeo(z, 1, 0, 0), kx = lerp(g.E.x - 8, g.foot, clamp(k.t / zipBackDur(z), 0, 1)), sx = clamp(kx + 12, g.S.x, g.E.x); return { q: (sx - g.S.x) / (g.E.x - g.S.x), sw: sx > g.S.x ? .1 : .04 * Math.sin(t * 1.7), who: null, cord: sx > g.S.x }; }
  return { q: 0, sw: .03 * Math.sin(t * 1.7), who: null };
}
// postes, cable, tope con muelle, plataforma y escalera (lo de detrás del niño)
function zipBack(c, z, g, u, y) {
  const MET = '#457b9d', MET2 = '#3b6787', HI = '#8ec5e6', W1 = '#a0522d', W2 = '#7a3e1d', W3 = '#c58b5a';
  const P1 = z.wood ? W1 : MET, P2 = z.wood ? W2 : MET2, PH = z.wood ? W3 : HI;
  const tube = (x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w * u; line(c, x1, y1, x2, y2); if (hi) { c.strokeStyle = hi; c.lineWidth = w * .3 * u; line(c, x1 - w * .22 * u, y1, x2 - w * .22 * u, y2); } };
  // suelo de goma bajo todo el recorrido
  c.fillStyle = '#c9654b'; rr(c, g.foot - 6 * u, y - 2 * u, g.B.x - g.foot + 12 * u, 6 * u, 2 * u);
  c.fillStyle = '#e07a5f'; rr(c, g.foot - 6 * u, y - 3.5 * u, g.B.x - g.foot + 12 * u, 5 * u, 2 * u);
  for (let i = 0; i < 70; i++) { c.fillStyle = i % 2 ? '#f0a48c' : '#c45c43'; circ(c, g.foot - 4 * u + ((i * 0.618) % 1) * (g.B.x - g.foot + 8 * u), y - 2.5 * u + ((i * 7) % 4) * u, .45 * u); }
  c.fillStyle = 'rgba(0,0,0,.12)'; ell(c, (g.LX + g.PX) / 2, y + 1 * u, 16 * u, 2.5 * u); ell(c, g.B.x, y + 1 * u, 6 * u, 1.8 * u);
  // poste del final con su cable de sujeción
  c.strokeStyle = '#6c757d'; c.lineWidth = .5 * u; line(c, g.B.x, g.B.y - 3 * u, g.B.x + 16 * u, y);
  tube(g.B.x, y, g.B.x, g.B.y - 6 * u, 3.4, P1, PH); c.fillStyle = '#6c757d'; ell(c, g.B.x, y, 3.6 * u, 1.2 * u); ell(c, g.B.x + 16 * u, y, 1.8 * u, .7 * u);
  // patas de la plataforma, poste de salida (atraviesa la plataforma) y escuadra
  [g.LX + 1 * u, g.PX - 1 * u].forEach(px => { tube(px, g.PY + 3 * u, px, y, 2.6, P1, PH); c.fillStyle = '#6c757d'; ell(c, px, y, 3 * u, 1.1 * u); });
  tube(g.A.x, y, g.A.x, g.A.y - 6 * u, 3.4, P1, PH);
  tube(g.A.x, g.A.y + 10 * u, g.A.x + 7 * u, g.A.y + 1 * u, 1.6, P2);
  // escalera: barra del fondo y peldaños
  const top = { x: g.Tp.x + 10 * u / g.N, y: g.Tp.y - 10 * u };
  tube(g.Rg(0).x + 3 * u, y - 2 * u, top.x + 3 * u, top.y - 2 * u, 1.8, P2);
  c.strokeStyle = z.wood ? W3 : '#adb5bd'; c.lineWidth = 1.4 * u; c.lineCap = 'round';
  for (let i = 1; i < g.N; i++) { const p = g.Rg(i); line(c, p.x, p.y, p.x + 3 * u, p.y - 2 * u); }
  tube(top.x + 3 * u, top.y - 2 * u, g.LX + 6 * u, g.PY - 13 * u, 1.4, P2); tube(g.LX + 6 * u, g.PY - 13 * u, g.A.x - 1 * u, g.PY - 13 * u, 1.4, P2); // barandilla del fondo
  // plataforma
  c.fillStyle = P2; rr(c, g.LX - 2 * u, g.PY, g.PX - g.LX + 3 * u, 3.5 * u, 1 * u); c.fillStyle = PH; c.fillRect(g.LX - 2 * u, g.PY, g.PX - g.LX + 3 * u, .8 * u);
  if (z.wood) { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = .4 * u; for (let i = 1; i < 4; i++) { const xx = lerp(g.LX - 2 * u, g.PX + 1 * u, i / 4); line(c, xx, g.PY + .8 * u, xx, g.PY + 3.5 * u); } }
  else { c.fillStyle = '#ced4da'; [g.LX + 1 * u, g.PX - 2 * u].forEach(bx => circ(c, bx, g.PY + 2 * u, .6 * u)); }
  // cable de acero, con brillo
  c.strokeStyle = '#495057'; c.lineWidth = 1 * u; line(c, g.A.x, g.A.y, g.B.x, g.B.y);
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = .3 * u; line(c, g.A.x, g.A.y - .3 * u, g.B.x, g.B.y - .3 * u);
  c.fillStyle = '#343a40'; circ(c, g.A.x, g.A.y, 1.4 * u); circ(c, g.B.x, g.B.y, 1.4 * u); // enganches del cable en los postes
  // muelle (zigzag) entre el tope y el poste del final
  const s0 = g.stop, s1 = { x: g.B.x - g.dir.x * 1.5 * u, y: g.B.y - g.dir.y * 1.5 * u }, nx = -g.dir.y, ny = g.dir.x;
  c.strokeStyle = '#adb5bd'; c.lineWidth = .7 * u; c.beginPath(); c.moveTo(s0.x, s0.y);
  for (let i = 1; i < 12; i++) { const k = i / 12, sd = (i % 2 ? 1 : -1) * 2 * u; c.lineTo(lerp(s0.x, s1.x, k) + nx * sd, lerp(s0.y, s1.y, k) + ny * sd); }
  c.lineTo(s1.x, s1.y); c.stroke();
  c.save(); c.translate(s0.x, s0.y); c.rotate(g.ang); c.fillStyle = '#e9a800'; rr(c, -1 * u, -3.4 * u, 3.4 * u, 6.8 * u, 1.2 * u); c.fillStyle = '#ffd166'; rr(c, -1 * u, -3.4 * u, 2.2 * u, 6.8 * u, 1 * u); c.restore(); // tope de goma
}
// lo que tapa al niño: la barra de delante de la escalera y la barandilla de delante
function zipFront(c, z, g, u, y) {
  const P1 = z.wood ? '#a0522d' : '#457b9d', PH = z.wood ? '#c58b5a' : '#8ec5e6', top = { x: g.Tp.x + 10 * u / g.N, y: g.Tp.y - 10 * u };
  c.lineCap = 'round';
  c.strokeStyle = P1; c.lineWidth = 1.9 * u; line(c, g.Rg(0).x, y, top.x, top.y); c.strokeStyle = PH; c.lineWidth = .6 * u; line(c, g.Rg(0).x - .4 * u, y, top.x - .4 * u, top.y);
  c.strokeStyle = P1; c.lineWidth = 1.6 * u; line(c, top.x, top.y, g.LX + 5 * u, g.PY - 11 * u); line(c, g.LX + 5 * u, g.PY - 11 * u, g.A.x - 1.5 * u, g.PY - 11 * u); line(c, g.LX + 5 * u, g.PY, g.LX + 5 * u, g.PY - 11 * u);
}
// polea, cuerda y asiento redondo (con el niño sentado si lo hay)
function zipSeatDraw(c, z, g, u, st, t) {
  const P = g.T(st.q), R = g.R, rl = R - 3 * u;
  c.save(); c.translate(P.x, P.y); c.rotate(g.ang); // polea sobre el cable
  c.fillStyle = '#6c757d'; circ(c, -2.2 * u, -.3 * u, 1.6 * u); circ(c, 2.2 * u, -.3 * u, 1.6 * u); c.fillStyle = '#343a40'; circ(c, -2.2 * u, -.3 * u, .5 * u); circ(c, 2.2 * u, -.3 * u, .5 * u);
  c.fillStyle = '#212529'; rr(c, -4.2 * u, .4 * u, 8.4 * u, 3.4 * u, 1.2 * u); c.fillStyle = '#495057'; rr(c, -3.8 * u, .6 * u, 7.6 * u, .8 * u, .4 * u);
  c.restore();
  c.save(); c.translate(P.x, P.y + 3 * u); c.rotate(-st.sw);
  rope(c, 0, 0, 0, rl, u, '#adb5bd', '#6c757d', .8);
  const k = st.who;
  if (k) { const L = k.L, sc = L.s * u, ride = k.ph === 'ride', arr = k.ph === 'arrive';
    c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, 0, rl + .9 * u, 6.5 * u, 1.6 * u); c.fillStyle = z.seatD; ell(c, 0, rl + .6 * u, 6.5 * u, 1.8 * u); c.fillStyle = z.seat; ell(c, 0, rl, 6.5 * u, 1.6 * u); // asiento
    drawSideSeated(c, -2.2 * u, rl - 1.2 * u, L, sc, { kick: ride ? .7 : arr ? clamp(.3 + st.sw * 1.5, -1, 1) : .15, lean: ride ? -.3 : undefined, hand: { x: 2.2 / L.s, y: -15 } });
  } else { c.fillStyle = z.seatD; ell(c, 0, rl + .6 * u, 6.5 * u, 1.8 * u); c.fillStyle = z.seat; ell(c, 0, rl, 6.5 * u, 1.6 * u); c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, -1.5 * u, rl - .3 * u, 2.5 * u, .6 * u); }
  c.fillStyle = '#343a40'; circ(c, 0, rl + .2 * u, .7 * u); // nudo
  c.restore();
  return { x: P.x + Math.sin(st.sw) * rl, y: P.y + 3 * u + Math.cos(st.sw) * rl };
}
// el niño cuando no va en el asiento: trepando, bajándose o volviendo andando tirando del asiento
function drawZipKid(c, k, z, g, u, t, seatPos, st) {
  const L = k.L;
  if (k.ph === 'climb') {
    const hd = s => { if (s <= g.N) { const p = g.Rg(s); return { x: p.x - .5 * u, y: p.y }; } const p = g.Tp; return { x: p.x + Math.min(10, (s - g.N) * 8) * u / g.N - .5 * u, y: p.y - Math.min(9, (s - g.N) * 8) * u }; };
    drawClimbPose(c, k.kv, g.Rg, hd, g.N, u, L);
  } else if (k.ph === 'off') drawPerson(c, g.E.x - 4 * u, g.Rg(0).y + 1 * u, AT(L, u), t, false, 'down');
  else if (k.ph === 'back') {
    const kx = lerp(g.E.x - 8 * u, g.foot, clamp(k.t / zipBackDur(z), 0, 1)), ky = g.Rg(0).y + 1 * u, walking = !k.stop && k.t < zipBackDur(z);
    if (st.cord && seatPos) { // cordel del asiento hasta la mano
      const hx = kx + 4 * u, hy = ky - 24 * L.s * u;
      c.strokeStyle = '#495057'; c.lineWidth = .8 * u; c.beginPath(); c.moveTo(seatPos.x, seatPos.y); c.quadraticCurveTo((seatPos.x + hx) / 2, Math.max(seatPos.y, hy) + 6 * u, hx, hy); c.stroke();
      drawPerson(c, kx, ky, AT(L, u), t, walking, 'left'); c.fillStyle = L.skin; circ(c, hx, hy, 1.4 * L.s * u);
    } else drawPerson(c, kx, ky, AT(L, u), t, walking, k.stop ? 'down' : 'left');
  }
}
function zipKidUpdate(k, dt, z, auto) {
  k.t += dt;
  if (k.ph === 'climb') {
    k.kv = Math.min(k.step, k.kv + dt * 3);
    if (auto && k.t > .5 && k.step < z.steps) { k.step++; k.t = 0; }
    if (k.kv >= z.steps) { k.ph = 'top'; k.t = 0; return 'top'; }
  } else if (k.ph === 'top') { if (auto && k.t > .8) { zipGo(k, z); return 'go'; } }
  else if (k.ph === 'ride') { if (k.t > z.dur) { k.ph = 'arrive'; k.t = 0; zipSpring(); return 'arrive'; } }
  else if (k.ph === 'arrive') { if (k.t > 1.6) { k.ph = 'off'; k.t = 0; return 'off'; } }
  else if (k.ph === 'off') { if (k.t > .6) { k.ph = 'back'; k.t = 0; noise(zipBackDur(z) * .8, { f: 'bandpass', freq: 900, q: 1.2, vol: .05, a: .3 }); return 'pull'; } }
  else if (k.ph === 'back' && !k.stop) { if (k.t > zipBackDur(z)) { k.ph = 'climb'; k.kv = 0; k.step = 0; k.t = 0; return 'foot'; } }
  return '';
}
// se tira: zumbido de la polea por el cable
function zipGo(k, z) {
  k.ph = 'ride'; k.t = 0;
  noise(z.dur + .1, { f: 'bandpass', freq: 500, freqTo: 1500, q: 2.5, vol: .22, a: .4 }); tone(110, z.dur, { type: 'sawtooth', vol: .035, to: 190, a: .4 });
}
// golpe contra el tope con muelle: "clonc" + "boing"
function zipSpring() { sfx.clack(); tone(160, .45, { type: 'sine', vol: .28, to: 420 }); tone(420, .35, { type: 'sine', vol: .14, to: 180, when: .14 }); }
// dibujo pequeño de cada tirolina para los botones
function zipIcon(z) {
  const hi = z.id === 'alta', top = hi ? 26 : 40, sy = hi ? 8 : 20, col = z.wood ? '#a0522d' : '#457b9d';
  let rungs = ''; for (let yy = 54; yy > top + 3; yy -= 7) rungs += `<line x1="${6 + (58 - yy) * .12}" y1="${yy}" x2="${13 + (58 - yy) * .12}" y2="${yy}"/>`;
  return `<svg viewBox="0 0 92 62" width="92" height="62" style="flex:none;background:#dff3ff;border-radius:10px">
    <rect x="0" y="56" width="92" height="6" fill="#e07a5f"/>
    <line x1="20" y1="${sy - 4}" x2="20" y2="58" stroke="${col}" stroke-width="3"/><line x1="86" y1="30" x2="86" y2="58" stroke="${col}" stroke-width="3"/>
    <g stroke="${col}" stroke-width="2"><line x1="5" y1="58" x2="${5 + (58 - top) * .12}" y2="${top}"/><line x1="12" y1="58" x2="${12 + (58 - top) * .12}" y2="${top}"/></g>
    <g stroke="${z.wood ? '#c58b5a' : '#adb5bd'}" stroke-width="1.6">${rungs}</g>
    <rect x="9" y="${top}" width="20" height="3" fill="${col}"/>
    <line x1="20" y1="${sy}" x2="86" y2="33" stroke="#495057" stroke-width="1.4"/>
    <line x1="${hi ? 50 : 52}" y1="${hi ? 20 : 27}" x2="${hi ? 50 : 52}" y2="${hi ? 38 : 45}" stroke="#6c757d" stroke-width="1.4"/>
    <ellipse cx="${hi ? 50 : 52}" cy="${hi ? 39 : 46}" rx="6" ry="2" fill="${z.seat}"/><rect x="80" y="30" width="3" height="6" fill="#ffd166"/></svg>`;
}
// ventana para elegir la tirolina
function zipPick(eq) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  choicePanel('🚡', '¿A qué tirolina quieres subir?', Object.values(ZIPS).map(z => ({ id: z.id, label: z.btn, icon: zipIcon(z), say: z.name, style: `background:${z.col};box-shadow:0 4px 0 ${z.dark};color:#fff` })),
    id => zipPlay(eq, ZIPS[id]), { voice: '¿A qué tirolina quieres subir? Baja o alta.' });
}
function zipPlay(eq, z) {
  const HC = 'Toca la pantalla para subir la escalera', HT = 'Toca para tirarte';
  const busy = Math.random() < .45, nextKid = randLook(true);
  const Q = busy ? kidsLine(z.steps * .5 + 1.3 + z.dur + 2.2 + zipBackDur(z)) : null; // fila de niños (10-60 s)
  let other = busy ? Object.assign(slideNew(), { L: randLook(true) }) : null;
  let ph = busy ? 'wait' : 'play', T = 0, started = false, last = false, endT = 0, ended = false, cs = 1;
  const me = Object.assign(slideNew(), { L: ADRIAN }); let G = null;
  let idle = 0, hintOn = !busy, nextVoice = 10, seenTop = false;
  const hintVoice = () => speak(me.ph === 'top' ? HT : HC, 'mama');
  if (busy) say('mama', KIDS_WAIT); else speak(HC, 'mama');
  const finish = () => { ph = 'end'; endT = 0; me.stop = true; say('adrian', `${eq.name} se acabó ${eq.emoji}`); };
  enterScene({
    tap() {
      if (ph !== 'play') return;
      if (me.ph === 'climb' && me.step < z.steps && me.kv > me.step - .45) {
        me.step++; idle = 0; hintOn = false; tone(420 + me.step * 55, .09, { type: 'triangle', vol: .12 }); sfx.clack();
        if (!started) { started = true; T = 0; }
      } else if (me.ph === 'top') { idle = 0; hintOn = false; zipGo(me, z); }
    },
    update(dt) {
      T += dt; if (Q) Q.update(dt);
      if (ph === 'wait') {
        const ev = zipKidUpdate(other, dt, z, true);
        if (ev === 'foot') { const r = Q.next([other.L], [G && { x: G.foot, y: VH * .86 + 1 * cs }]); if (r.me) { ph = 'play'; T = 0; other = null; hintOn = true; idle = 0; nextVoice = 10; speak('Ahora te toca a ti. ' + HC, 'mama'); } else other = Object.assign(slideNew(), { L: r.kids[0] }); } // un turno cada niño
        return;
      }
      if (ph === 'play') {
        const ev = zipKidUpdate(me, dt, z, false);
        if (ev === 'top' && !seenTop) { seenTop = true; hintOn = true; idle = 0; nextVoice = 10; speak(HT, 'mama'); }
        if (me.ph === 'climb' || me.ph === 'top') { // si no toca: vuelve a salir la mano y Mamá lo repite
          idle += dt;
          if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; hintVoice(); }
          else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; hintVoice(); }
        } else { idle = 0; hintOn = false; }
        if (started && T > eq.secs && !last) { last = true; if (me.ph === 'back' || me.ph === 'off' || (me.ph === 'climb' && me.step === 0)) finish(); else speak('Última vez', 'mama'); }
        else if (last && ev === 'off') finish();
        return;
      }
      if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay niños esperando su turno.'); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86; cs = fitCs(W, H, z.fit[0], z.fit[1], 165); const x0 = W / 2, g = zipGeo(z, cs, x0, y); G = g;
      kidsBg(c, W, H, y, cs, 0);
      zipBack(c, z, g, cs, y);
      const rider = ph === 'wait' ? other : me, st = zipSeatState(rider, z, t);
      if (rider.ph === 'climb') drawZipKid(c, rider, z, g, cs, t, null, st);
      const sp = zipSeatDraw(c, z, g, cs, st, t);
      if (Q) Q.draw(c, g.foot - 14 * cs, y + 1 * cs, cs, t);
      zipFront(c, z, g, cs, y);
      if (rider.ph === 'off' || rider.ph === 'back') drawZipKid(c, rider, z, g, cs, t, sp, st); // por delante de todo
      if (rider.ph === 'ride' && zipSeatState(rider, z, t).q < .9) outlinedText(c, '¡Yujuuu!', sp.x, sp.y - 40 * cs, 4 * cs + 8, '#fff', '#e76f51');
      if (ph === 'end' && !Q) { const q = clamp(endT / 1.8, 0, 1); drawPerson(c, lerp(-20, g.foot - 14 * cs, q), y + 1 * cs, AT(nextKid, cs), t, q < 1, 'right'); } // llega un niño a esperar
      const hu = Math.min(cs, 2.2);
      if (ph === 'play' && hintOn) {
        if (me.ph === 'climb') drawTapHint(c, Math.max(30, g.LX - 34 * cs), y - g.Hh - 22 * cs, hu, t);
        else if (me.ph === 'top') drawTapHint(c, g.S.x + 26 * cs, g.S.y + g.R - 6 * cs, hu, t);
      }
      const sub = ph === 'wait' ? 'Hay niños esperando. Esperar el turno…' : ph !== 'play' ? '' : me.ph === 'climb' ? `👆 Toca para subir (${me.step}/${z.steps})` : me.ph === 'top' ? `👆 ${HT}` : me.ph === 'back' ? 'Llevando el asiento…' : '';
      sceneTitle(c, `🚡 ${z.name}`, sub);
      if (ph === 'wait') Q.box(c, W); // cola: faltan N y ⏳ s
      else if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        if (last) outlinedText(c, '¡Última vez!', W / 2, 115, 26, '#e63946', '#fff');
        else { text(c, ph === 'wait' ? 'Esperando el turno' : 'En la tirolina', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff'); }
      }
    }
  });
}

/* ---------- BALANCÍN (vista de lado; con Papá o Mamá; se juega tocando) ----------
   Cada toque = Adrian empuja el suelo con los pies, su lado sube y vuelve a bajar (un viaje). Si deja de tocar,
   se queda parado con Adrian abajo. 30 s desde el primer toque. Al acabar el tiempo: "Última vez" y se acaba al bajar. */
const SAW = { A: .26, Lh: 55, cyc: 1.5 }; // ángulo máximo, media tabla y lo que dura un viaje (s)
const sawAng = p => -SAW.A * Math.cos(TAU * p); // p = 0 Adrian abajo, .5 arriba, 1 abajo otra vez
// piernas: dobladas con los pies en el suelo cuando su lado está abajo; estiradas al empujar; colgando arriba
function sawKick(p, low) { // low = su lado toca el suelo en p = 0 (Adrian) o en p = .5 (el otro)
  // el adulto (piernas más largas) apoya los pies hacia delante en vez de doblarlas hacia atrás
  if (p == null) return low ? -1 : .6;
  const d = low ? Math.min(p, 1 - p) : Math.abs(p - .5);
  if (low && p < .15) return lerp(-1, .7, p / .15); // empujón
  if (!low) return d < .15 ? lerp(.15, .6, d / .15) : .6;
  return d < .15 ? lerp(-1, .35, d / .15) : .35;
}
// tabla, asideros, ruedas de goma, soporte y los dos niños (L1 a la izquierda mirando a la derecha; L2 a la derecha, mirando a la izquierda)
function seesawDraw(c, u, x0, y, a, L1, L2, k1, k2) {
  const Lh = SAW.Lh * u, py = y - 4 * u - Math.sin(SAW.A) * Lh, ca = Math.cos(a), sa = Math.sin(a);
  const B = d => ({ x: x0 + ca * d, y: py + sa * d }); // punto de la tabla a d del centro (d < 0 = lado de Adrian); a > 0 = Adrian arriba
  c.fillStyle = 'rgba(0,0,0,.14)'; ell(c, x0, y + 1 * u, Lh + 4 * u, 3 * u);
  [-1, 1].forEach(s => { const gx = x0 + s * Math.cos(SAW.A) * (Lh - 4 * u); c.fillStyle = '#212529'; c.beginPath(); c.arc(gx, y, 4 * u, Math.PI, TAU); c.fill(); c.fillStyle = '#495057'; c.beginPath(); c.arc(gx, y, 2 * u, Math.PI, TAU); c.fill(); }); // ruedas de goma donde golpea
  // soporte del fondo
  c.fillStyle = '#3b6787'; poly(c, [x0 - 7 * u, y, x0 + 9 * u, y, x0 + 4 * u, py, x0 - 2 * u, py]);
  // tabla de madera (girada)
  c.save(); c.translate(x0, py); c.rotate(a);
  c.fillStyle = '#b5763a'; rr(c, -Lh, -1.6 * u, Lh * 2, 3.6 * u, 1.4 * u); c.fillStyle = '#e9b872'; rr(c, -Lh, -1.6 * u, Lh * 2, 1.6 * u, .8 * u);
  c.strokeStyle = 'rgba(120,70,20,.35)'; c.lineWidth = .35 * u; for (let i = -3; i <= 3; i++) if (i) line(c, i * Lh / 4, -1.4 * u, i * Lh / 4 + 6 * u, -1.4 * u);
  [-1, 1].forEach(s => { c.fillStyle = '#e63946'; rr(c, s * (Lh - 6 * u) - 6 * u, -3.2 * u, 12 * u, 2 * u, 1 * u); }); // asientos acolchados
  c.restore();
  // asideros (perpendiculares a la tabla) y dónde se agarran
  const grip = s => { const b = B(s * (Lh - 17 * u)), nx = sa, ny = -ca, top = { x: b.x + nx * 11 * u, y: b.y + ny * 11 * u };
    c.lineCap = 'round'; c.strokeStyle = '#1d3557'; c.lineWidth = 1.8 * u; line(c, b.x, b.y, top.x, top.y); c.strokeStyle = '#8ec5e6'; c.lineWidth = .5 * u; line(c, b.x - .5 * u, b.y, top.x - .5 * u, top.y);
    c.fillStyle = '#e63946'; circ(c, top.x, top.y, 1.6 * u); return top; };
  const g1 = grip(-1), g2 = grip(1);
  // niños sentados (siempre derechos), con las manos en el asidero
  const rider = (L, s, kick, gp) => {
    if (!L) return; const sp = B(s * (Lh - 6 * u)), hx = sp.x, hy = sp.y - 3.6 * u, S2 = L.s * u;
    c.save(); c.translate(hx, hy); if (s > 0) c.scale(-1, 1);
    drawSideSeated(c, 0, 0, L, S2, { kick, hand: { x: Math.abs(gp.x - hx) / S2, y: (gp.y - hy) / S2 } }); c.restore();
  };
  rider(L1, -1, k1, g1); rider(L2, 1, k2, g2);
  // soporte de delante con el eje y los tornillos
  c.fillStyle = '#457b9d'; poly(c, [x0 - 9 * u, y, x0 + 7 * u, y, x0 + 2.5 * u, py + 1 * u, x0 - 3.5 * u, py + 1 * u]); c.fillStyle = '#8ec5e6'; poly(c, [x0 - 9 * u, y, x0 - 6 * u, y, x0 - 2.5 * u, py + 1 * u, x0 - 3.5 * u, py + 1 * u]);
  c.fillStyle = '#6c757d'; ell(c, x0 - 1 * u, y, 9 * u, 1.4 * u);
  c.fillStyle = '#1d3557'; circ(c, x0, py, 2.6 * u); c.fillStyle = '#ced4da'; circ(c, x0, py, 1 * u);
  return B(-(Lh - 6 * u));
}
function seesawPlay(eq, partner) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  const HC = 'Toca la pantalla para subir';
  const busy = Math.random() < .45, nextKid = randLook(true);
  let o1 = randLook(true), o2 = randLook(true);
  const Q = busy ? kidsLine(SAW.cyc * 10, { per: 2, pair: partner, max: 3 }) : null; // fila de niños (10-60 s), de dos en dos
  let ph = busy ? 'wait' : 'play', T = 0, started = false, last = false, endT = 0, ended = false, cs = 1;
  let p = null, queued = false, idle = 0, hintOn = !busy, nextVoice = 10, wp = 0;
  if (busy) say('mama', KIDS_WAIT); else speak(HC, 'mama');
  const finish = () => { ph = 'end'; endT = 0; say('adrian', `${eq.name} se acabó ${eq.emoji}`); };
  const sawSnd = (p0, p1) => { // golpe al tocar el suelo cada lado y crujido al pasar por el medio
    if (p0 < .5 && p1 >= .5) sfx.thump();
    if ((p0 < .25 && p1 >= .25) || (p0 < .75 && p1 >= .75)) sfx.creak();
  };
  const push = () => { p = 0; tone(300, .12, { type: 'triangle', vol: .1, to: 420 }); noise(.12, { f: 'bandpass', freq: 600, vol: .12 }); }; // empujón con los pies
  enterScene({
    tap() {
      if (ph !== 'play') return;
      idle = 0; hintOn = false;
      if (!started) { started = true; T = 0; }
      if (last) return;
      if (p == null) push(); else if (p > .6) queued = true;
    },
    update(dt) {
      T += dt; if (Q) Q.update(dt);
      if (ph === 'wait') {
        const w0 = wp; wp = (wp + dt / SAW.cyc) % 1; if (wp < w0) sfx.thump(); else sawSnd(w0, wp);
        if (w0 > wp && Q.tA > SAW.cyc * 10) { const r = Q.next([o1, o2], [{ x: VW / 2 - 34 * cs, y: VH * .86 + 1 * cs }, { x: VW / 2 + 46 * cs, y: VH * .86 + 1 * cs }]); if (r.me) { ph = 'play'; T = 0; hintOn = true; idle = 0; nextVoice = 10; speak('Ahora te toca a ti. ' + HC, 'mama'); } else { o1 = r.kids[0]; o2 = r.kids[1] || randLook(true); } } // turno de cada pareja
        return;
      }
      if (ph === 'play') {
        if (p != null) {
          const p0 = p; p += dt / SAW.cyc; sawSnd(p0, Math.min(p, 1));
          if (p >= 1) { sfx.thump(); p = null; if (last) { finish(); return; } if (queued) { queued = false; push(); } }
        } else { // parado con Adrian abajo: si no toca, vuelve a salir la mano y Mamá lo repite
          idle += dt;
          if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; speak(HC, 'mama'); }
          else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; speak(HC, 'mama'); }
        }
        if (started && T > eq.secs && !last) { last = true; queued = false; if (p == null) finish(); else speak('Última vez', 'mama'); }
        return;
      }
      if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay niños esperando su turno.'); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86; cs = fitCs(W, H, 170, 76, 165); const x0 = W / 2 + 6 * cs;
      kidsBg(c, W, H, y, cs, 72);
      let seat;
      if (ph === 'wait') {
        seat = seesawDraw(c, cs, x0, y, sawAng(wp), o1, o2, sawKick(wp, true), sawKick(wp, false));
      } else {
        seat = seesawDraw(c, cs, x0, y, sawAng(p == null ? 0 : p), ADRIAN, partner, sawKick(p, true), sawKick(p, false));
      }
      if (Q) Q.draw(c, x0 - 68 * cs, y + 1 * cs, cs, t);
      if (ph === 'end' && !Q) { const q = clamp(endT / 1.8, 0, 1); drawPerson(c, lerp(-20, x0 - 74 * cs, q), y + 1 * cs, AT(nextKid, cs), t, q < 1, 'right'); } // llega un niño a esperar
      if (ph === 'play' && hintOn && p == null) drawTapHint(c, Math.max(30, seat.x - 6 * cs), seat.y - 50 * cs, Math.min(cs, 2.2), t);
      if (ph === 'play' && p != null && p > .3 && p < .7) outlinedText(c, '¡Arriba!', seat.x, seat.y - 44 * cs, 4 * cs + 8, '#fff', '#e76f51');
      sceneTitle(c, `⚖️ ${eq.name} con ${partner === PAPA ? 'Papá' : 'Mamá'}`, ph === 'wait' ? 'Hay niños esperando. Esperar el turno…' : ph === 'play' && p == null && !last ? `👆 ${HC}` : '');
      if (ph === 'wait') Q.box(c, W); // cola: faltan N y ⏳ s
      else if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        if (last) outlinedText(c, '¡Última vez!', W / 2, 115, 26, '#e63946', '#fff');
        else { text(c, ph === 'wait' ? 'Esperando el turno' : 'En el balancín', W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff'); }
      }
    }
  });
}

/* ---------- ARENERO (vista de lado; se juega tocando) ----------
   Cada toque = una palada de arena al cubo (4 paladas). Lleno: un toque = vuelca el cubo y sale un castillo.
   Después Adrian se arrastra sentado un poco hacia atrás y empieza otro. A veces hay otro niño jugando al fondo (no se espera turno).
   30 s desde el primer toque. Al acabar el tiempo: "Última vez" y se acaba al hacer ese castillo. */
const SAND = { fills: 4, slots: 5, step: 14, dig: .9, castle: 1.7, scoot: .6 };
// cubo: (x, base) = centro de abajo; fill 0..1; rot = girado (Math.PI = boca abajo)
function drawBucket(c, x, base, u, fill, rot, col = '#4361ee', dark = '#2b3a9e') {
  c.save(); c.translate(x, base - 4 * u); c.rotate(rot);
  c.fillStyle = col; poly(c, [-3.2 * u, 4 * u, 3.2 * u, 4 * u, 4.3 * u, -4 * u, -4.3 * u, -4 * u]);
  c.fillStyle = dark; poly(c, [-3.2 * u, 4 * u, -2 * u, 4 * u, -2.8 * u, -4 * u, -4.3 * u, -4 * u]); // sombra
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(1.2 * u, -3 * u, .8 * u, 6 * u); // brillo
  c.fillStyle = dark; rr(c, -4.6 * u, -4.6 * u, 9.2 * u, 1.4 * u, .6 * u); // borde
  c.fillStyle = '#1b2a6b'; ell(c, 0, -4.6 * u, 4 * u, .9 * u); // boca
  if (fill > 0) { c.fillStyle = '#d9b26f'; ell(c, 0, -4.6 * u, 3.8 * u * Math.min(1, .5 + fill * .5), .8 * u); if (fill >= 1) { c.fillStyle = '#e8c88c'; c.beginPath(); c.ellipse(0, -4.8 * u, 3.6 * u, 1.6 * u, 0, Math.PI, TAU); c.fill(); } }
  c.strokeStyle = '#ced4da'; c.lineWidth = .5 * u; c.beginPath(); c.ellipse(0, -4.4 * u, 4.4 * u, 4 * u, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); // asa
  c.restore();
}
// castillo de arena (la forma del cubo, boca abajo, con almenas); g = cuánto se ve (0..1)
function drawSandCastle(c, x, base, u, g) {
  if (g <= 0) return; c.save(); c.globalAlpha = Math.min(1, g); c.translate(x, base);
  c.fillStyle = 'rgba(0,0,0,.12)'; ell(c, .8 * u, 0, 6 * u, 1.2 * u);
  c.fillStyle = '#e0b878'; poly(c, [-4.3 * u, 0, 4.3 * u, 0, 3.2 * u, -8 * u, -3.2 * u, -8 * u]);
  c.fillStyle = '#c99b55'; poly(c, [-4.3 * u, 0, -2.8 * u, 0, -2 * u, -8 * u, -3.2 * u, -8 * u]); // lado en sombra
  c.strokeStyle = 'rgba(150,105,50,.35)'; c.lineWidth = .35 * u; line(c, -4 * u, -2.6 * u, 4 * u, -2.6 * u); line(c, -3.6 * u, -5.4 * u, 3.6 * u, -5.4 * u); // marcas del cubo
  c.fillStyle = '#e0b878'; for (let i = -1; i <= 1; i++) c.fillRect(i * 2.3 * u - .9 * u, -9.6 * u, 1.8 * u, 1.8 * u); // almenas
  c.fillStyle = '#7a5230'; c.fillRect(-.5 * u, -5.2 * u, 1 * u, 1.6 * u); // ventanita
  c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(1.4 * u, -7.5 * u, .6 * u, 6.5 * u);
  c.restore();
}
// pala de juguete: mango desde la mano con un ángulo; la arena va en la pala si carry
function drawShovel(c, hx, hy, u, ang, carry) {
  c.save(); c.translate(hx, hy); c.rotate(ang); c.lineCap = 'round';
  c.strokeStyle = '#f4a261'; c.lineWidth = .9 * u; line(c, -1 * u, 0, 5.5 * u, 0);
  c.fillStyle = '#e63946'; poly(c, [5 * u, -1.6 * u, 8.6 * u, -1.9 * u, 9 * u, 1.9 * u, 5 * u, 1.6 * u]);
  if (carry) { c.fillStyle = '#d9b26f'; c.beginPath(); c.ellipse(7 * u, -1.6 * u, 2 * u, 1.1 * u, 0, Math.PI, TAU); c.fill(); }
  c.restore();
  return { x: hx + Math.cos(ang) * 7.5 * u, y: hy + Math.sin(ang) * 7.5 * u };
}
function sandPlay(eq) {
  if (!kidsOpen()) { say('mama', 'El parque infantil está cerrado.'); return; }
  const HC = 'Toca la pantalla para llenar el cubo', HT = 'Toca para hacer el castillo';
  const friend = Math.random() < .5 ? randLook(true) : null;
  let T = 0, started = false, last = false, endT = 0, ended = false, ph = 'play', cs = 1;
  let fill = 0, anim = null, queued = false, slot = 0, idle = 0, hintOn = true, nextVoice = 10, seenFull = false;
  const castles = []; // { i: posición, t: cuándo apareció }
  speak(HC, 'mama');
  const finish = () => { ph = 'end'; endT = 0; say('adrian', `${eq.name} se acabó ${eq.emoji}`); };
  const dig = () => { anim = { k: 'dig', t: 0, poured: false }; sfx.scratch(); };
  enterScene({
    tap() {
      if (ph !== 'play') return;
      idle = 0; hintOn = false;
      if (!started) { started = true; T = 0; }
      if (!anim && fill < SAND.fills) dig();
      else if (anim && anim.k === 'dig' && anim.t > SAND.dig * .65 && fill < SAND.fills - 1) queued = true;
      else if (!anim && fill >= SAND.fills) { anim = { k: 'castle', t: 0, ev: 0 }; }
    },
    update(dt) {
      T += dt;
      if (ph === 'end') {
        endT += dt;
        if (endT > 3.5 && !ended) { ended = true; leaveScene(); passTime(6); S.joy = clamp(S.joy + 8, 0, 100); backInRoom(eq.id); benchParents(); say('mama', 'Hay que lavarse las manos.'); }
        return;
      }
      if (anim) {
        anim.t += dt;
        if (anim.k === 'dig') {
          if (!anim.poured && anim.t > SAND.dig * .8) { anim.poured = true; fill++; noise(.3, { f: 'bandpass', freq: 2500, vol: .12, a: .05 }); }
          if (anim.t >= SAND.dig) {
            anim = null;
            if (fill >= SAND.fills && !seenFull) { seenFull = true; hintOn = true; idle = 0; nextVoice = 10; speak(HT, 'mama'); }
            if (queued) { queued = false; if (fill < SAND.fills) dig(); }
          }
        } else if (anim.k === 'castle') {
          const a = anim.t / SAND.castle;
          if (anim.ev === 0 && a > .53) { anim.ev = 1; sfx.thump(); }
          if (anim.ev === 1 && a > .6) { anim.ev = 2; tone(700, .06, { type: 'triangle', vol: .08 }); tone(700, .06, { type: 'triangle', vol: .08, when: .15 }); } // palmaditas
          if (anim.ev === 2 && a > .72) { anim.ev = 3; const i = Math.min(slot, SAND.slots - 1); for (let j = castles.length - 1; j >= 0; j--) if (castles[j].i === i) castles.splice(j, 1); castles.push({ i, t: T }); noise(.2, { f: 'bandpass', freq: 1200, vol: .1 }); }
          if (a >= 1) {
            fill = 0;
            if (last) { anim = null; finish(); return; }
            if (slot < SAND.slots - 1) { anim = { k: 'scoot', t: 0 }; sfx.rustle(); } else anim = null;
          }
        } else if (anim.k === 'scoot' && anim.t >= SAND.scoot) { slot++; anim = null; }
      } else if (ph === 'play') { // si no toca: vuelve a salir la mano y Mamá lo repite
        idle += dt; const hv = () => speak(fill >= SAND.fills ? HT : HC, 'mama');
        if (!hintOn && idle > 5) { hintOn = true; nextVoice = idle + 10; hv(); }
        else if (hintOn && idle > nextVoice) { nextVoice = idle + 10; hv(); }
      }
      if (started && T > eq.secs && !last) {
        last = true; queued = false;
        if (!anim && fill === 0) finish();
        else if (!(anim && anim.k === 'scoot')) speak('Última vez', 'mama');
        else { anim = null; slot++; finish(); }
      }
    },
    draw(c, t) {
      const W = VW, H = VH, y = H * .86; cs = fitCs(W, H, 150, 62, 165); const u = cs, x0 = W / 2;
      kidsBg(c, W, H, y, cs, 0);
      const bx0 = x0 - 72 * u, bx1 = x0 + 58 * u, sy = y - 7 * u, backY = y - 15 * u;
      // arenero: pared del fondo, arena con motitas
      c.fillStyle = '#7a3e1d'; c.fillRect(bx0 + 6 * u, backY - 4 * u, bx1 - bx0 - 12 * u, 4 * u); c.fillStyle = '#a0522d'; c.fillRect(bx0 + 6 * u, backY - 4 * u, bx1 - bx0 - 12 * u, 1.2 * u);
      c.fillStyle = '#e8c88c'; poly(c, [bx0 + 6 * u, backY, bx1 - 6 * u, backY, bx1, y - 4 * u, bx0, y - 4 * u]);
      c.fillStyle = '#dcb877'; poly(c, [bx0 + 6 * u, backY, bx1 - 6 * u, backY, bx1 - 4 * u, backY + 3 * u, bx0 + 4 * u, backY + 3 * u]);
      for (let i = 0; i < 120; i++) { const a = (i * .618) % 1, b = (i * .377) % 1; c.fillStyle = i % 3 ? '#cfa765' : '#f3dcab'; circ(c, lerp(bx0 + 6 * u, bx1 - 6 * u, a) + (b - .5) * 8 * u, lerp(backY + 1 * u, y - 4.5 * u, b), .35 * u); }
      // el otro niño, al fondo, cavando con su cubo rojo y su castillo
      if (friend) {
        const fx = x0 + 46 * u, fy = backY + 2 * u, sc = friend.s * u * .9, dg = Math.sin(t * 4);
        drawSandCastle(c, x0 + 27 * u, fy + 1 * u, u * .9, 1);
        drawBucket(c, x0 + 37 * u, fy + 1 * u, u * .9, 0, 0, '#e63946', '#a4161a');
        c.save(); c.translate(fx, fy); c.scale(-1, 1); drawSideSeated(c, 0, 0, friend, sc, { kick: .3, lean: .2, hand: { x: 9, y: -4 + dg * 3 } }); c.restore();
      }
      // dónde está Adrian (se arrastra hacia atrás después de cada castillo)
      const sc0 = anim && anim.k === 'scoot' ? smooth(anim.t / SAND.scoot) : 0;
      const hx = x0 + 4 * u - (slot + sc0) * SAND.step * u, hy = sy - .5 * u - (sc0 > 0 ? Math.sin(sc0 * Math.PI) * 1.2 * u : 0);
      const spotX = i => x0 + 18 * u - i * SAND.step * u; // donde se hace el castillo i
      castles.forEach(k => drawSandCastle(c, spotX(k.i), sy + .5 * u, u, 1));
      // cubo, pala y manos según lo que esté haciendo
      const bX = spotX(Math.min(slot, SAND.slots - 1)), S2 = ADRIAN.s * u;
      let bucket = { x: bX, base: sy + .5 * u, rot: 0, fill: fill / SAND.fills }, hand = { x: hx + 9 * u, y: sy - 7 * u }, shovel = { ang: .5, carry: false, show: true }, lean = .05, pour = 0;
      if (anim && anim.k === 'dig') {
        const s = anim.t / SAND.dig, rest = { x: hx + 9 * u, y: sy - 7 * u }, dg = { x: hx + 7 * u, y: sy - 3 * u }, top = { x: bX - 9 * u, y: sy - 13 * u };
        if (s < .3) { const k = smooth(s / .3); hand = { x: lerp(rest.x, dg.x, k), y: lerp(rest.y, dg.y, k) }; shovel.ang = lerp(.5, 1.1, k); lean = lerp(.05, .25, k); }
        else if (s < .7) { const k = smooth((s - .3) / .4); hand = { x: lerp(dg.x, top.x, k), y: lerp(dg.y, top.y, k) - Math.sin(k * Math.PI) * 3 * u }; shovel.ang = lerp(1.1, .05, k); shovel.carry = true; lean = lerp(.25, .2, k); }
        else { const k = (s - .7) / .3; hand = { x: lerp(top.x, rest.x, smooth(Math.max(0, k - .5) * 2)), y: lerp(top.y, rest.y, smooth(Math.max(0, k - .5) * 2)) }; shovel.ang = k < .5 ? lerp(.05, 1.4, smooth(k * 2)) : lerp(1.4, .5, smooth((k - .5) * 2)); shovel.carry = k < .3; pour = k < .6 ? k : 0; lean = .2; }
      } else if (anim && anim.k === 'castle') {
        const a = anim.t / SAND.castle; shovel.show = false; lean = .3;
        let up = 0, rot = 0;
        if (a < .2) up = smooth(a / .2) * 6;
        else if (a < .45) { up = 6; rot = smooth((a - .2) / .25) * Math.PI; }
        else if (a < .53) { up = 6 * (1 - smooth((a - .45) / .08)); rot = Math.PI; }
        else if (a < .72) { up = 0; rot = Math.PI; }
        else if (a < .88) { up = smooth((a - .72) / .16) * 12; rot = Math.PI; }
        else { up = 12; rot = Math.PI * (1 - smooth((a - .88) / .12)); }
        const pat = a >= .53 && a < .72 ? Math.abs(Math.sin((a - .53) / .19 * Math.PI * 2)) * 2 * u : 0;
        bucket = { x: bX, base: sy + .5 * u - up * u, rot, fill: a < .5 ? 1 : 0 };
        hand = { x: bX - 4.5 * u, y: sy - 4 * u - up * u - pat };
      } else if (anim && anim.k === 'scoot') {
        const nX = spotX(slot + 1), k = smooth(anim.t / SAND.scoot);
        bucket = { x: lerp(bX, nX, k), base: sy + .5 * u - Math.sin(k * Math.PI) * 4 * u, rot: 0, fill: 0 };
        hand = { x: bucket.x - 4.5 * u, y: bucket.base - 4 * u }; shovel.show = false;
      }
      const last2 = anim && anim.k === 'castle' && anim.t / SAND.castle >= .72; // al levantar el cubo se ve el castillo
      if (last2) { const i = Math.min(slot, SAND.slots - 1); if (!castles.some(k => k.i === i)) drawSandCastle(c, spotX(i), sy + .5 * u, u, 1); }
      drawBucket(c, bucket.x, bucket.base, u, bucket.fill, bucket.rot);
      drawSideSeated(c, hx, hy, ADRIAN, S2, { kick: .25, lean, hand: { x: (hand.x - hx) / S2, y: (hand.y - hy) / S2 } });
      if (shovel.show) {
        const tip = drawShovel(c, hand.x, hand.y, u, shovel.ang, shovel.carry);
        if (pour > 0) for (let i = 0; i < 6; i++) { const f = ((pour * 3 + i / 6) % 1); c.fillStyle = '#d9b26f'; circ(c, tip.x + (i % 3 - 1) * .6 * u, tip.y + f * 5 * u, .5 * u); } // arena cayendo
      }
      // pared de delante del arenero (tapa las piernas), con esquinas
      c.fillStyle = '#7a3e1d'; c.fillRect(bx0, y - 5 * u, bx1 - bx0, 6.5 * u); c.fillStyle = '#a0522d'; c.fillRect(bx0, y - 5 * u, bx1 - bx0, 4.5 * u); c.fillStyle = '#c58b5a'; c.fillRect(bx0, y - 5 * u, bx1 - bx0, 1.1 * u);
      c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = .35 * u; for (let xx = bx0 + 18 * u; xx < bx1; xx += 26 * u) line(c, xx, y - 3.9 * u, xx, y - .5 * u);
      [bx0, bx1].forEach(xx => { c.fillStyle = '#6b3415'; c.fillRect(xx - 1.6 * u, y - 7 * u, 3.2 * u, 8.5 * u); c.fillStyle = '#8b4a22'; c.fillRect(xx - 1.6 * u, y - 7 * u, 3.2 * u, 1 * u); });
      if (ph === 'play' && hintOn && !anim) drawTapHint(c, Math.min(W - 30, bX + 4 * u), sy - 30 * u, Math.min(cs, 2.2), t);
      const sub = ph !== 'play' || anim ? '' : fill >= SAND.fills ? `👆 ${HT}` : `👆 Toca para llenar el cubo (${fill}/${SAND.fills})`;
      sceneTitle(c, `${eq.emoji} ${eq.name}`, sub);
      if (ph === 'play' && started) {
        const left = Math.max(0, Math.ceil(eq.secs - T));
        c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, W / 2 - 95, 80, 190, 70, 18);
        if (last) outlinedText(c, '¡Última vez!', W / 2, 115, 26, '#e63946', '#fff');
        else { text(c, `Haciendo castillos: ${castles.length}`, W / 2, 98, 14, '#555'); outlinedText(c, `⏳ ${left} s`, W / 2, 128, 30, '#e63946', '#fff'); }
      }
    }
  });
}

function kidsAct(id) {
  const eq = KIDS_EQ[id];
  if (id === 'columpio') return swingPlay(eq);
  if (id === 'tobogan') return slidePick(eq);
  if (id === 'red') return netPick(eq);
  if (id === 'tirolina') return zipPick(eq);
  if (id === 'arenero') return sandPlay(eq);
  whoPanel('⚖️', '¿Con quién subes al balancín?', ['papa', 'mama'], id => seesawPlay(eq, id === 'papa' ? PAPA : MAMA));
}

// vista desde arriba del parque infantil (con el detalle de la zona de piscinas: sombras abajo a la derecha, brillos, texturas)
const KIDS_FLOORS = [[95, 92, 110, 62], [280, 70, 120, 72], [465, 92, 110, 58], [85, 240, 345, 64], [505, 252, 110, 50]]; // suelo de goma de cada juego
const KIDS_LAMPS = [[343, 120], [417, 120], [60, 226], [700, 226]]; // farolas
const KIDS_BINS = [[338, 176], [440, 232], [612, 228]]; // papeleras
const KIDS_FOUNT = { x: 680, y: 172 }; // fuente para beber
function kidsBack(c, t) {
  const ar = HA.kids, W = ar.w, H = ar.h, WH = ar.wallH;
  // fachada del hotel: ventanas con marco y reflejo, apliques y puerta de cristal
  texFill(c, 'stucco', 0, -WH, W, WH, '#f4ead6'); c.fillStyle = '#e9dcc3'; c.fillRect(0, -WH, W, 6); c.fillStyle = '#d9c7a7'; c.fillRect(0, -8, W, 8);
  for (let x = 30; x < W - 40; x += 90) {
    if (x > 300 && x < 420) continue;
    c.fillStyle = '#fff'; c.fillRect(x - 2, -60, 48, 34); c.fillStyle = '#9fd8f5'; c.fillRect(x + 1, -57, 42, 28);
    c.fillStyle = 'rgba(255,255,255,.45)'; poly(c, [x + 1, -40, x + 16, -57, x + 24, -57, x + 1, -33]); c.fillStyle = '#fff'; c.fillRect(x + 21, -57, 2, 28);
    c.fillStyle = '#d9c7a7'; c.fillRect(x - 4, -26, 52, 3);
  }
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(346, -62, 68, 62); c.fillStyle = '#6c757d'; c.fillRect(348, -60, 64, 60);
  c.fillStyle = 'rgba(160,210,240,.9)'; c.fillRect(351, -57, 28, 57); c.fillRect(381, -57, 28, 57); c.fillStyle = 'rgba(255,255,255,.4)'; poly(c, [351, -30, 370, -57, 376, -57, 351, -22]); poly(c, [381, -30, 400, -57, 406, -57, 381, -22]);
  c.fillStyle = '#adb5bd'; c.fillRect(375, -34, 2, 10); c.fillRect(383, -34, 2, 10); // tiradores
  c.fillStyle = '#1d3557'; rr(c, 336, -73, 88, 11, 3); text(c, 'HOTEL JAIME I', 380, -67.5, 6.5, '#ffd166');
  [310, 450].forEach(x => { c.fillStyle = '#495057'; c.fillRect(x - 2, -52, 4, 8); c.fillStyle = 'rgba(255,214,102,.75)'; circ(c, x, -54, 3); }); // apliques
  // césped con franjas y matitas
  texFill(c, 'grass', 0, 0, W, H); wallAO(c, 0, W);
  c.strokeStyle = '#5fa34d'; c.lineWidth = .8; for (let i = 0; i < 140; i++) { const x = (i * 97) % W, y = (i * 57) % (H - 14); line(c, x, y, x - 1.5, y - 3); line(c, x, y, x + 1.5, y - 3); }
  // jardineras con flores junto a la fachada
  [[20, 300], [440, 300]].forEach(([x, w]) => { c.fillStyle = '#8d6e63'; c.fillRect(x, 0, w, 10); c.fillStyle = '#6d4c41'; c.fillRect(x, 8, w, 3); for (let i = 0; i < w / 9; i++) { c.fillStyle = i % 2 ? '#4f8f3f' : '#5fa34d'; circ(c, x + 5 + i * 9, 1, 5); c.fillStyle = ['#ff6b6b', '#ffd166', '#f15bb5', '#fff'][i % 4]; circ(c, x + 5 + i * 9 + 1.5, -1.5, 1.6); } });
  // caminos de tierra clara con bordillo y piedrecitas
  const path = (x, y, w, h) => { c.fillStyle = '#c9b48f'; c.fillRect(x - 2, y - 2, w + 4, h + 4); c.fillStyle = '#e2d2b2'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(140,115,80,.35)'; for (let i = 0; i < w * h / 90; i++) circ(c, x + (i * 37) % w, y + (i * 23) % h, .7); };
  path(355, 11, 50, 182); path(40, 190, 680, 26);
  // suelo de goma: borde más oscuro, motitas de colores y brillo
  KIDS_FLOORS.forEach(([x, y, w, h]) => {
    c.fillStyle = '#b95a43'; rr(c, x - 2, y - 2, w + 4, h + 4, 9); c.fillStyle = '#e07a5f'; rr(c, x, y, w, h, 8);
    for (let i = 0; i < w * h / 26; i++) { c.fillStyle = ['#c8644a', '#f19a80', '#ffd166', '#8ecae6'][i % 4]; c.fillRect(x + 3 + (i * 41) % (w - 6), y + 3 + (i * 29) % (h - 6), .9, .9); }
    c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, x + 3, y + 3, w - 6, 5, 3);
  });
  // arenero: marco de tablones con esquinas, arena con huellas y ondas
  c.fillStyle = SHADOW; c.fillRect(334, 356, 104, 6);
  c.fillStyle = '#8d5524'; rr(c, 328, 298, 104, 60, 4); c.fillStyle = '#a0682f'; c.fillRect(328, 298, 104, 4); c.fillRect(328, 354, 104, 4);
  c.strokeStyle = 'rgba(60,35,15,.45)'; c.lineWidth = .6; [360, 395].forEach(x => { line(c, x, 298, x, 302); line(c, x, 354, x, 358); });
  c.fillStyle = '#f2d49b'; rr(c, 332, 302, 96, 52, 3); c.fillStyle = 'rgba(190,150,90,.35)'; for (let i = 0; i < 60; i++) circ(c, 335 + (i * 31) % 90, 305 + (i * 17) % 46, .8);
  c.strokeStyle = 'rgba(200,160,100,.5)'; c.lineWidth = .7; [318, 330, 342].forEach(y => { c.beginPath(); c.moveTo(338, y); c.quadraticCurveTo(360, y - 3, 380, y); c.stroke(); });
  c.fillStyle = '#6b4226'; [[328, 298], [428, 298], [328, 354], [428, 354]].forEach(([x, y]) => rr(c, x - 1, y - 1, 6, 6, 1));
  // sombra del toldo del banco
  c.fillStyle = 'rgba(40,30,10,.13)'; rr(c, BENCH.x - 4, BENCH.y - 10, 66, 34, 4);
  // valla de madera blanca con punta, travesaños y sombra
  c.fillStyle = SHADOW; c.fillRect(0, H - 2, W, 4);
  for (let x = 0; x <= W; x += 12) { c.fillStyle = '#fff'; poly(c, [x - 2, H, x + 2, H, x + 2, H - 12, x, H - 14, x - 2, H - 12]); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x + 1, H - 12, 1, 12); }
  c.fillStyle = '#f1f3f5'; c.fillRect(0, H - 10, W, 2); c.fillRect(0, H - 5, W, 2);
  for (let y = 0; y < H; y += 12) { c.fillStyle = '#fff'; c.fillRect(-2, y, 2, 10); c.fillRect(W, y, 2, 10); }
  c.fillStyle = '#5c4033'; c.fillRect(-10, H, W + 20, 8);
}
// cartel de madera en un poste, con el dibujo y el nombre del juego
function kidsSign(c, x, y, emo, name) {
  c.fillStyle = SHADOW; ell(c, x + 3, y + 1, 5, 1.6);
  c.fillStyle = '#6b4226'; c.fillRect(x - 1.4, y - 26, 2.8, 26); c.fillStyle = '#8b5e3c'; c.fillRect(x - 1.4, y - 26, 1.1, 26);
  const w = Math.max(48, name.length * 5.4 + 22);
  c.fillStyle = '#6b4226'; rr(c, x - w / 2 - 1.2, y - 44, w + 2.4, 20, 3.5); c.fillStyle = '#f6e7c8'; rr(c, x - w / 2, y - 43, w, 18, 3);
  c.fillStyle = 'rgba(0,0,0,.4)'; circ(c, x - w / 2 + 2.8, y - 34, .8); circ(c, x + w / 2 - 2.8, y - 34, .8); // clavos
  emoji(c, emo, x - w / 2 + 10, y - 34, 11); text(c, name, x + 6, y - 34, 7.2, '#5c3d2e');
}
const kidsTube = (c, x1, y1, x2, y2, w, col, hi) => { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w; line(c, x1, y1, x2, y2); if (hi) { c.strokeStyle = hi; c.lineWidth = w * .3; line(c, x1 - w * .22, y1, x2 - w * .22, y2); } };
// luces de las farolas al atardecer y de noche (se pintan encima de lo oscuro)
function kidsLights(c, t) {
  const DL = dayLight(), on = clamp(DL.dark / .5, 0, 1); if (on < .02) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  KIDS_LAMPS.forEach(([x, y]) => { const g = c.createRadialGradient(x, y - 46, 2, x, y - 20, 70); g.addColorStop(0, `rgba(255,190,90,${.45 * on})`); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; circ(c, x, y - 20, 70); });
  c.restore();
  KIDS_LAMPS.forEach(([x, y]) => { c.fillStyle = `rgba(255,235,170,${on})`; circ(c, x, y - 47, 3); });
}
function kidsDrink() { // beber en la fuente
  A.face = 'up'; sfx.glu(); setTimeout(() => sfx.glu && sfx.glu(), 450);
  S.lastDrink = S.time; S.bladder = clamp(S.bladder + 8, 0, 100); passTime(2);
  say('adrian', 'Beber se acabó 💧');
}
function kidsObjs(o) {
  if (!S.kidLooks || S.kidLooks.length < 9) S.kidLooks = Array.from({ length: 9 }, () => randLook(true));
  const kid1 = S.kidLooks, MET = '#457b9d', MET2 = '#2f5f86', HI = '#8ec5e6';
  const play = (id, label, ask, hit, spot, block, ys, draw) => o.push({ id, label, ask, hit, spot, block, ys, nolabel: true, act: () => kidsAct(id), draw });
  // 🎠 COLUMPIO: estructura en A de tubos azules, dos asientos con cadenas; un niño se columpia
  play('columpio', '🎠 Columpio', '¿Ir al columpio?', [100, 48, 100, 90], { x: 150, y: 146 }, [108, 114, 84, 8], 122, (c, t) => {
    c.fillStyle = SHADOW; poly(c, [110, 122, 190, 122, 212, 138, 132, 138]);
    [115, 185].forEach(x => { kidsTube(c, x + 7, 118, x, 62, 2.6, MET2); }); // patas de atrás
    kidsTube(c, 113, 62, 187, 62, 3.4, MET, HI); // barra de arriba
    [[135, 0, null], [165, 1.7, kid1[0]]].forEach(([x, ph, L]) => {
      const a = L ? Math.sin(t * 2.3 + ph) * .5 : Math.sin(t * .8) * .06;
      c.save(); c.translate(x, 63); c.rotate(-a);
      c.strokeStyle = '#adb5bd'; c.lineWidth = .8; c.setLineDash([1.4, .7]); line(c, -5, 0, -5, 38); line(c, 5, 0, 5, 38); c.setLineDash([]); // cadenas con eslabones
      if (L) drawSeated(c, 0, 37, L, L.s, t, { arms: 'up' });
      c.fillStyle = '#9d0208'; rr(c, -7.5, 37, 15, 3, 1); c.fillStyle = '#e63946'; rr(c, -7, 36.4, 14, 2.4, 1); c.restore();
    });
    [115, 185].forEach(x => { kidsTube(c, x - 7, 122, x, 62, 3, MET, HI); c.fillStyle = '#6c757d'; ell(c, x - 7, 122, 3.4, 1.3); ell(c, x + 7, 118, 3, 1.1); c.fillStyle = '#adb5bd'; rr(c, x - 3, 59, 6, 6, 1.5); c.fillStyle = '#495057'; circ(c, x - 1.2, 61, .6); circ(c, x + 1.2, 63, .6); }); // patas de delante, anclajes y piezas con tornillos
    kidsSign(c, 72, 152, '🎠', 'Columpio');
  });
  // 🎢 TOBOGÁN: escalera, plataforma con tejadillo y rampa amarilla; un niño sube y se tira
  const sP = q => { if (q < .75) { const k = q / .75; return { x: (1 - k) * (1 - k) * 318 + 2 * (1 - k) * k * 347 + k * k * 362, y: (1 - k) * (1 - k) * 82 + 2 * (1 - k) * k * 84 + k * k * 108 }; } const k = (q - .75) / .25; return { x: lerp(362, 388, k), y: lerp(108, 118, k) }; };
  play('tobogan', '🎢 Tobogán', '¿Ir al tobogán?', [282, 50, 116, 82], { x: 300, y: 146 }, [292, 112, 92, 12], 124, (c, t) => {
    c.fillStyle = SHADOW; poly(c, [294, 124, 320, 124, 400, 132, 392, 140, 300, 134]);
    kidsTube(c, 306, 124, 306, 80, 2, '#6c757d'); for (let y = 118; y > 82; y -= 6) { c.strokeStyle = '#ced4da'; c.lineWidth = 1.3; line(c, 296, y, 306, y); } // escalera
    c.strokeStyle = '#8d99a6'; c.lineWidth = 1.5; [[316, 84], [362, 108]].forEach(([x, y]) => line(c, x, y + 2, x, y + 16 + (y > 100 ? 0 : 24))); // patas de la rampa
    box3(c, 292, 78, 28, 8, 4, '#457b9d', '#2f5f86'); c.fillStyle = HI; c.fillRect(292, 74, 28, 1);
    // rampa: borde oscuro, canal amarillo, brillo
    c.lineCap = 'round'; c.lineJoin = 'round'; const rp = () => { c.beginPath(); for (let i = 0; i <= 30; i++) { const p = sP(i / 30); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } };
    rp(); c.strokeStyle = '#d9a400'; c.lineWidth = 8; c.stroke(); rp(); c.strokeStyle = '#ffd166'; c.lineWidth = 5.6; c.stroke(); c.save(); c.translate(0, -1.6); rp(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.stroke(); c.restore();
    // niño: sube, se sienta arriba, baja y vuelve andando
    const L = kid1[4], k = t % 7;
    if (k < 2.6) drawPerson(c, 301, lerp(124, 84, k / 2.6), L, t, true, 'up');
    else if (k < 3.1) drawSeated(c, 318, 82, L, L.s, t, { arms: 'side' });
    else if (k < 4.5) { const p = sP(Math.pow((k - 3.1) / 1.4, 1.3)); drawSeated(c, p.x, p.y - 1, L, L.s, t, { arms: 'up' }); }
    else { const q = (k - 4.5) / 2.5; drawPerson(c, lerp(392, 296, q), 128 + Math.sin(q * Math.PI) * 6, L, t, true, 'left'); }
    kidsTube(c, 296, 124, 296, 80, 2.2, '#8d99a6', '#e9ecef'); // larguero de delante
    c.strokeStyle = MET; c.lineWidth = 1.2; line(c, 292, 66, 320, 66); [292, 320].forEach(x => line(c, x, 74, x, 58)); // barandilla
    c.fillStyle = '#c1121f'; poly(c, [288, 58, 324, 58, 306, 46]); c.fillStyle = '#e63946'; poly(c, [290, 57, 322, 57, 306, 47]); // tejadillo
    kidsSign(c, 262, 142, '🎢', 'Tobogán');
  });
  // 🕸️ RED: pirámide de cuerdas rojas con palo azul y bola; un niño trepa
  play('red', '🕸️ Red', '¿Ir a la red de cuerda?', [470, 50, 100, 80], { x: 520, y: 146 }, [484, 114, 72, 8], 122, (c, t) => {
    const cx = 520, cy = 118, top = 58, rx = 36, ry = 8, N = 12;
    c.fillStyle = SHADOW; ell(c, cx + 10, cy + 6, rx + 4, ry + 2);
    const rim = a => ({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
    const ropes = back => { for (let i = 0; i < N; i++) { const a = i / N * TAU, p = rim(a); if ((Math.sin(a) < 0) !== back) continue; c.strokeStyle = back ? '#9d0208' : '#d62828'; c.lineWidth = 1.1; line(c, cx, top, p.x, p.y); } };
    const rings = back => { for (let h = 1; h < 5; h++) { const q = h / 5; c.strokeStyle = back ? '#9d0208' : '#d62828'; c.lineWidth = .9; c.beginPath(); c.ellipse(cx, lerp(top, cy, q), rx * q, ry * q, 0, back ? Math.PI : 0, back ? TAU : Math.PI); c.stroke(); } };
    ropes(true); rings(true);
    kidsTube(c, cx, cy + 2, cx, top - 6, 2.8, MET, HI); c.fillStyle = '#e63946'; circ(c, cx, top - 8, 3.2); c.fillStyle = 'rgba(255,255,255,.6)'; circ(c, cx - 1, top - 9, 1); // palo y bola
    const h = 22 + 18 * Math.sin(t * .6); drawPerson(c, 540 - h * .3, 120 - h, kid1[1], t, true, 'up');
    ropes(false); rings(false);
    c.strokeStyle = '#6c757d'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); c.stroke(); // anillo de abajo
    for (let i = 0; i < N; i++) { const p = rim(i / N * TAU); if (Math.sin(i / N * TAU) >= 0) { c.fillStyle = '#495057'; circ(c, p.x, p.y, 1.1); } } // anclajes
    kidsSign(c, 452, 148, '🕸️', 'Red');
  });
  // 🚡 TIROLINA: plataforma de madera con escalera, cable con tope y muelle, asiento redondo; un niño viaja y vuelve con el asiento
  const zC = q => ({ x: lerp(110, 404, q), y: lerp(202, 210, q) + Math.sin(q * Math.PI) * 6 });
  play('tirolina', '🚡 Tirolina', '¿Ir a la tirolina?', [86, 196, 340, 100], { x: 118, y: 296 }, [100, 262, 32, 10], 272, (c, t) => {
    c.fillStyle = SHADOW; c.fillRect(112, 272, 300, 3); poly(c, [100, 272, 132, 272, 146, 282, 114, 282]);
    kidsTube(c, 110, 268, 110, 198, 3.2, '#6b4226', '#a0682f'); kidsTube(c, 410, 262, 410, 204, 3.2, '#6b4226', '#a0682f'); // postes de madera
    c.strokeStyle = '#495057'; c.lineWidth = .8; c.beginPath(); for (let i = 0; i <= 30; i++) { const p = zC(i / 30); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } c.stroke(); // cable
    c.strokeStyle = '#adb5bd'; c.lineWidth = .9; for (let i = 0; i < 6; i++) { const x = 388 + i * 2.2; c.beginPath(); c.ellipse(x, 209, .9, 2.4, 0, 0, TAU); c.stroke(); } c.fillStyle = '#212529'; rr(c, 400, 205, 4, 8, 1); // muelle y tope
    box3(c, 100, 262, 32, 10, 12, '#a0522d', '#8b4513'); c.strokeStyle = '#5c3d2e'; c.lineWidth = .5; for (let x = 104; x < 132; x += 5) line(c, x, 250, x, 260); // plataforma con tablas
    c.strokeStyle = '#6b4226'; c.lineWidth = 1.2; for (let y = 268; y < 284; y += 4) line(c, 112, y, 122, y); // escalera
    // viaje: va sentado en el asiento, choca con el tope y vuelve andando tirando del asiento
    const L = kid1[7], k = t % 9; let q, riding = false, walkX = null;
    if (k < 3) { q = .04 + .9 * Math.pow(k / 3, 1.6); riding = true; } else if (k < 3.8) { q = .94 - Math.abs(Math.sin((k - 3) * 6)) * .02 * (3.8 - k); riding = true; } else if (k < 8.4) { const w = (k - 3.8) / 4.6; q = lerp(.94, .04, w); walkX = zC(q).x - 6; } else { q = .04; }
    const p = zC(q), sy = p.y + 34;
    c.fillStyle = '#495057'; rr(c, p.x - 3, p.y - 2, 6, 4, 1); c.strokeStyle = '#6c757d'; c.lineWidth = .7; line(c, p.x, p.y + 2, p.x, sy); // polea y cuerda
    if (riding) drawSeated(c, p.x, sy, L, L.s, t, { arms: 'up' });
    c.fillStyle = '#9d0208'; ell(c, p.x, sy + .6, 6.5, 2.2); c.fillStyle = '#e63946'; ell(c, p.x, sy, 6, 1.8); // asiento redondo
    if (walkX != null) { c.strokeStyle = 'rgba(80,80,80,.6)'; c.lineWidth = .4; line(c, p.x, sy, walkX, 290 - 12); drawPerson(c, walkX, 290, L, t, true, 'left'); }
    if (k >= 8.4) drawPerson(c, 116, 262, L, t, false, 'right');
    kidsSign(c, 64, 304, '🚡', 'Tirolina');
  });
  // ⚖️ BALANCÍN: soporte azul, tabla de madera con asideros y asientos; dos niños juegan
  play('balancin', '⚖️ Balancín', '¿Ir al balancín?', [505, 236, 110, 60], { x: 560, y: 304 }, [512, 274, 96, 10], 286, (c, t) => {
    const a = Math.sin(t * 1.4) * .14;
    c.fillStyle = SHADOW; poly(c, [516, 286, 608, 286, 618, 292, 524, 292]);
    c.fillStyle = '#2f5f86'; poly(c, [551, 286, 569, 286, 563, 272, 557, 272]); c.fillStyle = MET; poly(c, [552, 285, 566, 285, 562, 273, 558, 273]); c.fillStyle = '#adb5bd'; circ(c, 560, 273, 2); c.fillStyle = '#495057'; circ(c, 560, 273, .8);
    [-40, 40].forEach(d => { c.fillStyle = '#343a40'; ell(c, 560 + d, 287, 4, 1.6); }); // ruedas de goma de los extremos
    c.save(); c.translate(560, 273); c.rotate(-a);
    c.fillStyle = '#8b5e3c'; rr(c, -47, -2.5, 94, 5, 1.5); c.fillStyle = '#c8955c'; rr(c, -47, -2.5, 94, 3, 1.5); c.strokeStyle = 'rgba(90,55,25,.35)'; c.lineWidth = .4; line(c, -44, -1, 44, -1);
    [-1, 1].forEach(s => { c.fillStyle = '#9d0208'; rr(c, s * 40 - 7, -4.5, 14, 2.6, 1); c.strokeStyle = '#e63946'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(s * 32, -2); c.lineTo(s * 32, -10); c.lineTo(s * 28, -10); c.stroke(); });
    c.restore();
    [-1, 1].forEach((s, i) => { const L = kid1[5 + i], ang = -a, x = 560 + Math.cos(ang) * s * 40, y = 273 + Math.sin(ang) * s * 40; drawSeated(c, x, y - 3, L, L.s, t, { arms: 'side' }); });
    kidsSign(c, 490, 304, '⚖️', 'Balancín');
  });
  // 🏖️ ARENERO: un niño con su pala, cubo, rastrillo y un castillo con bandera
  play('arenero', '🏖️ Arenero', '¿Ir al arenero?', [326, 290, 108, 70], { x: 380, y: 374 }, [328, 298, 104, 60], 300, (c, t) => {
    drawSeated(c, 400, 336, kid1[2], kid1[2].s, t, { arms: 'dig', dig: t * 6 });
    c.fillStyle = '#d4a373'; poly(c, [352, 330, 364, 330, 362, 320, 354, 320]); c.fillStyle = '#c08b5c'; c.fillRect(353, 317, 2, 3); c.fillRect(357, 317, 2, 3); c.fillRect(361, 317, 2, 3); c.fillStyle = '#6c757d'; c.fillRect(357.5, 308, .8, 9); c.fillStyle = '#e63946'; poly(c, [358.3, 308, 364, 310, 358.3, 312]); // castillo con bandera
    c.fillStyle = '#3a0ca3'; poly(c, [367, 341, 377, 341, 378, 331, 366, 331]); c.fillStyle = '#4361ee'; poly(c, [368, 340, 376, 340, 377, 332, 367, 332]); c.strokeStyle = '#3a0ca3'; c.lineWidth = .6; c.beginPath(); c.arc(372, 332, 4, Math.PI, 0); c.stroke(); // cubo con asa
    c.strokeStyle = '#f15bb5'; c.lineWidth = 1; line(c, 410, 318, 420, 312); for (let i = 0; i < 4; i++) line(c, 419 + i * .8 - 1.5, 311 + i * .5, 421 + i * .8 - 1.5, 314 + i * .5); // rastrillo
    kidsSign(c, 300, 352, '🏖️', 'Arenero');
  });
  // banco de Papá y Mamá (tablas y patas de hierro) con su toldo de rayas
  o.push({ id: 'banco', block: [BENCH.x, BENCH.y, 50, 10], ys: BENCH.y + 14, draw(c) {
    c.fillStyle = '#343a40'; [3, 44].forEach(dx => { c.fillRect(BENCH.x + dx, BENCH.y - 12, 3, 26); });
    c.fillStyle = '#6b4226'; c.fillRect(BENCH.x, BENCH.y - 12, 50, 3); c.fillRect(BENCH.x, BENCH.y - 7, 50, 3); // respaldo
    box3(c, BENCH.x, BENCH.y, 50, 10, 6, '#8b5e3c', '#6b4226'); c.strokeStyle = 'rgba(60,35,15,.4)'; c.lineWidth = .5; [3, 6.5].forEach(dy => line(c, BENCH.x, BENCH.y - 6 + dy, BENCH.x + 50, BENCH.y - 6 + dy));
  } });
  o.push({ id: 'toldo', ys: BENCH.y + 30, draw(c) {
    const x0 = BENCH.x - 6, x1 = BENCH.x + 56, y0 = BENCH.y - 62;
    [x0 + 2, x1 - 2].forEach(x => { kidsTube(c, x, BENCH.y + 16, x, y0 + 6, 1.8, '#6c757d', '#ced4da'); });
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#f4a261'; c.fillRect(x0 + i * (x1 - x0) / 8, y0, (x1 - x0) / 8 + .3, 9); }
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#f4a261'; c.beginPath(); c.arc(x0 + (i + .5) * (x1 - x0) / 8, y0 + 9, (x1 - x0) / 16, 0, Math.PI); c.fill(); } // flecos
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x0, y0 + 6, x1 - x0, 3);
  } });
  // árboles con tronco sombreado y copa de 3 tonos
  [[40, 30], [720, 30], [30, 380], [600, 140]].forEach(([x, y], i) => o.push({ id: 'arbol' + i, block: [x - 6, y - 4, 12, 8], ys: y + 4, draw(c) {
    c.fillStyle = SHADOW; ell(c, x + 12, y + 3, 22, 6);
    c.fillStyle = '#6b4226'; c.fillRect(x - 3, y - 18, 6, 21); c.fillStyle = '#8b5e3c'; c.fillRect(x - 3, y - 18, 2, 21);
    c.fillStyle = '#3f7d3a'; circ(c, x + 3, y - 28, 20); c.fillStyle = '#4f8f3f'; circ(c, x - 2, y - 32, 18); c.fillStyle = '#5fa34d'; circ(c, x - 7, y - 37, 11); c.fillStyle = 'rgba(255,255,255,.12)'; circ(c, x - 9, y - 40, 5);
  } }));
  // farolas (se encienden al atardecer)
  KIDS_LAMPS.forEach(([x, y], i) => o.push({ id: 'farola' + i, block: [x - 3, y - 2, 6, 4], ys: y + 2, draw(c) {
    c.fillStyle = SHADOW; poly(c, [x, y, x + 2, y, x + 26, y + 14, x + 24, y + 14]);
    c.fillStyle = '#264653'; rr(c, x - 3, y - 4, 6, 5, 1.5); kidsTube(c, x, y - 2, x, y - 42, 2.2, '#264653', '#4a7c8c');
    c.fillStyle = '#264653'; poly(c, [x - 5, y - 42, x + 5, y - 42, x + 3, y - 52, x - 3, y - 52]); c.fillStyle = 'rgba(255,240,200,.85)'; poly(c, [x - 3.5, y - 43, x + 3.5, y - 43, x + 2.2, y - 50, x - 2.2, y - 50]); c.fillStyle = '#264653'; poly(c, [x - 6, y - 52, x + 6, y - 52, x, y - 57]);
  } }));
  // papeleras verdes con tapa
  KIDS_BINS.forEach(([x, y], i) => o.push({ id: 'papelera' + i, block: [x - 4, y - 3, 8, 6], ys: y + 3, draw(c) {
    c.fillStyle = SHADOW; ell(c, x + 4, y + 2, 7, 2.2);
    c.fillStyle = '#2d6a4f'; rr(c, x - 4.5, y - 13, 9, 14, 1.5); c.fillStyle = '#40916c'; c.fillRect(x - 4.5, y - 13, 3, 14); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .4; [-1.5, 1.5].forEach(d => line(c, x + d, y - 11, x + d, y));
    c.fillStyle = '#1b4332'; ell(c, x, y - 13, 5.2, 1.8); c.fillStyle = '#e9ecef'; ell(c, x, y - 13.4, 3.4, .9);
  } }));
  // fuente para beber (un toque: "¿Beber agua?")
  const F = KIDS_FOUNT;
  o.push({ id: 'fuente', label: '💧 Fuente', ask: '¿Beber agua?', hit: [F.x - 12, F.y - 30, 24, 36], spot: { x: F.x, y: F.y + 14 }, block: [F.x - 7, F.y - 4, 14, 8], ys: F.y + 4, act: kidsDrink, draw(c, t) {
    c.fillStyle = SHADOW; poly(c, [F.x - 6, F.y + 3, F.x + 7, F.y + 3, F.x + 22, F.y + 12, F.x + 9, F.y + 12]);
    c.fillStyle = '#adb5bd'; rr(c, F.x - 7, F.y - 2, 14, 5, 1.5); c.fillStyle = '#ced4da'; rr(c, F.x - 4, F.y - 22, 8, 21, 1.5); c.fillStyle = '#e9ecef'; c.fillRect(F.x - 4, F.y - 22, 2.5, 21); // pie de piedra
    c.fillStyle = '#8d99a6'; ell(c, F.x, F.y - 23, 8, 3); c.fillStyle = '#b8c0c8'; ell(c, F.x, F.y - 23.6, 7, 2.3); c.fillStyle = 'rgba(120,190,230,.8)'; ell(c, F.x, F.y - 23.4, 4.5, 1.4); // pila con agua
    c.fillStyle = '#6c757d'; rr(c, F.x - 1, F.y - 28, 2, 5, .8);
    c.strokeStyle = 'rgba(170,220,250,.85)'; c.lineWidth = .9; c.beginPath(); c.moveTo(F.x, F.y - 28); c.quadraticCurveTo(F.x + 4, F.y - 33, F.x + 5, F.y - 24); c.stroke(); // chorrito
    for (let i = 0; i < 3; i++) { const q = (t * 1.5 + i / 3) % 1; c.fillStyle = 'rgba(255,255,255,.9)'; circ(c, F.x + 4 * q + Math.sin(q * 3) * .5, F.y - 28 - Math.sin(q * Math.PI) * 4 + q * 4, .5); }
  } });
  // niños que corren por el parque
  o.push({ id: 'corre', ys: 205, draw(c, t) { const a = t * .5, x = 250 + Math.cos(a) * 50, y = 205 + Math.sin(a) * 14; drawPerson(c, x, y, kid1[3], t, true, Math.sin(a) > 0 ? 'left' : 'right'); } });
  o.push({ id: 'corre2', ys: 222, draw(c, t) { const a = t * .35, x = 560 + Math.sin(a) * 80; drawPerson(c, x, 222, kid1[8], t, true, Math.cos(a) > 0 ? 'right' : 'left'); } });
  o.push({ id: 'salida', label: '🏨 Hotel', ask: '¿Volver al hotel?', hit: [345, -66, 70, 76], spot: { x: 380, y: 22 }, act: exitPlayground });
}

/* ---------- Pasaporte ---------- */
$('#btnPass').onclick = () => {
  if (S.mode !== 'world') return; S.mode = 'panel';
  const got = RIDES.filter(r => saved.stamps[r.id]).length;
  const st = RIDES.map(r => `<div class="stamp ${saved.stamps[r.id] ? 'got' : ''}"><span class="e">${emoIco(r.emoji) || r.emoji}</span>${r.name}${saved.stamps[r.id] ? `<br>×${saved.stamps[r.id]}` : ''}</div>`).join('');
  showPanel(`<h2>${IH('medalla')}Pasaporte de ${kidName()}</h2><p>${kidSummary()}</p><p><b>${got}/${RIDES.length}</b> atracciones conseguidas</p>
    <div class="info">Hoy: ${II('montanarusa')} ${S.rides.length} viajes · ${II('cubiertos')} ${S.eats.length} comidas · ${II('wc')} ${S.wc} visitas al baño · ${II('moneda')} ${S.spent} € gastados</div>
    <div class="stamps">${st}</div>
    <button class="btn ghost" data-act="reset">Borrar sellos</button>
    <button class="btn" data-act="close">Cerrar</button>`);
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
const bFull = $('#bFull'), bWc = $('#bWc'), bJoy = $('#bJoy'), barWc = $('#barWc'), clockEl = $('#clock'), clockT = $('#clockT');
function hud() {
  clockT.textContent = fmtTime(S.time);
  bFull.style.width = S.full + '%'; bFull.style.background = S.full < 25 ? '#e63946' : S.full < 50 ? '#ff9f1c' : '#2fbf71';
  bWc.style.width = S.bladder + '%'; bWc.style.background = S.bladder > 80 ? '#e63946' : S.bladder > 55 ? '#ff9f1c' : '#4aa3df';
  barWc.classList.toggle('alert', S.bladder > 80);
  bJoy.style.width = S.joy + '%'; bJoy.style.background = S.joy < 30 ? '#e63946' : '#ffbe0b';
}

/* ---------- Nombre del niño: sale del registro de la recepción del hotel ---------- */
const capWords = s => String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
function kidName() {
  const h = saved.hotel && saved.hotel.names && saved.hotel.names.adrian;
  const n = (h && h.n) || saved.name;
  return n ? capWords(n) : 'Adrian';
}
function kidSummary() { return `${II('adrian')} <b>${kidName()}</b>`; }
function showKidInfo() { $('#kidInfo').innerHTML = kidSummary(); }
const KB_LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚ'.split('');

/* ---------- Contraseña de Papá y Mamá (una sola para todo) ---------- */
const PARENT_PIN = '01092014';
// teclado de números con puntos ●●●●●●●● (no se dice en voz alta)
function pinPad(card, o) {
  let pin = '', bad = false;
  const r = () => {
    card.innerHTML = `${o.top ? o.top() : ''}<h2 style="text-align:center">${o.title}</h2>
      <div class="box on" style="text-align:center;font-size:26px;letter-spacing:8px;min-height:50px;line-height:50px;border:3px solid #1d7fb8;border-radius:12px;background:#eef6fb">${'●'.repeat(pin.length) || '&nbsp;'}</div>
      ${bad ? '<div class="info bad" style="text-align:center;font-size:22px">❌ Error</div>' : ''}
      <div class="kb num">${'123456789'.split('').map(k => `<button data-d="${k}">${k}</button>`).join('')}<button data-d="0">0</button><button class="wide" data-d="del">⌫ Borrar</button></div>
      ${o.back ? '<button class="btn ghost" data-p="back">Salir</button>' : ''}`;
    card.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const d = b.dataset.d; bad = false;
      if (d === 'del') pin = pin.slice(0, -1); else if (pin.length < PARENT_PIN.length) pin += d;
      if (pin.length === PARENT_PIN.length) { if (pin === PARENT_PIN) { pin = ''; o.ok(); return; } bad = true; pin = ''; }
      r();
    });
    const bk = card.querySelector('[data-p="back"]'); if (bk) bk.onclick = o.back;
  };
  r();
}

/* ---------- TIMER: tiempo máximo de juego (cuenta solo con el juego abierto) ---------- */
const LOCK_MS = 60 * 60 * 1000; // bloqueado 60 minutos
const ENDMSG = 'ADRIAN JUEGO DEL HOTEL SE ACABÓ.';
let LOCKED = false, timerSaveT = 0, lockT = 0, warnTm = 0;
const timerOn = () => !!(saved.timer && saved.timer.left > 0);
const fmtLeft = sec => { const m = Math.ceil(sec / 60), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
function timerTick(dt) {
  if (LOCKED || !timerOn() || document.hidden) return;
  const t = saved.timer, before = t.left; t.left = Math.max(0, t.left - dt);
  [[600, 'Quedan 10 minutos de juego'], [300, 'Quedan 5 minutos de juego'], [60, 'Queda 1 minuto de juego']]
    .forEach(([sec, msg]) => { if (before >= sec && t.left < sec) timerWarn(msg); });
  timerSaveT += dt; if (timerSaveT > 5) { timerSaveT = 0; persist(); }
  if (t.left <= 0) timerEnd();
}
function timerWarn(msg) {
  const el = $('#timerWarn'); el.textContent = `⏱️ ${msg}`; el.hidden = false;
  clearTimeout(warnTm); warnTm = setTimeout(() => el.hidden = true, 7000);
  speak(msg, 'mama');
}
function hushAll() { // para la voz y los sonidos al acabar el tiempo
  sndStopAll(); speakQ.length = 0;
  try { if (NATIVE_TTS) window.Capacitor.nativePromise('TextToSpeech', 'stop', {}).catch(() => { }); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
}
function timerEnd() {
  saved.timer = null; saved.lockUntil = Date.now() + LOCK_MS; persist();
  hushAll(); showLock(true);
}
function exitApp() { // Android: se cierra el juego. En el iPad Apple no lo deja: se queda la pantalla de bloqueo.
  try { if (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android') window.Capacitor.nativePromise('App', 'exitApp', {}).catch(() => { }); } catch (e) { }
}
function showLock(fresh) {
  LOCKED = true;
  $('#profile').hidden = true; $('#timerWarn').hidden = true;
  const box = $('#lock'), card = $('#lockCard'); box.hidden = false;
  const head = () => `<div class="big-emoji">⏱️</div><h2>${ENDMSG}</h2>`;
  const lockedView = () => pinPad(card, {
    top: () => head() + `<div class="info" style="text-align:center;font-size:18px">🔒 Se abre solo en <b id="lockLeft">${Math.max(1, Math.ceil((saved.lockUntil - Date.now()) / 60000))} min</b></div>`,
    title: 'Contraseña de Papá o Mamá', ok: unlock,
  });
  if (fresh) {
    card.innerHTML = head() + '<button class="btn big orange" data-p="ok">✅ Aceptar</button>';
    speak('Adrian, juego del hotel se acabó', 'mama');
    card.querySelector('[data-p="ok"]').onclick = () => { lockedView(); exitApp(); };
  } else lockedView();
}
function unlock() {
  saved.lockUntil = 0; persist(); LOCKED = false; $('#lock').hidden = true;
}
function lockCheck(dt) { // cada segundo: ¿ya han pasado los 60 minutos?
  if (!saved.lockUntil) return;
  if (!LOCKED) { if (saved.lockUntil > Date.now()) showLock(false); else { saved.lockUntil = 0; persist(); } return; }
  if ((lockT -= dt) > 0) return; lockT = 1;
  if (Date.now() >= saved.lockUntil) unlock();
  else { const el = $('#lockLeft'); if (el) el.textContent = `${Math.max(1, Math.ceil((saved.lockUntil - Date.now()) / 60000))} min`; }
}

/* ---------- ⚙️ Configuración: solo para Papá y Mamá ---------- */
function openProfile() {
  const inGame = S && S.mode === 'world';
  if (S && !inGame) return;
  if (inGame) { S.mode = 'panel'; actionBtn.hidden = true; }
  const box = $('#profile'), card = $('#profileCard');
  let view = 'pin', wipe = false;
  let th = 1, tm = 0; // horas y minutos del timer que se va a poner
  const CLOCK_PRESETS = [[480, '🌅 8:00 · Desayuno'], [780, '🍝 13:00 · Comida'], [1140, '🌇 19:00 · Atardecer'], [1200, '🌙 20:00 · Noche y cena'], [1320, '🕙 22:00 · A dormir']];
  const setClock = m => { S.time = clamp(m, 360, 1439); if (S.time < 1140) S.duskWarn = false; if (S.time < 1170) S.closeT = 0; S.bedT = 0; };
  const close = () => { box.hidden = true; if (inGame && S.mode === 'panel') S.mode = 'world'; };
  const renderClock = () => {
    card.innerHTML = `<h2>🕒 Cambiar la hora</h2>
      <div style="text-align:center;font-size:46px;font-weight:900;margin:6px 0">${fmtTime(S.time)}</div>
      <div class="row">${[[-60, '−1 h'], [-10, '−10 min'], [10, '+10 min'], [60, '+1 h']].map(([d, l]) => `<button class="btn" style="font-size:15px;padding-left:4px;padding-right:4px" data-c="${d}">${l}</button>`).join('')}</div>
      ${CLOCK_PRESETS.map(([m, l]) => `<button class="btn blue" data-t="${m}">${l}</button>`).join('')}
      <button class="btn big orange" data-p="ok">✅ Listo</button>`;
    card.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { setClock(S.time + +b.dataset.c); render(); });
    card.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { setClock(+b.dataset.t); render(); });
    card.querySelector('[data-p="ok"]').onclick = () => { view = 'menu'; render(); };
  };
  const renderTimer = () => {
    const on = timerOn(), mins = th * 60 + tm;
    card.innerHTML = `<h2>⏱️ Timer</h2>
      <div class="info" style="text-align:center;font-size:18px">${on ? `Quedan <b>${fmtLeft(saved.timer.left)}</b> de juego` : 'El timer está apagado'}</div>
      <p style="text-align:center;font-weight:800;margin:10px 0 0">Tiempo máximo de juego</p>
      <div class="tstep"><button class="btn" data-h="-1">−</button><b>${th} h</b><button class="btn" data-h="1">+</button></div>
      <div class="tstep"><button class="btn" data-m="-5">−</button><b>${tm} min</b><button class="btn" data-m="5">+</button></div>
      <button class="btn big orange" data-p="set" ${mins > 0 ? '' : 'disabled'}>▶️ Poner el timer</button>
      ${on ? '<button class="btn purple" data-p="off">⏹️ Quitar el timer</button>' : ''}
      <button class="btn ghost" data-p="back">Volver</button>`;
    card.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { th = clamp(th + +b.dataset.h, 0, 12); render(); });
    card.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { tm = (tm + +b.dataset.m + 60) % 60; render(); });
    card.querySelector('[data-p="set"]').onclick = () => { if (!mins) return; saved.timer = { left: mins * 60 }; persist(); view = 'menu'; render(); toast(`⏱️ Timer puesto: ${fmtLeft(mins * 60)}`); };
    const off = card.querySelector('[data-p="off"]'); if (off) off.onclick = () => { saved.timer = null; persist(); render(); toast('⏱️ Timer quitado'); };
    card.querySelector('[data-p="back"]').onclick = () => { view = 'menu'; render(); };
  };
  const renderMenu = () => {
    card.innerHTML = `<h2>⚙️ Configuración</h2>
      ${inGame ? '<button class="btn purple" data-p="clock">🕒 Cambiar la hora</button>' : ''}
      <button class="btn ${sndOn() ? 'blue' : 'ghost'}" data-p="snd">${sndOn() ? '🔊 Sonidos: sí' : '🔇 Sonidos: no'}</button>
      <button class="btn orange" data-p="timer">⏱️ Timer: ${timerOn() ? `quedan ${fmtLeft(saved.timer.left)}` : 'apagado'}</button>
      ${isAndroid() ? `<button class="btn blue" data-p="upd">🆕 Actualizar el juego${UPD.armed ? ' · se instala sola al salir' : UPD.latest ? ' · ¡hay versión nueva!' : ''}</button>` : ''}
      ${wipe ? `<div class="info bad" style="font-size:16px">¿Borrar los nombres y el registro del hotel?</div><div class="row"><button class="btn" data-p="wipeYes">${IB('si')}Sí, borrar</button><button class="btn ghost" data-p="wipeNo">${IB('no')}No</button></div>`
        : '<button class="btn ghost" data-p="wipe" style="margin-top:14px">🗑️ Borrar mis datos</button>'}
      <button class="btn ghost" data-p="aq">${saved.lowq ? '🌳 Plantas: sencillas (el parque iba lento) · volver a medir' : '🌳 Plantas: detalladas (automático)'}</button>
      <button class="btn ${saved.fps ? 'blue' : 'ghost'}" data-p="fps">${saved.fps ? '⚡ Contador de fluidez: sí' : '⚡ Contador de fluidez: no'}</button>
      <button class="btn ghost" data-p="exit">Salir</button>`;
    const cb = card.querySelector('[data-p="clock"]'); if (cb) cb.onclick = () => { view = 'clock'; render(); };
    card.querySelector('[data-p="snd"]').onclick = () => { saved.sound = !sndOn(); persist(); if (!saved.sound) sndStopAll(); else sfx.bip(); render(); };
    card.querySelector('[data-p="timer"]').onclick = () => { view = 'timer'; render(); };
    card.querySelector('[data-p="fps"]').onclick = () => { saved.fps = !saved.fps; persist(); render(); };
    card.querySelector('[data-p="aq"]').onclick = () => { if (!saved.lowq) return; saved.lowq = false; AQ.done = false; persist(); render(); toast('🌳 Se volverá a medir la fluidez al andar por el parque'); };
    const ub = card.querySelector('[data-p="upd"]'); if (ub) ub.onclick = () => { view = 'upd'; render(); };
    card.querySelector('[data-p="exit"]').onclick = close;
    const wb = card.querySelector('[data-p="wipe"]'); if (wb) wb.onclick = () => { wipe = true; render(); };
    const wn = card.querySelector('[data-p="wipeNo"]'); if (wn) wn.onclick = () => { wipe = false; render(); };
    const wy = card.querySelector('[data-p="wipeYes"]'); if (wy) wy.onclick = () => {
      saved.name = ''; saved.surname = ''; saved.age = ''; saved.hotel = null; persist(); showKidInfo();
      close(); speak('Datos borrados', 'mama');
    };
  };
  const render = () => {
    if (view === 'pin') return pinPad(card, { title: '🔒 Contraseña de Papá o Mamá', ok: () => { view = 'menu'; render(); }, back: close });
    if (view === 'clock') return renderClock();
    if (view === 'timer') return renderTimer();
    if (view === 'upd') return updManual(card, () => { view = 'menu'; render(); });
    renderMenu();
  };
  render(); box.hidden = false; card.scrollTop = 0;
}
$('#btnCfg').onclick = () => openProfile();

/* ---------- Actualizaciones (solo Android) ----------
   Adrian NUNCA ve las pantallas de actualizar:
   1) Al arrancar, el juego mira en GitHub si hay una versión nueva. Si la hay y el móvil tiene Android 12 o más,
      la descarga y la deja preparada: se instala SOLA, sin pantallas, cuando se sale del juego (o pasa a segundo plano).
      La próxima vez que se abra, ya es la versión nueva.
   2) Si el móvil no deja hacerlo en silencio, la actualización queda para Papá y Mamá:
      ⚙️ Configuración → "🆕 Actualizar el juego" (con la pantalla de Android de siempre). */
const UPD_API = 'https://api.github.com/repos/JorgesJ/AdrianAventura/releases/latest';
const isAndroid = () => !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
const updNative = (m, a) => window.Capacitor.nativePromise('Updater', m, a || {});
const UPD = { me: null, latest: null, armed: false, checked: false };
function updLatest() { // { me, v, url } o null
  return Promise.all([updNative('info'), fetch(UPD_API, { cache: 'no-store' }).then(r => r.ok ? r.json() : null)]).then(([me, rel]) => {
    UPD.me = me; UPD.checked = true;
    const v = rel ? +String(rel.tag_name || '').replace(/\D/g, '') : 0, apk = rel && (rel.assets || []).find(a => /\.apk$/i.test(a.name));
    UPD.latest = apk && v > +me.code ? { v, url: apk.browser_download_url } : null;
    return UPD.latest;
  });
}
function checkUpdate() {
  if (!isAndroid()) return;
  updLatest().then(nv => {
    if (!nv || !UPD.me.canSilent) return; // sin versión nueva, o Android antiguo: queda para Configuración
    return updNative('download', { url: nv.url }).then(() => updNative('arm')).then(r => { UPD.armed = !!(r && r.armed); });
  }).catch(() => { }); // sin internet o sin respuesta: no se dice nada
}
// botón de Configuración: actualizar a mano (con la pantalla de Android "¿Actualizar esta app?")
function updManual(card, back) {
  const page = (emo, h, p, btns = '') => { card.innerHTML = `<div class="big-emoji">${emo}</div><h2 style="text-align:center">${h}</h2><p style="text-align:center;font-size:17px">${p}</p>${btns}<button class="btn ghost" data-p="back">Volver</button>`; card.querySelector('[data-p="back"]').onclick = () => { waitPerm = false; back(); }; };
  let waitPerm = false;
  const go = url => {
    page('⏳', 'Descargando el juego nuevo…', 'Espera un poco.');
    updNative('install', { url }).then(r => {
      if (r && r.needPermission) { waitPerm = true; page('👨‍👩‍👦', 'Papá o Mamá', 'Activad <b>«Permitir de esta fuente»</b> y volved al juego.'); return; }
      page('📲', 'Pulsa «Actualizar»', 'Android pregunta si quieres actualizar el juego.');
    }).catch(() => page('📶', 'No se ha podido descargar', 'Mira si hay internet y prueba otra vez.'));
  };
  document.addEventListener('visibilitychange', function again() { if (!document.hidden && waitPerm) { waitPerm = false; document.removeEventListener('visibilitychange', again); updLatest().then(nv => nv && go(nv.url)); } });
  page('🔎', 'Buscando versión nueva…', '');
  updLatest().then(nv => {
    const ver = UPD.me ? `Versión instalada: <b>${UPD.me.code}</b>` : '';
    if (!nv) { page('✅', 'El juego está al día', ver); return; }
    page('🆕', `Hay una versión nueva: ${nv.v}`, ver, '<button class="btn big orange" data-p="upd">⬇️ Actualizar ahora</button>');
    card.querySelector('[data-p="upd"]').onclick = () => go(nv.url);
  }).catch(() => page('📶', 'No se ha podido mirar', 'Mira si hay internet y prueba otra vez.'));
}

/* ---------- Botón "Atrás" de Android: pregunta "¿Salir del juego?" (Sí/No) ---------- */
function backAsk() {
  const box = $('#quit'), card = $('#quitCard');
  if (LOCKED) { exitApp(); return; } // bloqueado por el TIMER: se cierra sin preguntar
  if (!box.hidden) { box.hidden = true; return; } // si ya está la pregunta, "Atrás" otra vez = No
  card.innerHTML = `<div class="big-emoji">🚪</div><h2>¿Salir del juego?</h2>
    <div class="row"><button class="btn big" data-p="yes">${IB('si')}Sí</button><button class="btn big ghost" data-p="no">${IB('no')}No</button></div>`;
  box.hidden = false;
  speak('¿Salir del juego?', 'mama');
  card.querySelector('[data-p="yes"]').onclick = () => { box.hidden = true; persist(); exitApp(); };
  card.querySelector('[data-p="no"]').onclick = () => { speak('No', 'adrian'); box.hidden = true; };
}

/* ---------- Pantalla de inicio ---------- */
const HEIGHTS = [1.00, 1.10, 1.20, 1.30, 1.40, 1.50];
(function title() {
  showKidInfo();
  $('#btnData').onclick = () => openProfile();
  setTimeout(checkUpdate, 1500); // ¿hay una versión nueva del juego?
  try { if (isAndroid()) window.Capacitor.addListener('App', 'backButton', backAsk); } catch (e) { }
  $('#btnStart').onclick = () => {
    $('#title').hidden = true; $('#title').classList.remove('show'); hudEl.hidden = false;
    newDay(); S.zone = null;
    setTimeout(() => { say('papa', `¡Bienvenido a PortAventura, ${kidName()}!`); setTimeout(() => { if (!S) return; say('adrian', '¡Bien! 🎉'); speak('Arrastra para mirar. Toca dos veces para andar.', 'mama'); }, 1800); }, 500);
    toast('Arrastra para mirar · Toca dos veces para andar', 9000); // se ve mientras Mamá lo dice
  };
})();

/* =========================================================
   BUCLE PRINCIPAL
   ========================================================= */
let last = performance.now(), gt = 0, titleCam = 0, titleBg = false;
function frame(now) {
  // Si el aparato va lento (pocas imágenes por segundo), el tiempo del juego NO se frena:
  // se hacen varios pasos pequeños (de 0,05 s como mucho) antes de dibujar, hasta 0,25 s por imagen.
  const DT = Math.min(.25, Math.max(0, (now - last) / 1000)); last = now; gt += DT;
  const n = Math.max(1, Math.ceil(DT / .05)), dt = DT / n;
  const steps = f => { for (let i = 0; i < n; i++) { const m = S && S.mode, l = S && S.loc, sc = scene; f(); if (!S || S.mode !== m || S.loc !== l || scene !== sc) break; } }; // para si cambia de pantalla a mitad
  fpsTick(now);
  timerTick(DT); lockCheck(DT);
  if (LOCKED) { requestAnimationFrame(frame); return; } // juego parado por el TIMER
  try {
    if (!S) { // fondo animado detrás del título
      if (!cam) { cam = { x: CX, y: CY }; npcs = Array.from({ length: 40 }, () => makeNpc()); bubbles = []; A = { x: -999, y: -999 }; PA = { x: -999, y: -999 }; MA = { x: -999, y: -999 }; trail = [{ x: 0, y: 0 }]; }
      titleCam += DT * .05; cam.x = CX + Math.cos(titleCam) * 700; cam.y = CY + Math.sin(titleCam) * 520;
      steps(() => npcs.forEach(n => updateNpc(n, dt)));
      renderTitleBg(gt);
    } else if (S.mode === 'world' && S.loc === 'hotel') { steps(() => updateHotel(dt)); if (S.mode === 'world' || S.mode === 'panel') renderHotel(gt); hud(); }
    else if (S.mode === 'world') { autoQuality(DT); steps(() => updateWorld(dt)); if (S.mode === 'world' || S.mode === 'panel') renderWorld(gt); hud(); }
    else if (S.mode === 'scene' && scene) { steps(() => scene && scene.update(dt)); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); if (scene) scene.draw(ctx, gt); else renderWorld(gt); }
    else if (S.loc === 'hotel') { renderHotel(gt); hud(); }
    else { steps(() => npcs.forEach(n => updateNpc(n, dt))); renderWorld(gt); hud(); }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
/* ---------- Contador de fluidez (imágenes por segundo), para Papá y Mamá: se enciende en ⚙️ Configuración ---------- */
let fpsEl = null, fpsN = 0, fpsT0 = 0;
function fpsTick(now) {
  if (!saved.fps) { if (fpsEl) fpsEl.hidden = true; return; }
  if (!fpsEl) { fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:50;pointer-events:none;background:rgba(0,0,0,.6);color:#fff;font:800 14px ui-rounded,"Segoe UI",system-ui,sans-serif;padding:4px 8px;border-radius:8px'; document.body.appendChild(fpsEl); fpsT0 = now; }
  fpsEl.hidden = false; fpsN++;
  if (now - fpsT0 >= 1000) { const f = Math.round(fpsN * 1000 / (now - fpsT0)); fpsEl.textContent = `${f} imágenes/s`; fpsEl.style.color = f >= 45 ? '#8ff0a4' : f >= 25 ? '#ffd23f' : '#ff8a8a'; fpsN = 0; fpsT0 = now; }
}
function renderTitleBg(t) {
  const fakeS = { bladder: 0, t };
  const keep = S; S = fakeS; titleBg = true; renderWorld(t); titleBg = false; S = keep;
}
requestAnimationFrame(frame);
if (location.hash === '#debug') window.DBG = { get S() { return S; }, get A() { return A; }, get PA() { return PA; }, get MA() { return MA; }, PLACES, openPlace, worldTap, startRide, startWC, startEat, goTo, endDay, enterHotel, loadArea, hotelGo, get hotelObjs() { return hotelObjs; }, saved, persist, newMorning, routinePopup, closeUpScene, setPijama, comedorAsk, enterBuffet, buffetDoor, enterPlayground, enterPool, setBanador, kidsAct, wsPlay: (id, who) => wsPlay(WSLIDES[id], who), hotelWalkTo: w => hotelWalk(w) };

// Evitar zoom / scroll en iOS
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
})();
