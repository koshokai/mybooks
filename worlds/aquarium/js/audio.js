// 全合成音效：水流底噪、气泡咕嘟、敲玻璃、撒饲料、擦玻璃、换水、购买提示
let ctx = null, master = null, amb = null, bubbleTimer = 0, muted = false, night = 0;

function noiseBuf(sec, brown) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

let vis = 0, stepT = 1, talkT = 2;
export const audio = {
  get on() { return !!ctx && !muted; },
  setMuted(m) {
    muted = m;
    if (!ctx) return;
    master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.3);
    if (!m && ctx.state === "suspended") ctx.resume();
  },
  /** 整体音量慢慢变：睡前用 */
  vol(v, sec = 1) { if (ctx && !muted) master.gain.setTargetAtTime(0.9 * v, ctx.currentTime, sec / 3); },
  start() {
    if (ctx || muted) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    master.gain.setTargetAtTime(0.9, ctx.currentTime, 1.5);
    // 低沉的水声
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(6, true); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.4;
    amb = ctx.createGain(); amb.gain.value = 0.16;
    src.connect(lp).connect(amb).connect(master); src.start();
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 140;
    lfo.connect(lg).connect(lp.frequency); lfo.start();
    // 气泡石的细碎咕嘟声
    const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf(4, false); s2.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1700; bp.Q.value = 1.2;
    const g2 = ctx.createGain(); g2.gain.value = 0.0;
    s2.connect(bp).connect(g2).connect(master); s2.start();
    this._trickle = g2; this._bp = bp;
    if (ctx.state === "suspended") ctx.resume();
  },
  setNight(n) { night = n; },
  /** 每帧调用，随机安排气泡声 */
  tick(dt) { this.tickCrowd(dt);
    if (!ctx || muted) return;
    bubbleTimer -= dt;
    const t = ctx.currentTime;
    if (this._trickle) {
      const v = (0.012 + 0.012 * Math.random()) * (1 - night * 0.5);
      this._trickle.gain.setTargetAtTime(v, t, 0.08);
      this._bp.frequency.setTargetAtTime(1300 + Math.random() * 900, t, 0.1);
    }
    if (bubbleTimer <= 0) {
      bubbleTimer = 0.12 + Math.random() * (0.6 + night);
      this.blip(0.018 + Math.random() * 0.025, 300 + Math.random() * 700);
    }
  },
  /** 开馆时的脚步与远处低低的说话声：客人只听得见 */
  crowd(n) { vis = n; },
  tickCrowd(dt) {
    if (!vis || !ctx || muted) return; stepT -= dt; talkT -= dt;
    if (stepT < 0) { stepT = 1.2 + Math.random() * 14 / vis; const k = 2 + Math.floor(Math.random() * 4), v = 0.012 + Math.random() * 0.014; for (let i = 0; i < k; i++) setTimeout(() => this.noise(0.07, 190 + Math.random() * 90, 1.2, v, "lowpass"), i * (430 + Math.random() * 60)); }
    if (talkT < 0) { talkT = 1.6 + Math.random() * 12 / vis; const f = 260 + Math.random() * 260, k = 3 + Math.floor(Math.random() * 5); for (let i = 0; i < k; i++) setTimeout(() => this.noise(0.13, f * (0.85 + Math.random() * 0.4), 5, 0.018, "bandpass", 0.05), i * 165); }
  },
  blip(vol, f0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.8 + Math.random()), t + 0.07);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.12);
  },
  noise(dur, freq, q, vol, type = "bandpass", attack = 0.005) {
    if (!ctx || muted) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf(Math.max(0.05, dur), false);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
    return f;
  },
  tone(f, dur, vol, type = "sine", when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  },
  tap() {
    if (!ctx || muted) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.2);
    this.noise(0.05, 3200, 2, 0.08);
  },
  sprinkle() {
    for (let i = 0; i < 6; i++) setTimeout(() => this.noise(0.03, 5000 + Math.random() * 3000, 4, 0.05), i * 40 + Math.random() * 30);
    setTimeout(() => this.blip(0.06, 500), 120);
  },
  wipe() { const f = this.noise(0.22, 900 + Math.random() * 500, 0.8, 0.05, "bandpass", 0.06); if (f) f.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.2); },
  pour() {
    if (!ctx || muted) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf(3.6, false);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 700; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.4); g.gain.linearRampToValueAtTime(0.14, t + 2.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    f.frequency.linearRampToValueAtTime(1300, t + 3.2);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 3.6);
    for (let i = 0; i < 18; i++) setTimeout(() => this.blip(0.04, 250 + Math.random() * 500), 200 + Math.random() * 3000);
  },
  chime() { [0, 4, 7, 12].forEach((n, i) => this.tone(659 * Math.pow(2, n / 12), 0.9, 0.07, "sine", i * 0.08)); },
  snip() { this.noise(0.04, 6000, 3, 0.1); setTimeout(() => this.noise(0.04, 7000, 3, 0.08), 70); },
  click() { this.tone(880, 0.08, 0.04, "triangle"); },
  sparkle() { for (let i = 0; i < 5; i++) this.tone(1400 + Math.random() * 1800, 0.35, 0.025, "sine", i * 0.035); },
  whoosh() {
    if (!ctx || muted) return;
    const f = this.noise(2.4, 300, 0.7, 0.12, "bandpass", 0.9); if (f) f.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 2.2);
    [0, 3, 7, 10, 14].forEach((n, i) => this.tone(392 * Math.pow(2, n / 12), 1.4, 0.05, "sine", 0.3 + i * 0.16));
  },
  place() { this.tone(220, 0.25, 0.12, "sine"); this.noise(0.15, 400, 0.7, 0.08, "lowpass"); },
  pop() { if (!ctx || muted) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.06); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g).connect(master); o.start(t); o.stop(t + 0.14); for (let i = 0; i < 4; i++) setTimeout(() => this.blip(0.04, 500 + Math.random() * 600), 60 + i * 55); },
  squirt() { this.noise(0.16, 1500 + Math.random() * 500, 1.4, 0.035, "bandpass", 0.04); },
  happy() { [0, 5, 9].forEach((n, i) => this.tone(784 * Math.pow(2, n / 12), 0.4, 0.055, "sine", i * 0.07)); },
  no() { this.tone(233, 0.18, 0.08, "triangle"); this.tone(196, 0.26, 0.08, "triangle", 0.13); },
  wave() { const f = this.noise(2.6, 500, 0.4, 0.1, "bandpass", 0.9); if (f) f.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 2.4); },
  coin() { this.tone(1319, 0.12, 0.05, "triangle"); this.tone(1760, 0.4, 0.05, "triangle", 0.07); },
  page() { this.noise(0.22, 2600, 0.6, 0.05, "bandpass", 0.08); },
  shutter() { this.noise(0.03, 3800, 1.5, 0.16); setTimeout(() => this.noise(0.05, 2400, 1.2, 0.12), 80); },
  bell() { for (const [m, v, d] of [[1, 0.09, 2.4], [2.01, 0.045, 1.6], [2.99, 0.03, 1.1], [4.2, 0.018, 0.7]]) this.tone(587 * m, d, v); },
  /** 背景音乐：缓慢的和弦垫底，偶尔落下几个音。每个厅一个音阶 */
  music(hall, on = true) { mus.hall = hall; mus.on = on; if (mus.g && ctx) mus.g.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.8); },
  tickMusic(dt) {
    if (!ctx || muted || !mus.on) return; if (!mus.g) { mus.g = ctx.createGain(); mus.lp = ctx.createBiquadFilter(); mus.lp.type = "lowpass"; mus.lp.frequency.value = 1500; const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = 0.43; fb.gain.value = 0.42; mus.g.connect(mus.lp).connect(master); mus.lp.connect(d); d.connect(fb).connect(d); fb.connect(master); }
    const M = MODES[mus.hall] || MODES.jelly, t = ctx.currentTime; mus.t -= dt; mus.p -= dt;
    if (mus.t <= 0) { mus.t = 7.2; const c = M.c[mus.i++ % M.c.length]; for (const n of c) for (const det of [-4, 4]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = M.r * Math.pow(2, n / 12); o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.017, t + 2.4); g.gain.setValueAtTime(0.017, t + 4.6); g.gain.linearRampToValueAtTime(0.0001, t + 8.6); o.connect(g).connect(mus.g); o.start(t); o.stop(t + 8.8); } mus.c = c; }
    if (mus.p <= 0 && mus.c) { mus.p = [0.45, 0.9, 0.9, 1.8, 2.7][Math.floor(Math.random() * 5)]; const n = mus.c[Math.floor(Math.random() * mus.c.length)] + 12 + (Math.random() < 0.3 ? 12 : 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = M.r * Math.pow(2, n / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9); o.connect(g).connect(mus.g); o.start(t); o.stop(t + 2); }
  },
};
const mus = { hall: "jelly", on: true, t: 0, p: 2, i: 0, c: null, g: null };
const MODES = {
  jelly: { r: 146.8, c: [[0, 7, 14, 17], [-4, 3, 10, 15], [-2, 5, 12, 14], [-5, 2, 9, 14]] }, reef: { r: 174.6, c: [[0, 7, 11, 16], [-3, 4, 9, 14], [5, 9, 12, 16], [-5, 2, 7, 14]] }, tide: { r: 164.8, c: [[0, 7, 12, 16], [-5, 4, 11, 14], [-3, 4, 9, 12], [5, 9, 12, 19]] },
  rescue: { r: 155.6, c: [[0, 7, 14, 16], [-3, 7, 12, 16], [-7, 5, 9, 14], [-5, 2, 7, 12]] }, horse: { r: 196, c: [[0, 4, 9, 14], [-5, 2, 7, 11], [-3, 4, 7, 12], [-7, 0, 5, 9]] }, ocean: { r: 110, c: [[0, 7, 14, 19], [-4, 3, 12, 15], [3, 10, 14, 17], [-2, 5, 10, 17]] },
};
