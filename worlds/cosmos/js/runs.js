// 飞行挑战：穿环竞速与碎石带采样
import * as THREE from 'three';
import { S, save, reward } from './save.js';
import { RUNS } from './quests.js';
import { sfx } from './sound.js';
import { glowMaterial } from './shaders.js';
import { billboard, rockGeo, rockMat } from './solar.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), $ = (s) => document.querySelector(s);
/** 每条赛道的环心（折线自动变平滑） */
export const TRACK = {
  ring(o) { const e = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 26.7 * Math.PI / 180), a0 = Math.atan2(-o.pos.z, -o.pos.x) + 0.6, p = []; for (let i = 0; i < 20; i++) { const a = a0 + i / 20 * 5.6, r = o.r * (1.62 + Math.sin(i * 0.9) * 0.16), y = Math.sin(i * 1.25) * 4.2 + (i % 5 === 2 ? 2.5 : 0); p.push(V(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(e).add(o.pos)); } return p; },
  tail(o) { const d = o.pos.clone().normalize(), s = V(-d.z, 0.2, d.x).normalize(), u = d.clone().cross(s), p = []; for (let i = 0; i < 14; i++) { const t = i / 13, a = i * 0.72; p.push(o.pos.clone().addScaledVector(d, 9 + t * 230).addScaledVector(s, Math.sin(a) * (5 + t * 13)).addScaledVector(u, Math.cos(a) * (4 + t * 9))); } return p; },
  // 绕木星一圈：半径随四颗大卫星的当天方位起伏，始终在行星外面；离卫星太近的环会被推开
  jove(o, by) {
    const M = ['io', 'europa', 'ganymede', 'callisto'].map((k) => { const m = by.get(k), d = m.pos.clone().sub(o.pos), l = Math.hypot(d.x, d.z); return { d, r: m.r, a: Math.atan2(d.z, d.x), t: l < 90 ? l + m.r + 9 : Math.min(l - m.r - 9, 104) }; }), p = [], a0 = Math.atan2(-o.pos.z, -o.pos.x);
    for (let i = 0; i < 20; i++) { const a = a0 + i / 20 * 5.8; let w = 0.35, r = 0.35 * (o.r + 36), y = 0; for (const m of M) { const e = Math.atan2(Math.sin(a - m.a), Math.cos(a - m.a)), k = Math.exp(-e * e / 0.5); w += k; r += k * m.t; y += k * m.d.y * 0.6; } p.push(V(Math.cos(a) * r / w, y / w + Math.sin(i * 0.9) * 5, Math.sin(a) * r / w)); }
    for (let n = 0; n < 6; n++) for (const q of p) for (const m of M) { const e = q.clone().sub(m.d), L = e.length(), k = m.r + 9; if (L < k) { e.y += e.y < 0 ? -2 : 2; q.addScaledVector(e.normalize(), k - L); } }
    return p.map((q) => q.add(o.pos));
  },
};
export function makeRuns(app) {
  let R = null; const el = { box: $('#run'), t: $('#r-t'), n: $('#r-n'), c: $('#r-c') }; $('#r-x').addEventListener('click', () => end(true)); const m4 = new THREE.Matrix4(), v = V(0, 0, 0), q = new THREE.Quaternion();
  let geo, gem;
  function start(id) {
    const def = RUNS[id], reg = app.region, o = reg.by.get(def.at), f = app.flight, g = new THREE.Group(); f.auto = null; geo ||= [new THREE.TorusGeometry(1, 0.028, 10, 72), new THREE.TorusGeometry(1, 0.008, 6, 64)]; gem ||= rockGeo(0);
    R = { id, def, g, t: 0, cd: 3.2, i: 0, hit: 0, combo: 0, score: 0, got: 0, en: 1, miss: 0, last: 4, gates: [], gems: [], o }; reg.group.add(g);
    if (def.score) { const c = o.pos.clone(); const dir = V(-c.z, 0, c.x).normalize(); f.pos.copy(c).addScaledVector(dir, 22); f.face(dir); R.gm = new THREE.InstancedMesh(gem, rockMat('#dff1f8', { roughness: 0.25, emissive: '#5c7f90', emissiveIntensity: 0.7 }), 40); R.gm.frustumCulled = false; g.add(R.gm); for (let i = 0; i < 40; i++) { const s = billboard(glowMaterial('#d8ecf6', 0.22, 6), 5); s.visible = false; g.add(s); R.gems.push({ p: V(0, 0, 0), on: false, s, k: 0 }); } }
    else { const P = TRACK[id](o, reg.by), rad = 3.4, n = P.length; P.forEach((p, i) => { const d = (P[i + 1] || p).clone().sub(P[i - 1] || p).normalize(), mt = new THREE.MeshBasicMaterial({ color: '#c9d2de', transparent: true, opacity: 0.9 }), a = new THREE.Mesh(geo[0], mt), b = new THREE.Mesh(geo[1], mt); a.scale.setScalar(rad); b.scale.setScalar(rad * 1.18); const h = new THREE.Group(); h.add(a, b); h.position.copy(p); h.quaternion.setFromUnitVectors(V(0, 0, 1), d); g.add(h); R.gates.push({ p, d, rad, mt, h, side: 0 }); });
      const lg = new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(P).getPoints(n * 10)); g.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xc9d2de, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }))); f.pos.copy(P[0]).addScaledVector(R.gates[0].d, -26); f.face(R.gates[0].d); }
    f.speed = 0; f.dy = f.dp = 0; app.chase.init = false; f.force = { cruise: 0, boost: 0 }; document.body.classList.add('racing'); el.box.hidden = false; el.c.textContent = ''; hud(); app.say(def.score ? '收集发光的冰晶，连续收集分数更高。别撞石头。' : '依次穿过亮着的环。穿环会补满加速。', 4.5);
  }
  const hud = () => { el.t.textContent = R.def.score ? Math.max(0, 60 - R.t).toFixed(1) : R.t.toFixed(1); el.n.textContent = R.def.score ? R.score + ' 分' : `${R.i} / ${R.gates.length} 环`; };
  function pass(f) { sfx('gate', Math.min(10, R.combo)); R.combo++; R.hit++; R.en = 1; el.c.textContent = R.combo > 1 ? '连穿 ' + R.combo : ''; app.flash(0.10); }
  function update(dt) {
    if (!R) return; const f = app.flight, inp = app.input;
    if (R.cd > 0) { const n = Math.ceil(R.cd - 0.2); R.cd -= dt; if (n !== R.last && n > 0) { sfx('count'); app.big(String(n)); R.last = n; } if (R.cd <= 0.2) { R.cd = 0; sfx('go'); app.big('出发'); } f.force = { cruise: 0, boost: 0 }; return; }
    R.t += dt; const bo = inp.boost && R.en > 0.02; R.en = Math.max(0, Math.min(1, R.en + dt * (bo ? -0.42 : 0.22))); f.force = R.def.score ? { cruise: 17, boost: 30 } : { cruise: 20, boost: 33 }; if (!bo) f.force.boost = f.force.cruise; f.force.go = 1; $('#b-boost').style.setProperty('opacity', 0.45 + R.en * 0.55);
    if (R.def.score) { sample(dt); if (!R) return; } else {
      const G = R.gates[R.i]; if (G) { const s = v.copy(f.pos).sub(G.p).dot(G.d), off = v.addScaledVector(G.d, -s).length(); if (s > -0.4 && s < 9) { if (off < G.rad * 1.1) { pass(f); G.mt.color.set('#e9dcc0'); G.mt.opacity = 0.5; } else { R.combo = 0; R.miss++; R.t += 2; el.c.textContent = '错过 +2 秒'; sfx('no'); G.mt.color.set('#ff6a5a'); G.mt.opacity = 0.35; } R.i++; } else if ((s > 9 && off > 40) || R.t - (R.gt || 0) > 12) { R.combo = 0; R.miss++; R.t += 2; el.c.textContent = '错过 +2 秒'; G.mt.color.set('#ff6a5a'); G.mt.opacity = 0.35; R.i++; } if (R.gi !== R.i) { R.gi = R.i; R.gt = R.t; } }
      R.gates.forEach((g, i) => { if (i >= R.i) { const k = i === R.i; g.mt.color.set(k ? '#ffd68a' : '#c9d2de').multiplyScalar(k ? 0.95 + Math.sin(R.t * 9) * 0.12 : 0.55); g.mt.opacity = i > R.i + 3 ? 0.22 : k ? 0.95 : 0.6; g.h.scale.setScalar(k ? 1 + Math.sin(R.t * 6) * 0.03 : 1); } }); if (R.i >= R.gates.length) return end();
    }
    hud();
  }
  function sample(dt) {
    const f = app.flight; let alive = 0; for (const g of R.gems) { if (!g.on) { g.on = true; g.k = 0; const a = f.yaw + (Math.random() - 0.5) * 1.5, d = 26 + Math.random() * 55; g.p.set(f.pos.x - Math.sin(a) * d, f.pos.y * 0.7 + (Math.random() - 0.5) * 20, f.pos.z - Math.cos(a) * d); g.s.visible = true; }
      g.k = Math.min(1, g.k + dt * 2); const d = v.copy(g.p).sub(f.pos), L = d.length(); if (L < 9) g.p.addScaledVector(d.normalize(), -dt * (22 - L * 1.8)); if (L < 1.7) { g.on = false; R.combo++; R.got++; R.score += 50 + Math.min(10, R.combo) * 10; R.cl = 2.2; S.samples++; sfx('gem', Math.min(12, R.combo)); el.c.textContent = R.combo > 1 ? '连采 ' + R.combo : ''; app.event('sample', 1); } else if (L > 95 || d.dot(f.fwd) < -14) g.on = false; g.s.position.copy(g.p); alive++; }
    R.gems.forEach((g, i) => { q.setFromAxisAngle(V(0.3, 1, 0.1).normalize(), R.t * 2 + i); R.gm.setMatrixAt(i, m4.compose(g.p, q, v.setScalar(g.on ? g.k * 0.62 : 0.001))); }); R.gm.instanceMatrix.needsUpdate = true; R.cl = (R.cl || 0) - dt; if (R.cl < 0 && R.combo) { R.combo = 0; el.c.textContent = ''; }
    R.inv = Math.max(0, (R.inv || 0) - dt); if (app.region.field && !R.inv) for (const r of app.region.field.rocks) { if (r.k < 0.5) continue; const L = v.copy(f.pos).sub(r.p).length(); if (L < r.r * 1.05 + 0.5) { R.inv = 1.2; R.combo = 0; R.t += 2; f.pos.copy(r.p).addScaledVector(v.normalize(), r.r + 1.6); f.bump = 1; app.shake(1); sfx('hit'); el.c.textContent = '撞到石头 −2 秒'; } }
    if (R.t >= 60) end(); void alive;
  }
  function end(quit) {
    if (!R) return; const r = R; R = null; app.flight.force = null; app.flight.speed *= 0.4; document.body.classList.remove('racing'); $('#b-boost').style.opacity = ''; el.box.hidden = true; r.g.parent && r.g.parent.remove(r.g); r.g.traverse((o) => { if (o.material) o.material.dispose(); if (o.isLine) o.geometry.dispose(); });
    if (quit) return app.questChanged(); const sc = r.def.score, val = sc ? r.score : Math.round(r.t * 10) / 10, m = r.def.medal, k = sc ? m.findIndex((x) => val >= x) : m.findIndex((x) => val <= x), old = S.best[r.id], best = old === undefined || (sc ? val > old : val < old); if (best) S.best[r.id] = val; const dust = [8, 5, 3][k] ?? 1, data = [40, 28, 18][k] ?? 8; reward(data, dust); save(); try { window.WXArcade && window.WXArcade.recordBest('cosmos-' + r.id, val, sc ? 'high' : 'low'); } catch {} sfx('done'); app.event('run', r.id);
    app.ui.modal(`<div class="dlg"><p>${r.def.zh}</p><div class="big">${sc ? val : val.toFixed(1)}<small style="font-size:18px"> ${sc ? '分' : '秒'}</small></div><h2>${k >= 0 ? ['金牌', '银牌', '铜牌'][k] : '安全返航'}</h2><p style="margin-bottom:4px">${sc ? `采到 ${r.got} 份冰晶` : r.miss ? `错过 ${r.miss} 个环` : '每个环都穿过了'}${best && old !== undefined ? '，新纪录' : ''}</p><div class="rw"><span>数据 <b>+${data}</b></span><span>星尘 <b>+${dust}</b></span></div><div class="two"><button class="btn g" data-a="again">再来一次</button><button class="btn" data-a="x">完成</button></div></div>`, (a) => { if (a === 'again') start(r.id); else app.questChanged(); });
  }
  return { start, update, end, get on() { return !!R; }, get cur() { return R; } };
}
