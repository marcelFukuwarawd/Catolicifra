'use strict';
// ============ procedural audio: sfx + synthwave sequencer ============
const Sfx = (function () {
  let ac = null, master, sfxBus, musBus, noiseBuf;
  const lastPlay = {};
  function unlock() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
        sfxBus = ac.createGain(); sfxBus.connect(comp);
        musBus = ac.createGain(); musBus.connect(comp);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setVol();
      } catch (e) { ac = null; return; }
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function setVol() {
    if (!ac) return;
    sfxBus.gain.value = (Opt.sfx / 10) * 0.55;
    musBus.gain.value = (Opt.music / 10) * 0.32;
  }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }

  function env(gn, t, a, d, peak) {
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(peak, t + a);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, dur, vol, bus, when) {
    if (!ac) return;
    const t = when || ac.currentTime;
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(gn, t, 0.005, dur, vol);
    o.connect(gn); gn.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, fType, f0, f1, bus, when) {
    if (!ac) return;
    const t = when || ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    s.playbackRate.value = 1;
    const f = ac.createBiquadFilter(); f.type = fType; f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const gn = ac.createGain(); env(gn, t, 0.003, dur, vol);
    s.connect(f); f.connect(gn); gn.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  function throttle(k, ms) {
    const n = performance.now();
    if (lastPlay[k] && n - lastPlay[k] < ms) return false;
    lastPlay[k] = n; return true;
  }
  const S = {
    shot(type) {
      if (!throttle('shot', 70)) return;
      if (type === 0) tone('square', 880, 300, 0.06, 0.05);
      else if (type === 1) tone('sawtooth', 1400, 600, 0.07, 0.04);
      else tone('triangle', 1100, 1700, 0.06, 0.06);
    },
    missile() { if (throttle('mis', 120)) noise(0.18, 0.08, 'bandpass', 1500, 400); },
    hit() { if (throttle('hit', 45)) tone('square', 300, 120, 0.04, 0.04); },
    boom(size) {
      if (!throttle('boom' + size, size > 1 ? 60 : 40)) return;
      if (size >= 2) { noise(1.2, 0.5, 'lowpass', 1800, 60); tone('sine', 120, 30, 0.9, 0.5); }
      else if (size === 1) { noise(0.5, 0.32, 'lowpass', 2500, 100); tone('sine', 160, 40, 0.35, 0.3); }
      else noise(0.25, 0.18, 'lowpass', 3000, 200);
    },
    power() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.08, 0.06, sfxBus, ac && ac.currentTime + i * 0.05)); },
    item() { [660, 990].forEach((f, i) => tone('triangle', f, f, 0.1, 0.09, sfxBus, ac && ac.currentTime + i * 0.06)); },
    hurt() { noise(0.35, 0.35, 'lowpass', 900, 80); tone('sawtooth', 200, 50, 0.3, 0.2); },
    shieldHit() { tone('sine', 1200, 300, 0.2, 0.15); },
    special() { noise(1.0, 0.35, 'bandpass', 300, 3000); tone('sawtooth', 80, 800, 0.9, 0.15); },
    laser() { tone('sawtooth', 200, 90, 1.2, 0.12); noise(1.2, 0.12, 'highpass', 4000, 2000); },
    tick() { tone('square', 1600, 1600, 0.025, 0.04); },
    swap() { tone('square', 440, 880, 0.06, 0.07); },
    select() { tone('square', 660, 660, 0.05, 0.08); tone('square', 990, 990, 0.08, 0.08, sfxBus, ac && ac.currentTime + 0.05); },
    move() { tone('square', 520, 520, 0.04, 0.05); },
    warning() {
      if (!ac) return;
      for (let i = 0; i < 6; i++) { tone('square', 880, 880, 0.22, 0.09, sfxBus, ac.currentTime + i * 0.5); tone('square', 660, 660, 0.22, 0.09, sfxBus, ac.currentTime + i * 0.5 + 0.25); }
    },
    ebullet() { if (throttle('eb', 110)) tone('triangle', 700, 500, 0.05, 0.025); },
    thunder() { noise(2.0, 0.25, 'lowpass', 400, 40); },
  };

  // ---------------- music ----------------
  // each song: bpm, progression (semitone roots from A), arp pattern, bass pattern, lead (optional)
  const SONGS = {
    menu: { bpm: 100, base: 45, prog: [0, 0, -4, -4, -7, -7, -2, -2], minor: true, arp: [0, 7, 12, 15, 12, 7, 3, 7], bassP: [1, 0, 0, 1, 0, 0, 1, 0], drums: 1, lead: [12, null, 15, null, 19, null, 17, 15, 12, null, null, null, 10, null, 12, null] },
    s1: { bpm: 128, base: 45, prog: [0, 0, -4, -4, -2, -2, -5, -5], minor: true, arp: [0, 12, 7, 12, 3, 12, 7, 15], bassP: [1, 1, 0, 1, 1, 0, 1, 1], drums: 2, lead: [12, null, 12, 15, null, 19, null, 17, null, 15, 12, null, 10, null, 12, null] },
    s2: { bpm: 136, base: 40, prog: [0, 0, 1, 1, 0, 0, -2, -1], minor: true, arp: [0, 7, 0, 12, 0, 7, 13, 12], bassP: [1, 0, 1, 1, 1, 0, 1, 1], drums: 2, lead: [12, 13, 12, null, 7, null, 10, null, 12, null, 15, 13, 12, null, null, null] },
    s3: { bpm: 124, base: 43, prog: [0, 0, -3, -3, -7, -7, -5, -5], minor: true, arp: [0, 7, 10, 12, 15, 12, 10, 7], bassP: [1, 0, 1, 0, 1, 0, 1, 1], drums: 2, lead: [15, null, 14, null, 12, null, 10, 12, null, null, 7, null, 10, null, 12, null] },
    s4: { bpm: 142, base: 47, prog: [0, 0, -4, -4, -2, -2, 3, 1], minor: true, arp: [0, 12, 3, 12, 7, 12, 10, 12], bassP: [1, 1, 1, 0, 1, 1, 1, 0], drums: 2, lead: [12, null, 15, 17, 19, null, 17, 15, 17, null, 12, null, 15, null, 10, null] },
    s5: { bpm: 148, base: 41, prog: [0, 0, 1, 1, -2, -2, -4, -5], minor: true, arp: [0, 3, 7, 12, 15, 12, 7, 3], bassP: [1, 1, 1, 1, 1, 1, 1, 1], drums: 2, lead: [12, 15, 19, 24, 22, 19, 15, 17, 19, null, 15, null, 12, null, 13, null] },
    boss: { bpm: 152, base: 40, prog: [0, 0, 1, 1, 0, 0, 6, 5], minor: true, arp: [0, 12, 0, 13, 0, 12, 7, 6], bassP: [1, 1, 1, 1, 1, 1, 1, 1], drums: 3, lead: [12, null, 13, null, 12, null, 18, 17, 12, null, 13, 15, 13, null, 12, null] },
    clear: { bpm: 120, base: 48, prog: [0, 5, 7, 12], minor: false, arp: [0, 4, 7, 12, 16, 12, 7, 4], bassP: [1, 0, 1, 0, 1, 0, 1, 0], drums: 1, lead: null, once: 32 },
    over: { bpm: 80, base: 45, prog: [0, -2, -4, -5], minor: true, arp: [0, 3, 7, 3, 0, 3, 7, 3], bassP: [1, 0, 0, 0, 1, 0, 0, 0], drums: 0, lead: null },
  };
  let cur = null, curName = '', step = 0, nextT = 0, timer = null;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function playSong(name) {
    if (curName === name) return;
    curName = name; cur = SONGS[name] || null; step = 0;
    if (ac) nextT = ac.currentTime + 0.08;
    if (!timer) timer = setInterval(sched, 25);
  }
  function stopMusic() { cur = null; curName = ''; }
  function mtone(type, freq, t, dur, vol, cutoff) {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.value = freq;
    let node = o;
    if (cutoff) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 6; o.connect(f); node = f; }
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(gn); gn.connect(musBus); o.start(t); o.stop(t + dur + 0.02);
  }
  function sched() {
    if (!ac || !cur || ac.state !== 'running') return;
    if (nextT < ac.currentTime - 0.2) nextT = ac.currentTime + 0.05;
    const sp = 60 / cur.bpm / 4; // 16ths
    while (nextT < ac.currentTime + 0.12) {
      const s = step, bar = Math.floor(s / 16) % cur.prog.length, i16 = s % 16;
      const root = cur.base + cur.prog[bar];
      const t = nextT;
      // bass (8ths)
      if (i16 % 2 === 0 && cur.bassP[(i16 / 2) % 8]) mtone('sawtooth', mtof(root - 12), t, sp * 1.8, 0.22, 500 + 300 * Math.sin(s / 16));
      // arp
      mtone('square', mtof(root + 12 + cur.arp[i16 % 8]), t, sp * 0.9, 0.05, 2600);
      // lead
      if (cur.lead && Math.floor(s / 64) % 2 === 1) {
        const n = cur.lead[i16];
        if (n !== null && n !== undefined) { mtone('sawtooth', mtof(root + 12 + n), t, sp * 1.9, 0.07, 3200); mtone('square', mtof(root + 12 + n) * 1.005, t, sp * 1.9, 0.03, 2000); }
      }
      // drums
      const d = cur.drums;
      if (d >= 1 && i16 % 4 === 0) { // kick
        const o = ac.createOscillator(), gn = ac.createGain();
        o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        gn.gain.setValueAtTime(0.55, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(gn); gn.connect(musBus); o.start(t); o.stop(t + 0.2);
      }
      if (d >= 2 && (i16 === 4 || i16 === 12)) noise(0.14, 0.25, 'bandpass', 1800, 1200, musBus, t);
      if (d >= 1 && i16 % 2 === 1) noise(0.03, 0.08, 'highpass', 8000, 8000, musBus, t);
      if (d >= 3 && i16 % 4 === 2) noise(0.03, 0.1, 'highpass', 9000, 9000, musBus, t);
      nextT += sp; step++;
      if (cur.once && step >= cur.once) { cur = null; break; }
    }
  }
  return Object.assign(S, { unlock, setVol, suspend, resume, playSong, stopMusic, get ready() { return !!ac; } });
})();
