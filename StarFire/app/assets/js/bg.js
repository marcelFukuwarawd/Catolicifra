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

// ------------- stage background definitions -------------
function makeBg(stage) {
  const rng = mulberry(1234 + stage * 977);
  const L = { haze: '#2a2048', layers: [], sky: null, rain: 0, rainCol: '#9fb4ff', fog: '#40305a', stage, flash: 0, lightning: 0, smoke: [], water: false, traffic: [] };
  const sky = (stops, cl) => mkCanvas(TW, H, c => { skyGrad(c, stops); if (cl) clouds(c, rng, cl[0], cl[1], cl[2], cl[3]); });

  if (stage === 0) { // NEON RAIN
    L.sky = sky([[0, '#0a0a1e'], [0.45, '#2a1e48'], [0.75, '#5a2e66'], [1, '#2a1a3a']], ['rgba(60,50,95,0.6)', 20, 110, 26]);
    L.layers.push({ c: skylineLayer(rng, { ground: 190, wMin: 12, wMax: 26, hMin: 30, hMax: 85, gap: 8, base: '#151a30', rim: '#2a3a68', win: ['#2a5a8a', '#3a6aa0', '#6a4a8a'], dens: 0.35, antenna: true }), sp: 0.07 });
    L.layers.push({ c: mkCanvas(TW, H, c => { pyramid(c, 300, 205, 330, 190, '#20274a', '#4ac8e8'); pyramid(c, 820, 200, 150, 90, '#1b2040', '#3a98c0'); }), sp: 0.1 });
    L.layers.push({ c: mkCanvas(TW, H, c => {
      const l = skylineLayer(rng, { ground: 200, wMin: 24, wMax: 48, hMin: 50, hMax: 150, gap: 20, base: '#101426', rim: '#3a5a9a', win: ['#7fe0ff', '#ffd27a', '#ff7ad8', '#3a6aa0'], dens: 0.45, antenna: true, signs: 0.7, stepTop: true });
      c.drawImage(l, 0, 0);
      hologram(c, 600, 70, 30, 56, '#3fe8ff');
      hologram(c, 140, 90, 26, 44, '#ff4fd8');
    }), sp: 0.25 });
    L.layers.push({ c: mkCanvas(TW, H, c => highway(c, 196, rng, '#2a2e44', '#1a1d2c')), sp: 0.45, traffic: { y: 190, n: 14 } });
    L.layers.push({ c: rooftops(rng, { hMin: 22, hMax: 70, col: '#242838', gapP: 0.3, lights: ['#3fe8ff', '#ff7a3a'], signP: 0.6 }), sp: 1 });
    L.rain = 160; L.fog = 'rgba(90,70,130,0.22)';
  } else if (stage === 1) { // INDUSTRIAL CORE
    L.sky = sky([[0, '#120c1c'], [0.5, '#3a2236'], [0.8, '#6a3a3a'], [1, '#2a1a22']], ['rgba(70,50,60,0.6)', 15, 120, 30]);
    L.layers.push({ c: skylineLayer(rng, { ground: 190, wMin: 14, wMax: 30, hMin: 40, hMax: 130, gap: 6, base: '#1c1622', rim: '#3a2a3a', win: ['#8a4a2a', '#5a3a4a', '#aa6a3a'], dens: 0.3, antenna: true }), sp: 0.1 });
    const stacks = [];
    L.layers.push({ c: mkCanvas(TW, H, c => {
      const l = skylineLayer(rng, { ground: 205, wMin: 20, wMax: 44, hMin: 40, hMax: 120, gap: 30, base: '#1a1420', rim: '#5a3a3a', win: ['#ffb05a', '#ff7a3a', '#7fe0ff', '#ffd27a'], dens: 0.4, antenna: true, signs: 0.5 });
      c.drawImage(l, 0, 0);
      for (let i = 0; i < 5; i++) { // smokestacks
        const x = 80 + i * 200 + (rng() * 60 | 0), h = 90 + (rng() * 60 | 0), w = 16;
        panel(c, x, H - 60 - h, w, h + 60, '#4a3020', { lines: 4 });
        rect(c, x - 2, H - 60 - h, w + 4, 4, '#2a1a12');
        c.save(); c.shadowColor = '#ff8a2a'; c.shadowBlur = 8; rect(c, x, H - 60 - h + 14, w, 2, '#ff8a2a'); rect(c, x, H - 60 - h + 30, w, 1, '#ffb04a'); c.restore();
        stacks.push([x + w / 2, H - 60 - h - 2]);
      }
      // crane
      rect(c, 760, 60, 4, 160, '#6a4a22'); rect(c, 700, 60, 110, 3, '#8a6a2a');
      for (let xx = 700; xx < 810; xx += 6) rect(c, xx, 57, 1, 3, '#8a6a2a');
      rect(c, 712, 63, 1, 30, '#222'); rect(c, 709, 93, 7, 5, '#3a2a1a');
      rect(c, 805, 58, 2, 2, '#ffd23a');
    }), sp: 0.25 });
    L.smoke = stacks;
    L.layers.push({ c: mkCanvas(TW, H, c => { // pipes & catwalks
      for (let i = 0; i < 3; i++) {
        const y = 150 + i * 22;
        rect(c, 0, y, TW, 6, '#3a2a22'); rect(c, 0, y, TW, 1, '#7a5a3a'); rect(c, 0, y + 5, TW, 1, '#1a1210');
        for (let x = (i * 50) % 70; x < TW; x += 70) { panel(c, x, y - 2, 6, 10, '#5a3a22'); }
      }
      highway(c, 200, rng, '#2e2a30', '#1e1a20');
    }), sp: 0.5, traffic: { y: 194, n: 10 } });
    L.layers.push({ c: mkCanvas(TW, H, c => {
      const r = rooftops(rng, { hMin: 25, hMax: 75, col: '#2e2622', gapP: 0.25, lights: ['#ff8a2a', '#ffd23a'], signP: 0.4 });
      c.drawImage(r, 0, 0);
      for (let i = 0; i < 4; i++) { // big pipes
        const x = 40 + i * 260; panel(c, x, H - 110, 22, 110, '#5a3a22', { lines: 6 });
        rect(c, x - 4, H - 110, 30, 5, '#3a2416'); rect(c, x + 22, H - 70, 40, 12, '#4a3020'); rect(c, x + 22, H - 70, 40, 2, '#7a5a3a');
        c.save(); c.shadowColor = '#ff9a3a'; c.shadowBlur = 10; rect(c, x + 4, H - 60, 14, 22, '#ff8a2a'); rect(c, x + 7, H - 56, 8, 14, '#ffd27a'); c.restore();
      }
    }), sp: 1 });
    L.rain = 70; L.rainCol = '#c8a8b8'; L.fog = 'rgba(120,70,60,0.2)'; L.haze = '#3a2230';
  } else if (stage === 2) { // NEON HARBOR
    L.sky = sky([[0, '#0a0c1a'], [0.4, '#1e2240'], [0.6, '#3a2a5a'], [0.62, '#1a2a3a'], [1, '#0a1620']], ['rgba(50,55,90,0.7)', 10, 120, 36]);
    L.layers.push({ c: skylineLayer(rng, { ground: 168, wMin: 14, wMax: 34, hMin: 30, hMax: 110, gap: 4, base: '#141a2e', rim: '#2a3a6a', win: ['#2a5a8a', '#6a4a9a', '#3a8aaa'], dens: 0.4, antenna: true }), sp: 0.08 });
    L.layers.push({ c: mkCanvas(TW, H, c => {
      // suspension bridge
      const by = 150;
      for (const tx of [300, 620]) { panel(c, tx, 60, 10, by - 60 + 20, '#2a2a3a'); rect(c, tx - 2, 80, 14, 3, '#3a3a4a'); rect(c, tx - 2, 110, 14, 3, '#3a3a4a'); rect(c, tx + 4, 56, 2, 4, '#ff3030'); }
      c.fillStyle = '#4a4a62';
      for (let x = 120; x < 820; x++) {
        const cy = x < 300 ? lerp(by, 62, (x - 120) / 180) : x < 620 ? 62 + Math.sin((x - 300) / 320 * Math.PI) * 70 : lerp(62, by, (x - 620) / 200);
        c.fillRect(x, cy | 0, 1, 1);
        if (x % 8 === 0) c.fillRect(x, cy | 0, 1, by - cy);
      }
      rect(c, 0, by, TW, 4, '#2a2a3c'); rect(c, 0, by, TW, 1, '#6a6a8a');
      for (let x = 0; x < TW; x += 12) rect(c, x, by + 4, 1, 1, '#ffd88a');
      // tall neon tower
      building(c, 140, 40, 34, 128, { base: '#121628', rim: '#4a6aaa', win: ['#7fe0ff', '#ff7ad8'], dens: 0.5, signs: 1 }, rng);
      hologram(c, 147, 56, 20, 40, '#ff4fd8');
      // crane
      rect(c, 40, 50, 5, 120, '#7a5a22'); for (let y = 52; y < 170; y += 6) rect(c, 38, y, 9, 1, '#5a4018');
      rect(c, 20, 50, 110, 4, '#8a6a2a'); rect(c, 110, 54, 1, 40, '#222'); rect(c, 106, 94, 9, 5, '#3a2a1a');
      rect(c, 20, 48, 3, 2, '#ffd23a'); rect(c, 125, 48, 3, 2, '#ffd23a');
      // distant ships
      for (let i = 0; i < 4; i++) { const x = 220 + i * 210, y = 163; poly(c, [[x, y], [x + 4, y + 6], [x + 60, y + 6], [x + 64, y]], '#1c2230'); panel(c, x + 30, y - 8, 16, 8, '#262c3c'); rect(c, x + 36, y - 14, 1, 6, '#3a4050'); }
    }), sp: 0.2 });
    L.layers.push({ c: mkCanvas(TW, H, c => { // big cargo ship mid
      for (let i = 0; i < 2; i++) {
        const x = 100 + i * 520, y = 196;
        poly(c, [[x, y - 14], [x + 10, y + 6], [x + 190, y + 6], [x + 200, y - 14]], '#2e3444');
        rect(c, x, y - 14, 200, 2, '#5a6278');
        for (let k = 0; k < 9; k++) panel(c, x + 30 + k * 15, y - 24, 14, 10, pick(['#7a2a2a', '#2a5a7a', '#7a6a2a', '#3a6a3a']));
        panel(c, x + 166, y - 40, 22, 26, '#3a4054'); rect(c, x + 170, y - 34, 3, 2, '#ffd88a'); rect(c, x + 176, y - 34, 3, 2, '#ffd88a');
        rect(c, x + 176, y - 52, 1, 12, '#5a6278'); rect(c, x + 176, y - 52, 1, 1, '#ff3030');
        rect(c, x + 6, y - 2, 190, 1, '#8a2a2a');
      }
    }), sp: 0.4 });
    L.water = 205;
    L.layers.push({ c: mkCanvas(TW, H, c => { // docks foreground
      for (const x of [0, 400, 760]) {
        const w = 150, y = H - 48;
        panel(c, x, y, w, 48, '#2a2e3a', { lines: 8 });
        for (let p = x + 6; p < x + w; p += 24) rect(c, p, y + 30, 5, 18, '#1a1c24');
        panel(c, x + 10, y - 26, 50, 26, '#323848', { rivets: true });
        c.save(); c.shadowColor = '#3fe8ff'; c.shadowBlur = 8; neonSign(c, x + 16, y - 20, 34, 13, '#3fe8ff', mulberry(x + 7), false); c.restore();
        rect(c, x + 60, y - 8, w - 60, 1, '#5a6070'); for (let r = x + 60; r < x + w; r += 5) rect(c, r, y - 8, 1, 8, '#5a6070');
        rect(c, x + 70, y - 3, 2, 3, '#ffd23a');
      }
    }), sp: 1 });
    L.rain = 200; L.lightning = 1; L.fog = 'rgba(60,70,110,0.2)'; L.haze = '#1e2442';
  } else if (stage === 3) { // SKYWAY RUSH
    L.sky = sky([[0, '#0c0a1e'], [0.5, '#24204a'], [0.8, '#4a2a6a'], [1, '#1a1a36']], ['rgba(70,60,110,0.55)', 20, 100, 22]);
    L.layers.push({ c: skylineLayer(rng, { ground: 180, wMin: 12, wMax: 26, hMin: 60, hMax: 150, gap: 3, base: '#141a32', rim: '#2a3a72', win: ['#2a5a8a', '#4a6aaa', '#7a4a9a'], dens: 0.45, antenna: true }), sp: 0.1 });
    L.layers.push({ c: mkCanvas(TW, H, c => {
      c.drawImage(skylineLayer(rng, { ground: 200, wMin: 26, wMax: 50, hMin: 90, hMax: 190, gap: 12, base: '#0f1328', rim: '#4a6ac8', win: ['#7fe0ff', '#ffd27a', '#ff7ad8', '#3a6aa0'], dens: 0.5, antenna: true, signs: 0.9, stepTop: true }), 0, 0);
      hologram(c, 420, 50, 34, 60, '#3fe8ff'); hologram(c, 880, 70, 28, 50, '#b46bff');
      highway(c, 120, rng, '#2a2e48', '#1a1d30');
    }), sp: 0.22, traffic: { y: 114, n: 18, sp: 0.22 } });
    L.layers.push({ c: mkCanvas(TW, H, c => highway(c, 170, rng, '#2e3248', '#1c1f30')), sp: 0.45, traffic: { y: 164, n: 16 } });
    L.layers.push({ c: mkCanvas(TW, H, c => highway(c, 215, rng, '#323650', '#1e2132')), sp: 0.75, traffic: { y: 209, n: 12 } });
    L.layers.push({ c: rooftops(rng, { hMin: 18, hMax: 46, col: '#24283a', gapP: 0.45, lights: ['#ff4fd8', '#3fe8ff'], signP: 0.7 }), sp: 1.2 });
    L.rain = 110; L.fog = 'rgba(80,60,140,0.2)'; L.haze = '#241e4a';
  } else { // PYRAMID SPIRE
    L.sky = sky([[0, '#05040c'], [0.35, '#160c2a'], [0.7, '#3a1640'], [1, '#12081a']]);
    L.stars = [];
    for (let i = 0; i < 90; i++) L.stars.push([rng() * TW, rng() * 140, rng()]);
    L.layers.push({ c: mkCanvas(TW, H, c => { // city lights far below
      for (let i = 0; i < 700; i++) { c.fillStyle = pick(['#ffd27a', '#7fe0ff', '#ff7ad8', '#6a8aca']); c.globalAlpha = 0.4 + rng() * 0.6; c.fillRect(rng() * TW | 0, 200 + Math.pow(rng(), 0.7) * 70 | 0, 1, 1); }
      c.globalAlpha = 1;
      clouds(c, rng, 'rgba(40,24,60,0.85)', 180, 230, 30);
    }), sp: 0.05 });
    L.layers.push({ c: mkCanvas(TW, H, c => { // megastructure spires rising through the clouds
      pyramid(c, 520, 300, 700, 260, '#1a1834', '#5a4ac8');
      for (let i = 0; i < 7; i++) {
        const x = 40 + i * 150 + (rng() * 50 | 0), w = 14 + (rng() * 16 | 0), h = 90 + (rng() * 100 | 0);
        building(c, x, H - h, w, h, { base: '#16142a', rim: '#6a4ab0', win: ['#ff7ad8', '#7fe0ff', '#b46bff'], dens: 0.35, antenna: true, signs: 0.5 }, rng);
        poly(c, [[x, H - h], [x + w / 2, H - h - 24], [x + w, H - h]], '#16142a');
        c.save(); c.shadowColor = '#ff4fd8'; c.shadowBlur = 8; rect(c, x + w / 2 - 1, H - h - 26, 2, 3, '#ff9af0'); c.restore();
      }
      clouds(c, rng, 'rgba(70,40,90,0.8)', 170, 260, 40);
    }), sp: 0.2 });
    L.layers.push({ c: mkCanvas(TW, H, c => clouds(c, rng, 'rgba(90,50,110,0.7)', 200, 260, 30)), sp: 0.45 });
    L.layers.push({ c: mkCanvas(TW, H, c => { // pyramid structure panels
      for (let x = 0; x < TW; x += 64) {
        const h = 40 + ((x * 37) % 30);
        poly(c, [[x, H], [x + 32, H - h], [x + 64, H]], '#1a1c30');
        poly(c, [[x + 32, H - h], [x + 64, H], [x + 40, H]], '#121424');
        for (let y = H - h + 6; y < H; y += 6) rect(c, x + 32 - (y - H + h) / 2 + 2, y, (y - H + h) - 4, 1, 'rgba(70,200,255,0.25)');
        c.save(); c.shadowColor = '#3fe8ff'; c.shadowBlur = 8; rect(c, x + 31, H - h, 2, 2, '#9ff4ff'); c.restore();
      }
    }), sp: 1 });
    L.rain = 60; L.lightning = 1; L.beams = true; L.fog = 'rgba(100,40,120,0.18)'; L.haze = '#2a1040';
  }
  // atmospheric perspective: tint distant layers toward the haze color
  for (const ly of L.layers) if (ly.sp < 0.6) {
    const a = 0.5 * (1 - ly.sp / 0.6);
    const x = ly.c.getContext('2d'); x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = L.haze; x.fillRect(0, 0, TW, H); x.restore();
  }
  // traffic cars on highways
  for (const ly of L.layers) if (ly.traffic) {
    ly.cars = [];
    for (let i = 0; i < ly.traffic.n; i++) ly.cars.push({ x: rng() * TW, dir: rng() < 0.5 ? 1 : -1, v: 30 + rng() * 40, col: pick(['#c8ccd8', '#ff4fd8', '#3fe8ff', '#ffd23a', '#6a7088']) });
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
    const ly = L.layers[i];
    const off = ((scroll * ly.sp) % TW + TW) % TW;
    g.drawImage(ly.c, -off | 0, 0);
    if (TW - off < W) g.drawImage(ly.c, (TW - off) | 0, 0);
    if (ly.cars) drawCars(ly, off, dt);
    if (i === L.layers.length - 2) { // effects behind foreground
      if (L.smoke.length) drawSmoke(L, scroll, ly.sp, dt);
      if (L.water) drawWater(L, t);
      if (L.beams) drawBeams(t, scroll);
    }
  }
  if (L.flash > 0) { g.fillStyle = 'rgba(200,210,255,' + (L.flash * 0.6).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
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
