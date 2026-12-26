/* 声音：一份音效合集 + 两首无缝循环的音乐。第一次点击屏幕后才会启动（浏览器规定）。 */
const A = "assets/audio/";
const TUNED = { clear: 1, mission: 1, fail: 1, relay: 1, core: 1, unlock: 1, lamp: 1 }; // 有音高的，不做随机变速
/* 重金属层：原来的音效下面再垫一声钢板 / 重锤（src/sfx_metal.py 生成）。[声音, 音量, 换着用的另一个] */
const HEAVY = { cleave: ["clang", 0.85, "clang_b"], cleave2: ["clang2", 1], slam: ["sub", 0.9], land: ["stomp", 0.95], step: ["foot", 0.9, "foot_b"], bigstep: ["stomp", 0.85], boom: ["mboom", 0.85], boom2: ["sub", 1], burst: ["sub", 0.9], mhit: ["mboom", 0.8], break: ["clang2", 0.55], parry: ["clang", 0.8], block: ["clang_b", 0.45], hurt: ["clang_b", 0.5] };
export function createAudio() {
  let ctx = null, master, mus, sfxG, comp, buf = null, map = null, hb = null, hm = null, gb = null, gm = null, muted = false, cur = null, want = null; const tracks = {}, last = {};
  try { muted = localStorage.getItem("wx.mech.mute") === "1"; } catch {}
  const get = (u) => fetch(A + u).then((r) => r.arrayBuffer());
  const files = { sfx: null, map: null }; const voice = (b, at, g, rate, pan) => { const t = ctx.currentTime, s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; a.gain.value = Math.min(1.3, g); let o = a; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; a.connect(p); o = p; } s.connect(a); o.connect(sfxG); s.start(t, at[0], at[1]); };
  const api = {
    get muted() { return muted; }, has: (n) => !!((map && map[n]) || (gm && gm[n])),
    preload() { files.sfx ||= get("sfx.mp3"); files.map ||= fetch(A + "sfx.json").then((r) => r.json()); files.hit ||= get("hit.mp3"); files.hm ||= fetch(A + "hit.json").then((r) => r.json()); files.gun ||= get("gun.mp3"); files.gm ||= fetch(A + "gun.json").then((r) => r.json()); /* 三台机体的开火声，src/sfx_guns.py */ tracks.hangar ||= { raw: get("hangar.mp3") }; },
    preloadBattle() { tracks.battle ||= { raw: get("battle.mp3") }; },
    async unlock() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = 0.18; master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; comp.connect(master); master.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = 0.62; mus.connect(comp); sfxG = ctx.createGain(); sfxG.gain.value = 0.8; sfxG.connect(comp); ctx.resume && ctx.resume();
      api.preload(); try { map = await files.map; buf = await ctx.decodeAudioData((await files.sfx).slice(0)); } catch {} (async () => { try { const m = await files.hm; hb = await ctx.decodeAudioData((await files.hit).slice(0)); hm = m; } catch {} try { const m = await files.gm; gb = await ctx.decodeAudioData((await files.gun).slice(0)); gm = m; } catch {} })(); if (want) api.music(want);
    },
    play(n, g = 1, pan = 0, rate) { if (ctx && gm && gm[n]) { const t = ctx.currentTime; if (muted || g < 0.02 || (last[n] && t - last[n] < 0.045)) return; last[n] = t; return voice(gb, gm[n], g, rate || (n === "w_ting" ? 1 : 0.96 + Math.random() * 0.08), pan); } if (!ctx || !buf || !map || !map[n] || muted || g < 0.02) return; const t = ctx.currentTime; if (last[n] && t - last[n] < 0.035) return; last[n] = t; voice(buf, map[n], g, rate || (TUNED[n] ? 1 : 0.95 + Math.random() * 0.1), pan); const H = hm && HEAVY[n]; if (!H) return; const k = "#" + H[0]; if (last[k] && t - last[k] < 0.07) return; last[k] = t; const h = H[2] && Math.random() < 0.5 ? H[2] : H[0]; if (hm[h] && g * H[1] > 0.05) voice(hb, hm[h], g * H[1], 0.94 + Math.random() * 0.12, pan); },
    async music(name, fade = 1.2) { want = name; if (!ctx) return; if (name) { tracks[name] ||= { raw: get(name + ".mp3") }; const T = tracks[name]; try { T.buf ||= await ctx.decodeAudioData((await T.raw).slice(0)); } catch { return; } if (want !== name) return; } if (cur && cur.name === name) return; const t = ctx.currentTime; if (cur) { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + fade); cur.s.stop(t + fade + 0.1); cur = null; } if (!name) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = tracks[name].buf; s.loop = true; s.loopStart = 0.1 + 0.025; s.loopEnd = s.buffer.duration - 0.1 + 0.025; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (/^(s_)?(battle|boss|final|ace)$/.test(name) ? 0.15 : fade)); s.connect(g); g.connect(mus); s.start(t, 0.125); cur = { name, s, g }; },
    duck(v, t = 0.4) { if (ctx) mus.gain.linearRampToValueAtTime(0.62 * v, ctx.currentTime + t); },
    setMuted(m) { muted = m; try { localStorage.setItem("wx.mech.mute", m ? "1" : "0"); } catch {} if (ctx) master.gain.linearRampToValueAtTime(m ? 0 : 0.9, ctx.currentTime + 0.1); },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  };
  return api;
}
