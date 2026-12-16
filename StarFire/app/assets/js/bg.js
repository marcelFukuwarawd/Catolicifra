'use strict';
// ============ parallax pixel-art backgrounds ============
const TW = 1024; // tile width of every parallax layer

function wrapDraw(c, x, fn) { fn(x); if (x < 0) fn(x + TW); if (x + 200 > TW) fn(x - TW); }

function kanji(c, x, y, s, col, rng) { // random "kanji-like" neon glyph in s x s box
  c.fillStyle = col;
  const n = 2 + (rng() * 3 | 0);
  for (let i = 0; i < n; i++) {
    if (rng() < 0.55) { const yy = y + (rng() * s | 0); const x0 = x + (rng() * s * 0.4 | 0); c.fillRect(x0, yy, Math.max(2, s - (x0 - x) - (rng() * 2 | 0)), 1); }
    else { const xx = x + (rng() * s | 0); const y0 = y + (rng() * s * 0.4 | 0); c.fillRect(xx, y0, 1, Math.max(2, s - (y0 - y))); }
  }
  if (rng() < 0.5) { c.fillRect(x, y + s - 1, s, 1); }
}
function neonSign(c, x, y, w, h, col, rng, vertical) {
  c.save();
  c.fillStyle = '#07060c'; c.fillRect(x, y, w, h);
  c.shadowColor = col; c.shadowBlur = 6;
  c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const s = Math.max(4, Math.min(7, (vertical ? w : h) - 4));
  if (vertical) for (let yy = y + 3; yy + s < y + h - 1; yy += s + 2) kanji(c, x + Math.floor((w - s) / 2), yy, s, col, rng);
  else for (let xx = x + 3; xx + s < x + w - 1; xx += s + 2) kanji(c, xx, y + Math.floor((h - s) / 2), s, col, rng);
  c.restore();
}
const NEON = ['#ff4fd8', '#3fe8ff', '#3dff8a', '#ff8a3a', '#b46bff', '#ff3a6a'];

function building(c, x, y, w, h, o, rng) {
  // o: {base, rim, win:[cols], dens, antenna, signs}
  const draw = (xx) => {
    c.fillStyle = o.base; c.fillRect(xx, y, w, h);
    c.fillStyle = o.rim; c.fillRect(xx, y, 1, h);
    c.fillStyle = shade(o.base, -0.35); c.fillRect(xx + w - 2, y, 2, h);
    // top cap
    c.fillStyle = shade(o.base, 0.15); c.fillRect(xx, y, w, 2);
    if (o.stepTop && w > 14) { c.fillStyle = o.base; c.fillRect(xx + 3, y - 6, w - 6, 6); c.fillStyle = o.rim; c.fillRect(xx + 3, y - 6, 1, 6); }
  };
  wrapDraw(c, x, draw);
  // windows
  const wins = [];
  for (let yy = y + 4; yy < y + h - 3; yy += o.wy || 4)
    for (let xx = x + 3; xx < x + w - 3; xx += o.wx || 3)
      if (rng() < o.dens) wins.push([xx, yy, o.win[rng() * o.win.length | 0]]);
  wrapDraw(c, 0, off => { for (const wv of wins) { c.fillStyle = wv[2]; c.fillRect(wv[0] + off, wv[1], 1, 2); } });
  if (o.antenna && rng() < 0.6) {
    const ax = x + (w * rng() | 0), ah = 6 + (rng() * 14 | 0);
    wrapDraw(c, ax, xx => { c.fillStyle = shade(o.base, 0.1); c.fillRect(xx, y - ah, 1, ah); c.fillStyle = '#ff3030'; c.fillRect(xx, y - ah, 1, 1); });
  }
  if (o.signs && rng() < o.signs) {
    const vert = rng() < 0.6;
    const col = NEON[rng() * NEON.length | 0];
    const sw = vert ? 9 + (rng() * 4 | 0) : Math.min(w - 4, 22 + (rng() * 16 | 0)), sh = vert ? 24 + (rng() * 22 | 0) : 11;
    const sx = x + (vert ? (rng() < 0.5 ? -3 : w - sw + 3) : 2), sy = y + 8 + (rng() * Math.max(1, h * 0.4) | 0);
    const seed = rng() * 1e9 | 0;
    wrapDraw(c, sx, xx => neonSign(c, xx, sy, sw, sh, col, mulberry(seed), vert));
  }
}
function skyGrad(c, stops) {
  const gr = c.createLinearGradient(0, 0, 0, H);
  stops.forEach(s => gr.addColorStop(s[0], s[1]));
  c.fillStyle = gr; c.fillRect(0, 0, TW, H);
}
function clouds(c, rng, col, y0, y1, n) {
  for (let i = 0; i < n; i++) {
    const x = rng() * TW, y = y0 + rng() * (y1 - y0), w = 40 + rng() * 140, h = 3 + rng() * 6;
    wrapDraw(c, x, xx => { c.fillStyle = col; c.fillRect(xx | 0, y | 0, w | 0, h | 0); c.fillRect((xx + w * 0.2) | 0, (y - 2) | 0, (w * 0.5) | 0, 2); });
  }
}
function skylineLayer(rng, o) {
  return mkCanvas(TW, H, c => {
    let x = -10;
    while (x < TW) {
      const w = o.wMin + (rng() * (o.wMax - o.wMin) | 0);
      const h = o.hMin + (rng() * (o.hMax - o.hMin) | 0);
      building(c, x, o.ground - h, w, h + 40, o, rng);
      x += w + (rng() * o.gap | 0);
    }
  });
}
function pyramid(c, cx, base, w, h, col, lineCol) {
  poly(c, [[cx - w / 2, base], [cx, base - h], [cx + w / 2, base]], col);
  poly(c, [[cx, base - h], [cx + w / 2, base], [cx + w * 0.18, base]], shade(col, -0.3));
  // lit grid lines
  c.fillStyle = lineCol;
  for (let yy = base - h + 8; yy < base; yy += 5) {
    const half = (yy - (base - h)) / h * w / 2;
    for (let xx = cx - half + 2; xx < cx + half - 2; xx += 3) if (((xx * 7 + yy * 13) & 7) < 4) c.fillRect(xx | 0, yy, 1, 1);
  }
  c.fillStyle = shade(col, 0.3);
  poly(c, [[cx - 1, base - h], [cx + 1, base - h], [cx - w / 2 + 1, base], [cx - w / 2 - 1, base]], shade(col, 0.25));
  c.fillStyle = '#ff3030'; c.fillRect(cx - 1, base - h - 3, 2, 3);
}
function hologram(c, x, y, w, h, col) { // billboard with a face profile
  c.save();
  c.fillStyle = '#050a14'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
  const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, shade(col, -0.35)); gr.addColorStop(1, shade(col, -0.75));
  c.fillStyle = gr; c.fillRect(x, y, w, h);
  ell(c, x + w * 0.5, y + h * 0.42, w * 0.26, h * 0.24, shade(col, 0.1));
  poly(c, [[x + w * 0.28, y + h * 0.45], [x + w * 0.2, y + h], [x + w * 0.8, y + h], [x + w * 0.7, y + h * 0.5]], shade(col, -0.2));
  ell(c, x + w * 0.5, y + h * 0.3, w * 0.32, h * 0.16, shade(col, -0.45)); // hair
  rect(c, x + w * 0.37, y + h * 0.42, w * 0.1, 1, '#03060c'); rect(c, x + w * 0.55, y + h * 0.42, w * 0.1, 1, '#03060c');
  rect(c, x + w * 0.45, y + h * 0.56, w * 0.12, 1, shade(col, -0.5));
  c.globalAlpha = 0.25; c.fillStyle = '#000';
  for (let yy = y; yy < y + h; yy += 2) c.fillRect(x, yy, w, 1);
  c.globalAlpha = 1;
  c.shadowColor = col; c.shadowBlur = 8; c.strokeStyle = col; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  c.restore();
}
function highway(c, y, rng, col, pillarCol) {
  c.fillStyle = shade(col, -0.2); c.fillRect(0, y, TW, 7);
  c.fillStyle = shade(col, 0.2); c.fillRect(0, y, TW, 1);
  c.fillStyle = shade(col, -0.5); c.fillRect(0, y + 7, TW, 2);
  for (let x = 0; x < TW; x += 4) { c.fillStyle = shade(col, 0.05); c.fillRect(x, y - 3, 1, 3); }
  c.fillStyle = shade(col, 0.1); c.fillRect(0, y - 3, TW, 1);
  for (let x = 20; x < TW; x += 90 + (rng() * 40 | 0)) { c.fillStyle = pillarCol; c.fillRect(x, y + 9, 8, H - y); c.fillStyle = shade(pillarCol, 0.2); c.fillRect(x, y + 9, 1, H - y); }
  for (let x = 6; x < TW; x += 32) { c.fillStyle = '#ffd88a'; c.fillRect(x, y - 6, 1, 3); c.fillRect(x, y - 6, 3, 1); }
}
// foreground rooftop structures at the bottom
function rooftops(rng, o) {
  return mkCanvas(TW, H, c => {
    let x = 0;
    while (x < TW) {
      const w = 60 + (rng() * 120 | 0), h = o.hMin + (rng() * (o.hMax - o.hMin) | 0);
      if (rng() < o.gapP) { x += 30 + (rng() * 70 | 0); continue; }
      const y = H - h;
      wrapDraw(c, x, xx => {
        panel(c, xx, y, w, h, o.col, { lines: 7 });
        c.fillStyle = shade(o.col, -0.4); c.fillRect(xx, y + 8, w, 2);
        // railing
        c.fillStyle = shade(o.col, 0.15); c.fillRect(xx - 2, y - 6, w + 4, 1);
        for (let r = xx; r < xx + w; r += 5) c.fillRect(r, y - 6, 1, 6);
        // boxes / AC units
        for (let i = 0; i < 2; i++) {
          const bw = 10 + (((xx + i * 37) * 13) % 16), bx = xx + 6 + ((i * 47 + w) % Math.max(1, w - bw - 8));
          panel(c, bx, y - 10, bw, 10, shade(o.col, 0.08), { rivets: true });
        }
      });
      // lit doorway / windows
      if (rng() < 0.7) {
        const lx = x + 6 + (rng() * (w - 20) | 0), col = pick(o.lights);
        wrapDraw(c, lx, xx => { c.save(); c.shadowColor = col; c.shadowBlur = 6; c.fillStyle = col; c.fillRect(xx, y + 14, 8, 1); c.fillRect(xx, y + 20, 8, 1); c.restore(); });
      }
      if (rng() < o.signP) {
        const col = pick(NEON), seed = rng() * 1e9 | 0, sx = x + 8 + (rng() * (w - 40) | 0);
        wrapDraw(c, sx, xx => neonSign(c, xx, y + 14, 28, 12, col, mulberry(seed), false));
      }
      x += w + 4 + (rng() * 40 | 0);
    }
  });
}

// ------------- stage background definitions (pictures from the sprite sheets) -------------
// a scrolling layer: the sheet picture followed by its mirror image, so the loop is seamless
function picLayer(im, y, tint, tintA) {
  const w = im.width;
  return mkCanvas(w * 2, H, c => {
    c.drawImage(im, 0, y);
    c.save(); c.translate(w * 2, 0); c.scale(-1, 1); c.drawImage(im, 0, y); c.restore();
    if (tint) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = tintA; c.fillStyle = tint; c.fillRect(0, 0, w * 2, H); c.restore(); }
  });
}
function makeBg(stage) {
  const rng = mulberry(1234 + stage * 977);
  const L = { haze: '#2a2048', layers: [], sky: null, rain: 0, rainCol: '#9fb4ff', fog: '#40305a', stage, flash: 0, lightning: 0, smoke: [], water: false, traffic: [] };
  const sky = (stops, cl) => mkCanvas(TW, H, c => { skyGrad(c, stops); if (cl) clouds(c, rng, cl[0], cl[1], cl[2], cl[3]); });
  if (stage === 0) { // NEON RAIN - industrial city at dusk
    L.sky = sky([[0, '#0a0a1e'], [1, '#2a1a3a']]);
    L.layers.push({ c: picLayer(IMG.scene1, 0), sp: 0.16 });
    L.rain = 170; L.fog = 'rgba(90,70,130,0.22)';
  } else if (stage === 1) { // INDUSTRIAL CORE
    L.sky = sky([[0, '#120c1c'], [0.45, '#3a2236'], [0.8, '#7a3a3a'], [1, '#2a1a22']], ['rgba(70,50,60,0.6)', 15, 110, 30]);
    L.layers.push({ c: picLayer(IMG.stripA2, H - 172, '#3a2230', 0.45), sp: 0.1 });
    L.layers.push({ c: picLayer(IMG.stripB, H - 230), sp: 0.32 });
    L.rain = 60; L.rainCol = '#c8a8b8'; L.fog = 'rgba(120,70,60,0.22)'; L.haze = '#3a2230';
  } else if (stage === 2) { // NEON HARBOR - stormy port
    L.sky = sky([[0, '#0a0c1a'], [1, '#0a1620']]);
    L.layers.push({ c: picLayer(IMG.scene2, 0), sp: 0.16 });
    L.waves = 222;
    L.rain = 220; L.lightning = 1; L.fog = 'rgba(60,70,110,0.2)'; L.haze = '#1e2442';
  } else if (stage === 3) { // SKYWAY RUSH
    L.sky = sky([[0, '#0c0a1e'], [0.5, '#24204a'], [0.85, '#4a2a6a'], [1, '#1a1a36']], ['rgba(70,60,110,0.55)', 20, 100, 22]);
    L.layers.push({ c: picLayer(IMG.stripB2, H - 186, '#241e4a', 0.5), sp: 0.1 });
    L.layers.push({ c: picLayer(IMG.stripA, H - 200), sp: 0.34 });
    L.rain = 110; L.fog = 'rgba(80,60,140,0.2)'; L.haze = '#241e4a';
  } else { // PYRAMID SPIRE - the city at night, seen from the tower
    L.sky = sky([[0, '#05040c'], [0.35, '#160c2a'], [0.7, '#3a1640'], [1, '#12081a']]);
    L.stars = [];
    for (let i = 0; i < 90; i++) L.stars.push([rng() * TW, rng() * 120, rng()]);
    L.layers.push({ c: picLayer(IMG.stripA2, H - 166, '#2a1040', 0.55), sp: 0.07 });
    L.layers.push({ c: picLayer(IMG.stripB, H - 222, '#2a1040', 0.2), sp: 0.28 });
    L.rain = 50; L.lightning = 1; L.beams = true; L.fog = 'rgba(100,40,120,0.2)'; L.haze = '#2a1040';
  }
  L.drops = [];
  for (let i = 0; i < L.rain; i++) L.drops.push([Math.random() * 700, Math.random() * H, 0.6 + Math.random() * 0.8]);
  L.smokeP = [];
  return L;
}

function drawBg(L, scroll, t, dt) {
  g.drawImage(L.sky, 0, 0, W, H, 0, 0, W, H);
  if (L.stars) for (const s of L.stars) { g.fillStyle = s[2] > 0.8 ? '#ffffff' : '#8a8ab8'; if ((t * 3 + s[2] * 10) % 7 > 0.3) g.fillRect(((s[0] - scroll * 0.02) % TW + TW) % TW | 0, s[1] | 0, 1, 1); }
  // lightning
  if (L.lightning) {
    if (L.flash > 0) L.flash -= dt;
    else if (Math.random() < dt / 5) { L.flash = 0.25; L.bolt = mkBolt(); Sfx.thunder(); }
    if (L.flash > 0 && L.bolt) {
      g.strokeStyle = '#d8e0ff'; g.lineWidth = 1; g.beginPath();
      for (const seg of L.bolt) { g.moveTo(seg[0], seg[1]); g.lineTo(seg[2], seg[3]); }
      g.stroke();
      glow(L.bolt[0][0], 30, '#a0b0ff', 60, 0.5);
    }
  }
  for (let i = 0; i < L.layers.length; i++) {
    const ly = L.layers[i], lw = ly.c.width;
    const off = ((scroll * ly.sp) % lw + lw) % lw;
    for (let x = -off; x < W; x += lw) g.drawImage(ly.c, Math.round(x), 0);
  }
  if (L.waves) drawWaves(L, t);
  if (L.beams) drawBeams(t, scroll);
  if (L.flash > 0) { g.fillStyle = 'rgba(200,210,255,' + (L.flash * 0.6).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
}
// moving highlights over the painted sea
function drawWaves(L, t) {
  const y0 = L.waves;
  for (let y = y0; y < H; y += 3) {
    const k = (y - y0) / (H - y0);
    g.fillStyle = rgba('#9ad0ff', 0.28 - k * 0.1);
    for (let x = ((y * 13 + t * 40 * (1 + k)) % 28) - 28; x < W; x += 28) g.fillRect(x | 0, y, 5 + (k * 8 | 0), 1);
  }
}
// layers drawn in front of the action
function drawFg(L, t, dt) {
  // fog band
  const gr = g.createLinearGradient(0, H - 80, 0, H);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, L.fog);
  g.fillStyle = gr; g.fillRect(0, H - 80, W, 80);
  // rain
  if (L.drops.length) {
    g.strokeStyle = rgba(L.rainCol, 0.38); g.lineWidth = 1; g.beginPath();
    for (const d of L.drops) {
      d[0] -= 90 * d[2] * dt; d[1] += 420 * d[2] * dt;
      if (d[1] > H) { d[1] = -10; d[0] = Math.random() * (W + 120); }
      if (d[0] < -20) d[0] += W + 120;
      const x = d[0] | 0, y = d[1] | 0;
      g.moveTo(x + 0.5, y); g.lineTo(x - 2 * d[2] + 0.5, y + 9 * d[2]);
    }
    g.stroke();
  }
}
function mkBolt() {
  const segs = []; let x = 60 + Math.random() * (W - 120), y = 0;
  while (y < 150) { const nx = x + rnd(-14, 14), ny = y + rnd(8, 18); segs.push([x, y, nx, ny]); if (Math.random() < 0.2) segs.push([nx, ny, nx + rnd(-20, 20), ny + rnd(10, 25)]); x = nx; y = ny; }
  return segs;
}
function drawCars(ly, off, dt) {
  const y = ly.traffic.y;
  for (const c of ly.cars) {
    c.x += c.dir * c.v * dt; if (c.x > TW) c.x -= TW; if (c.x < 0) c.x += TW;
    let sx = c.x - off; if (sx < -10) sx += TW; if (sx > W + 10) continue;
    sx |= 0;
    g.fillStyle = c.col; g.fillRect(sx, y, 7, 3);
    g.fillStyle = '#1a1c28'; g.fillRect(sx + 2, y - 1, 3, 1);
    if (c.dir > 0) { g.fillStyle = '#fff3a0'; g.fillRect(sx + 7, y + 1, 2, 1); g.fillStyle = '#ff2a2a'; g.fillRect(sx - 1, y + 1, 1, 1); }
    else { g.fillStyle = '#fff3a0'; g.fillRect(sx - 2, y + 1, 2, 1); g.fillStyle = '#ff2a2a'; g.fillRect(sx + 7, y + 1, 1, 1); }
  }
}
function drawSmoke(L, scroll, sp, dt) {
  const off = ((scroll * sp) % TW + TW) % TW;
  if (Math.random() < dt * 14) {
    const s = pick(L.smoke); let x = s[0] - off; if (x < -20) x += TW;
    if (x < W + 20) L.smokeP.push({ x, y: s[1], r: 3, a: 0.7, vx: -12 - Math.random() * 10, vy: -10 - Math.random() * 8 });
  }
  for (let i = L.smokeP.length - 1; i >= 0; i--) {
    const p = L.smokeP[i]; p.x += (p.vx - 30 * sp) * dt; p.y += p.vy * dt; p.r += dt * 5; p.a -= dt * 0.18;
    if (p.a <= 0) { L.smokeP.splice(i, 1); continue; }
    g.globalAlpha = p.a; ell(g, p.x, p.y, p.r, p.r * 0.8, '#5a4a52'); ell(g, p.x - 1, p.y - 1, p.r * 0.6, p.r * 0.5, '#7a6a6e'); g.globalAlpha = 1;
  }
}
function drawWater(L, t) {
  const y0 = L.water;
  const gr = g.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, '#13304a'); gr.addColorStop(1, '#06121e');
  g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
  // neon reflections
  const refl = ['#ff4fd8', '#3fe8ff', '#ffd27a'];
  for (let i = 0; i < 14; i++) {
    const x = ((i * 97 - t * 25) % (W + 40) + W + 40) % (W + 40) - 20;
    g.fillStyle = rgba(refl[i % 3], 0.35);
    for (let y = y0 + 3; y < H; y += 3) if (((y + i * 5 + (t * 8 | 0)) % 7) < 4) g.fillRect(x + Math.sin(y * 0.4 + t * 3) * 2 | 0, y, 3 + (i % 3), 1);
  }
  // wave highlights
  for (let y = y0; y < H; y += 4) {
    const k = (y - y0) / (H - y0);
    g.fillStyle = rgba('#7ab8e8', 0.35 - k * 0.15);
    for (let x = ((y * 13 + t * 40 * (1 + k)) % 24) - 24; x < W; x += 24) g.fillRect(x | 0, y, 6 + (k * 8 | 0), 1);
  }
  g.fillStyle = 'rgba(160,210,255,0.5)'; g.fillRect(0, y0, W, 1);
}
function drawBeams(t, scroll) {
  for (let i = 0; i < 3; i++) {
    const x = ((i * 220 - scroll * 0.9) % (W + 200) + W + 200) % (W + 200) - 100;
    const a = 0.12 + 0.06 * Math.sin(t * 2 + i);
    const gr = g.createLinearGradient(x - 6, 0, x + 6, 0);
    gr.addColorStop(0, 'rgba(80,220,255,0)'); gr.addColorStop(0.5, 'rgba(120,230,255,' + a + ')'); gr.addColorStop(1, 'rgba(80,220,255,0)');
    g.fillStyle = gr; g.fillRect(x - 6, 0, 12, H);
  }
}
