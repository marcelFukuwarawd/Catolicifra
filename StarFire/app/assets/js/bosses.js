'use strict';
// ============ bosses ============
function every(b, k, iv, dt) { b.tm[k] = (b.tm[k] === undefined ? 0 : b.tm[k]) - dt; if (b.tm[k] <= 0) { b.tm[k] += iv / D().fire; return true; } return false; }

class Boss {
  constructor(o) {
    Object.assign(this, o);
    this.cw = this.body.width; this.ch = this.body.height;
    this.kx = this.cw / (this.ow || this.cw); this.ky = this.ch / (this.oh || this.ch);
    this.bodyF = tintOf(this.body, '#ffffff');
    this.maxhp = Math.round(this.maxhp * D().hp);
    this.hp = this.maxhp; this.x = W + this.cw / 2 + 10; this.y = H / 2 + 8;
    this.tx = W - this.cw / 2 - 12; this.ty = H / 2 + 8;
    this.active = false; this.t = 0; this.pt = 0; this.pi = 0; this.flash = 0; this.tm = {}; this.cnt = 0;
    this.lasers = []; this.muz = []; this.rage = false; this.dying = false; this.gone = false; this.dieT = 0;
    this.vy = 0;
    this.turrets = (o.turrets || []).map(t => Object.assign({ ang: Math.PI, cd: rnd(0.8, 1.8), len: 6, iv: 1.5, n: 1, spd: 140 }, t)); // guns are part of the sheet sprite
  }
  at(gx, gy) { return [this.x - this.cw / 2 + gx * this.kx, this.y - this.ch / 2 + gy * this.ky]; }
  muzzle(x, y, col) { this.muz.push({ x: x - this.x, y: y - this.y, t: 0.09, col: col || '#ffd23a' }); }
  target() { const t = this.core || [this.cw / 2, this.ch / 2]; return this.at(t[0], t[1]); }
  hit(x, y, r) {
    for (const bx of this.boxes) {
      const [x0, y0] = this.at(bx[0], bx[1]), [x1, y1] = this.at(bx[2], bx[3]);
      if (x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1) return true;
    }
    return false;
  }
  hitBand(xmin, y0, y1) {
    for (const bx of this.boxes) { const [a, b] = this.at(bx[0], bx[1]), [c, d] = this.at(bx[2], bx[3]); if (c > xmin && d > y0 && b < y1) return true; }
    return false;
  }
  damage(d, x, y) {
    if (!this.active || this.dying) return;
    this.hp -= d; this.flash = 0.05;
    if (!this.rage && this.hp < this.maxhp * 0.5) {
      this.rage = true; this.pi = 0; this.pt = 0; this.tm = {};
      G.banner = { a: 'DANGER! ' + this.name + ' ENRAGED', b: null, t: 1.6, small: true, col: '#ff3030' };
      boom(x, y, 1.5); Sfx.boom(1); G.shake = 0.3;
      for (let k = 0; k < 2; k++) dropItem(this.x - 40, this.y + (k ? 20 : -20), k ? 'S' : null);
    }
    if (this.hp <= 0) {
      this.hp = 0; this.dying = true; this.dieT = 3.2; this.lasers = [];
      for (const b of EB) sparks(b.x, b.y, '#ffd23a', 1);
      EB.length = 0; addScore(50000 * (G.stage + 1)); Sfx.stopMusic(); vibrate(200);
    }
  }
  tfire(t, opts) { // fire from a turret muzzle
    const [tx, ty] = this.at(t.gx, t.gy), [mx, my] = muzzleOf(tx, ty, t.ang, t.len);
    opts = opts || {};
    fan(mx, my, opts.n || t.n, opts.spread || 0.16, opts.spd || t.spd, t.ang, opts.spr || t.spr || ART.ebYellow);
    this.muzzle(mx, my);
  }
  update(dt) {
    if (this.gone) return;
    this.t += dt; this.flash -= dt;
    for (let i = this.muz.length - 1; i >= 0; i--) if ((this.muz[i].t -= dt) <= 0) this.muz.splice(i, 1);
    if (this.dying) {
      this.dieT -= dt; G.shake = 0.2; this.y += 6 * dt; this.x += 4 * dt;
      if (Math.random() < dt * 12) { boom(this.x + rnd(-this.cw / 2, this.cw / 2), this.y + rnd(-this.ch / 2, this.ch / 2), rnd(0.8, 1.6)); Sfx.boom(1); }
      if (this.dieT <= 0) {
        this.gone = true; this.active = false; G.flash = 0.6; G.flashCol = '#ffffff'; G.shake = 0.8;
        for (let k = 0; k < 8; k++) later(k * 0.08, () => boom(this.x + rnd(-this.cw / 2, this.cw / 2), this.y + rnd(-this.ch / 2, this.ch / 2), 2));
        boom(this.x, this.y, 3); Sfx.boom(2); vibrate(400);
        for (let k = 0; k < 3; k++) dropItem(this.x - 30 - k * 20, this.y - 20 + k * 20, pick(['P', 'S', 'L']));
      }
      return;
    }
    for (const t of this.turrets) { const [tx, ty] = this.at(t.gx, t.gy); aimTurret(t, 'ang', tx, ty - 2, dt, this.rage ? 3 : 2, t.lim); }
    if (!this.active) {
      this.x = lerp(this.x, this.tx, dt * 1.1);
      if (Math.abs(this.x - this.tx) < 4) this.active = true;
      return;
    }
    if (this.move) this.move(dt); else this.defaultMove(dt);
    // turrets keep a steady stream of aimed shots
    for (const t of this.turrets) {
      if ((t.cd -= dt) <= 0) { t.cd = t.iv * (this.rage ? 0.65 : 1) / D().fire; if (!P.dead) this.tfire(t); }
    }
    const pats = this.rage ? this.pats2 : this.pats;
    const p = pats[this.pi % pats.length];
    this.pt += dt;
    p.fn(this, this.pt, dt);
    if (this.pt >= p.dur) { this.pt = 0; this.pi++; this.tm = {}; this.cnt = 0; }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const L = this.lasers[i];
      if (L.warn > 0) { L.warn -= dt; if (L.warn <= 0) { Sfx.laser(); G.shake = 0.3; } continue; }
      L.on -= dt; if (L.on <= 0) { this.lasers.splice(i, 1); continue; }
      const [lx, ly] = this.at(L.gx, L.gy);
      const yy = ly + (L.sweep ? Math.sin((L.dur - L.on) * L.sweep) * L.amp : 0); L.cy = yy;
      if (!P.dead && P.x < lx && Math.abs(P.y - yy) < L.h / 2 + 2) hurtPlayer();
    }
  }
  defaultMove(dt) {
    const ty = clamp(P.dead ? H / 2 : P.y, 40 + this.ch / 2, H - 20 - this.ch / 2);
    this.ty = lerp(this.ty, ty, dt * 0.6);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 1.2) * 8, dt * 1.5);
    this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.5) * 12, dt * 1.5);
  }
  draw() {
    if (this.gone) return;
    let dx = 0; if (this.dying) dx = rndi(-2, 2);
    const x = Math.round(this.x - this.cw / 2 + dx), y = Math.round(this.y - this.ch / 2);
    const bob = Math.round(Math.sin(this.t * 3) * 1.5);
    g.drawImage(this.body, x, y + bob);
    if (this.flash > 0 && (G.t * 30 | 0) % 4 === 0) { g.globalAlpha = 0.3; g.drawImage(this.bodyF, x, y + bob); g.globalAlpha = 1; }
    if (this.extra) this.extra(x, y + bob);
    for (const m of this.muz) {
      const mx = this.x + m.x, my = this.y + m.y;
      glow(mx, my, m.col, 14, 0.9);
      g.fillStyle = '#fff6c0'; g.fillRect(mx - 6 | 0, my | 0, 8, 1); g.fillRect(mx - 1 | 0, my - 3 | 0, 1, 7); g.fillRect(mx - 3 | 0, my - 1 | 0, 4, 3);
    }
  }
  drawTop() {
    for (const L of this.lasers) {
      const [lx, ly] = this.at(L.gx, L.gy); const yy = L.cy !== undefined ? L.cy : ly;
      if (L.warn > 0) {
        if ((L.warn * 14 | 0) % 2) { g.fillStyle = 'rgba(255,60,90,0.7)'; g.fillRect(0, Math.round(yy), Math.round(lx), 1); }
        glow(lx, ly, '#ff4fd8', 10 + (1 - L.warn) * 12, 0.9);
      } else {
        const h = L.h * (0.8 + Math.sin(this.t * 50) * 0.2);
        glow(lx, yy, '#ff4fd8', 28, 1);
        g.fillStyle = 'rgba(255,60,200,0.55)'; g.fillRect(0, Math.round(yy - h / 2 - 2), Math.round(lx), Math.round(h + 4));
        g.fillStyle = '#ff9af0'; g.fillRect(0, Math.round(yy - h / 2), Math.round(lx), Math.round(h));
        g.fillStyle = '#ffffff'; g.fillRect(0, Math.round(yy - h / 4), Math.round(lx), Math.max(1, Math.round(h / 2)));
      }
    }
  }
}

function engine(x, y, len, th, t) { flame(x, y, len, th, '#c040ff', '#ffd0ff', 1, t); }
const UP = [Math.PI * 0.55, Math.PI * 1.45];

// ---------- BOSS 1: GUNSHIP KAGEROU (Neon Rain) ----------
function bossGunship() {
  const body = ART.boss1;
  const guns = [[2, 20], [8, 30], [2, 92], [8, 102]];
  return new Boss({ ow: 196, oh: 124,
    name: 'SPIKE SENTINEL', maxhp: 1500, body, core: [98, 78],
    boxes: [[30, 30, 194, 94], [10, 42, 64, 82], [40, 12, 132, 38], [40, 84, 132, 112]],
    turrets: [{ gx: 70, gy: 13, lim: UP }, { gx: 70, gy: 111, lim: UP }],
    extra(x, y) {
      const [ex, ey] = this.at(98, 78);
      glow(ex, ey, '#ff7a1a', 18 + Math.sin(this.t * 8) * 3, 0.75);
      for (const gy of [3, 121]) { const [sx, sy] = this.at(139, gy); if ((this.t * 4 | 0) % 2) glow(sx, sy, '#ff3030', 6, 0.9); }
    },
    pats: [
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'a', 0.17, dt)) { const gp = guns[b.cnt++ % 4]; const [x, y] = b.at(gp[0], gp[1]); ebullet(x, y, aimAt(x, y), 150, ART.ebYellow); b.muzzle(x, y); Sfx.ebullet(); } } },
      { dur: 3.0, fn(b, t, dt) { if (every(b, 'f', 0.45, dt)) { const [x, y] = b.at(14, 62); fan(x, y, 9, 1.4, 95, Math.PI + Math.sin(b.t * 1.7) * 0.4, ART.ebPink); Sfx.ebullet(); } } },
      { dur: 2.4, fn(b, t, dt) { if (every(b, 'r', 0.6, dt)) { for (const gy of [3, 121]) { const [x, y] = b.at(139, gy); ring(x, y, 10, 80, b.t, ART.ebPink); } Sfx.ebullet(); } } },
    ],
    pats2: [
      { dur: 3.5, fn(b, t, dt) { if (every(b, 's', 0.06, dt)) { const [x, y] = b.at(14, 62); const a = b.t * 3.2; ebullet(x, y, a, 100, ART.ebPink); ebullet(x, y, a + Math.PI, 100, ART.ebYellow); } } },
      { dur: 3.0, fn(b, t, dt) { if (every(b, 'a', 0.1, dt)) { const gp = guns[b.cnt++ % 4]; const [x, y] = b.at(gp[0], gp[1]); fan(x, y, 2, 0.2, 170, aimAt(x, y), ART.ebYellow); b.muzzle(x, y); Sfx.ebullet(); } } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'w', 0.35, dt)) { const [x, y] = b.at(14, 62); const gap = rnd(-0.5, 0.5); for (let i = -8; i <= 8; i++) { const a = Math.PI + i * 0.12; if (Math.abs(i * 0.12 - gap) > 0.2) ebullet(x, y, a, 110, ART.ebPink); } Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 2: CRAB TITAN (Industrial Core) ----------
function bossCrab() {
  const body = ART.boss2;
  return new Boss({ ow: 186, oh: 120,
    name: 'CRAB TITAN', maxhp: 1850, body, core: [87, 54],
    boxes: [[28, 20, 184, 100], [80, 4, 120, 30]],
    turrets: [{ gx: 83, gy: 9, lim: UP, spr: ART.ebFlame }, { gx: 115, gy: 5, lim: UP, spr: ART.ebFlame, iv: 1.8 }],
    move(dt) {
      if (this.lungeT > 0) {
        this.lungeT -= dt;
        const ph = 1 - this.lungeT / 1.6;
        this.x = ph < 0.45 ? lerp(this.x, 150, dt * 3.5) : lerp(this.x, this.tx, dt * 2.5);
        this.y = lerp(this.y, this.ly, dt * 3);
      } else this.defaultMove(dt);
    },
    extra(x, y) {
      const [ex, ey] = this.at(87, 54);
      glow(ex, ey, '#ff5a1a', 14 + Math.sin(this.t * 7) * 3, 0.75);
      if (Math.random() < 0.3) { const [sx, sy] = this.at(rnd(70, 120), 8); PT.push({ x: sx, y: sy, vx: rnd(-20, -5), vy: rnd(-30, -15), life: 0.6, col: pick(['#5a4a52', '#7a6a6e']), sz: 2, grav: -10 }); }
    },
    pats: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.07, dt)) { const [x, y] = b.at(40, 60); const a = b.t * 2.6; ebullet(x, y, a, 90, (b.cnt++ % 2) ? ART.ebPink : ART.ebYellow); ebullet(x, y, a + TAU / 3, 90, ART.ebPink); ebullet(x, y, a + TAU * 2 / 3, 90, ART.ebYellow); } } },
      { dur: 2.6, fn(b, t, dt) { if (every(b, 'c', 0.3, dt)) { for (const tt of b.turrets) b.tfire(tt, { n: 2, spread: 0.2, spd: 160 }); Sfx.ebullet(); } } },
      { dur: 2.2, fn(b, t, dt) { if (t < dt * 1.5) { b.lungeT = 1.6; b.ly = clamp(P.y, 80, H - 80); Sfx.boom(1); } if (every(b, 'r', 0.5, dt)) { const [x, y] = b.at(100, 60); ring(x, y, 12, 70, b.t, ART.ebOrange); } } },
    ],
    pats2: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.05, dt)) { const [x, y] = b.at(40, 60); const a = b.t * 3.4; for (let k = 0; k < 4; k++) ebullet(x, y, a + k * TAU / 4, 95, k % 2 ? ART.ebPink : ART.ebYellow); ebullet(x, y, -b.t * 2.2, 70, ART.ebOrange); } } },
      { dur: 2.2, fn(b, t, dt) { if (t < dt * 1.5) { b.lungeT = 1.6; b.ly = clamp(P.y, 80, H - 80); Sfx.boom(1); } if (every(b, 'c', 0.2, dt)) { for (const tt of b.turrets) b.tfire(tt, { n: 3, spread: 0.35, spd: 150 }); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'r', 0.4, dt)) { const [x, y] = b.at(40, 60); ring(x, y, 18, 85, b.cnt++ * 0.17, ART.ebPink); Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 3: BATTLESHIP LEVIATHAN (Neon Harbor) ----------
function bossBattleship() {
  const body = ART.boss3;
  return new Boss({ ow: 250, oh: 104,
    name: 'BATTLESHIP LEVIATHAN', maxhp: 2200, body, core: [130, 20],
    boxes: [[4, 34, 248, 88], [110, 0, 154, 38]],
    turrets: [{ gx: 56, gy: 28, lim: UP }, { gx: 92, gy: 28, lim: UP, iv: 1.8 }, { gx: 196, gy: 28, lim: UP, iv: 2 }],
    move(dt) { this.y = lerp(this.y, 150 + Math.sin(this.t * 0.8) * 24, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.4) * 26, dt); },
    extra(x, y) {
      for (const fy of [0.53, 0.77]) glow(x + this.cw - 2, y + this.ch * fy, '#e040ff', 12 + Math.sin(this.t * 30 + fy * 9) * 2, 0.7);
      const [bx, by] = this.at(130, 20); glow(bx, by, '#5fe3ff', 10, 0.4 + 0.3 * Math.sin(this.t * 5));
    },
    pats: [
      { dur: 3, fn(b, t, dt) { if (every(b, 'a', 0.5, dt)) { for (const tt of b.turrets) b.tfire(tt, { n: 3, spread: 0.3 }); Sfx.ebullet(); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'm', 0.4, dt)) { const [x, y] = b.at(169 + (b.cnt++ % 6) * 8, 30); ebullet(x, y, -Math.PI / 2, 80, ART.emissile, { homing: 1.8, life: 4.5, r: 3, rot: true }); Sfx.missile(); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'o', 0.12, dt)) { const [x, y] = b.at(0, 60); ebullet(x, y, Math.PI + Math.sin(b.t * 5) * 0.6, 120, ART.ebPink); b.muzzle(x, y, '#ff4fd8'); } if (every(b, 'u', 0.5, dt)) { const [x, y] = b.at(rnd(40, 220), 86); for (let i = 0; i < 5; i++) ebullet(x, y, -Math.PI / 2 - 0.9 + i * 0.12, 150, ART.ebOrange, { ay: 80 }); } } },
    ],
    pats2: [
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'm', 0.25, dt)) { const [x, y] = b.at(169 + (b.cnt++ % 6) * 8, 30); ebullet(x, y, -Math.PI / 2 - 0.4, 90, ART.emissile, { homing: 2, life: 4.5, r: 3, rot: true }); } if (every(b, 'a', 0.6, dt)) { for (const tt of b.turrets) b.tfire(tt, { n: 5, spread: 0.6 }); } } },
      { dur: 3.2, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 60, warn: 1.0, on: 1.4, dur: 1.4, h: 12 }); if (every(b, 'o', 0.3, dt)) { const [x, y] = b.at(130, 6); ring(x, y, 12, 75, b.t, ART.ebViolet); } } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 's', 0.08, dt)) { const [x, y] = b.at(0, 60); const a = Math.PI + Math.sin(b.t * 4) * 0.9; ebullet(x, y, a, 130, ART.ebPink); ebullet(x, y, a + 0.25, 130, ART.ebOrange); } } },
    ],
  });
}

// ---------- BOSS 4: THUNDER CARRIER (Skyway) ----------
function bossCarrier() {
  const body = ART.boss4;
  return new Boss({ ow: 220, oh: 134,
    name: 'IRON BEHEMOTH', maxhp: 2600, body, core: [30, 56],
    boxes: [[14, 20, 214, 114], [0, 56, 60, 78], [90, 0, 160, 134]],
    turrets: [{ gx: 72, gy: 26, lim: UP }, { gx: 72, gy: 108, lim: UP }],
    extra(x, y) {
      for (const [fx, fy] of [[0.13, 0.42], [0.33, 0.4]]) glow(x + this.cw * fx, y + this.ch * fy, '#ff6a1a', 10 + Math.sin(this.t * 9 + fx * 7) * 3, 0.8);
      glow(x + 4, y + this.ch * 0.5, '#ff4fd8', 10 + Math.sin(this.t * 10) * 3, 0.6);
    },
    pats: [
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'l', 0.5, dt) && E.length < 9) { const [x, y] = b.at(115, 67); const e = spawn(b.cnt++ % 2 ? 'car' : 'interceptor', x, y, { amp: 25 }); e.carrier = b.cnt % 5 === 0; } } },
      { dur: 3.2, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 67, warn: 1.0, on: 1.6, dur: 1.6, h: 16 }); if (t > 1 && every(b, 'r', 0.6, dt)) { for (const gy of [3, 131]) { const [x, y] = b.at(120, gy); ring(x, y, 10, 70, b.t, ART.ebCyan); } } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'f', 0.1, dt)) { const tt = b.turrets[b.cnt++ % 2]; b.tfire(tt, { spr: ART.ebPink, spd: rnd(110, 150) }); } } },
    ],
    pats2: [
      { dur: 3.6, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 67, warn: 0.9, on: 2.2, dur: 2.2, h: 14, sweep: 1.6, amp: 60 }); } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'l', 0.4, dt) && E.length < 11) { const [x, y] = b.at(115, 67); spawn('car', x, y + rnd(-10, 10), { carrier: b.cnt++ % 6 === 0 }); } if (every(b, 's', 0.07, dt)) { const [x, y] = b.at(115, 67); ebullet(x, y, b.t * 4, 90, ART.ebCyan); ebullet(x, y, -b.t * 4 + Math.PI, 90, ART.ebPink); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'w', 0.3, dt)) { const [x, y] = b.at(4, 67); for (let i = -6; i <= 6; i++) ebullet(x, y, Math.PI + i * 0.13 + (b.cnt % 2) * 0.065, 120, i % 2 ? ART.ebPink : ART.ebViolet); b.cnt++; Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 5: PYRAMID CORE (final) ----------
function bossPyramid() {
  const body = ART.boss5;
  return new Boss({ ow: 176, oh: 168,
    name: 'VOID SCORPION', maxhp: 3700, body, core: [53, 67],
    boxes: [[40, 50, 136, 166], [64, 10, 112, 50], [8, 120, 168, 166]],
    turrets: [{ gx: 22, gy: 146, lim: UP, spr: ART.ebViolet, iv: 1.7 }, { gx: 154, gy: 146, lim: UP, spr: ART.ebViolet, iv: 1.9 }],
    move(dt) { this.y = lerp(this.y, H / 2 + 6 + Math.sin(this.t * 0.7) * 10, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.35) * 18, dt); },
    extra(x, y) {
      const col = this.rage ? '#ff3030' : '#ff7a1a';
      for (const [fx, fy] of [[0.1, 0.42], [0.25, 0.4], [0.4, 0.4]]) glow(x + this.cw * fx, y + this.ch * fy, col, 11 + Math.sin(this.t * 8 + fx * 9) * 3, 0.8);
      glow(x + this.cw * 0.95, y + this.ch * 0.2, '#c040ff', 12 + Math.sin(this.t * 20) * 2, 0.6);
    },
    pats: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.08, dt)) { const [x, y] = b.at(88, 104); for (let k = 0; k < 5; k++) ebullet(x, y, b.t * 1.8 + k * TAU / 5, 85, ART.ebCyan); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'a', 0.25, dt)) { for (const [gx, gy] of [[50, 74], [126, 74], [88, 44]]) { const [x, y] = b.at(gx, gy); ebullet(x, y, aimAt(x, y), 150, ART.ebPink); b.muzzle(x, y, '#ff4fd8'); } } } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'r', 0.5, dt)) { const [x, y] = b.at(88, 104); ring(x, y, 20, 80, b.cnt++ * 0.15, b.cnt % 2 ? ART.ebYellow : ART.ebViolet); Sfx.ebullet(); } if (every(b, 'm', 1.2, dt)) { const [x, y] = b.at(88, 4); ebullet(x, y, -Math.PI / 2 - 0.6, 80, ART.emissile, { homing: 2, life: 4, r: 3, rot: true }); ebullet(x, y, -Math.PI / 2 + 0.6, 80, ART.emissile, { homing: 2, life: 4, r: 3, rot: true }); } } },
      { dur: 3, fn(b, t, dt) { if (t < dt * 1.5) { b.lasers.push({ gx: 50, gy: 74, warn: 1, on: 1.2, dur: 1.2, h: 10 }); b.lasers.push({ gx: 40, gy: 140, warn: 1, on: 1.2, dur: 1.2, h: 10 }); } if (every(b, 'p', 0.7, dt) && E.length < 6) spawn('pod', W + 10, rnd(60, H - 60), {}); } },
    ],
    pats2: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.06, dt)) { const [x, y] = b.at(88, 104); for (let k = 0; k < 6; k++) { ebullet(x, y, b.t * 2.2 + k * TAU / 6, 90, ART.ebPink); } ebullet(x, y, -b.t * 1.4, 70, ART.ebYellow); ebullet(x, y, -b.t * 1.4 + Math.PI, 70, ART.ebYellow); } } },
      { dur: 3.6, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 88, gy: 104, warn: 0.8, on: 2.6, dur: 2.6, h: 14, sweep: 1.3, amp: 80 }); } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'r', 0.42, dt)) { const [x, y] = b.at(88, 104); ring(x, y, 20, 75 + (b.cnt % 3) * 15, b.cnt++ * 0.13, [ART.ebPink, ART.ebCyan, ART.ebYellow][b.cnt % 3]); Sfx.ebullet(); } } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'f', 0.06, dt)) { const [x, y] = b.at(88, 44); ebullet(x, y, Math.PI + Math.sin(b.t * 6) * 1.1, 140, ART.ebFlame, { r: 3 }); } if (every(b, 'm', 0.6, dt)) { const [x, y] = b.at(88, 4); ebullet(x, y, -Math.PI / 2 + rnd(-0.8, 0.8), 80, ART.emissile, { homing: 2.2, life: 4, r: 3, rot: true }); } } },
    ],
  });
}

function createBoss(si) { return [bossGunship, bossCrab, bossBattleship, bossCarrier, bossPyramid][si](); }
