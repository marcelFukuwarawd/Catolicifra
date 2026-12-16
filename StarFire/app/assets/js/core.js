'use strict';
// ============ STAR FIRE - core ============
const H = 270;
let W = 480;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const buf = document.createElement('canvas');
let g = buf.getContext('2d');
const view = { s: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const ww = window.innerWidth, wh = window.innerHeight;
  cv.width = Math.round(ww * dpr); cv.height = Math.round(wh * dpr);
  cv.style.width = ww + 'px'; cv.style.height = wh + 'px';
  const a = ww / Math.max(1, wh);
  W = Math.max(420, Math.min(640, Math.round(H * a))) & ~1;
  buf.width = W; buf.height = H;
  g = buf.getContext('2d'); g.imageSmoothingEnabled = false;
  const s = Math.min(cv.width / W, cv.height / H);
  view.s = s; view.ox = Math.floor((cv.width - W * s) / 2); view.oy = Math.floor((cv.height - H * s) / 2);
}
window.addEventListener('resize', resize);
resize();

function present() {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(buf, 0, 0, W, H, view.ox, view.oy, Math.round(W * view.s), Math.round(H * view.s));
}

// ---------- math / rng ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function angTo(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); }
function dist2(x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }

// ---------- input ----------
const input = {
  keys: {}, kp: {},            // held / pressed this frame (keyboard)
  mdx: 0, mdy: 0,              // accumulated relative drag (internal px)
  movePid: null, mlx: 0, mly: 0,
  btns: [],                    // active on-screen buttons [{id,x,y,r}]
  bheld: {}, bpress: {},
  taps: [],                    // menu taps {x,y}
  pid2btn: {},
  anyTouch: false,
  ax: 0, ay: 0,                // analog stick (-1..1)
};
function toInternal(cx, cy) {
  const dpr = window.devicePixelRatio || 1;
  return { x: (cx * dpr - view.ox) / view.s, y: (cy * dpr - view.oy) / view.s };
}
function btnAt(p) {
  for (const b of input.btns) {
    if (dist2(p.x, p.y, b.x, b.y) <= (b.r + 6) * (b.r + 6)) return b;
  }
  return null;
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  input.anyTouch = true;
  if (window.Sfx) Sfx.unlock();
  const p = toInternal(e.clientX, e.clientY);
  input.taps.push(p);
  const b = btnAt(p);
  if (b) { input.pid2btn[e.pointerId] = b.id; input.bheld[b.id] = true; input.bpress[b.id] = true; return; }
  if (input.movePid === null) { input.movePid = e.pointerId; input.mlx = p.x; input.mly = p.y; }
}, { passive: false });
cv.addEventListener('pointermove', e => {
  e.preventDefault();
  if (e.pointerId !== input.movePid) return;
  const p = toInternal(e.clientX, e.clientY);
  input.mdx += p.x - input.mlx; input.mdy += p.y - input.mly;
  input.mlx = p.x; input.mly = p.y;
}, { passive: false });
function ptrUp(e) {
  if (e.pointerId === input.movePid) input.movePid = null;
  const id = input.pid2btn[e.pointerId];
  if (id) { input.bheld[id] = false; delete input.pid2btn[e.pointerId]; }
}
cv.addEventListener('pointerup', ptrUp);
cv.addEventListener('pointercancel', ptrUp);
cv.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (window.Sfx) Sfx.unlock();
  if (!input.keys[e.code]) input.kp[e.code] = true;
  input.keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { input.keys[e.code] = false; });
// ---------- game controller (Bluetooth / USB) ----------
// Two sources feed the same state: Android key/motion events sent by MainActivity (padKey/padAxis),
// and the browser Gamepad API (polled). Buttons become virtual keys 'PadA', 'PadUp', ... in input.keys/kp.
const PAD_BTNS = ['A', 'B', 'X', 'Y', 'L', 'R', 'Start', 'Select', 'Up', 'Down', 'Left', 'Right'];
const pad = { java: {}, jpress: {}, gp: {}, prev: {}, jx: 0, jy: 0, gx: 0, gy: 0, name: null, last: 0 };
window.padKey = function (k, down) {
  if (down) { if (!pad.java[k]) pad.jpress[k] = true; pad.java[k] = true; } else pad.java[k] = false;
  pad.last = performance.now(); if (window.Sfx) Sfx.unlock();
};
window.padAxis = function (x, y) { pad.jx = Math.abs(x) > 0.2 ? x : 0; pad.jy = Math.abs(y) > 0.2 ? y : 0; pad.last = performance.now(); };
window.padConnected = function (name, on) {
  pad.name = on ? (name || 'CONTROLLER') : null;
  if (window.App) App.msg = { s: on ? 'CONTROLE CONECTADO' : 'CONTROLE DESCONECTADO', t: 2 };
};
window.addEventListener('gamepadconnected', e => window.padConnected(e.gamepad.id.slice(0, 20), true));
window.addEventListener('gamepaddisconnected', () => window.padConnected(null, false));
function pollGamepads() {
  pad.gp = {}; pad.gx = pad.gy = 0;
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of list) {
    if (!gp || !gp.connected) continue;
    const b = i => gp.buttons[i] && gp.buttons[i].pressed;
    const m = pad.gp;
    // standard mapping: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Select, 9 Start, 12-15 d-pad
    m.A = m.A || b(0); m.B = m.B || b(1); m.X = m.X || b(2); m.Y = m.Y || b(3);
    m.L = m.L || b(4) || b(6); m.R = m.R || b(5) || b(7); m.Select = m.Select || b(8); m.Start = m.Start || b(9);
    m.Up = m.Up || b(12); m.Down = m.Down || b(13); m.Left = m.Left || b(14); m.Right = m.Right || b(15);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.abs(ax) > 0.2) pad.gx = ax; if (Math.abs(ay) > 0.2) pad.gy = ay;
    if (Object.values(m).some(v => v) || pad.gx || pad.gy) pad.last = performance.now();
  }
}
// called once per logic step, before the game reads input
function updatePad() {
  pollGamepads();
  input.ax = pad.jx || pad.gx; input.ay = pad.jy || pad.gy;
  const held = {};
  for (const k of PAD_BTNS) held[k] = !!(pad.java[k] || pad.gp[k]);
  // stick also drives the digital directions (menus)
  if (input.ax < -0.5) held.Left = true; if (input.ax > 0.5) held.Right = true;
  if (input.ay < -0.5) held.Up = true; if (input.ay > 0.5) held.Down = true;
  for (const k of PAD_BTNS) {
    const c = 'Pad' + k;
    if ((held[k] && !pad.prev[k]) || pad.jpress[k]) input.kp[c] = true;
    input.keys[c] = held[k];
  }
  pad.prev = held; pad.jpress = {};
}
function padActive() { return !!pad.name || performance.now() - pad.last < 8000; }
function endFrameInput() { input.kp = {}; input.bpress = {}; input.taps.length = 0; }
function kpress(...codes) { return codes.some(c => input.kp[c]); }
function vibrate(ms) {
  if (!Opt.vibe) return;
  try { if (window.Android && Android.vibrate) Android.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
}

// ---------- storage ----------
const Store = {
  get(k, d) { try { const v = localStorage.getItem('sf_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('sf_' + k, JSON.stringify(v)); } catch (e) { } },
};
const Opt = Object.assign({ music: 7, sfx: 8, diff: 1, vibe: true, sens: 2 }, Store.get('opts', {}));
function saveOpts() { Store.set('opts', Opt); }

// ---------- canvas helpers ----------
function mkCanvas(w, h, fn) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  if (fn) fn(x, c);
  return c;
}
function hexRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, f) { // f>0 lighten, f<0 darken
  const [r, gg, b] = hexRgb(hex);
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  const c = v => Math.round((t - v) * p + v);
  return 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')';
}
function rgba(hex, a) { const [r, gg, b] = hexRgb(hex); return 'rgba(' + r + ',' + gg + ',' + b + ',' + a + ')'; }

// pixel-exact polygon fill
function poly(c, pts, col) {
  c.fillStyle = col;
  let minY = 1e9, maxY = -1e9;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  const n = pts.length;
  for (let y = Math.floor(minY); y < Math.ceil(maxY); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.round(xs[k]), x1 = Math.round(xs[k + 1]);
      if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1);
    }
  }
}
function ell(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    const t = 1 - (y * y) / (ry * ry + 0.01);
    if (t < 0) continue;
    const w = Math.round(rx * Math.sqrt(t));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// beveled armor panel
function panel(c, x, y, w, h, base, opts) {
  opts = opts || {};
  rect(c, x, y, w, h, base);
  rect(c, x, y, w, 1, shade(base, 0.35));
  rect(c, x, y, 1, h, shade(base, 0.2));
  rect(c, x, y + h - 1, w, 1, shade(base, -0.45));
  rect(c, x + w - 1, y, 1, h, shade(base, -0.3));
  if (opts.rivets) {
    c.fillStyle = shade(base, -0.5);
    for (let i = x + 3; i < x + w - 2; i += 6) { c.fillRect(i, y + 2, 1, 1); c.fillRect(i, y + h - 3, 1, 1); }
  }
  if (opts.lines) {
    c.fillStyle = shade(base, -0.25);
    for (let i = x + 5; i < x + w - 3; i += opts.lines) c.fillRect(i, y + 2, 1, h - 4);
  }
}
// add dark 1px outline around opaque pixels
function outline(cnv, col) {
  const c = cnv.getContext('2d'), w = cnv.width, h = cnv.height;
  const d = c.getImageData(0, 0, w, h), s = d.data, o = new Uint8ClampedArray(s);
  const [r, gg, b] = hexRgb(col || '#0a0b12');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (s[i + 3] > 40) continue;
    const n = (x > 0 && s[i - 1] > 120) || (x < w - 1 && s[i + 7] > 120) || (y > 0 && s[i - w * 4 + 3] > 120) || (y < h - 1 && s[i + w * 4 + 3] > 120);
    if (n) { o[i] = r; o[i + 1] = gg; o[i + 2] = b; o[i + 3] = 255; }
  }
  d.data.set(o); c.putImageData(d, 0, 0);
  return cnv;
}
function tintOf(cnv, col) {
  return mkCanvas(cnv.width, cnv.height, c => {
    c.drawImage(cnv, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = col; c.fillRect(0, 0, cnv.width, cnv.height);
  });
}
function flipX(cnv) { return mkCanvas(cnv.width, cnv.height, c => { c.translate(cnv.width, 0); c.scale(-1, 1); c.drawImage(cnv, 0, 0); }); }
function fromAscii(rows, pal) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  return mkCanvas(w, h, c => {
    for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x]; if (ch === '.' || ch === ' ') continue;
      const col = pal[ch]; if (!col) continue;
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    }
  });
}

// soft glow sprites (additive) - one cached sprite per color, scaled on draw
const glowCache = {};
function glowSpr(col) {
  if (glowCache[col]) return glowCache[col];
  const r = 32, s = r * 2;
  const cnv = mkCanvas(s, s, c => {
    const gr = c.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, rgba(col, 0.9)); gr.addColorStop(0.35, rgba(col, 0.35)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.fillRect(0, 0, s, s);
  });
  glowCache[col] = cnv; return cnv;
}
function glow(x, y, col, r, a) {
  if (r < 1 || a <= 0) return;
  const s = glowSpr(col), d = Math.round(r * 2);
  const pa = g.globalAlpha, pc = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a === undefined ? 1 : a);
  g.imageSmoothingEnabled = true;
  g.drawImage(s, Math.round(x - d / 2), Math.round(y - d / 2), d, d);
  g.imageSmoothingEnabled = false;
  g.globalAlpha = pa; g.globalCompositeOperation = pc;
}
// cached pixel circles (explosions, etc.)
const circCache = {};
function circ(x, y, r, col) {
  r = Math.max(1, Math.round(r));
  const k = col + r;
  let c = circCache[k];
  if (!c) { c = circCache[k] = mkCanvas(r * 2 + 1, r * 2 + 1, cx => ell(cx, r, r, r, r, col)); }
  g.drawImage(c, Math.round(x - r), Math.round(y - r));
}

// ---------- pixel-art auto shading ----------
// gives volume to procedural sprites: rim light on top/left edges, shadow on bottom/right,
// and a dithered top-to-bottom gradient. Neon/emissive and outline pixels are left untouched.
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
function autoShade(cnv, amt) {
  amt = amt === undefined ? 1 : amt;
  const c = cnv.getContext('2d'), w = cnv.width, h = cnv.height;
  const d = c.getImageData(0, 0, w, h), s = d.data, o = new Uint8ClampedArray(s);
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 120;
  let y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s[(y * w + x) * 4 + 3] > 120) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const span = Math.max(1, y1 - y0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (s[i + 3] < 120) continue;
    const r = s[i], gg = s[i + 1], b = s[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (mx > 190 && (mx - mn) / mx > 0.45) continue; // emissive
    if (mx < 34) continue;                             // outline / void
    let f = 0;
    if (!op(x, y - 1)) f += 0.32; else if (!op(x, y - 2)) f += 0.12;
    if (!op(x - 1, y)) f += 0.12;
    if (!op(x, y + 1)) f -= 0.38; else if (!op(x, y + 2)) f -= 0.14;
    if (!op(x + 1, y)) f -= 0.14;
    const gr = 0.16 - 0.42 * (y - y0) / span;
    f += Math.floor(gr * 8 + BAYER[y & 3][x & 3] / 16) / 8;
    f *= amt;
    if (f > 0) { o[i] = r + (255 - r) * f * 0.6; o[i + 1] = gg + (255 - gg) * f * 0.6; o[i + 2] = b + (255 - b) * f * 0.65; }
    else { const k = 1 + f; o[i] = r * k; o[i + 1] = gg * k; o[i + 2] = b * k + 8 * -f; }
  }
  d.data.set(o); c.putImageData(d, 0, 0);
  return cnv;
}
// finishing pass for procedural sprites
function finish(cnv, amt) { autoShade(cnv, amt); outline(cnv); return cnv; }

// ---------- greebles (mechanical details) ----------
function vent(c, x, y, w, h, base) {
  rect(c, x, y, w, h, '#14151f');
  for (let yy = y + 1; yy < y + h - 1; yy += 2) rect(c, x + 1, yy, w - 2, 1, shade(base || '#62687e', -0.15));
}
function hazard(c, x, y, w, h) {
  rect(c, x, y, w, h, '#1a1a1a');
  c.fillStyle = '#ffc23a';
  for (let k = -h; k < w; k += 4) for (let yy = 0; yy < h; yy++) { const xx = k + yy; if (xx >= 0 && xx < w && ((xx - yy - k) & 3) < 2) c.fillRect(x + xx, y + yy, 1, 1); }
  c.fillStyle = '#ffc23a';
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (((xx + yy) & 7) < 4) c.fillRect(x + xx, y + yy, 1, 1);
}
function winRow(c, x, y, n, dx, col, w) { for (let i = 0; i < n; i++) rect(c, x + i * dx, y, w || 2, 1, col); }
function pipe(c, x, y, len, th, col, vert) {
  if (vert) { rect(c, x, y, th, len, col); rect(c, x, y, 1, len, shade(col, 0.4)); rect(c, x + th - 1, y, 1, len, shade(col, -0.4)); for (let k = y + 3; k < y + len; k += 8) rect(c, x - 1, k, th + 2, 2, shade(col, -0.2)); }
  else { rect(c, x, y, len, th, col); rect(c, x, y, len, 1, shade(col, 0.4)); rect(c, x, y + th - 1, len, 1, shade(col, -0.4)); for (let k = x + 3; k < x + len; k += 8) rect(c, k, y - 1, 2, th + 2, shade(col, -0.2)); }
}
function barrel(c, x, y, len, th, col) { // horizontal gun barrel pointing left, muzzle at x
  rect(c, x + 3, y, len - 3, th, col); rect(c, x + 3, y, len - 3, 1, shade(col, 0.45));
  rect(c, x, y - 1, 4, th + 2, shade(col, -0.25)); rect(c, x, y - 1, 4, 1, shade(col, 0.2));
  rect(c, x + len - 6, y - 1, 5, th + 2, shade(col, -0.1));
  rect(c, x, y + (th >> 1), 1, 1, '#0b0c15');
}
// sprite for an aiming turret barrel (points right; rotate when drawing)
function barrelSpr(len, th, col) {
  return mkCanvas(len + 2, th + 4, c => { barrel(c, 1, 2, len, th, col); }, true);
}
// ---------- 5x7 bitmap font ----------
const FONT = {
  'A': [14, 17, 17, 31, 17, 17, 17], 'B': [30, 17, 17, 30, 17, 17, 30], 'C': [14, 17, 16, 16, 16, 17, 14], 'D': [30, 17, 17, 17, 17, 17, 30],
  'E': [31, 16, 16, 30, 16, 16, 31], 'F': [31, 16, 16, 30, 16, 16, 16], 'G': [14, 17, 16, 23, 17, 17, 15], 'H': [17, 17, 17, 31, 17, 17, 17],
  'I': [14, 4, 4, 4, 4, 4, 14], 'J': [7, 2, 2, 2, 2, 18, 12], 'K': [17, 18, 20, 24, 20, 18, 17], 'L': [16, 16, 16, 16, 16, 16, 31],
  'M': [17, 27, 21, 21, 17, 17, 17], 'N': [17, 17, 25, 21, 19, 17, 17], 'O': [14, 17, 17, 17, 17, 17, 14], 'P': [30, 17, 17, 30, 16, 16, 16],
  'Q': [14, 17, 17, 17, 21, 18, 13], 'R': [30, 17, 17, 30, 20, 18, 17], 'S': [15, 16, 16, 14, 1, 1, 30], 'T': [31, 4, 4, 4, 4, 4, 4],
  'U': [17, 17, 17, 17, 17, 17, 14], 'V': [17, 17, 17, 17, 17, 10, 4], 'W': [17, 17, 17, 21, 21, 21, 10], 'X': [17, 17, 10, 4, 10, 17, 17],
  'Y': [17, 17, 10, 4, 4, 4, 4], 'Z': [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 2, 4, 8, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14], '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0], '-': [0, 0, 0, 31, 0, 0, 0],
  '%': [24, 25, 2, 4, 8, 19, 3], '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], '/': [1, 1, 2, 4, 8, 16, 16],
  'x': [0, 0, 17, 10, 4, 10, 17], '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8], '+': [0, 4, 4, 31, 4, 4, 0],
  '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], "'": [4, 4, 8, 0, 0, 0, 0], '=': [0, 0, 31, 0, 31, 0, 0],
  '#': [10, 10, 31, 10, 31, 10, 10], '"': [10, 10, 0, 0, 0, 0, 0], '_': [0, 0, 0, 0, 0, 0, 31], '*': [0, 4, 21, 14, 21, 4, 0],
  '©': [14, 17, 23, 25, 23, 17, 14], '|': [4, 4, 4, 4, 4, 4, 4],
};
const fontAtlas = {};
const FONT_KEYS = Object.keys(FONT);
function atlasFor(col) {
  if (fontAtlas[col]) return fontAtlas[col];
  const cnv = mkCanvas(FONT_KEYS.length * 6, 7, c => {
    c.fillStyle = col;
    FONT_KEYS.forEach((k, i) => {
      const rows = FONT[k];
      for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y] & (16 >> x)) c.fillRect(i * 6 + x, y, 1, 1);
    });
  });
  const idx = {}; FONT_KEYS.forEach((k, i) => idx[k] = i);
  fontAtlas[col] = { cnv, idx };
  return fontAtlas[col];
}
function textW(s, sc) { sc = sc || 1; return s.length * 6 * sc - sc; }
// align: 0 left, 1 center, 2 right
function text(s, x, y, col, sc, align, shadowCol) {
  sc = sc || 1; s = String(s);
  const w = textW(s, sc);
  if (align === 1) x -= Math.floor(w / 2); else if (align === 2) x -= w;
  x = Math.round(x); y = Math.round(y);
  if (shadowCol !== null) drawStr(s, x + sc, y + sc, shadowCol || 'rgba(0,0,0,0.85)', sc);
  drawStr(s, x, y, col, sc);
  return w;
}
function drawStr(s, x, y, col, sc) {
  const a = atlasFor(col);
  for (let i = 0; i < s.length; i++) {
    let ch = s[i];
    if (ch !== 'x' && ch !== ' ') ch = ch.toUpperCase();
    const k = a.idx[ch];
    if (k !== undefined) g.drawImage(a.cnv, k * 6, 0, 5, 7, x + i * 6 * sc, y, 5 * sc, 7 * sc);
  }
}
// big title text with gradient + outline, returns canvas
function titleText(s, sc, colTop, colBot, outlineCol, glowCol) {
  const w = textW(s, sc), h = 7 * sc;
  const pad = 4;
  const base = mkCanvas(w + pad * 2, h + pad * 2, c => {
    const a = atlasFor('#ffffff');
    for (let i = 0; i < s.length; i++) {
      const k = a.idx[s[i].toUpperCase()]; if (k === undefined) continue;
      c.drawImage(a.cnv, k * 6, 0, 5, 7, pad + i * 6 * sc, pad, 5 * sc, 7 * sc);
    }
    c.globalCompositeOperation = 'source-atop';
    const gr = c.createLinearGradient(0, pad, 0, pad + h);
    gr.addColorStop(0, colTop); gr.addColorStop(0.48, shade(colTop, -0.05)); gr.addColorStop(0.52, colBot); gr.addColorStop(1, shade(colBot, -0.35));
    c.fillStyle = gr; c.fillRect(0, 0, w + pad * 2, h + pad * 2);
    // chrome highlight lines
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(0, pad + sc, w + pad * 2, Math.max(1, sc >> 1));
  });
  outline(base, outlineCol);
  outline(base, outlineCol);
  return base;
}
function fmtScore(n) {
  const s = String(Math.max(0, Math.floor(n))).padStart(8, '0');
  return s.slice(0, 2) + ',' + s.slice(2, 5) + ',' + s.slice(5);
}
// score with dim leading zeros (like the arcade HUD)
function scoreText(n, x, y, col, dim) {
  const s = fmtScore(n);
  let i = 0; while (i < s.length - 1 && (s[i] === '0' || s[i] === ',')) i++;
  const a = s.slice(0, i), b = s.slice(i);
  text(a, x, y, dim, 1, 0);
  text(b, x + a.length * 6, y, col, 1, 0);
}
