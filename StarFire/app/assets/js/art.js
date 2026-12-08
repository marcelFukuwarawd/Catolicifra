'use strict';
// ============ sprite art (procedural pixel art) ============
const PAL = {
  k: '#0b0c15', K: '#1b1d2a', g: '#3b3f52', G: '#62687e', h: '#8e94a8', w: '#c4c9d8', W: '#f0f4fc',
  b: '#1f6fe0', B: '#0f3a88', c: '#5fe3ff', C: '#c4f8ff', o: '#ff8a1e', O: '#ffc24a', r: '#e0322e', R: '#7a1216',
  p: '#ff4fd8', P: '#a12ee0', v: '#4a1678', y: '#ffd23a', Y: '#fff3a0', e: '#3dff8a', E: '#128a3c', n: '#1d2740',
  t: '#6a3a1a', T: '#a8622a', u: '#d8924a', U: '#f4c27a', s: '#2a2d3a', m: '#ff2a6a',
};
const ART = {};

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

  // ---------------- enemies (all face left) ----------------
  // dart fighter (grey with magenta) - like the small gunships in the images
  ART.dart = mkCanvas(34, 18, c => {
    poly(c, [[1, 9], [10, 5], [24, 4], [33, 7], [33, 12], [24, 14], [10, 13]], PAL.G);
    poly(c, [[3, 9], [10, 6], [24, 5], [32, 8], [32, 9]], PAL.h);
    poly(c, [[14, 5], [20, 0], [27, 0], [25, 5]], PAL.g);
    poly(c, [[14, 13], [20, 18], [27, 18], [25, 13]], PAL.g);
    rect(c, 9, 7, 6, 3, PAL.p); rect(c, 10, 7, 3, 1, '#ffc0f0');
    rect(c, 18, 11, 12, 1, PAL.P); rect(c, 22, 1, 4, 1, PAL.p); rect(c, 22, 16, 4, 1, PAL.p);
    rect(c, 30, 7, 3, 5, PAL.g);
    rect(c, 2, 10, 8, 1, PAL.g);
  });
  outline(ART.dart);
  // scout: small blue jet
  ART.scout = mkCanvas(22, 10, c => {
    poly(c, [[0, 5], [8, 2], [21, 3], [21, 7], [8, 8]], PAL.g);
    poly(c, [[2, 5], [8, 3], [20, 4], [20, 5]], PAL.h);
    rect(c, 6, 4, 4, 2, PAL.c);
    poly(c, [[12, 3], [17, 0], [20, 0], [18, 3]], PAL.G);
    poly(c, [[12, 7], [17, 10], [20, 10], [18, 7]], PAL.G);
  });
  outline(ART.scout);
  // walker drone with red eye (image 1 bottom right)
  ART.drone = mkCanvas(22, 22, c => {
    panel(c, 4, 3, 15, 11, PAL.G);
    rect(c, 5, 4, 13, 2, PAL.h);
    rect(c, 2, 6, 4, 5, PAL.g);
    rect(c, 6, 7, 5, 4, PAL.k); rect(c, 7, 8, 3, 2, PAL.r); rect(c, 7, 8, 1, 1, '#ffb0a0');
    rect(c, 12, 8, 6, 1, PAL.p);
    poly(c, [[7, 14], [9, 14], [6, 20], [3, 21], [4, 19]], PAL.g);
    poly(c, [[14, 14], [16, 14], [19, 19], [20, 21], [17, 21]], PAL.g);
    rect(c, 9, 14, 5, 3, PAL.g);
    rect(c, 0, 8, 3, 2, PAL.h);
  });
  outline(ART.drone);
  // bee drone (stage 2)
  ART.bee = mkCanvas(22, 18, c => {
    ell(c, 13, 11, 7, 5, PAL.T);
    rect(c, 9, 7, 2, 9, PAL.t); rect(c, 14, 7, 2, 9, PAL.t);
    ell(c, 5, 11, 4, 4, PAL.g); rect(c, 2, 10, 3, 2, PAL.o); rect(c, 2, 10, 1, 1, PAL.Y);
    rect(c, 18, 10, 3, 2, PAL.u);
    poly(c, [[10, 6], [7, 0], [12, 0], [13, 6]], 'rgba(200,220,255,0.85)');
    poly(c, [[14, 6], [16, 0], [20, 1], [16, 6]], 'rgba(200,220,255,0.7)');
    rect(c, 8, 16, 1, 2, PAL.g); rect(c, 14, 16, 1, 2, PAL.g);
  });
  outline(ART.bee);
  // manta (stage 3): purple flying wing
  ART.manta = mkCanvas(30, 22, c => {
    poly(c, [[0, 11], [10, 6], [16, 0], [22, 2], [20, 8], [29, 10], [29, 13], [20, 14], [22, 20], [16, 22], [10, 16]], PAL.n);
    poly(c, [[2, 11], [10, 7], [16, 2], [20, 3], [18, 9], [12, 10]], '#3b4a78');
    rect(c, 6, 9, 6, 4, PAL.v); rect(c, 7, 10, 3, 2, PAL.p);
    rect(c, 16, 3, 3, 1, PAL.c); rect(c, 16, 19, 3, 1, PAL.c);
    rect(c, 24, 10, 5, 3, PAL.P);
  });
  outline(ART.manta);
  // gunboat (stage 3)
  ART.boat = mkCanvas(52, 20, c => {
    poly(c, [[0, 10], [6, 18], [48, 18], [51, 10]], PAL.g);
    rect(c, 2, 10, 48, 2, PAL.h);
    panel(c, 14, 4, 20, 7, PAL.G);
    rect(c, 16, 6, 3, 2, PAL.c); rect(c, 21, 6, 3, 2, PAL.c);
    panel(c, 30, 1, 8, 4, PAL.G);
    rect(c, 20, 0, 1, 4, PAL.h); rect(c, 20, 0, 1, 1, PAL.r);
    rect(c, 6, 7, 10, 2, PAL.g); rect(c, 3, 7, 4, 1, PAL.h);
    rect(c, 8, 14, 36, 1, PAL.o);
  });
  outline(ART.boat);
  // hover car (stage 4)
  ART.car = mkCanvas(26, 11, c => {
    poly(c, [[0, 6], [4, 3], [9, 2], [17, 1], [24, 3], [25, 7], [22, 9], [3, 9]], PAL.P);
    poly(c, [[7, 3], [10, 0], [17, 0], [19, 3]], '#3a5a9a');
    rect(c, 10, 1, 6, 1, PAL.c);
    rect(c, 0, 6, 3, 1, PAL.Y); rect(c, 23, 5, 2, 2, PAL.r);
    rect(c, 3, 8, 20, 1, PAL.p);
  });
  outline(ART.car);
  // heavy gunship (mid boss)
  ART.heavy = mkCanvas(70, 44, c => {
    poly(c, [[6, 20], [18, 10], [52, 8], [68, 14], [68, 30], [52, 36], [18, 34]], PAL.G);
    panel(c, 22, 12, 28, 20, PAL.G, { rivets: true });
    panel(c, 50, 14, 14, 16, PAL.g, { lines: 4 });
    rect(c, 10, 19, 14, 6, PAL.k); rect(c, 12, 20, 9, 3, PAL.p); rect(c, 13, 20, 4, 1, '#ffd0f4');
    panel(c, 0, 12, 22, 4, PAL.g); panel(c, 0, 28, 22, 4, PAL.g);
    panel(c, 24, 2, 18, 7, PAL.g); panel(c, 24, 35, 18, 7, PAL.g);
    rect(c, 26, 22, 22, 1, PAL.p); rect(c, 52, 22, 12, 1, PAL.P);
    rect(c, 64, 15, 4, 4, PAL.P); rect(c, 64, 25, 4, 4, PAL.P);
  });
  outline(ART.heavy);
  // pod turret (hovering)
  ART.pod = mkCanvas(20, 20, c => {
    ell(c, 10, 10, 8, 8, PAL.g); ell(c, 10, 9, 6, 6, PAL.G); ell(c, 9, 8, 3, 3, PAL.h);
    rect(c, 0, 9, 8, 3, PAL.K); rect(c, 0, 9, 8, 1, PAL.h);
    rect(c, 8, 9, 3, 3, PAL.r);
    rect(c, 9, 0, 2, 3, PAL.g); rect(c, 9, 17, 2, 3, PAL.g);
  });
  outline(ART.pod);
  for (const k of ['dart', 'scout', 'drone', 'bee', 'manta', 'boat', 'car', 'heavy', 'pod']) ART[k + 'F'] = tintOf(ART[k], '#ffffff');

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
  const t = e.t / e.dur;
  for (const p of e.puffs) {
    const lt = (e.t - p.d) / (e.dur * 0.85);
    if (lt < 0 || lt > 1) continue;
    const r = p.r * e.size * (0.35 + Math.sqrt(lt) * 0.9);
    const x = e.x + p.dx * e.size * (0.6 + lt * 0.6), y = e.y + p.dy * e.size * (0.6 + lt * 0.6) - lt * 4 * e.size;
    let c1, c2, c3;
    if (lt < 0.12) { c1 = '#fffbe0'; c2 = '#ffffff'; c3 = '#fff3a0'; }
    else if (lt < 0.45) { c1 = '#ff7a1a'; c2 = '#ffb23a'; c3 = '#fff09a'; }
    else if (lt < 0.7) { c1 = '#b8361a'; c2 = '#ff7a1a'; c3 = '#ffc04a'; }
    else { c1 = '#2a2630'; c2 = '#4a4450'; c3 = '#5e5664'; }
    ell(g, x, y, r + 1, r + 1, lt < 0.7 ? '#3a120a' : '#1a181e');
    ell(g, x, y, r, r, c1);
    ell(g, x - r * 0.15, y - r * 0.15, r * 0.72, r * 0.72, c2);
    if (lt < 0.7) ell(g, x - r * 0.3, y - r * 0.3, r * 0.38, r * 0.38, c3);
  }
  if (t < 0.5) glow(e.x, e.y, '#ff9a3a', 22 * e.size * (1 - t), 0.9 * (1 - t * 2));
}
