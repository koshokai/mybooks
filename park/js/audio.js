/*
 * 万象乐园 · 环境声（默认关闭）
 * 全部用 WebAudio 现场合成：远处人声般的低语噪声、湖水、白天鸟鸣、夜里虫鸣、偶尔的风铃。
 */
export function createAmbient() {
  let ac = null, master = null, on = false, night = 0, timer = null;

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    // 噪声底：经过带通，像远处的人群 + 风
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 3; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 520; bp.Q.value = 0.6;
    const g = ac.createGain(); g.gain.value = 0.22;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.08;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(bp); bp.connect(g); g.connect(master); src.start();
    // 柔和的和声垫底
    const pad = ac.createGain(); pad.gain.value = 0.035; pad.connect(master);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(pad);
    [196, 246.9, 293.7, 392].forEach((f, i) => {
      const o = ac.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
      const og = ac.createGain(); og.gain.value = 0.25;
      const l2 = ac.createOscillator(), l2g = ac.createGain(); l2.frequency.value = 0.05 + i * 0.013; l2g.gain.value = 0.2;
      l2.connect(l2g); l2g.connect(og.gain); l2.start();
      o.connect(og); og.connect(lp); o.start();
    });
    return true;
  }
  function chirp() {
    if (!ac || !on) return;
    const t = ac.currentTime;
    if (night < 0.5) { // 鸟鸣
      const n = 2 + Math.floor(Math.random() * 4), base = 2200 + Math.random() * 1600;
      for (let i = 0; i < n; i++) {
        const o = ac.createOscillator(), g = ac.createGain();
        const t0 = t + i * (0.09 + Math.random() * 0.05);
        o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t0 + 0.06);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.03, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.08);
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.1);
      }
    } else { // 虫鸣
      const o = ac.createOscillator(), g = ac.createGain(), am = ac.createOscillator(), ag = ac.createGain();
      o.frequency.value = 4200 + Math.random() * 600; am.frequency.value = 28 + Math.random() * 10; ag.gain.value = 0.012;
      g.gain.value = 0; am.connect(ag); ag.connect(g.gain);
      o.connect(g); g.connect(master); o.start(t); am.start(t); o.stop(t + 0.6 + Math.random() * 0.8); am.stop(t + 1.5);
    }
    if (Math.random() < 0.18) { // 风铃
      [1318, 1568, 1976, 2349].forEach((f, i) => {
        if (Math.random() < 0.4) return;
        const o = ac.createOscillator(), g = ac.createGain(), t0 = t + 0.3 + i * 0.12;
        o.frequency.value = f; g.gain.setValueAtTime(0.018, t0); g.gain.exponentialRampToValueAtTime(0.0004, t0 + 1.8);
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 1.9);
      });
    }
  }
  function loop() { clearTimeout(timer); if (!on) return; chirp(); timer = setTimeout(loop, 1200 + Math.random() * 3200); }

  return {
    get on() { return on; },
    toggle() {
      if (!ac && !init()) return false;
      on = !on;
      if (on) { ac.resume(); master.gain.setTargetAtTime(0.9, ac.currentTime, 0.6); loop(); }
      else { master.gain.setTargetAtTime(0, ac.currentTime, 0.2); clearTimeout(timer); setTimeout(() => { if (!on) ac.suspend(); }, 800); }
      return on;
    },
    pause() { if (ac && on) { clearTimeout(timer); ac.suspend(); } },
    resume() { if (ac && on) { ac.resume(); loop(); } },
    setNight(n) { night = n; },
  };
}
