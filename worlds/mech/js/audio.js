/* 声音：一份音效合集 + 两首无缝循环的音乐。第一次点击屏幕后才会启动（浏览器规定）。 */
const A = "assets/audio/";
const TUNED = { clear: 1, mission: 1, fail: 1, relay: 1, core: 1, unlock: 1, lamp: 1 }; // 有音高的，不做随机变速
export function createAudio() {
  let ctx = null, master, mus, sfxG, comp, buf = null, map = null, muted = false, cur = null, want = null; const tracks = {}, last = {};
  try { muted = localStorage.getItem("wx.mech.mute") === "1"; } catch {}
  const get = (u) => fetch(A + u).then((r) => r.arrayBuffer());
  const files = { sfx: null, map: null };
  const api = {
    get muted() { return muted; }, has: (n) => !!(map && map[n]),
    preload() { files.sfx ||= get("sfx.mp3"); files.map ||= fetch(A + "sfx.json").then((r) => r.json()); tracks.hangar ||= { raw: get("hangar.mp3") }; },
    preloadBattle() { tracks.battle ||= { raw: get("battle.mp3") }; },
    async unlock() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = 0.18; master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; comp.connect(master); master.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = 0.62; mus.connect(comp); sfxG = ctx.createGain(); sfxG.gain.value = 0.8; sfxG.connect(comp); ctx.resume && ctx.resume();
      api.preload(); try { map = await files.map; buf = await ctx.decodeAudioData((await files.sfx).slice(0)); } catch {} if (want) api.music(want);
    },
    play(n, g = 1, pan = 0, rate) { if (!ctx || !buf || !map || !map[n] || muted || g < 0.02) return; const t = ctx.currentTime; if (last[n] && t - last[n] < 0.035) return; last[n] = t; const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate || (TUNED[n] ? 1 : 0.95 + Math.random() * 0.1); const a = ctx.createGain(); a.gain.value = Math.min(1.3, g); let o = a; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; a.connect(p); o = p; } s.connect(a); o.connect(sfxG); s.start(t, map[n][0], map[n][1]); },
    async music(name, fade = 1.2) { want = name; if (!ctx) return; if (name) { tracks[name] ||= { raw: get(name + ".mp3") }; const T = tracks[name]; try { T.buf ||= await ctx.decodeAudioData((await T.raw).slice(0)); } catch { return; } if (want !== name) return; } if (cur && cur.name === name) return; const t = ctx.currentTime; if (cur) { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + fade); cur.s.stop(t + fade + 0.1); cur = null; } if (!name) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = tracks[name].buf; s.loop = true; s.loopStart = 0.1 + 0.025; s.loopEnd = s.buffer.duration - 0.1 + 0.025; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (name === "battle" || name === "boss" || name === "final" ? 0.15 : fade)); s.connect(g); g.connect(mus); s.start(t, 0.125); cur = { name, s, g }; },
    duck(v, t = 0.4) { if (ctx) mus.gain.linearRampToValueAtTime(0.62 * v, ctx.currentTime + t); },
    setMuted(m) { muted = m; try { localStorage.setItem("wx.mech.mute", m ? "1" : "0"); } catch {} if (ctx) master.gain.linearRampToValueAtTime(m ? 0 : 0.9, ctx.currentTime + 0.1); },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  };
  return api;
}
