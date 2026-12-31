/* 路面、街区台阶（縁石）、人行道、标线 */
import * as THREE from "three";
import { roads, at, junctions, rails, zebras, BOX, LW, KERB, LOT, HILL, RAIL, RW, height, laneO } from "./map.js";
import { txt, arrow, bike } from "./signs.js";
export function tex(url, rep, { srgb = false, an = 8 } = {}) { const t = new THREE.TextureLoader().load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(1 / rep, 1 / rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; return t; }
/** 大块地面：贴图之外再加一层大尺度的深浅变化，看不出重复 */
export function macro(m, k = 0.25, f = 0.045) { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <project_vertex>", "#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW;\nfloat mh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }`)
    .replace("#include <map_fragment>", `#include <map_fragment>\nfloat mq = mn(vW.xz * ${f.toFixed(3)}) * 0.6 + mn(vW.xz * ${(f * 5.3).toFixed(3)}) * 0.4; diffuseColor.rgb *= 1.0 + (mq - 0.5) * ${(k * 2).toFixed(3)};`); }; m.customProgramCacheKey = () => "macro" + k + f; return m; }
const rrect = (P, x0, z0, x1, z1, r) => { // r = [nw, ne, se, sw]；顺时针（z 向南）
  const q = (cx, cz, R, a) => { if (R < 0.05) { P.push([cx, cz]); return; } const n = Math.max(4, Math.ceil(R / 1.6)); for (let i = 0; i <= n; i++) { const t = a + (Math.PI / 2) * (i / n); P.push([cx + Math.cos(t) * R, cz + Math.sin(t) * R]); } };
  q(x0 + r[0], z0 + r[0], r[0], Math.PI); q(x1 - r[1], z0 + r[1], r[1], -Math.PI / 2); q(x1 - r[2], z1 - r[2], r[2], 0); q(x0 + r[3], z1 - r[3], r[3], Math.PI / 2); return P; };
const rh = roads.R.half, bh = roads.B.half, ah = roads.A.half, eh = roads.E.half, ic = BOX.CR - rh, { N, S, W, E } = BOX;
const JW = roads.R.walk, AW = roads.A.walk;
/* 街区：[x0,z0,x1,z1, 四角半径, 四边人行道宽(北东南西)] */
export const BLOCKS = [
  { id: "nw", x0: W + rh, z0: N + rh, x1: -200 - eh, z1: -bh, r: [ic, 4, 4, 6], w: [JW, 0.35, JW, JW] },
  { id: "n2", x0: -200 + eh, z0: N + rh, x1: -ah, z1: -150 - eh, r: [4, 8, 4, 3], w: [JW, AW, 0.35, 0.35] },
  { id: "n3", x0: -200 + eh, z0: -150 + eh, x1: -ah, z1: -bh, r: [3, 4, 8, 4], w: [0.35, AW, JW, 0.35] },
  { id: "ne", x0: ah, z0: N + rh, x1: E - rh, z1: -bh, r: [8, ic, 6, 8], w: [JW, JW, JW, AW] },
  { id: "sw", x0: W + rh, z0: bh, x1: -ah, z1: S - rh, r: [6, 8, 8, ic], w: [JW, AW, JW, JW] },
  { id: "se", x0: ah, z0: bh, x1: E - rh, z1: S - rh, r: [8, 6, ic, 8], w: [JW, JW, JW, AW], gate: true },
];
export function buildGround(A, q) {
  const G = new THREE.Group(); G.name = "ground"; const T = (n, r, o) => tex(A + n, r, o);
  const asphalt = macro(new THREE.MeshStandardMaterial({ color: 0xa9acb1, map: T("asphalt_d.webp", 4.5, { srgb: true }), normalMap: T("asphalt_n.webp", 4.5), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.93, metalness: 0 }), 0.17, 0.06);
  const walkM = macro(new THREE.MeshStandardMaterial({ color: 0xeae8e2, map: T("walk_d.webp", 2.4, { srgb: true }), normalMap: T("walk_n.webp", 2.4), roughness: 0.95 }), 0.12);
  const landM = macro(new THREE.MeshStandardMaterial({ color: 0xb4d49a, map: T("grass_d.webp", 3.5, { srgb: true }), normalMap: T("grass_n.webp", 3.5), roughness: 1 }), 0.3, 0.03);
  const kerbM = new THREE.MeshStandardMaterial({ color: 0xb4b3ae, roughness: 0.9, side: THREE.DoubleSide });
  const flat = (pts, holes, y, mat, name) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], -p[1])))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, y); U.setXY(i, P.getX(i), -P.getZ(i)); } g.attributes.normal.array.forEach((_, i, L) => (L[i] = i % 3 === 1 ? 1 : 0)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = name; m.matrixAutoUpdate = false; G.add(m); return m; };
  const plane = (x0, z0, x1, z1, y, mat, name, n = 1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n, n); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), -P.getZ(i)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = name; G.add(m); return m; };
  plane(W - rh - 2, N - rh - 2, E + rh + 2, S + rh + 2, 0, asphalt, "asphalt");
  /* 縁石：顶上 15cm 宽的一条 + 立面 */
  const kp = [], ki = []; const kerb = (L) => { const n = L.length, b = kp.length / 3; for (let i = 0; i <= n; i++) { const p = L[i % n], a = L[(i + n - 1) % n], c = L[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; kp.push(p[0], -0.02, p[1], p[0], KERB + 0.004, p[1], p[0] + nx * 0.17, KERB + 0.004, p[1] + nz * 0.17); if (i < n) { const o = b + i * 3; ki.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4); } } };
  for (const b of BLOCKS) { const out = rrect([], b.x0, b.z0, b.x1, b.z1, b.r), [wn, we, ws, ww] = b.w, ri = b.r.map((r, i) => Math.max(0.6, r - Math.max([wn, wn, ws, ws][i], [ww, we, we, ww][i])));
    if (b.gate) { let k = out.length; out.splice(k, 0, [b.x0, 255.2], [b.x0 + 1.6, 255.2], [b.x0 + 1.6, 244.8], [b.x0, 244.8]); }
    const inn = rrect([], b.x0 + ww, b.z0 + wn, b.x1 - we, b.z1 - ws, ri); b.in = { x0: b.x0 + ww, z0: b.z0 + wn, x1: b.x1 - we, z1: b.z1 - ws };
    flat(out, [inn.slice().reverse()], KERB, walkM, "walk"); flat(inn, [], KERB, landM, "land"); kerb(out); }
  { const out = rrect([], W - rh, N - rh, E + rh, S + rh, [BOX.CR + rh, BOX.CR + rh, BOX.CR + rh, BOX.CR + rh]), w2 = rrect([], W - rh - JW, N - rh - JW, E + rh + JW, S + rh + JW, [1, 1, 1, 1].map(() => BOX.CR + rh + JW)), big = [[-1100, -1000], [960, -1000], [960, 1200], [-1100, 1200]];
    flat(w2, [out.slice().reverse()], KERB, walkM, "walk"); flat(big, [w2.slice().reverse()], KERB, landM, "land"); kerb(out.slice().reverse()); }
  { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(kp, 3)); g.setIndex(ki); g.computeVertexNormals(); const m = new THREE.Mesh(g, kerbM); m.receiveShadow = true; G.add(m); }
  /* 教习场：场地、坡道、出入口 */
  const lotM = macro(asphalt.clone(), 0.17, 0.06); lotM.color.set(0xb4b6ba); plane(LOT.x0, LOT.z0, LOT.x1, LOT.z1, KERB + 0.012, lotM, "lot"); plane(ah + 1.6, 244.8, LOT.x0 + 0.2, 255.2, KERB + 0.013, lotM, "gate");
  { const g = new THREE.PlaneGeometry(1.62, 10.4, 6, 1); g.rotateX(-Math.PI / 2); g.translate(ah + 0.81, 0, 250); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, height(P.getX(i) + 0.001, P.getZ(i)) + 0.012); U.setXY(i, P.getX(i), P.getZ(i)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, lotM); m.receiveShadow = true; G.add(m); }
  { const len = HILL.up * 2 + HILL.top, g = new THREE.PlaneGeometry(HILL.x1 - HILL.x0, len, 1, 80); g.rotateX(-Math.PI / 2); g.translate((HILL.x0 + HILL.x1) / 2, 0, HILL.z); const P = g.attributes.position, U = g.attributes.uv, side = []; for (let i = 0; i < P.count; i++) { P.setY(i, height((HILL.x0 + HILL.x1) / 2, P.getZ(i)) + 0.02); U.setXY(i, P.getX(i), P.getZ(i)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, lotM); m.receiveShadow = m.castShadow = true; G.add(m);
    for (const x of [HILL.x0, HILL.x1]) for (let i = 0; i < 80; i++) { const za = HILL.z - len / 2 + (len * i) / 80, zb = za + len / 80, ya = height((HILL.x0 + HILL.x1) / 2, za) + 0.02, yb = height((HILL.x0 + HILL.x1) / 2, zb) + 0.02; side.push(x, KERB, za, x, ya, za, x, yb, zb, x, KERB, za, x, yb, zb, x, KERB, zb); } const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(side, 3)); sg.computeVertexNormals(); const sm = new THREE.Mesh(sg, kerbM); sm.castShadow = true; G.add(sm); }
  G.userData = { asphalt, walkM, landM, kerbM, lotM }; G.add(buildMarks(q)); return G;
}

/* ---------- 标线 ---------- */
const WHITE = [0.86, 0.87, 0.86], YELLOW = [0.92, 0.62, 0.08];
export const courseMarks = []; // 教习场里的标线由 course.js 追加
export function buildMarks() {
  const G = new THREE.Group(), P = [], C = [], I = []; const Y = 0.008;
  const quad = (a, b, c, d, col) => { const n = P.length / 3; for (const p of [a, b, c, d]) { P.push(p[0], p[2] ?? height(p[0], p[1]) + Y, p[1]); C.push(...col); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  /** 沿路一条：s0→s1，横向 o0→o1（o0<o1） */
  const strip = (r, s0, s1, o0, o1, col = WHITE) => { if (typeof r === "string") r = roads[r]; if (s1 - s0 < 0.02) return; let curved = false; for (const p of r.pieces) if (p.t === "a" && s0 < p.s0 + p.L && s1 > p.s0) curved = true; const n = curved ? Math.ceil((s1 - s0) / 1.5) : 1; for (let i = 0; i < n; i++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, A0 = at(r, a, o0), A1 = at(r, a, o1), B0 = at(r, b, o0), B1 = at(r, b, o1); quad([A0.x, A0.z], [A1.x, A1.z], [B1.x, B1.z], [B0.x, B0.z], col); } };
  const dash = (r, s0, s1, o, w, on, off, col) => { for (let s = s0; s < s1 - 0.5; s += on + off) strip(r, s, Math.min(s + on, s1), o - w / 2, o + w / 2, col); };
  /** 每条路被路口断开成几段（两头各留 clear） */
  const spans = (r, only) => { const cuts = []; for (const j of junctions) for (const s of new Set(j.arms.filter((a) => a.r === r.id).map((a) => a.s))) { const A = j.arms.filter((a) => a.r === r.id), up = A.find((a) => a.side > 0), dn = A.find((a) => a.side < 0); if (only && !only(j, A)) continue; cuts.push([s - (dn ? dn.clear : 0), s + (up ? up.clear : 0), dn, up]); } for (const x of rails) if (x.r === r.id) cuts.push([x.s - x.stop - 0.45, x.s + x.stop + 0.45]); for (const x of zebras) if (x.r === r.id) cuts.push([x.s - x.stop - 0.45, x.s + x.stop + 0.45]); cuts.sort((a, b) => a[0] - b[0]); const out = []; let s = 0; for (const c of cuts) { if (c[0] > s) out.push([s, c[0]]); s = Math.max(s, c[1]); } if (s < r.L) out.push([s, r.L]); return out; };
  const near = (a, s) => a.s + a.side * s; // 腿上离中心 s 米
  for (const id of ["A", "R", "B"]) { const r = roads[id]; for (const [a, b] of spans(r)) {
      if (id === "A") { strip(r, a, b, -0.09, 0.09); const long = b - a > 60, na = long ? 30 : 0; // 路口前 30m：黄色实线（進路変更禁止）
        for (const d of [1, -1]) { const o = -d * LW, y0 = d > 0 ? b - na : a, y1 = d > 0 ? b : a + na; const sg = junctions.some((j) => j.sig && j.arms.some((m) => m.r === "A" && m.side === -d && Math.abs(near(m, m.clear) - (d > 0 ? b : a)) < 1)); if (na && sg) { strip(r, y0, y1, o - 0.075, o + 0.075, YELLOW); dash(r, d > 0 ? a : y1, d > 0 ? y0 : b, o, 0.15, 5, 5, WHITE); } else dash(r, a, b, o, 0.15, 5, 5, WHITE); } }
      else if (id === "B") strip(r, a, b, -0.08, 0.08, YELLOW); else { // 环状：直道白虚线，弯道前后和路口、横断步道前后黄实线
        let s = a; const yel = (u) => r.pieces.some((p) => p.t === "a" && u > p.s0 - 40 && u < p.s0 + p.L + 40) || u - a < 30 || b - u < 30; while (s < b - 0.5) { const y = yel(s + 0.1); let e = s; while (e < b && yel(e + 0.1) === y) e += 1; e = Math.min(e, b); if (y) strip(r, s, e, -0.08, 0.08, YELLOW); else dash(r, s, e, 0, 0.15, 5, 5, WHITE); s = e; } } } 
    // 外侧线：只在真正的路口断开
    const oE = r.lanes * LW; for (const side of [-1, 1]) for (const [a, b] of spans(r, (j, A) => { const o = j.arms.filter((m) => m.r !== id); return A.length === 1 || o.length > 1 || (o[0] && sideOf(j, r, o[0]) === side) || j.sig; })) strip(r, a, b, side * oE - 0.075, side * oE + 0.075); }
  function sideOf(j, r, m) { const p = at(m.r, m.s + m.side * 12), q = at(r, j.arms.find((a) => a.r === r.id).s); return Math.sign((p.x - q.x) * Math.cos(q.h) + (p.z - q.z) * Math.sin(q.h)); }
  for (const id of ["E", "F"]) { const r = roads[id]; for (const [a, b] of spans(r)) for (const o of [-1, 1]) strip(r, a, b, o * (r.half - 0.75) - 0.075, o * (r.half - 0.75) + 0.075); } // 路側帯
  strip("K", 7.2, 33.8, -0.06, 0.06); strip("K", 7.1 + 5.2, 33.8, -3.85, -3.73); strip("K", 12.3, 33.8, 3.73, 3.85);
  /* 路口：停止线、横断步道、中心菱形 */
  const xwalk = (r, a, b, half) => { for (let o = -half + 0.25; o < half - 0.3; o += 0.92) strip(r, Math.min(a, b), Math.max(a, b), o, o + 0.46); };
  const inbound = (r, dir) => { const R = roads[r], e = R.lanes ? R.lanes * LW : R.half - 0.75; return dir > 0 ? [-e, R.lanes ? -0.12 : R.id === "K" ? -0.1 : -0.05] : [R.lanes ? 0.12 : 0.05, e]; }; // 面向 s 增大时，驶入方向 dir 的那半边
  const stopline = (r, s, dir, w = 0.45) => { const [a, b] = inbound(r, dir); strip(r, dir > 0 ? s - w : s, dir > 0 ? s : s + w, a, b); };
  for (const j of junctions) { for (const a of j.arms) { const R = roads[a.r]; if (a.xw) xwalk(a.r, near(a, a.xw[0]), near(a, a.xw[1]), R.half - 0.25); if (a.stop) stopline(a.r, near(a, a.stop), -a.side); }
    if (j.sig && j.arms.length === 4) { const w = 0.15, L = 1.5; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) quad([j.x + x * 0.55, j.z], [j.x + x * 0.4, j.z], [j.x, j.z + z * (L - 0.35)], [j.x, j.z + z * L], WHITE); } }
  for (const x of rails) for (const d of [1, -1]) stopline(x.r, x.s - d * x.stop, d);
  for (const x of zebras) { xwalk(x.r, x.s - x.half, x.s + x.half, roads[x.r].half - 0.25); for (const d of [1, -1]) { stopline(x.r, x.s - d * x.stop, d, 0.3); for (const u of [30, 50]) diamond(x.r, x.s - d * (x.stop + u), d); } }
  function diamond(r, s, d) { const o = laneO(r, d), w = 0.75, L = 2.5, t = 0.16, m = (ds, dx) => { const p = at(r, s + ds, o + dx); return [p.x, p.z]; }; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) quad(m(a * L, 0), m(0, b * w), m(0, b * (w - t * 1.4)), m(a * (L - t * 4.6), 0), WHITE); }
  /* 斜线（導流帯）：A 路北段中央多出来的一块不画，只在踏切两边画 ×  */
  for (const c of courseMarks) c({ quad, strip, WHITE, YELLOW });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); const UV = []; for (let i = 0; i < P.length; i += 3) UV.push(P[i] / 3, P[i + 2] / 3); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); const Nn = new Float32Array(P.length); for (let i = 1; i < Nn.length; i += 3) Nn[i] = 1; g.setAttribute("normal", new THREE.BufferAttribute(Nn, 3)); g.setIndex(I);
  const worn = wear(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: worn, roughness: 0.75, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; G.add(m);
  G.add(decals()); return G;
}
function wear() { /* 标线的磨损：细颗粒 + 大片淡淡的磨薄，没有明显图案 */ const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), d = g.createImageData(N, N); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, grid = (n) => { const G = Float32Array.from({ length: n * n }, R); return (x, y) => { const u = (x / N) * n, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), f = (k, l) => G[(l % n) * n + (k % n)]; return (f(i, j) * (1 - p) + f(i + 1, j) * p) * (1 - q) + (f(i, j + 1) * (1 - p) + f(i + 1, j + 1) * p) * q; }; }, n1 = grid(5), n2 = grid(17), n3 = grid(90); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = n1(x, y) * 0.5 + n2(x, y) * 0.3 + n3(x, y) * 0.2, k = Math.max(0, w - 0.5) * 2.2, v = 236 + R() * 16 - k * 26, h = R() < 0.03 + k * 0.5 ? 95 + R() * 90 : 246 - k * 60; d.data.set([v, v, v * 0.985, h], (y * N + x) * 4); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; }
/* 路面文字和箭头：一张图集 */
const CELL = ["止まれ", "30", "40", "50", "SL", "SR", "S", "L", "bike", "ゾーン", "踏切", "R"];
function decals() {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1536; const g = c.getContext("2d"), W1 = "#e4e6e3", Y1 = "#f0a81c"; // 每格 512×512
  CELL.forEach((k, i) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 512; g.save(); g.beginPath(); g.rect(x, y, 512, 512); g.clip(); g.translate(x, y);
    if (k === "止まれ" || k === "踏切" || k === "ゾーン") { const L = [...k]; L.forEach((ch, n) => { g.save(); g.translate(256, (512 / L.length) * (n + 0.5)); g.scale(1.9 * (3 / L.length) ** 0.4, 1); if (ch === "ー") g.rotate(Math.PI / 2), g.scale(0.55, 1.5); txt(g, ch, 0, 6, 480 / L.length, W1, 900); g.restore(); }); }
    else if (/^\d+$/.test(k)) { g.save(); g.translate(256, 262); g.scale(0.82, 1.18); txt(g, k, 0, 0, 430, Y1, 800); g.restore(); }
    else if (k === "bike") { g.save(); g.translate(256, 150); g.scale(3, 3); bike(g, 0, 0, 1.5, W1); g.restore(); arrow(g, 256, 500, 0, 200, 60, W1, 2.4); }
    else { const w = 58; if (k.includes("S")) arrow(g, 256, 506, 0, 496, w, W1, 2.8); if (k === "L" || k === "R") { g.fillStyle = W1; g.fillRect(256 - w / 2, 236, w, 270); } const m = /L|R/.exec(k); if (m) { const d = m[0] === "L" ? -1 : 1; g.fillStyle = W1; g.fillRect(Math.min(256, 256 + d * 70), 216, 70, 52); arrow(g, 256 + d * 40, 242, (d * Math.PI) / 2, 190, 48, W1, 3.4); } }
    g.restore(); });
  g.globalCompositeOperation = "destination-out"; let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.25 + R() * 0.5; g.fillRect(R() * 2048, R() * 1536, 1 + R() * 3, 1 + R() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const P = [], U = [], I = [];
  const put = (k, r, s, d, w, L, o = laneO(r, d)) => { const i = CELL.indexOf(k), u0 = (i % 4) / 4 + 0.002, v1 = 1 - Math.floor(i / 4) / 3 - 0.002, u1 = u0 + 0.246, v0 = v1 - 0.329, n = P.length / 3; const f = d; for (const [ds, dx, u, v] of [[0, -w / 2, u0, v0], [0, w / 2, u1, v0], [L, w / 2, u1, v1], [L, -w / 2, u0, v1]]) { const p = at(r, s + f * ds, o + f * dx); P.push(p.x, height(p.x, p.z) + 0.011, p.z); U.push(u, v); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const j of junctions) for (const a of j.arms) { const d = -a.side, S1 = (m) => a.s + a.side * m; if (a.ctl === "stop") put("止まれ", a.r, S1(a.stop + 7.2), d, 1.9, 5.6); if (a.ctl === "sig" && a.r === "A") for (const m of [22, 42]) { put(j.arms.length === 4 ? "SL" : "L", "A", S1(m), d, 1.9, 5, laneO("A", d, 0)); put(j.arms.length === 4 ? "SR" : "R", "A", S1(m), d, 1.9, 5, laneO("A", d, 1)); } if (j.leftOnly && a.r === "F") put("L", "F", S1(24), d, 1.8, 5); }
  for (const x of rails) for (const d of [1, -1]) put("踏切", x.r, x.s - d * (x.stop + 16), d, 1.8, 4.6);
  const sp = (r, s, d, k, l = 0) => put(k, r, s, d, 2, 4.6, laneO(r, d, l)); for (const d of [1, -1]) { for (const s of d > 0 ? [60, 330, 540, 690] : [740, 600, 450, 180]) { sp("A", s, d, "50"); sp("A", s, d, "50", 1); } for (const s of [40, 290, 520, 760, 1100, 1400, 1760, 2080, 2360, 2660]) sp("R", s, d, "40"); for (const s of [130, 300, 470, 600]) sp("B", s, d, "40"); }
  for (const [r, s, d] of [["E", 24, 1], ["E", 276, -1], ["E", 176, 1], ["E", 120, -1], ["F", 30, 1], ["F", 160, -1]]) put("30", r, s, d, 1.8, 4);
  for (let s = 40; s < 780; s += 60) for (const d of [1, -1]) if (!junctions.some((j) => j.arms.some((a) => a.r === "A" && Math.abs(a.s - s) < 26))) put("bike", "A", s, d, 0.9, 2, -d * (roads.A.half - 1.05));
  const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); b.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); const Nn = new Float32Array(P.length); for (let i = 1; i < Nn.length; i += 3) Nn[i] = 1; b.setAttribute("normal", new THREE.BufferAttribute(Nn, 3));
  const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.renderOrder = 2; m.receiveShadow = true; return m;
}
