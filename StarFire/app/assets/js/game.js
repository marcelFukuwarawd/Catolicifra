'use strict';
// ============ gameplay ============
const WPN = [
  { name: 'SPREAD', col: '#ff8a1e', sp: 'NOVA STORM' },
  { name: 'BEAM', col: '#5fe3ff', sp: 'HYPER CANNON' },
  { name: 'HOMING', col: '#ff4fd8', sp: 'MISSILE SWARM' },
];
const DIFF = [
  { name: 'EASY', bs: 0.78, fire: 0.7, dmg: 1, credits: 5, hp: 0.8, gap: 3.6, count: 0.85, cap: 12, fill: 3.2 },
  { name: 'NORMAL', bs: 1, fire: 1, dmg: 2, credits: 3, hp: 1, gap: 2.0, count: 1.5, cap: 30, fill: 1.0 },
  { name: 'HARD', bs: 1.2, fire: 1.3, dmg: 2, credits: 2, hp: 1.2, gap: 1.6, count: 1.8, cap: 36, fill: 0.8 },
];
const STAGES = [
  { name: 'NEON RAIN', pool: ['scoutLine', 'scoutV', 'dartWave', 'droneHover', 'scoutSine', 'pods', 'gnatSwarm', 'interceptors'], fill: ['scout', 'gnat'], mid: ['heavy', 'frigate'], song: 's1' },
  { name: 'INDUSTRIAL CORE', pool: ['beeSwarm', 'beeSwarm', 'dartWave', 'droneHover', 'tanks', 'mines', 'gnatSwarm', 'snipers'], fill: ['bee', 'gnat'], mid: ['heavy', 'frigate'], song: 's2' },
  { name: 'NEON HARBOR', pool: ['mantaDive', 'boats', 'mantaDive', 'dartWave', 'mines', 'interceptors', 'snipers', 'beeSwarm'], fill: ['manta', 'scout', 'mine'], mid: ['frigate', 'heavy'], song: 's3' },
  { name: 'SKYWAY RUSH', pool: ['carRush', 'carRush', 'interceptors', 'mantaDive', 'droneHover', 'tanks', 'snipers', 'gnatSwarm'], fill: ['car', 'interceptor'], mid: ['heavy', 'frigate'], song: 's4' },
  { name: 'PYRAMID SPIRE', pool: ['dartWave', 'droneHover', 'mantaDive', 'beeSwarm', 'pods', 'carRush', 'interceptors', 'snipers', 'mines', 'gnatSwarm', 'tanks'], fill: ['interceptor', 'gnat', 'mine'], mid: ['frigate', 'heavy'], song: 's5' },
];
const SUBS = { M: 'MISSILE', O: 'OPTION' };
const MAX_LIFE = 8;

let G = null, P = null;
const E = [], PB = [], EB = [], IT = [], FX = [], PT = [], TXT = [];

function D() { return DIFF[Opt.diff]; }

function newRun(stage, carry) {
  G = {
    stage, t: 0, phase: 'intro', phaseT: 0, scroll: 0, bg: makeBg(stage),
    score: carry ? carry.score : 0, mult: 1, multT: 0, credits: carry && carry.credits !== undefined ? carry.credits : D().credits - 1,
    script: buildScript(stage), si: 0, pend: [], boss: null, shake: 0, flash: 0, flashCol: '#fff',
    kills: 0, banner: null, paused: false, clearInfo: null, bossWarned: false,
    stageScore0: carry ? carry.score : 0,
  };
  P = {
    x: -40, y: H / 2, wpn: carry ? carry.wpn : 0, pow: carry ? carry.pow : 1, life: MAX_LIFE, shield: 0,
    sp: carry ? carry.sp || 0 : 0, stock: carry ? carry.stock || 1 : 1, cd: 0, inv: 3, dead: false, deadT: 0,
    missileT: 0, mcd: 0, options: 0, ocd: 0, optPos: [], beamT: 0, swarmQ: 0, swarmCd: 0, novaQ: [], t: 0, enterT: 1.6,
    hist: [],
  };
  E.length = PB.length = EB.length = IT.length = FX.length = PT.length = TXT.length = 0;
  G.banner = { a: 'STAGE ' + String(stage + 1).padStart(2, '0'), b: STAGES[stage].name, t: 3.2 };
  G.bossPre = createBoss(stage);
  Sfx.playSong(STAGES[stage].song);
  Store.set('save', { stage, score: G.score, pow: P.pow, wpn: P.wpn });
}

// ---------------- stage script ----------------
function buildScript(si) {
  const rng = mulberry(777 + si * 31), pool = STAGES[si].pool, ev = [];
  let t = 3;
  while (t < 86) {
    if (t > 38 && t < 47) { t = 47; continue; }
    ev.push({ t, w: pool[rng() * pool.length | 0], y: 60 + rng() * (H - 130), s: rng() });
    t += (D().gap + rng() * 1.4) * (1 - si * 0.04);
  }
  ev.push({ t: 39, w: STAGES[si].mid[0], y: H / 2, s: 0.5 });
  if (si >= 1) ev.push({ t: 68, w: STAGES[si].mid[1], y: H / 2, s: 0.2 });
  ev.sort((a, b) => a.t - b.t);
  return ev;
}
function later(dt, fn) { G.pend.push({ t: dt, fn }); }
function N(n) { return Math.max(1, Math.round(n * D().count)); }
const WAVES = {
  scoutLine(y, s) { const n = N(5); for (let i = 0; i < n; i++) later(i * 0.2, () => spawn('scout', W + 14, y, { carrier: i === n - 1 && s < 0.6 })); },
  scoutV(y, s) { const o = [[0, 0], [1, -12], [1, 12], [2, -24], [2, 24], [3, -36], [3, 36]].slice(0, N(5)); o.forEach((p, i) => later(p[0] * 0.18, () => spawn('scout', W + 14, clamp(y + p[1], 40, H - 30), { carrier: i === 0 && s < 0.5 }))); },
  scoutSine(y, s) { const n = N(6); for (let i = 0; i < n; i++) later(i * 0.22, () => spawn('scout', W + 14, y, { amp: 30, carrier: i === n - 1 && s < 0.55 })); },
  dartWave(y, s) { const n = N(4); for (let i = 0; i < n; i++) later(i * 0.4, () => spawn('dart', W + 20, clamp(y + (i % 2 ? 24 : -24), 50, H - 50), { carrier: i === n - 1 && s < 0.6 })); },
  droneHover(y, s) { const n = N(2); for (let i = 0; i < n; i++) later(i * 0.5, () => spawn('drone', W + 16, clamp(y - 30 + i * 32, 45, H - 45), { tx: W - 60 - i * 45, carrier: i === 0 && s < 0.5 })); },
  beeSwarm(y, s) { const n = N(8); for (let i = 0; i < n; i++) later(i * 0.14, () => spawn('bee', W + 12, i % 2 ? 50 + i * 4 : H - 50 - i * 4, { carrier: i === n - 1 && s < 0.55 })); },
  mantaDive(y, s) { const n = N(4); for (let i = 0; i < n; i++) later(i * 0.35, () => spawn('manta', W - 40 - i * 26, i % 2 ? -14 : H + 14, { carrier: i === n - 1 && s < 0.6 })); },
  boats(y, s) { const n = N(2); for (let i = 0; i < n; i++) later(i * 1.6, () => spawn('boat', W + 30, i % 2 ? 230 : 218, { carrier: i === 0 && s < 0.6 })); },
  carRush(y, s) { const lanes = [70, 110, 150, 190], n = N(6); for (let i = 0; i < n; i++) later(i * 0.26, () => spawn('car', W + 14, lanes[(i * 3 + (s * 4 | 0)) % 4], { carrier: i === n - 1 && s < 0.6 })); },
  pods(y, s) { const n = N(3); for (let i = 0; i < n; i++) later(i * 0.6, () => spawn('pod', W + 12, 55 + (i % 4) * 50, { carrier: i === 1 && s < 0.5 })); },
  interceptors(y, s) { const n = N(4); for (let i = 0; i < n; i++) later(i * 0.3, () => spawn('interceptor', W + 16, i % 2 ? 60 + i * 6 : H - 60 - i * 6, { carrier: i === n - 1 && s < 0.55 })); },
  mines(y, s) { const n = N(5); for (let i = 0; i < n; i++) later(i * 0.55, () => spawn('mine', W + 12, 50 + ((i * 53 + s * 200) % (H - 110)), { carrier: i === 2 && s < 0.5 })); },
  gnatSwarm(y, s) { const n = N(10); for (let i = 0; i < n; i++) later(i * 0.11, () => spawn('gnat', W + 8, y, { ph: 0, carrier: i === n - 1 && s < 0.6 })); },
  snipers(y, s) { const n = N(2); for (let i = 0; i < n; i++) later(i * 0.8, () => spawn('sniper', W + 18, i % 2 ? H - 70 : 60, { tx: W - 40 - i * 30, carrier: i === 0 && s < 0.5 })); },
  tanks(y, s) { const n = N(2); for (let i = 0; i < n; i++) later(i * 1.8, () => spawn('tank', W + 30, H - 62 - (i % 2) * 34, { carrier: i === 0 && s < 0.6 })); },
  heavy() { spawn('heavy', W + 50, H / 2, { carrier: true, drops: 2 }); },
  frigate() { spawn('frigate', W + 60, H / 2, { carrier: true, drops: 2 }); },
};

// ---------------- enemies ----------------
// hw/hh: rectangular hitbox half extents for long ships
const ETYPE = {
  scout: { hp: 2, r: 7, val: 100, sp: 3 },
  dart: { hp: 5, r: 9, val: 200, sp: 5 },
  drone: { hp: 12, r: 10, val: 300, sp: 8 },
  bee: { hp: 3, r: 7, val: 150, sp: 4 },
  manta: { hp: 7, r: 10, val: 250, sp: 6 },
  boat: { hp: 24, r: 14, val: 500, sp: 10, hw: 28, hh: 9 },
  car: { hp: 4, r: 8, val: 150, sp: 4 },
  pod: { hp: 14, r: 9, val: 350, sp: 8 },
  interceptor: { hp: 4, r: 8, val: 250, sp: 5 },
  mine: { hp: 6, r: 8, val: 200, sp: 4 },
  gnat: { hp: 1, r: 5, val: 60, sp: 2 },
  sniper: { hp: 10, r: 10, val: 400, sp: 8 },
  tank: { hp: 30, r: 13, val: 600, sp: 12, hw: 27, hh: 12 },
  heavy: { hp: 170, r: 22, val: 3000, sp: 35, hw: 42, hh: 22 },
  frigate: { hp: 240, r: 24, val: 4000, sp: 40, hw: 54, hh: 18 },
};
function enemyHit(e, x, y, r) {
  if (e.hw) return Math.abs(x - e.x) < e.hw + r && Math.abs(y - e.y) < e.hh + r;
  return dist2(x, y, e.x, e.y) < (e.r + r) * (e.r + r);
}
// aiming turret helpers (angle smoothing + muzzle position)
function aimTurret(e, k, x, y, dt, speed, lim) {
  let a = aimAt(x, y);
  if (lim) a = clamp(((a + TAU) % TAU), lim[0], lim[1]);
  const cur = e[k] === undefined ? Math.PI : e[k];
  const da = ((a - cur + Math.PI * 3) % TAU) - Math.PI;
  e[k] = cur + clamp(da, -speed * dt, speed * dt);
  return e[k];
}
function drawTurret(x, y, ang, base, brl) {
  g.drawImage(base, Math.round(x - base.width / 2), Math.round(y - base.height / 2 - 2));
  const q = Math.round(ang / (Math.PI / 16)) * (Math.PI / 16);
  g.save(); g.translate(Math.round(x), Math.round(y - 2)); g.rotate(q - Math.PI);
  g.drawImage(brl, -brl.width, -Math.floor(brl.height / 2)); g.restore();
}
function muzzleOf(x, y, ang, len) { return [x + Math.cos(ang) * len, y - 2 + Math.sin(ang) * len]; }
function spawn(type, x, y, o) {
  o = o || {};
  const d = ETYPE[type];
  const hp = Math.ceil(d.hp * D().hp * (1 + G.stage * 0.18));
  const e = Object.assign({ type, x, y, vx: 0, vy: 0, hp, maxhp: hp, r: d.r, hw: d.hw, hh: d.hh, val: d.val, spv: d.sp, t: 0, flash: 0, fireT: rnd(0.6, 1.6) / D().fire, y0: y, spr: ART[type], sprF: ART[type + 'F'] }, o);
  E.push(e); return e;
}
function aimAt(x, y) { return angTo(x, y, P.x + 6, P.y); }
function ebullet(x, y, a, sp, spr, o) {
  sp *= D().bs;
  const b = Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, spr: spr || ART.ebPink, r: 3, t: 0 }, o || {});
  EB.push(b); return b;
}
function fan(x, y, n, spread, sp, a, spr) { for (let i = 0; i < n; i++) ebullet(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), sp, spr); }
function ring(x, y, n, sp, off, spr) { for (let i = 0; i < n; i++) ebullet(x, y, off + i / n * TAU, sp, spr); }
function canFire(e) { return e.x < W - 8 && e.x > 30 && !P.dead; }

function updateEnemy(e, dt) {
  e.t += dt; e.flash -= dt;
  const st = G.stage;
  switch (e.type) {
    case 'scout':
      e.vx = -150; if (e.amp) e.y = e.y0 + Math.sin(e.t * 4) * e.amp;
      if (st >= 2 && e.t > 0.8 && !e.shot && canFire(e)) { e.shot = 1; if (Math.random() < 0.4) ebullet(e.x, e.y, aimAt(e.x, e.y), 110); }
      break;
    case 'dart':
      e.vx = -85; e.y = e.y0 + Math.sin(e.t * 2.2) * 28;
      if ((e.fireT -= dt) <= 0 && canFire(e)) { e.fireT = rnd(1.4, 2.2) / D().fire; ebullet(e.x - 14, e.y, aimAt(e.x, e.y), 120, ART.ebPink); if (st >= 3) ebullet(e.x - 14, e.y, aimAt(e.x, e.y), 90, ART.ebPink); }
      break;
    case 'drone':
      if (e.t < 1.2) { e.x = lerp(e.x, e.tx, dt * 3); e.vx = 0; }
      else if (e.t < 5) { e.vx = 0; e.y += Math.sin(e.t * 3) * 0.4; if ((e.fireT -= dt) <= 0 && canFire(e)) { e.fireT = 1.2 / D().fire; fan(e.x - 10, e.y, 3 + (st >= 3 ? 2 : 0), 0.5, 105, aimAt(e.x, e.y), ART.ebYellow); Sfx.ebullet(); } }
      else { e.vx -= 120 * dt; e.vy = (e.y < H / 2 ? -30 : 30); }
      break;
    case 'bee': {
      e.vx = -105; const ty = P.dead ? e.y : P.y;
      e.vy = clamp((ty - e.y) * 1.6, -80, 80) + Math.sin(e.t * 10) * 30;
      if (e.x < P.x + 20) e.vy *= 0.2;
      if (st >= 1 && (e.fireT -= dt) <= 0 && canFire(e) && Math.random() < 0.3) { e.fireT = 2.5; ebullet(e.x, e.y, aimAt(e.x, e.y), 100, ART.ebOrange); }
      break;
    }
    case 'manta': {
      const ty = e.ty === undefined ? (e.ty = P.y) : e.ty;
      e.vx = -95 - e.t * 30; e.vy = (ty - e.y) * 2.2;
      if (!e.shot && Math.abs(ty - e.y) < 10 && canFire(e)) { e.shot = 1; fan(e.x, e.y, 3, 0.35, 115, aimAt(e.x, e.y), ART.ebViolet); }
      break;
    }
    case 'boat':
      e.vx = -32; e.y = e.y0 + Math.sin(e.t * 2) * 1.5;
      if ((e.fireT -= dt) <= 0 && canFire(e)) {
        e.fireT = 1.6 / D().fire;
        for (let i = 0; i < 3; i++) ebullet(e.x - 4, e.y - 10, -Math.PI / 2 - 0.35 + i * 0.12 + (P.x < e.x ? -0.3 : 0.3), 150, ART.ebOrange, { ay: 90 });
        if (Math.random() < 0.4) ebullet(e.x, e.y - 8, -Math.PI / 2, 70, ART.emissile, { homing: 1.6, life: 4, r: 3, rot: true });
      }
      break;
    case 'car':
      e.vx = -210; if (e.t > 0.6 && !e.sw && Math.random() < 0.02) { e.sw = 1; e.vy = P.y > e.y ? 60 : -60; }
      if (e.sw && Math.abs(e.vy) > 0) e.vy *= 0.97;
      break;
    case 'pod':
      e.vx = e.t < 1.6 ? -70 : -22; e.y = e.y0 + Math.sin(e.t * 1.5) * 10;
      if ((e.fireT -= dt) <= 0 && canFire(e)) { e.fireT = 2.2 / D().fire; ring(e.x, e.y, 8 + st, 70, e.t, ART.ebPink); Sfx.ebullet(); }
      break;
    case 'heavy': {
      // two aiming turrets on the top/bottom armor + nose cannons
      const tA = aimTurret(e, 'ta', e.x - 4, e.y - 25, dt, 2.5), tB = aimTurret(e, 'tb', e.x - 4, e.y + 25, dt, 2.5);
      if (e.t < 2) e.x = lerp(e.x, W - 80, dt * 2);
      else if (e.t < 17) {
        e.y = H / 2 + Math.sin((e.t - 2) * 0.9) * 58;
        if ((e.tt = (e.tt || 1.2) - dt) <= 0 && canFire(e)) {
          e.tt = 0.7 / D().fire;
          for (const [a, oy] of [[tA, -25], [tB, 25]]) { const [mx, my] = muzzleOf(e.x - 4, e.y + oy, a, 16); ebullet(mx, my, a, 150, ART.ebYellow); muzzleFx(mx, my); }
        }
        if ((e.fireT -= dt) <= 0 && canFire(e)) {
          e.fireT = 1.1 / D().fire; e.pat = (e.pat || 0) + 1;
          if (e.pat % 3 === 0) ring(e.x - 20, e.y, 14 + st * 2, 85, e.t, ART.ebPink);
          else if (e.pat % 3 === 1) fan(e.x - 34, e.y, 5, 0.6, 130, aimAt(e.x, e.y), ART.ebPink);
          else for (let i = 0; i < 6; i++) later(i * 0.08, () => { if (E.includes(e)) { ebullet(e.x - 46, e.y + (i % 2 ? 11 : -12), Math.PI, 170, ART.ebFlame, { r: 3 }); muzzleFx(e.x - 46, e.y + (i % 2 ? 11 : -12)); } });
          Sfx.ebullet();
        }
      } else { e.vx -= 60 * dt; }
      break;
    }
    case 'frigate': {
      const tA = aimTurret(e, 'ta', e.x - 28, e.y - 18, dt, 2.2), tB = aimTurret(e, 'tb', e.x + 18, e.y + 20, dt, 2.2);
      if (e.t < 2.2) e.x = lerp(e.x, W - 76, dt * 2);
      else if (e.t < 19) {
        e.y = H / 2 + Math.sin((e.t - 2) * 0.7) * 50;
        if ((e.tt = (e.tt || 1) - dt) <= 0 && canFire(e)) {
          e.tt = 0.9 / D().fire;
          const [m1x, m1y] = muzzleOf(e.x - 28, e.y - 18, tA, 22); fan(m1x, m1y, 2, 0.12, 150, tA, ART.ebYellow); muzzleFx(m1x, m1y);
          const [m2x, m2y] = muzzleOf(e.x + 18, e.y + 20, tB, 22); fan(m2x, m2y, 2, 0.12, 150, tB, ART.ebYellow); muzzleFx(m2x, m2y);
        }
        if ((e.mt = (e.mt || 2) - dt) <= 0 && canFire(e)) {
          e.mt = 2.6 / D().fire; Sfx.missile();
          for (let k = 0; k < 4; k++) later(k * 0.15, () => { if (E.includes(e)) ebullet(e.x + 20 + k * 5, e.y - 14, -Math.PI / 2 - 0.3, 90, ART.emissile, { homing: 1.8, life: 4.5, r: 3, rot: true }); });
        }
        if ((e.fireT -= dt) <= 0 && canFire(e)) { e.fireT = 1.6 / D().fire; fan(e.x - 56, e.y, 7, 0.9, 115, Math.PI + Math.sin(e.t) * 0.3, ART.ebPink); Sfx.ebullet(); }
      } else { e.vx -= 50 * dt; }
      break;
    }
    case 'interceptor':
      if (e.t < 0.7) { e.vx = -230; e.vy = 0; }
      else if (e.t < 1.9) {
        e.vx += 330 * dt; e.vy = clamp((P.y - e.y) * 1.4, -90, 90);
        if (!e.shot && e.t > 1.1 && canFire(e)) { e.shot = 1; fan(e.x - 10, e.y, st >= 2 ? 3 : 1, 0.3, 140, aimAt(e.x, e.y), ART.ebPink); }
      } else { e.vx = Math.min(240, e.vx + 300 * dt); e.vy *= 0.95; }
      e.flip = e.vx > 0;
      break;
    case 'mine': {
      e.vx = -30; e.y = e.y0 + Math.sin(e.t * 2) * 4;
      const near = !P.dead && dist2(e.x, e.y, P.x, P.y) < 55 * 55;
      if ((near || e.t > 7) && !e.arm) e.arm = 0.7;
      if (e.arm) { e.arm -= dt; if (e.arm <= 0) { ring(e.x, e.y, 10 + st, 85, rnd(0, 1), ART.ebOrange); boom(e.x, e.y, 0.8); Sfx.boom(0); E.splice(E.indexOf(e), 1); return; } }
      break;
    }
    case 'gnat':
      e.vx = -150 - st * 10; e.y = e.y0 + Math.sin(e.t * 4) * 36;
      if (st >= 2 && !e.shot && e.t > 1 && Math.random() < 0.004 && canFire(e)) { e.shot = 1; ebullet(e.x, e.y, aimAt(e.x, e.y), 110, ART.ebCyan); }
      break;
    case 'sniper': {
      if (e.t < 1.0) { e.x = lerp(e.x, e.tx, dt * 3); break; }
      e.y += Math.sin(e.t * 2) * 0.3;
      e.cyc = (e.cyc || 0) + dt;
      if (e.cyc > 0.4 && e.cyc < 1.4) { if (e.lock === undefined) e.lock = aimAt(e.x - 16, e.y - 1); }
      else if (e.cyc >= 1.4 && e.lock !== undefined && canFire(e)) {
        for (let k = 0; k < 5; k++) later(k * 0.05, () => { if (E.includes(e)) ebullet(e.x - 18, e.y - 1, e.lock, 260, ART.ebCyan, { r: 2 }); });
        muzzleFx(e.x - 18, e.y - 1, '#5fe3ff'); Sfx.laser(); e.shots = (e.shots || 0) + 1;
        later(0.3, () => { e.lock = undefined; }); e.cyc = -0.9;
      }
      if (e.shots >= 2) { e.vy += (e.y < H / 2 ? -80 : 80) * dt; }
      break;
    }
    case 'tank': {
      e.vx = -26; e.y = e.y0 + Math.sin(e.t * 2.4) * 1.5;
      const a = aimTurret(e, 'ta', e.x + 2, e.y - 12, dt, 2, [Math.PI * 0.95, Math.PI * 1.75]);
      if ((e.fireT -= dt) <= 0 && canFire(e)) {
        e.fireT = 1.8 / D().fire;
        for (let k = 0; k < 3; k++) later(k * 0.12, () => { if (!E.includes(e)) return; const [mx, my] = muzzleOf(e.x + 2, e.y - 12, e.ta, 18); ebullet(mx, my, e.ta + rnd(-0.06, 0.06), 140, ART.ebYellow); muzzleFx(mx, my); });
        Sfx.ebullet();
      }
      break;
    }
  }
  e.x += e.vx * dt; e.y += e.vy * dt;
}
function muzzleFx(x, y, col) { PT.push({ x, y, vx: 0, vy: 0, life: 0.07, col: col || '#fff6c0', sz: 3, grav: 0, muz: 1 }); }
function drawEnemy(e) {
  let s = (e.flash > 0 && (!e.hw || (G.t * 30 | 0) % 3 === 0) ? e.sprF : e.spr);
  const x = Math.round(e.x - s.width / 2), y = Math.round(e.y - s.height / 2);
  if (e.carrier) glow(e.x, e.y, '#ff9a2a', (e.hw ? 30 : 16) + Math.sin(e.t * 10) * 3, 0.6);
  const t = G.t;
  if (e.flip) { g.save(); g.translate(Math.round(e.x), 0); g.scale(-1, 1); g.drawImage(s, -Math.round(s.width / 2), y); g.restore(); }
  else g.drawImage(s, x, y);
  // engine glows / lights / turrets
  switch (e.type) {
    case 'dart': flame(e.x + 19, e.y + 1, 7, 3, '#c040ff', '#ffb0ff', 1, t); break;
    case 'scout': flame(e.x + 12, e.y, 6, 2, '#3fa8ff', '#d0f4ff', 1, t); break;
    case 'manta': flame(e.x + 16, e.y + 1, 6, 3, '#c040ff', '#ffb0ff', 1, t); break;
    case 'car': flame(e.x + 14, e.y + 1, 5, 2, '#ff4fd8', '#fff', 1, t); break;
    case 'interceptor': flame(e.flip ? e.x - 16 : e.x + 16, e.y, 8, 3, '#ff6a2a', '#ffe08a', e.flip ? -1 : 1, t); break;
    case 'gnat': flame(e.x + 7, e.y, 4, 2, '#3fa8ff', '#fff', 1, t); glow(e.x - 3, e.y, '#5fe3ff', 4, 0.7); break;
    case 'drone': glow(e.x - 3, e.y - 3, '#ff3030', 7, 0.8); break;
    case 'pod': glow(e.x, e.y, '#ff3030', 6, 0.8); break;
    case 'bee': glow(e.x - 9, e.y, '#ff8a2a', 6, 0.7); if ((t * 30 | 0) % 2) { g.fillStyle = 'rgba(220,235,255,0.6)'; g.fillRect(e.x - 3 | 0, e.y - 10 | 0, 6, 2); } break;
    case 'boat': g.fillStyle = 'rgba(200,230,255,0.6)'; g.fillRect(e.x + 26 | 0, e.y + 9 | 0, 4 + (t * 20 % 4 | 0), 1); break;
    case 'mine': {
      const bl = e.arm ? (t * 20 | 0) % 2 : (t * 3 | 0) % 2;
      if (bl) { g.fillStyle = '#ff3030'; g.fillRect(Math.round(e.x) - 1, Math.round(e.y) - 1, 3, 3); glow(e.x, e.y, '#ff3030', e.arm ? 14 : 7, 0.9); }
      break;
    }
    case 'sniper':
      flame(e.x + 17, e.y, 6, 4, '#3fa8ff', '#fff', 1, t); glow(e.x + 2, e.y - 1, '#5fe3ff', 5, 0.7);
      if (e.lock !== undefined && e.cyc > 0.4 && e.cyc < 1.4 && (t * 20 | 0) % 2) {
        g.strokeStyle = 'rgba(255,60,90,0.75)'; g.lineWidth = 1; g.beginPath();
        g.moveTo(e.x - 18, e.y - 0.5); g.lineTo(e.x - 18 + Math.cos(e.lock) * 700, e.y - 0.5 + Math.sin(e.lock) * 700); g.stroke();
        glow(e.x - 18, e.y - 1, '#ff3060', 8, 0.9);
      }
      break;
    case 'tank':
      drawTurret(e.x + 2, e.y - 12, e.ta === undefined ? Math.PI : e.ta, ART.turretBase, ART.turretBarrel);
      for (let k = 0; k < 4; k++) glow(e.x - 20 + k * 13, e.y + 14, '#3fe8ff', 6, 0.5);
      break;
    case 'heavy':
      drawTurret(e.x - 4, e.y - 25, e.ta === undefined ? Math.PI : e.ta, ART.turretBase, ART.turretBarrel);
      drawTurret(e.x - 4, e.y + 25, e.tb === undefined ? Math.PI : e.tb, ART.turretBase, ART.turretBarrel);
      flame(e.x + 46, e.y - 5, 12, 4, '#c040ff', '#ffd0ff', 1, t); flame(e.x + 46, e.y + 6, 12, 4, '#c040ff', '#ffd0ff', 1, t);
      glow(e.x - 26, e.y + 1, '#ff4fd8', 12, 0.6);
      break;
    case 'frigate':
      drawTurret(e.x - 28, e.y - 18, e.ta === undefined ? Math.PI : e.ta, ART.turretBase2, ART.turretBarrel2);
      drawTurret(e.x + 18, e.y + 20, e.tb === undefined ? Math.PI : e.tb, ART.turretBase2, ART.turretBarrel2);
      flame(e.x + 58, e.y - 2, 16, 6, '#c040ff', '#ffd0ff', 1, t);
      glow(e.x - 52, e.y + 1, '#ff4fd8', 10, 0.7); glow(e.x + 2, e.y - 17, '#5fe3ff', 10, 0.4);
      break;
  }
}
function killEnemy(e, byBomb) {
  const i = E.indexOf(e); if (i >= 0) E.splice(i, 1);
  const big = e.type === 'heavy' || e.type === 'frigate' ? 2 : ['boat', 'drone', 'pod', 'tank', 'sniper'].includes(e.type) ? 1 : 0;
  if (e.type === 'mine') ring(e.x, e.y, 6, 60, rnd(0, 1), ART.ebOrange);
  boom(e.x, e.y, big === 2 ? 2.2 : big ? 1.2 : 0.75);
  if (big === 2) { for (let k = 0; k < 7; k++) later(k * 0.1, () => boom(e.x + rnd(-e.hw, e.hw), e.y + rnd(-e.hh, e.hh), 1.1)); G.shake = 0.4; }
  Sfx.boom(big);
  addScore(e.val);
  G.mult = Math.min(9.9, G.mult + 0.1); G.multT = 3;
  addSp(e.spv);
  G.kills++;
  if (e.carrier) { const n = e.drops || 1; for (let k = 0; k < n; k++) dropItem(e.x + k * 10, e.y + k * 8, k === 0 && e.type === 'heavy' ? 'P' : null); }
  else if (G.kills % 22 === 0) dropItem(e.x, e.y);
}
function addScore(v) { G.score += Math.round(v * G.mult / 10) * 10; }
function addSp(v) {
  if (P.stock >= 3) { P.sp = 100; return; }
  P.sp += v;
  while (P.sp >= 100 && P.stock < 3) { P.sp -= 100; P.stock++; floatText(P.x, P.y - 20, 'SPECIAL READY!', '#ffd23a'); Sfx.item(); }
  if (P.stock >= 3) P.sp = 100;
}
function dropItem(x, y, force) {
  let k = force;
  if (!k) {
    const r = Math.random();
    k = P.pow < 3 && r < 0.38 ? 'P' : r < 0.55 ? 'S' : r < 0.72 ? 'M' : r < 0.86 ? 'O' : 'L';
    if (k === 'P' && P.pow >= 3 && Math.random() < 0.5) k = 'S';
  }
  IT.push({ k, x: clamp(x, 20, W - 20), y: clamp(y, 40, H - 30), t: 0, vx: -22 });
}

// ---------------- effects ----------------
function boom(x, y, size) {
  const n = 4 + Math.round(size * 3), puffs = [];
  for (let i = 0; i < n; i++) puffs.push({ dx: rnd(-7, 7), dy: rnd(-6, 6), r: rnd(3, 6), d: i === 0 ? 0 : rnd(0, 0.18) });
  FX.push({ x, y, size, t: 0, dur: 0.55 + size * 0.15, puffs });
  for (let i = 0; i < 6 + size * 6; i++) { const a = rnd(0, TAU), s = rnd(40, 160) * (0.6 + size * 0.3); PT.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.25, 0.6), col: pick(['#ffd23a', '#ff8a1e', '#fff3a0']), sz: 1, grav: 60 }); }
  for (let i = 0; i < 3 + size * 3; i++) { const a = rnd(0, TAU), s = rnd(30, 90); PT.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: rnd(0.5, 1.0), col: pick(['#62687e', '#3b3f52', '#8e94a8']), sz: 2, grav: 200 }); }
}
function sparks(x, y, col, n) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(30, 110); PT.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.1, 0.3), col, sz: 1, grav: 0 }); } }
function floatText(x, y, s, col) { TXT.push({ x: clamp(x, textW(s) / 2 + 4, W - textW(s) / 2 - 4), y, s, col, t: 0 }); }

// ---------------- player ----------------
function updatePlayer(dt) {
  const p = P; p.t += dt;
  if (p.dead) {
    p.deadT -= dt;
    if (p.deadT <= 0) {
      if (G.credits <= 0) { G.phase = 'gameover'; G.phaseT = 0; Sfx.playSong('over'); return; }
      G.credits--; p.dead = false; p.x = -40; p.y = H / 2; p.enterT = 1.2; p.inv = 3.5; p.life = MAX_LIFE; p.stock = Math.max(p.stock, 1);
      floatText(W / 2, H / 2 - 30, 'CREDIT USED - ' + String(G.credits).padStart(2, '0') + ' LEFT', '#ffd23a');
    }
    return;
  }
  p.inv -= dt;
  if (p.enterT > 0) { p.enterT -= dt; p.x = lerp(p.x, 80, dt * 4); input.mdx = input.mdy = 0; }
  else if (G.phase === 'warp') {
    input.mdx = input.mdy = 0;
    p.y = lerp(p.y, H / 2, dt * 3);
    p.x += (G.phaseT < 0.25 ? -40 : 60 + 900 * G.phaseT * G.phaseT) * dt;
  } else {
    const sens = [0.9, 1.15, 1.4, 1.7][Opt.sens] || 1.4;
    let mx = input.mdx * sens, my = input.mdy * sens; input.mdx = input.mdy = 0;
    const ks = 170 * dt;
    if (input.keys.ArrowLeft || input.keys.KeyA) mx -= ks;
    if (input.keys.ArrowRight || input.keys.KeyD) mx += ks;
    if (input.keys.ArrowUp || input.keys.KeyW) my -= ks;
    if (input.keys.ArrowDown || input.keys.KeyS) my += ks;
    p.x = clamp(p.x + mx, 28, W - 30); p.y = clamp(p.y + my, 34, H - 28);
  }
  p.hist.unshift([p.x, p.y]); if (p.hist.length > 40) p.hist.pop();
  // weapon swap / special
  if (input.bpress.swap || kpress('KeyX', 'KeyQ')) { p.wpn = (p.wpn + 1) % 3; Sfx.swap(); floatText(p.x, p.y - 18, WPN[p.wpn].name, WPN[p.wpn].col); }
  if (input.bpress.sp || kpress('KeyC', 'Space', 'KeyE')) useSpecial();
  // main fire (auto)
  p.cd -= dt;
  if (p.cd <= 0 && p.enterT <= 0 && G.phase !== 'warp') firePlayer();
  // options
  const want = p.options;
  for (let i = 0; i < want; i++) {
    const h = p.hist[Math.min(p.hist.length - 1, 10 + i * 10)] || [p.x, p.y];
    const tx = h[0] - 6, ty = h[1] + (i === 0 ? -20 : 20);
    if (!p.optPos[i]) p.optPos[i] = [tx, ty];
    p.optPos[i][0] = lerp(p.optPos[i][0], tx, dt * 10); p.optPos[i][1] = lerp(p.optPos[i][1], ty, dt * 10);
  }
  p.ocd -= dt;
  if (want && p.ocd <= 0 && G.phase !== 'warp') {
    p.ocd = 0.16;
    for (let i = 0; i < want; i++) {
      const o = p.optPos[i];
      if (p.wpn === 2) PB.push({ k: 'seek', x: o[0] + 5, y: o[1], vx: 300, vy: (i ? 40 : -40), dmg: 0.8, r: 3, spr: ART.seeker, homing: 7, life: 1.6 });
      else PB.push({ k: p.wpn === 0 ? 'fire' : 'lance', x: o[0] + 6, y: o[1], vx: 420, vy: 0, dmg: 0.9, r: 3, spr: p.wpn === 0 ? ART.fireball : ART.lance });
    }
  }
  // missiles helper
  if (p.missileT > 0) {
    p.missileT -= dt; p.mcd -= dt;
    if (p.mcd <= 0) {
      p.mcd = 0.75; Sfx.missile();
      PB.push({ k: 'missile', x: p.x - 4, y: p.y - 10, vx: 120, vy: -70, dmg: 3.5, r: 4, spr: ART.missile, homing: 4, accel: 500, life: 2.5, rot: true });
      PB.push({ k: 'missile', x: p.x - 4, y: p.y + 10, vx: 120, vy: 70, dmg: 3.5, r: 4, spr: ART.missile, homing: 4, accel: 500, life: 2.5, rot: true });
    }
  }
  // specials in progress
  if (p.beamT > 0) {
    p.beamT -= dt; G.shake = Math.max(G.shake, 0.08);
    const y0 = p.y - 13, y1 = p.y + 13, x0 = p.x + 20;
    for (const e of E.slice()) { const ex = e.hw || e.r, ey = e.hh || e.r; if (e.x + ex > x0 && e.y + ey > y0 && e.y - ey < y1) hurtEnemy(e, 100 * dt, true); }
    if (G.boss && G.boss.active && G.boss.hitBand(x0, y0, y1)) G.boss.damage(95 * dt, p.x + 60, p.y);
    for (let i = EB.length - 1; i >= 0; i--) { const b = EB[i]; if (b.x > x0 && b.y > y0 - 4 && b.y < y1 + 4) { EB.splice(i, 1); sparks(b.x, b.y, '#5fe3ff', 2); } }
    if (Math.random() < 0.5) sparks(rnd(x0, W), p.y + rnd(-10, 10), '#c4f8ff', 1);
  }
  if (p.swarmQ > 0) {
    p.swarmCd -= dt;
    while (p.swarmCd <= 0 && p.swarmQ > 0) {
      p.swarmCd += 0.035; p.swarmQ--;
      const a = rnd(-2.2, 2.2);
      PB.push({ k: 'missile', x: p.x, y: p.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, dmg: 7, r: 4, spr: ART.missile, homing: 6, accel: 600, life: 3, rot: true, big: 1 });
      if (p.swarmQ % 4 === 0) Sfx.missile();
    }
  }
  for (let i = p.novaQ.length - 1; i >= 0; i--) {
    const q = p.novaQ[i]; q.t -= dt;
    if (q.t <= 0) {
      p.novaQ.splice(i, 1);
      for (let k = 0; k < 28; k++) { const a = k / 28 * TAU + q.off; PB.push({ k: 'nova', x: p.x, y: p.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, dmg: 4, r: 5, spr: ART.fireball, pierce: true, hitSet: new Set(), life: 1.4 }); }
      boom(p.x + rnd(-10, 10), p.y + rnd(-10, 10), 1);
    }
  }
}
function firePlayer() {
  const p = P, lv = p.pow, nx = p.x + 26, ny = p.y + 1;
  Sfx.shot(p.wpn);
  if (p.wpn === 0) { // SPREAD: orange flaming fan
    const n = [3, 5, 7][lv - 1], spr = [0.13, 0.12, 0.1][lv - 1];
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spr; PB.push({ k: 'fire', x: nx, y: ny, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg: 1.15, r: 3, spr: ART.fireball }); }
    p.cd = 0.13;
  } else if (p.wpn === 1) { // BEAM: piercing blue lances
    const offs = [[0], [-4, 4], [-8, 0, 8]][lv - 1];
    for (const o of offs) PB.push({ k: 'lance', x: nx + (o === 0 ? 4 : 0), y: ny + o, vx: 560, vy: 0, dmg: 2.1, r: 3, spr: ART.lance, pierce: true, hitSet: new Set() });
    if (lv === 3) { p.arc = (p.arc || 0) + 1; if (p.arc % 3 === 0) { PB.push({ k: 'lance', x: nx, y: ny - 6, vx: 520, vy: -120, ay: 300, dmg: 2, r: 3, spr: ART.lance, pierce: true, hitSet: new Set() }); PB.push({ k: 'lance', x: nx, y: ny + 6, vx: 520, vy: 120, ay: -300, dmg: 2, r: 3, spr: ART.lance, pierce: true, hitSet: new Set() }); } }
    p.cd = 0.1;
  } else { // HOMING: seeking plasma
    const n = [2, 3, 4][lv - 1];
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.7; PB.push({ k: 'seek', x: nx - 6, y: ny, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, dmg: 1.45, r: 3, spr: ART.seeker, homing: 8, life: 2 }); }
    if (lv === 3) PB.push({ k: 'lance', x: nx, y: ny, vx: 560, vy: 0, dmg: 1.4, r: 3, spr: ART.lance });
    p.cd = 0.15;
  }
}
function useSpecial() {
  const p = P;
  if (p.stock <= 0 || p.dead || p.beamT > 0 || p.swarmQ > 0 || p.novaQ.length) return;
  p.stock--; if (p.stock < 3 && p.sp >= 100) p.sp = 0;
  p.inv = Math.max(p.inv, 2.2);
  G.flash = 0.35; G.flashCol = WPN[p.wpn].col; G.shake = 0.3;
  Sfx.special(); vibrate(60);
  G.banner = { a: WPN[p.wpn].sp, b: null, t: 1.4, small: true, col: WPN[p.wpn].col };
  // all specials clear nearby bullets
  for (const b of EB) { sparks(b.x, b.y, '#ffd23a', 1); addScore(10); }
  EB.length = 0;
  if (p.wpn === 0) {
    p.novaQ = [{ t: 0, off: 0 }, { t: 0.25, off: 0.11 }, { t: 0.5, off: 0.05 }, { t: 0.75, off: 0.16 }];
    for (const e of E.slice()) hurtEnemy(e, 30, true);
    if (G.boss && G.boss.active) G.boss.damage(110, G.boss.x, G.boss.y);
  } else if (p.wpn === 1) { p.beamT = 2.8; Sfx.laser(); }
  else { p.swarmQ = 36; p.swarmCd = 0; }
}
function hurtPlayer(amount) {
  const p = P;
  if (p.dead || p.inv > 0 || G.phase === 'clear' || G.phase === 'warp') return;
  G.mult = 1;
  if (p.shield > 0) {
    p.shield = Math.max(0, p.shield - 34); p.inv = 0.9; Sfx.shieldHit(); vibrate(30);
    sparks(p.x, p.y, '#5fe3ff', 14); return;
  }
  p.life -= (amount || D().dmg); p.inv = 1.6; G.shake = 0.3; G.flash = 0.15; G.flashCol = '#ff3030';
  Sfx.hurt(); vibrate(90);
  sparks(p.x, p.y, '#ffd23a', 12);
  if (p.life <= 0) {
    p.life = 0; p.dead = true; p.deadT = 2.0;
    boom(p.x, p.y, 2); for (let k = 0; k < 5; k++) later(k * 0.1, () => boom(p.x + rnd(-20, 20), p.y + rnd(-12, 12), 1));
    Sfx.boom(2); vibrate(300); G.shake = 0.6;
    p.pow = Math.max(1, p.pow - 1); p.options = 0; p.optPos = []; p.missileT = 0; p.shield = 0; p.beamT = 0; p.swarmQ = 0;
  }
}
function hurtEnemy(e, dmg, noSpark) {
  e.hp -= dmg; e.flash = 0.06;
  if (!noSpark) Sfx.hit();
  if (e.hp <= 0 && E.includes(e)) killEnemy(e);
}
function collectItem(it) {
  const p = P; Sfx.item(); addScore(500);
  let msg = '';
  switch (it.k) {
    case 'P': if (p.pow < 3) { p.pow++; msg = p.pow === 3 ? 'POWER MAX!' : 'POWER UP!'; Sfx.power(); } else { addScore(5000); msg = 'BONUS 5000'; } break;
    case 'S': p.shield = Math.min(100, p.shield + 50); msg = 'SHIELD +50%'; break;
    case 'M': p.missileT = 30; msg = 'MISSILE POD!'; break;
    case 'O': if (p.options < 2) { p.options++; msg = 'OPTION DRONE!'; } else { addScore(5000); msg = 'BONUS 5000'; } break;
    case 'L': p.life = Math.min(MAX_LIFE, p.life + 2); msg = 'LIFE REPAIR'; break;
  }
  floatText(it.x, it.y - 12, msg, ART.itemCol[it.k]);
}

// ---------------- bullets ----------------
function nearestTarget(x, y) {
  let best = null, bd = 1e12;
  for (const e of E) { if (e.x > W + 10 || e.x < -10) continue; const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
  if (G.boss && G.boss.active && !G.boss.dying) { const t = G.boss.target(); const d = dist2(x, y, t[0], t[1]); if (d < bd || !best) return { x: t[0], y: t[1], boss: true }; }
  return best;
}
function updatePB(dt) {
  for (let i = PB.length - 1; i >= 0; i--) {
    const b = PB[i];
    if (b.homing) {
      const tg = nearestTarget(b.x, b.y);
      if (tg) {
        const a = Math.atan2(b.vy, b.vx), ta = angTo(b.x, b.y, tg.x, tg.y);
        let da = ((ta - a + Math.PI * 3) % TAU) - Math.PI;
        const na = a + clamp(da, -b.homing * dt, b.homing * dt);
        let sp = Math.hypot(b.vx, b.vy); if (b.accel) sp = Math.min(420, sp + b.accel * dt);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      } else if (b.accel) { b.vx += b.accel * dt; }
      if (b.k === 'missile' && Math.random() < 0.7) PT.push({ x: b.x - b.vx * 0.02, y: b.y - b.vy * 0.02, vx: 0, vy: 0, life: 0.25, col: pick(['#ff8a1e', '#ffd23a', '#8e94a8']), sz: 2, grav: 0 });
    }
    if (b.ay) b.vy += b.ay * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life !== undefined && (b.life -= dt) <= 0) { PB.splice(i, 1); continue; }
    if (b.x > W + 30 || b.x < -30 || b.y < -30 || b.y > H + 30) { PB.splice(i, 1); continue; }
    let dead = false;
    for (let j = E.length - 1; j >= 0; j--) {
      const e = E[j];
      if (!enemyHit(e, b.x, b.y, b.r)) continue;
      if (b.hitSet) { if (b.hitSet.has(e)) continue; b.hitSet.add(e); }
      sparks(b.x, b.y, b.k === 'lance' ? '#c4f8ff' : '#ffd23a', 2);
      const ehp = e.hp;
      hurtEnemy(e, b.dmg);
      if (!b.pierce || (b.k === 'lance' && ehp > b.dmg * 2.5)) { dead = true; break; }
    }
    if (!dead && G.boss && G.boss.active && !G.boss.dying && G.boss.hit(b.x, b.y, b.r)) {
      G.boss.damage(b.dmg, b.x, b.y); sparks(b.x, b.y, '#ffd23a', 2); Sfx.hit();
      if (b.k === 'nova' && b.hitSet) { if (b.hitSet.has(G.boss)) { } else b.hitSet.add(G.boss); }
      dead = true;
      if (b.big || b.k === 'missile') boom(b.x, b.y, 0.5);
    }
    if (dead) PB.splice(i, 1);
  }
}
function drawPB() {
  for (const b of PB) {
    const s = b.spr;
    if (b.rot) {
      g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(Math.round(Math.atan2(b.vy, b.vx) / (Math.PI / 8)) * (Math.PI / 8));
      g.drawImage(s, -s.width / 2 | 0, -s.height / 2 | 0); g.restore();
      glow(b.x - b.vx * 0.03, b.y - b.vy * 0.03, '#ff8a1e', 5, 0.7);
    } else if (b.k === 'fire' || b.k === 'nova') {
      g.save(); g.translate(Math.round(b.x), Math.round(b.y)); if (b.vy || b.k === 'nova') g.rotate(Math.atan2(b.vy, b.vx));
      g.drawImage(s, -s.width + 3, -2); g.restore();
      glow(b.x, b.y, '#ff7a1a', 7, 0.55);
    } else if (b.k === 'lance') {
      g.drawImage(s, Math.round(b.x - s.width + 3), Math.round(b.y - 2));
      glow(b.x - 4, b.y, '#3fa8ff', 9, 0.6);
    } else {
      g.drawImage(s, Math.round(b.x - s.width / 2), Math.round(b.y - s.height / 2));
      glow(b.x, b.y, '#ff4fd8', 7, 0.7);
    }
  }
}
function updateEB(dt) {
  const px = P.x + 6, py = P.y;
  for (let i = EB.length - 1; i >= 0; i--) {
    const b = EB[i]; b.t += dt;
    if (b.homing && b.t < 2.5 && !P.dead) {
      const a = Math.atan2(b.vy, b.vx), ta = angTo(b.x, b.y, px, py);
      const da = ((ta - a + Math.PI * 3) % TAU) - Math.PI, na = a + clamp(da, -b.homing * dt, b.homing * dt);
      const sp = Math.min(160, Math.hypot(b.vx, b.vy) + 60 * dt);
      b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      if (Math.random() < 0.5) PT.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.2, col: '#ff8a1e', sz: 2, grav: 0 });
    }
    if (b.ay) b.vy += b.ay * dt;
    if (b.acc) { b.vx *= 1 + b.acc * dt; b.vy *= 1 + b.acc * dt; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if ((b.life !== undefined && (b.life -= dt) <= 0) || b.x < -20 || b.x > W + 40 || b.y < -30 || b.y > H + 30) { EB.splice(i, 1); continue; }
    if (!P.dead && P.inv <= 0) {
      const rr = b.r + 2.5;
      if (dist2(b.x, b.y, px, py) < rr * rr) { EB.splice(i, 1); hurtPlayer(); continue; }
    }
  }
}
function drawEB() {
  for (const b of EB) {
    const s = b.spr;
    if (b.rot) {
      g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(Math.round(Math.atan2(b.vy, b.vx) / (Math.PI / 8)) * (Math.PI / 8) + Math.PI);
      g.drawImage(s, -s.width / 2 | 0, -s.height / 2 | 0); g.restore();
    } else if (s === ART.ebFlame) {
      g.drawImage(s, Math.round(b.x - 2), Math.round(b.y - 2));
      glow(b.x + 2, b.y, '#ff7a1a', 7, 0.6);
    } else {
      const gc = s === ART.ebYellow ? '#ffd23a' : s === ART.ebOrange ? '#ff8a1e' : s === ART.ebViolet ? '#a040ff' : s === ART.ebCyan ? '#3fb8ff' : '#ff4fd8';
      glow(b.x, b.y, gc, s.width + 3, 0.7);
      g.drawImage(s, Math.round(b.x - s.width / 2), Math.round(b.y - s.height / 2));
    }
  }
}

// ---------------- main update ----------------
function updateGame(dt) {
  if (G.paused) return;
  G.t += dt; G.phaseT += dt;
  G.scroll += dt * 34;
  if (G.shake > 0) G.shake -= dt;
  if (G.flash > 0) G.flash -= dt;
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.multT > 0) G.multT -= dt; else G.mult = Math.max(1, G.mult - dt * 0.6);

  if (G.phase === 'gameover') { updateFx(dt); return; }

  // pending spawns
  for (let i = G.pend.length - 1; i >= 0; i--) { const q = G.pend[i]; q.t -= dt; if (q.t <= 0) { G.pend.splice(i, 1); q.fn(); } }

  if (G.phase === 'intro') { if (G.phaseT > 2.5) { G.phase = 'play'; G.phaseT = 0; G.t = 0; } }
  else if (G.phase === 'play') {
    while (G.si < G.script.length && G.script[G.si].t <= G.t) { const ev = G.script[G.si++]; WAVES[ev.w](ev.y, ev.s); }
    if (G.t < 86 && (G.fill = (G.fill || 2) - dt) <= 0) {
      G.fill = D().fill * rnd(0.7, 1.3);
      if (E.length < D().cap && !E.some(e => e.hw && e.type !== 'boat' && e.type !== 'tank')) {
        const k = pick(STAGES[G.stage].fill), y = rnd(50, H - 50);
        if (k === 'gnat') for (let i = 0; i < 4; i++) later(i * 0.11, () => spawn('gnat', W + 8, y, {}));
        else if (k === 'manta') spawn('manta', W - rnd(20, 120), Math.random() < 0.5 ? -14 : H + 14, {});
        else spawn(k, W + 14, y, {});
      }
    }
    if (G.si >= G.script.length && G.t > 88 && (E.length === 0 || G.t > 98)) { G.phase = 'warning'; G.phaseT = 0; Sfx.warning(); Sfx.stopMusic(); }
  } else if (G.phase === 'warning') {
    if (G.phaseT > 3.2) { G.phase = 'boss'; G.phaseT = 0; G.boss = G.bossPre || createBoss(G.stage); G.bossPre = null; Sfx.playSong('boss'); }
  } else if (G.phase === 'boss') {
    if (G.boss.gone) { G.phase = 'clear'; G.phaseT = 0; startClear(); }
  } else if (G.phase === 'clear') {
    const ci = G.clearInfo, t = G.phaseT - 1.6;
    if (t > 0) {
      const skip = t > 0.3 && (input.taps.length || kpress('Enter', 'Space', 'KeyZ'));
      if (skip) { if (ci.prog < 1) ci.prog = 1; else startWarp(); }
      ci.prog = Math.max(ci.prog, clamp(t / 2.2, 0, 1));
      if (ci.prog < 1 && (G.tick = (G.tick || 0) - dt) <= 0) { G.tick = 0.06; Sfx.tick(); }
      if (ci.prog >= 1 && !ci.added) { G.score += ci.total; ci.added = true; Sfx.power(); updateHigh(); ci.doneT = t; }
      if (ci.added && t - ci.doneT > 4) startWarp();
    }
  } else if (G.phase === 'warp') {
    if (G.phaseT > 1.2 && !G.leaving) { G.leaving = true; App.transition(nextStage, G.stage < STAGES.length - 1 ? 'STAGE ' + String(G.stage + 2).padStart(2, '0') : ''); }
  }

  updatePlayer(dt);
  if (G.phase === 'gameover') return;
  for (let i = E.length - 1; i >= 0; i--) {
    const e = E[i]; updateEnemy(e, dt);
    if (E[i] !== e) continue;
    if (e.x < -60 || e.x > W + 140 || e.y < -60 || e.y > H + 60) { if (e.t > 1) E.splice(i, 1); continue; }
    if (!P.dead && P.inv <= 0 && enemyHit(e, P.x + 4, P.y, 5)) { hurtPlayer(); hurtEnemy(e, 6); }
  }
  if (G.boss) {
    G.boss.update(dt);
    if (G.boss.active && !G.boss.dying && !P.dead && P.inv <= 0 && G.boss.hit(P.x + 4, P.y, 5)) hurtPlayer();
  }
  updatePB(dt); updateEB(dt);
  // items
  for (let i = IT.length - 1; i >= 0; i--) {
    const it = IT[i]; it.t += dt; it.x += it.vx * dt; it.y += Math.sin(it.t * 3) * 0.4;
    if (it.t > 14 || it.x < -20) { IT.splice(i, 1); continue; }
    if (!P.dead && dist2(it.x, it.y, P.x + 4, P.y) < 18 * 18) { IT.splice(i, 1); collectItem(it); }
  }
  updateFx(dt);
}
function updateFx(dt) {
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; f.x -= 20 * dt; if (f.t > f.dur) FX.splice(i, 1); }
  for (let i = PT.length - 1; i >= 0; i--) { const p = PT[i]; p.life -= dt; if (p.life <= 0) { PT.splice(i, 1); continue; } p.vy += (p.grav || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (let i = TXT.length - 1; i >= 0; i--) { const t = TXT[i]; t.t += dt; t.y -= 14 * dt; if (t.t > 1.4) TXT.splice(i, 1); }
  if (PT.length > 500) PT.splice(0, PT.length - 500);
}
function startClear() {
  const lifeB = P.life * 5000, shieldB = Math.round(P.shield) * 100, bossB = 100000 * (G.stage + 1);
  G.clearInfo = { bossB, lifeB, shieldB, total: bossB + lifeB + shieldB, added: false, prog: 0, doneT: 0 };
  Sfx.playSong('clear');
  EB.length = 0;
}
function startWarp() {
  if (G.phase !== 'clear') return;
  if (!G.clearInfo.added) { G.score += G.clearInfo.total; G.clearInfo.added = true; updateHigh(); }
  G.phase = 'warp'; G.phaseT = 0; Sfx.special(); vibrate(40);
}
function nextStage() {
  if (!G.clearInfo.added) { G.score += G.clearInfo.total; G.clearInfo.added = true; }
  updateHigh();
  const carry = { score: G.score, pow: P.pow, wpn: P.wpn, credits: G.credits, sp: P.sp, stock: P.stock };
  const keep = { options: P.options, shield: P.shield, missileT: P.missileT, life: P.life };
  if (G.stage >= STAGES.length - 1) { Store.set('save', null); App.goEnding(G.score); return; }
  newRun(G.stage + 1, carry);
  Object.assign(P, keep);
}
function updateHigh() { const hi = Store.get('high', 3500000); if (G && G.score > hi) Store.set('high', G.score); }

// ---------------- drawing ----------------
function drawPlayer() {
  const p = P;
  if (p.dead) return;
  const blink = p.inv > 0 && (p.t * 20 | 0) % 2 === 0;
  const s = ART.player, x = Math.round(p.x - 27), y = Math.round(p.y - 11);
  // thrusters (blue main + orange small), like the reference
  flame(x + 1, y + 9, 22, 5, '#2a8cff', '#d8f6ff', -1, p.t);
  flame(x + 1, y + 17, 18, 4, '#2a8cff', '#d8f6ff', -1, p.t + 1);
  flame(x + 7, y + 14, 9, 3, '#ff7a1a', '#ffe08a', -1, p.t + 2);
  if (!blink) g.drawImage(s, x, y); else g.drawImage(ART.playerFlash, x, y);
  glow(x + 30, y + 10, '#5fe3ff', 6, 0.5);
  // options
  for (let i = 0; i < p.options; i++) {
    const o = p.optPos[i]; if (!o) continue;
    glow(o[0], o[1], '#3dff8a', 10, 0.6);
    g.drawImage(ART.optionOrb, Math.round(o[0] - 6), Math.round(o[1] - 6));
  }
  // missile pods
  if (p.missileT > 0) { g.fillStyle = '#c4c9d8'; g.fillRect(x + 14, y + 4, 8, 2); g.fillRect(x + 14, y + 18, 8, 2); g.fillStyle = '#e0322e'; g.fillRect(x + 22, y + 4, 2, 2); g.fillRect(x + 22, y + 18, 2, 2); }
  // shield bubble
  if (p.shield > 0) {
    const a = 0.25 + 0.15 * Math.sin(p.t * 6);
    g.strokeStyle = 'rgba(95,227,255,' + (a + 0.25).toFixed(2) + ')'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, 32, 17, 0, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(95,227,255,' + (a * 0.25).toFixed(2) + ')'; g.fill();
  }
  // hyper cannon
  if (p.beamT > 0) {
    const x0 = p.x + 22, th = 10 + Math.sin(p.t * 40) * 2 + Math.min(1, p.beamT) * 4;
    glow(x0, p.y, '#3fe8ff', 30, 0.9);
    const gr = g.createLinearGradient(0, p.y - th, 0, p.y + th);
    gr.addColorStop(0, 'rgba(30,120,255,0)'); gr.addColorStop(0.25, 'rgba(60,180,255,0.8)'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.75, 'rgba(60,180,255,0.8)'); gr.addColorStop(1, 'rgba(30,120,255,0)');
    g.fillStyle = gr; g.fillRect(x0 | 0, Math.round(p.y - th), W - x0 + 2 | 0, Math.round(th * 2));
    g.fillStyle = '#ffffff'; g.fillRect(x0 | 0, Math.round(p.y - 2), W, 4);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(200,250,255,0.8)'; g.fillRect(((x0 + (p.t * 600 + i * 90) % (W - x0)) | 0), Math.round(p.y + Math.sin(p.t * 30 + i) * th * 0.7), 10, 1); }
  }
}
function drawItems() {
  for (const it of IT) {
    if (it.t > 11 && (it.t * 10 | 0) % 2) continue;
    glow(it.x, it.y, ART.itemCol[it.k], 14, 0.55 + 0.25 * Math.sin(it.t * 8));
    g.drawImage(ART.items[it.k], Math.round(it.x - 9), Math.round(it.y - 7));
  }
}
function drawFx() {
  for (const f of FX) drawExplosion(f);
  for (const p of PT) {
    if (p.muz) { glow(p.x, p.y, '#ffd23a', 12, 0.9); g.fillStyle = p.col; g.fillRect(Math.round(p.x) - 5, Math.round(p.y), 9, 1); g.fillRect(Math.round(p.x), Math.round(p.y) - 3, 1, 7); g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3); continue; }
    g.fillStyle = p.col; g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
  }
  for (const t of TXT) { if (t.t > 1 && (t.t * 16 | 0) % 2) continue; text(t.s, t.x, t.y, t.col, 1, 1); }
}
function drawGame(dt) {
  let sx = 0, sy = 0;
  if (G.shake > 0 && !G.paused) { sx = rndi(-2, 2); sy = rndi(-2, 2); }
  g.save(); g.translate(sx, sy);
  drawBg(G.bg, G.scroll, G.t, G.paused ? 0 : dt);
  if (G.boss) G.boss.draw();
  for (const e of E) drawEnemy(e);
  drawItems();
  drawPB();
  drawPlayer();
  drawEB();
  drawFx();
  if (G.boss && G.boss.drawTop) G.boss.drawTop();
  drawFg(G.bg, G.t, G.paused ? 0 : dt);
  g.restore();
  if (G.flash > 0) { g.globalAlpha = Math.min(0.6, G.flash * 1.8); g.fillStyle = G.flashCol; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  drawHUD();
  drawOverlays();
  drawTouchUI();
}

// ---------------- HUD (styled after the reference screenshots) ----------------
function hudBars() {
  // top bar with angled center tab
  g.fillStyle = 'rgba(8,9,18,0.9)';
  g.fillRect(0, 0, W, 21);
  const cx = W / 2;
  poly(g, [[0, 21], [0, 31], [W * 0.27, 31], [W * 0.29, 21]], 'rgba(8,9,18,0.9)');
  poly(g, [[cx - 78, 21], [cx - 70, 31], [cx + 70, 31], [cx + 78, 21]], 'rgba(8,9,18,0.9)');
  poly(g, [[W, 21], [W, 31], [W * 0.77, 31], [W * 0.75, 21]], 'rgba(8,9,18,0.9)');
  g.fillStyle = 'rgba(60,70,110,0.5)'; g.fillRect(0, 0, W, 1);
  // bottom bar
  g.fillStyle = 'rgba(8,9,18,0.92)'; g.fillRect(0, H - 15, W, 15);
  g.fillStyle = 'rgba(60,70,110,0.5)'; g.fillRect(0, H - 15, W, 1);
}
function drawHUD() {
  hudBars();
  const p = P;
  // left
  text('1UP', 6, 4, '#5fd8ff', 1, 0);
  scoreText(G.score, 30, 4, '#ffffff', '#5a6070');
  text('LIFE:', 6, 15, '#ffffff', 1, 0);
  for (let i = 0; i < MAX_LIFE; i++) {
    const x = 37 + i * 6;
    if (i < p.life) { g.fillStyle = '#ffd23a'; g.fillRect(x, 15, 5, 7); g.fillStyle = '#fff3a0'; g.fillRect(x, 15, 5, 1); }
    else { g.fillStyle = '#3a3f50'; g.fillRect(x, 15, 5, 7); g.fillStyle = '#12131c'; g.fillRect(x + 1, 16, 3, 5); }
  }
  // center
  const cx = W / 2, hi = Math.max(Store.get('high', 3500000), G.score);
  text('HIGH', cx - 52, 4, '#ffd23a', 1, 0);
  scoreText(hi, cx - 24, 4, '#ffffff', '#5a6070');
  text('SPECIAL:', cx - 52, 15, '#ffffff', 1, 0);
  for (let i = 0; i < 3; i++) g.drawImage(i < p.stock ? ART.starOn : ART.starOff, cx - 3 + i * 9, 15);
  // charge bar
  g.fillStyle = '#20232f'; g.fillRect(cx + 26, 17, 28, 4);
  const f = p.stock >= 3 ? 1 : p.sp / 100;
  g.fillStyle = p.stock >= 3 ? ((G.t * 6 | 0) % 2 ? '#ffd23a' : '#fff3a0') : WPN[p.wpn].col; g.fillRect(cx + 26, 17, Math.round(28 * f), 4);
  // right
  const st = 'STAGE ' + String(G.stage + 1).padStart(2, '0') + ' - ' + STAGES[G.stage].name;
  text(st, W - 6, 4, '#ffffff', 1, 2);
  text('SHIELD: ' + Math.round(p.shield) + '%', W - 6, 15, '#ffffff', 1, 2);
  if (p.shield > 0) { const w = textW(Math.round(p.shield) + '%'); text(Math.round(p.shield) + '%', W - 6, 15, '#5fe3ff', 1, 2); }
  // bottom
  const by = H - 11, short = W < 560;
  let x = 6;
  x += text('PWR: ', x, by, '#ffffff', 1, 0) + 1;
  text(p.pow === 3 ? 'LV.MAX' : 'LV.' + p.pow, x, by, '#ffd23a', 1, 0);
  x = short ? 70 : 86;
  x += text(short ? 'SHOT: ' : 'WEAPON: ', x, by, '#ffffff', 1, 0) + 1;
  text(WPN[p.wpn].name, x, by, WPN[p.wpn].col, 1, 0);
  x += 46;
  const sub = p.missileT > 0 ? 'MISSILE' : p.options > 0 ? 'OPTION x' + p.options : 'NONE';
  x += text(short ? 'SUB: ' : 'SUB-WEAPON: ', x, by, '#ffffff', 1, 0) + 1;
  text(sub, x, by, p.missileT > 0 ? '#e8e8f0' : p.options ? '#3dff8a' : '#646a7e', 1, 0);
  const mult = 'x' + G.mult.toFixed(1);
  const mx = W - 6;
  text(mult, mx, by, '#ffd23a', 1, 2);
  const ml = short ? 'MULT: ' : 'SCORE MULTIPLIER: ';
  text(ml, mx - textW(mult) - 1, by, '#ffffff', 1, 2);
  const cr = 'CREDIT ' + String(G.credits).padStart(2, '0');
  text(cr, mx - textW(mult) - textW(ml) - 14, by, '#ffffff', 1, 2);
  // boss HP
  if (G.boss && G.boss.active && !G.boss.gone) {
    const bw = Math.min(260, W - 160), bx = Math.round(W / 2 - bw / 2), byy = 36;
    text(G.boss.name, bx, byy, '#ff4fd8', 1, 0);
    g.fillStyle = '#0b0c15'; g.fillRect(bx - 1, byy + 9, bw + 2, 6);
    g.fillStyle = '#3a1020'; g.fillRect(bx, byy + 10, bw, 4);
    const fr = Math.max(0, G.boss.hp / G.boss.maxhp);
    g.fillStyle = fr < 0.3 ? ((G.t * 8 | 0) % 2 ? '#ff3030' : '#ff8a1e') : '#ff4fd8'; g.fillRect(bx, byy + 10, Math.round(bw * fr), 4);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(bx, byy + 10, Math.round(bw * fr), 1);
  }
}
function drawOverlays() {
  const cx = W / 2;
  if (G.banner) {
    const b = G.banner, a = Math.min(1, b.t * 2);
    g.globalAlpha = a;
    if (b.small) { text(b.a, cx, 60, b.col || '#ffd23a', 2, 1); }
    else {
      g.fillStyle = 'rgba(8,9,18,0.7)'; g.fillRect(0, H / 2 - 30, W, 56);
      g.fillStyle = '#ff4fd8'; g.fillRect(0, H / 2 - 30, W, 1); g.fillRect(0, H / 2 + 25, W, 1);
      text(b.a, cx, H / 2 - 22, '#5fd8ff', 3, 1);
      if (b.b) text(b.b, cx, H / 2 + 6, '#ffd23a', 2, 1);
    }
    g.globalAlpha = 1;
  }
  if (G.phase === 'warning') {
    const on = (G.phaseT * 3 | 0) % 2 === 0;
    g.fillStyle = 'rgba(120,0,20,' + (on ? 0.35 : 0.15) + ')'; g.fillRect(0, H / 2 - 26, W, 50);
    for (let x = -20 + (G.phaseT * 60 % 20); x < W; x += 20) { poly(g, [[x, H / 2 - 26], [x + 8, H / 2 - 26], [x + 2, H / 2 - 20], [x - 6, H / 2 - 20]], '#ffd23a'); poly(g, [[x, H / 2 + 18], [x + 8, H / 2 + 18], [x + 2, H / 2 + 24], [x - 6, H / 2 + 24]], '#ffd23a'); }
    if (on) text('WARNING!!', cx, H / 2 - 12, '#ff3030', 3, 1);
    text('A HUGE ENEMY IS APPROACHING', cx, H / 2 + 10 - 2, '#ffffff', 1, 1);
  }
  if ((G.phase === 'clear' && G.phaseT > 1.6) || G.phase === 'warp') {
    const ci = G.clearInfo, t = G.phase === 'warp' ? 99 : G.phaseT - 1.6;
    const slide = G.phase === 'warp' ? -G.phaseT * 400 : Math.round((1 - Math.min(1, t * 4)) * -120);
    const px = cx - 150 + slide;
    g.fillStyle = 'rgba(8,9,18,0.82)'; g.fillRect(px, 58, 300, 140);
    g.fillStyle = '#ff4fd8'; g.fillRect(px, 58, 300, 1); g.fillStyle = '#3fe8ff'; g.fillRect(px, 197, 300, 1);
    text('STAGE ' + String(G.stage + 1).padStart(2, '0') + ' CLEAR!', px + 150, 68, '#ffd23a', 2, 1);
    const rows = [['BOSS BONUS', ci.bossB], ['LIFE BONUS', ci.lifeB], ['SHIELD BONUS', ci.shieldB], ['TOTAL', ci.total]];
    rows.forEach((r, i) => {
      const k = clamp(ci.prog * 4 - i, 0, 1);
      if (ci.prog * 4 < i) return;
      text(r[0], px + 30, 96 + i * 16, i === 3 ? '#5fd8ff' : '#ffffff', 1, 0);
      text(fmtScore(r[1] * k), px + 270, 96 + i * 16, i === 3 ? '#ffd23a' : '#ffffff', 1, 2);
    });
    if (ci.added) {
      if (G.stage < 4) text('NEXT: ' + STAGES[G.stage + 1].name, px + 150, 164, '#ff4fd8', 1, 1);
      if (G.phase === 'clear' && (G.t * 2.5 | 0) % 2) text('TOQUE PARA CONTINUAR', px + 150, 180, '#ffffff', 1, 1);
    }
  }
  if (G.phase === 'warp') { // speed lines
    g.globalAlpha = Math.min(1, G.phaseT * 2);
    for (let i = 0; i < 26; i++) {
      const y = (i * 41 + 13) % (H - 50) + 30, l = 30 + (i * 17) % 60, x = (W - ((G.phaseT * 1400 + i * 97) % (W + l)));
      g.fillStyle = i % 3 ? 'rgba(160,220,255,0.7)' : 'rgba(255,79,216,0.7)'; g.fillRect(x | 0, y, l, 1);
    }
    g.globalAlpha = 1;
  }
  if (G.phase === 'gameover') {
    g.fillStyle = 'rgba(0,0,0,' + Math.min(0.7, G.phaseT) + ')'; g.fillRect(0, 0, W, H);
    text('GAME OVER', cx, 80, '#ff3030', 4, 1);
    text('SCORE ' + fmtScore(G.score), cx, 120, '#ffffff', 1, 1);
    if (G.phaseT > 1) Menu.drawList(App.overMenu, cx, 150);
  }
}
function drawTouchUI() {
  input.btns = [];
  if (G.phase === 'gameover') return;
  const pb = { id: 'pause', x: W - 14, y: 42, r: 9 };
  input.btns.push(pb);
  g.fillStyle = 'rgba(8,9,18,0.6)'; ell(g, pb.x, pb.y, 9, 9, 'rgba(8,9,18,0.6)');
  g.fillStyle = '#c4c9d8'; g.fillRect(pb.x - 3, pb.y - 4, 2, 8); g.fillRect(pb.x + 1, pb.y - 4, 2, 8);
  if (G.paused) return;
  const sp = { id: 'sp', x: W - 30, y: H - 44, r: 19 }, sw = { id: 'swap', x: W - 74, y: H - 32, r: 14 };
  input.btns.push(sp, sw);
  const ready = P.stock > 0;
  const pulse = ready ? 0.5 + 0.3 * Math.sin(G.t * 6) : 0.25;
  ell(g, sp.x, sp.y, sp.r, sp.r, 'rgba(8,9,18,0.45)');
  g.strokeStyle = ready ? rgba('#ffd23a', pulse + 0.2) : 'rgba(150,150,170,0.4)'; g.lineWidth = 2;
  g.beginPath(); g.arc(sp.x, sp.y, sp.r - 1, 0, TAU); g.stroke();
  if (ready) glow(sp.x, sp.y, '#ffd23a', 22, pulse * 0.5);
  text('SP', sp.x, sp.y - 6, ready ? '#ffd23a' : '#8e94a8', 1, 1);
  text('x' + P.stock, sp.x, sp.y + 2, ready ? '#ffffff' : '#646a7e', 1, 1);
  ell(g, sw.x, sw.y, sw.r, sw.r, 'rgba(8,9,18,0.45)');
  g.strokeStyle = rgba(WPN[P.wpn].col, 0.7); g.beginPath(); g.arc(sw.x, sw.y, sw.r - 1, 0, TAU); g.stroke();
  // small icon of the next weapon slot
  text('SHOT', sw.x, sw.y - 3, WPN[P.wpn].col, 1, 1);
  g.lineWidth = 1;
}
