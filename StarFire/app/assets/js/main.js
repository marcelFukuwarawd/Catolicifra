'use strict';
// ============ menus, screens and main loop ============
const Menu = {
  drawList(m, cx, y, sc) {
    sc = sc || 2;
    m.rects = [];
    const lh = sc * 7 + 9;
    m.items.forEach((it, i) => {
      const yy = y + i * lh, sel = i === m.sel, dis = it.disabled && it.disabled();
      const label = typeof it.label === 'function' ? it.label() : it.label;
      const w = Math.max(150, textW(label, sc) + 50);
      m.rects.push({ x: cx - w / 2, y: yy - 4, w, h: lh - 1, i });
      if (sel) {
        g.fillStyle = 'rgba(255,79,216,0.18)'; g.fillRect(cx - w / 2, yy - 4, w, lh - 2);
        g.fillStyle = '#ff4fd8'; g.fillRect(cx - w / 2, yy - 4, 2, lh - 2); g.fillRect(cx + w / 2 - 2, yy - 4, 2, lh - 2);
        g.fillStyle = 'rgba(255,79,216,0.5)'; g.fillRect(cx - w / 2, yy - 4, w, 1); g.fillRect(cx - w / 2, yy + lh - 7, w, 1);
        const bl = (App.t * 4 | 0) % 2;
        text('>', cx - w / 2 + 8 + bl, yy, '#ffd23a', sc, 0);
        text('<', cx + w / 2 - 8 - bl - textW('<', sc), yy, '#ffd23a', sc, 0);
      }
      text(label, cx, yy, dis ? '#4a4f62' : sel ? '#ffd23a' : '#ffffff', sc, 1);
    });
  },
  handle(m) {
    const n = m.items.length;
    const ok = i => !(m.items[i].disabled && m.items[i].disabled());
    if (kpress('ArrowUp', 'KeyW', 'PadUp')) { do m.sel = (m.sel + n - 1) % n; while (!ok(m.sel)); Sfx.move(); }
    if (kpress('ArrowDown', 'KeyS', 'PadDown')) { do m.sel = (m.sel + 1) % n; while (!ok(m.sel)); Sfx.move(); }
    const it = m.items[m.sel];
    if (it.adjust) { if (kpress('ArrowLeft', 'KeyA', 'PadLeft')) { it.adjust(-1); Sfx.move(); } if (kpress('ArrowRight', 'KeyD', 'PadRight')) { it.adjust(1); Sfx.move(); } }
    if (kpress('Enter', 'Space', 'KeyZ', 'PadA', 'PadStart')) { if (ok(m.sel)) { Sfx.select(); (it.fn || (() => it.adjust && it.adjust(1)))(); return; } }
    if (!m.rects) return;
    for (const tp of input.taps) for (const r of m.rects) {
      if (tp.x >= r.x - 10 && tp.x <= r.x + r.w + 10 && tp.y >= r.y - 2 && tp.y <= r.y + r.h + 2) {
        if (!ok(r.i)) return;
        m.sel = r.i; const it2 = m.items[r.i];
        if (it2.adjust) { it2.adjust(tp.x < r.x + r.w / 2 ? -1 : 1); Sfx.move(); }
        else { Sfx.select(); it2.fn(); }
        return;
      }
    }
  },
};

const App = {
  state: 'title', t: 0, titleBg: null, scroll: 0, prev: 'title', fly: -100, endT: 0, endScore: 0, msg: null, logo: null,
  init() {
    buildArt();
    this.logo = titleText('STAR FIRE', 6, '#fff3a0', '#ff6a1a', '#140a22');
    this.logoGlow = tintOf(this.logo, '#ff4fd8');
    this.titleBg = makeBg(0);
    this.mainMenu = {
      sel: 0, items: [
        { label: 'NEW GAME', fn: () => this.startNew() },
        { label: 'CONTINUE', fn: () => this.continueGame(), disabled: () => !Store.get('save', null) },
        { label: 'OPTIONS', fn: () => { this.state = 'options'; this.optMenu.sel = 0; } },
        { label: 'SAIR', fn: () => this.exit() },
      ]
    };
    const row = (n, v) => n.padEnd(12, ' ') + '< ' + String(v).padStart(6, ' ') + ' >';
    const vol = k => ({ label: () => row(k === 'music' ? 'MUSIC' : 'SFX', Opt[k]), adjust: d => { Opt[k] = clamp(Opt[k] + d, 0, 10); Sfx.setVol(); saveOpts(); if (k === 'sfx') Sfx.item(); } });
    this.optMenu = {
      sel: 0, items: [
        vol('music'), vol('sfx'),
        { label: () => row('DIFFICULTY', DIFF[Opt.diff].name), adjust: d => { Opt.diff = (Opt.diff + d + 3) % 3; saveOpts(); } },
        { label: () => row('VIBRATION', Opt.vibe ? 'ON' : 'OFF'), adjust: d => { Opt.vibe = !Opt.vibe; saveOpts(); vibrate(40); } },
        { label: () => row('TOUCH SPEED', Opt.sens + 1), adjust: d => { Opt.sens = clamp(Opt.sens + d, 0, 3); saveOpts(); } },
        { label: () => row('CONTROLLER', pad.name ? 'ON' : 'PAIR'), fn: () => this.openBluetooth() },
        { label: 'BACK', fn: () => { this.state = 'title'; } },
      ]
    };
    this.pauseMenu = {
      sel: 0, items: [
        { label: 'RESUME', fn: () => { G.paused = false; } },
        { label: 'RESTART STAGE', fn: () => { G.paused = false; this.continueGame(); } },
        { label: 'OPTIONS', fn: () => { this.prev = 'game'; this.state = 'options'; } },
        { label: 'MAIN MENU', fn: () => { updateHigh(); this.toTitle(); } },
      ]
    };
    this.overMenu = {
      sel: 0, items: [
        { label: 'CONTINUE', fn: () => this.continueGame() },
        { label: 'MAIN MENU', fn: () => this.toTitle() },
      ]
    };
    this.optMenu.items[this.optMenu.items.length - 1].fn = () => { this.state = this.prev === 'game' ? 'game' : 'title'; this.prev = 'title'; };
    Sfx.playSong('menu');
  },
  // fade to black, run fn while the screen is black (hides loading hitches), fade back in
  transition(fn, label) {
    if (this.fade && this.fade.dir === 1) return;
    this.fade = { a: 0, dir: 1, fn, label: label || '', ran: false, hold: 0 };
  },
  updateFade(dt) {
    const f = this.fade; if (!f) return;
    if (f.dir === 1) {
      f.a = Math.min(1, f.a + dt * 3.2);
      if (f.a >= 1) { f.hold++; if (f.hold >= 2 && !f.ran) { f.ran = true; f.fn(); f.dir = -1; } }
    } else { f.a -= dt * 2.4; if (f.a <= 0) this.fade = null; }
  },
  toTitle() { this.transition(() => { updateHigh(); this.state = 'title'; G = null; Sfx.playSong('menu'); this.mainMenu.sel = 0; }); },
  startNew() { this.transition(() => { Store.set('save', null); newRun(0, null); this.state = 'game'; }, 'STAGE 01'); },
  continueGame() {
    const s = Store.get('save', null);
    if (!s) { this.startNew(); return; }
    this.transition(() => { newRun(s.stage, { score: s.score, pow: s.pow, wpn: s.wpn }); this.state = 'game'; }, 'STAGE ' + String(s.stage + 1).padStart(2, '0'));
  },
  openBluetooth() { // opens Android's Bluetooth settings so the player can pair a gamepad
    if (pad.name) { this.msg = { s: 'CONTROLE: ' + pad.name.toUpperCase().slice(0, 18), t: 2 }; return; }
    if (window.Android && Android.openBluetooth) Android.openBluetooth();
    else this.msg = { s: 'CONECTE O CONTROLE NO BLUETOOTH', t: 2.5 };
  },
  exit() {
    updateHigh();
    if (window.Android && Android.exit) Android.exit();
    else this.msg = { s: 'OBRIGADO POR JOGAR!', t: 2 };
  },
  goEnding(score) { updateHigh(); this.state = 'ending'; this.endT = 0; this.endScore = score; this.endBg = this.endBg || makeBg(4); Sfx.playSong('clear'); },

  update(dt) {
    this.t += dt;
    this.updateFade(dt);
    if (this.fade && this.fade.dir === 1) { input.taps.length = 0; input.kp = {}; input.bpress = {}; }
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.state === 'title') {
      this.scroll += dt * 30;
      Menu.handle(this.mainMenu);
    } else if (this.state === 'options') {
      this.scroll += dt * 30;
      Menu.handle(this.optMenu);
      if (kpress('Escape', 'Backspace', 'PadB')) this.optMenu.items[this.optMenu.items.length - 1].fn();
    } else if (this.state === 'game') {
      if (input.bpress.pause || kpress('Escape', 'KeyP', 'PadStart', 'PadSelect') || (G.paused && kpress('PadB'))) { G.paused = !G.paused; this.pauseMenu.sel = 0; Sfx.select(); }
      else if (G.paused) Menu.handle(this.pauseMenu);
      else if (G.phase === 'gameover') { if (G.phaseT > 1) Menu.handle(this.overMenu); }
      updateGame(dt);
    } else if (this.state === 'ending') {
      this.endT += dt; this.scroll += dt * 25;
      if (this.endT > 14 && (input.taps.length || kpress('Enter', 'Space', 'PadA', 'PadStart'))) this.toTitle();
    }
  },
  draw(dt) {
    if (this.state === 'game') {
      drawGame(dt);
      if (G.paused) {
        g.fillStyle = 'rgba(4,4,12,0.7)'; g.fillRect(0, 0, W, H);
        text('PAUSE', W / 2, 62, '#5fd8ff', 4, 1);
        Menu.drawList(this.pauseMenu, W / 2, 112);
      }
    } else if (this.state === 'title' || this.state === 'options') this.drawTitle(dt);
    else if (this.state === 'ending') this.drawEnding(dt);
    if (this.fade) {
      g.globalAlpha = clamp(this.fade.a, 0, 1); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      if (this.fade.label && this.fade.a > 0.6) text(this.fade.label, W / 2, H / 2 - 7, '#5fd8ff', 2, 1);
    }
    if (this.msg) { g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(0, H / 2 - 14, W, 28); text(this.msg.s, W / 2, H / 2 - 7, '#ffd23a', 2, 1); }
  },
  drawTitle(dt) {
    drawBg(this.titleBg, this.scroll, this.t, dt);
    // fly-by ship
    this.fly += dt * 90;
    if (this.fly > W + 400) this.fly = -200;
    const fy = 150 + Math.sin(this.t * 1.3) * 18;
    if (this.fly > -60 && this.fly < W + 60) {
      const x = this.fly | 0, y = fy | 0;
      glow(x + 4, y + 17, '#2a8cff', 12 + Math.sin(this.t * 40) * 2, 0.6);
      g.drawImage(ART.player, x, y);
    }
    drawFg(this.titleBg, this.t, dt);
    // top & bottom bars
    g.fillStyle = 'rgba(8,9,18,0.9)'; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 15, W, 15);
    g.fillStyle = 'rgba(60,70,110,0.5)'; g.fillRect(0, 16, W, 1); g.fillRect(0, H - 15, W, 1);
    text('1UP', 6, 5, '#5fd8ff', 1, 0); scoreText(0, 30, 5, '#ffffff', '#5a6070');
    text('HIGH', W / 2 - 52, 5, '#ffd23a', 1, 0); scoreText(Store.get('high', 3500000), W / 2 - 24, 5, '#ffffff', '#5a6070');
    text('CREDIT ' + String(DIFF[Opt.diff].credits).padStart(2, '0'), W - 6, 5, '#ffffff', 1, 2);
    text('© 2026 STAR FIRE', 6, H - 11, '#8e94a8', 1, 0);
    text('DIFFICULTY: ' + DIFF[Opt.diff].name, W - 6, H - 11, '#ffd23a', 1, 2);

    if (this.state === 'title') {
      // logo
      const lx = Math.round(W / 2 - this.logo.width / 2), ly = 30 + Math.round(Math.sin(this.t * 2) * 2);
      g.fillStyle = 'rgba(8,9,18,0.55)'; g.fillRect(0, ly - 6, W, this.logo.height + 26);
      g.fillStyle = '#ff4fd8'; g.fillRect(0, ly - 6, W, 1); g.fillStyle = '#3fe8ff'; g.fillRect(0, ly + this.logo.height + 19, W, 1);
      g.globalAlpha = 0.35 + 0.15 * Math.sin(this.t * 3);
      g.globalCompositeOperation = 'lighter';
      for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.drawImage(this.logoGlow, lx + ox, ly + oy);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.drawImage(this.logo, lx, ly);
      // shine sweep
      const sh = ((this.t * 120) % (W + 200)) - 100;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5;
      g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) poly(g, [[sh + i * 6, ly], [sh + i * 6 + 3, ly], [sh + i * 6 - 12, ly + this.logo.height], [sh + i * 6 - 15, ly + this.logo.height]], 'rgba(255,255,255,0.35)');
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      text('- NEON STORM ASSAULT -', W / 2, ly + this.logo.height + 8, '#3fe8ff', 1, 1);
      g.fillStyle = 'rgba(8,9,18,0.6)'; g.fillRect(W / 2 - 95, 124, 190, 4 * 23 + 6);
      Menu.drawList(this.mainMenu, W / 2, 130);
      if ((this.t * 2 | 0) % 2) text('TOQUE PARA SELECIONAR', W / 2, H - 28, '#8e94a8', 1, 1);
    } else {
      g.fillStyle = 'rgba(6,6,14,0.78)'; g.fillRect(W / 2 - 170, 26, 340, 220);
      g.strokeStyle = '#ff4fd8'; g.strokeRect(W / 2 - 169.5, 26.5, 339, 219);
      text('OPTIONS', W / 2, 36, '#5fd8ff', 3, 1);
      Menu.drawList(this.optMenu, W / 2, 70, 2);
      text('TOQUE < > PARA AJUSTAR', W / 2, 228, '#8e94a8', 1, 1);
    }
  },
  drawEnding(dt) {
    if (!this.endBg) this.endBg = makeBg(4);
    drawBg(this.endBg, this.scroll, this.t, dt);
    drawFg(this.endBg, this.t, dt);
    g.fillStyle = 'rgba(4,4,12,0.55)'; g.fillRect(0, 0, W, H);
    const lines = [
      ['CONGRATULATIONS!', '#ffd23a', 3], ['', '', 1],
      ['THE PYRAMID CORE HAS FALLEN.', '#ffffff', 1], ['THE NEON CITY IS FREE AGAIN.', '#ffffff', 1], ['', '', 1],
      ['FINAL SCORE', '#5fd8ff', 1], [fmtScore(this.endScore), '#ffd23a', 2], ['', '', 1],
      ['STAR FIRE', '#ff4fd8', 2], ['THANK YOU FOR PLAYING!', '#ffffff', 1],
    ];
    let y = H - this.endT * 22;
    y = Math.max(y, 40);
    for (const [s, c, sc] of lines) { if (s) text(s, W / 2, y, c, sc, 1); y += sc * 7 + 8; }
    const x = ((this.endT * 70) % (W + 200)) - 100;
    glow(x + 4, 30 + 17, '#2a8cff', 12 + Math.sin(this.t * 40) * 2, 0.6); g.drawImage(ART.player, x | 0, 30);
    if (this.endT > 14 && (this.t * 2 | 0) % 2) text('TOQUE PARA VOLTAR', W / 2, H - 20, '#8e94a8', 1, 1);
  },
};

// ---- Android hooks ----
window.onAndroidBack = function () {
  if (App.state === 'game') { if (G.phase !== 'gameover') G.paused = !G.paused; }
  else if (App.state === 'options') App.optMenu.items[App.optMenu.items.length - 1].fn();
  else if (App.state === 'ending') App.toTitle();
};
window.onAndroidPause = function () { if (App.state === 'game' && G && G.phase !== 'gameover') G.paused = true; Sfx.suspend(); };
window.onAndroidResume = function () { Sfx.resume(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAndroidPause(); else window.onAndroidResume(); });

// ---- main loop (fixed 60Hz logic) ----
let last = performance.now(), acc = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 4) {
    updatePad(); App.update(STEP); endFrameInput();
    acc -= STEP; steps++;
  }
  if (steps === 4) acc = 0;
  try { App.draw(STEP * steps); } catch (e) { console.error(e); }
  present();
}
loadGfx(() => { App.init(); requestAnimationFrame(frame); });
