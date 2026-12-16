'use strict';
// ============ sprite art (procedural pixel art) ============
const PAL = {
  k: '#0b0c15', K: '#1b1d2a', g: '#3b3f52', G: '#62687e', h: '#8e94a8', w: '#c4c9d8', W: '#f0f4fc',
  b: '#1f6fe0', B: '#0f3a88', c: '#5fe3ff', C: '#c4f8ff', o: '#ff8a1e', O: '#ffc24a', r: '#e0322e', R: '#7a1216',
  p: '#ff4fd8', P: '#a12ee0', v: '#4a1678', y: '#ffd23a', Y: '#fff3a0', e: '#3dff8a', E: '#128a3c', n: '#1d2740',
  t: '#6a3a1a', T: '#a8622a', u: '#d8924a', U: '#f4c27a', s: '#2a2d3a', m: '#ff2a6a',
};
const ART = {};
const ANIM = new Map(); // sprite canvas -> { f: frames, fl: white-flash frames, fps }
const IMG = {};
// load the sprite sheet atlas and background pictures (embedded as data URIs in gfx.js)
function loadGfx(cb) {
  const keys = Object.keys(GFX_SRC); let n = keys.length;
  for (const k of keys) { const im = new Image(); im.onload = im.onerror = () => { if (--n === 0) cb(); }; im.src = GFX_SRC[k]; IMG[k] = im; }
}
function fr(s, t, seed) { const A = ANIM.get(s); if (!A) return s; return A.f[(((t === undefined ? G ? G.t : 0 : t) + (seed || 0)) * A.fps | 0) % A.f.length]; }


function buildArt() {
  // ---------------- player ship (faces right) ----------------
  ART.player = fromAscii([
    '...............kkk',
    '..............kWWWk',
    '.............kwWWWk',
    '............kGwwWk',
    '...........kGowwk',
    '..........kGoowk',
    '...kkk...kGGoowkkkkkkk',
    '..kgGGk.kGGGowwwwwwwwwkkkk',
    '.kgGwwGkGGGGwwwwwwwwwwwwwwkkkk',
    'kgGwwwwGGGwwwwwwwwwwwwwwwwwkbbbckkk',
    'kgGGGGGGGwwwwwwwwwwwwwwwwwkbbbbbcCCkkkk',
    'kggggGGGGGGGwwwwwwwwwwwwwkBbbbbbbcCWWWwkkkkk',
    '.kkkkggggGGGGGGGGGwwwwwwwwkkkkkkkkkkkWWWwwwwwwwkkkk',
    '..kgg.kgggggGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGkkk',
    '..kgGkrroooggggggGGGGGGGGGGGGGGGGGGGGGGGGGGGGGhhkkk',
    '.kgGGkkkkkkkgggggggggggggggggggggggggggggggkkkkk',
    'kgGwwwGk..kGGoowkkkkkkkkkkkkkkkkkkkkkkk',
    'kgGwwGk...kGoowk',
    '.kgGGk...kGowwk',
    '..kkk...kGwwk',
    '.......kwWWk',
    '.......kkkk',
  ], PAL);
  ART.playerFlash = tintOf(ART.player, '#ffffff');

  // ---------------- enemies: drawn facing RIGHT (like the concept sheet), then mirrored to face the player ----------------
  const R = (w, h, fn, amt) => flipX(finish(mkCanvas(w, h, fn), amt));
  const CY = '#3fe8ff', PU = '#b44bff', PUd = '#7a2ab0';
  // SCOUT FIGHTER
  ART.scout = R(32, 17, c => {
    poly(c, [[6, 11], [13, 17], [19, 17], [18, 11]], '#3e475c'); rect(c, 15, 15, 3, 1, CY);
    poly(c, [[1, 6], [3, 1], [6, 1], [8, 5]], '#46506a');
    poly(c, [[1, 9], [5, 5], [19, 4], [26, 6], [31, 9], [26, 11], [19, 12], [5, 12]], '#56627c');
    poly(c, [[5, 10], [26, 10], [19, 12], [5, 12]], '#3e475c');
    poly(c, [[9, 5], [15, 0], [19, 0], [18, 5]], '#4c5770'); rect(c, 15, 1, 3, 1, CY);
    poly(c, [[17, 5], [22, 4], [26, 7], [18, 7]], '#1a6ab8'); rect(c, 20, 5, 2, 1, '#c4f8ff');
    rect(c, 0, 8, 3, 3, '#2a2d3a'); rect(c, 9, 13, 8, 1, '#c4c9d8'); rect(c, 16, 13, 1, 1, PAL.r); rect(c, 10, 9, 8, 1, '#3e475c');
  });
  // STRIKE INTERCEPTOR (grey/purple, twin engines, missiles)
  ART.dart = R(44, 24, c => {
    poly(c, [[10, 16], [22, 23], [28, 23], [26, 16]], '#3f4456'); rect(c, 22, 21, 5, 1, PU);
    poly(c, [[2, 12], [8, 8], [28, 7], [38, 10], [43, 12], [38, 14], [28, 16], [8, 16]], '#545a6e');
    poly(c, [[12, 8], [22, 0], [28, 0], [26, 8]], '#4a4f62'); rect(c, 22, 1, 5, 1, PU);
    poly(c, [[30, 8], [33, 5], [35, 5], [34, 8]], '#3f4456');
    poly(c, [[27, 8], [32, 7], [37, 10], [28, 10]], '#5a2290'); rect(c, 31, 8, 2, 1, '#e0b0ff');
    panel(c, 1, 8, 11, 4, '#3b3f52'); panel(c, 1, 13, 11, 4, '#3b3f52');
    rect(c, 14, 18, 10, 2, '#c4c9d8'); rect(c, 24, 18, 2, 2, PAL.r); rect(c, 12, 12, 18, 1, PUd); vent(c, 16, 9, 7, 3, '#545a6e');
  });
  // WALKER DRONE (box head, red lens, gatling, 4 legs)
  ART.drone = R(32, 32, c => {
    for (const L of [[[10, 19], [12, 19], [5, 26], [3, 31], [1, 31], [3, 25]], [[13, 20], [15, 20], [11, 31], [9, 31]], [[16, 20], [18, 20], [21, 31], [19, 31]], [[19, 19], [21, 19], [28, 25], [30, 31], [28, 31], [26, 26]]]) poly(c, L, '#4a4f62');
    for (const fx of [0, 8, 19, 28]) rect(c, fx, 30, 4, 2, '#8e94a8');
    rect(c, 10, 16, 11, 5, '#3b3f52');
    panel(c, 1, 5, 6, 10, '#4a4f62'); vent(c, 2, 7, 4, 6, '#4a4f62');
    panel(c, 6, 2, 18, 15, '#6a7088', { rivets: true }); rect(c, 7, 3, 16, 2, '#9098b0');
    ell(c, 14, 10, 5, 5, '#16161e'); ell(c, 14, 10, 4, 4, '#a01818'); ell(c, 14, 10, 2, 2, '#ff4a3a'); rect(c, 13, 8, 1, 1, '#ffd0c0');
    rect(c, 20, 0, 1, 3, '#8e94a8'); rect(c, 20, 0, 1, 1, PAL.r);
    rect(c, 24, 7, 3, 8, '#3b3f52'); for (const yy of [8, 10, 12]) rect(c, 27, yy, 5, 1, '#9aa0b4'); rect(c, 30, 7, 2, 7, '#2a2d3a');
  });
  // CYBER-WASP (orange/black, glowing wings, red eyes, stinger)
  ART.bee = R(34, 24, c => {
    poly(c, [[0, 17], [3, 15], [3, 19]], '#2a1a10');
    ell(c, 9, 15, 8, 5, '#e08a1e');
    for (const xx of [4, 8, 12]) rect(c, xx, 10, 2, 11, '#1a1410');
    ell(c, 20, 14, 5, 4, '#2a2220'); rect(c, 17, 11, 5, 1, '#ff9a2a');
    ell(c, 27, 13, 4, 4, '#2a2220'); rect(c, 27, 11, 3, 3, '#ff3a1a'); rect(c, 28, 11, 1, 1, '#ffd0a0');
    rect(c, 30, 15, 3, 1, '#2a2220');
    for (const [lx, ln] of [[17, 5], [20, 6], [23, 5]]) rect(c, lx, 17, 1, ln, '#3a2a20');
  }, 0.75);
  // DELTA STEALTH (flat dark delta, cyan strip)
  ART.manta = R(42, 17, c => {
    poly(c, [[6, 3], [9, 0], [12, 0], [12, 4]], '#3a4052');
    poly(c, [[0, 3], [12, 4], [41, 8], [12, 13], [0, 14]], '#444a5e');
    poly(c, [[0, 3], [12, 4], [41, 8], [8, 7]], '#5a6280');
    poly(c, [[24, 6], [31, 6], [34, 8], [24, 8]], '#14202c'); rect(c, 27, 7, 4, 1, CY);
    rect(c, 0, 7, 3, 4, '#1a1c26'); rect(c, 3, 8, 14, 1, CY); rect(c, 17, 11, 8, 2, '#2a2d3a'); rect(c, 30, 9, 6, 1, '#2a2d3a');
  });
  // SAUCER PROBE (cyan dome UFO)
  ART.saucer = R(30, 20, c => {
    ell(c, 15, 8, 7, 7, '#2a8ab0'); ell(c, 13, 6, 3, 2, '#9fe8ff'); rect(c, 12, 5, 2, 1, '#ffffff');
    ell(c, 15, 12, 14, 4, '#5e667e'); ell(c, 15, 14, 11, 3, '#3e4458');
    for (let k = 0; k < 7; k++) rect(c, 4 + k * 4, 12, 2, 1, CY);
    rect(c, 12, 16, 6, 3, '#2a2d3a'); rect(c, 13, 18, 4, 1, CY);
  });
  // ORBITAL MINE (spiked sphere, purple core)
  ART.mine = R(30, 30, c => {
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + TAU / 16, cx = 15, cy = 15;
      poly(c, [[cx + Math.cos(a - 0.2) * 9, cy + Math.sin(a - 0.2) * 9], [cx + Math.cos(a + 0.2) * 9, cy + Math.sin(a + 0.2) * 9], [cx + Math.cos(a) * 14.5, cy + Math.sin(a) * 14.5]], '#8e94a8');
      rect(c, Math.round(cx + Math.cos(a) * 13.5) - 1, Math.round(cy + Math.sin(a) * 13.5) - 1, 2, 2, '#ff4fd8');
    }
    ell(c, 15, 15, 9, 9, '#4a4f62'); rect(c, 6, 14, 18, 2, '#2a2d3a'); rect(c, 14, 6, 2, 18, '#2a2d3a');
    ell(c, 15, 15, 5, 5, '#2a0a3e'); ell(c, 15, 15, 3.5, 3.5, PU); rect(c, 14, 14, 2, 2, '#ffe0ff');
  });
  // RED DART FIGHTER
  ART.interceptor = R(40, 19, c => {
    poly(c, [[10, 12], [19, 19], [24, 19], [23, 12]], '#8a2028');
    poly(c, [[1, 9], [6, 6], [24, 5], [33, 7], [39, 9], [33, 12], [24, 13], [6, 13]], '#b8323a');
    poly(c, [[6, 6], [24, 5], [33, 7], [20, 8]], '#e04a4a');
    poly(c, [[12, 6], [20, 0], [25, 0], [24, 6]], '#8a2028'); rect(c, 20, 1, 4, 1, '#f0f0f0');
    poly(c, [[24, 6], [29, 6], [33, 8], [25, 8]], '#1a3a6a'); rect(c, 27, 6, 2, 1, '#9fd8ff');
    panel(c, 0, 7, 9, 6, '#4a4f62'); rect(c, 13, 10, 6, 2, '#2a1418'); rect(c, 36, 8, 3, 2, '#4a4f62'); rect(c, 21, 17, 2, 1, '#f0f0f0');
  });
  // SPIKED TURRET DRONE
  ART.pod = R(30, 30, c => {
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8, cx = 15, cy = 15; poly(c, [[cx + Math.cos(a - 0.22) * 8, cy + Math.sin(a - 0.22) * 8], [cx + Math.cos(a + 0.22) * 8, cy + Math.sin(a + 0.22) * 8], [cx + Math.cos(a) * 15, cy + Math.sin(a) * 15]], '#a8aec0'); }
    ell(c, 15, 15, 9, 9, '#565d74'); ell(c, 15, 15, 7, 7, '#6a7088');
    ell(c, 15, 15, 4.5, 4.5, '#14151f'); ell(c, 15, 15, 3, 3, '#c0201a'); rect(c, 14, 13, 1, 1, '#ffc0b0');
  });
  // MICRO POD
  ART.gnat = R(18, 15, c => {
    rect(c, 2, 0, 3, 3, '#46506a'); rect(c, 2, 12, 3, 3, '#46506a');
    ell(c, 8, 7, 7, 6, '#5a6278'); rect(c, 0, 6, 2, 3, '#2a2d3a');
    ell(c, 11, 7, 3.5, 3.5, '#14151f'); ell(c, 11, 7, 2.5, 2.5, '#2ab8ff'); rect(c, 10, 6, 1, 1, '#e0faff');
  });
  // rail sniper drone (kept, restyled)
  ART.sniper = R(36, 20, c => {
    panel(c, 4, 4, 16, 12, '#565d74', { rivets: true }); poly(c, [[0, 2], [4, 5], [4, 15], [0, 18]], '#3b3f52');
    rect(c, 20, 8, 16, 3, '#3b3f52'); rect(c, 20, 8, 16, 1, '#8e94a8'); for (let x = 22; x < 34; x += 3) rect(c, x, 10, 1, 1, CY);
    rect(c, 12, 7, 6, 4, '#0b0c15'); rect(c, 13, 8, 4, 2, CY); rect(c, 8, 16, 3, 3, '#3b3f52'); rect(c, 14, 16, 3, 3, '#3b3f52');
  });
  // hover car (skyway traffic)
  ART.car = R(28, 12, c => {
    poly(c, [[1, 8], [3, 4], [10, 2], [19, 3], [24, 4], [28, 7], [25, 10], [4, 10]], '#8a2bb0');
    poly(c, [[8, 4], [10, 0], [18, 0], [21, 4]], '#2a4a8a'); rect(c, 11, 1, 6, 1, CY);
    rect(c, 25, 7, 3, 1, PAL.Y); rect(c, 1, 6, 2, 2, PAL.r); rect(c, 4, 9, 21, 1, PAL.p);
  });
  // HEAVY WALL/CEILING TURRET (mount + rotating gatling)
  ART.wturret = finish(mkCanvas(28, 18, c => {
    panel(c, 0, 0, 28, 5, '#4a4f62'); hazard(c, 2, 1, 24, 2);
    rect(c, 11, 5, 6, 4, '#3b3f52'); ell(c, 14, 12, 8, 6, '#565d74'); rect(c, 6, 12, 16, 2, '#3b3f52'); rect(c, 12, 10, 4, 2, PAL.r);
  }));
  ART.wturretF = tintOf(ART.wturret, '#ffffff');
  ART.wturretUp = mkCanvas(28, 18, c => { c.translate(0, 18); c.scale(1, -1); c.drawImage(ART.wturret, 0, 0); });
  ART.wturretUpF = tintOf(ART.wturretUp, '#ffffff');
  ART.gatling = mkCanvas(26, 11, c => {
    panel(c, 14, 0, 12, 11, '#565d74'); rect(c, 16, 3, 8, 1, '#3b3f52'); rect(c, 16, 7, 8, 1, '#3b3f52');
    for (const yy of [1, 4, 7]) { rect(c, 2, yy, 13, 2, '#8e94a8'); rect(c, 2, yy, 13, 1, '#c4c9d8'); }
    rect(c, 0, 0, 3, 11, '#2a2d3a');
  });
  ART.nullBase = mkCanvas(1, 1);
  ART.waspWing = mkCanvas(12, 11, c => { poly(c, [[2, 10], [0, 2], [5, 0], [11, 9]], 'rgba(255,170,60,0.55)'); poly(c, [[3, 8], [2, 3], [5, 2], [9, 8]], 'rgba(255,220,130,0.55)'); rect(c, 3, 4, 5, 1, 'rgba(255,240,190,0.9)'); });
  // ARMOURED HOVER BARGE
  ART.tank = R(68, 38, c => {
    rect(c, 0, 6, 4, 7, '#3b3f52');
    ell(c, 11, 5, 6, 2, '#9098a8'); rect(c, 11, 6, 1, 5, '#6a7088'); ell(c, 20, 7, 3, 1.5, '#9098a8'); rect(c, 20, 8, 1, 3, '#6a7088');
    poly(c, [[2, 11], [52, 11], [66, 19], [66, 31], [2, 31]], '#5e6a3a');
    rect(c, 2, 11, 50, 2, '#7e8e4e');
    panel(c, 6, 14, 14, 9, '#6a7842', { rivets: true }); panel(c, 22, 14, 14, 9, '#6a7842', { rivets: true }); panel(c, 38, 14, 12, 9, '#6a7842');
    poly(c, [[53, 13], [62, 19], [54, 19]], '#1a2430'); rect(c, 55, 17, 4, 1, CY);
    hazard(c, 4, 25, 58, 3); rect(c, 63, 21, 2, 2, PAL.Y); vent(c, 56, 22, 6, 6, '#5e6a3a');
    panel(c, 32, 7, 14, 4, '#5a6638');
    for (const x of [6, 22, 38, 52]) { rect(c, x, 31, 10, 5, '#2a2d3a'); rect(c, x + 1, 35, 8, 1, CY); }
  }, 0.9);
  // NAVAL GUNBOAT / ASSAULT BOAT
  ART.boat = R(82, 34, c => {
    c.translate(0, 6);
    rect(c, 35, -6, 1, 8, '#8e94a8'); rect(c, 31, -4, 9, 1, '#8e94a8'); rect(c, 35, -6, 1, 1, PAL.r); ell(c, 44, 1, 3, 1.5, '#9098a8');
    panel(c, 28, 0, 15, 7, '#62687e'); winRow(c, 30, 2, 3, 4, CY);
    panel(c, 20, 6, 30, 9, '#5a6278', { rivets: true }); winRow(c, 22, 9, 7, 4, CY);
    panel(c, 6, 8, 11, 7, '#3b3f52'); for (let k = 0; k < 3; k++) { rect(c, 8 + k * 3, 9, 2, 4, '#e8e8f0'); rect(c, 8 + k * 3, 9, 2, 1, PAL.r); }
    poly(c, [[0, 15], [74, 15], [81, 13], [74, 27], [6, 27]], '#4a5064');
    poly(c, [[4, 23], [77, 23], [74, 27], [6, 27]], '#8a2028');
    rect(c, 0, 15, 76, 1, '#8e94a8'); hazard(c, 52, 17, 18, 2); rect(c, 10, 19, 40, 1, '#3e4356');
  });
  // HEAVY BATTLE CRUISER (twin long cannons, purple coils)
  ART.heavy = R(120, 62, c => {
    panel(c, 0, 10, 22, 16, '#3b3f52', { lines: 4 }); panel(c, 0, 36, 22, 16, '#3b3f52', { lines: 4 });
    rect(c, 2, 12, 2, 12, PU); rect(c, 2, 38, 2, 12, PU);
    poly(c, [[14, 14], [70, 10], [88, 18], [88, 44], [70, 52], [14, 48]], '#4a5066');
    panel(c, 24, 15, 22, 14, '#5a6278', { rivets: true }); panel(c, 24, 33, 22, 14, '#5a6278', { rivets: true });
    panel(c, 48, 13, 22, 16, '#545b72', { lines: 5 }); panel(c, 48, 33, 22, 16, '#545b72', { lines: 5 });
    hazard(c, 26, 26, 18, 2); hazard(c, 50, 26, 18, 2); hazard(c, 26, 44, 18, 2);
    pipe(c, 26, 30, 44, 3, PUd); for (let k = 0; k < 7; k++) rect(c, 28 + k * 6, 29, 3, 5, PU);
    panel(c, 40, 3, 18, 10, '#5a6278'); winRow(c, 43, 6, 4, 4, CY); ell(c, 46, 2, 4, 1.5, '#9098a8'); rect(c, 54, 0, 1, 4, '#8e94a8');
    panel(c, 70, 15, 18, 13, '#565d74', { rivets: true }); panel(c, 70, 34, 18, 13, '#565d74', { rivets: true });
    for (const cy of [19, 38]) { rect(c, 86, cy, 30, 5, '#3b3f52'); rect(c, 86, cy, 30, 1, '#8e94a8'); rect(c, 92, cy - 1, 3, 7, '#2a2d3a'); rect(c, 104, cy - 1, 3, 7, '#2a2d3a'); rect(c, 114, cy - 1, 6, 7, '#4a4f62'); rect(c, 118, cy + 1, 2, 3, PU); }
  });
  // MEGA CARRIER / SUPER-DREADNOUGHT (missile rack, many turrets)
  ART.frigate = R(150, 78, c => {
    c.translate(0, 12);
    panel(c, 86, -8, 18, 24, '#5a6278', { rivets: true }); winRow(c, 89, -4, 4, 4, CY); winRow(c, 89, 2, 4, 4, CY); rect(c, 95, -12, 1, 5, '#8e94a8'); rect(c, 95, -12, 1, 1, PAL.r); rect(c, 100, -10, 1, 3, '#8e94a8');
    panel(c, 44, 4, 36, 12, '#3b3f52');
    for (let k = 0; k < 5; k++) { const x = 48 + k * 6; rect(c, x, -6, 4, 11, '#e8e8f0'); rect(c, x, -6, 1, 11, '#ffffff'); rect(c, x, -9, 4, 4, '#d02a2a'); rect(c, x + 1, -10, 2, 1, '#d02a2a'); }
    poly(c, [[4, 18], [100, 14], [149, 34], [100, 54], [4, 50]], '#4a5066');
    poly(c, [[4, 18], [100, 14], [149, 34], [60, 30]], '#5a6278');
    panel(c, 0, 22, 16, 24, '#3b3f52', { lines: 4 }); panel(c, 18, 46, 32, 10, '#3b3f52');
    pipe(c, 22, 34, 80, 4, PUd); for (let k = 0; k < 12; k++) rect(c, 24 + k * 6, 33, 3, 6, PU);
    hazard(c, 24, 42, 64, 3); hazard(c, 104, 40, 24, 3);
    panel(c, 20, 20, 24, 12, '#565d74', { rivets: true }); panel(c, 104, 22, 22, 10, '#565d74', { rivets: true });
    winRow(c, 50, 24, 8, 5, '#ffd23a'); vent(c, 2, 26, 12, 16, '#3b3f52');
  });
  for (const k of ['dart', 'scout', 'drone', 'bee', 'manta', 'boat', 'car', 'heavy', 'pod', 'interceptor', 'mine', 'gnat', 'sniper', 'tank', 'frigate', 'saucer']) ART[k + 'F'] = tintOf(ART[k], '#ffffff');

  // big aiming turret parts
  ART.turretBase = finish(mkCanvas(16, 10, c => { ell(c, 8, 7, 7, 5, '#4a4f62'); rect(c, 1, 7, 14, 3, '#3b3f52'); rect(c, 6, 3, 4, 2, PAL.r); }));
  ART.turretBarrel = mkCanvas(18, 6, c => barrel(c, 0, 1, 16, 3, '#565d74'));
  ART.turretBase2 = finish(mkCanvas(22, 13, c => { ell(c, 11, 9, 10, 6, '#565d74'); rect(c, 1, 9, 20, 4, '#3b3f52'); vent(c, 13, 6, 5, 3); rect(c, 6, 6, 4, 2, PAL.p); }));
  ART.turretBarrel2 = mkCanvas(26, 9, c => { barrel(c, 0, 1, 24, 3, '#62687e'); barrel(c, 0, 5, 24, 3, '#62687e'); });
  // ---------------- player projectiles ----------------
  ART.fireball = mkCanvas(14, 5, c => { // orange flaming shot (spread)
    rect(c, 0, 2, 4, 1, '#a83a10'); rect(c, 3, 1, 5, 3, PAL.o); rect(c, 7, 1, 5, 3, PAL.O); rect(c, 9, 0, 4, 5, PAL.O); rect(c, 10, 1, 3, 3, PAL.Y);
  });
  ART.lance = mkCanvas(22, 4, c => { // blue plasma bolt (beam)
    rect(c, 0, 1, 8, 2, '#1a4aa8'); rect(c, 6, 1, 10, 2, PAL.c); rect(c, 12, 0, 9, 4, PAL.c); rect(c, 13, 1, 8, 2, '#ffffff');
  });
  ART.seeker = mkCanvas(9, 7, c => { ell(c, 4, 3, 4, 3, PAL.p); ell(c, 4, 3, 2, 2, '#ffd0f4'); rect(c, 4, 3, 1, 1, '#fff'); });
  ART.missile = mkCanvas(16, 5, c => {
    rect(c, 2, 1, 11, 3, PAL.w); rect(c, 2, 1, 11, 1, PAL.W); rect(c, 13, 1, 2, 3, PAL.r); rect(c, 15, 2, 1, 1, PAL.r);
    rect(c, 1, 0, 3, 1, PAL.G); rect(c, 1, 4, 3, 1, PAL.G); rect(c, 5, 2, 6, 1, PAL.h);
  });
  outline(ART.missile);
  ART.optionOrb = mkCanvas(12, 12, c => {
    ell(c, 6, 6, 5, 5, PAL.g); ell(c, 6, 6, 4, 4, PAL.G); ell(c, 6, 6, 2, 2, PAL.e); rect(c, 5, 5, 1, 1, '#d0ffe0');
    rect(c, 0, 5, 2, 2, PAL.h); rect(c, 10, 5, 2, 2, PAL.h);
  });
  outline(ART.optionOrb);
  // ---------------- enemy projectiles ----------------
  ART.ebPink = mkCanvas(8, 8, c => { ell(c, 4, 4, 3.6, 3.6, PAL.p); ell(c, 4, 4, 2, 2, '#ffd6f6'); rect(c, 3, 3, 2, 2, '#fff'); });
  ART.ebYellow = mkCanvas(8, 8, c => { ell(c, 4, 4, 3.6, 3.6, PAL.y); ell(c, 4, 4, 2, 2, PAL.Y); rect(c, 3, 3, 2, 2, '#fff'); });
  ART.ebOrange = mkCanvas(8, 8, c => { ell(c, 4, 4, 3.6, 3.6, PAL.o); ell(c, 4, 4, 2, 2, PAL.O); rect(c, 3, 3, 2, 2, '#fff'); });
  ART.ebViolet = mkCanvas(10, 10, c => { ell(c, 5, 5, 4.6, 4.6, PAL.P); ell(c, 5, 5, 3, 3, '#d9a0ff'); rect(c, 4, 4, 2, 2, '#fff'); });
  ART.ebCyan = mkCanvas(8, 8, c => { ell(c, 4, 4, 3.6, 3.6, '#3fb8ff'); ell(c, 4, 4, 2, 2, PAL.C); rect(c, 3, 3, 2, 2, '#fff'); });
  ART.ebFlame = mkCanvas(14, 5, c => { rect(c, 6, 2, 8, 1, '#a83a10'); rect(c, 4, 1, 6, 3, PAL.o); rect(c, 1, 0, 5, 5, PAL.O); rect(c, 1, 1, 3, 3, PAL.Y); });
  ART.emissile = flipX(ART.missile);

  // ---------------- items (capsules) ----------------
  const itemDef = { P: ['#ff8a1e', 'P'], S: ['#3fd6ff', 'S'], M: ['#e8e8f0', 'M'], O: ['#3dff8a', 'O'], L: ['#ff4f7a', 'L'] };
  ART.items = {};
  for (const k in itemDef) {
    const [col] = itemDef[k];
    const cnv = mkCanvas(18, 14, c => {
      poly(c, [[3, 1], [15, 1], [17, 4], [17, 10], [15, 13], [3, 13], [1, 10], [1, 4]], shade(col, -0.45));
      poly(c, [[4, 2], [14, 2], [16, 5], [16, 9], [14, 12], [4, 12], [2, 9], [2, 5]], col);
      rect(c, 4, 3, 10, 1, shade(col, 0.55));
    });
    outline(cnv);
    // letter
    const x = cnv.getContext('2d'); const rows = FONT[k];
    x.fillStyle = '#0b0c15';
    for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 5; xx++) if (rows[yy] & (16 >> xx)) x.fillRect(7 + xx, 4 + yy - 1 + 1, 1, 1);
    ART.items[k] = cnv;
  }
  ART.itemCol = { P: '#ff8a1e', S: '#3fd6ff', M: '#e8e8f0', O: '#3dff8a', L: '#ff4f7a' };

  // HUD icons
  ART.starOn = fromAscii(['...y...', '..yyy..', 'yyyYyyy', '.yyYyy.', '.yy.yy.', 'yy...yy'], { y: '#ffd23a', Y: '#fff3a0' });
  ART.starOff = fromAscii(['...h...', '..h.h..', 'hhh.hhh', '.h...h.', '.h.h.h.', 'hh...hh'], { h: '#646a7e' });
  applyAtlas();
}

// ---------------- sprites cut straight from the sprite sheets ----------------
function applyAtlas() {
  const A = IMG.atlas;
  for (const k in ATLAS) {
    const d = ATLAS[k];
    const frames = d.f.map(r => mkCanvas(r[2], r[3], c => c.drawImage(A, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3])));
    ART[k] = frames[0];
    if (frames.length > 1) ANIM.set(frames[0], { f: frames, fps: d.fps || 8, fl: null });
  }
  ART.playerFlash = tintOf(ART.player, '#ffffff');
  ART.playerBankFlash = tintOf(ART.playerBank, '#ffffff');
  for (const k of ['dart', 'scout', 'drone', 'bee', 'manta', 'boat', 'car', 'heavy', 'pod', 'interceptor', 'mine', 'gnat', 'sniper', 'tank', 'frigate', 'saucer', 'wturret']) {
    ART[k + 'F'] = tintOf(ART[k], '#ffffff');
    const a = ANIM.get(ART[k]); if (a) { a.fl = a.f.map(f => tintOf(f, '#ffffff')); ANIM.set(ART[k + 'F'], { f: a.fl, fps: a.fps }); }
  }
  ART.wturretUp = mkCanvas(ART.wturret.width, ART.wturret.height, c => { c.translate(0, ART.wturret.height); c.scale(1, -1); c.drawImage(ART.wturret, 0, 0); });
  ART.wturretUpF = tintOf(ART.wturretUp, '#ffffff');
  ART.items = { P: ART.itP, S: ART.itS, M: ART.itM, O: ART.itO, L: ART.itL };
  ART.itemCol = { P: '#ff8a1e', S: '#3fd6ff', M: '#ff4fd8', O: '#3dff8a', L: '#ff4f5a' };
  ART.exSeq = [ART.exA, ART.exB];
}

// ---------------- dynamic effects drawing ----------------
// engine flame: horizontal flame pointing left (dir=-1) or right(dir=1)
function flame(x, y, len, thick, colA, colB, dir, t) {
  dir = dir || -1;
  const fl = len * (0.8 + 0.25 * Math.sin(t * 50 + x));
  glow(x + dir * fl * 0.4, y, colA, thick * 3.2, 0.55);
  g.fillStyle = colA;
  const x0 = dir < 0 ? x - fl : x;
  g.fillRect(Math.round(x0), Math.round(y - thick / 2), Math.round(fl), Math.round(thick));
  g.fillStyle = colB;
  const fl2 = fl * 0.55;
  g.fillRect(Math.round(dir < 0 ? x - fl2 : x), Math.round(y - thick / 4), Math.round(fl2), Math.max(1, Math.round(thick / 2)));
}

// puffy pixel explosion (orange fire clusters + smoke) like the images
function drawExplosion(e) {
  // explosion sequences taken frame by frame from the sprite sheet (fire burst -> blast -> dust -> smoke)
  const t = e.t / e.dur;
  if (t < 0.35) glow(e.x, e.y, '#ff9a3a', 22 * e.size * (1 - t), 0.9 * (1 - t * 2.5));
  const seq = ANIM.get(e.size >= 1.8 ? ART.exBig : (e.v ? ART.exB : ART.exA)).f;
  const base = e.size >= 1.8 ? 0.55 + e.size * 0.18 : 0.45 + e.size * 0.35;
  const n = Math.min(e.puffs.length, e.size >= 1.8 ? 3 : e.size > 1 ? 3 : 1);
  for (let i = 0; i < n; i++) {
    const p = e.puffs[i], lt = (e.t - p.d) / (e.dur * 0.9);
    if (lt < 0 || lt >= 1) continue;
    const f = seq[Math.min(seq.length - 1, lt * seq.length | 0)];
    const sc = (i ? 0.7 : 1) * base * (0.75 + lt * 0.4), w = Math.max(2, Math.round(f.width * sc)), h = Math.max(2, Math.round(f.height * sc));
    const x = e.x + (i ? p.dx * e.size * 1.6 : 0), y = e.y + (i ? p.dy * e.size * 1.6 : 0) - lt * 3 * e.size;
    if (lt > 0.75) g.globalAlpha = (1 - lt) * 4;
    g.drawImage(f, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    g.globalAlpha = 1;
  }
}
