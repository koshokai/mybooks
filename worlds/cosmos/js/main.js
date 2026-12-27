// 星海 · 主程序
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { autoQuality } from '../../../shared/perf.js';
import { shared, SNOISE, scanMaterial, planetMaterial } from './shaders.js';
import { loadImage, imageTexture, noiseTexture, initBake, bakeWorld } from './textures.js';
import { loadRealSky, buildSky } from './sky.js';
import { REGIONS, REGION, WHERE, nameOf, trueText, buildRegion } from './regions.js';
import { BY_ID, catOf } from './data.js';
import { buildShip, speedDust, Flight, Chase } from './ship.js';
import { loadParts } from './solar.js';
import { MAIN, SIDE, QUESTS, UP, daily, dayKey, rankOf } from './quests.js';
import { S, load, save, stars, setPhoto, photo, reward } from './save.js';
import { makeUI, ic, stepText } from './ui.js';
import { makeScope } from './scope.js';
import { makeRuns } from './runs.js';
import * as snd from './sound.js';

const q = new URLSearchParams(location.search), FAST = q.has('fast'), $ = (s) => document.querySelector(s), V = (a) => new THREE.Vector3(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sfx = snd.sfx;
const coarse = matchMedia('(pointer: coarse)').matches, small = coarse || Math.min(innerWidth, innerHeight) < 600;
load(); snd.mute(S.set.mute);

/* —— 渲染器 —— */
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: false, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = false; } catch { $('#lt').innerHTML = '这台设备没能打开三维画面，换个浏览器试试'; throw new Error('no webgl'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setClearColor(0x000000); renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.12, 32000), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
const composer = new EffectComposer(renderer, rt), pass = new RenderPass(scene, camera), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.5, 0.95); composer.addPass(pass); composer.addPass(bloom); const out = new OutputPass(); composer.addPass(out);
{ // 冲印：饱和度、轻微暗角和胶片颗粒，像一张真的照片
  const m = out.material; Object.assign(out.uniforms, { uSat: { value: 1 }, uGr: { value: 0 } }); m.uniforms = out.uniforms; const i = m.fragmentShader.lastIndexOf('}');
  m.fragmentShader = m.fragmentShader.slice(0, i).replace('varying vec2 vUv;', 'varying vec2 vUv; uniform float uSat, uGr; float gr(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }') + 'vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(.3, .59, .11)); g = mix(vec3(l), g, uSat); vec2 vc = vUv - .5; g *= 1. - dot(vc, vc) * .22; g += (gr(gl_FragCoord.xy + uGr) + gr(gl_FragCoord.yx + uGr + 37.) - 1.) * .022 * (.35 + sqrt(max(l, 0.))); gl_FragColor = vec4(g, 1.); }';
}
let W = 1, H = 1, PR = 1, portrait = false;
function resize() { W = innerWidth; H = innerHeight; portrait = W < H; renderer.setPixelRatio(PR); renderer.setSize(W, H, false); composer.setPixelRatio(PR); composer.setSize(W, H); bloom.setSize(W * PR / 2, H * PR / 2); camera.aspect = W / H; shared.pr.value = PR; shared.scale.value = H / 2; if (app.scope) app.scope.resize(); }
let quality;

/* —— 状态 —— */
const flight = new Flight(), chase = new Chase(), input = { x: 0, y: 0, go: 0, boost: false, brake: false, lookX: 0, lookY: 0 };
const app = { mode: 'boot', S, input, flight, chase, ic, region: null, sky: null, ctx: null, ui: null, scope: null, runs: null, standalone: q.has('app') || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, sameDay: (d) => dayKey(d) === dayKey(), renderer };
let ship, dust, shell, paused = false, blend = null, scan = null, card = null, want = null, shakeK = 0, flyT = 0, boostT = 0, titleT = 0, sayT = 0, stepping = false, near = null, idleT = 0;
const cache = new Map(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), Q = new THREE.Quaternion(), dirs = new Map();

const env = () => { // 反光环境：黑天、一颗太阳、侧下方行星的反照光
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 v; void main(){ vec3 d = normalize(v); vec3 c = vec3(.012); float s = dot(d, normalize(vec3(.55,.6,.5))); c += vec3(26., 24.5, 22.) * smoothstep(.978, .994, s) + vec3(.5) * smoothstep(.8, 1., s); c += vec3(.42,.46,.52) * smoothstep(.15, .75, dot(d, normalize(vec3(-.75,-.35,.35)))); c += vec3(.16,.15,.14) * smoothstep(.3, .9, dot(d, normalize(vec3(.2,.2,-1.)))); gl_FragColor = vec4(c, 1.); }' })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
};

/* —— 目标 —— */
const satisfied = (s) => ({ scan: () => S.e[s.id] & 1, near: () => S.e[s.id] & 2, far: () => S.e[s.id] & 4, con: () => S.con[s.id], gate: () => S.open.includes(s.to), run: () => S.best[s.id] !== undefined, sample: () => S.samples >= s.n, visit: () => S.day.visit === 1 }[s.t] || (() => false))();
app.cur = () => {
  if (S.track === 'day') { if (S.day && S.day.visit !== 1) return { q: { id: 'day', zh: '今日航务', steps: [{ t: 'visit', id: S.day.v }] }, s: { t: 'visit', id: S.day.v }, i: 0 }; S.track = null; }
  if (S.track) { const k = QUESTS.get(S.track), i = S.side[S.track] || 0; if (k) return i < k.steps.length ? { q: k, s: k.steps[i], i } : null; S.track = null; } // 走完还没结算时返回 null，由 questChanged 结算
  const m = MAIN[S.main]; if (m) return m.steps[S.step] ? { q: m, s: m.steps[S.step], i: S.step } : null;
  if (!app.region) return null; let b = null, bd = 1e9; for (const o of app.region.objs) { if (o.gate || !BY_ID.has(o.id) || S.e[o.id] & 1) continue; const d = o.pos.distanceTo(flight.pos); if (d < bd) { bd = d; b = o; } } return b ? { q: { id: 'free', zh: '自由探索', steps: [] }, s: { t: 'scan', id: b.id }, i: 0 } : null;
};
app.targetId = (s) => ({ scan: s.id, near: s.id, far: s.id, visit: s.id, gate: 'gate_up', run: s.t === 'run' ? { ring: 'saturn', tail: 'halley', jove: 'jupiter' }[s.id] : null, sample: 'belt' }[s.t] || null);
const regOf = (s) => (s.t === 'gate' ? REGIONS[REGION.get(s.to).i - 1].id : s.t === 'con' ? null : WHERE.get(app.targetId(s)) || null);
function advance() { // 当前这步完成了
  const c = app.cur(); if (!c) return; if (c.q.id === 'day') { S.track = null; save(); return; } const main = MAIN[S.main] === c.q; if (main) S.step++; else S.side[c.q.id] = c.i + 1; reward(8, 0); stepping = true;
}
app.event = (t, id) => { const c = app.cur(); if (t === 'con' && S.day && S.day.c === id && S.day.con !== 1) { S.day.con = 1; app.dayCheck(); } if (!c || c.q.id === 'free') return; const s = c.s; if (s.t !== t) return; if (t === 'gate' ? s.to === id : t === 'sample' ? S.samples >= s.n : s.id === id || !s.id) advance(); if (app.mode === 'sky' && stepping) setTimeout(app.questChanged, 1600); };
/** 刷新目标：跳过已经做过的步骤，整段做完就结算 */
app.questChanged = () => {
  { const k = S.track && QUESTS.get(S.track); if (k && (S.side[S.track] || 0) >= k.steps.length) return finish(k, 0); }
  for (let k = 0; k < 40; k++) { const c = app.cur(); if (!c || c.q.id === 'day' || c.q.id === 'free') break; const main = MAIN[S.main] === c.q; if (c.s && satisfied(c.s)) { if (main) S.step++; else S.side[c.q.id] = c.i + 1; } const m = MAIN[S.main]; if (main && S.step >= m.steps.length) { finish(m, 1); return; } if (!main && S.side[c.q.id] >= c.q.steps.length) { finish(c.q, 0); return; } if (!(c.s && satisfied(c.s))) break; }
  const m = MAIN[S.main]; if (!S.track && m && S.step >= m.steps.length) return finish(m, 1);
  save(); const c = app.cur(), g = $('#goal'); g.hidden = !c; if (!c) return; const t = stepText(c.s), nw = $('#g-t').textContent !== t; $('#g-q').textContent = c.q.zh + (c.q.steps.length > 1 ? `　${c.i + 1}/${c.q.steps.length}` : ''); $('#g-t').textContent = !coarse && c.s.key ? c.s.key : t; if (nw && app.mode === 'fly') { g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); if (stepping) sfx('step'); if (c.s.say) app.say(c.s.say, 6.5); } stepping = false;
  $('#pad').classList.toggle('hint', c.s.t === 'fly'); $('#b-boost').classList.toggle('hint', c.s.t === 'boost');
};
function finish(k, main) {
  if (main) { S.main++; S.step = 0; } else if (S.track === k.id) S.track = null; const data = main ? 60 : 45, d = main ? 10 : 8; reward(data, d); save(true); stepping = false; if (k.finale) return finale();
  sfx('done'); const n = MAIN[S.main]; if (app.mode === 'sky') app.closeSky(); app.ui.modal(`<div class="dlg"><p>${main ? '主线远征' : '支线'}完成</p><h2>${k.zh}</h2><div class="rw"><span>数据 <b>+${data}</b></span><span>星尘 <b>+${d}</b></span><span>${rankOf(stars()).zh}</span></div>${n ? `<p>接下来：${n.zh}<br>${n.sub}</p>` : ''}<button class="btn" style="width:100%" data-a="x">继续</button></div>`, () => { $('#g-t').textContent = ''; app.questChanged(); });
}
app.dayCheck = () => { const d = S.day; if (d.visit === 1 && d.con === 1 && d.quiz === 1 && !d.all) { d.all = 1; S.streak++; S.best_streak = Math.max(S.best_streak, S.streak); reward(60, 10); app.toast(`今日航务全部完成，已连续 ${S.streak} 天`, 1); sfx('done'); } save(); };
function initDay() { const k = dayKey(); if (S.day && S.day.k === k) return; const y = new Date(); y.setDate(y.getDate() - 1); if (!(S.day && S.day.all && S.day.k === dayKey(y))) S.streak = 0; const ids = [...WHERE.keys()].filter((id) => S.open.includes(WHERE.get(id))), d = daily(app.sky.cons ? app.sky.cons.by : new Map(), ids); S.day = { k, v: d.visit, c: d.con, q: d.quiz, visit: 0, con: 0, quiz: 0 }; save(); }

/* —— 提示 —— */
app.toast = (t, g) => app.ui.toast(t, g);
app.say = (t, d = 5) => { const e = $('#say'); e.firstChild.textContent = t; e.classList.add('on'); sayT = d; sfx('say'); };
let fl = 0; app.flash = (k) => { fl = Math.max(fl, k); }; app.shake = (k) => { shakeK = Math.max(shakeK, k); };
app.big = (t) => { let e = $('#big'); if (!e) { e = document.createElement('div'); e.id = 'big'; document.body.append(e); } e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
app.canUpgrade = () => Object.entries(UP).some(([k, u]) => u.cost[S.up[k]] !== undefined && S.data >= u.cost[S.up[k]]);
app.applyUp = () => { flight.mult = UP.engine.val[S.up.engine]; if (ship) ship.root.paint(S.paint); };
app.setMute = (v) => { S.set.mute = v; snd.mute(v); save(); };
app.pause = (v) => { paused = v; if (v) release(); };

/* —— 尺度切换 —— */
const warp = (() => { const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uK: { value: 0 }, uC: { value: new THREE.Color('#8fb4ff') } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uT, uA, uK; uniform vec3 uC; ${SNOISE} float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  void main(){ vec2 p = (vUv - .5) * 2.; p.x *= uA; float r = length(p) + 1e-3, a = atan(p.y, p.x); vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { float n = 130. + float(i) * 90., s = floor((a / 6.28318 + .5) * n), rn = h(vec2(s, float(i))), z = fract(rn * 7. + uT * (.35 + rn * .5) * (.35 + uK * 1.5)), d = abs(fract((a / 6.28318 + .5) * n) - .5), rr = pow(z, 2.6) * 2.6, len = (.05 + uK * .5) * rr + .01; float l = smoothstep(rr + .01, rr, r) * smoothstep(rr - len, rr, r) * smoothstep(.34 , .0, d); c += l * mix(vec3(.86,.91,1.), vec3(1.,.88,.72), step(.7, h(vec2(s, 9.)))) * (.25 + rn * rn) * 1.1; }
    float tw = snoise(vec3(cos(a) * 1.4, sin(a) * 1.4, 2.2 / (r + .18) - uT * 1.7)) * .5 + .5, t2 = snoise(vec3(cos(a) * 4., sin(a) * 4., 4. / (r + .18) - uT * 3.)) * .5 + .5; c += mix(vec3(.5), uC, .3) * (pow(tw, 2.5) + pow(t2, 4.)) * .03 * uK; c += vec3(1.,.97,.92) * exp(-r * mix(26., 11., uK)) * (.2 + uK * 1.1); gl_FragColor = vec4(c * smoothstep(0., .25, uK + .02), 1.); }` }); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; s.add(mesh); return { s, c, u: m.uniforms, t: 0, ready: false }; })();
async function getRegion(id) {
  if (cache.has(id)) { const r = cache.get(id); cache.delete(id); cache.set(id, r); return r; } const reg = REGION.get(id); app.sky.set(reg.sky); app.ctx.kind = reg.sky; app.ctx.skyCube(); const r = await buildRegion(app.ctx, reg, new Date()); cache.set(id, r);
  if (cache.size > 3) { const [k, old] = [...cache].find(([x, v]) => x !== id && v !== app.region) || []; if (k) { cache.delete(k); old.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) m.dispose(); }); } }
  r.group.updateMatrixWorld(true); return r;
}
function enter(r, nearId) {
  if (app.region) scene.remove(app.region.group); app.region = r; scene.add(r.group); app.sky.set(r.reg.sky); S.region = r.reg.id; if (!S.open.includes(r.reg.id)) S.open.push(r.reg.id); save(); snd.music(r.reg.mood); buildMarks(); dirs.clear(); scan = null; shell.visible = false; flight.auto = null; flight.speed = 0; flight.dy = flight.dp = 0; near = null;
  const o = nearId && r.by.get(nearId); if (o) { const d = o.face && o.face.some((k) => k) ? V(o.face).normalize() : r.reg.id === 'sol' && o.id !== 'sun' ? o.pos.clone().negate().normalize().applyAxisAngle(V([0, 1, 0]), 0.7).setY(0.18).normalize() : V([0.4, 0.2, 1]).normalize(); flight.pos.copy(o.pos).addScaledVector(d, Math.max(o.r * (o.stop || 3) * 1.5, o.r + 9)); flight.face(tmp.copy(o.pos).sub(flight.pos)); }
  else { flight.pos.set(...(r.reg.spawn || [0, 0, 0])); flight.face(V(r.reg.aim || [0, 0, -1]).sub(flight.pos)); if (r.reg.start) return enter(r, r.reg.start); } flight.dir(); chase.init = false; r.update(0.016, shared.time.value, camera);
}
app.jump = async (id, go) => {
  if (app.mode === 'warp') return; if (app.runs.on) app.runs.end(true); app.ui.hideCard(); $("#say").classList.remove("on"); card = null; const reg = REGION.get(id), first = !S.open.includes(id); app.mode = 'warp'; release(); hud(false); app.ui.hideTitle(); warp.t = 0; warp.ready = false; warp.u.uC.value.set(reg.c); sfx('warp'); app.flash(0.7); $('#cine').hidden = false; $('#cine').innerHTML = `<p>${reg.zh}<br><span style="font:15px var(--sans);letter-spacing:.06em;color:var(--ink2)">${reg.scale}</span></p>`; setTimeout(() => $('#cine p') && $('#cine p').classList.add('on'), 350);
  await new Promise((r) => setTimeout(r, 700)); let r; try { r = await getRegion(id); } catch (e) { console.error(e); r = app.region; } warp.next = { r, go, first, id }; warp.ready = true;
};
function landed() { const { r, go, first, id } = warp.next; enter(r, go ? null : undefined); app.mode = 'fly'; hud(true); app.flash(1); sfx('land'); $('#cine').hidden = true; app.event('gate', id); if (first) app.toast('抵达' + r.reg.zh, 1); app.questChanged(); if (go) app.travel(go, id); else if (id === 'web' && first) app.say('每一个亮点，都是一群星系。', 6); }

/* —— 自动前往 —— */
function autoTo(id, kind) {
  const o = app.region.by.get(id); if (!o || app.runs.on) return; const dir = dirs.get(id); flight.auto = { o, t: 0, kind, dir: kind === 'far' ? (dir || flight.pos.clone().sub(o.pos).normalize()).clone() : null, done: () => { if (kind === 'near') grant(o, 2, 1); else if (kind === 'far') grant(o, 4, 1); else if (!o.gate && BY_ID.has(id) && !(S.e[id] & 1)) app.say('到了。按「扫描」看看它。', 4); } }; sfx('lock'); idleT = 0; $('#auto').hidden = false; $('#auto').textContent = `正在前往${nameOf(o)}，点这里停下`;
}
const stopAuto = () => { if (flight.auto) { flight.auto = null; } $('#auto').hidden = true; };
app.travel = (id, rid) => { rid = rid || WHERE.get(id); if (!rid) return; if (app.mode === 'title') return app.play(true, () => app.travel(id, rid)); if (rid !== app.region.reg.id) return app.jump(rid, id); if (card) app.closeCard(); autoTo(id); };
app.goGoal = () => {
  const c = app.cur(); if (!c) return; const s = c.s; if (app.mode === 'title') return app.play(true, app.goGoal); if (s.t === 'fly' || s.t === 'boost') return app.say(!coarse && s.key ? s.key : s.t === 'fly' ? '用左手拇指按住圆盘，往想去的方向推。' : '按住右下角的大按钮。'); if (s.t === 'con') return app.openSky(s.id); const rid = regOf(s), id = app.targetId(s);
  if (rid && rid !== app.region.reg.id) return app.jump(rid, s.t === 'run' || s.t === 'sample' ? null : id); if (s.t === 'run' || s.t === 'sample') return app.startRun(s.t === 'sample' ? 'sample' : s.id); const o = app.region.by.get(id); if ((s.t === 'scan' || s.t === 'visit') && inRange(o)) return doScan(o); autoTo(id, s.t === 'near' || s.t === 'far' ? s.t : null);
};
app.startRun = (id) => { const go = () => { if (card) app.closeCard(); stopAuto(); app.runs.start(id); }; if (app.mode === 'title') return app.play(true, () => app.startRun(id)); if (app.region.reg.id !== 'sol') return app.jump('sol').then(() => { const w = () => (app.mode === 'fly' ? go() : setTimeout(w, 200)); w(); }); go(); };

/* —— 扫描与发现 —— */
const surf = (o) => flight.pos.distanceTo(o.pos) - (o.soft ? o.r * 0.6 : o.r), dockOf = (o) => Math.max(o.r * (o.stop || 3) * (o.ext ? Math.max(1, (1 + o.ext) / 2) : 1), o.r + 3.2) * (o.soft ? 1 : 1.35), rangeOf = (o) => Math.max(o.r * (o.soft ? 2.6 : 5), 13, dockOf(o) * 1.12 + 2 - o.r) * UP.scan.val[S.up.scan]; // 停靠点一定在扫描范围内
const inRange = (o) => surf(o) < rangeOf(o);
function pickScan() { // 最该扫描的那个：目标优先，其次没扫过的，再看距离
  if (!app.region) return null; const c = app.cur(), t = c && app.targetId(c.s); let b = null, bs = 1e9; for (const o of app.region.objs) { if (o.gate || !BY_ID.has(o.id)) continue; const s = surf(o); if (s > rangeOf(o)) continue; tmp.copy(o.pos).sub(flight.pos); const fr = tmp.dot(flight.fwd) / (tmp.length() || 1); const sc = s / (o.r + 4) + (S.e[o.id] & 1 ? 40 : 0) - (o.id === t ? 60 : 0) + (fr < 0.2 ? 6 : 0); if (sc < bs) { bs = sc; b = o; } } return b;
}
function doScan(o) { if (scan || !o || app.mode !== 'fly' || app.runs.on) return; const c = app.cur(); if (S.e[o.id] & 1 && !(c && c.s.t === 'visit' && c.s.id === o.id)) { stopAuto(); return openCard(o, 0); } if (flight.auto && flight.auto.o !== o) stopAuto(); scan = { o, t: 0, T: 1.75 / UP.scan.val[S.up.scan] }; const R = o.r * (o.soft ? 1.02 : 1.16) * (o.ext && o.ext > 1.6 ? 1.15 : 1); shell.position.copy(o.pos); shell.scale.setScalar(R); shell.visible = true; sfx('scan'); }
app.scanNear = () => doScan(pickScan());
function grant(o, bit, open) {
  const id = o.id, old = S.e[id] || 0; if (old & bit) { if (open) openCard(o, 0); return; } S.e[id] = old | bit; reward(bit === 1 ? 20 : 15, bit === 1 ? 3 : 2); sfx(bit === 1 ? 'found' : 'star'); if (bit === 1) dirs.set(id, flight.pos.clone().sub(o.pos).normalize()); app.event({ 1: 'scan', 2: 'near', 4: 'far' }[bit], id); const r0 = rankOf(stars() - 1), r1 = rankOf(stars()); if (r1.i > r0.i) setTimeout(() => app.toast('升为' + r1.zh, 1), 1500);
  if (open || bit === 1) openCard(o, bit); else { const f = BY_ID.get(id).facts[bit === 2 ? 1 : 2]; app.toast(`${nameOf(o)} ${bit === 2 ? '低空掠过' : '背面'} +1 星`, 1); app.say(f, 8); if (stepping) setTimeout(() => app.mode === 'fly' && app.questChanged(), 5200); }
}
function openCard(o, fresh) {
  stopAuto(); release(); app.mode = 'card'; flight.speed = 0; const bd = o.look >= 20 ? o.look : o.r * (o.look || (o.stop || 3) * 0.95), dir = o.lookAt || (o.face && o.face.some((k) => k)) ? (o.lookAt ? o.pos.clone().sub(o.lookAt) : V(o.face)) : camera.position.clone().sub(o.pos); if (!o.lookAt && !(o.face && o.face.some((k) => k)) && app.region.reg.id === 'sol' && o.id !== 'sun' && fresh !== 4) { const L = o.pos.clone().negate().normalize(), pp = dir.clone().addScaledVector(L, -dir.dot(L)); pp.y *= 0.4; if (pp.length() < 1e-3) pp.set(-L.z, 0, L.x); pp.normalize(); const ph = o.r > 3 && !o.soft ? 1.0 : 0.7; dir.copy(L).multiplyScalar(Math.cos(ph)).addScaledVector(pp, Math.sin(ph)); dir.y += 0.10; } dir.normalize(); // 侧光：晨昏线落在画面里，像探测器拍的那样
  card = { o, c: (o.lookAt || o.pos).clone(), d: o.lookAt ? Math.max(bd, 1) : Math.max(bd, o.r + 0.9), yaw: Math.atan2(dir.x, dir.z), pitch: Math.asin(clamp(dir.y, -0.9, 0.9)), z: 1, t: 0, fresh, spin: 1 }; if (fresh === 1 || (fresh && !photo(o.id))) want = { id: o.id, t: 1.9 }; else want = null; blend = snap(1.1); hud(false); app.ui.card(o.id, fresh); sfx('open');
}
app.closeCard = (then) => { if (!card) return; const o = card.o; if (want) shoot(want.id); want = null; app.ui.hideCard(); card = null; app.mode = 'fly'; blend = snap(0.9); chase.init = false; flight.face(tmp.copy(o.pos).sub(flight.pos)); hud(true); if (then) { if (stepping) app.questChanged(); autoTo(o.id, then); } else app.questChanged(); };
const snap = (T) => ({ p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov, oy, ox, t: 0, T });
let ox = 0, oy = 0;
function shoot(id) { // 把刚看到的样子存进图鉴
  render(); const c = document.createElement('canvas'); c.width = c.height = 180; const s = Math.min(W * 0.94, H * (portrait ? 0.5 : 0.84)), cx = W * (0.5 - ox), cy = H * (0.5 - oy), k = renderer.domElement.width / W; c.getContext('2d').drawImage(renderer.domElement, (cx - s / 2) * k, (cy - s / 2) * k, s * k, s * k, 0, 0, 180, 180); setPhoto(id, c.toDataURL('image/jpeg', 0.8));
}
app.postcard = () => {
  render(); if (app.scope.on) app.scope.update(0); const c = document.createElement('canvas'), w = 1080, h = 1440, g = c.getContext('2d'); c.width = w; c.height = h; const src = renderer.domElement, ar = w / (h - 190), sw = Math.min(src.width, src.height * ar), sh = sw / ar, cx = src.width * (0.5 - (card ? ox : 0)), cy = src.height * (0.5 - (card ? oy : 0)), sx = clamp(cx - sw / 2, 0, src.width - sw), sy = clamp(cy - sh / 2, 0, src.height - sh); g.fillStyle = '#04060f'; g.fillRect(0, 0, w, h); g.drawImage(src, sx, sy, sw, sh, 0, 0, w, h - 190); if (app.scope.on) { const o = $('#skc'); g.drawImage(o, sx / src.width * o.width, sy / src.height * o.height, sw / src.width * o.width, sh / src.height * o.height, 0, 0, w, h - 190); }
  const cs = getComputedStyle(document.documentElement).getPropertyValue('--serif'), sf = getComputedStyle(document.body).fontFamily, e = card && BY_ID.get(card.o.id), n = app.scope.on ? (app.scope.st.cur ? app.scope.st.cur.zh : '今晚的星空') : e ? e.zh : near ? nameOf(near) : app.region.reg.zh, d = new Date(); g.fillStyle = '#eef2ff'; g.font = `600 64px ${cs}`; g.textBaseline = 'middle'; g.fillText(n, 56, h - 118); g.font = `36px ${sf}`; g.fillStyle = 'rgba(200,212,245,.8)'; g.fillText(app.scope.on ? '从望远镜里看到' : trueText(app.region.reg.id, flight.pos)[0], 58, h - 54); g.textAlign = 'right'; g.font = `600 44px ${cs}`; g.fillStyle = '#f4cf8e'; g.fillText('星海', w - 56, h - 118); g.font = `36px ${sf}`; g.fillStyle = 'rgba(200,212,245,.8)'; g.fillText(`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, w - 56, h - 54); sfx('shutter'); app.flash(0.6);
  const url = c.toDataURL('image/jpeg', 0.92), can = coarse && navigator.canShare; app.ui.modal(`<div class="shot"><img src="${url}" alt="明信片：${n}"><p>${coarse ? '长按图片可以保存' : '你的明信片'}</p><div class="two"><button class="btn g" data-a="x">关闭</button>${can ? '<button class="btn" data-a="share">分享</button>' : `<a class="btn" download="星海-${n}.jpg" href="${url}">保存</a>`}</div></div>`, async (a) => { if (a === 'share') { try { const f = new File([await (await fetch(url)).blob()], `星海-${n}.jpg`, { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); } catch {} } });
};

/* —— 望远镜 —— */
app.openSky = (ab) => { if (!app.sky.cons) return app.toast('星座数据没有加载成功'); if (app.runs.on) app.runs.end(true); if (card) app.closeCard(); stopAuto(); release(); app.back = app.mode === 'title' ? 'title' : 'fly'; app.mode = 'sky'; app.ui.hideTitle(); hud(false); app.scope.open(ab); };
app.closeSky = () => { app.scope.close(); scene.add(app.sky.group); app.sky.set(app.region.reg.sky); app.mode = app.back; snd.music(app.region.reg.mood); if (app.mode === 'title') app.ui.title(); else { hud(true); app.questChanged(); } };

/* —— 开始 / 主页 —— */
const hud = (v) => { $('#hud').classList.toggle('on', v); $('#marks').classList.toggle('on', v); if (v) $('#b-log').innerHTML = ic('log') + (app.ui.todayLeft() || app.canUpgrade() ? '<i class="dot"></i>' : ''); };
app.play = (quiet, then) => { const first = !S.first; S.first = 1; save(); app.ui.hideTitle(); const go = () => { app.mode = 'fly'; hud(true); $('#g-t').textContent = ''; app.questChanged(); then && then(); }; if (S.region !== app.region.reg.id && !then && !quiet) { return app.jump(S.region); } blend = snap(1.6); chase.init = false; flight.auto = null; go(); if (first) snd.music('sol'); };
app.home = () => { if (app.runs.on) app.runs.end(true); if (card) app.closeCard(); stopAuto(); release(); const r = S.region; const go = async () => { if (app.region.reg.id !== 'sol') { app.flash(1); const s = await getRegion('sol'); enter(s, 'earth'); } S.region = r; save(); setTitle(); }; go(); };
/* 封面上的月球按构图摆放，不压住标题；启程后平滑回到当天的真实位置 */
let moonK = 0; const moonV = new THREE.Vector3();
function poseMoon(m, dt, reg) {
  const o = reg.by.get('moon'); if (!o || !o.model) return; const was = moonK; moonK = m === 'title' ? 1 : Math.max(0, moonK - dt / 1.4); if (!was && !moonK) return;
  if (m === 'title') { const [x, y, px] = portrait ? (H < 700 ? [0.16, 0.42, W * 0.065] : [0.2, 0.63, W * 0.07]) : W < 900 ? [0.2, 0.3, H * 0.07] : [0.47, 0.17, H * 0.055]; camera.updateMatrixWorld(true); moonV.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(o.r * H / (2 * px * Math.tan(camera.fov * Math.PI / 360))).add(camera.position); }
  const k = moonK * moonK * (3 - 2 * moonK); o.model.group.position.copy(o.pos).lerp(moonV, k);
}
function setTitle() { app.mode = 'title'; hud(false); titleT = 0; const e = app.region.by.get('earth'), s = e.pos.clone().negate().normalize(), side = V([-s.z, 0, s.x]); flight.pos.copy(e.pos).addScaledVector(s, 27).addScaledVector(side, 20).add(V([0, 6, 0])); flight.face(tmp.copy(e.pos).addScaledVector(side, -14).sub(flight.pos)); flight.speed = 0; flight.dir(); app.ui.title(); }

/* —— 结局 —— */
function finale() {
  S.done = true; save(true); app.mode = 'cine'; hud(false); app.ui.hideCard(); if (card) card = null; const L = ['你走到了能看见的尽头。', '这些光出发的时候，宇宙里还没有一颗恒星。', '它们走了一百三十八亿年，刚好在今天遇见你。', '回头看。', '所有的星系、所有的恒星，都在你身后。', '其中一颗暗淡的黄色恒星旁边，有一粒蓝色的光。', '那是你出发的地方。'], c = $('#cine'); c.hidden = false; c.innerHTML = '<p></p><button data-a="skip">跳过</button>'; let i = 0, tm; snd.music('web'); cine = { t: 0, from: flight.pos.clone() }; blend = snap(2);
  const end = async () => { clearTimeout(tm); c.onclick = null; cine = null; app.mode = 'warp'; warp.t = 0; warp.ready = false; warp.u.uC.value.set('#9fd0ff'); sfx('warp'); c.innerHTML = '<p class="on">回家</p>'; await new Promise((r) => setTimeout(r, 500)); warp.next = { r: await getRegion('sol'), id: 'sol', fin: 1 }; warp.ready = true; }, next = () => { const p = c.querySelector('p'); if (!p || !cine) return; p.classList.remove('on'); tm = setTimeout(() => { if (i >= L.length) return end(); p.textContent = L[i++]; p.classList.add('on'); tm = setTimeout(next, 3300); }, 900); }; c.onclick = (e) => { if (e.target.closest('button')) end(); }; next();
}
let cine = null; function finaleEnd() { enter(warp.next.r, 'earth'); app.mode = 'fly'; $('#cine').hidden = true; app.flash(1); sfx('done'); app.ui.modal(`<div class="dlg"><p>主线远征全部完成</p><h2>宇宙漫游者</h2><p>你见过了宇宙最老的光，也重新见到了家。图鉴里还有没去过的地方，每天的星空也都不一样。</p><div class="rw"><span>图鉴 <b>${Object.keys(S.e).length}</b> 条</span><span><b>${stars()}</b> 颗星</span></div><button class="btn" style="width:100%" data-a="x">看看地球</button></div>`, () => { hud(true); app.questChanged(); }); }

/* —— 标签 —— */
let marks = [], tgtEl, arrEl; const px = {};
function buildMarks() {
  const h = $('#marks'); h.innerHTML = `<div id="tgt">${ic('reticle')}<button type="button"><b></b><small></small></button></div><div id="arrow">${ic('arrow')}<b></b></div>`; tgtEl = $('#tgt'); arrEl = $('#arrow'); $('#tgt button').onclick = () => app.goGoal();
  marks = app.region.objs.map((o) => { const b = document.createElement('button'), c = o.gate ? '#c9d8ff' : BY_ID.has(o.id) ? catOf(o.id).c : '#fff'; b.type = 'button'; b.className = 'mk' + (o.gate ? ' gate' : ''); b.style.setProperty('--c', c); b.innerHTML = `<i></i><span>${nameOf(o)}</span>`; b.onclick = () => { if (app.mode === 'fly') autoTo(o.id); }; h.append(b); return { o, b, w: nameOf(o).length * 13 + 22, on: false, seen: null }; });
}
function project(p, out) { tmp.copy(p).applyMatrix4(camera.matrixWorldInverse); out.behind = tmp.z > 0; const z = -tmp.z; tmp.applyMatrix4(camera.projectionMatrix); out.x = (tmp.x * 0.5 + 0.5) * W; out.y = (0.5 - tmp.y * 0.5) * H; out.z = z; return out; }
let mkT = 0; const eta = (o) => { const L = Math.max(0, flight.pos.distanceTo(o.pos) - o.r * (o.stop || 3)); return Math.max(1, Math.round(1.5 + L / (app.region.reg.vmax * flight.mult) + Math.log(1 + L / (o.r + 6)) * 1.1)); };
function updateMarks(dt) {
  const c = app.cur(), tid = c && app.targetId(c.s), rid = c && regOf(c.s), here = rid === app.region.reg.id, racing = app.runs.on, k2 = 1 / Math.tan(camera.fov * Math.PI / 360) * H / 2; mkT -= dt; const re = mkT <= 0; if (re) mkT = 0.18;
  let tgt = null; const L = []; for (const m of marks) { const o = m.o, p = project(o.pos, m.p ||= {}), d = p.z; m.pr = o.r / Math.max(0.1, d) * k2; if (here && o.id === tid) { tgt = m; m.want = false; continue; } if (!re) { if (m.on) L.push(m); continue; } const par = o.par && app.region.by.get(o.par), dd = flight.pos.distanceTo(o.pos); m.want = !racing && !p.behind && p.x > 6 && p.x < W - 20 && p.y > 60 && p.y < H - 30 && m.pr < 90 && (!par || dd < Math.max(110, par.r * 9)) && !(card); m.dd = dd; if (m.want) L.push(m); }
  if (re) { const big = marks.filter((m) => m.pr > 26 && !m.o.soft && !m.o.gate && !m.p.behind); L.sort((a, b) => a.dd - b.dd); const used = tgt && !tgt.p.behind ? [[tgt.p.x - 50, tgt.p.y - 34, 100, 100]] : [], max = portrait ? 9 : 16; let n = 0; used.push([W / 2 - (portrait ? 34 : 60), H / 2 - 20, portrait ? 68 : 120, 110]); for (const m of marks) m.nx = false; for (const m of L) { if (n >= max) break; const x = m.p.x - 8 + Math.min(40, m.pr), y = m.p.y - 13, r = [x, y, m.w, 26]; if (big.some((k) => k !== m && k.p.z < m.p.z && Math.hypot(k.p.x - m.p.x, k.p.y - m.p.y) < k.pr * 1.02)) continue; if (x + m.w > W + 16 || used.some((u) => r[0] < u[0] + u[2] && r[0] + r[2] > u[0] && r[1] < u[1] + u[3] && r[1] + r[3] > u[1])) continue; used.push(r); m.nx = true; n++; } for (const m of marks) { const on = m.nx && m !== tgt; if (on !== m.on) { m.on = on; m.b.classList.toggle('on', on); } const sn = !!S.e[m.o.id]; if (sn !== m.seen) { m.seen = sn; m.b.classList.toggle('seen', sn); } m.b.classList.toggle('far', m.dd > 900); } }
  for (const m of marks) if (m.on) m.b.style.transform = `translate(${(m.p.x + Math.min(40, m.pr)).toFixed(1)}px,${(m.p.y - 20).toFixed(1)}px)`;
  let show = false, arrow = false; if (tgt && !racing) { const p = tgt.p, inside = !p.behind && p.x > 30 && p.x < W - 30 && p.y > 130 && p.y < H - (portrait ? 190 : 70); if (inside) { show = true; const s = clamp(tgt.pr / 27, 0.85, 3.2); tgtEl.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; tgtEl.firstChild.style.scale = s; const b = tgtEl.children[1]; b.style.top = Math.min(100, 32 * s + 3) + 'px'; if (re) { b.firstChild.textContent = nameOf(tgt.o); b.lastChild.textContent = inRange(tgt.o) && !tgt.o.gate ? '已在扫描范围' : `约 ${eta(tgt.o)} 秒`; } }
    else { arrow = true; let dx = p.x - W / 2, dy = p.y - H / 2; if (p.behind) { dx = -dx; dy = -dy; } if (Math.hypot(dx, dy) < 5) dx = 10; const mx = W / 2 - 44, my = H / 2 - (portrait ? 215 : 92), k = Math.min(mx / Math.abs(dx || 1e-3), my / Math.abs(dy || 1e-3)), x = W / 2 + dx * k, y = H / 2 + dy * k, a = Math.atan2(dy, dx); arrEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; arrEl.firstChild.style.transform = `rotate(${a + Math.PI / 2}rad)`; const b = arrEl.lastChild; if (re) b.textContent = nameOf(tgt.o); const nw = nameOf(tgt.o).length * 7; b.style.left = clamp(-Math.cos(a) * (30 + nw), nw + 8 - x, W - x - nw - 8) + 'px'; b.style.top = -Math.sin(a) * 34 + 'px'; } }
  tgtEl.classList.toggle('on', show); arrEl.classList.toggle('on', arrow);
  if (re && c) { const o = tgt && tgt.o; $('#g-e').textContent = flight.auto ? '' : c.s.t === 'con' || c.s.t === 'run' || c.s.t === 'sample' ? '开始' : rid && !here ? '跃迁' : c.s.t === 'fly' || c.s.t === 'boost' ? '' : o && inRange(o) && c.s.t === 'scan' ? '扫描' : '前往'; }
}
let hudT = 0; function updateHud(dt) {
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('#say').classList.remove('on'); } hudT -= dt; if (hudT > 0) return; hudT = 0.15; const n = flight.near, o = n && n.s < Math.max(n.o.r * 7, 16) ? n.o : null; near = o; const z = (o ? nameOf(o) : app.region.reg.zh); if ($('#w-zh').textContent !== z) $('#w-zh').textContent = z; const [a, b] = trueText(app.region.reg.id, flight.pos); $('#w-1').textContent = a; $('#w-2').textContent = b;
  const t = pickScan(), rd = t && !(S.e[t.id] & 1) || (t && app.cur() && app.cur().s.t === 'visit' && app.cur().s.id === t.id), B = $('#b-scan'); B.classList.toggle('ready', !!rd && !scan); B.classList.toggle('new', !!t); B.lastElementChild.textContent = t && !rd ? '查看' : '扫描'; $('#auto').hidden = !flight.auto;
  const bh = o && o.bh ? o : null, D = $('#dilate'); D.hidden = !bh; if (bh) { const f = 1 / Math.sqrt(Math.max(0.03, 1 - bh.bh / flight.pos.distanceTo(bh.pos))); D.textContent = `时间变慢：这里 1 小时，远方 ${f < 2 ? '1 小时 ' + Math.round((f - 1) * 60) + ' 分' : f.toFixed(1) + ' 小时'}`; }
}

/* —— 输入 —— */
const stage = $('#stage'), pad = $('#pad'), nub = $('#nub'), pts = new Map(); let stick = null, home0 = null, wheel = 0; const keys = new Set();
function release() { stick = null; keys.clear(); pts.clear(); input.x = input.y = input.go = 0; input.boost = input.brake = false; nub.style.transform = ''; pad.style.transform = ''; $('#b-boost').classList.remove('down'); }
stage.addEventListener('pointerdown', (e) => {
  if (paused) return; stage.setPointerCapture(e.pointerId); if (app.mode === 'sky') return app.scope.down(e.pointerId, e.clientX, e.clientY); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (app.mode === 'card' && pts.size === 2) { const [a, b] = [...pts.values()]; wheel = Math.hypot(a.x - b.x, a.y - b.y); }
  if (app.mode === 'fly' && e.pointerType !== 'mouse' && e.clientX < W * 0.5 && e.clientY > H * (portrait ? 0.55 : 0.3) && !stick) { const r = pad.getBoundingClientRect(); home0 ||= null; const cx = r.left + r.width / 2, cy = r.top + r.height / 2; stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (Math.hypot(e.clientX - cx, e.clientY - cy) < 60) { stick.x = cx; stick.y = cy; moveStick(e.clientX, e.clientY); } else { stick.x = clamp(e.clientX, 70, W); stick.y = Math.min(e.clientY, H - 60); pad.style.transform = `translate(${stick.x - cx}px,${stick.y - cy}px)`; } input.go = 0.35; }
});
function moveStick(x, y) { const dx = x - stick.x, dy = y - stick.y, L = Math.hypot(dx, dy), k = Math.min(1, L / 48), a = Math.atan2(dy, dx); nub.style.transform = `translate(${Math.cos(a) * k * 46}px,${Math.sin(a) * k * 46}px)`; const dz = (v, z) => (Math.abs(v) < z ? 0 : (v - Math.sign(v) * z) / (1 - z)); input.x = dz(Math.cos(a) * k, 0.12); input.y = -dz(Math.sin(a) * k, 0.24) * (S.set.inv ? -1 : 1) * 0.8; input.go = k > 0.12 ? 0.45 + k * 0.55 : 0.35; if (flight.auto && k > 0.4) stopAuto(); }
stage.addEventListener('pointermove', (e) => {
  if (app.mode === 'sky') return app.scope.move(e.pointerId, e.clientX, e.clientY); const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (stick && stick.id === e.pointerId) return moveStick(e.clientX, e.clientY);
  if (app.mode === 'card' && card) { if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); card.z = clamp(card.z * wheel / d, 0.62, 1.8); wheel = d; return; } card.spin = 0; card.yaw -= dx * 0.007; card.pitch = clamp(card.pitch + dy * 0.006, -1.35, 1.35); } else if (app.mode === 'fly' && !flight.auto) { const k = (coarse ? 0.0052 : 0.0038); input.lookX -= dx * k; input.lookY -= dy * k * (S.set.inv ? -1 : 1); }
});
const up = (e) => { if (app.mode === 'sky') app.scope.up(e.pointerId, e.type === 'pointerup' ? e.clientX : undefined, e.clientY); pts.delete(e.pointerId); if (stick && stick.id === e.pointerId) { stick = null; input.x = input.y = input.go = 0; nub.style.transform = pad.style.transform = ''; } }; stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', (e) => { e.preventDefault(); if (app.mode === 'sky') app.scope.zoom(Math.exp(e.deltaY * 0.0009)); else if (card) card.z = clamp(card.z * Math.exp(e.deltaY * 0.0009), 0.62, 1.8); }, { passive: false }); stage.addEventListener('contextmenu', (e) => e.preventDefault());
{ const b = $('#b-boost'), d = (v) => (e) => { e.preventDefault(); if (v && e.pointerId !== undefined) try { b.setPointerCapture(e.pointerId); } catch {} input.boost = v; b.classList.toggle('down', v); }; b.addEventListener('pointerdown', d(true)); b.addEventListener('pointerup', d(false)); b.addEventListener('pointercancel', d(false)); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
$('#b-scan').addEventListener('click', () => { if (app.runs.on) return; const o = pickScan(); if (o) doScan(o); else { sfx('no'); app.say('附近没有可以扫描的东西，再靠近一些。', 3); } }); $('#goal').addEventListener('click', () => app.goGoal()); $('#auto').addEventListener('click', stopAuto);
$('#b-map').addEventListener('click', () => { sfx('open'); app.ui.map(); }); $('#b-log').addEventListener('click', () => { sfx('open'); app.ui.sheet(); }); $('#b-home').addEventListener('click', () => { sfx('close'); app.home(); });
const setKeys = () => { const h = (...k) => k.some((x) => keys.has(x)); input.x = (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0); input.y = ((h('ArrowUp') ? 1 : 0) - (h('ArrowDown') ? 1 : 0)) * (S.set.inv ? -1 : 1); input.go = h('KeyW') ? 1 : 0; input.brake = h('KeyS'); input.boost = h('ShiftLeft', 'ShiftRight'); if (flight.auto && (input.x || input.y || input.go || input.brake)) stopAuto(); };
addEventListener('keydown', (e) => {
  if (e.repeat) return; if (e.code === 'Escape') { if (!$('#modal').hidden) { $('#modal').hidden = true; return; } if (app.ui.busy) return app.ui.closeSheet(); if (app.mode === 'sky') return app.closeSky(); if (card) return app.closeCard(); return; } if (app.ui && app.ui.busy) return;
  if (app.mode === 'card' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); return app.closeCard(); } if (app.mode === 'title' && e.code === 'Enter' && e.target === document.body) return app.play(); if (app.mode !== 'fly') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space') return $('#b-scan').click(); if (e.code === 'KeyF') return app.goGoal(); if (e.code === 'KeyM') return $('#b-map').click(); if (e.code === 'KeyC') return app.ui.sheet('codex'); keys.add(e.code); setKeys();
});
addEventListener('keyup', (e) => { if (keys.delete(e.code)) setKeys(); }); addEventListener('blur', () => { keys.clear(); if (!coarse) { input.x = input.y = input.go = 0; input.boost = input.brake = false; } }); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); document.addEventListener('gesturestart', (e) => e.preventDefault());

/* —— 每帧 —— */
function render() { renderer.info.reset(); out.uniforms.uGr.value = (shared.time.value * 60 % 97 | 0) * 1.7; out.uniforms.uSat.value = app.mode === 'warp' || app.mode === 'sky' ? 0.9 : app.region ? { sol: 1, stars: 0.82, life: 0.62, galaxy: 0.74, group: 0.74, web: 0.7 }[app.region.reg.id] : 1; if (app.mode === 'warp') { pass.scene = warp.s; pass.camera = warp.c; } else if (app.mode === 'sky') { pass.scene = app.scope.scene; pass.camera = app.scope.cam; } else { pass.scene = scene; pass.camera = camera; } composer.render(); }
function camTo(p, q2, fov, tx, ty, dt) { if (blend) { blend.t += dt; const k = clamp(blend.t / blend.T, 0, 1), e = k * k * (3 - 2 * k); camera.position.lerpVectors(blend.p, p, e); camera.quaternion.slerpQuaternions(blend.q, q2, e); camera.fov = blend.f + (fov - blend.f) * e; ox = blend.ox + (tx - blend.ox) * e; oy = blend.oy + (ty - blend.oy) * e; if (k >= 1) blend = null; } else { camera.position.copy(p); camera.quaternion.copy(q2); camera.fov = fov; ox = tx; oy = ty; } camera.setViewOffset(W, H, ox * W, oy * H, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
/** 相机曝光：被太阳照亮的行星占满画面时，背景里的暗星就拍不出来 */
function dimSky(dt, reg) { let k = 0; if (reg.reg.id === 'sol') { camera.getWorldDirection(tmp); for (const o of reg.objs) { if (o.gate || o.r < 1) continue; const d = tmp2.copy(o.pos).sub(camera.position), L = d.length(), a = Math.min(1, o.r / Math.max(L, o.r)), in_ = d.dot(tmp) / L; if (in_ > 0.35) k = Math.max(k, clamp((a - 0.05) * 5, 0, 1) * (o.id === 'sun' ? 1 : 0.86)); } } const want2 = 1 - k * 0.8; shared.dim.value += (want2 - shared.dim.value) * Math.min(1, dt * 1.6); }
const mLook = new THREE.Matrix4(), UPV = V([0, 1, 0]), cp = new THREE.Vector3();
function step(dt) {
  const t = (shared.time.value += dt), reg = app.region, m = app.mode; if (m === 'warp') { warp.t += dt; const k = Math.min(1, warp.t / 1.5); warp.u.uT.value += dt * (0.4 + k * 1.6); warp.u.uA.value = W / H; warp.u.uK.value = k; if (warp.ready && warp.t > (FAST ? 1.2 : 2.9)) { if (warp.next.fin) finaleEnd(); else landed(); } return; }
  if (m === 'sky') { app.scope.update(dt); return; }
  if (m === 'fly') { flight.portrait = portrait; app.runs.update(dt); flight.update(dt, input, reg.objs, reg.reg); idleT += dt; S.km += flight.speed * dt;
    const c = app.cur(); if (c && c.s.t === 'fly') { if (flight.speed > 1.2) flyT += dt; if (flyT > 1.6) { advance(); app.questChanged(); } } else if (c && c.s.t === 'boost') { if (input.boost) boostT += dt; if (boostT > 0.8) { advance(); app.questChanged(); } }
    for (const o of reg.objs) { if (o.gate) { if (!app.runs.on && flight.pos.distanceTo(o.pos) < o.r * 0.95 && REGIONS[reg.reg.i + o.gate]) { app.jump(REGIONS[reg.reg.i + o.gate].id); return; } continue; } const v = S.e[o.id] || 0; if (!(v & 1) || v === 7 || app.runs.on || flight.auto && flight.auto.kind) continue; const d = flight.pos.distanceTo(o.pos), s = d - o.r; if (d > o.r * 8 + 14) continue; if (!dirs.has(o.id)) dirs.set(o.id, flight.pos.clone().sub(o.pos).normalize()); if (!(v & 2) && (o.soft ? d < o.r * 0.92 : s < o.r * ((o.min || 1.13) - 1) + 1.7)) grant(o, 2); else if (!(v & 4) && tmp.copy(flight.pos).sub(o.pos).normalize().dot(dirs.get(o.id)) < -0.55) grant(o, 4); }
    if (scan) { scan.t += dt; const p = scan.t / scan.T, u = shell.material.uniforms; u.uP.value = Math.min(1, p); u.uK.value = Math.min(1, p * 6) * (p > 1 ? Math.max(0, 1 - (p - 1) * 4) : 1); $('#scan-p').style.strokeDasharray = `${Math.min(100, p * 100)} 100`; if (surf(scan.o) > rangeOf(scan.o) * 1.5) { scan = null; shell.visible = false; $('#scan-p').style.strokeDasharray = '0 100'; app.say('离得太远了，扫描中断。', 3); } else if (p >= 1.05) { const o = scan.o, c1 = app.cur(); scan = null; shell.visible = false; $('#scan-p').style.strokeDasharray = '0 100'; if (c1 && c1.s.t === 'visit' && c1.s.id === o.id) { S.day.visit = 1; S.track = null; reward(20, 3); app.toast('今日拜访完成', 1); app.dayCheck(); stepping = true; } if (S.e[o.id] & 1) openCard(o, 0); else grant(o, 1, 1); } } }
  // 船
  ship.root.visible = m === 'fly' || m === 'title'; ship.root.scale.setScalar(portrait ? 0.48 : 0.46); ship.root.position.copy(flight.pos); flight.quat(ship.root.quaternion); ship.root.inner.position.y = Math.sin(t * 1.3) * 0.03; ship.root.engine(m === 'title' ? 0.35 : clamp(flight.boostK * (input.boost || flight.auto ? 1 : 0.55), 0, 1)); snd.engine(m === 'fly' ? flight.boostK * (input.boost || flight.auto ? 1 : 0.5) : 0, m === 'fly' ? Math.min(200, flight.speed) : 0);
  const ls = reg.reg.id === 'sol' ? tmp2.copy(flight.pos).negate().normalize() : reg.reg.id === 'stars' && flight.near ? tmp2.copy(flight.near.o.pos).sub(flight.pos).normalize().add(tmp.set(0, 0.5, 0)).normalize() : tmp2.set(0.5, 0.65, 0.55).normalize(); { const cr = m === 'card' && card && card.c && card.o && reg.crafts && reg.crafts.has(card.o.id) ? card.o : null, c = cr ? cr.pos : flight.pos, R = cr ? cr.r * 2.6 : 0.7, sc = ship.key.shadow.camera; ship.key.target.position.copy(c); ship.key.position.copy(c).addScaledVector(ls, R * 4); if (sc.right !== R) { sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = R * 0.5; sc.far = R * 9; sc.updateProjectionMatrix(); ship.key.shadow.bias = -0.0008; ship.key.shadow.normalBias = R * 0.012; } ship.key.target.updateMatrixWorld(); }
  // 镜头
  if (m === 'title') { titleT += dt; const e = reg.by.get('earth'), a = Math.sin(titleT * 0.07) * 0.10, d = portrait ? 3.6 : 2.7; flight.dir(); cp.copy(flight.fwd).multiplyScalar(-d).applyAxisAngle(UPV, 0.62 + a).add(tmp.set(0, 0.62, 0)); const p = cp.clone().add(flight.pos); mLook.lookAt(p, tmp.copy(flight.pos).addScaledVector(flight.fwd, 0.6), UPV); Q.setFromRotationMatrix(mLook); void e; camTo(p, Q, portrait ? 60 : 50, portrait ? 0 : W < 900 ? 0.13 : -0.10, portrait ? (H < 700 ? -0.07 : -0.035) : 0.0, dt); }
  else if (m === 'card' && card) { card.t += dt; card.yaw += dt * 0.07 * card.spin; const fit = card.d * card.z * (portrait ? 1.42 : W < 900 ? 1.2 : 1.05), c = Math.cos(card.pitch); cp.set(Math.sin(card.yaw) * c, Math.sin(card.pitch), Math.cos(card.yaw) * c).multiplyScalar(fit).add(card.c); mLook.lookAt(cp, card.c, UPV); Q.setFromRotationMatrix(mLook); camTo(cp, Q, portrait ? 62 : 50, portrait ? 0 : W < 900 ? 0.21 : 0.15, portrait ? 0.225 : 0, dt); if (want && (want.t -= dt) <= 0) { const id = want.id; want = null; shoot(id); } }
  else if (m === 'cine' && cine) { cine.t += dt; const k = clamp(cine.t / 24, 0, 1), e = k * k * (3 - 2 * k), p = cine.from.clone().multiplyScalar(1 - e * 0.985); mLook.lookAt(p, cine.t < 11 ? tmp.copy(cine.from).multiplyScalar(2) : tmp.set(0, 0, 0), UPV); Q.setFromRotationMatrix(mLook); cine.q ||= camera.quaternion.clone(); cine.q.slerp(Q, 1 - Math.exp(-dt * 0.9)); camTo(p, cine.q, portrait ? 66 : 54, 0, 0, dt); }
  else { chase.update(dt, camera, flight, portrait); shakeK = Math.max(0, shakeK - dt * 2.4); if (shakeK) camera.position.add(tmp.set(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(shakeK * 0.2)); cp.copy(camera.position); Q.copy(camera.quaternion); camTo(cp, Q, chase.fov, 0, 0, dt); }
  poseMoon(m, dt, reg);
  dimSky(dt, reg); app.sky.group.position.copy(camera.position); reg.update(dt, t, camera); if (m === 'title') for (const o of reg.objs) if (o.model && o.id !== 'earth' && o.id !== 'moon') o.model.group.visible = false; if (reg.group.userData.lines) reg.group.userData.lines.visible = m === 'fly';
  dust.visible = m === 'fly'; if (dust.visible) { const u = dust.material.uniforms, s = flight.speed; u.uCam.value.copy(camera.position); u.uVel.value.copy(flight.vel).multiplyScalar(clamp(0.05 + s * 0.0004, 0, 0.07)); if (u.uVel.value.length() > 7) u.uVel.value.setLength(7); u.uK.value += (clamp(s / 30, 0, 0.55) - u.uK.value) * 0.1; }
  if (m === 'fly') { updateMarks(dt); updateHud(dt); if (idleT > 25 && !flight.auto && !scan && flight.speed < 0.5) { idleT = 0; const c = app.cur(); if (c && !app.runs.on && !app.ui.busy) app.say('点上方的目标条，我可以自动带你过去。', 5); } }
}
let last = 0, skipN = 0; function frame(now) { requestAnimationFrame(frame); const raw = Math.min(5, (now - last) / 1000); last = now; if (document.hidden) return; const dt = Math.min(raw, FAST ? 0.3 : 0.05); if (fl > 0.002) { fl *= Math.exp(-raw * 4); $('#warp').style.opacity = fl > 0.01 ? fl.toFixed(3) : 0; } if (paused) return; if (FAST && dt > 0.06) { const n = Math.ceil(dt / 0.05) * (app.turbo || 1); for (let i = 0; i < n; i++) step(Math.min(dt, 0.05)); } else for (let i = 0; i < (app.turbo || 1); i++) step(dt); if (!(FAST && app.skip) || ++skipN % app.skip === 0) render(); quality && quality.tick(raw); }

/* —— 启动 —— */
(async () => {
  const T0 = performance.now(), lap = (n) => { if (FAST) (app.laps ||= []).push([n, Math.round(performance.now() - T0)]); }; const bar = (k, t) => { $('#lf').style.width = k * 100 + '%'; if (t) $('#lt').textContent = t; }, names = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon', 'clouds', 'earth_night', 'io', 'europa', 'ganymede', 'callisto', 'triton'], one = ['io', 'europa', 'ganymede', 'callisto', 'triton', 'earth', 'moon', 'mars', 'jupiter'], img = {}; let n = 0;
  const [real, parts] = await Promise.all([loadRealSky(small), loadParts((k) => loadImage(k, false)), ...names.map((k) => loadImage(k, small && !one.includes(k)).then(async (im) => { img[k] = im || (await loadImage(k, false)); bar(++n / names.length * 0.6); }))]);
  if (!img.earth || !img.moon) { $('#lt').innerHTML = '网络不太顺，有些星球没加载出来。<a href="">再试一次</a>'; return; } for (const k of names) img[k] ||= img.moon; bar(0.62, '正在组装流萤号'); await new Promise((r) => setTimeout(r, 30));
  lap('img'); initBake(renderer); shared.noise.value = noiseTexture(); shared.sun.value.set(0, 0, 0); app.sky = buildSky(real); scene.add(app.sky.group); const tx = new Map(), cubes = new Map(), envT = env();
  app.ctx = { img, small, lean: FAST, env: envT, kind: 'near', tex: (id, im) => { if (!tx.has(id)) tx.set(id, imageTexture(im)); return tx.get(id); }, skyCube() { const k = app.ctx.kind; if (!cubes.has(k)) cubes.set(k, app.sky.cube(renderer, small ? 512 : 768)); return cubes.get(k); },
    miniWorld: (r, [a, b], i, sun) => { const t = bakeWorld({ kind: [2, 11, 1, 12, 9, 7, 3][i % 7], seed: i, a, b, w: 256 }); return new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), planetMaterial({ map: t.map, grad: t.grad, relief: 1.2, sun })); } };
  lap('sky'); ship = buildShip(envT, parts); scene.add(ship.root, ship.key, ship.key.target, ship.amb); dust = speedDust(); scene.add(dust); shell = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), scanMaterial()); shell.visible = false; shell.renderOrder = 8; scene.add(shell);
  app.ui = makeUI(app); app.scope = makeScope(app); app.runs = makeRuns(app); app.applyUp(); initDay(); bar(0.7, '正在摆放行星'); const saved = S.region, r = await buildRegion(app.ctx, REGION.get('sol'), new Date(), (k) => bar(0.7 + k * 0.28)); lap('sol'); cache.set('sol', r); enter(r, 'earth'); S.region = saved; save();
  quality = autoQuality({ id: 'cosmos', maxPR: Math.min(devicePixelRatio || 1, small ? 2 : 1.75), setPR: (v) => { PR = v; resize(); }, setBloom: (v) => { bloom.enabled = v; } }); resize(); setTitle(); step(0.016); render(); lap('first'); bar(1, '出发'); app.ready = true; requestAnimationFrame((t) => { last = t; frame(t); }); setTimeout(() => { $('#loader').classList.add('off'); document.body.classList.remove('boot'); }, 250); if (q.has('sky')) app.openSky(); if (q.has('today')) app.ui.sheet('today');
})().catch((e) => { app.failed = true; console.error(e); $('#lt').innerHTML = '出发时遇到一点问题。<a href="">再试一次</a>'; });
Object.assign(app, { rangeOf, THREE, openCard, scene, camera, step, render, doScan, autoTo, grant, enter, getRegion, SIDE, MAIN, get card() { return card; }, get scan() { return scan; }, stopAuto }); window.__starsea = app;
