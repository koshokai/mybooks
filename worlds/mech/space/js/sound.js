/* 太空关的声音。总线：音乐（两层，随战况推拉）→ 低通 → 音量；音效 → 压缩；两路进总限幅。
   说话、大爆炸时音乐自动让开；远处的声音更闷、混响更多；引擎声跟着速度走。第一次点屏幕后才启动（浏览器规定）。 */
const A = "assets/audio/", clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TUNED = /^(clear|mission|fail|relay|unlock|lockx|good|inbound|radio|heal|parryx|ui|card|type)/;          // 有音高的不随机变速
const ALIAS = { shot: "pulse", rail: "railgun", cannon: "bigshot", smg: "vulcan", eshot: "foe", mhit: "hitm", block: "shieldhit", hurt: "hurtx", boom: "boomS", boom2: "boomL", dash: "dodge", missiles: "volley", missile: "mlaunch", slash: "blade", slash2: "blade", cleave: "bladehit", cleave2: "bladehit", parry: "parryx", break: "wreck", beam: "foebeam", lock: "lockx" };
const GAP = { w_ting_hit: 0.07, w_lan_hit: 0.06, w_sui_hit: 0.12, vulcan: 0.05, foe: 0.05, hitm: 0.05, hitw: 0.06, boomS: 0.07, boomF: 0.12, boomL: 0.12, allyb: 0.09, ciws: 0.12, shieldhit: 0.07, type: 0.02 };    // 同一种声音最短间隔
const DUCK = { w_sui: 0.22, w_sui_hit: 0.15, boomL: 0.45, salvo: 0.6, railgun: 0.25, parryx: 0.4, wreck: 0.35, volley: 0.3, riftx: 0.5, hurtx: 0.2, burst: 0.5, bigshot: 0.2 };                 // 音乐让开多少
const STEMS = { x_battle: 1, x_ace: 1, x_final: 1 };
export function createSound(opt = {}) {
  let ctx = null, out, lim, mus, musF, sfxG, comp, rev = null, buf = null, map = null, gbuf = null, off = 0, muted = false, paused = false, cur = null, want = null, live = 0, duck = 0, talk = 0, inten = 0, tick = 0; const files = {}, tracks = {}, last = {}, groups = {}, lp = {}, rr = {}, vol = { m: 1, s: 1 };
  try { muted = localStorage.getItem("wx.mech.mute") === "1"; } catch {}
  const get = (u, f = "arrayBuffer") => fetch(A + u).then((r) => { if (!r.ok) throw 0; return r[f](); });
  const raw = (n) => { const u = STEMS[n] ? [n + "_a.mp3", n + "_b.mp3"] : [n + ".mp3"]; return (files[n] ||= Promise.all(u.map((q) => get(q))).catch((e) => { delete files[n]; throw e; })); };
  const sheet = () => (files.sheet ||= Promise.all([get("x_sfx.mp3"), get("x_sfx.json", "json")]).catch((e) => { delete files.sheet; throw e; }));
  const ramp = (p, v, k) => p.setTargetAtTime(v, ctx.currentTime, k);
  function graph() {
    lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.85; lim.connect(out); out.connect(ctx.destination);
    mus = ctx.createGain(); mus.gain.value = 0.85 * vol.m; musF = ctx.createBiquadFilter(); musF.type = "lowpass"; musF.frequency.value = 18000; musF.Q.value = 0.3; mus.connect(musF); musF.connect(lim);
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.14; sfxG = ctx.createGain(); sfxG.gain.value = 0.48 * vol.s; comp.connect(sfxG); sfxG.connect(lim);
    // 混响：1.3 秒，自己算的脉冲
    const n = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const k = i / n; l += ((Math.random() * 2 - 1) - l) * (0.5 - 0.4 * k); d[i] = l * Math.exp(-5.5 * k) * Math.min(1, i / 300); } }
    rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.55; rev.connect(rg); rg.connect(comp);
  }
  async function loadSheet() {
    const [a, j] = await sheet(), b = await ctx.decodeAudioData(a.slice(0)); map = j; for (const k in j) { const g = k.replace(/\d$/, ""); (groups[g] ||= []).push(k); }
    // 各家浏览器解码 mp3 会多出几十毫秒空白：找到第一枪真正的起点，整体对齐，按下就响
    const d = b.getChannelData(0), m = Math.floor(b.sampleRate * 0.2); let pk = 0; for (let i = 0; i < m; i++) pk = Math.max(pk, Math.abs(d[i])); let i0 = 0; while (i0 < m && Math.abs(d[i0]) < pk * 0.3) i0++; off = clamp(i0 / b.sampleRate - j.pulse0[0] - 0.001, -0.01, 0.12); buf = b; delete files.sheet;
    // 三台机体的开火声（和地面篇同一份，src/sfx_guns.py）
    Promise.all([get("gun.mp3"), get("gun.json", "json")]).then(async ([a, m]) => { gbuf = await ctx.decodeAudioData(a.slice(0)); for (const k in m) { map[k] = [...m[k], 1]; groups[k] = [k]; } }).catch(() => {});
    for (const n of ["eng", "burn", "jet", "hum", "heart"]) { const q = j[n + "_lp"], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = q[0] + off; s.loopEnd = q[0] + off + q[1]; g.gain.value = 0; s.connect(g); g.connect(comp); s.start(0, s.loopStart); lp[n] = { s, g }; }
  }
  const api = {
    get muted() { return muted; }, get ready() { return !!buf; }, get state() { return { live, inten, duck, track: cur && cur.name, decoded: Object.keys(tracks), off, ctx: ctx && ctx.state }; }, vol,
    has: (n) => !!(map && (groups[ALIAS[n] || n])),
    preload() { sheet().catch(() => {}); raw("s_deck").catch(() => {}); },
    preloadBattle() { for (const n of ["calm", "s_cruise", "x_battle"]) raw(n).catch(() => {}); },
    async unlock() {
      if (ctx) { if (ctx.state !== "running" && !paused) { const p = ctx.resume(); p && p.catch && p.catch(() => {}); } return; }
      const C = opt.ctx ? null : window.AudioContext || window.webkitAudioContext; if (!C && !opt.ctx) return; ctx = opt.ctx || new C({ latencyHint: "interactive" }); graph(); if (!opt.ctx) { const p = ctx.resume(); p && p.catch && p.catch(() => {}); }
      if (want) { const w = want; want = null; api.music(w); } for (let i = 0; i < 3 && !buf; i++) try { await loadSheet(); } catch { await new Promise((r) => setTimeout(r, 1500)); }
    },
    /** n 名字、g 音量、pan 左右、rate 变速、far 0–1 远近 */
    play(n, g = 1, pan = 0, rate = 0, far = 0, at = 0) {
      if (!ctx || !buf || muted || paused || g < 0.03) return; n = ALIAS[n] || n; const L = groups[n]; if (!L) return; const t = at || ctx.currentTime; if (last[n] !== undefined && t - last[n] < (GAP[n] || 0.035)) return; if (live > 30 || (live > 20 && g < 0.4)) return; last[n] = t;
      const q = map[L[(rr[n] = ((rr[n] || 0) + 1 + (L.length > 2 && Math.random() < 0.4 ? 1 : 0)) % L.length)]], s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = q[2] ? gbuf : buf; s.playbackRate.value = n === "w_ting" ? 1 : (rate || 1) * (TUNED.test(n) ? 1 : 0.95 + Math.random() * 0.1); a.gain.value = Math.min(1.3, g); let o = s;
      if (far > 0.12) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 0.2; f.frequency.value = 16000 * Math.pow(0.075, clamp(far, 0, 1)); s.connect(f); o = f; } o.connect(a); o = a; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; a.connect(p); o = p; }
      o.connect(comp); const w = 0.05 + 0.5 * far; if (q[1] > 0.3 && w > 0.08) { const e = ctx.createGain(); e.gain.value = w; o.connect(e); e.connect(rev); } live++; s.onended = () => { live--; o.disconnect(); }; s.start(t, Math.max(0, q[2] ? q[0] : q[0] + off), q[1]);
      if (DUCK[n]) duck = Math.max(duck, DUCK[n] * Math.min(1, g) * (1 - far * 0.7));
    },
    async music(name, fade = 1.2) {
      if (name === want && name) return; want = name; if (!ctx) return;
      if (name) { try { if (!tracks[name]) { const L = await raw(name); if (want !== name) return; const b = []; for (const r of L) b.push(await ctx.decodeAudioData(r.slice(0))); tracks[name] = b; } } catch { if (want === name) { want = null; setTimeout(() => { if (want === null && !opt.ctx) api.music(name); }, 4000); } return; } if (want !== name) { if (!cur || cur.name !== name) delete tracks[name]; return; } }
      const t = ctx.currentTime + 0.02; if (cur) { const c = cur; cur = null; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + fade); for (const s of c.s) s.stop(t + fade + 0.1); c.s[0].onended = () => { c.g.disconnect(); if (!cur || cur.name !== c.name) delete tracks[c.name]; }; } // 放完就把解码后的音乐还给内存
      if (!name) return; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (STEMS[name] ? 0.15 : fade)); g.connect(mus);
      const lay = [], src = tracks[name].map((b, i) => { const s = ctx.createBufferSource(), l = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.125; s.loopEnd = b.duration - 0.075; l.gain.value = i ? inten : 1; s.connect(l); l.connect(g); s.start(t, 0.125); lay.push(l); return s; }); cur = { name, g, s: src, lay };
    },
    /** 每帧：引擎、心跳、音乐层次、让位。o = { on, v 速度比, boost, jet, over, hp, slow, talk, inten } */
    update(o, dt) {
      if (!ctx) return; duck *= Math.exp(-dt * 3.2); talk += ((o.talk ? 1 : 0) - talk) * Math.min(1, dt * 6); inten += (o.inten - inten) * Math.min(1, dt * (o.inten > inten ? 1.6 : 0.28)); tick += dt; if (tick < 0.05) return; tick = 0;
      ramp(mus.gain, 0.85 * vol.m * (1 - 0.32 * talk) * (1 - duck), duck > 0.1 ? 0.03 : 0.12); ramp(musF.frequency, o.slow ? 650 : o.hp < 0.25 && o.on ? 3200 : 18000, 0.12); ramp(sfxG.gain, 0.48 * vol.s * (1 - 0.12 * talk), 0.08);
      if (cur && cur.lay[1]) { const k = clamp(inten, 0, 1); ramp(cur.lay[1].gain, k * k * (3 - 2 * k), 0.25); ramp(cur.lay[0].gain, 1 + 0.3 * (1 - k), 0.25); }
      if (!lp.eng) return; const v = clamp(o.v, 0, 1.6), on = o.on ? (o.slow ? 0.35 : 1) : 0, J = o.jet ? 1 : 0; const set = (n, g, r) => { ramp(lp[n].g.gain, g * on, 0.07); if (r) ramp(lp[n].s.playbackRate, r, 0.1); };
      set("eng", (1 - J) * (o.over ? 0.03 : 0.07 + 0.13 * Math.min(1, v)), 0.8 + 0.35 * v); set("burn", o.over ? 0 : o.boost ? 0.34 : J * 0.07, 0.85 + 0.25 * v); set("jet", J * (0.13 + 0.1 * v), 0.75 + 0.4 * v); set("hum", 0.05); set("heart", o.hp < 0.25 && o.hp > 0 ? 0.6 : 0, o.hp < 0.12 ? 1.35 : 1.1);
    },
    setVol(k, v) { vol[k] = clamp(v, 0, 1.5); tick = 1; if (ctx) { ramp(k === "m" ? mus.gain : sfxG.gain, (k === "m" ? 0.85 : 0.48) * vol[k], 0.05); } },
    setMuted(m) { muted = m; try { localStorage.setItem("wx.mech.mute", m ? "1" : "0"); } catch {} if (ctx) ramp(out.gain, m ? 0 : 0.85, 0.04); },
    pause(p) { paused = p; if (ctx) { const q = p ? ctx.suspend() : ctx.resume(); q && q.catch && q.catch(() => {}); } },
  };
  // iPhone：来电、锁屏、切到别的应用之后，系统会把声音掐掉；回来后第一次碰屏幕就接上
  if (!opt.ctx) { for (const e of ["touchend", "pointerup", "keydown"]) addEventListener(e, () => { if (!muted || ctx) api.unlock(); }, { passive: true, capture: true }); document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!paused) { const p = ctx.resume(); p && p.catch && p.catch(() => {}); } }); }
  return api;
}
