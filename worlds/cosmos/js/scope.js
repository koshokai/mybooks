// 望远镜：此时此地的真实星空，把星星连成星座
import * as THREE from 'three';
import { S, save, reward } from './save.js';
import { BY_ID } from './data.js';
import { siderealDeg, guessLon, eqDir, geoDir, moonDir, moonPhase, helio, eclToScene } from './ephem.js';
import { bestMonth } from './quests.js';
import { sfx, music } from './sound.js';
import { loadImage, imageTexture } from './textures.js';

const V = (a) => new THREE.Vector3(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), D = Math.PI / 180, $ = (s, r = document) => r.querySelector(s);
const PC = { mercury: ['#d8cdbb', '水星'], venus: ['#fff4d0', '金星'], mars: ['#ff9468', '火星'], jupiter: ['#ffe3b8', '木星'], saturn: ['#f3dca0', '土星'] };
export function makeScope(app) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, 0.1, 400), pivot = new THREE.Group(); scene.add(pivot);
  // 地平线：真实荒野的夜间全景照片（天空部分透明），压到夜里的亮度
  const ground = new THREE.Mesh(new THREE.SphereGeometry(60, 96, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, uniforms: { uG: { value: 1 }, uT: { value: null }, uHas: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float uG, uHas; uniform sampler2D uT; void main(){ vec3 d = normalize(vD); float el = asin(clamp(d.y, -1., 1.)) * 57.29578, u = atan(d.x, -d.z) / 6.2831853 + .5, v = (el + 49.92) / 74.0; vec2 dx = vec2(fract(u + .5) - .5, v); vec2 g1 = dFdx(dx), g2 = dFdy(dx); g1.x -= floor(g1.x + .5); g2.x -= floor(g2.x + .5);
      vec4 t = v < 1. ? textureGrad(uT, vec2(u, max(v, .004)), g1, g2) : vec4(0.); vec3 lin = pow(t.rgb, vec3(2.2)); float l = dot(lin, vec3(.3,.55,.15)); vec3 gr = mix(vec3(l), lin, .55) * vec3(.105,.115,.135) * mix(1., .35, smoothstep(-8., -40., el));
      float a = uHas > .5 ? t.a : smoothstep(.3, -.3, el); if (uHas < .5) gr = vec3(.004,.005,.007); vec3 air = vec3(.052,.050,.046); float k = exp(-max(d.y, 0.) * 6.5) * .5; gl_FragColor = vec4(mix(air, gr, a), max(k, a) * uG); }` })); ground.renderOrder = 5; ground.frustumCulled = false; scene.add(ground);
  const el = $('#sky'), st = { yaw: 0, alt: 35 * D, fov: 66, ty: null, lat: 35, hour: 21, base: new Date(), cur: null, done: new Set(), sel: -1, ptr: null, idle: 0, flash: 0, hint: null, on: false, vis: [] };
  let cv, g, W = 1, H = 1, pr = 1, moonCv = null; const M = new THREE.Matrix4(), v = new THREE.Vector3(), m3 = new THREE.Matrix4();
  const date = () => { const d = new Date(st.base); d.setHours(0, 0, 0, 0); d.setTime(d.getTime() + st.hour * 3600e3); return d; };
  function orient() { const lst = siderealDeg(date(), guessLon()), z = V(eqDir(lst, st.lat)), p = V(eqDir(0, 90)), e = p.clone().cross(z).normalize(), n = z.clone().cross(e); M.set(e.x, e.y, e.z, 0, z.x, z.y, z.z, 0, -n.x, -n.y, -n.z, 0, 0, 0, 0, 1); pivot.quaternion.setFromRotationMatrix(M); st.vis = null; }
  const loc = (d) => v.copy(d).applyQuaternion(pivot.quaternion), altOf = (d) => Math.asin(clamp(loc(d).y, -1, 1)) / D;
  const scr = (d, o) => { v.copy(d).applyQuaternion(pivot.quaternion).multiplyScalar(50).project(cam); o.x = (v.x * 0.5 + 0.5) * W; o.y = (0.5 - v.y * 0.5) * H; o.z = v.z; return o; };
  const visible = () => (st.vis ||= app.sky.cons.list.map((c) => ({ c, a: altOf(c.dir) })).filter((o) => o.a > 16).sort((a, b) => (BY_ID.has('con_' + b.c.ab) - BY_ID.has('con_' + a.c.ab)) || b.a - a.a));
  const T = (h) => { const x = ((h % 24) + 24) % 24; return String(Math.floor(x)).padStart(2, '0') + ':' + String(Math.round((x % 1) * 60)).padStart(2, '0'); };
  function ui() {
    const c = st.cur, e = c && BY_ID.get('con_' + c.ab), ok = c && S.con[c.ab], d = date(), n = Object.keys(S.con).length;
    el.innerHTML = `<canvas id="skc" style="position:absolute;inset:0;width:100%;height:100%"></canvas><div class="k-t"><button class="ib" data-a="x" aria-label="离开望远镜">${app.ic('back')}</button><div><b>${app.sameDay(d) || st.hour > 23.99 ? '今晚的星空' : d.getMonth() + 1 + ' 月的星空'}</b><span>连成 ${n} / 88 个星座</span></div><button class="ib" data-a="shot" aria-label="拍照">${app.ic('cam')}</button></div>
      <div class="k-b"><div class="k-i"><div>${c ? `<b>${c.zh}</b><p>${ok ? (e ? e.facts[0] : '连好了。这也是全天 88 个星座之一。') : `点一颗星，再点相邻的星，把 ${c.segs.length} 条线连起来`}</p>` : '<b>选一个星座</b><p>点画面里的名字，或者从下面挑。拖动画面可以转头。</p>'}</div>${c && !ok ? '<button class="btn g sm" data-a="hint">提示</button>' : ''}${c && ok && e ? '<button class="btn g sm" data-a="info">详情</button>' : ''}</div>
      <div class="k-l">${visible().slice(0, 40).map(({ c: q }) => `<button class="chip ${c === q ? 'on' : ''}" data-c="${q.ab}">${S.con[q.ab] ? '★ ' : ''}${q.zh}</button>`).join('')}</div>
      <div class="k-s"><span id="k-h">${T(st.hour)}</span><input type="range" min="18" max="30" step="0.25" value="${st.hour}" aria-label="时间" /><button data-a="lat">${{ 35: '北纬 35°', 0: '赤道', '-35': '南纬 35°' }[st.lat]}</button></div></div>`;
    cv = $('#skc', el); g = cv.getContext('2d'); size(); const list = $('.k-l', el), on = $('.chip.on', list); if (on) list.scrollLeft = on.offsetLeft - 60;
    $('input', el).oninput = (ev) => { st.hour = +ev.target.value; $('#k-h', el).textContent = T(st.hour); orient(); }; $('input', el).onchange = ui;
  }
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return; sfx('tap'); const a = b.dataset.a;
    if (b.dataset.c) return pick(app.sky.cons.by.get(b.dataset.c)); if (a === 'x') return app.closeSky(); if (a === 'hint') { st.hint = nextSeg(); st.flash = 3; return; } if (a === 'lat') { st.lat = { 35: 0, 0: -35, '-35': 35 }[st.lat]; orient(); return ui(); } if (a === 'info') return app.ui.entry('con_' + st.cur.ab); if (a === 'shot') return app.postcard();
  });
  function size() { W = innerWidth; H = innerHeight; pr = Math.min(2, devicePixelRatio || 1); if (cv) { cv.width = W * pr; cv.height = H * pr; } cam.aspect = W / H; }
  const nextSeg = () => { const c = st.cur; if (!c) return null; const i = c.segs.findIndex(([a, b], k) => !st.done.has(k) && (st.sel < 0 || a === st.sel || b === st.sel)); return i >= 0 ? i : c.segs.findIndex((_, k) => !st.done.has(k)); };
  function pick(c, quiet) {
    if (!c) return; if (altOf(c.dir) < 18) { // 换到看得见的时间和地方
      let ok = false; const h0 = st.hour, b0 = st.base; for (const lat of [st.lat, 35, 0, -35]) { st.lat = lat; for (let h = 19; h <= 29 && !ok; h += 0.5) { st.hour = h; orient(); if (altOf(c.dir) > 26) ok = true; } if (ok) break; }
      if (!ok) { st.hour = 21; const t = new Date(); t.setMonth(bestMonth(c.dir) - 1, 15); st.base = t; for (const lat of [35, 0, -35]) { st.lat = lat; orient(); if (altOf(c.dir) > 26) { ok = true; break; } } if (ok && !quiet) app.toast(`已调到 ${bestMonth(c.dir)} 月的夜空，这时候最适合看它`); }
      if (!ok) { st.hour = h0; st.base = b0; orient(); }
    }
    st.cur = c; st.done = new Set(S.con[c.ab] ? c.segs.map((_, i) => i) : []); st.sel = -1; st.idle = 0; st.hint = null; let r = 0; for (const n of c.nodes) r = Math.max(r, n.angleTo(c.dir)); loc(c.dir); st.ty = { yaw: Math.atan2(v.x, -v.z), alt: Math.asin(clamp(v.y, -1, 1)), fov: clamp(r / D * (W < H ? 4.4 : 3.6), 26, 92) }; ui();
  }
  const o1 = {}, o2 = {}; const nodeAt = (x, y, R = 30) => { let b = -1, bd = R; if (!st.cur) return b; st.cur.nodes.forEach((n, i) => { scr(n, o1); const d = Math.hypot(o1.x - x, o1.y - y); if (o1.z < 1 && d < bd) { bd = d; b = i; } }); return b; };
  function touch(i) {
    if (i < 0 || !st.cur || S.con[st.cur.ab]) return false; const c = st.cur; st.idle = 0; if (st.sel >= 0 && st.sel !== i) { const k = c.segs.findIndex(([a, b], n) => !st.done.has(n) && ((a === st.sel && b === i) || (b === st.sel && a === i))); if (k >= 0) { st.done.add(k); sfx('node', st.done.size - 1); if (st.done.size === c.segs.length) finish(c); } } st.sel = i; return true;
  }
  function finish(c) { S.con[c.ab] = 1; st.flash = 2.5; sfx('found'); const id = 'con_' + c.ab; if (BY_ID.has(id)) { S.e[id] = 7; reward(25, 4); } else reward(10, 1); save(); app.toast(`${c.zh}连成了`, 1); app.event('con', c.ab); setTimeout(() => st.on && st.cur === c && ui(), 900); }
  const pts = new Map(); let pinch = 0, moved = 0;
  return {
    st, scene, cam, pivot, get on() { return st.on; }, pick, touch, scr, nodeAt,
    open(ab) { if (!st.gt) { st.gt = 1; loadImage('ground').then((im) => { if (!im) return; const t = imageTexture(im); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; ground.material.uniforms.uT.value = t; ground.material.uniforms.uHas.value = 1; }); } st.on = true; el.hidden = false; st.base = new Date(); const h = st.base.getHours() + st.base.getMinutes() / 60; st.hour = h >= 18 ? h : h < 5.9 ? h + 24 : 21; if (h < 5.9) st.base = new Date(st.base - 864e5); st.lat = 35; moonCv = app.ui.moonCanvas(96, moonPhase(date())); orient(); pivot.add(app.sky.group); app.sky.group.position.set(0, 0, 0); app.sky.set('near'); app.sky.lines(0.42); st.cur = null; st.ty = null; music('sky');
      const c = ab ? app.sky.cons.by.get(ab) : null; if (c) pick(c); else { const q = visible()[0]; if (q) { loc(q.c.dir); st.yaw = Math.atan2(v.x, -v.z); st.alt = 0.62; } st.fov = W < H ? 74 : 62; ui(); } size(); },
    close() { st.on = false; el.hidden = true; el.innerHTML = ''; app.sky.lines(0); },
    resize: size,
    down(id, x, y) { pts.set(id, { x, y }); moved = 0; st.idle = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); st.ptr = null; } else { const n = nodeAt(x, y, 24); if (n >= 0 && st.cur && !S.con[st.cur.ab]) { touch(n); st.ptr = { id, x, y }; } } },
    move(id, x, y) { const p = pts.get(id); if (!p) return; const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; moved += Math.abs(dx) + Math.abs(dy); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoom(pinch / d); pinch = d; return; } if (st.ptr && st.ptr.id === id) { st.ptr.x = x; st.ptr.y = y; const n = nodeAt(x, y, 22); if (n >= 0 && n !== st.sel) touch(n); return; } st.ty = null; const k = st.fov * D / H; st.yaw -= dx * k / Math.max(0.3, Math.cos(st.alt)); st.alt = clamp(st.alt + dy * k, -0.25, 1.5); },
    up(id, x, y) { if (moved < 8 && !st.ptr && pts.size === 1 && x !== undefined) { let b = null, bd = 34; for (const { c, a } of visible()) { if (a < 0) continue; scr(c.dir, o1); const d = Math.hypot(o1.x - x, o1.y - y); if (o1.z < 1 && d < bd) { bd = d; b = c; } } if (b && b !== st.cur) { sfx('tap'); pick(b); } } pts.delete(id); st.ptr = null; pinch = 0; },
    zoom(k) { st.ty = null; st.fov = clamp(st.fov * k, 18, 95); },
    update(dt) {
      if (st.ty) { const k = 1 - Math.exp(-dt * 4), t = st.ty; st.yaw += Math.atan2(Math.sin(t.yaw - st.yaw), Math.cos(t.yaw - st.yaw)) * k; st.alt += (t.alt - st.alt) * k; st.fov += (t.fov - st.fov) * k; if (Math.abs(t.fov - st.fov) < 0.2 && Math.abs(t.alt - st.alt) < 0.002) st.ty = null; }
      cam.fov = st.fov; cam.aspect = W / H; cam.rotation.set(st.alt, -st.yaw, 0, 'YXZ'); if (W < H) cam.setViewOffset(W, H, 0, H * 0.08, W, H); else cam.setViewOffset(W, H, 0, H * 0.06, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.idle += dt; st.flash = Math.max(0, st.flash - dt); draw();
    },
  };
  function draw() {
    if (!g) return; g.setTransform(pr, 0, 0, pr, 0, 0); g.clearRect(0, 0, W, H); const t = performance.now() / 1000, F = getComputedStyle(document.body).fontFamily; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (st.fov > 34) { g.font = '13px ' + F; for (const { c } of visible()) { if (c === st.cur) continue; scr(c.dir, o1); if (o1.z > 1 || o1.x < -40 || o1.x > W + 40) continue; g.fillStyle = S.con[c.ab] ? 'rgba(244,207,142,.85)' : 'rgba(170,196,250,.66)'; g.fillText(c.zh, o1.x, o1.y); } }
    const dt = date(); for (const id in PC) { const q = geoDir(id, dt).dir, d = V(q); if (altOf(d) < 1) continue; scr(d, o1); if (o1.z > 1) continue; const r = id === 'venus' ? 13 : id === 'jupiter' ? 11 : 8, gr = g.createRadialGradient(o1.x, o1.y, 0, o1.x, o1.y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.28, PC[id][0]); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.beginPath(); g.arc(o1.x, o1.y, r, 0, 7); g.fill(); g.fillStyle = '#ffe1a8'; g.font = '13px ' + F; g.fillText(PC[id][1], o1.x, o1.y + 19); }
    { const d = V(moonDir(dt)); if (altOf(d) > -1) { scr(d, o1); if (o1.z < 1) { const s = V(eclToScene(helio('earth', dt))).negate().normalize(); scr(d.clone().lerp(s, 0.02).normalize(), o2); const a = Math.atan2(o2.y - o1.y, o2.x - o1.x), z = 40; g.save(); g.translate(o1.x, o1.y); const gl = g.createRadialGradient(0, 0, 8, 0, 0, z * 1.5); gl.addColorStop(0, 'rgba(220,230,255,.28)'); gl.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = gl; g.fillRect(-z * 2, -z * 2, z * 4, z * 4); g.rotate(a + (moonCv.waxing ? 0 : Math.PI)); g.drawImage(moonCv, -z / 2, -z / 2, z, z); g.restore(); g.fillStyle = '#ffe1a8'; g.font = '13px ' + F; g.fillText('月亮', o1.x, o1.y + 32); } } }
    g.font = '600 15px ' + F; g.fillStyle = '#ff9d7a'; for (const [n, az] of [['北', 0], ['东北', 45], ['东', 90], ['东南', 135], ['南', 180], ['西南', 225], ['西', 270], ['西北', 315]]) { v.set(Math.sin(az * D), 0.012, -Math.cos(az * D)).multiplyScalar(50).project(cam); if (v.z < 1 && Math.abs(v.x) < 1.1) g.fillText(n, (v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H); }
    const c = st.cur; if (!c) return; const P = c.nodes.map((n) => ({ ...scr(n, o1) })), ok = S.con[c.ab]; if (P.some((p) => p.z > 1)) return;
    const seg = (i, col, w, dash) => { const [a, b] = c.segs[i], A = P[a], B = P[b], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, k = Math.min(0.3, 9 / L); g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k); g.lineTo(B.x - (B.x - A.x) * k, B.y - (B.y - A.y) * k); g.stroke(); g.setLineDash([]); };
    c.segs.forEach((_, i) => { if (st.done.has(i)) { const f = st.flash > 0 && ok ? st.flash / 2.5 : 0; seg(i, `rgba(244,207,142,${0.22 + f * 0.4})`, 7 + f * 8); seg(i, '#ffe7bd', 1.8); } else seg(i, 'rgba(143,190,255,.26)', 1.2, [3, 7]); });
    if (!ok) { const h = st.flash > 0 && st.hint !== null ? st.hint : st.idle > 7 ? nextSeg() : -1; if (h >= 0) { seg(h, `rgba(143,227,255,${0.4 + 0.4 * Math.sin(t * 6)})`, 3); } P.forEach((p, i) => { g.strokeStyle = i === st.sel ? '#ffd68a' : 'rgba(170,215,255,.85)'; g.lineWidth = i === st.sel ? 2.4 : 1.5; g.beginPath(); g.arc(p.x, p.y, i === st.sel ? 12 + Math.sin(t * 5) * 1.5 : 9, 0, 7); g.stroke(); }); if (st.ptr && st.sel >= 0) { g.strokeStyle = 'rgba(255,214,138,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(P[st.sel].x, P[st.sel].y); g.lineTo(st.ptr.x, st.ptr.y); g.stroke(); } }
    scr(c.dir, o1); if (ok) { let y = Math.max(...P.map((p) => p.y)); g.font = '600 20px ' + (getComputedStyle(document.documentElement).getPropertyValue('--serif') || F); g.fillStyle = '#ffe7bd'; g.fillText(c.zh, o1.x, y + 30); }
  }
}
