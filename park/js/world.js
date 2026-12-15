/*
 * 万象乐园 · 园区地形与公共设施
 * 草地、铺装（石材贴图）、湖岸、湖心阁、检票大门（中式攒尖顶）、浑天仪喷泉（抛光青铜）、
 * 主街商店、树（实例化）、绿篱、花坛、路灯、长椅、单轨轨道、小吃摊、栈桥。
 */
import * as THREE from "three";
import { Kit, TAU, DEG, rng, polar, canvasTex, drawSign, FONT_SERIF, FONT_SANS } from "./util.js";
import { ATTRACTIONS, LAGOON_R, RAIL_R, FRONT_R, PARK_R, MONO_R, MONO_H, PLAZA, GATE_Z } from "./data.js";
import { chineseRoof, roofTrim, gableRoof, windowUnit, cornice, rockGeo, hedgeGeo, plantTrees, crispLathe } from "./detail.js";

const R = rng(2024);
const DOOR_ANGLES = ATTRACTIONS.map((a) => a.a);
const nearDoor = (a, tol) => DOOR_ANGLES.some((d) => Math.abs(((a - d + 540) % 360) - 180) < tol);
const IRON = "#1d2828", GOLD = "#c99a45";

/* ---------- 树：先收集，最后统一做成实例化网格 ---------- */
let TREES = [];
export function tree(k, x, z, type, s = 1, o = {}) {
  const w = k.world(x, o.y || 0, z);
  TREES.push({ x: w.x, y: w.y, z: w.z, type, s, far: !!o.far });
  if (o.collide) k.colCircle(0.45 * s, x, z);
  if (!o.far && k.ctx.blobs) k.ctx.blobs.push({ x: w.x, y: w.y, z: w.z, r: 2.4 * s, o: 0.32 });
}

/* ---------- 路灯 / 长椅 ---------- */
export function lamp(k, x, z, lamps, ry = 0) {
  const l = k.at(x, 0, z, ry);
  l.cyl(0.2, 0.27, 0.55, IRON, 0, 0, 0, { seg: 10, key: "paint" });
  l.cyl(0.12, 0.19, 0.2, GOLD, 0, 0.55, 0, { seg: 10, key: "metal" });
  l.cyl(0.055, 0.08, 3.5, IRON, 0, 0.75, 0, { seg: 8, key: "paint" });
  l.cyl(0.085, 0.085, 0.07, GOLD, 0, 1.9, 0, { seg: 10, key: "metal" });
  l.cyl(0.11, 0.07, 0.3, IRON, 0, 4.1, 0, { seg: 8, key: "paint" });
  l.box(1.5, 0.07, 0.07, IRON, 0, 4.2, 0, { key: "paint" });
  for (const sx of [-1, 1]) {
    l.put(new THREE.TorusGeometry(0.2, 0.022, 4, 10, Math.PI), IRON, sx * 0.28, 3.98, 0, { key: "paint", rz: sx > 0 ? 0 : 0 });
    l.cone(0.21, 0.2, IRON, sx * 0.72, 4.02, 0, { seg: 10, key: "paint" });
    l.sphere(0.17, "#ffd9a0", sx * 0.72, 3.84, 0, { key: "lamp", w: 10, h: 7, sym: 1.15 });
    l.cyl(0.06, 0.04, 0.1, GOLD, sx * 0.72, 3.6, 0, { seg: 8, key: "metal" });
  }
  l.sphere(0.08, GOLD, 0, 4.48, 0, { w: 8, h: 6, key: "metal" });
  k.colCircle(0.24, x, z);
  const w = k.world(x, 0, z);
  lamps.push(w);
  if (k.ctx.blobs) k.ctx.blobs.push({ x: w.x, y: 0, z: w.z, r: 0.9, o: 0.4 });
}
export function bench(k, x, z, ry) {
  const b = k.at(x, 0, z, ry);
  for (const sx of [-0.82, 0.82]) {
    b.box(0.07, 0.42, 0.54, IRON, sx, 0, 0, { key: "paint" });
    b.box(0.07, 0.52, 0.06, IRON, sx, 0.42, -0.27, { key: "paint", rx: -0.15 });
    b.box(0.07, 0.05, 0.46, IRON, sx, 0.64, -0.02, { key: "paint" });
  }
  for (let i = 0; i < 4; i++) b.box(1.9, 0.05, 0.11, "#a5703f", 0, 0.42, -0.19 + i * 0.125, { key: "wood" });
  for (let i = 0; i < 3; i++) b.box(1.9, 0.1, 0.035, "#a5703f", 0, 0.58 + i * 0.13, -0.3 - i * 0.02, { rx: -0.15, key: "wood" });
  k.colBox(1.9, 0.6, x, z, ry);
  const w = k.world(x, 0, z);
  if (k.ctx.blobs) k.ctx.blobs.push({ x: w.x, y: 0, z: w.z, r: 1.4, o: 0.38 });
}

/* ======================================================= */
export function buildWorld(ctx, mats) {
  const k = new Kit(ctx);
  const lamps = [];
  const anim = [];
  const scene = ctx.scene;
  const Q = ctx.Q || { trees: 1 };
  TREES = [];

  /* ---------- 草地（中间挖掉湖的大圆环；uv = 世界坐标 / 贴图尺寸） ---------- */
  const gGeo = new THREE.RingGeometry(LAGOON_R + 0.3, 900, 120, 30).rotateX(-Math.PI / 2);
  {
    const p = gGeo.attributes.position, uv = gGeo.attributes.uv, s = mats.grass.userData.worldUV;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * s, -p.getZ(i) * s);
  }
  const ground = new THREE.Mesh(gGeo, mats.grass);
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  ground.name = "ground";
  scene.add(ground);

  /* ---------- 铺装 ---------- */
  const ring = (r0, r1, color, y, key = "pave", seg = 160) => k.put(new THREE.RingGeometry(r0, r1, seg, 1).rotateX(-Math.PI / 2), color, 0, y, 0, { key });
  const flat = (w, d, color, x, z, y = 0.02, ry = 0, key = "pave") => k.put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), color, x, y, z, { key, ry });
  ring(RAIL_R - 0.4, FRONT_R + 2, "#d3c6b0", 0.02, "prom");             // 环湖大步道：大块石板
  ring(RAIL_R - 0.4, RAIL_R + 1.4, "#c7b59a", 0.03, "stoneF");          // 湖边一圈条石
  ring(MONO_R - 1.2, MONO_R + 1.2, "#c8baa3", 0.03, "pave");            // 单轨下方的弹石带
  kerb(k, FRONT_R + 2, 0.3, 0.1);                                        // 步道外沿的路缘石
  flat(44, 50, "#d2bba0", 0, 82, 0.02, 0, "pave");                       // 主街：弹石路
  flat(5, 50, "#c2ae98", 0, 82, 0.03, 0, "prom");                        // 主街中线
  for (const sx of [-1, 1]) flat(0.5, 50, "#b9a88e", sx * 2.75, 82, 0.035, 0, "stoneF");
  k.put(new THREE.CircleGeometry(PLAZA.r + 1, 96).rotateX(-Math.PI / 2), "#d9c8ae", PLAZA.x, 0.025, PLAZA.z, { key: "pave" });
  for (const [r0, r1, c] of [[9.5, 10.6, "#b9906c"], [16, 16.6, "#c8a881"], [23, 24.6, "#b9906c"]]) {
    k.put(new THREE.RingGeometry(r0, r1, 96).rotateX(-Math.PI / 2), c, PLAZA.x, 0.035, PLAZA.z, { key: "stoneF" });
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    flat(0.5, 6.4, "#cfae88", PLAZA.x + Math.sin(a) * 13.3, PLAZA.z + Math.cos(a) * 13.3, 0.034, a, "stoneF");
  }
  // 广场两侧的路缘（避开主街和大门方向）
  for (const [a0, a1] of [[36, 115], [245, 324]]) {
    k.put(crispLathe([[PLAZA.r + 1.3, 0], [PLAZA.r + 1.3, 0.1], [PLAZA.r + 1, 0.1], [PLAZA.r + 1, 0]], 40, a0 * DEG, (a1 - a0) * DEG), "#cfc3ad", PLAZA.x, 0, PLAZA.z, { key: "stone" });
  }
  flat(56, 34, "#c9bba6", 0, GATE_Z + 14, 0.02, 0, "prom");             // 门外广场
  for (const sx of [-1, 1]) k.box(0.3, 0.12, 34, "#cfc3ad", sx * 28, 0, GATE_Z + 14, { key: "stone", bevel: 0.03 });
  k.box(56.6, 0.12, 0.3, "#cfc3ad", 0, 0, GATE_Z + 31, { key: "stone", bevel: 0.03 });
  for (const a of ATTRACTIONS) {                                          // 景点门前的铺装
    const [x, z] = polar(a.a, FRONT_R + 1.5);
    flat(a.foot[0] * 0.8, 9, new THREE.Color(a.color).lerp(new THREE.Color("#efe4d2"), 0.75), x, z, 0.03, a.a * DEG, "stoneF");
  }

  /* ---------- 湖岸：条石岸壁 + 压顶（湖水由 water.js 负责） ---------- */
  k.put(crispLathe([[RAIL_R - 0.2, 0.02], [RAIL_R - 0.2, 0.2], [LAGOON_R + 0.2, 0.2], [LAGOON_R + 0.2, -1.4]], 160), "#cdbfa6", 0, 0, 0, { key: "stone" });
  const PIER_A = 172;
  railArc(k, RAIL_R - 0.5, 0, PIER_A - 3.2);
  railArc(k, RAIL_R - 0.5, PIER_A + 3.2, 360);

  // 湖心岛 + 万象阁
  const island = k.at(0, 0, 0);
  island.cyl(8.6, 9.8, 1.3, "#8f887a", 0, -1.1, 0, { seg: 24, key: "rock" });
  island.cyl(7.9, 8.6, 0.5, "#7aa05a", 0, 0.2, 0, { seg: 24, key: "grass" });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + R() * 0.2, s = 0.9 + R() * 1.1;
    island.put(rockGeo(i), "#a39b8c", Math.sin(a) * 8.9, -0.15 + R() * 0.2, Math.cos(a) * 8.9, { key: "rock", sx: s * 1.4, sy: s * 0.8, sz: s, ry: R() * TAU });
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; tree(island, Math.sin(a) * 6.3, Math.cos(a) * 6.3, i % 3 === 0 ? 2 : 1, 0.72, { y: 0.7 }); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; island.put(hedgeGeo(1.3, 0.7, 1.0, i), null, Math.sin(a) * 4.9, 0.7, Math.cos(a) * 4.9, { key: "leaf", ry: -a }); }
  pagoda(island.at(0, 0.7, 0));

  /* ---------- 检票大门 ---------- */
  gate(k.at(0, 0, GATE_Z), ctx);

  /* ---------- 入口广场：浑天仪喷泉 ---------- */
  anim.push(fountain(k.at(PLAZA.x, 0, PLAZA.z), ctx, mats));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const [x, z] = [PLAZA.x + Math.sin(a) * 18.5, PLAZA.z + Math.cos(a) * 18.5];
    if (Math.abs(x) < 6 && z < PLAZA.z) continue;
    if (i % 2) lamp(k, x, z, lamps); else bench(k, x, z, a + Math.PI);
  }
  // 广场四角的弧形花坛
  for (const a of [45, 135, 225, 315]) {
    const x = PLAZA.x + Math.sin(a * DEG) * 21, z = PLAZA.z + Math.cos(a * DEG) * 21;
    flowerBed(k, x, z, 5.6, 2.2, a * DEG + Math.PI / 2);
  }
  for (const sx of [-1, 1]) {
    flowerBed(k, sx * 19, GATE_Z - 8, 6, 3, 0);
    tree(k, sx * 21.5, GATE_Z - 3, 2, 1.0, { collide: true });
    tree(k, sx * 22, 103, 0, 1.0, { collide: true });
  }

  /* ---------- 主街两侧商店 ---------- */
  const SHOPS = [
    ["万象商店", "SOUVENIRS", "#efd2b4", "#b5523c"], ["糖画", "SUGAR ART", "#c4ddd3", "#2f7f73"],
    ["星尘茶饮", "TEA HOUSE", "#f1e2b4", "#b98329"], ["照相馆", "PHOTO", "#ddc8d9", "#7b4a8c"],
    ["纪念品", "GIFTS", "#cbd9ec", "#3d63a8"], ["冰淇淋", "ICE CREAM", "#f3cfcf", "#bf4656"],
    ["书签铺", "BOOKMARKS", "#dbe4c0", "#5f7f2d"], ["气球屋", "BALLOONS", "#f1d6ae", "#c9652a"],
  ];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, j = i % 4;
    const z = 68 + j * 9.6;
    const [name, en, wall, trim] = SHOPS[i];
    shop(k.at(side * 21.5, 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2), 9, 8, 6.6 + ((i * 7) % 3) * 0.9, wall, trim, name, en, i);
  }
  for (const sx of [-1, 1]) {
    for (let z = 62; z <= 98; z += 9) lamp(k, sx * 12.5, z, lamps);
    for (let z = 66.5; z <= 98; z += 9) {
      // 树池：石边 + 低矮灌木
      const p = k.at(sx * 14.2, 0, z);
      p.box(2.6, 0.3, 2.6, "#c9bca4", 0, 0, 0, { key: "stone", bevel: 0.04 });
      p.box(2.1, 0.32, 2.1, "#4a3828", 0, 0, 0, { bevel: false });
      for (let i = 0; i < 4; i++) p.put(hedgeGeo(0.8, 0.45, 0.8, i), null, (i % 2 ? 0.55 : -0.55), 0.3, (i < 2 ? 0.55 : -0.55), { key: "leaf" });
      tree(k, sx * 14.2, z, 0, 0.92, { collide: true, y: 0.3 });
    }
    // 树池之间的绿篱
    for (let z = 71; z <= 94; z += 9) { k.put(hedgeGeo(3.4, 0.85, 0.9, z), null, sx * 14.2, 0, z, { key: "leaf", ry: Math.PI / 2 }); k.colBox(0.9, 3.4, sx * 14.2, z); }
  }

  /* ---------- 环湖：路灯、长椅、树、花 ---------- */
  for (let a = 4.5; a < 360; a += 9) {
    if (Math.abs(a - PIER_A) < 5) continue;
    const [x, z] = polar(a, RAIL_R + 0.7);
    lamp(k, x, z, lamps, -a * DEG);
  }
  for (let a = 9; a < 360; a += 18) {
    if (Math.abs(a - PIER_A) < 8 || a < 8 || a > 352) continue;
    const [x, z] = polar(a, RAIL_R + 2.4);
    bench(k, x, z, a * DEG + Math.PI);
  }
  for (let a = 0; a < 360; a += 9) {
    if (nearDoor(a, 6) || (a < 14 || a > 346)) continue;
    const [x, z] = polar(a, 57.5);
    lamp(k, x, z, lamps, -a * DEG);
  }
  // 景点之间：树丛 + 绿篱 + 花坛
  for (let i = 0; i < ATTRACTIONS.length; i++) {
    const a0 = ATTRACTIONS[i].a, a1 = i + 1 < ATTRACTIONS.length ? ATTRACTIONS[i + 1].a : 360 + ATTRACTIONS[0].a;
    const mid = (a0 + a1) / 2;
    for (let j = 0; j < 9; j++) {
      const a = mid + (R() - 0.5) * (a1 - a0) * 0.35, r = 64 + R() * 17;
      if ((a % 360) < 16 || (a % 360) > 344) continue;
      const [x, z] = polar(a, r);
      tree(k, x, z, j % 4 === 0 ? 2 : j % 3 === 0 ? 1 : 0, 0.85 + R() * 0.4, { collide: true });
    }
    if ((mid % 360) > 16 && (mid % 360) < 344) {
      const [x, z] = polar(mid, 63.6);
      k.put(hedgeGeo(6.5, 0.9, 1.0, i), null, x, 0, z, { key: "leaf", ry: mid * DEG + Math.PI / 2 });
      k.colBox(6.5, 1.0, x, z, mid * DEG + Math.PI / 2);
      for (const d of [-1, 1]) {
        const [fx, fz] = polar(mid + d * 4.2, 63.6);
        k.put(hedgeGeo(1.1, 1.3, 1.1, i + d), null, fx, 0, fz, { key: "leaf", ry: mid * DEG });
      }
    }
  }
  // 外围：绿篱 + 树林
  for (let a = 0; a < 360; a += 2) {
    if (a < 12 || a > 348) continue;
    const [x, z] = polar(a + 1, PARK_R + 1);
    k.put(hedgeGeo(3.5, 2.1, 1.5, a), null, x, 0, z, { key: "leaf", ry: (a + 1) * DEG });
  }
  for (let i = 0; i < 190; i++) {
    const a = R() * 360, r = PARK_R + 6 + R() * 55;
    const [x, z] = polar(a, r);
    if (Math.abs(x) < 34 && z > 60) continue;
    tree(k, x, z, R() < 0.45 ? 1 : R() < 0.2 ? 3 : 0, 1.05 + R() * 0.7, { far: true });
  }
  for (let i = 0; i < 44; i++) {
    const sx = R() < 0.5 ? -1 : 1, x = sx * (31 + R() * 30), z = 100 + R() * 80;
    tree(k, x, z, R() < 0.5 ? 1 : 0, 1.05 + R() * 0.6, { far: true });
  }
  // 主街外侧的围墙（抹灰 + 瓦顶）
  for (const sx of [-1, 1]) {
    k.box(1.0, 2.6, 70, "#e2d4bb", sx * 32, 0, 96, { key: "plaster" });
    k.box(1.2, 0.35, 70.2, "#a89a84", sx * 32, 0, 96, { key: "stone", bevel: 0.04 });
    k.put(gableRoof(1.7, 70.4, 0.5), "#55585c", sx * 32, 2.6, 96, { key: "roof", keepUV: true });
    k.colBox(1.2, 70, sx * 32, 96);
  }

  /* ---------- 单轨轨道（一整圈的梁 + 立柱） ---------- */
  const beam = (r0, r1, y0, y1) => crispLathe([[r1, y0], [r1, y1], [r0, y1], [r0, y0], [r1, y0]], 180);
  k.put(beam(MONO_R - 0.5, MONO_R + 0.5, MONO_H - 1.05, MONO_H), "#eceff3", 0, 0, 0, { key: "paint" });
  k.put(beam(MONO_R - 0.56, MONO_R + 0.56, MONO_H - 1.2, MONO_H - 1.05), "#3fa7b8", 0, 0, 0, { key: "paint" });
  for (let a = 6; a < 360; a += 12) {
    if (nearDoor(a, 5) || Math.abs(a - PIER_A) < 4) continue;
    const [x, z] = polar(a, MONO_R);
    const p = k.at(x, 0, z, a * DEG);
    p.cyl(0.75, 0.8, 0.35, "#b9b2a5", 0, 0, 0, { seg: 14, key: "stone" });
    p.cyl(0.42, 0.52, MONO_H - 1.9, "#d9dce2", 0, 0.35, 0, { seg: 14 });
    p.box(2.1, 0.6, 1.3, "#d3d7de", 0, MONO_H - 1.8, 0);
    k.colCircle(0.6, x, z);
  }

  /* ---------- 小吃摊 ---------- */
  stall(k, 230, 54, "糖葫芦", "#c8323a", "#fff3e0");
  stall(k, 296, 54, "爆米花", "#e0a020", "#fff");
  stall(k, 132, 54, "棉花糖", "#e58fb6", "#fff");
  stall(k, 98, 54.5, "烤肠", "#d86a3a", "#fff6e6");
  pier(k, PIER_A);

  /* ---------- 种树（实例化） ---------- */
  plantTrees(scene, TREES, mats.leaf, { detail: Q.trees < 0.7 ? 0 : 1, density: Q.trees });

  return { lamps, anim };
}

/* ---------- 部件 ---------- */
function kerb(k, r, w, h) {
  k.put(crispLathe([[r + w, 0], [r + w, h], [r, h], [r, 0]], 200), "#cfc3ad", 0, 0, 0, { key: "stone" });
}
function railArc(k, r, a0, a1) {
  const arc = (a1 - a0) * DEG;
  for (const y of [0.62, 1.05]) {
    const g = new THREE.TorusGeometry(r, y > 1 ? 0.05 : 0.035, 6, Math.max(8, Math.round((a1 - a0) / 1.5)), arc).rotateX(-Math.PI / 2).rotateY((a0 - 90) * DEG);
    k.put(g, IRON, 0, y, 0, { key: "paint" });
  }
  for (let a = a0 + 1.5; a < a1; a += 3) {
    const [x, z] = polar(a, r);
    k.cyl(0.035, 0.045, 1.05, IRON, x, 0.15, z, { seg: 6, key: "paint" });
    if (Math.round(a / 3) % 4 === 0) k.sphere(0.07, GOLD, x, 1.12, z, { w: 6, h: 4, key: "metal" });
  }
}

function pier(k, aDeg) {
  const [x0, z0] = polar(aDeg, RAIL_R - 0.6);
  const p = k.at(x0, 0, z0, aDeg * DEG + Math.PI); // 局部 +z 指向湖心
  const L = 12.5;
  for (let i = 0; i < 26; i++) p.box(3.2, 0.12, 0.46, i % 3 ? "#9a6e45" : "#8f6640", 0, 0.1, i * 0.48 + 0.0, { key: "wood", bevel: 0.02 });
  p.box(3.0, 0.2, L, "#5a3e28", 0, -0.12, L / 2 - 0.4, { key: "wood" });
  for (let i = 0; i <= 4; i++) for (const sx of [-1.55, 1.55]) p.cyl(0.14, 0.14, 2.6, "#5a3e28", sx, -2.3, i * (L / 4) - 0.3, { seg: 8, key: "wood" });
  for (const sx of [-1.55, 1.55]) {
    p.box(0.1, 0.08, L - 0.6, "#6e4c30", sx, 1.02, L / 2, { key: "wood" });
    for (let i = 0; i < 6; i++) p.box(0.1, 0.82, 0.1, "#6e4c30", sx, 0.22, 0.8 + i * (L - 1.2) / 5, { key: "wood" });
  }
  for (const sx of [-1.2, 1.2]) p.cyl(0.14, 0.18, 0.5, "#2d2d2d", sx, 0.22, L - 0.8, { seg: 10, key: "paint" });
  p.walkBox(2.6, L + 0.8, 0, L / 2 - 0.2);
}

function flowerBed(k, x, z, w, d, ry = 0) {
  const f = k.at(x, 0, z, ry);
  f.box(w + 0.4, 0.45, d + 0.4, "#cdbfa5", 0, 0, 0, { key: "stone", bevel: 0.05 });
  f.box(w, 0.5, d, "#47331f", 0, 0, 0, { bevel: false });
  const cols = ["#ff5f86", "#ffd34d", "#fff6ea", "#b388ff", "#ff8c42", "#e83d5f", "#ffb3c8"];
  const n = Math.round(w * d * 3);
  for (let i = 0; i < n; i++) {
    const c = cols[Math.floor(R() * cols.length)];
    f.ico(0.11 + R() * 0.06, c, (R() - 0.5) * (w - 0.3), 0.72 + R() * 0.16, (R() - 0.5) * (d - 0.3), { detail: 0 });
  }
  for (let i = 0; i < Math.round(w * d * 0.9); i++) f.put(hedgeGeo(0.7, 0.42, 0.7, i), null, (R() - 0.5) * (w - 0.6), 0.45, (R() - 0.5) * (d - 0.6), { key: "leaf", ry: R() * TAU });
  k.colBox(w + 0.4, d + 0.4, x, z, ry);
}

function stall(k, aDeg, r, name, c1, c2) {
  const [x, z] = polar(aDeg, r);
  const s = k.at(x, 0, z, aDeg * DEG + Math.PI);
  s.box(2.6, 1.0, 1.4, c1, 0, 0.3, 0, { key: "paint" });
  s.box(2.7, 0.08, 1.5, "#f6efe4", 0, 1.3, 0, { key: "marble" });
  for (const [sx, sz] of [[-1.1, -0.55], [1.1, -0.55]]) s.cyl(0.28, 0.28, 0.12, "#2b2b2b", sx, 0.28, sz, { seg: 14, rx: Math.PI / 2, key: "paint" });
  s.cyl(0.04, 0.04, 2.4, "#ddd", 0, 1.3, 0, { seg: 6, key: "metal" });
  for (let i = 0; i < 8; i++) s.cone(1.9, 0.8, i % 2 ? c1 : c2, 0, 3.0, 0, { seg: 8, theta: TAU / 8, ry: (i / 8) * TAU, key: "std2" });
  s.box(2.2, 0.08, 0.08, "#ddd", 0, 2.1, 0.75, { key: "metal" });
  s.sign(2.4, 0.6, (x2, W, H) => drawSign(x2, W, H, { bg: c2, fg: c1, accent: c1, title: name, titleSize: 0.62, font: FONT_SANS, radius: 0.3 }), 0, 1.75, 0.76, { px: 256, glow: 1.2 });
  for (let i = 0; i < 6; i++) s.sphere(0.12, i % 2 ? "#e84a4a" : "#ffd166", -0.9 + i * 0.36, 1.48, 0.2, { w: 8, h: 6, key: "paint" });
  k.colBox(2.8, 1.6, x, z, aDeg * DEG);
  if (k.ctx.blobs) k.ctx.blobs.push({ x, y: 0, z, r: 2.2, o: 0.4 });
}

const lighten = (hex, t) => "#" + new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), t).getHexString();
const darken = (hex, t) => "#" + new THREE.Color(hex).lerp(new THREE.Color("#000000"), t).getHexString();

function shop(k, w, d, h, wall, trim, name, en, idx) {
  const trimL = lighten(wall, 0.45);
  k.box(w, h, d, wall, 0, 0, -d / 2, { key: "plaster" });
  k.box(w + 0.16, 0.55, d + 0.12, "#8e8372", 0, 0, -d / 2 + 0.02, { key: "stone", bevel: 0.04 }); // 石勒脚
  for (const sx of [-1, 1]) k.box(0.55, h - 0.55, 0.16, trimL, sx * (w / 2 - 0.27), 0.55, 0.07, { key: "plaster", bevel: 0.03 }); // 壁柱
  k.box(w + 0.1, 0.22, 0.24, trimL, 0, 3.55, 0.1, { key: "plaster", bevel: 0.03 });             // 腰线
  cornice(k, w, d, h, trimL, -d / 2, "plaster", 0.6);
  k.box(w + 0.2, 0.7, d + 0.2, wall, 0, h + 0.66, -d / 2, { key: "plaster" });                   // 女儿墙
  k.box(w + 0.5, 0.14, d + 0.5, trimL, 0, h + 1.36, -d / 2, { key: "plaster", bevel: 0.03 });
  // 橱窗 + 门
  windowUnit(k, w - 4.4, 2.2, 1.3, 0.85, 0.08, { frame: trim, glow: "#efc48a", cols: 3, rows: 1, key: "paint", sill: "#d8ccb0" });
  k.box(w - 3.8, 0.3, 0.12, darken(trim, 0.2), 1.3, 0.55, 0.08, { key: "paint", bevel: false });
  k.box(1.36, 2.5, 0.06, "#ffd38a", -w / 2 + 1.6, 0.05, 0.04, { key: "win" });
  for (const sx of [-1, 1]) k.box(0.14, 2.7, 0.2, trim, -w / 2 + 1.6 + sx * 0.75, 0.0, 0.08, { key: "paint", bevel: false });
  k.box(1.64, 0.18, 0.24, trim, -w / 2 + 1.6, 2.55, 0.1, { key: "paint", bevel: false });
  // 二楼窗（带百叶）
  for (let i = 0; i < 3; i++) {
    const x = -w / 2 + 1.8 + i * ((w - 3.6) / 2);
    windowUnit(k, 1.05, 1.45, x, h - 2.55, 0.08, { frame: "#f7f1e6", glow: "#ffe2b0", cols: 2, rows: 3, key: "paint" });
    for (const sx of [-1, 1]) k.box(0.5, 1.6, 0.05, trim, x + sx * 0.86, h - 2.62, 0.1, { key: "paint", bevel: false });
  }
  // 条纹遮阳篷 + 垂边
  const n = 9, sw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    k.box(sw, 0.05, 1.95, i % 2 ? "#fbf4e6" : trim, -w / 2 + 0.2 + sw / 2 + i * sw, 3.15, 0.95, { rx: 0.38, key: "std2" });
    k.box(sw, 0.32, 0.03, i % 2 ? "#fbf4e6" : trim, -w / 2 + 0.2 + sw / 2 + i * sw, 2.53, 1.83, { key: "std2" });
  }
  for (const sx of [-1, 1]) k.box(0.05, 0.05, 1.9, IRON, sx * (w / 2 - 0.25), 3.1, 0.95, { rx: 0.38, key: "paint" });
  k.sign(w * 0.7, 1.05, (x, W, H) => drawSign(x, W, H, { bg: "#fbf4e6", fg: trim, accent: trim, title: name, sub: en, font: FONT_SERIF, titleSize: 0.48, subSize: 0.16 }), 0, 4.55, 0.16, { px: 512 });
  // 门口的盆栽
  for (const sx of [-1, 1]) {
    k.cyl(0.32, 0.24, 0.5, "#b0643f", -w / 2 + 1.6 + sx * 1.25, 0, 0.55, { seg: 12, key: "plaster" });
    k.put(hedgeGeo(0.6, 0.6, 0.6, idx + sx), null, -w / 2 + 1.6 + sx * 1.25, 0.45, 0.55, { key: "leaf" });
  }
  k.colBox(w, d, 0, -d / 2);
}

function gate(g, ctx) {
  const RED = "#b33a2c", TEAL = "#2c6a66";
  for (const sx of [-1, 1]) {
    const t = g.at(sx * 9.6, 0, 0);
    t.box(3.9, 0.9, 3.9, "#cbbfa8", 0, 0, 0, { key: "stone" });
    t.box(3.0, 11.1, 3.0, RED, 0, 0.9, 0, { key: "plaster" });
    for (const y of [3.2, 7.6]) t.box(3.2, 0.3, 3.2, GOLD, 0, y, 0, { key: "metal" });
    cornice(t, 3.0, 3.0, 11.7, "#e9dcc3", 0, "plaster", 0.7);
    for (const face of [0, Math.PI]) {
      const f = t.at(0, 0, 0, face);
      for (let i = 0; i < 3; i++) windowUnit(f, 0.5, 1.05, (i - 1) * 0.85, 8.9, 1.56, { frame: "#e9dcc3", glow: "#ffe2a0", cols: 1, rows: 2, sill: null, key: "plaster", depth: 0.12 });
      windowUnit(f, 0.9, 1.6, 0, 4.6, 1.56, { frame: "#e9dcc3", glow: "#ffe2a0", cols: 2, rows: 2, key: "plaster", arch: true });
    }
    t.box(2.8, 1.1, 2.8, "#3b2a26", 0, 12.2, 0, { key: "paint" });
    t.box(2.9, 0.16, 2.9, GOLD, 0, 12.35, 0, { key: "metal", bevel: false });
    t.box(2.86, 0.2, 2.86, TEAL, 0, 12.7, 0, { key: "paint", bevel: false });
    const rg = chineseRoof(5.0, 5.0, 2.9, { lift: 0.55, flare: 0.35, sag: 1.6 });
    t.put(rg, TEAL, 0, 12.65, 0, { key: "roof", keepUV: true });
    roofTrim(t, rg, 5.0, 5.0, 2.9, 12.65, { ridge: "#20403e", lift: 0.55, flare: 0.35, ornament: GOLD });
    g.colBox(3.9, 3.9, sx * 9.6, 0);
  }
  // 拱
  const arch = new THREE.TorusGeometry(9.6, 0.42, 10, 56, Math.PI);
  g.put(arch, GOLD, 0, 8.6, 0, { key: "metal", sy: 0.5 });
  g.box(19.2, 0.6, 1.4, RED, 0, 8.4, 0, { key: "plaster" });
  g.box(19.6, 0.2, 1.6, GOLD, 0, 9.0, 0, { key: "metal" });
  g.box(11.4, 3.0, 0.4, "#1d2a44", 0, 9.4, 0, { key: "paint" });
  g.box(11.8, 0.16, 0.5, GOLD, 0, 9.3, 0, { key: "metal", bevel: false });
  g.box(11.8, 0.16, 0.5, GOLD, 0, 12.4, 0, { key: "metal", bevel: false });
  g.sign(11, 2.7, (x, W, H) => drawSign(x, W, H, { bg: "#1d2a44", fg: "#ffe6b0", accent: "#e3b866", title: "万象乐园", sub: "WANXIANG  PARK", titleSize: 0.52, subSize: 0.15, glow: 18 }), 0, 10.75, 0.21, { px: 1024, glow: 1.4 });
  g.sign(11, 2.7, (x, W, H) => drawSign(x, W, H, { bg: "#1d2a44", fg: "#ffe6b0", accent: "#e3b866", title: "欢迎再来", sub: "SEE YOU AGAIN", titleSize: 0.5, subSize: 0.15, glow: 18 }), 0, 10.75, -0.21, { px: 1024, ry: Math.PI, glow: 1.4 });
  g.sphere(0.7, "#ffe6a0", 0, 13.7, 0, { key: "lamp", w: 16, h: 12 });
  // 闸机：7 根立柱，6 条通道
  for (let i = 0; i < 7; i++) {
    const x = -6.6 + i * 2.2;
    g.box(0.36, 1.05, 1.5, "#d7dde4", x, 0, 0, { key: "paint", bevel: 0.05 });
    g.box(0.38, 0.06, 1.52, "#4bb3c4", x, 1.05, 0, { key: "neon" });
    g.box(0.3, 0.12, 0.12, "#7affc0", x, 1.12, 0.6, { key: "neon" });
    if (i < 6) g.box(0.5, 0.5, 0.04, "#bfe8ff", x + 0.5, 0.45, 0, { key: "glass" });
    g.colBox(0.4, 1.6, x, 0);
  }
  // 两侧围墙（瓦顶）+ 售票亭（歇山顶）
  for (const sx of [-1, 1]) {
    g.box(14, 2.6, 0.8, "#ece0c8", sx * 18.4, 0, 0, { key: "plaster" });
    g.box(14.2, 0.45, 1.0, "#a89a84", sx * 18.4, 0, 0, { key: "stone", bevel: 0.04 });
    g.put(gableRoof(1.6, 14.4, 0.55), "#3f4448", sx * 18.4, 2.6, 0, { key: "roof", keepUV: true, ry: Math.PI / 2 });
    g.box(14.4, 0.16, 0.2, "#2a2d30", sx * 18.4, 3.1, 0, { bevel: false });
    for (let i = 0; i < 4; i++) {
      g.put(new THREE.CircleGeometry(0.42, 20), "#ffe2b0", sx * (13.6 + i * 3), 1.4, 0.405, { key: "win" });
      g.put(new THREE.TorusGeometry(0.46, 0.07, 6, 24), "#c9bca4", sx * (13.6 + i * 3), 1.4, 0.41, { key: "stone" });
      for (const r of [0, Math.PI / 2]) g.box(0.84, 0.04, 0.04, "#6a5a48", sx * (13.6 + i * 3), 1.38, 0.42, { rz: r, key: "paint", bevel: false });
    }
    g.colBox(14, 0.8, sx * 18.4, 0);
    const b = g.at(sx * 14.8, 0, 4.2);
    b.box(4.4, 0.4, 3.2, "#b9ad96", 0, 0, 0, { key: "stone" });
    b.box(4, 2.9, 2.8, "#f2e8d6", 0, 0.4, 0, { key: "plaster" });
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) b.cyl(0.13, 0.15, 2.9, RED, cx * 1.95, 0.4, cz * 1.35, { seg: 10, key: "paint" });
    b.box(4.3, 0.35, 3.1, RED, 0, 3.15, 0, { key: "paint" });
    b.box(3.9, 0.25, 2.7, "#3b2a26", 0, 3.45, 0, { key: "paint", bevel: false });
    const br = chineseRoof(5.4, 4.2, 1.5, { lift: 0.45, flare: 0.3, sag: 1.6, segS: 10, segT: 7 });
    b.put(br, TEAL, 0, 3.45, 0, { key: "roof", keepUV: true });
    roofTrim(b, br, 5.4, 4.2, 1.5, 3.45, { ridge: "#20403e", lift: 0.45, flare: 0.3, ornament: GOLD });
    windowUnit(b, 2.6, 1.1, 0, 1.3, 1.46, { frame: RED, glow: "#ffe7b8", cols: 3, rows: 1, key: "paint" });
    b.sign(2.2, 0.55, (x, W, H) => drawSign(x, W, H, { bg: RED, fg: "#fff3d6", accent: "#ffe6a0", title: sx < 0 ? "售票处" : "年卡中心", titleSize: 0.6, font: FONT_SANS }), 0, 2.72, 1.5, { px: 256 });
    g.colBox(4.4, 3.2, sx * 14.8, 4.2);
  }
  // 门外迎宾旗杆
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = sx * (8 + i * 6), z = 13;
    g.cyl(0.35, 0.42, 0.35, "#c9bca4", x, 0, z, { seg: 12, key: "stone" });
    g.cyl(0.07, 0.09, 8, "#e9ecef", x, 0.35, z, { seg: 8, key: "metal" });
    g.sphere(0.14, GOLD, x, 8.45, z, { key: "metal", w: 8, h: 6 });
    ctx.flags.push({ p: g.world(x + 0.05, 8.15, z), ry: sx < 0 ? Math.PI : 0, color: ["#ff461f", "#ffb61e", "#177cb0", "#16a951", "#9d2933", "#6b9fc2"][i * 2 + (sx > 0 ? 1 : 0)], w: 2.2, h: 1.3 });
    g.colCircle(0.4, x, z);
  }
}

function fountain(f, ctx, mats) {
  // 水池：大理石池壁（水面由 water.js 负责）
  f.put(crispLathe([[7.95, 0], [7.75, 0.78], [7.0, 0.78], [7.0, 0.12]], 96), "#e7dfcf", 0, 0, 0, { key: "marble" });
  f.cyl(7.0, 7.0, 0.12, "#2c5f66", 0, 0, 0, { seg: 64, key: "stone" });
  f.put(crispLathe([[2.7, 0], [2.6, 0.9], [2.0, 0.95], [1.9, 1.9], [0.8, 1.95]], 48), "#ddd3bf", 0, 0, 0, { key: "marble" });
  f.cyl(0.55, 0.75, 2.8, "#9b6a32", 0, 1.9, 0, { seg: 20, key: "metal" });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    f.box(0.22, 3.6, 0.22, "#9b6a32", Math.sin(a) * 1.4, 1.9, Math.cos(a) * 1.4, { key: "metal", rx: Math.cos(a) * -0.28, rz: Math.sin(a) * 0.28, bevel: 0.05 });
  }
  f.colCircle(7.95, 0, 0);
  // 浑天仪：抛光青铜（反射天空）
  const root = new THREE.Group();
  root.position.copy(f.world(0, 7.6, 0));
  ctx.scene.add(root);
  const bronze = mats.bronze, gold = mats.gold;
  const ring = (r, tube, m) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 96), m);
    o.castShadow = true;
    return o;
  };
  const meridian = ring(3.6, 0.16, bronze);
  root.add(meridian);
  const horizon = ring(3.85, 0.2, gold);
  horizon.rotation.x = Math.PI / 2;
  root.add(horizon);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 0.5), bronze, 24);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    m4.makeRotationY(a).setPosition(Math.sin(a) * 3.85, 0.22, Math.cos(a) * 3.85);
    ticks.setMatrixAt(i, m4);
  }
  root.add(ticks);
  const spin = new THREE.Group();
  spin.rotation.z = 0.6;
  root.add(spin);
  const eq = ring(3.05, 0.13, gold);
  eq.rotation.x = Math.PI / 2;
  spin.add(eq);
  const ecl = ring(2.75, 0.11, bronze);
  ecl.rotation.x = Math.PI / 2 + 0.41;
  spin.add(ecl);
  const inner = ring(2.4, 0.1, bronze);
  spin.add(inner);
  spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 8.2, 12), gold));
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 20), glowGlobe());
  spin.add(globe);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 10, 24, Math.PI / 2), bronze);
    arm.rotation.y = (i / 4) * TAU + Math.PI / 4;
    arm.position.y = -3.6;
    arm.castShadow = true;
    root.add(arm);
  }
  if (ctx.blobs) ctx.blobs.push({ x: root.position.x, y: 0, z: root.position.z, r: 9.5, o: 0.12 });

  // 水柱：粒子在着色器里沿抛物线运动
  const JETS = 12, PER = 34;
  const n = JETS * PER, ang = new Float32Array(n), ph = new Float32Array(n), pos = new Float32Array(n * 3);
  for (let j = 0; j < JETS; j++) for (let i = 0; i < PER; i++) { ang[j * PER + i] = (j / JETS) * TAU; ph[j * PER + i] = i / PER + Math.random() * 0.02; }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("aAng", new THREE.BufferAttribute(ang, 1));
  pg.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
  const jetU = { uTime: { value: 0 }, uScale: { value: 300 }, uBright: { value: 1 } };
  const jets = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: jetU, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime, uScale; attribute float aAng; attribute float aPh; varying float vA;
      void main() {
        float s = fract(uTime / 1.6 + aPh);
        vec3 a = vec3(sin(aAng) * 6.7, 0.75, cos(aAng) * 6.7);
        vec3 b = vec3(sin(aAng) * 2.2, 1.9, cos(aAng) * 2.2);
        vec3 p = mix(a, b, s);
        p.y += sin(s * 3.14159) * 3.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uScale * (0.9 - s * 0.3) / max(-mv.z, 0.5), 1.0, 64.0);
        vA = 1.0 - s * 0.45;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uBright; varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5; float d = dot(c, c);
        if (d > 0.25) discard;
        gl_FragColor = vec4(vec3(0.86, 0.95, 1.0) * uBright, (0.25 - d) * 3.0 * vA);
      }`,
  }));
  jets.position.copy(f.world(0, 0, 0));
  jets.frustumCulled = false;
  jets.renderOrder = 3;
  ctx.scene.add(jets);
  ctx.jetU = jetU;

  return (dt, t) => {
    root.rotation.y += dt * 0.07;
    spin.rotation.y += dt * 0.22;
    inner.rotation.y += dt * 0.15;
    jetU.uTime.value = t;
  };
}
function glowGlobe() {
  const tex = canvasTex(512, 256, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#9fd8ff"); g.addColorStop(0.5, "#3a8fd8"); g.addColorStop(1, "#1a4f9a");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#e9d38a";
    for (let i = 0; i < 22; i++) { x.beginPath(); x.ellipse(R() * W, 30 + R() * (H - 60), 14 + R() * 40, 8 + R() * 26, R() * 3, 0, 7); x.fill(); }
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 2;
    for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, (i * H) / 8); x.lineTo(W, (i * H) / 8); x.stroke(); }
  }).tex;
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.35, roughness: 0.15, metalness: 0 });
}

function pagoda(p) {
  // 万象阁：五层，逐层收分；中式攒尖顶，夜里每层窗亮
  const RED = "#a8362b", TEAL = "#2c6a66";
  p.cyl(4.7, 5.1, 0.8, "#d8cfbd", 0, 0, 0, { seg: 8, key: "marble" });
  let y = 0.8, w = 6.4;
  for (let i = 0; i < 5; i++) {
    const h = i === 0 ? 3.4 : 2.6;
    p.box(w, h, w, RED, 0, y, 0, { key: "plaster" });
    for (let s = 0; s < 4; s++) {
      const f = p.at(0, 0, 0, (s / 4) * TAU);
      windowUnit(f, w * 0.5, h * 0.5, 0, y + h * 0.22, w / 2 + 0.06, { frame: "#e8c77a", glow: "#ffcf7a", cols: 3, rows: 2, sill: null, key: "paint", depth: 0.12 });
    }
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.cyl(0.2, 0.22, h, "#7a2420", (cx * w) / 2, y, (cz * w) / 2, { seg: 10, key: "paint" });
    y += h;
    p.box(w + 0.6, 0.35, w + 0.6, "#d4a54e", 0, y - 0.05, 0, { key: "paint" });
    const ew = w + 2.6;
    const rg = chineseRoof(ew, ew, 1.5 + i * 0.1, { lift: 0.6, flare: 0.4, sag: 1.8, segS: 10, segT: 6 });
    p.put(rg, TEAL, 0, y + 0.2, 0, { key: "roof", keepUV: true });
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.sphere(0.2, "#ff8a5a", (cx * (ew / 2 + 0.3)) * 0.98, y + 0.45, (cz * (ew / 2 + 0.3)) * 0.98, { key: "lamp", w: 8, h: 6 });
    y += 0.45;
    w *= 0.8;
  }
  p.cyl(0.12, 0.2, 3.4, GOLD, 0, y, 0, { seg: 8, key: "metal" });
  for (let i = 0; i < 4; i++) p.sphere(0.32 - i * 0.05, GOLD, 0, y + 0.8 + i * 0.7, 0, { key: "metal", w: 12, h: 8 });
  p.sphere(0.3, "#fff0b0", 0, y + 3.6, 0, { key: "lamp", w: 10, h: 8 });
}
