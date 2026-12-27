// 真实素材：扫描岩石、砂地、墙面的加载与材质（来源见 credits.html）
import * as THREE from "three";

const A = new URL("../assets/", import.meta.url).href, cache = {}, L = new THREE.TextureLoader();
/** 预先载入贴图；带 c 结尾的是颜色图 */
export function pre(...names) { return Promise.all(names.map((n) => (cache[n] ||= L.loadAsync(A + n + ".webp" + (/^(ocean\/|bay\/|old\/|gem\/|river\/|rk\dc|sandc|reefc)/.test(n) ? "?v=3" : "")).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.name = n; if (!/n$/.test(n)) t.colorSpace = THREE.SRGBColorSpace; return (cache[n].t = t); })))); }
export const tex = (n) => cache[n] && cache[n].t;

/** 扫描模型包：每块各自带 uv、法线、环境遮蔽（写进顶点色） */
export const unpack = (b) => { const n = new DataView(b).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o0 = 4 + n, pad = (x) => x + ((4 - (x % 4)) % 4);
    return M.map((m) => {
      let o = o0 + m.o; const P = new Int16Array(b, o, m.n * 3); o += pad(m.n * 6); const UV = new Uint16Array(b, o, m.n * 2); o += pad(m.n * 4); const I = new Uint16Array(b, o, m.i); o += pad(m.i * 2); const N = new Int8Array(b, o, m.n * 3); o += pad(m.n * 3); const O = new Uint8Array(b, o, m.n);
      const p = new Float32Array(m.n * 3), c = new Float32Array(m.n * 4), nn = new Float32Array(m.n * 3), uv = new Float32Array(m.n * 2), z = new Float32Array(m.n); for (let i = 0; i < m.n; i++) { const a = (O[i] / 255) ** 1.6; for (let k = 0; k < 3; k++) { p[i * 3 + k] = (P[i * 3 + k] / 32767) * m.s; nn[i * 3 + k] = N[i * 3 + k] / 127; c[i * 4 + k] = a; } c[i * 4 + 3] = 1; uv[i * 2] = UV[i * 2] / 65535; uv[i * 2 + 1] = 1 - UV[i * 2 + 1] / 65535; }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nn, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(c, 4)); g.setAttribute("aA", new THREE.BufferAttribute(z, 1)); g.setAttribute("aB", new THREE.BufferAttribute(z, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      g.userData.t = m.t === "rock_07" ? 1 : /moss/.test(m.t) ? 2 : 0; return g;
    });
};
const packs = {};
/** 载入一包扫描模型，scan(名字) 取用 */
export const preScan = (n) => (packs[n] ||= fetch(A + n + ".bin").then((r) => r.arrayBuffer()).then((b) => (packs[n].L = unpack(b))));
export const scan = (n) => packs[n].L;
let R = null;
/** 扫描岩块：8 块 */
export function rocks() { return (R ||= Promise.all([fetch(A + "rocks.bin").then((r) => r.arrayBuffer()), pre("rk0c", "rk0n", "rk1c", "rk1n", "rk2c", "rk2n")]).then(([b]) => (R.list = unpack(b)))); }
export const rockList = () => R.list;
/** 三种岩面各一份材质：wrap 是 sea() 补丁 */
export function rockMats(wrap, o = {}, opt = {}) { return [0, 1, 2].map((i) => wrap(new THREE.MeshStandardMaterial({ map: tex(`rk${i}c`), normalMap: tex(`rk${i}n`), normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: 0.92, envMapIntensity: 0.3, ...o }), { key: "scan" + i, ...opt })); }
