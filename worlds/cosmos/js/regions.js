// 六层宇宙：每层是一张独立的场景，天体带有位置、大小、造型。坐标都从真实方向和距离换算，再按各层的规则压缩。
import * as THREE from 'three';
import * as A from './ephem.js';
import * as S from './solar.js';
import * as D from './deep.js';
import { BY_ID } from './data.js';

const V = (a) => new THREE.Vector3(...a), at = (ra, dec, r) => V(A.eqDir(ra, dec)).multiplyScalar(r), L10 = Math.log10;
export const AU = 380; // 太阳系：离太阳的距离 = 380 × √天文单位
const solR = (au) => AU * Math.sqrt(au), solPos = (p) => { const r = Math.hypot(...p); return V(A.eclToScene(p)).multiplyScalar(solR(r) / r); };
const SR = { sun: 55, mercury: 5, venus: 8.7, earth: 9, mars: 6.2, jupiter: 38, saturn: 34.6, uranus: 20.7, neptune: 20.3, moon: 4.1, phobos: 0.9, deimos: 0.7, io: 4.2, europa: 3.9, ganymede: 5.3, callisto: 5, mimas: 1.3, enceladus: 1.5, titan: 5.2, iapetus: 2.5, miranda: 1.4, titania: 2.6, triton: 3.5, pluto: 3.3, charon: 2.2, ceres: 1.9, vesta: 1.4, bennu: 0.7, halley: 0.9, c67p: 1, oumuamua: 0.7, haumea: 2.6, makemake: 2.4, eris: 3.2, sedna: 2, arrokoth: 0.9 };

/* 每个天体：id、pos、r（可见半径）、make(ctx)；可选 stop（自动驾驶停在几倍半径外）、look（环绕观察的中心和距离）、soft（可以飞进去）、label */
function solObjects(date) {
  const O = [], pos = {}, add = (id, p, o = {}) => { pos[id] = p; O.push({ id, pos: p, r: SR[id] || o.r || 1, ...o }); };
  add('sun', V([0, 0, 0]), { make: () => S.sun(SR.sun), stop: 2.6, min: 1.35 });
  const moon = (pid, id, d, ang, y = 0, o = {}) => add(id, pos[pid].clone().add(new THREE.Vector3(Math.cos(ang) * d, y * d, Math.sin(ang) * d)), { par: pid, ...o });
  const W = (id) => ({ lazy: 1, make: (c) => S.world(c, id, SR[id]) });
  for (const id of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) { const p = solPos(A.helio(id, date)); add(id, p, { make: (c) => S.planet(c, id, SR[id], p.clone().negate().normalize()), far: 1, stop: id === 'saturn' ? 3.4 : 2.7, ext: id === 'saturn' ? 1.9 : id === 'uranus' ? 1.5 : 1 }); }
  const tx = (id, p2) => ({ make: (c) => { const g = S.planet(c, id, SR[id], p2().sub(pos[id]).normalize()); return g; } });
  const md = V(A.moonDir(date)), ep = pos.earth;
  add('moon', ep.clone().addScaledVector(md, 36), { par: 'earth', ...tx('moon', () => ep.clone()) });
  const sunA = (id) => Math.atan2(-pos[id].z, -pos[id].x);
  moon('mars', 'phobos', 13, sunA('mars') + 1.0, 0.05, W('phobos')); moon('mars', 'deimos', 20, sunA('mars') - 1.1, 0.02, W('deimos'));
  for (const [id, d, a, y] of [['io', 64, 0.7, 0.05], ['europa', 84, -0.8, -0.05], ['ganymede', 112, 1.35, 0.06], ['callisto', 142, -1.5, -0.04]]) moon('jupiter', id, d, sunA('jupiter') + a, y, tx(id, () => pos.jupiter.clone()));
  moon('saturn', 'mimas', 90, sunA('saturn') + 0.75, 0.10, W('mimas')); moon('saturn', 'enceladus', 104, sunA('saturn') - 0.7, -0.12, W('enceladus')); moon('saturn', 'titan', 138, sunA('saturn') + 1.35, 0.08, { make: (c) => S.titan(c, SR.titan) }); moon('saturn', 'iapetus', 185, sunA('saturn') - 1.3, 0.14, W('iapetus'));
  moon('uranus', 'miranda', 52, sunA('uranus') + 0.9, 0.3, W('miranda')); moon('uranus', 'titania', 70, sunA('uranus') - 0.8, -0.2, W('titania')); moon('neptune', 'triton', 50, sunA('neptune') + 0.8, -0.16, tx('triton', () => pos.neptune.clone()));
  add('pluto', solPos(A.helio('pluto', date)), W('pluto')); moon('pluto', 'charon', 13, sunA('pluto') + 1.2, 0.1, W('charon'));
  const jd = A.julian(date) - 2460200.5;
  add('ceres', solPos(A.customOrbit(2.767, 0.079, 10.59, 80.25, 73.4, 60.1 + jd * 0.21408)), W('ceres')); add('vesta', solPos(A.customOrbit(2.362, 0.0894, 7.14, 103.8, 151.5, 169.4 + jd * 0.27152)), W('vesta'));
  const ea = Math.atan2(ep.z, ep.x), ring = (au, a, y = 0) => { const r = solR(au); return V([Math.cos(a) * r, y, Math.sin(a) * r]); };
  add('bennu', ring(1.26, ea + 0.55, 18), W('bennu')); add('halley', ring(1.15, ea - 0.85, 66), { make: (c) => S.comet(c, 'halley', SR.halley, pos.halley, 92), stop: 9, look: 13 }); add('c67p', ring(3.3, ea + 2.2, -60), { make: (c) => S.comet(c, 'c67p', SR.c67p, pos.c67p, 40), stop: 7, look: 9 });
  add('belt', ring(2.75, ea + 0.35, 26), { r: 6, make: () => S.beacon('#ffd29a', 6), stop: 2.4, look: 26 });
  add('parker', ring(0.052, ea + 0.2, 8), { r: 1.2, make: (c) => S.craft(c, 'parker', 1.1) }); O.at(-1).pos.setLength(82);
  const away = ep.clone().normalize(), side = V([-away.z, 0, away.x]);
  add('tiangong', ep.clone().addScaledVector(away, -9.4).addScaledVector(side, 8.6).add(V([0, 3.4, 0])), { r: 1.1, par: 'earth', make: (c) => S.craft(c, 'tiangong', 0.55), stop: 4 });
  add('jwst', ep.clone().addScaledVector(away, 58).add(V([0, 5, 0])), { r: 1.3, par: 'earth', make: (c) => S.craft(c, 'jwst', 0.9) });
  moon('mars', 'tianwen1', 10.5, sunA('mars') - 0.35, 0.35, { r: 0.9, make: (c) => S.craft(c, 'tianwen1', 0.7), stop: 4 }); moon('jupiter', 'juno', 40, sunA('jupiter') + 0.2, 1.05, { r: 1.5, make: (c) => S.craft(c, 'juno', 0.7) });
  add('kuiper', ring(41, Math.atan2(pos.pluto.z, pos.pluto.x) + 0.14, 30), { r: 7, make: () => S.beacon('#a8c8ff', 7), stop: 2.4, look: 26 });
  add('haumea', at(219, 15.5, solR(50)), { ...W('haumea'), look: 4.4, stop: 4.6 }); add('makemake', at(196, 21, solR(52.7)), W('makemake')); add('eris', at(26.5, -1, solR(95.5)), W('eris')); add('sedna', at(59, 8.5, solR(83)), W('sedna')); add('arrokoth', at(287, -20.5, solR(44)), { ...W('arrokoth'), look: 4, stop: 5 }); add('oumuamua', at(358, 24.5, solR(50)), { ...W('oumuamua'), look: 7, stop: 8 });
  add('newhorizons', at(290, -20, solR(64)), { r: 1.2, make: (c) => S.craft(c, 'newhorizons', 1.1) }); add('voyager2', at(300, -59, solR(144)), { r: 1.7, make: (c) => S.craft(c, 'voyager', 1) }); add('voyager1', at(258, 12, solR(170)), { r: 1.7, make: (c) => S.craft(c, 'voyager', 1) }); add('heliopause', at(256, 10, solR(121)), { r: 9, make: () => S.beacon('#7fe0ff', 9), stop: 2.4, look: 34 });
  add('gate_up', at(262, 8, solR(182)), { r: 16, gate: 1, make: () => S.gate('#8fb4ff', 16), stop: 0 });
  return { O, pos };
}

const starR = (ly) => 60 + 330 * L10(1 + ly);
const starAt = (ra, dec, ly) => at(ra, dec, starR(ly));
const STAR = {
  // 接近黑体色：红矮星其实是橘黄色，热星只是微微偏蓝
  red: { hot: '#ffd2a4', mid: '#ff9a5c', cool: '#d65a26', tint: '#ff8f55' }, orange: { hot: '#ffe6c0', mid: '#ffba78', cool: '#dc7a38', tint: '#ffae70' }, yellow: { hot: '#fff4da', mid: '#ffd9a0', cool: '#eaa35c', tint: '#ffd09a' },
  white: { hot: '#ffffff', mid: '#e6ebfb', cool: '#b4c0e2', tint: '#d0d9f6' }, blue: { hot: '#fafcff', mid: '#c6d6ff', cool: '#8fabea', tint: '#a9c0ff' },
};
const mkStar = (r, c, o = {}) => () => S.star({ r, gain: c === 'white' ? 1.0 : c === 'blue' ? 1.0 : 0.96, ...STAR[c], ...o });
function starObjects() {
  const s = (id, ra, dec, ly, r, c, o) => ({ id, pos: starAt(ra, dec, ly), r, make: mkStar(r, c, o), stop: 3.1, far: 1 }), O = [
    { id: 'home', label: '太阳', pos: V([0, 0, 0]), r: 10, make: mkStar(10, 'yellow'), stop: 3 },
    s('proxima', 217.43, -62.68, 4.24, 5.5, 'red', { scale: 3.4 }),
    s('barnard', 269.45, 4.69, 5.96, 5.8, 'red'), s('sirius', 101.29, -16.72, 8.6, 13, 'white'), s('vega', 279.23, 38.78, 25, 15, 'blue'), s('altair', 297.7, 8.87, 16.7, 13, 'white'), s('deneb', 310.36, 45.28, 2600, 58, 'white', { corona: 0.7 }), s('arcturus', 213.92, 19.18, 37, 27, 'orange'), s('aldebaran', 68.98, 16.51, 65, 32, 'orange'),
    s('polaris', 37.95, 89.26, 430, 36, 'yellow'), s('betelgeuse', 88.79, 7.41, 550, 72, 'red', { scale: 1.2, corona: 0.9, spots: 0.4 }), s('rigel', 78.63, -8.2, 860, 40, 'blue'), s('antares', 247.35, -26.43, 550, 68, 'red', { scale: 1.3, corona: 0.9, spots: 0.4 })];
  const ac = starAt(219.9, -60.83, 4.37).multiplyScalar(1.16); // 和比邻星错开一点，方便分别看
  O.push({ id: 'alphacen', pos: ac, r: 17, soft: 0, stop: 3, make: () => { const g = new THREE.Group(), a = S.star({ r: 10.7, ...STAR.yellow }), b = S.star({ r: 9, ...STAR.orange }); a.group.position.x = -9; b.group.position.x = 13; const sp = new THREE.Group(); sp.add(a.group, b.group); sp.rotation.z = 0.3; g.add(sp); return { group: g, body: g, update: (dt) => { sp.rotation.y += dt * 0.05; a.update(dt); b.update(dt); } }; } });
  O.push({ id: 'trappist1', pos: starAt(346.6, -5.04, 40.7), r: 9, stop: 4.6, look: 5.5, make: (c) => { const s0 = S.star({ r: 5.6, ...STAR.red, scale: 3 }), g = s0.group, ps = []; const cols = [['#8a5a48', '#c8a088'], ['#7a6a5a', '#c8b8a0'], ['#4a6a8a', '#a8c8d8'], ['#3a5a7a', '#9ac0d0'], ['#6a7a8a', '#c0d0dc'], ['#8a8a94', '#dcdce4'], ['#9aa4b0', '#eef2f8']]; const sun = { value: new THREE.Vector3() };
    [10, 13.2, 17.4, 22, 27.5, 33, 41].forEach((d, i) => { const w = c.miniWorld(1.05 + (i % 3) * 0.12, cols[i], i + 40, sun), p = new THREE.Group(), l = new THREE.Mesh(new THREE.RingGeometry(d - 0.03, d + 0.03, 128), new THREE.MeshBasicMaterial({ color: '#ff9a70', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); l.rotation.x = -Math.PI / 2; w.position.x = d; p.rotation.y = i * 2.3; p.add(w); g.add(p, l); ps.push([p, 0.5 / Math.pow(d / 10, 1.5)]); }); return { group: g, body: s0.body, update: (dt) => { s0.update(dt); g.getWorldPosition(sun.value); for (const [p, w] of ps) p.rotation.y += dt * w; } }; } });
  O.push({ id: 'gate_up', pos: starAt(83.8, -5.4, 1340).multiplyScalar(1.18), r: 16, gate: 1, make: () => S.gate('#ff9ab4', 16) }, { id: 'gate_down', pos: V([60, 26, 130]), r: 11, gate: -1, make: () => S.gate('#8fb4ff', 11) });
  return O;
}
/** 猎户座与北斗在三维空间里的真样子：只有从太阳看才像那个形状 */
function skeletons() {
  const g = new THREE.Group(), mk = (list, segs, col) => { const p = list.map(([ra, dec, ly]) => starAt(ra, dec, ly)), pts = []; for (const [a, b] of segs) { const d = p[b].clone().sub(p[a]).normalize().multiplyScalar(14); pts.push(...p[a].clone().add(d).toArray(), ...p[b].clone().sub(d).toArray()); } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(ge, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }))); return p; };
  const o = mk([[88.79, 7.41, 550], [81.28, 6.35, 250], [78.63, -8.2, 860], [86.94, -9.67, 650], [85.19, -1.94, 1260], [84.05, -1.2, 1900], [83, -0.3, 1200]], [[0, 1], [0, 4], [1, 6], [4, 5], [5, 6], [4, 3], [6, 2], [3, 2]], 0x8fc4ff);
  for (const i of [1, 3, 4, 5, 6]) { const s = S.star({ r: 7, gain: 0.95, ...STAR.blue, seg: 32 }); s.group.position.copy(o[i]); g.add(s.group); }
  const u = mk([[165.93, 61.75, 123], [165.46, 56.38, 80], [178.46, 53.69, 83], [183.86, 57.03, 80.5], [193.51, 55.96, 83], [200.98, 54.93, 83], [206.89, 49.31, 104]], [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]], 0xffd79a); u.forEach((p) => { const s = S.star({ r: 9, ...STAR.white, seg: 28 }); s.group.position.copy(p); g.add(s.group); }); return g;
}
const N = (id, p, r, f, o = {}) => ({ id, pos: V(p), r, soft: 1, make: f, stop: 2.1, face: [0, 0.1, 1], ...o });
function lifeObjects() {
  const n = D.NEB, O = [
    N('orion', [-190, 40, -360], 110, () => n.orion(110), { look: 2.3 }), N('pillars', [150, 20, -430], 95, () => n.pillars(95), { look: 2.4 }), N('horsehead', [-420, -60, -640], 90, () => n.horsehead(90), { look: 2.4 }), N('pleiades', [390, -50, -640], 80, () => n.pleiades(80), { look: 2.3 }),
    N('hltau', [0, 20, -790], 46, () => n.hltau(46), { soft: 1, stop: 2.4, face: [0.1, 0.55, 1] }), N('mainseq', [0, 10, -1080], 56, () => n.mainseq(56), { stop: 2.7, look: 3 }),
    N('mira', [-300, 40, -1360], 40, () => n.mira(40), { soft: 0, stop: 3.1 }), N('ring', [-420, 70, -1700], 60, () => n.ring(60), { stop: 2.6, face: [0.25, 0.15, 1] }), N('helix', [-760, -40, -1560], 90, () => n.ring(90, 1), { stop: 2.3, face: [-0.2, 0.1, 1] }), N('siriusb', [-470, 0, -2060], 9, () => n.siriusb(9), { soft: 0, stop: 4 }),
    N('carina', [760, 30, -1220], 130, () => n.carina(130), { look: 2.2 }), N('etacar', [390, 30, -1430], 44, () => n.etacar(44), { stop: 2.9 }), N('sn1987a', [520, 60, -1800], 70, () => n.sn1987a(70), { stop: 2.5, face: [0, 0.3, 1] }), N('crab', [830, 0, -2080], 80, () => n.crab(80), { look: 2.5 }),
    N('pulsar', [560, -10, -2360], 5, () => n.pulsar(5), { soft: 0, stop: 12, look: 14 }), N('magnetar', [900, 60, -2520], 5, () => n.pulsar(5, 1), { soft: 0, stop: 10, look: 12 }), { id: 'cygx1', pos: V([420, 0, -2760]), r: 24, bh: 5, min: 0.75, stop: 3.6, look: 4.2, face: [0.2, 0.28, 1], make: (c) => D.cygx1(c, 5) },
    { id: 'gate_up', pos: V([120, 40, -3060]), r: 16, gate: 1, make: () => S.gate('#c9a4ff', 16) }, { id: 'gate_down', pos: V([90, 30, 90]), r: 11, gate: -1, make: () => S.gate('#8fb4ff', 11) }];
  return O;
}
const KLY = 30, galAt = (l, b, kly) => { const r = Math.PI / 180, d = kly * KLY; return V([-Math.cos(b * r) * Math.sin(l * r) * d, Math.sin(b * r) * d, 780 - Math.cos(b * r) * Math.cos(l * r) * d]); };
function galaxyObjects() {
  return [{ id: 'orionarm', pos: V([0, 10, 780]), r: 9, make: () => S.beacon('#8fe3ff', 9), stop: 2.6, look: 40 }, { id: 'milkyway', pos: V([420, 1050, 1250]), r: 10, make: () => S.beacon('#ffe0a0', 10), stop: 2.4, look: 1900, lookAt: V([0, 0, 0]), face: [0.3, 0.75, 1] },
    { id: 'm13', pos: galAt(59, 40.9, 23), r: 46, soft: 1, make: () => D.NEB.cluster(46, 9000), stop: 2.3 }, { id: 'omegacen', pos: galAt(309.1, 15, 17), r: 58, soft: 1, make: () => D.NEB.cluster(58, 13000), stop: 2.3 },
    { id: 'fermi', pos: V([0, 330, 0]), r: 160, soft: 1, make: () => D.NEB.fermi(160), stop: 3, look: 4.4, lookAt: V([0, 20, 0]) }, { id: 'sgra', pos: V([0, 0, 0]), r: 26, bh: 6, min: 0.8, make: (c) => D.blackHole(c, { rs: 6, tilt: 0.24, hot: 1.0, gain: 1.15 }), stop: 3.4, look: 3.6, face: [0.2, 0.2, 1] },
    { id: 'gate_up', pos: V([-900, 420, -900]), r: 18, gate: 1, make: () => S.gate('#b7a4ff', 18) }, { id: 'gate_down', pos: V([70, 40, 880]), r: 11, gate: -1, make: () => S.gate('#ff9ab4', 11) }];
}
const grpR = (mly) => 700 * L10(1 + mly / 0.1), gAt = (ra, dec, mly, k = 1) => at(ra, dec, grpR(mly) * k);
function groupObjects() {
  const G = (id, p, r, o, x = {}) => ({ id, pos: p, r, soft: 1, stop: 2.1, look: 2.3, face: x.face, make: () => { const g = D.galaxy({ R: r, ...o }); if (x.add) x.add(g); return g; }, ...x });
  return [{ id: 'home', label: '银河系', pos: V([0, 0, 0]), r: 80, soft: 1, stop: 2, make: () => D.galaxy({ R: 80, arms: 4, pitch: 0.27, bar: 0.24, seed: 3, w: 512, n: 7000, tilt: [0.9, 0, 0.3] }) },
    { id: 'localgroup', pos: V([-330, 300, 420]), r: 9, make: () => S.beacon('#ffe0a0', 9), stop: 2.4, look: 1500, lookAt: V([250, 100, -200]) },
    { id: 'lmc', pos: gAt(80.9, -69.76, 0.163), r: 34, soft: 1, stop: 2.3, make: () => D.blob({ R: 34, n: 11000, c: '#d8dce8', clump: 0.35, flat: 0.32, glow: 0.05, gas: 0.8, tilt: [0.8, 0, 0.4] }) }, { id: 'smc', pos: gAt(13.16, -72.8, 0.2, 1.06), r: 22, soft: 1, stop: 2.4, make: () => D.blob({ R: 22, n: 7000, c: '#d4dae8', clump: 0.3, flat: 0.5, glow: 0.05, gas: 0.7, tilt: [0.6, 0.4, -0.5] }) },
    G('andromeda', gAt(10.68, 41.27, 2.5), 130, { arms: 2, pitch: 0.15, seed: 5, core: '#ffd9a0', arm: '#c0c8dc', dust: 0.9, n: 14000, bulge: 0.24, tilt: [0.95, 0.2, 0.35] }, { add: (g) => { for (const [x, y, z, r] of [[36, -14, 40, 9], [-70, 26, -46, 13]]) { const b = D.blob({ R: r, n: 1200, c: '#ffe0b0', glow: 0.8 }); b.group.position.set(x, y, z); g.group.add(b.group); } } }),
    G('m33', gAt(23.46, 30.66, 2.73, 1.12), 66, { arms: 3, pitch: 0.4, seed: 7, core: '#ffe6c0', arm: '#b4c4e4', floc: 1.3, dust: 0.4, bulge: 0.08, glow: 0.22, n: 8000, tilt: [0.7, 0, -0.5] }),
    G('m81', gAt(148.9, 69.07, 11.8), 84, { arms: 2, pitch: 0.25, seed: 9, core: '#ffcf90', arm: '#b4c4e4', n: 9000, tilt: [0.75, 0, 0.3] }),
    { id: 'm82', pos: gAt(148.97, 69.68, 11.8, 1.0).add(V([90, 70, -60])), r: 46, soft: 1, stop: 2.4, look: 2.4, face: [0.15, 0.12, 1], make: () => { const g = D.galaxy({ R: 46, arms: 2, pitch: 0.5, seed: 11, core: '#ffe0b0', arm: '#c8d4ff', dust: 1.2, floc: 1.6, n: 5000, w: 512, thick: 0.05, tilt: [0.2, 0, 0.35] }), L = []; for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, t = Math.random(); L.push({ p: [S.gauss() * 46 * (0.08 + t * 0.26), s * t * 46 * 0.95, S.gauss() * 46 * (0.08 + t * 0.22)], s: 46 * (0.2 + t * 0.35), c: [0.62, 0.24, 0.20].map((v) => v * (1 - t) * (1 - t) * 0.34), a: 0.02 }); } const p = D.puffs(L); g.group.add(p); p.rotation.set(0.2, 0, 0.35); const u = g.update; g.update = (dt, t, cam) => { u(dt); p.sort(cam, t); }; return g; } },
    { id: 'cena', pos: gAt(201.37, -43.02, 12), r: 70, soft: 1, stop: 2.3, look: 2.4, make: () => { const g = D.blob({ R: 70, n: 7000, c: '#ffdcae', glow: 1.1 }), l = D.dustLane(70), j = D.jet(6, 110, [0.6, 0.68, 0.85], true, 0.4); const k = new THREE.Group(); k.add(l, j); k.rotation.set(0.12, 0, 0.55); g.group.add(k); const u = g.update; g.update = (dt, t, cam) => { u(dt, t, cam); l.sort(cam, t); }; return g; } },
    G('m51', gAt(202.47, 47.2, 28), 90, { arms: 2, pitch: 0.29, seed: 13, core: '#ffe0b0', arm: '#b4c4e4', dust: 0.85, floc: 0.35, n: 11000, tilt: [1.25, 0, 0.1] }, { add: (g) => { const b = D.blob({ R: 26, n: 2400, c: '#ffd8a0', glow: 1 }); b.group.position.set(-20, 92, -14); g.group.add(b.group); } }),
    G('m104', gAt(190, -11.62, 30), 80, { arms: 1, pitch: 0.12, seed: 15, core: '#ffe4bc', arm: '#ffe0b8', dust: 0.5, hii: '#ffd0a0', bulge: 0.62, fat: 2.1, glow: 1.1, n: 11000, tilt: [0.12, 0, 0.12] }, { face: [0.1, 0.06, 1], add: (g) => { const L = []; for (let i = 0; i < 130; i++) { const a = i / 130 * 6.2832; L.push({ p: [Math.cos(a) * 73, S.gauss() * 0.7, Math.sin(a) * 73], s: 11, c: [0.05, 0.025, 0.014], a: 0.9 }); } const p = D.puffs(L); g.body.add(p); const u = g.update; g.update = (dt, t, cam) => { u(dt); p.sort(cam, t); }; } }),
    { id: 'antennae', pos: gAt(180.47, -18.87, 65), r: 80, soft: 1, stop: 1.7, look: 1.55, make: () => { const g = new THREE.Group(), a = D.galaxy({ R: 34, seed: 17, w: 512, n: 3500, floc: 1.8, core: '#ffd8a0', tilt: [1, 0, 0.4], hii: '#e08a94' }), b = D.galaxy({ R: 30, seed: 19, w: 512, n: 3000, floc: 1.8, core: '#ffcf98', tilt: [0.6, 0, -0.6], hii: '#e08a94' }); a.group.position.set(-15, 6, 0); b.group.position.set(15, -5, 5); g.add(a.group, b.group);
      const tail = (s) => D.cloudCurve(5000, (t) => [s * (14 + t * 82), (s > 0 ? 1 : -1) * (Math.sin(t * 2.5) * 62 - 6), t * 14 * s], (t) => 1.5 + t * 6, [0.62, 0.72, 1]); g.add(tail(1), tail(-1)); return { group: g, body: g, update: (dt) => { a.update(dt); b.update(dt); } }; } },
    { id: 'stephan', pos: gAt(338.99, 33.96, 290), r: 80, soft: 1, stop: 1.7, look: 1.6, make: () => { const g = new THREE.Group(), us = [], L = []; for (const [x, y, z, R, s, t, arm] of [[-26, 10, 0, 26, 21, [1, 0, 0.3], '#c2cadc'], [2, 14, -6, 24, 23, [0.8, 0, -0.5], '#c8ccd8'], [36, -20, 4, 26, 25, [1.1, 0, 0.8], '#bcc8de'], [-6, -34, -8, 15, 27, [0.3, 0, 0.2], '#ffe0c0'], [-44, -32, 46, 24, 29, [1.2, 0, -0.2], '#b4c4e0']]) { const q = D.galaxy({ R, seed: s, w: 512, n: 2600, tilt: t, arm }); q.group.position.set(x, y, z); g.add(q.group); us.push(q.update); } for (let i = 0; i < 26; i++) L.push({ p: [-10 + S.gauss() * 3, 12 + (i / 26 - 0.5) * 60, S.gauss() * 3], s: 13, c: [0.30, 0.42, 0.42].map((v) => v * 0.12), a: 0 }); const p = D.puffs(L); g.add(p); return { group: g, body: g, update: (dt, t, cam) => { us.forEach((u) => u(dt)); p.sort(cam, t); } }; } },
    G('hoag', gAt(229.31, 21.59, 600), 74, { arms: 3, pitch: 0.3, seed: 31, ringy: 1, core: '#ffd890', arm: '#b4c4e4', dust: 0.1, bulge: 0.35, fat: 1.2, glow: 0.3, gain: 0.5, n: 8000, tilt: [1.15, 0, 0.25] }),
    { id: 'gate_up', pos: at(187, 12, 2850), r: 20, gate: 1, make: () => S.gate('#8fe3ff', 20) }, { id: 'gate_down', pos: V([120, 60, 160]), r: 12, gate: -1, make: () => S.gate('#c9a4ff', 12) }];
}
const webR = (mly) => 900 * L10(1 + mly / 50), wAt = (ra, dec, mly) => at(ra, dec, webR(mly));
export const CMB_R = 2700;
function webObjects() {
  const O = (id, p, r, f, x = {}) => ({ id, pos: p, r, soft: 1, stop: 2.1, look: 2.3, make: f, ...x });
  return [O('home', V([0, 0, 0]), 16, () => D.clusterOf(16, 14, '#ffe6c8', 0.12), { label: '本星系群', stop: 3 }), O('virgo', wAt(187.7, 12.39, 54), 66, () => D.clusterOf(66, 90, '#ffe0b8', 0.09)),
    { id: 'm87', pos: wAt(187.7, 12.39, 54).add(at(120, 40, 118)), r: 26, bh: 6, min: 0.8, stop: 3.6, look: 4, face: [0.25, 0.25, 1], make: (c) => D.blackHole(c, { rs: 6, tilt: 0.3, hot: 0.92, gain: 1.2, jets: 34, tint: '#ffd9b8' }) },
    O('attractor', wAt(243.6, -60.9, 200), 70, () => D.clusterOf(70, 110, '#ffdcb4', 0.11)), O('perseus', wAt(49.95, 41.51, 240), 60, () => D.clusterOf(60, 90, '#ffdcb4', 0.14)), O('coma', wAt(194.95, 27.98, 320), 64, () => D.clusterOf(64, 130, '#ffe6cc', 0.10)), O('laniakea', V([300, 420, 260]), 10, () => S.beacon('#ffd29a', 10), { soft: 0, look: 1500, lookAt: V([0, 0, 0]), stop: 2.4 }),
    O('bootes', wAt(218, 46, 700), 150, () => S.beacon('#6f86b8', 14), { stop: 0.6, look: 1.6 }), O('sloan', wAt(185, -4, 1000), 90, () => D.clusterOf(90, 170, '#ffe6cc', 0.05), { stop: 2.3 }), O('gw', wAt(120, -68, 1300), 60, (c) => D.mergers(c, 60), { stop: 2.4 }),
    O('quasar', wAt(187.28, 2.05, 2400), 56, () => D.quasar(56), { stop: 2.6 }), O('bullet', wAt(104.6, -55.9, 3800), 64, () => D.bullet(64)), O('smacs', wAt(110.8, -73.45, 4600), 62, () => D.lensArcs(62)), O('darkenergy', wAt(330, 10, 5200), 11, () => S.beacon('#c08aff', 11), { soft: 0, look: 30, stop: 2.4 }),
    O('jades', wAt(53.08, -27.78, 13500), 58, () => D.dawn(58)), O('universe', wAt(150, 50, 12000), 11, () => S.beacon('#ffffff', 11), { soft: 0, look: 2500, lookAt: V([0, 0, 0]), stop: 2.4 }), O('cmb', at(53, -27, 2520), 30, () => S.beacon('#ffb070', 30), { stop: 2.0, look: 9, face: [0, 0, 0] }),
    { id: 'gate_down', pos: V([80, 50, 130]), r: 12, gate: -1, make: () => S.gate('#b7a4ff', 12) }];
}

export const REGIONS = [
  { id: 'sol', zh: '太阳系', sub: '从地球出发', scale: '离太阳越远，距离压缩得越多', c: '#ffb454', sky: 'near', objs: (d) => solObjects(d).O, start: 'earth', vmax: 620, mood: 'sol' },
  { id: 'stars', zh: '近邻恒星', sub: '几光年到几千光年', scale: '方向是真实的，距离按对数压缩', c: '#9fc4ff', sky: 'deep', objs: starObjects, spawn: [40, 20, 210], aim: [0, 0, 0], vmax: 460, mood: 'stars' },
  { id: 'life', zh: '恒星的一生', sub: '从星云到黑洞', scale: '按恒星一生的先后排列，不是真实位置', c: '#ff8f7a', sky: 'deep', objs: lifeObjects, spawn: [0, 40, 40], aim: [0, 0, -400], vmax: 460, mood: 'life' },
  { id: 'galaxy', zh: '银河系', sub: '十万光年', scale: '位置按真实方向和距离摆放', c: '#c9a4ff', sky: 'far', objs: galaxyObjects, spawn: [40, 60, 900], aim: [0, 0, 0], vmax: 460, mood: 'galaxy' },
  { id: 'group', zh: '邻近星系', sub: '几十万到几亿光年', scale: '方向是真实的，距离按对数压缩', c: '#b7a4ff', sky: 'far', objs: groupObjects, spawn: [60, 90, 260], aim: [0, 0, 0], vmax: 520, mood: 'group' },
  { id: 'web', zh: '宇宙网', sub: '直到可观测宇宙的边缘', scale: '方向是真实的，距离按对数压缩', c: '#8fe3ff', sky: 'far', objs: webObjects, spawn: [30, 40, 190], aim: [0, 0, 0], vmax: 560, mood: 'web' },
];
export const REGION = new Map(REGIONS.map((r, i) => [r.id, Object.assign(r, { i })]));
export const nameOf = (o) => o.label || (o.gate ? (o.gate > 0 ? '跃迁门 · 向外' : '跃迁门 · 返回') : BY_ID.get(o.id).zh);
/** 条目在哪一层 */
export const WHERE = new Map();
{ const d = new Date(); for (const r of REGIONS) for (const o of r.objs(d)) if (!o.gate && o.id !== 'home') WHERE.set(o.id, r.id); }

/** 场景距离 → 真实距离的说法 */
export function trueText(rid, p) {
  const r = p.length(), ly = (v) => (v < 100 ? v.toFixed(1) + ' 光年' : v < 10000 ? Math.round(v / 10) * 10 + ' 光年' : v < 1e8 ? (v / 1e4).toFixed(v < 1e6 ? 1 : 0) + ' 万光年' : (v / 1e8).toFixed(1) + ' 亿光年');
  if (rid === 'sol') { const au = (r / AU) ** 2, m = au * 8.317; return ['离太阳 ' + (au < 10 ? au.toFixed(2) : au.toFixed(0)) + ' 天文单位', '阳光走到这里要 ' + (m < 90 ? m.toFixed(1) + ' 分钟' : (m / 60).toFixed(1) + ' 小时')]; }
  if (rid === 'stars') { const v = Math.max(0, 10 ** ((r - 60) / 330) - 1); return ['离太阳 ' + ly(v), v < 1 ? '这里还算太阳的家门口' : '在这里看到的太阳，是 ' + (v < 100 ? v.toFixed(0) : Math.round(v / 10) * 10) + ' 年前的样子']; }
  if (rid === 'life') return ['恒星的一生', '越往前，恒星越老'];
  if (rid === 'galaxy') return ['离银心 ' + ly(r / KLY * 1000), '银河系直径约 10 万光年'];
  if (rid === 'group') { const v = (10 ** (r / 700) - 1) * 0.1e6; return ['离银河系 ' + ly(v), v < 2e4 ? '回头就能看到整座银河' : '身后的光要走 ' + ly(v).replace('光年', '年') + '才到得了这里']; }
  const v = (10 ** (r / 900) - 1) * 50e6; if (v > 13.7e9) return ['离家约 138 亿光年', '这是我们能看到的最早的光']; return ['离家 ' + ly(v), v < 4e8 ? '四周每个亮点都是一群星系' : '看到的是约 ' + (v / 1e8).toFixed(0) + ' 亿年前的宇宙'];
}

/** 搭建一层：背景物件 + 天体。天体的造型分批建好 */
export async function buildRegion(ctx, reg, date, progress = () => {}) {
  const g = new THREE.Group(), objs = reg.objs(date), up = []; let web = null, cmb = null, field = null; const crafts = new Set(), tick = () => new Promise((r) => setTimeout(r, 0));
  if (reg.id === 'sol') {
    const lines = new THREE.Group(), line = (pts, col, op) => { const ge = new THREE.BufferGeometry().setFromPoints(pts); lines.add(new THREE.Line(ge, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }))); };
    const C = { mercury: 0xb7aea4, venus: 0xe8c98a, earth: 0x4fa3ff, mars: 0xe0603a, jupiter: 0xd9a066, saturn: 0xe8cf8f, uranus: 0x9fe3e6, neptune: 0x5f7dff, pluto: 0xb09a88 }; for (const id of A.PLANETS) line(A.orbitPath(id, date, 300).map(solPos), new THREE.Color(C[id]).lerp(new THREE.Color('#9aa0a8'), 0.7), 0.09); g.add(lines); g.userData.lines = lines;
    const b1 = S.belt(ctx.small ? 6000 : 9000, solR(2.15), solR(3.3), 9, [0.62, 0.52, 0.42], 0.9), b2 = S.belt(4200, solR(31), solR(50), 60, [0.42, 0.5, 0.66], 2.6); g.add(b1, b2);
    field = S.rockField(ctx, (c) => { const r = Math.hypot(c.x, c.z); return r > solR(2.12) && r < solR(3.35) && Math.abs(c.y) < 80; }); g.add(field.group); up.push((dt, t, cam) => field.update(dt, t, cam));
  }
  if (reg.id === 'stars') { g.add(skeletons()); g.add(D.scatter(5200, 1500)); }
  if (reg.id === 'life') { g.add(D.scatter(4200, 1500, [150, 0, -1500], [1300, 700, 2000])); const path = (pts, col) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p))).getPoints(200), ge = new THREE.BufferGeometry().setFromPoints(c), l = new THREE.Line(ge, new THREE.LineDashedMaterial({ color: col, dashSize: 6, gapSize: 9, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })); l.computeLineDistances(); g.add(l); }; path([[-190, 0, -360], [0, -20, -790], [0, -14, -1080]], 0x9fb4e0); path([[0, -14, -1080], [-300, -10, -1360], [-420, 0, -1700], [-470, -14, -2060]], 0xffa070); path([[0, -14, -1080], [390, -20, -1430], [520, -10, -1800], [560, -16, -2360], [420, -10, -2760]], 0x7fb0ff); }
  if (reg.id === 'galaxy') { const m = D.galaxy({ R: 1500, arms: 4, pitch: 0.27, bar: 0.24, seed: 3, n: ctx.small ? 46000 : 70000, w: ctx.small ? 1024 : 2048, thick: 0.011, glow: 0.05, bulge: 0.12, spin: 0.0012, dust: 1.0, gain: 0.46 }); g.add(m.group); up.push((dt, t, cam) => { m.update(dt, t, cam); m.fade(Math.min(1, Math.max(0, (cam.position.length() - 90) / 520))); }); }
  if (reg.id === 'group') g.add(D.scatterGal(420, 2900));
  if (reg.id === 'web') { const vo = objs.filter((o) => ['bootes', 'darkenergy'].includes(o.id)).map((o) => [o.pos, o.id === 'bootes' ? 230 : 260]); web = D.cosmicWeb(2350, ctx.small ? 42000 : 64000, objs.filter((o) => ['home', 'virgo', 'attractor', 'perseus', 'coma', 'sloan', 'quasar', 'bullet', 'smacs', 'jades'].includes(o.id)).map((o) => o.pos.toArray()), vo); g.add(web.group); up.push(web.update); cmb = D.cmbShell(CMB_R); g.add(cmb.mesh); up.push((dt, t, cam) => { const k = (cam.position.length() - 2090) / 240; cmb.mesh.position.copy(cam.position).multiplyScalar(0.8); cmb.set(Math.min(1, Math.max(0, k)) ** 1.4 * 0.5); }); }
  await tick(); let i = 0;
  const ensure = (o) => { // 小天体要现画地貌：靠近时，或闲下来时再做
    if (o.model) return; const m = o.make(ctx); m.group.position.copy(o.pos); o.model = m; if (m.craft) crafts.add(o.id); if (o.lazy && reg.id === 'sol' && m.body && m.body.isMesh) m.body.rotation.y = Math.atan2(o.pos.z, -o.pos.x) + 0.45; g.add(m.group); if (o.gate) { const d = o.gate > 0 ? objs[0].pos.clone().sub(o.pos).setY(0) : V([0, 0, 1]); m.group.lookAt(o.pos.clone().add(d)); } m.group.updateMatrixWorld(true); };
  let idle = 2; const late = objs.filter((o) => o.lazy);
  for (const o of objs) { o.view = Math.max(o.r * (o.ext || 1), 0.7); if (!o.lazy) ensure(o); i++; progress(i / objs.length); if (i % 4 === 0) await tick(); }
  return { reg, group: g, objs, by: new Map(objs.map((o) => [o.id, o])), field, web, cmb, crafts, ensure, update(dt, t, cam) {
    if (late.length && !ctx.lean && (idle -= dt) < 0) { idle = 1.1; ensure(late.shift()); } for (const u of up) u(dt, t, cam); for (const o of objs) { const d = cam.position.distanceTo(o.pos), vis = o.far || d < o.view * 420 + 200; if (!o.model) { if (d < o.r * 60 + 130) ensure(o); else continue; } o.model.group.visible = vis; if (o.id === 'sgra') { const k = Math.min(1, Math.max(0, (640 - d) / 260)); o.model.group.visible = k > 0.01; o.model.group.scale.setScalar(Math.max(0.01, k)); } if (reg.id === 'life') { const k = Math.min(1, Math.max(0, (o.r * 2 + 640 - d) / 130)), e = k * k * (3 - 2 * k); o.model.group.visible = e > 0.01; o.model.group.scale.setScalar(Math.max(0.01, e)); } if (vis && o.model.update && d < o.view * 60 + 300) o.model.update(dt, t, cam); }
  } };
}
