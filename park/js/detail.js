/*
 * 万象乐园 · 细节几何
 * 中式反宇飞檐（凹曲屋面 + 翼角起翘，瓦片贴图按坡向铺）、凹槽石柱、带框的窗、檐口线脚、
 * 天然石块，以及实例化的树（一簇簇起伏的树冠，内暗外亮，有体积感）。
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU, rng, clamp } from "./util.js";

/* ---------- 简单的 3D 噪声（不依赖外部库） ---------- */
function hash3(x, y, z) { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => noise3(x, y, z) * 0.6 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.1;

/**
 * 中式庑殿 / 攒尖屋顶（底在 y=0，中心在原点）：凹曲屋面、四角起翘、uv 以米为单位（瓦垄沿坡向）。
 * w×d：檐口外轮廓；h：举高；lift：翼角起翘高度；sag：屋面凹曲程度（>1 越凹）
 */
export function chineseRoof(w, d, h, { lift = 0.9, sag = 1.7, flare = 0.5, segS = 12, segT = 9 } = {}) {
  const swap = d > w;
  const W = swap ? d : w, D = swap ? w : d;
  const rh = Math.max(0, (W - D) / 2) * 0.92; // 正脊半长
  const P = (E, Rg, t, s) => {
    const k = Math.pow(t, sag);
    const corner = Math.pow(Math.abs(s), 4) * (1 - t) * (1 - t);
    const x = E[0] + (Rg[0] - E[0]) * t, z = E[2] + (Rg[2] - E[2]) * t;
    // 翼角：抬高 + 向外甩
    const ox = Math.abs(E[0]) > 1e-6 ? Math.sign(E[0]) * corner * flare : 0, oz = Math.abs(E[2]) > 1e-6 ? Math.sign(E[2]) * corner * flare : 0;
    return [x + ox, h * k + corner * lift, z + oz];
  };
  // 四个坡：前(+z)、后(-z)、右(+x)、左(-x)
  const slopes = [
    { E: (s) => [s * W / 2, 0, D / 2], R: (s) => [s * rh, h, 0], len: W },
    { E: (s) => [-s * W / 2, 0, -D / 2], R: (s) => [-s * rh, h, 0], len: W },
    { E: (s) => [W / 2, 0, -s * D / 2], R: () => [rh, h, 0], len: D },
    { E: (s) => [-W / 2, 0, s * D / 2], R: () => [-rh, h, 0], len: D },
  ];
  const parts = [];
  const slopeLen = Math.hypot(D / 2, h) * 1.05;
  for (const sl of slopes) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= segT; j++) {
      const t = j / segT;
      for (let i = 0; i <= segS; i++) {
        const s = -1 + (2 * i) / segS;
        pos.push(...P(sl.E(s), sl.R(s), t, s));
        uv.push((s * sl.len) / 2 * (1 - t * 0.35), t * slopeLen);
      }
    }
    const row = segS + 1;
    for (let j = 0; j < segT; j++) for (let i = 0; i < segS; i++) {
      const a = j * row + i, b = a + 1, c = a + row + 1, e = a + row;
      idx.push(a, b, c, a, c, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }
  const g = concat(parts, ["position", "normal", "uv"]);
  if (swap) g.rotateY(Math.PI / 2);
  g.userData.ridge = rh;
  g.userData.swap = swap;
  // 垂脊曲线（旋转前的坐标）：角 (sx, sz)，t 从檐角 0 到正脊 1
  g.userData.hip = (sx, sz, t) => (sz > 0 ? P(slopes[0].E(sx), slopes[0].R(sx), t, sx) : P(slopes[1].E(-sx), slopes[1].R(-sx), t, -sx));
  return g;
}

/** 双坡（悬山）屋顶：屋脊沿 z，底宽 w（x 方向），深 d，举高 h；uv 以米为单位，v 沿坡向 */
export function gableRoof(w, d, h) {
  const L = Math.hypot(w / 2, h);
  const pos = [], uv = [];
  const V = (p, u, v) => { pos.push(...p); uv.push(u, v); };
  for (const sx of [-1, 1]) {
    const e0 = [sx * w / 2, 0, -d / 2], e1 = [sx * w / 2, 0, d / 2], r0 = [0, h, -d / 2], r1 = [0, h, d / 2];
    if (sx > 0) { V(e1, d / 2, 0); V(e0, -d / 2, 0); V(r0, -d / 2, L); V(e1, d / 2, 0); V(r0, -d / 2, L); V(r1, d / 2, L); }
    else { V(e0, -d / 2, 0); V(e1, d / 2, 0); V(r1, d / 2, L); V(e0, -d / 2, 0); V(r1, d / 2, L); V(r0, -d / 2, L); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** 半圆柱壳（拱形机库 / 温室廊）：轴沿 z，uv 以米为单位（u 沿轴，v 沿弧） */
export function vaultGeo(r, L, seg = 18) {
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true, -Math.PI / 2, Math.PI);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * L, uv.getX(i) * Math.PI * r);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 修剪过的绿篱：圆角 + 起伏，顶部颜色更亮（底在 y=0） */
const hedgeCache = new Map();
export function hedgeGeo(w, h, d, seed = 0) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${seed % 4}`;
  if (hedgeCache.has(key)) return hedgeCache.get(key);
  let g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 0.45)), Math.max(2, Math.round(h / 0.4)), Math.max(2, Math.round(d / 0.45)));
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  g = mergeVertices(g);
  const p = g.attributes.position, hw = w / 2, hh = h / 2, hd = d / 2;
  const r = Math.min(w, h, d) * 0.3, ix = hw - r, iy = hh - r, iz = hd - r;
  const dark = new THREE.Color("#141f0f"), light = new THREE.Color("#33491f"), c = new THREE.Color();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const qx = clamp(x, -ix, ix), qy = clamp(y, -iy, iy), qz = clamp(z, -iz, iz);
    let dx = x - qx, dy = y - qy, dz = z - qz;
    const L = Math.hypot(dx, dy, dz) || 1;
    dx /= L; dy /= L; dz /= L;
    const n = fbm(x * 1.4 + seed * 7.3, y * 1.4, z * 1.4 - seed);
    const rr = r * (0.85 + (n - 0.5) * 0.9) + (y < -hh * 0.98 ? -0.05 : 0);
    p.setXYZ(i, qx + dx * rr, qy + dy * rr + hh, qz + dz * rr);
    const t = clamp((y + hh) / h, 0, 1);
    c.copy(dark).lerp(light, t * 0.85 + (n - 0.5) * 0.5).multiplyScalar(0.85 + n * 0.3);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.userData.hedge = { w, h, d }; hedgeCache.set(key, g);
  return g;
}

/** 把多个几何体（同样的属性）拼成一个 */
export function concat(parts, attrs) {
  const g = new THREE.BufferGeometry();
  for (const a of attrs) {
    const size = parts[0].attributes[a].itemSize;
    let n = 0;
    for (const p of parts) n += p.attributes[a].count;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const p of parts) { arr.set(p.attributes[a].array, o); o += p.attributes[a].array.length; }
    g.setAttribute(a, new THREE.BufferAttribute(arr, size));
  }
  return g;
}

/** 给屋顶加正脊、垂脊、翼角上的金饰（用 Kit 搭） */
export function roofTrim(k, g, w, d, h, y, { ridge = "#2a2c30", lift = 0.9, flare = 0.5, ornament = "#c9923f" } = {}) {
  const swap = g.userData.swap, rh = g.userData.ridge;
  const W = swap ? d : w, D = swap ? w : d;
  const t = k.at(0, y, 0, swap ? Math.PI / 2 : 0);
  if (rh > 0.05) {
    t.box(rh * 2 + 0.4, 0.34, 0.34, ridge, 0, h - 0.12, 0, { bevel: 0.06 });
    for (const sx of [-1, 1]) {
      t.box(0.34, 0.6, 0.38, ridge, sx * (rh + 0.12), h - 0.05, 0, { bevel: false });
      t.cone(0.15, 0.55, ornament, sx * (rh + 0.12), h + 0.55, 0, { seg: 6, rz: -sx * 0.5, key: "metal" });
    }
  } else {
    t.cyl(0.1, 0.16, 0.9, ornament, 0, h - 0.2, 0, { seg: 8, key: "metal" });
    t.sphere(0.3, ornament, 0, h + 0.85, 0, { key: "metal", w: 12, h: 8 });
  }
  // 垂脊：沿屋面的曲线分段
  const N = 6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    let prev = g.userData.hip(sx, sz, 0);
    for (let i = 1; i <= N; i++) {
      const cur = g.userData.hip(sx, sz, i / N);
      const dx = cur[0] - prev[0], dy = cur[1] - prev[1], dz = cur[2] - prev[2], L = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
      t.box(0.2, 0.2, L + 0.06, ridge, (prev[0] + cur[0]) / 2, (prev[1] + cur[1]) / 2 - 0.04, (prev[2] + cur[2]) / 2, { ry: yaw, rx: -pitch, order: "YXZ", bevel: false });
      prev = cur;
    }
    const c = g.userData.hip(sx, sz, 0);
    t.cone(0.1, 0.42, ornament, c[0], c[1] + 0.1, c[2], { seg: 6, rx: sz * 0.7, rz: -sx * 0.7, key: "metal" });
  }
}

/** 轮廓有硬转角的旋转体（每个转角处插两个近点，法线不会被平均成 45°） */
export function crispLathe(pts, seg = 64, phiStart = 0, phiLength = TAU) {
  const P = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (i > 0 && i < P.length - 1) {
      const d1 = p.clone().sub(P[i - 1]).normalize().multiplyScalar(0.004), d2 = P[i + 1].clone().sub(p).normalize().multiplyScalar(0.004);
      out.push(p.clone().sub(d1), p.clone(), p.clone().add(d2));
    } else out.push(p);
  }
  return new THREE.LatheGeometry(out, seg, phiStart, phiLength);
}

/** 凹槽柱身（底在 y=0） */
export function flutedColumn(r, h, flutes = 20) {
  const seg = flutes * 4;
  const g = new THREE.CylinderGeometry(r * 0.88, r, h, seg, 6, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const f = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * flutes / 2)), 2.5);
    p.setX(i, x * f); p.setZ(i, z * f);
  }
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * 一扇窗：外框 + 窗台 + 竖棂横棂 + 微微凹进的发光玻璃（白天反光）。
 * (x, y) 是窗洞左下角相对的中心 x、底 y；z 是墙面。
 */
export function windowUnit(k, w, h, x, y, z, { frame = "#f3ead8", glow = "#ffd9a0", cols = 2, rows = 2, sill = "#d8ccb0", key = "std", arch = false, depth = 0.14 } = {}) {
  const ft = Math.min(0.14, w * 0.09);
  k.box(w, h, 0.06, glow, x, y, z - 0.04, { key: "win", bevel: false });
  k.box(w + ft * 2, ft, depth, frame, x, y - ft, z, { key, bevel: false });
  k.box(w + ft * 2, ft, depth, frame, x, y + h, z, { key, bevel: false });
  for (const sx of [-1, 1]) k.box(ft, h, depth, frame, x + sx * (w / 2 + ft / 2), y, z, { key, bevel: false });
  for (let i = 1; i < cols; i++) k.box(ft * 0.45, h, depth * 0.6, frame, x - w / 2 + (i * w) / cols, y, z, { key, bevel: false });
  for (let j = 1; j < rows; j++) k.box(w, ft * 0.45, depth * 0.6, frame, x, y + (j * h) / rows, z, { key, bevel: false });
  if (sill) k.box(w + ft * 2 + 0.2, 0.1, depth + 0.16, sill, x, y - ft - 0.1, z + 0.06, { key: sill === "#d8ccb0" ? "marble" : key, bevel: false });
  if (arch) {
    k.cyl(w / 2, w / 2, 0.06, glow, x, y + h, z - 0.04, { seg: 14, theta0: -Math.PI / 2, theta: Math.PI, rx: -Math.PI / 2, key: "win" });
    k.put(new THREE.TorusGeometry(w / 2 + ft / 2, ft / 2, 4, 14, Math.PI), frame, x, y + h, z, { key });
  }
}

/** 檐口线脚：三层逐级挑出 */
export function cornice(k, w, d, y, color, z = 0, key = "plaster", depth = 0.5) {
  k.box(w + 0.1, 0.16, d + 0.1, color, 0, y, z, { key, bevel: false });
  k.box(w + depth * 0.6, 0.14, d + depth * 0.6, color, 0, y + 0.16, z, { key, bevel: false });
  k.box(w + depth, 0.22, d + depth, color, 0, y + 0.3, z, { key });
}

/** 天然石块（起伏的二十面体） */
const rockCache = new Map();
export function rockGeo(seed = 0) {
  const key = seed % 6;
  if (rockCache.has(key)) return rockCache.get(key);
  const g = new THREE.IcosahedronGeometry(0.5, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm(x * 2.2 + key * 3.1, y * 2.2, z * 2.2 + key);
    const f = 0.75 + n * 0.5;
    p.setXYZ(i, x * f, y * f * (y < 0 ? 0.6 : 1), z * f);
  }
  g.computeVertexNormals();
  rockCache.set(key, g);
  return g;
}

/* ======================= 树 ======================= */
const leafCols = {
  0: [["#3f7f3a", "#6aa84a"], ["#4a8a3c", "#7ab552"], ["#356f3c", "#5f9a48"]],
  2: [["#e9a2bb", "#f8d3df"], ["#e594b0", "#f6c6d6"]],
  1: [["#244f38", "#3f7a4e"], ["#2a5a3e", "#4b8a57"]],
  3: [["#3d7a40", "#79ad55"]],
};

/** 合并：位置 / 法线 / 颜色 */
function merge(parts) {
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  // 盒式投影 uv（树叶细节贴图，约 1.8 米一张）
  const uv = new Float32Array(n * 2);
  for (let f = 0; f + 2 < n; f += 3) {
    let ax = 0, ay = 0, az = 0;
    for (let v = 0; v < 3; v++) { ax += nor[(f + v) * 3]; ay += nor[(f + v) * 3 + 1]; az += nor[(f + v) * 3 + 2]; }
    ax = Math.abs(ax); ay = Math.abs(ay); az = Math.abs(az);
    for (let v = 0; v < 3; v++) {
      const j = (f + v) * 3, x = pos[j] / 1.8, y = pos[j + 1] / 1.8, z = pos[j + 2] / 1.8;
      const o2 = (f + v) * 2;
      if (ay >= ax && ay >= az) { uv[o2] = x; uv[o2 + 1] = -z; } else if (ax >= az) { uv[o2] = z; uv[o2 + 1] = y; } else { uv[o2] = x; uv[o2 + 1] = y; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
function colorize(g, fn) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = v.r; c[i * 3 + 1] = v.g; c[i * 3 + 2] = v.b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
function trunk(R, h, r0, r1, bark, branches) {
  const parts = [];
  const t = new THREE.CylinderGeometry(r1, r0, h, 7, 3).translate(0, h / 2, 0).toNonIndexed();
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 1.7 + R() * 0.2) * 0.05); }
  t.computeVertexNormals();
  const bc = new THREE.Color(bark);
  parts.push(colorize(t, (x, y) => bc.clone().multiplyScalar(0.75 + 0.25 * clamp(y / h, 0, 1))));
  for (let b = 0; b < branches; b++) {
    const a = (b / branches) * TAU + R() * 0.8, len = h * (0.35 + R() * 0.25);
    const g = new THREE.CylinderGeometry(r1 * 0.35, r1 * 0.75, len, 5).translate(0, len / 2, 0);
    g.rotateZ(0.75 + R() * 0.3); g.rotateY(a); g.translate(0, h * (0.62 + R() * 0.25), 0);
    const gn = g.toNonIndexed(); gn.computeVertexNormals();
    parts.push(colorize(gn, () => bc.clone().multiplyScalar(0.85)));
  }
  return parts;
}
/** 一簇树冠：若干个起伏的球团；法线往树冠中心外偏（看起来是一整团柔软的叶子） */
function crown(R, blobs, center, size, cols, detail = 1) {
  const [dark, light] = cols.map((c) => new THREE.Color(c));
  const parts = [];
  const cc = new THREE.Vector3(...center);
  for (const b of blobs) {
    const g = new THREE.IcosahedronGeometry(b.r, detail);
    const p = g.attributes.position;
    const seed = R() * 10;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = fbm(x * 1.6 + seed, y * 1.6, z * 1.6 - seed);
      const f = 0.78 + n * 0.44;
      p.setXYZ(i, x * f * b.sx + b.x, y * f * b.sy + b.y, z * f * b.sx + b.z);
    }
    g.computeVertexNormals();
    // 法线：几何法线与「离开树冠中心」的方向混合
    const nr = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < nr.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(cc).normalize();
      w.set(nr.getX(i), nr.getY(i), nr.getZ(i)).lerp(v, 0.62).normalize();
      nr.setXYZ(i, w.x, w.y, w.z);
    }
    const jit = 0.9 + R() * 0.2;
    colorize(g, (x, y, z) => {
      const dy = clamp((y - (cc.y - size.y)) / (size.y * 2), 0, 1);
      const out = clamp(Math.hypot(x - cc.x, (y - cc.y) * 0.8, z - cc.z) / Math.max(size.x, 0.1), 0, 1.2);
      const tcol = dark.clone().lerp(light, clamp(dy * 0.75 + out * 0.35 - 0.2, 0, 1));
      return tcol.multiplyScalar(jit * (0.62 + 0.45 * out));
    });
    parts.push(g);
  }
  return parts;
}
function conifer(R, h, r, cols) {
  const [dark, light] = cols.map((c) => new THREE.Color(c));
  const parts = [];
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const lr = r * (1 - t * 0.78), lh = h * 0.34, y = h * 0.18 + t * h * 0.62;
    const g = new THREE.ConeGeometry(lr, lh, 11, 2, true).translate(0, y + lh / 2, 0).toNonIndexed();
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), yy = p.getY(k), z = p.getZ(k);
      const a = Math.atan2(z, x), rr = Math.hypot(x, z);
      const jag = 1 + Math.sin(a * 11 + i) * 0.12 * (rr / lr);
      p.setXYZ(k, x * jag, yy - (rr / lr) * (rr / lr) * 0.25, z * jag);
    }
    g.computeVertexNormals();
    colorize(g, (x, yy) => dark.clone().lerp(light, clamp((yy - y) / lh * 0.5 + t * 0.4, 0, 1)));
    parts.push(g);
  }
  return parts;
}

/** 生成某一类树的若干个变体（几何体），底在 y=0，高约 5~7 米 */
export function treeVariants(type, count = 3, detail = 1, lite = false) {
  const out = [];
  for (let v = 0; v < count; v++) {
    const R = rng(900 + type * 31 + v * 7);
    const colSet = leafCols[type][v % leafCols[type].length];
    let parts = [];
    if (type === 1) {
      parts = trunk(R, 1.6, 0.22, 0.14, "#5a3f2a", 0).concat(conifer(R, 6.2 + R(), 2.1, colSet));
    } else if (type === 3) {
      parts = trunk(R, 2.2, 0.2, 0.12, "#6a5038", 0);
      const blobs = [];
      for (let i = 0; i < 7; i++) blobs.push({ x: (R() - 0.5) * 0.7, y: 2.6 + i * 0.75, z: (R() - 0.5) * 0.7, r: 0.95 - Math.abs(i - 3) * 0.12, sx: 1, sy: 1.15 });
      parts = parts.concat(crown(R, blobs, [0, 4.9, 0], { x: 1.1, y: 2.8 }, colSet, detail));
    } else {
      const cherry = type === 2;
      const H = cherry ? 2.0 : 2.4;
      parts = trunk(R, H + 0.6, 0.26, 0.15, cherry ? "#5a3a30" : "#6b4c34", 3);
      const blobs = [], n = lite ? 5 : cherry ? 12 : 11, cy = H + 1.6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + R() * 0.5, rr = (lite ? 1.0 : 1.15) + R() * 0.75, yy = cy + (R() - 0.35) * 1.6;
        const rad = lite ? 1.0 + R() * 0.4 : 0.72 + R() * 0.42;
        blobs.push({ x: Math.cos(a) * rr, y: yy, z: Math.sin(a) * rr, r: rad, sx: 1, sy: cherry ? 0.8 : 0.9 });
      }
      blobs.push({ x: 0, y: cy + 0.75, z: 0, r: lite ? 1.35 : 1.2, sx: 1, sy: 0.85 });
      if (!lite) for (let i = 0; i < 3; i++) { const a = R() * TAU; blobs.push({ x: Math.cos(a) * 0.7, y: cy + 1.4 + R() * 0.4, z: Math.sin(a) * 0.7, r: 0.7 + R() * 0.25, sx: 1, sy: 0.9 }); }
      parts = parts.concat(crown(R, blobs, [0, cy, 0], { x: 2.0, y: 1.3 }, colSet, detail));
    }
    out.push(merge(parts));
  }
  return out;
}

/** 把收集到的树（{x,z,type,s,ry,far}）做成实例化网格：每个变体一个 draw call；远处的树用更省的几何体 */
export function plantTrees(scene, list, mat, { detail = 1, density = 1 } = {}) {
  const R = rng(4242);
  const byKey = new Map();
  const V = {};
  const variants = (type, far) => {
    const k = type + (far ? "f" : "n");
    if (!V[k]) V[k] = treeVariants(type, far ? 2 : type === 0 ? 3 : 2, detail, far);
    return V[k];
  };
  for (const t of list) {
    if (t.far && R() > density) continue;
    const vs = variants(t.type, !!t.far);
    const v = Math.floor(R() * vs.length);
    const k = `${t.type}|${t.far ? 1 : 0}|${v}`;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const meshes = [];
  for (const [k, arr] of byKey) {
    const [type, far, v] = k.split("|").map(Number);
    const im = new THREE.InstancedMesh(variants(type, !!far)[v], mat, arr.length);
    arr.forEach((t, i) => {
      const sc = t.s * (0.9 + R() * 0.2);
      m.compose(p.set(t.x, t.y || 0, t.z), q.setFromEuler(e.set(0, t.ry ?? R() * TAU, 0)), s.set(sc, sc * (0.92 + R() * 0.16), sc));
      im.setMatrixAt(i, m);
      const lum = 0.88 + R() * 0.24;
      c.setRGB(lum, lum, lum).offsetHSL((R() - 0.5) * 0.04, 0, 0);
      im.setColorAt(i, c);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    im.name = "trees" + k;
    scene.add(im);
    meshes.push(im);
  }
  return meshes;
}
