'use strict';
// ============ bosses ============
function every(b, k, iv, dt) { b.tm[k] = (b.tm[k] === undefined ? 0 : b.tm[k]) - dt; if (b.tm[k] <= 0) { b.tm[k] += iv / D().fire; return true; } return false; }

class Boss {
  constructor(o) {
    Object.assign(this, o);
    this.cw = this.body.width; this.ch = this.body.height;
    this.bodyF = tintOf(this.body, '#ffffff');
    this.maxhp = Math.round(this.maxhp * D().hp);
    this.hp = this.maxhp; this.x = W + this.cw / 2 + 10; this.y = H / 2 + 8;
    this.tx = W - this.cw / 2 - 12; this.ty = H / 2 + 8;
    this.active = false; this.t = 0; this.pt = 0; this.pi = 0; this.flash = 0; this.tm = {}; this.cnt = 0;
    this.lasers = []; this.muz = []; this.rage = false; this.dying = false; this.gone = false; this.dieT = 0;
    this.vy = 0;
    this.turrets = (o.turrets || []).map(t => Object.assign({ ang: Math.PI, cd: rnd(0.8, 1.8), len: 16, base: ART.turretBase2, brl: ART.turretBarrel2, iv: 1.5, n: 1, spd: 140 }, t));
  }
  at(gx, gy) { return [this.x - this.cw / 2 + gx, this.y - this.ch / 2 + gy]; }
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
    if (this.under) this.under(x, y);
    g.drawImage(this.body, x, y);
    if (this.flash > 0 && (G.t * 30 | 0) % 4 === 0) { g.globalAlpha = 0.3; g.drawImage(this.bodyF, x, y); g.globalAlpha = 1; }
    if (this.extra) this.extra(x, y);
    for (const t of this.turrets) drawTurret(x + t.gx, y + t.gy, t.ang, t.base, t.brl);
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
  const body = finish(mkCanvas(196, 124, c => {
    // weapon pods
    for (const py of [14, 86]) {
      poly(c, [[40, py], [124, py - 2], [132, py + 6], [132, py + 18], [124, py + 24], [40, py + 22]], '#565d74');
      panel(c, 48, py + 2, 40, 9, '#6e7590', { rivets: true }); panel(c, 48, py + 12, 40, 8, '#4a5066', { lines: 6 });
      hazard(c, 92, py + 3, 26, 3); vent(c, 94, py + 9, 22, 9, '#565d74');
      barrel(c, 2, py + 4, 46, 4, '#3b3f52'); barrel(c, 8, py + 14, 40, 4, '#3b3f52');
      rect(c, 46, py + 1, 4, 22, '#2a2d3a');
    }
    // main hull
    poly(c, [[30, 46], [54, 32], [156, 30], [182, 46], [182, 78], [156, 94], [54, 92], [30, 78]], '#5c6378');
    panel(c, 62, 36, 54, 22, '#717895', { rivets: true }); panel(c, 62, 62, 54, 24, '#5a6078', { rivets: true });
    panel(c, 118, 38, 36, 48, '#474c60', { lines: 4 });
    winRow(c, 66, 40, 9, 5, '#ffd23a'); winRow(c, 66, 80, 9, 5, '#5fe3ff');
    // prow with visor
    poly(c, [[12, 54], [34, 42], [64, 44], [64, 80], [34, 82], [12, 70]], '#646a84');
    poly(c, [[12, 54], [34, 42], [64, 44], [40, 50]], '#8088a2');
    rect(c, 20, 56, 30, 12, '#0b0c15'); rect(c, 22, 58, 24, 8, PAL.p); rect(c, 23, 59, 10, 2, '#ffd0f4');
    rect(c, 52, 50, 3, 24, '#2a2d3a');
    // fins
    poly(c, [[112, 31], [128, 2], [150, 2], [150, 31]], '#4a5066'); poly(c, [[112, 93], [128, 122], [150, 122], [150, 93]], '#4a5066');
    rect(c, 130, 4, 18, 2, PAL.p); rect(c, 130, 118, 18, 2, PAL.p);
    rect(c, 132, 10, 2, 18, '#2a2d3a'); rect(c, 140, 10, 2, 18, '#2a2d3a');
    // neon strips
    rect(c, 66, 60, 48, 2, PAL.p); rect(c, 120, 44, 30, 1, PAL.p); rect(c, 120, 80, 30, 1, PAL.p);
    // engine block
    panel(c, 176, 40, 18, 16, '#3b3f52', { lines: 4 }); panel(c, 176, 68, 18, 16, '#3b3f52', { lines: 4 });
    rect(c, 178, 58, 14, 8, '#2a2d3a');
  }));
  const guns = [[2, 20], [8, 30], [2, 92], [8, 102]];
  return new Boss({
    name: 'GUNSHIP KAGEROU', maxhp: 1500, body, core: [36, 62],
    boxes: [[30, 30, 194, 94], [10, 42, 64, 82], [40, 12, 132, 38], [40, 84, 132, 112]],
    turrets: [{ gx: 70, gy: 13, lim: UP }, { gx: 70, gy: 111, lim: UP }],
    extra(x, y) {
      engine(x + 195, y + 48, 18, 7, this.t); engine(x + 195, y + 76, 18, 7, this.t);
      glow(x + 34, y + 62, '#ff4fd8', 16, 0.6 + 0.3 * Math.sin(this.t * 8));
      if ((this.t * 4 | 0) % 2) { g.fillStyle = '#ff3030'; g.fillRect(x + 139, y + 1, 2, 2); g.fillRect(x + 139, y + 121, 2, 2); }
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
  const body = finish(mkCanvas(186, 120, c => {
    // carapace
    ell(c, 104, 60, 62, 40, '#6a4426');
    ell(c, 102, 52, 56, 32, '#8a5a2e');
    for (let k = 0; k < 4; k++) { rect(c, 62 + k * 22, 26, 2, 60, '#5a3a1e'); } // segment seams
    panel(c, 70, 30, 62, 20, '#a06c38', { rivets: true });
    panel(c, 74, 56, 54, 22, '#7a5028', { lines: 6 });
    hazard(c, 76, 82, 50, 3);
    // head / face
    poly(c, [[28, 48], [46, 36], [74, 38], [74, 82], [46, 84], [28, 72]], '#7a5028');
    poly(c, [[28, 48], [46, 36], [74, 38], [50, 44]], '#a06c38');
    for (const [ex, ey] of [[36, 52], [46, 48], [36, 64], [46, 68], [56, 58]]) { rect(c, ex - 1, ey - 1, 7, 6, '#0b0c15'); rect(c, ex, ey, 5, 4, '#ff5a1a'); rect(c, ex, ey, 2, 1, '#ffe08a'); }
    // mandibles
    poly(c, [[30, 72], [16, 80], [20, 84], [36, 78]], '#5a3a1e'); poly(c, [[30, 48], [16, 40], [20, 36], [36, 42]], '#5a3a1e');
    // pipes & exhaust stacks
    pipe(c, 80, 10, 22, 5, '#6a4426', true); pipe(c, 112, 6, 26, 5, '#6a4426', true);
    rect(c, 79, 8, 7, 3, '#3a2416'); rect(c, 111, 4, 7, 3, '#3a2416');
    pipe(c, 132, 40, 32, 4, '#5a3a1e'); pipe(c, 132, 70, 32, 4, '#5a3a1e');
    // rear thruster housing
    panel(c, 158, 36, 24, 48, '#5a3a20', { lines: 4 }); vent(c, 162, 50, 16, 20, '#5a3a20');
    rect(c, 80, 72, 40, 2, '#ff8a2a'); winRow(c, 78, 34, 9, 6, '#ffd23a');
  }), 0.9);
  const legs = [[70, 92], [94, 96], [118, 94], [140, 90]];
  return new Boss({
    name: 'CRAB TITAN', maxhp: 1850, body, core: [44, 60],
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
    under(x, y) {
      for (let i = 0; i < legs.length; i++) { // animated articulated legs
        const [lx, ly] = legs[i]; const k = Math.sin(this.t * 6 + i * 1.7) * 4;
        g.fillStyle = '#4a3020'; g.fillRect(x + lx, y + ly - 6, 5, 12);
        g.fillStyle = '#8a5a2e'; g.fillRect(x + lx, y + ly - 6, 1, 12);
        poly(g, [[x + lx, y + ly + 5], [x + lx + 5, y + ly + 5], [x + lx - 3, y + ly + 18 + k], [x + lx - 8, y + ly + 18 + k]], '#5a3a1e');
        g.fillStyle = '#c88a4a'; g.fillRect(x + lx - 10, y + ly + 18 + k, 8, 2);
      }
    },
    extra(x, y) {
      const open = 3 + Math.abs(Math.sin(this.t * (this.lungeT > 0 ? 14 : 3))) * 8;
      for (const s of [-1, 1]) { // articulated claws
        const cy = y + 60 + s * 34, ay = y + 60 + s * 20;
        poly(g, [[x + 40, ay - 3], [x + 58, ay - 3], [x + 30, cy + 2], [x + 22, cy - 3]], '#6a4426');
        g.fillStyle = '#a06c38'; g.fillRect(x + 40, ay - 3, 18, 1);
        ell(g, x + 26, cy, 6, 6, '#5a3a1e'); ell(g, x + 25, cy - 1, 4, 4, '#8a5a2e');
        poly(g, [[x - 2, cy - open], [x + 24, cy - 7], [x + 24, cy + 1]], '#a06c38');
        poly(g, [[x - 2, cy + open], [x + 24, cy - 1], [x + 24, cy + 7]], '#7a5028');
        g.fillStyle = '#e0b070'; g.fillRect(x + 6, cy - open / 2 - 2, 12, 1);
      }
      engine(x + 184, y + 50, 16, 6, this.t); engine(x + 184, y + 70, 16, 6, this.t);
      glow(x + 44, y + 60, '#ff5a1a', 16, 0.7);
      if (Math.random() < 0.3) PT.push({ x: x + 82 + rnd(0, 4), y: y + 6, vx: rnd(-20, -5), vy: rnd(-30, -15), life: 0.6, col: pick(['#5a4a52', '#7a6a6e']), sz: 2, grav: -10 });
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
  const body = finish(mkCanvas(250, 104, c => {
    // hull
    poly(c, [[4, 52], [26, 38], [232, 36], [248, 48], [248, 70], [228, 86], [30, 86], [8, 68]], '#454b60');
    panel(c, 30, 40, 196, 16, '#5c6378', { rivets: true }); panel(c, 30, 58, 196, 22, '#3e4356', { lines: 12 });
    hazard(c, 34, 80, 190, 3);
    for (let x = 40; x < 220; x += 18) { rect(c, x, 64, 10, 5, '#0b0c15'); rect(c, x + 1, 65, 8, 3, '#ffd23a'); }
    // deck & superstructure
    panel(c, 40, 28, 70, 10, '#565d74'); panel(c, 150, 28, 70, 10, '#565d74');
    panel(c, 112, 8, 40, 30, '#62687e', { rivets: true }); winRow(c, 116, 14, 8, 4, '#5fe3ff'); winRow(c, 116, 22, 8, 4, '#5fe3ff');
    panel(c, 120, 0, 22, 9, '#4a5066'); rect(c, 130, 0, 2, 3, '#8e94a8');
    // VLS missile cells
    for (let k = 0; k < 6; k++) { rect(c, 166 + k * 8, 30, 6, 6, '#2a2d3a'); rect(c, 167 + k * 8, 31, 4, 4, '#e8e8f0'); rect(c, 167 + k * 8, 31, 4, 1, PAL.r); }
    // ram cannon
    panel(c, 0, 56, 34, 10, '#3b3f52'); barrel(c, 0, 58, 30, 5, '#4a4f62');
    // hull number
    rect(c, 198, 44, 3, 8, '#e8e8f0'); rect(c, 203, 44, 3, 8, '#e8e8f0'); rect(c, 203, 44, 6, 2, '#e8e8f0');
    rect(c, 30, 56, 196, 1, '#a040ff'); rect(c, 236, 50, 10, 16, '#a040ff');
    vent(c, 70, 44, 26, 9, '#5c6378'); vent(c, 230, 52, 6, 14);
  }));
  return new Boss({
    name: 'BATTLESHIP LEVIATHAN', maxhp: 2200, body, core: [130, 20],
    boxes: [[4, 34, 248, 88], [110, 0, 154, 38]],
    turrets: [{ gx: 56, gy: 28, lim: UP }, { gx: 92, gy: 28, lim: UP, iv: 1.8 }, { gx: 196, gy: 28, lim: UP, iv: 2 }],
    move(dt) { this.y = lerp(this.y, 150 + Math.sin(this.t * 0.8) * 24, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.4) * 26, dt); },
    extra(x, y) {
      engine(x + 249, y + 58, 20, 9, this.t);
      // rotating radar dish
      const r = Math.cos(this.t * 3) * 9;
      g.fillStyle = '#8e94a8'; g.fillRect(x + 130, y - 6, 2, 7);
      g.fillStyle = '#c4c9d8'; g.fillRect(Math.round(x + 131 - Math.abs(r)), y - 8, Math.max(1, Math.round(Math.abs(r) * 2)), 2);
      glow(x + 130, y + 18, '#5fe3ff', 12, 0.5);
      for (let k = 44; k < 230; k += 36) { glow(x + k, y + 90, '#a040ff', 10, 0.5); g.fillStyle = 'rgba(200,140,255,0.6)'; g.fillRect(x + k - 2, y + 87, 4, 3 + (this.t * 30 + k) % 3); }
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
  const body = finish(mkCanvas(220, 134, c => {
    // wings
    for (const s of [-1, 1]) {
      const wy = s < 0 ? 0 : 134;
      poly(c, [[80, 67 + s * 30], [96, wy], [150, wy], [170, 67 + s * 30]], '#353a4c');
      rect(c, 100, s < 0 ? 3 : 129, 46, 2, '#3fe8ff');
      winRow(c, 104, s < 0 ? 14 : 118, 7, 6, '#ffd23a');
      rect(c, 140, s < 0 ? 2 : 128, 3, 3, '#ff3030');
    }
    poly(c, [[14, 50], [44, 24], [180, 20], [214, 40], [214, 94], [180, 114], [44, 110], [14, 84]], '#41465a');
    panel(c, 50, 26, 120, 26, '#565d74', { rivets: true }); panel(c, 50, 82, 120, 26, '#4a5066', { rivets: true });
    // hangar bay
    panel(c, 66, 52, 98, 30, '#0f1018'); for (let x = 70; x < 160; x += 9) rect(c, x, 55, 5, 1, '#ffd23a');
    rect(c, 68, 78, 94, 1, '#3fe8ff'); hazard(c, 66, 50, 98, 2); hazard(c, 66, 82, 98, 2);
    // main laser cannon
    panel(c, 0, 58, 58, 18, '#62687e', { lines: 6 }); rect(c, 0, 62, 10, 10, '#0b0c15'); rect(c, 1, 63, 8, 8, '#ff4fd8'); rect(c, 2, 64, 3, 2, '#ffd0f4');
    for (let k = 0; k < 4; k++) rect(c, 16 + k * 9, 56, 5, 22, '#3b3f52');
    // engine bank
    panel(c, 182, 30, 30, 74, '#2e3242', { lines: 5 }); vent(c, 188, 40, 18, 54, '#2e3242');
    rect(c, 52, 66, 12, 2, '#3fe8ff');
  }));
  return new Boss({
    name: 'THUNDER CARRIER', maxhp: 2600, body, core: [6, 67],
    boxes: [[14, 20, 214, 114], [0, 56, 60, 78], [90, 0, 160, 134]],
    turrets: [{ gx: 72, gy: 26, lim: UP }, { gx: 72, gy: 108, lim: UP }],
    extra(x, y) {
      for (const yy of [44, 67, 90]) engine(x + 212, y + yy, 20, 7, this.t + yy);
      glow(x + 5, y + 67, '#ff4fd8', 12 + Math.sin(this.t * 10) * 3, 0.8);
      const open = Math.max(0, Math.sin(this.t * 2)) * 10; // hangar doors
      g.fillStyle = '#3b3f52'; g.fillRect(x + 66, y + 52, 98, Math.round(14 - open)); g.fillRect(x + 66, y + 68 + Math.round(open), 98, Math.round(14 - open));
      glow(x + 115, y + 67, '#3fe8ff', 20 + open, 0.35);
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
  const body = finish(mkCanvas(176, 168, c => {
    // stepped pyramid tiers
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const y0 = 10 + i * 26, half = 14 + i * 13, cx = 88;
      poly(c, [[cx - half, y0 + 26], [cx - half + 6, y0], [cx + half - 6, y0], [cx + half, y0 + 26]], i % 2 ? '#1e2440' : '#232a4a');
      rect(c, cx - half + 6, y0, half * 2 - 12, 1, '#5a7ac0');
      for (let x = cx - half + 8; x < cx + half - 8; x += 4) if (((x * 7 + i * 13) % 9) < 4) rect(c, x, y0 + 8 + ((x >> 2) % 3) * 5, 2, 1, x > cx ? '#2a7aa0' : '#4ac8e8');
    }
    poly(c, [[88, 0], [96, 12], [80, 12]], '#2a3256'); rect(c, 87, 0, 2, 2, '#ff3030');
    // core housing
    ell(c, 88, 104, 30, 26, '#0b0c15'); ell(c, 88, 104, 27, 23, '#2a2d3a');
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; rect(c, Math.round(88 + Math.cos(a) * 24) - 1, Math.round(104 + Math.sin(a) * 20) - 1, 3, 3, '#5a5f78'); }
    panel(c, 22, 150, 132, 14, '#3b3f52', { rivets: true }); hazard(c, 30, 152, 116, 2);
    for (const [gx, gy] of [[50, 74], [126, 74], [88, 44]]) { ell(c, gx, gy, 8, 8, '#3b3f52'); ell(c, gx, gy, 5, 5, '#0b0c15'); }
  }), 0.8);
  return new Boss({
    name: 'PYRAMID CORE', maxhp: 3700, body, core: [88, 104],
    boxes: [[40, 50, 136, 166], [64, 10, 112, 50], [8, 120, 168, 166]],
    turrets: [{ gx: 22, gy: 146, lim: UP, spr: ART.ebViolet, iv: 1.7 }, { gx: 154, gy: 146, lim: UP, spr: ART.ebViolet, iv: 1.9 }],
    move(dt) { this.y = lerp(this.y, H / 2 + 6 + Math.sin(this.t * 0.7) * 10, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.35) * 18, dt); },
    extra(x, y) {
      const open = this.rage ? 1 : 0.6, col = this.rage ? '#ff3030' : '#3fe8ff';
      // rotating energy ring
      for (let k = 0; k < 12; k++) { const a = this.t * (this.rage ? 2.4 : 1.2) + k * TAU / 12; const px = x + 88 + Math.cos(a) * 34, py = y + 104 + Math.sin(a) * 29; g.fillStyle = k % 3 ? shade(col, -0.3) : col; g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3); }
      glow(x + 88, y + 104, col, 34, 0.7 + Math.sin(this.t * 6) * 0.2);
      ell(g, x + 88, y + 104, 18, 16 * open, shade(col, -0.35));
      ell(g, x + 88, y + 104, 12, 10 * open, col);
      const px = clamp((P.x - this.x) / 60, -5, 5), py = clamp((P.y - this.y - 20) / 60, -3, 3);
      ell(g, x + 88 + px, y + 104 + py, 5, 5 * open, '#ffffff');
      // eyelid shutters
      g.fillStyle = '#2a2d3a'; g.fillRect(x + 66, y + 82, 44, Math.round((1 - open) * 16)); g.fillRect(x + 66, y + 126 - Math.round((1 - open) * 16), 44, Math.round((1 - open) * 16));
      for (const [gx, gy] of [[50, 74], [126, 74], [88, 44]]) glow(x + gx, y + gy, '#ff4fd8', 7, 0.6 + 0.4 * Math.sin(this.t * 9 + gx));
      for (let i = 0; i < 4; i++) {
        const a = this.t * 1.4 + i * TAU / 4, ox = x + 88 + Math.cos(a) * 80, oy = y + 100 + Math.sin(a) * 40;
        ell(g, ox, oy, 6, 6, '#3b3f52'); ell(g, ox, oy, 4, 4, '#a040ff'); g.fillStyle = '#e0c0ff'; g.fillRect(Math.round(ox) - 1, Math.round(oy) - 2, 2, 1); glow(ox, oy, '#a040ff', 9, 0.6);
      }
      if ((this.t * 3 | 0) % 2) glow(x + 88, y + 1, '#ff3030', 8, 0.9);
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
