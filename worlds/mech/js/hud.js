/* 驾驶界面：全是 DOM / SVG，跟着画面每帧更新 */
import * as THREE from "three";
const $ = (s) => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createHud() {
  const el = { hud: $("#hud"), hp: $("#hp i"), hpN: $("#hpN"), en: $("#en i"), enW: $("#en"), mag: $("#mag"), magN: $("#magN"), tide: $("#bTide"), ring: $("#ring"), rName: $("#rName"), rHp: $("#rHp i"), rDist: $("#rDist"), cross: $("#cross"), radar: $("#radar"), boss: $("#boss"), bossHp: $("#boss i"), bossG: $("#boss u"), goal: $("#goal"), say: $("#say"), sayN: $("#say b"), sayT: $("#say span"), toast: $("#toast"), warn: $("#warn"), big: $("#big"), combo: $("#combo"), dmg: $("#dmg"), hurt: $("#hurtDir"), tut: $("#tut"), cut: $("#cut"), lock: $("#bLock"), view: $("#bView"), cock: $("#cock"), spd: $("#spd"), alt: $("#alt") };
  const rc = el.radar.getContext("2d"), v = new THREE.Vector3(), nums = []; let toastT = 0, sayT = 0, warnT = 0, sayQ = [], last = {}, tut = null, tutT = 0, hurtT = 0; const seen = {};
  for (let i = 0; i < 16; i++) { const d = document.createElement("i"); el.dmg.append(d); nums.push({ d, t: 9, p: new THREE.Vector3(), x: 0 }); } let nc = 0;
  const set = (k, n, f) => { if (last[k] !== n) { last[k] = n; f(n); } };
  const touch = () => document.body.classList.contains("touch");
  const TUT = { move: [["拖动左侧摇杆移动", "W A S D 移动，移动鼠标转视角"], (G) => Math.hypot(G.pl.v.x, G.pl.v.z) > 8, "boost"], boost: [["按住「推进」滑行，点一下是瞬闪", "按住 Shift 滑行，点一下是瞬闪"], (G) => G.pl.boost && Math.hypot(G.pl.v.x, G.pl.v.z) > 35, "jump"], jump: [["点「跳跃」起跳，按住可以悬停飞行", "空格起跳，按住可以悬停飞行"], (G) => G.pl.p.y > 12, null], aim: [["按住「射击」，会自动瞄准锁定的目标", "按住鼠标左键射击，会自动瞄准锁定的目标"], (G) => G.dmgDone > 40, null], melee: [["靠近后点「潮刃」，连点三下是三连斩", "鼠标右键或 F 挥刀，连按三下是三连斩"], (G) => G.pl.combo > 0 && G.hits > 0, null], tide: [["「潮涌」蓄满了，点它放出全部光羽", "按 Q 放出「潮涌」"], (G) => G.pl.tide < 90, null] };
  const H = {
    el, show(b) { el.hud.classList.toggle("on", b); },
    toast(s, d = 2.2) { el.toast.textContent = s; el.toast.classList.add("on"); toastT = d; },
    warn(s) { el.warn.textContent = s; el.warn.classList.remove("on"); void el.warn.offsetWidth; el.warn.classList.add("on"); warnT = 1.9; },
    say(n, s, d) { sayQ.push([n, s, d || 2.2 + s.length * 0.11]); if (sayQ.length > 3) sayQ.shift(); }, sayNow(n, s, d) { sayQ = []; sayT = 0; H.say(n, s, d); }, sayClear() { sayQ = []; sayT = 0; el.say.classList.remove("on"); },
    goal(a, b) { el.goal.innerHTML = `<b>${a}</b><span>${b}</span>`; el.goal.classList.remove("on"); void el.goal.offsetWidth; el.goal.classList.add("on"); },
    big(a, b) { el.big.innerHTML = `<b>${a}</b><span>${b || ""}</span>`; el.big.classList.remove("on"); void el.big.offsetWidth; el.big.classList.add("on"); },
    cut() { el.cut.classList.remove("on"); void el.cut.offsetWidth; el.cut.classList.add("on"); },
    boss(b) { el.boss.classList.toggle("on", !!b); }, lock(b) { el.lock.classList.toggle("act", b); }, view(f) { document.body.classList.toggle("fp", f); el.view.classList.toggle("act", f); },
    damage(p, n, big) { const q = nums[nc]; nc = (nc + 1) % nums.length; q.t = 0; q.p.copy(p); q.x = (Math.random() - 0.5) * 46; q.d.textContent = n; q.d.className = big ? "b" : ""; },
    hurtDir(a) { hurtT = 0.7; el.hurt.style.transform = `rotate(${(-a * 180) / Math.PI}deg)`; },
    tut(k) { if (seen[k]) return; seen[k] = 1; tut = k; tutT = 0; el.tut.textContent = TUT[k][0][touch() ? 0 : 1]; el.tut.classList.add("on"); }, tutReset() { tut = null; el.tut.classList.remove("on"); for (const k in seen) delete seen[k]; },
    update(dt, G, C) {
      const p = G.pl; if ((toastT -= dt) <= 0) el.toast.classList.remove("on"); if ((warnT -= dt) <= 0) el.warn.classList.remove("on");
      if ((sayT -= dt) <= 0) { if (sayQ.length) { const [n, s, d] = sayQ.shift(); el.sayN.textContent = n; el.sayT.textContent = s; el.say.classList.add("on"); sayT = d; } else el.say.classList.remove("on"); }
      if (tut) { tutT += dt; if ((TUT[tut][1](G) && tutT > 0.8) || tutT > 14) { const n = TUT[tut][2]; tut = null; el.tut.classList.remove("on"); if (n) setTimeout(() => G.mode === "play" && H.tut(n), 500); } }
      if (p.tide >= 100 && !G.free) H.tut("tide");
      set("hp", Math.round(p.hp), (n) => { el.hp.style.transform = `scaleX(${n / 1000})`; el.hpN.textContent = n; el.hud.classList.toggle("low", n < 300); }); set("en", Math.round(p.en), (n) => (el.en.style.transform = `scaleX(${n / 100})`)); set("enL", p.enLock > 0, (b) => el.enW.classList.toggle("lock", b));
      set("mag", p.reload > 0 ? "R" : p.mag, (n) => { el.magN.textContent = n === "R" ? "装填" : n; el.mag.style.setProperty("--k", n === "R" ? 0 : n / 32); }); set("tide", Math.round(p.tide), (n) => { el.tide.style.setProperty("--k", n / 100); el.tide.classList.toggle("full", n >= 100); });
      set("combo", G.hits, (n) => { el.combo.innerHTML = n > 1 ? `<b>${n}</b> 连击` : ""; if (n > 1) { el.combo.classList.remove("p"); void el.combo.offsetWidth; el.combo.classList.add("p"); } });
      set("spd", Math.round(Math.hypot(p.v.x, p.v.z) * 3.6), (n) => (el.spd.textContent = String(n).padStart(3, "0"))); set("alt", Math.round(p.p.y), (n) => (el.alt.textContent = String(n).padStart(3, "0")));
      if (G.boss && G.boss.on) { set("bh", Math.round((G.boss.hp / G.boss.max) * 500), (n) => (el.bossHp.style.transform = `scaleX(${n / 500})`)); set("bw", G.boss.weak > 0.4, (b) => el.boss.classList.toggle("weak", b)); }
      el.hurt.style.opacity = Math.max(0, (hurtT -= dt)) * 1.4;
      // 锁定框
      const W = innerWidth, Hh = innerHeight, T = G.mode === "play" ? G.target : null; let on = false;
      if (T && T.on) { T.center(v); const d = v.distanceTo(p.p); v.project(C); if (v.z < 1 && Math.abs(v.x) < 1.1) { on = true; const s = clamp((T.r * 1500) / d, 34, 170) * (Hh / 900 + 0.35) * 0.8; el.ring.style.transform = `translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * Hh).toFixed(1)}px)`; set("rs", Math.round(s / 3), (n) => el.ring.style.setProperty("--s", n * 3 + "px")); set("rn", T.name, (n) => (el.rName.textContent = n)); set("rd", Math.round(d), (n) => (el.rDist.textContent = n + " m")); set("rh", Math.round((T.hp / T.max) * 100), (n) => (el.rHp.style.transform = `scaleX(${n / 100})`)); } }
      set("ron", on, (b) => (el.ring.style.opacity = b ? 1 : 0)); set("cr", G.mode === "play" && !on, (b) => (el.cross.style.opacity = b ? 0.8 : 0));
      for (const q of nums) { if (q.t > 0.8) { if (q.vis) { q.d.style.opacity = 0; q.vis = 0; } continue; } q.t += dt; v.copy(q.p).project(C); q.vis = 1; const k = q.t / 0.8; q.d.style.opacity = v.z < 1 ? 1 - k * k * k : 0; q.d.style.transform = `translate(${((v.x * 0.5 + 0.5) * W + q.x).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * Hh - 20 - k * 44).toFixed(1)}px) scale(${(1.5 - Math.min(1, k * 5) * 0.5).toFixed(2)})`; }
      H.radar(G, dt);
    },
    rt: 0, radar(G, dt) { if ((H.rt -= dt) > 0) return; H.rt = 0.05; const S = 132, c = rc, m = S / 2, k = (m - 8) / 190, y = G.cam.yaw; c.clearRect(0, 0, S, S); c.save(); c.translate(m, m); c.strokeStyle = "rgba(150,225,255,.28)"; c.lineWidth = 1; for (const r of [0.34, 0.68, 1]) { c.beginPath(); c.arc(0, 0, (m - 4) * r, 0, 7); c.stroke(); }
      c.fillStyle = "rgba(150,225,255,.10)"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, m - 4, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.fill(); const P = G.pl.p, pt = (x, z) => { const dx = x - P.x, dz = z - P.z, s = Math.sin(y), o = Math.cos(y); let X = (-dx * o + dz * s) * k, Y = -(dx * s + dz * o) * k; const l = Math.hypot(X, Y), M = m - 7; if (l > M) { X *= M / l; Y *= M / l; } return [X, Y]; };
      c.fillStyle = "rgba(150,215,240,.22)"; for (const b of G.world.C) { const dx = b.x - P.x, dz = b.z - P.z; if (dx * dx + dz * dz > 32000 || b.hx < 4) continue; const [X, Y] = pt(b.x, b.z); const w = b.hx * k * 1.6; c.fillRect(X - w / 2, Y - w / 2, w, w); }
      for (const f of G.foes) if (f.on && !f.dead) { const [X, Y] = pt(f.p.x, f.p.z); c.fillStyle = f === G.target ? "#ffd27a" : "#ff5a36"; c.beginPath(); c.arc(X, Y, f.type === "boss" ? 6 : f.type === "crab" ? 4 : 3, 0, 7); c.fill(); } c.fillStyle = "#eafaff"; const a = G.pl.body - y; c.rotate(-a); c.beginPath(); c.moveTo(0, -6); c.lineTo(4, 5); c.lineTo(0, 2.5); c.lineTo(-4, 5); c.fill(); c.restore(); },
  };
  return H;
}
