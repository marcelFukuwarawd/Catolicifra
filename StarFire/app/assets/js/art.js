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
  // dart fighter (grey with magenta)
  ART.dart = finish(mkCanvas(38, 20, c => {
    poly(c, [[1, 10], [10, 6], [25, 5], [36, 8], [36, 13], [25, 15], [10, 14]], '#646a7e');
    poly(c, [[15, 6], [21, 0], [29, 0], [27, 6]], '#4a4f62'); poly(c, [[15, 14], [21, 20], [29, 20], [27, 14]], '#4a4f62');
    rect(c, 22, 1, 5, 1, PAL.p); rect(c, 22, 18, 5, 1, PAL.p);
    rect(c, 8, 8, 7, 3, '#0b0c15'); rect(c, 9, 8, 5, 2, PAL.p); rect(c, 10, 8, 2, 1, '#ffd0f4');
    rect(c, 17, 9, 12, 1, '#3b3f52'); rect(c, 18, 12, 12, 1, PAL.P);
    vent(c, 29, 8, 5, 5); rect(c, 2, 11, 9, 1, '#3b3f52'); rect(c, 3, 9, 3, 1, '#8e94a8');
  }));
  // scout: small blue jet
  ART.scout = finish(mkCanvas(24, 12, c => {
    poly(c, [[0, 6], [8, 3], [23, 4], [23, 8], [8, 9]], '#4a5068');
    rect(c, 6, 4, 5, 2, PAL.c); rect(c, 6, 4, 2, 1, '#fff');
    poly(c, [[12, 4], [17, 0], [21, 0], [19, 4]], '#62687e'); poly(c, [[12, 8], [17, 12], [21, 12], [19, 8]], '#62687e');
    rect(c, 18, 1, 2, 1, PAL.c); rect(c, 18, 10, 2, 1, PAL.c); rect(c, 13, 6, 8, 1, '#2a2d3a');
  }));
  // walker drone with red eye
  ART.drone = finish(mkCanvas(26, 26, c => {
    panel(c, 5, 3, 17, 13, '#62687e', { rivets: true });
    rect(c, 6, 4, 15, 2, '#8e94a8');
    rect(c, 2, 6, 5, 7, '#3b3f52'); barrel(c, 0, 8, 6, 2, '#4a4f62');
    rect(c, 7, 7, 7, 5, '#0b0c15'); rect(c, 8, 8, 5, 3, PAL.r); rect(c, 8, 8, 2, 1, '#ffb0a0');
    vent(c, 15, 7, 5, 6); rect(c, 7, 14, 13, 1, PAL.p);
    rect(c, 10, 16, 7, 3, '#3b3f52');
    poly(c, [[8, 17], [11, 17], [7, 24], [3, 25], [4, 23]], '#4a4f62'); poly(c, [[16, 17], [19, 17], [23, 23], [24, 25], [20, 25]], '#4a4f62');
    rect(c, 2, 24, 4, 1, '#8e94a8'); rect(c, 20, 24, 4, 1, '#8e94a8');
    rect(c, 12, 0, 1, 3, '#8e94a8'); rect(c, 12, 0, 1, 1, PAL.r);
  }));
  // bee drone (industrial)
  ART.bee = finish(mkCanvas(24, 19, c => {
    ell(c, 14, 12, 8, 5, '#8a5a2e');
    for (const xx of [10, 14, 18]) rect(c, xx, 8, 2, 9, '#4a2e16');
    ell(c, 5, 12, 4, 4, '#3b3f52'); rect(c, 2, 11, 3, 2, PAL.o); rect(c, 2, 11, 1, 1, PAL.Y);
    rect(c, 20, 11, 3, 2, '#c88a4a'); rect(c, 22, 12, 2, 1, '#2a1a0a');
    poly(c, [[11, 7], [8, 0], [13, 0], [14, 7]], 'rgba(200,220,255,0.85)');
    poly(c, [[15, 7], [17, 0], [21, 1], [17, 7]], 'rgba(200,220,255,0.7)');
    rect(c, 8, 17, 1, 2, '#3b3f52'); rect(c, 15, 17, 1, 2, '#3b3f52');
  }), 0.8);
  // manta (harbor): flying wing
  ART.manta = finish(mkCanvas(32, 24, c => {
    poly(c, [[0, 12], [10, 7], [16, 0], [23, 2], [21, 9], [31, 11], [31, 14], [21, 15], [23, 22], [16, 24], [10, 17]], '#28345a');
    poly(c, [[2, 12], [10, 8], [16, 2], [21, 3], [19, 10], [12, 11]], '#3e4f84');
    rect(c, 6, 10, 7, 4, '#1a0a2a'); rect(c, 7, 11, 4, 2, PAL.p); rect(c, 7, 11, 1, 1, '#fff');
    rect(c, 16, 3, 4, 1, PAL.c); rect(c, 16, 20, 4, 1, PAL.c);
    rect(c, 25, 11, 6, 3, PAL.P); rect(c, 13, 12, 10, 1, '#1a2240');
  }));
  // hover car (skyway)
  ART.car = finish(mkCanvas(28, 12, c => {
    poly(c, [[0, 7], [4, 4], [9, 3], [18, 2], [26, 4], [27, 8], [24, 10], [3, 10]], '#8a2bb0');
    poly(c, [[7, 4], [10, 0], [18, 0], [20, 4]], '#2a4a8a'); rect(c, 11, 1, 6, 1, PAL.c);
    rect(c, 0, 7, 3, 1, PAL.Y); rect(c, 25, 6, 2, 2, PAL.r);
    rect(c, 3, 9, 21, 1, PAL.p); rect(c, 12, 5, 1, 4, '#4a1a6a');
  }));
  // pod turret: armored sphere
  ART.pod = finish(mkCanvas(22, 22, c => {
    ell(c, 11, 11, 9, 9, '#4a4f62'); ell(c, 11, 11, 7, 7, '#62687e');
    rect(c, 2, 10, 18, 2, '#2a2d3a');
    barrel(c, 0, 10, 8, 3, '#3b3f52');
    ell(c, 11, 11, 3, 3, '#0b0c15'); rect(c, 10, 10, 2, 2, PAL.r);
    rect(c, 10, 0, 2, 3, '#3b3f52'); rect(c, 10, 19, 2, 3, '#3b3f52'); rect(c, 10, 0, 2, 1, PAL.p); rect(c, 10, 21, 2, 1, PAL.p);
  }));
  // NEW interceptor: red arrowhead that swoops
  ART.interceptor = finish(mkCanvas(32, 16, c => {
    poly(c, [[0, 8], [12, 4], [30, 5], [31, 11], [12, 12]], '#7a2a32');
    poly(c, [[2, 8], [12, 5], [29, 6], [29, 8]], '#b8424a');
    poly(c, [[14, 4], [22, 0], [27, 0], [25, 5]], '#4a4f62'); poly(c, [[14, 12], [22, 16], [27, 16], [25, 11]], '#4a4f62');
    poly(c, [[6, 7], [9, 3], [11, 3], [10, 7]], '#4a4f62');
    rect(c, 10, 6, 5, 2, PAL.c); rect(c, 10, 6, 2, 1, '#fff');
    rect(c, 24, 1, 2, 1, PAL.Y); rect(c, 24, 14, 2, 1, PAL.Y); vent(c, 26, 7, 4, 3, '#7a2a32');
  }));
  // NEW mine: spiked floating mine
  ART.mine = finish(mkCanvas(19, 19, c => {
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8, x = 9 + Math.cos(a) * 8, y = 9 + Math.sin(a) * 8; rect(c, Math.round(x) - 1, Math.round(y) - 1, 2, 2, '#8e94a8'); }
    ell(c, 9, 9, 6, 6, '#3b3f52'); ell(c, 9, 9, 5, 5, '#4a4f62');
    rect(c, 4, 9, 11, 1, '#2a2d3a'); rect(c, 9, 4, 1, 11, '#2a2d3a');
    rect(c, 8, 8, 3, 3, '#0b0c15');
  }));
  // NEW gnat: tiny swarm drone
  ART.gnat = finish(mkCanvas(13, 9, c => {
    poly(c, [[0, 4], [6, 0], [12, 1], [12, 7], [6, 8]], '#3e4f84');
    rect(c, 2, 3, 3, 2, PAL.c); rect(c, 9, 0, 2, 1, PAL.p); rect(c, 9, 8, 2, 1, PAL.p); rect(c, 7, 4, 5, 1, '#1a2240');
  }));
  // NEW sniper: rail-gun drone
  ART.sniper = finish(mkCanvas(34, 20, c => {
    panel(c, 14, 4, 16, 12, '#565d74', { rivets: true });
    poly(c, [[30, 5], [34, 2], [34, 18], [30, 15]], '#3b3f52');
    rect(c, 0, 8, 16, 2, '#3b3f52'); rect(c, 0, 8, 16, 1, '#8e94a8'); rect(c, 2, 11, 12, 1, '#2a2d3a');
    for (let x = 3; x < 14; x += 3) rect(c, x, 10, 1, 1, PAL.c);
    rect(c, 17, 7, 6, 4, '#0b0c15'); rect(c, 18, 8, 4, 2, PAL.c); rect(c, 24, 7, 4, 6, '#2a2d3a');
    rect(c, 18, 16, 3, 3, '#3b3f52'); rect(c, 24, 16, 3, 3, '#3b3f52');
  }));
  // NEW hover tank (body; turret drawn separately, it aims)
  ART.tank = finish(mkCanvas(58, 30, c => {
    poly(c, [[2, 14], [10, 9], [50, 9], [57, 15], [55, 24], [4, 24]], '#5a5a3a');
    panel(c, 12, 11, 36, 8, '#6e6e48', { rivets: true });
    hazard(c, 6, 19, 46, 3);
    rect(c, 4, 24, 50, 4, '#2a2d3a'); for (let x = 6; x < 52; x += 7) rect(c, x, 25, 4, 2, '#3fe8ff');
    vent(c, 48, 12, 6, 7, '#5a5a3a'); rect(c, 3, 15, 4, 2, PAL.Y);
  }));
  // big aiming turret parts
  ART.turretBase = finish(mkCanvas(16, 10, c => { ell(c, 8, 7, 7, 5, '#4a4f62'); rect(c, 1, 7, 14, 3, '#3b3f52'); rect(c, 6, 3, 4, 2, PAL.r); }));
  ART.turretBarrel = mkCanvas(18, 6, c => barrel(c, 0, 1, 16, 3, '#565d74'));
  ART.turretBase2 = finish(mkCanvas(22, 13, c => { ell(c, 11, 9, 10, 6, '#565d74'); rect(c, 1, 9, 20, 4, '#3b3f52'); vent(c, 13, 6, 5, 3); rect(c, 6, 6, 4, 2, PAL.p); }));
  ART.turretBarrel2 = mkCanvas(26, 9, c => { barrel(c, 0, 1, 24, 3, '#62687e'); barrel(c, 0, 5, 24, 3, '#62687e'); });
  // gunboat (harbor)
  ART.boat = finish(mkCanvas(60, 24, c => {
    poly(c, [[0, 12], [7, 22], [52, 22], [59, 12]], '#3b3f52');
    rect(c, 2, 12, 56, 2, '#8e94a8'); hazard(c, 10, 17, 40, 2);
    panel(c, 16, 5, 22, 8, '#62687e', { rivets: true });
    winRow(c, 18, 7, 5, 4, PAL.c);
    panel(c, 34, 1, 10, 5, '#565d74');
    rect(c, 24, 0, 1, 5, '#8e94a8'); rect(c, 24, 0, 1, 1, PAL.r);
    barrel(c, 2, 8, 14, 2, '#4a4f62'); panel(c, 44, 7, 10, 6, '#4a4f62');
    for (let x = 46; x < 53; x += 3) rect(c, x, 8, 2, 4, '#e8e8f0');
  }));
  // heavy gunship (mid boss) - layered armor, twin cannons, vents
  ART.heavy = finish(mkCanvas(92, 56, c => {
    poly(c, [[8, 26], [22, 13], [66, 10], [90, 18], [90, 38], [66, 46], [22, 43]], '#565d74');
    panel(c, 26, 14, 34, 13, '#6e7590', { rivets: true }); panel(c, 26, 29, 34, 13, '#5c6378', { rivets: true });
    panel(c, 60, 16, 22, 24, '#474c60', { lines: 4 });
    poly(c, [[12, 22], [26, 16], [26, 40], [12, 34]], '#62687e');
    rect(c, 13, 24, 13, 8, '#0b0c15'); rect(c, 14, 25, 10, 5, PAL.p); rect(c, 15, 25, 4, 1, '#ffd0f4');
    barrel(c, 0, 15, 26, 3, '#3b3f52'); barrel(c, 0, 38, 26, 3, '#3b3f52');
    panel(c, 30, 3, 24, 8, '#4a4f62'); panel(c, 30, 45, 24, 8, '#4a4f62');
    hazard(c, 33, 5, 18, 2); hazard(c, 33, 49, 18, 2);
    rect(c, 28, 28, 30, 1, PAL.p); winRow(c, 30, 18, 6, 5, '#ffd23a');
    vent(c, 64, 20, 6, 16); vent(c, 72, 20, 6, 16);
    rect(c, 84, 20, 6, 6, PAL.P); rect(c, 84, 31, 6, 6, PAL.P);
  }));
  // NEW frigate: escort ship mid-boss with two aiming turrets + missile racks
  ART.frigate = finish(mkCanvas(116, 50, c => {
    poly(c, [[2, 26], [16, 16], [100, 14], [114, 22], [114, 36], [100, 42], [16, 40]], '#4a5066');
    panel(c, 20, 18, 76, 10, '#62687e', { rivets: true }); panel(c, 20, 29, 76, 10, '#4a4f62', { lines: 8 });
    panel(c, 44, 4, 28, 14, '#565d74', { rivets: true }); winRow(c, 48, 8, 5, 4, PAL.c);
    rect(c, 58, 0, 1, 5, '#8e94a8'); rect(c, 58, 0, 1, 1, PAL.r);
    poly(c, [[2, 26], [16, 20], [16, 34]], '#62687e'); rect(c, 4, 25, 8, 3, PAL.p);
    for (let k = 0; k < 4; k++) { rect(c, 76 + k * 5, 9, 4, 6, '#2a2d3a'); rect(c, 77 + k * 5, 10, 2, 4, '#e8e8f0'); rect(c, 77 + k * 5, 10, 2, 1, PAL.r); }
    hazard(c, 22, 40, 70, 2);
    rect(c, 20, 28, 76, 1, '#a040ff'); vent(c, 100, 22, 10, 12);
  }));
  for (const k of ['dart', 'scout', 'drone', 'bee', 'manta', 'boat', 'car', 'heavy', 'pod', 'interceptor', 'mine', 'gnat', 'sniper', 'tank', 'frigate']) ART[k + 'F'] = tintOf(ART[k], '#ffffff');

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
    circ(x, y, r + 1, lt < 0.7 ? '#3a120a' : '#1a181e');
    circ(x, y, r, c1);
    circ(x - r * 0.15, y - r * 0.15, r * 0.72, c2);
    if (lt < 0.7) circ(x - r * 0.3, y - r * 0.3, r * 0.38, c3);
  }
  if (t < 0.5) glow(e.x, e.y, '#ff9a3a', 22 * e.size * (1 - t), 0.9 * (1 - t * 2));
}
