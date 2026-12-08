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
    this.tx = W - this.cw / 2 - 14; this.ty = H / 2 + 8;
    this.active = false; this.t = 0; this.pt = 0; this.pi = 0; this.flash = 0; this.tm = {}; this.cnt = 0;
    this.lasers = []; this.muz = []; this.rage = false; this.dying = false; this.gone = false; this.dieT = 0;
    this.vy = 0;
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
      this.hp = 0; this.dying = true; this.dieT = 3.4; this.lasers = [];
      for (const b of EB) sparks(b.x, b.y, '#ffd23a', 1);
      EB.length = 0; addScore(50000 * (G.stage + 1)); Sfx.stopMusic(); vibrate(200);
    }
  }
  update(dt) {
    this.t += dt; this.flash -= dt;
    for (let i = this.muz.length - 1; i >= 0; i--) if ((this.muz[i].t -= dt) <= 0) this.muz.splice(i, 1);
    if (this.dying) {
      this.dieT -= dt; G.shake = 0.2; this.y += 6 * dt; this.x += 4 * dt;
      if (Math.random() < dt * 14) { boom(this.x + rnd(-this.cw / 2, this.cw / 2), this.y + rnd(-this.ch / 2, this.ch / 2), rnd(0.8, 1.8)); Sfx.boom(1); }
      if (this.dieT <= 0) {
        this.gone = true; this.active = false; G.flash = 0.6; G.flashCol = '#ffffff'; G.shake = 0.8;
        for (let k = 0; k < 10; k++) later(k * 0.07, () => boom(this.x + rnd(-this.cw / 2, this.cw / 2), this.y + rnd(-this.ch / 2, this.ch / 2), 2.4));
        boom(this.x, this.y, 3.5); Sfx.boom(2); vibrate(400);
        for (let k = 0; k < 3; k++) dropItem(this.x - 30 - k * 20, this.y - 20 + k * 20, pick(['P', 'S', 'L']));
      }
      return;
    }
    if (!this.active) {
      this.x = lerp(this.x, this.tx, dt * 1.1);
      if (Math.abs(this.x - this.tx) < 4) this.active = true;
      return;
    }
    if (this.move) this.move(dt); else this.defaultMove(dt);
    const pats = this.rage ? this.pats2 : this.pats;
    const p = pats[this.pi % pats.length];
    this.pt += dt;
    p.fn(this, this.pt, dt);
    if (this.pt >= p.dur) { this.pt = 0; this.pi++; this.tm = {}; this.cnt = 0; }
    // lasers: {gx,gy,warn,on,h}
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
    const ty = clamp(P.dead ? H / 2 : P.y, 70, H - 70);
    this.ty = lerp(this.ty, ty, dt * 0.6);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 1.2) * 10, dt * 1.5);
    this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.5) * 12, dt * 1.5);
  }
  draw() {
    let dx = 0; if (this.dying) dx = rndi(-2, 2);
    const x = Math.round(this.x - this.cw / 2 + dx), y = Math.round(this.y - this.ch / 2);
    if (this.under) this.under(x, y);
    g.drawImage(this.body, x, y);
    if (this.flash > 0 && (G.t * 30 | 0) % 3 === 0) { g.globalAlpha = 0.45; g.drawImage(this.bodyF, x, y); g.globalAlpha = 1; }
    if (this.extra) this.extra(x, y);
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
        glow(lx, ly, '#ff4fd8', 10 + (1 - L.warn) * 10, 0.9);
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

// ---------- BOSS 1: GUNSHIP (Neon Rain) ----------
function bossGunship() {
  const body = mkCanvas(152, 102, c => {
    poly(c, [[40, 30], [62, 16], [122, 16], [142, 34], [142, 68], [122, 86], [62, 86], [40, 72]], '#62687e');
    panel(c, 60, 21, 50, 25, '#6e7590', { rivets: true }); panel(c, 60, 56, 50, 25, '#5c6378', { rivets: true });
    panel(c, 110, 30, 28, 42, '#474c60', { lines: 4 });
    poly(c, [[26, 40], [44, 29], [62, 31], [62, 71], [44, 73], [26, 62]], '#535a70');
    rect(c, 32, 45, 22, 12, '#0b0c15'); rect(c, 34, 47, 16, 8, '#ff4fd8'); rect(c, 35, 48, 7, 2, '#ffd0f4');
    for (const y of [24, 37, 65, 78]) { panel(c, 4, y - 3, 46, 6, '#3b3f52'); rect(c, 5, y - 3, 44, 1, '#8e94a8'); rect(c, 0, y - 4, 7, 8, '#2a2d3a'); panel(c, 42, y - 6, 18, 12, '#62687e', { rivets: true }); }
    poly(c, [[88, 17], [100, 1], [114, 1], [114, 17]], '#4a4f62'); poly(c, [[88, 85], [100, 101], [114, 101], [114, 85]], '#4a4f62');
    rect(c, 101, 3, 11, 2, '#ff4fd8'); rect(c, 101, 97, 11, 2, '#ff4fd8');
    rect(c, 64, 49, 44, 2, '#ff4fd8'); rect(c, 114, 38, 22, 1, '#ff4fd8'); rect(c, 114, 64, 22, 1, '#ff4fd8');
    panel(c, 138, 30, 13, 13, '#3b3f52'); panel(c, 138, 59, 13, 13, '#3b3f52');
    rect(c, 70, 26, 4, 3, '#ffd23a'); rect(c, 92, 26, 4, 3, '#ffd23a');
  });
  outline(body);
  const guns = [24, 37, 65, 78];
  return new Boss({
    name: 'GUNSHIP KAGEROU', maxhp: 1400, body, core: [42, 51],
    boxes: [[26, 16, 150, 86], [0, 20, 60, 82]],
    extra(x, y) { engine(x + 151, y + 36, 16, 6, this.t); engine(x + 151, y + 65, 16, 6, this.t); glow(x + 42, y + 51, '#ff4fd8', 14, 0.6 + 0.3 * Math.sin(this.t * 8)); },
    pats: [
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'a', 0.17, dt)) { const gy = guns[b.cnt++ % 4]; const [x, y] = b.at(1, gy); ebullet(x, y, aimAt(x, y), 150, ART.ebYellow); b.muzzle(x, y); Sfx.ebullet(); } } },
      { dur: 3.0, fn(b, t, dt) { if (every(b, 'f', 0.45, dt)) { const [x, y] = b.at(30, 51); fan(x, y, 9, 1.4, 95, Math.PI + Math.sin(b.t * 1.7) * 0.4, ART.ebPink); Sfx.ebullet(); } } },
      { dur: 2.4, fn(b, t, dt) { if (every(b, 'r', 0.6, dt)) { for (const gy of [3, 99]) { const [x, y] = b.at(107, gy); ring(x, y, 10, 80, b.t, ART.ebPink); } Sfx.ebullet(); } } },
    ],
    pats2: [
      { dur: 3.5, fn(b, t, dt) { if (every(b, 's', 0.06, dt)) { const [x, y] = b.at(30, 51); const a = b.t * 3.2; ebullet(x, y, a, 100, ART.ebPink); ebullet(x, y, a + Math.PI, 100, ART.ebYellow); } } },
      { dur: 3.0, fn(b, t, dt) { if (every(b, 'a', 0.1, dt)) { const gy = guns[b.cnt++ % 4]; const [x, y] = b.at(1, gy); fan(x, y, 2, 0.2, 170, aimAt(x, y), ART.ebYellow); b.muzzle(x, y); Sfx.ebullet(); } } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'w', 0.35, dt)) { const [x, y] = b.at(30, 51); const gap = rnd(-0.5, 0.5); for (let i = -8; i <= 8; i++) { const a = Math.PI + i * 0.12; if (Math.abs(i * 0.12 - gap) > 0.2) ebullet(x, y, a, 110, ART.ebPink); } Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 2: CRAB MECH (Industrial Core) ----------
function bossCrab() {
  const body = mkCanvas(150, 100, c => {
    ell(c, 82, 50, 50, 34, '#6a4426');
    ell(c, 80, 44, 44, 26, '#8a5a2e');
    panel(c, 60, 28, 46, 22, '#9a6a36', { rivets: true });
    panel(c, 64, 52, 40, 18, '#7a5028', { lines: 5 });
    rect(c, 30, 40, 26, 20, '#5a3a20'); panel(c, 32, 42, 22, 16, '#7a5028');
    for (const [ex, ey] of [[38, 44], [46, 52], [38, 52]]) { rect(c, ex - 1, ey - 1, 6, 5, '#0b0c15'); rect(c, ex, ey, 4, 3, '#ff5a1a'); rect(c, ex, ey, 2, 1, '#ffd27a'); }
    // top cannons
    for (const [gx, gy] of [[70, 10], [94, 6]]) { panel(c, gx, gy, 18, 14, '#6a4426'); panel(c, gx - 22, gy + 4, 24, 5, '#4a3020'); rect(c, gx - 22, gy + 4, 24, 1, '#c88a4a'); }
    // rear thruster housing
    panel(c, 124, 30, 18, 40, '#5a3a20', { lines: 4 });
    rect(c, 70, 60, 30, 2, '#ff8a2a');
  });
  outline(body);
  const legs = [[66, 78], [86, 80], [106, 76]];
  return new Boss({
    name: 'CRAB TITAN', maxhp: 1750, body, core: [44, 50],
    boxes: [[28, 10, 142, 84]],
    lunge: 0,
    move(dt) {
      if (this.lungeT > 0) {
        this.lungeT -= dt;
        const ph = 1 - this.lungeT / 1.6;
        this.x = ph < 0.45 ? lerp(this.x, 140, dt * 3.5) : lerp(this.x, this.tx, dt * 2.5);
        this.y = lerp(this.y, this.ly, dt * 3);
      } else this.defaultMove(dt);
    },
    under(x, y) {
      for (let i = 0; i < 3; i++) { // animated legs
        const [lx, ly] = legs[i]; const k = Math.sin(this.t * 6 + i * 2) * 4;
        g.fillStyle = '#4a3020'; g.fillRect(x + lx, y + ly - 4, 4, 14 + k); g.fillRect(x + lx - 8, y + ly + 9 + k, 12, 3);
        g.fillStyle = '#8a5a2e'; g.fillRect(x + lx, y + ly - 4, 1, 14 + k);
      }
    },
    extra(x, y) {
      // claws (open/close)
      const open = 3 + Math.abs(Math.sin(this.t * (this.lungeT > 0 ? 14 : 3))) * 7;
      for (const s of [-1, 1]) {
        const cy = y + 50 + s * 26;
        g.fillStyle = '#4a3020'; g.fillRect(x + 20, cy - 2, 22, 5);
        poly(g, [[x + 2, cy - open * (s < 0 ? 1 : 0)], [x + 22, cy - 6], [x + 22, cy + 6]], '#9a6a36');
        poly(g, [[x + 2, cy + open * (s > 0 ? 1 : 0)], [x + 22, cy - 4], [x + 22, cy + 7]], '#7a5028');
        g.fillStyle = '#c88a4a'; g.fillRect(x + 10, cy - 1, 10, 1);
      }
      engine(x + 142, y + 42, 14, 5, this.t); engine(x + 142, y + 58, 14, 5, this.t);
      glow(x + 42, y + 50, '#ff5a1a', 12, 0.7);
    },
    pats: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.07, dt)) { const [x, y] = b.at(40, 50); const a = b.t * 2.6; ebullet(x, y, a, 90, (b.cnt++ % 2) ? ART.ebPink : ART.ebYellow); ebullet(x, y, a + TAU / 3, 90, ART.ebPink); ebullet(x, y, a + TAU * 2 / 3, 90, ART.ebYellow); } } },
      { dur: 2.6, fn(b, t, dt) { if (every(b, 'c', 0.22, dt)) { for (const [gx, gy] of [[48, 16], [72, 12]]) { const [x, y] = b.at(gx, gy); ebullet(x, y, aimAt(x, y) + rnd(-0.1, 0.1), 160, ART.ebFlame, { r: 3 }); b.muzzle(x, y); } Sfx.ebullet(); } } },
      { dur: 2.2, fn(b, t, dt) { if (t < dt * 1.5) { b.lungeT = 1.6; b.ly = clamp(P.y, 70, H - 70); Sfx.boom(1); } if (every(b, 'r', 0.5, dt)) { const [x, y] = b.at(80, 50); ring(x, y, 12, 70, b.t, ART.ebOrange); } } },
    ],
    pats2: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.05, dt)) { const [x, y] = b.at(40, 50); const a = b.t * 3.4; for (let k = 0; k < 4; k++) ebullet(x, y, a + k * TAU / 4, 95, k % 2 ? ART.ebPink : ART.ebYellow); const a2 = -b.t * 2.2; ebullet(x, y, a2, 70, ART.ebOrange); } } },
      { dur: 2.2, fn(b, t, dt) { if (t < dt * 1.5) { b.lungeT = 1.6; b.ly = clamp(P.y, 70, H - 70); Sfx.boom(1); } if (every(b, 'c', 0.15, dt)) { for (const [gx, gy] of [[48, 16], [72, 12]]) { const [x, y] = b.at(gx, gy); fan(x, y, 3, 0.4, 150, aimAt(x, y), ART.ebFlame); b.muzzle(x, y); } } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'r', 0.4, dt)) { const [x, y] = b.at(40, 50); ring(x, y, 18, 85, b.cnt++ * 0.17, ART.ebPink); Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 3: BATTLESHIP (Neon Harbor) ----------
function bossBattleship() {
  const body = mkCanvas(200, 84, c => {
    poly(c, [[6, 44], [26, 30], [186, 30], [198, 40], [198, 62], [180, 76], [30, 76], [10, 60]], '#4a4f62');
    panel(c, 30, 34, 150, 18, '#5c6378', { rivets: true }); panel(c, 30, 54, 150, 18, '#3e4356', { lines: 10 });
    for (let x = 40; x < 175; x += 18) { rect(c, x, 58, 10, 4, '#ffd23a'); rect(c, x + 2, 58, 6, 4, '#20232f'); }
    panel(c, 90, 6, 40, 26, '#62687e', { rivets: true }); rect(c, 96, 12, 6, 3, '#5fe3ff'); rect(c, 106, 12, 6, 3, '#5fe3ff'); rect(c, 116, 12, 6, 3, '#5fe3ff');
    rect(c, 108, 0, 2, 7, '#8e94a8'); rect(c, 104, 2, 10, 1, '#8e94a8');
    for (const tx of [44, 150]) { panel(c, tx, 20, 22, 11, '#62687e'); panel(c, tx - 18, 22, 20, 4, '#3b3f52'); panel(c, tx - 18, 27, 20, 3, '#3b3f52'); }
    panel(c, 0, 46, 24, 8, '#3b3f52'); rect(c, 0, 46, 24, 1, '#8e94a8');
    rect(c, 30, 52, 150, 1, '#a040ff'); rect(c, 186, 44, 10, 14, '#a040ff');
    rect(c, 70, 36, 8, 4, '#ff4fd8'); rect(c, 160, 36, 8, 4, '#ff4fd8');
  });
  outline(body);
  return new Boss({
    name: 'BATTLESHIP LEVIATHAN', maxhp: 2100, body, core: [110, 20],
    boxes: [[6, 28, 198, 76], [88, 4, 132, 32]],
    tyBase: 150,
    move(dt) { this.y = lerp(this.y, 150 + Math.sin(this.t * 0.8) * 30, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.4) * 30, dt); },
    extra(x, y) {
      engine(x + 199, y + 50, 18, 8, this.t);
      for (const tx of [26, 132]) glow(x + tx, y + 25, '#ffd23a', 6, 0.5);
      glow(x + 110, y + 14, '#5fe3ff', 10, 0.5);
      // hover thrust
      for (let k = 40; k < 180; k += 35) { glow(x + k, y + 80, '#a040ff', 10, 0.5); g.fillStyle = 'rgba(200,140,255,0.6)'; g.fillRect(x + k - 2, y + 77, 4, 3 + (this.t * 30 + k) % 3); }
    },
    pats: [
      { dur: 3, fn(b, t, dt) { if (every(b, 'a', 0.35, dt)) { for (const [gx, gy] of [[26, 24], [132, 24]]) { const [x, y] = b.at(gx, gy); fan(x, y, 3, 0.3, 140, aimAt(x, y), ART.ebYellow); b.muzzle(x, y); } Sfx.ebullet(); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'm', 0.45, dt)) { const [x, y] = b.at(40 + (b.cnt++ % 6) * 24, 30); ebullet(x, y, -Math.PI / 2, 80, ART.emissile, { homing: 1.8, life: 4.5, r: 3, rot: true }); Sfx.missile(); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'o', 0.12, dt)) { const [x, y] = b.at(2, 50); ebullet(x, y, Math.PI + Math.sin(b.t * 5) * 0.6, 120, ART.ebPink); } if (every(b, 'u', 0.5, dt)) { const [x, y] = b.at(rnd(40, 180), 76); for (let i = 0; i < 5; i++) ebullet(x, y, -Math.PI / 2 - 0.9 + i * 0.12, 150, ART.ebOrange, { ay: 80 }); } } },
    ],
    pats2: [
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'm', 0.25, dt)) { const [x, y] = b.at(40 + (b.cnt++ % 6) * 24, 30); ebullet(x, y, -Math.PI / 2 - 0.4, 90, ART.emissile, { homing: 2, life: 4.5, r: 3, rot: true }); } if (every(b, 'a', 0.5, dt)) { for (const [gx, gy] of [[26, 24], [132, 24]]) { const [x, y] = b.at(gx, gy); fan(x, y, 5, 0.6, 140, aimAt(x, y), ART.ebYellow); b.muzzle(x, y); } } } },
      { dur: 3.2, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 50, warn: 1.0, on: 1.4, dur: 1.4, h: 12 }); if (every(b, 'o', 0.3, dt)) { const [x, y] = b.at(110, 10); ring(x, y, 12, 75, b.t, ART.ebViolet); } } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 's', 0.08, dt)) { const [x, y] = b.at(2, 50); const a = Math.PI + Math.sin(b.t * 4) * 0.9; ebullet(x, y, a, 130, ART.ebPink); ebullet(x, y, a + 0.25, 130, ART.ebOrange); } } },
    ],
  });
}

// ---------- BOSS 4: THUNDER CARRIER (Skyway) ----------
function bossCarrier() {
  const body = mkCanvas(180, 110, c => {
    poly(c, [[10, 40], [40, 16], [150, 12], [178, 30], [178, 80], [150, 98], [40, 94], [10, 70]], '#3e4356');
    panel(c, 44, 20, 100, 24, '#565d74', { rivets: true }); panel(c, 44, 66, 100, 24, '#4a5066', { rivets: true });
    panel(c, 60, 44, 80, 22, '#0f1018'); // hangar
    for (let x = 64; x < 136; x += 8) rect(c, x, 47, 4, 1, '#ffd23a');
    rect(c, 62, 62, 76, 1, '#3fe8ff');
    // main laser cannon
    panel(c, 0, 48, 50, 14, '#62687e', { lines: 6 }); rect(c, 0, 52, 8, 6, '#0b0c15'); rect(c, 1, 53, 6, 4, '#ff4fd8');
    for (const y of [10, 100]) { poly(c, [[70, y], [80, y < 50 ? 0 : 110], [130, y < 50 ? 0 : 110], [140, y]], '#2e3242'); rect(c, 84, y < 50 ? 2 : 106, 40, 2, '#3fe8ff'); }
    panel(c, 150, 26, 26, 58, '#2e3242', { lines: 5 });
    for (const [gx, gy] of [[48, 28], [48, 78]]) { panel(c, gx - 4, gy - 5, 14, 10, '#62687e'); panel(c, gx - 22, gy - 2, 20, 4, '#3b3f52'); }
  });
  outline(body);
  return new Boss({
    name: 'THUNDER CARRIER', maxhp: 2500, body, core: [6, 55],
    boxes: [[10, 12, 178, 98], [0, 46, 52, 64]],
    extra(x, y) {
      for (const yy of [36, 55, 74]) engine(x + 178, y + yy, 18, 6, this.t + yy);
      glow(x + 4, y + 55, '#ff4fd8', 10 + Math.sin(this.t * 10) * 3, 0.8);
      glow(x + 100, y + 55, '#3fe8ff', 20, 0.3);
    },
    pats: [
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'l', 0.55, dt) && E.length < 8) { const [x, y] = b.at(100, 55); const e = spawn(b.cnt++ % 2 ? 'car' : 'scout', x, y, { amp: 25 }); e.carrier = b.cnt % 5 === 0; } if (every(b, 'a', 0.6, dt)) { for (const [gx, gy] of [[26, 28], [26, 78]]) { const [x, y] = b.at(gx, gy); fan(x, y, 3, 0.3, 140, aimAt(x, y), ART.ebYellow); b.muzzle(x, y); } } } },
      { dur: 3.2, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 55, warn: 1.0, on: 1.6, dur: 1.6, h: 16 }); if (t > 1 && every(b, 'r', 0.6, dt)) { for (const [gx, gy] of [[100, 2], [100, 108]]) { const [x, y] = b.at(gx, gy); ring(x, y, 10, 70, b.t, ART.ebCyan); } } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'f', 0.09, dt)) { const [x, y] = b.at(26, b.cnt++ % 2 ? 28 : 78); ebullet(x, y, Math.PI + rnd(-0.6, 0.6), rnd(100, 150), ART.ebPink); b.muzzle(x, y); } } },
    ],
    pats2: [
      { dur: 3.6, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 0, gy: 55, warn: 0.9, on: 2.2, dur: 2.2, h: 14, sweep: 1.6, amp: 60 }); if (every(b, 'a', 0.5, dt)) { for (const [gx, gy] of [[26, 28], [26, 78]]) { const [x, y] = b.at(gx, gy); ebullet(x, y, aimAt(x, y), 150, ART.ebYellow); } } } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'l', 0.4, dt) && E.length < 10) { const [x, y] = b.at(100, 55); spawn('car', x, y + rnd(-10, 10), { carrier: b.cnt++ % 6 === 0 }); } if (every(b, 's', 0.07, dt)) { const [x, y] = b.at(100, 55); ebullet(x, y, b.t * 4, 90, ART.ebCyan); ebullet(x, y, -b.t * 4 + Math.PI, 90, ART.ebPink); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'w', 0.3, dt)) { const [x, y] = b.at(6, 55); for (let i = -6; i <= 6; i++) ebullet(x, y, Math.PI + i * 0.13 + (b.cnt % 2) * 0.065, 120, i % 2 ? ART.ebPink : ART.ebViolet); b.cnt++; Sfx.ebullet(); } } },
    ],
  });
}

// ---------- BOSS 5: PYRAMID CORE (final) ----------
function bossPyramid() {
  const body = mkCanvas(150, 150, c => {
    poly(c, [[75, 2], [148, 148], [2, 148]], '#1e2440');
    poly(c, [[75, 2], [148, 148], [96, 148]], '#151a30');
    for (let y = 14; y < 148; y += 7) {
      const half = (y - 2) / 146 * 73;
      for (let x = 75 - half + 3; x < 75 + half - 3; x += 4) if (((x * 3 + y * 5) % 11) < 5) rect(c, x, y, 2, 1, (x > 75 ? '#2a7aa0' : '#4ac8e8'));
    }
    poly(c, [[75, 2], [77, 2], [4, 148], [1, 148]], '#5a7ac0');
    // core housing
    ell(c, 75, 92, 26, 22, '#0b0c15'); ell(c, 75, 92, 23, 19, '#2a2d3a');
    panel(c, 30, 124, 90, 12, '#3b3f52', { rivets: true });
    for (const [gx, gy] of [[44, 70], [106, 70], [75, 40]]) { ell(c, gx, gy, 7, 7, '#3b3f52'); ell(c, gx, gy, 4, 4, '#0b0c15'); }
  });
  outline(body);
  return new Boss({
    name: 'PYRAMID CORE', maxhp: 3600, body, core: [75, 92],
    boxes: [[40, 50, 110, 148], [60, 10, 90, 50], [10, 110, 140, 148]],
    move(dt) { this.y = lerp(this.y, H / 2 + 4 + Math.sin(this.t * 0.7) * 14, dt * 1.2); this.x = lerp(this.x, this.tx + Math.sin(this.t * 0.35) * 20, dt); },
    extra(x, y) {
      const open = this.rage ? 1 : 0.6;
      const col = this.rage ? '#ff3030' : '#3fe8ff';
      glow(x + 75, y + 92, col, 30, 0.7 + Math.sin(this.t * 6) * 0.2);
      ell(g, x + 75, y + 92, 16, 14 * open, shade(col, -0.3));
      ell(g, x + 75, y + 92, 10, 9 * open, col);
      const px = clamp((P.x - this.x) / 60, -4, 4), py = clamp((P.y - this.y - 20) / 60, -3, 3);
      ell(g, x + 75 + px, y + 92 + py, 4, 4 * open, '#ffffff');
      for (const [gx, gy] of [[44, 70], [106, 70], [75, 40]]) glow(x + gx, y + gy, '#ff4fd8', 6, 0.6 + 0.4 * Math.sin(this.t * 9 + gx));
      // orbiting satellites
      for (let i = 0; i < 4; i++) {
        const a = this.t * 1.4 + i * TAU / 4, ox = x + 75 + Math.cos(a) * 70, oy = y + 90 + Math.sin(a) * 36;
        ell(g, ox, oy, 5, 5, '#3b3f52'); ell(g, ox, oy, 3, 3, '#a040ff'); glow(ox, oy, '#a040ff', 8, 0.6);
      }
      g.fillStyle = '#ff3030'; g.fillRect(x + 74, y - 2, 2, 3);
    },
    pats: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.08, dt)) { const [x, y] = b.at(75, 92); for (let k = 0; k < 5; k++) ebullet(x, y, b.t * 1.8 + k * TAU / 5, 85, ART.ebCyan); } } },
      { dur: 3, fn(b, t, dt) { if (every(b, 'a', 0.25, dt)) { for (const [gx, gy] of [[44, 70], [106, 70], [75, 40]]) { const [x, y] = b.at(gx, gy); ebullet(x, y, aimAt(x, y), 150, ART.ebPink); b.muzzle(x, y, '#ff4fd8'); } } } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'r', 0.5, dt)) { const [x, y] = b.at(75, 92); ring(x, y, 20, 80, b.cnt++ * 0.15, b.cnt % 2 ? ART.ebYellow : ART.ebViolet); Sfx.ebullet(); } if (every(b, 'm', 1.2, dt)) { const [x, y] = b.at(75, 4); ebullet(x, y, -Math.PI / 2 - 0.6, 80, ART.emissile, { homing: 2, life: 4, r: 3, rot: true }); ebullet(x, y, -Math.PI / 2 + 0.6, 80, ART.emissile, { homing: 2, life: 4, r: 3, rot: true }); } } },
      { dur: 3, fn(b, t, dt) { if (t < dt * 1.5) { b.lasers.push({ gx: 44, gy: 70, warn: 1, on: 1.2, dur: 1.2, h: 10 }); b.lasers.push({ gx: 44, gy: 128, warn: 1, on: 1.2, dur: 1.2, h: 10 }); } if (every(b, 'p', 0.7, dt) && E.length < 6) spawn('pod', W + 10, rnd(60, H - 60), {}); } },
    ],
    pats2: [
      { dur: 4, fn(b, t, dt) { if (every(b, 's', 0.06, dt)) { const [x, y] = b.at(75, 92); for (let k = 0; k < 6; k++) { ebullet(x, y, b.t * 2.2 + k * TAU / 6, 90, ART.ebPink); } ebullet(x, y, -b.t * 1.4, 70, ART.ebYellow); ebullet(x, y, -b.t * 1.4 + Math.PI, 70, ART.ebYellow); } } },
      { dur: 3.6, fn(b, t, dt) { if (t < dt * 1.5) b.lasers.push({ gx: 75, gy: 92, warn: 0.8, on: 2.6, dur: 2.6, h: 14, sweep: 1.3, amp: 80 }); if (every(b, 'a', 0.35, dt)) { for (const [gx, gy] of [[44, 70], [106, 70]]) { const [x, y] = b.at(gx, gy); fan(x, y, 3, 0.35, 140, aimAt(x, y), ART.ebViolet); } } } },
      { dur: 3.4, fn(b, t, dt) { if (every(b, 'r', 0.42, dt)) { const [x, y] = b.at(75, 92); ring(x, y, 20, 75 + (b.cnt % 3) * 15, b.cnt++ * 0.13, [ART.ebPink, ART.ebCyan, ART.ebYellow][b.cnt % 3]); Sfx.ebullet(); } } },
      { dur: 3.2, fn(b, t, dt) { if (every(b, 'f', 0.06, dt)) { const [x, y] = b.at(75, 40); ebullet(x, y, Math.PI + Math.sin(b.t * 6) * 1.1, 140, ART.ebFlame, { r: 3 }); } if (every(b, 'm', 0.6, dt)) { const [x, y] = b.at(75, 4); ebullet(x, y, -Math.PI / 2 + rnd(-0.8, 0.8), 80, ART.emissile, { homing: 2.2, life: 4, r: 3, rot: true }); } } },
    ],
  });
}

function createBoss(si) { return [bossGunship, bossCrab, bossBattleship, bossCarrier, bossPyramid][si](); }
