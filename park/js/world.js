/*
 * 万象乐园 · 园区地形与公共设施
 * 地面铺装、湖与湖心阁、检票大门、浑天仪喷泉、主街商店、树、路灯、长椅、单轨轨道、外围绿篱。
 */
import * as THREE from "three";
import { Kit, U, TAU, DEG, rng, polar, canvasTex, drawSign, FONT_SERIF, FONT_SANS, radialTexture, rr, clamp } from "./util.js";
import { ATTRACTIONS, LAGOON_R, RAIL_R, FRONT_R, PARK_R, MONO_R, MONO_H, PLAZA, GATE_Z, TRAD } from "./data.js";

const R = rng(2024);
const DOOR_ANGLES = ATTRACTIONS.map((a) => a.a);
const nearDoor = (a, tol) => DOOR_ANGLES.some((d) => Math.abs(((a - d + 540) % 360) - 180) < tol);

/* ---------- 贴图 ---------- */
export function pavingTexture() {
  const { tex } = canvasTex(512, 512, (x, W) => {
    x.fillStyle = "#cfc6b8"; x.fillRect(0, 0, W, W);
    const rows = 8, h = W / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * h * 0.75, wBase = h * 1.5;
      for (let c = -1; c < W / wBase + 1; c++) {
        const v = 228 + Math.floor(R() * 22) - 11;
        x.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
        x.fillRect(c * wBase + off + 3, r * h + 3, wBase - 6, h - 6);
        x.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.03})`;
        for (let k = 0; k < 6; k++) x.fillRect(c * wBase + off + 3 + R() * (wBase - 12), r * h + 3 + R() * (h - 12), 2 + R() * 6, 2 + R() * 6);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
export function grassTexture() {
  const { tex } = canvasTex(256, 256, (x, W) => {
    x.fillStyle = "#7fb069"; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 2600; i++) {
      const g = 120 + Math.floor(R() * 70), rr2 = 90 + Math.floor(R() * 50);
      x.fillStyle = `rgba(${rr2},${g + 40},${60 + Math.floor(R() * 30)},${0.25 + R() * 0.35})`;
      x.fillRect(R() * W, R() * W, 1 + R() * 2.5, 2 + R() * 5);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ---------- 水面着色器（湖 / 喷泉池共用） ---------- */
const waterVert = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const waterFrag = /* glsl */ `
uniform float uTime, uNight, uRadius, uScale;
uniform vec3 uDeep, uShallow, uTop, uHor, uSunDir, uSunCol, uFog;
uniform vec2 uFogR, uCenter;
varying vec3 vW;
void main() {
  vec2 p = vW.xz * uScale;
  float t = uTime;
  vec2 g = vec2(0.0);
  g += vec2(0.9, 0.4) * cos(dot(p, vec2(0.9, 0.4)) * 0.55 + t * 1.3);
  g += vec2(-0.3, 1.0) * cos(dot(p, vec2(-0.3, 1.0)) * 0.83 + t * 1.7) * 0.7;
  g += vec2(0.7, -0.7) * cos(dot(p, vec2(0.7, -0.7)) * 1.9 + t * 2.3) * 0.4;
  g += vec2(-0.8, -0.2) * cos(dot(p, vec2(-0.8, -0.2)) * 3.3 + t * 3.1) * 0.25;
  g += vec2(0.2, -0.9) * cos(dot(p, vec2(0.2, -0.9)) * 5.1 + t * 4.0) * 0.15;
  vec3 n = normalize(vec3(-g.x * 0.08, 1.0, -g.y * 0.08));
  vec3 v = normalize(cameraPosition - vW);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 r = reflect(-v, n);
  vec3 sky = mix(uHor, uTop, pow(clamp(r.y, 0.0, 1.0), 0.6));
  float edge = clamp(length(vW.xz - uCenter) / max(uRadius, 0.001), 0.0, 1.0);
  vec3 body = mix(uDeep, uShallow, smoothstep(0.55, 1.0, edge));
  vec3 col = mix(body, sky * 0.8 + body * 0.25, clamp(fres * 0.75 + 0.08, 0.0, 0.85));
  // 细碎的浪花高光
  float crest = smoothstep(1.25, 1.9, abs(g.x) + abs(g.y));
  col += vec3(0.9, 0.97, 1.0) * crest * 0.06 * (1.0 - uNight * 0.6);
  float s = pow(max(dot(r, uSunDir), 0.0), 220.0);
  col += uSunCol * s * 2.5 * (1.0 - uNight * 0.7);
  float glint = pow(max(dot(r, uSunDir), 0.0), 18.0) * 0.12 * (1.0 - uNight);
  col += uSunCol * glint;
  float d = length(cameraPosition - vW);
  col = mix(col, uFog, smoothstep(uFogR.x, uFogR.y, d));
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function waterShared() {
  return {
    uTime: { value: 0 }, uNight: { value: 0 },
    uDeep: { value: new THREE.Color("#0b6a86") }, uShallow: { value: new THREE.Color("#2fb8b0") },
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(80, 500) },
  };
}
export function waterMaterial(shared, cx, cz, radius, scale = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uCenter: { value: new THREE.Vector2(cx, cz) }, uRadius: { value: radius }, uScale: { value: scale } },
    vertexShader: waterVert, fragmentShader: waterFrag,
  });
}

/* ---------- 树 ---------- */
const TREE_GREENS = ["#4f9a4a", "#5fae54", "#3f8a4e", "#6db35a", "#78b860"];
export function tree(k, x, z, type, s = 1, collide = false) {
  const t = k.at(x, 0, z, R() * TAU, s);
  const g = TREE_GREENS[Math.floor(R() * TREE_GREENS.length)];
  if (type === 0) { // 圆冠
    t.cyl(0.16, 0.26, 2.4, "#7a5434", 0, 0, 0, { seg: 6 });
    t.ico(1.7, g, 0, 3.4, 0, { sym: 0.85 });
    t.ico(1.15, lighten(g, 0.12), 0.7, 4.2, 0.3, { sym: 0.9 });
    t.ico(1.0, lighten(g, -0.08), -0.8, 3.0, -0.4);
  } else if (type === 1) { // 松
    t.cyl(0.14, 0.22, 1.4, "#6a4a30", 0, 0, 0, { seg: 6 });
    const c = "#2f6e4a";
    t.cone(1.9, 2.4, c, 0, 1.0, 0, { seg: 7, key: "flat" });
    t.cone(1.45, 2.1, lighten(c, 0.06), 0, 2.4, 0, { seg: 7, key: "flat" });
    t.cone(0.95, 1.8, lighten(c, 0.12), 0, 3.7, 0, { seg: 7, key: "flat" });
  } else if (type === 2) { // 樱
    t.cyl(0.15, 0.24, 2.2, "#6b4436", 0, 0, 0, { seg: 6 });
    const p = ["#f4b6c8", "#f7c6d4", "#eda3bb"][Math.floor(R() * 3)];
    t.ico(1.6, p, 0, 3.2, 0, { sym: 0.8 });
    t.ico(1.1, lighten(p, 0.06), 0.8, 3.8, 0.2, { sym: 0.85 });
    t.ico(0.9, lighten(p, -0.05), -0.7, 3.6, -0.5);
  } else { // 高杨
    t.cyl(0.13, 0.2, 2.0, "#7a5a3a", 0, 0, 0, { seg: 6 });
    t.ico(1.2, g, 0, 4.2, 0, { sym: 2.4, detail: 0 });
  }
  if (collide) k.colCircle(0.45 * s, x, z);
}
function lighten(hex, a) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, clamp(hsl.l + a, 0, 1)); return "#" + c.getHexString(); }

/* ---------- 路灯 / 长椅 ---------- */
export function lamp(k, x, z, lamps, ry = 0) {
  const l = k.at(x, 0, z, ry);
  l.cyl(0.11, 0.16, 0.5, "#24343a", 0, 0, 0, { seg: 8 });
  l.cyl(0.06, 0.08, 4.0, "#2c4046", 0, 0.5, 0, { seg: 6 });
  l.box(1.5, 0.08, 0.08, "#2c4046", 0, 4.2, 0);
  for (const sx of [-0.7, 0.7]) {
    l.cyl(0.18, 0.12, 0.12, "#2c4046", sx, 4.05, 0, { seg: 6 });
    l.sphere(0.24, "#ffd9a0", sx, 3.82, 0, { key: "lamp", w: 8, h: 6 });
  }
  l.sphere(0.1, "#c9a45a", 0, 4.6, 0, { w: 6, h: 4, key: "metal" });
  k.colCircle(0.22, x, z);
  const w = k.world(x, 0, z);
  lamps.push(w);
}
export function bench(k, x, z, ry) {
  const b = k.at(x, 0, z, ry);
  for (const sx of [-0.8, 0.8]) b.box(0.08, 0.45, 0.5, "#2a3335", sx, 0, 0);
  for (let i = 0; i < 4; i++) b.box(1.9, 0.05, 0.11, "#a8743e", 0, 0.45, -0.18 + i * 0.12);
  for (let i = 0; i < 3; i++) b.box(1.9, 0.1, 0.04, "#a8743e", 0, 0.62 + i * 0.13, -0.27, { rx: -0.15 });
  k.colBox(1.9, 0.6, x, z, ry);
}

/* ======================================================= */
export function buildWorld(ctx, mats) {
  const k = new Kit(ctx);
  const lamps = [];
  const anim = []; // 每帧更新
  const scene = ctx.scene;

  /* ---------- 草地 ---------- */
  const grassTex = grassTexture();
    // 草地是一个中间挖掉湖的大圆环（细分过，远处的大三角形深度插值不会出错）
  const gGeo = new THREE.RingGeometry(LAGOON_R + 0.3, 900, 96, 28).rotateX(-Math.PI / 2);
  { const p = gGeo.attributes.position, uv = gGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 8, p.getZ(i) / 8); }
  const ground = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ map: grassTex, color: "#b9d99a", roughness: 1 }));
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  scene.add(ground);

  /* ---------- 铺装（世界坐标贴图，颜色靠顶点色区分区域） ---------- */
  const ring = (r0, r1, color, y, a0 = 0, a1 = TAU, seg = 128) => {
    const g = new THREE.RingGeometry(r0, r1, seg, 1, a0, a1 - a0).rotateX(-Math.PI / 2);
    k.put(g, color, 0, y, 0, { key: "pave" });
  };
  const flat = (w, d, color, x, z, y = 0.02, ry = 0) => k.put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), color, x, y, z, { key: "pave", ry });
  ring(RAIL_R - 0.4, FRONT_R + 2, "#ead9bd", 0.02);
  ring(RAIL_R - 0.4, RAIL_R + 1.6, "#bfa684", 0.03);
  ring(MONO_R - 1.1, MONO_R + 1.1, "#d8c4a4", 0.03);
  flat(30, 50, "#e6c3a0", 0, 82);          // 主街
  flat(5, 50, "#cf9a76", 0, 82, 0.03);     // 主街中线
  const plaza = new THREE.CircleGeometry(PLAZA.r + 1, 72).rotateX(-Math.PI / 2);
  k.put(plaza, "#ecdcc2", PLAZA.x, 0.025, PLAZA.z, { key: "pave" });
  for (const [r0, r1, c] of [[9.5, 10.6, "#c08a64"], [16, 16.6, "#c9a27a"], [23, 24.6, "#c08a64"]]) {
    const g = new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2);
    k.put(g, c, PLAZA.x, 0.035, PLAZA.z, { key: "pave" });
  }
  // 广场放射纹
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    flat(0.5, 6.4, "#d2ad86", PLAZA.x + Math.sin(a) * 13.3, PLAZA.z + Math.cos(a) * 13.3, 0.034, a);
  }
  flat(56, 34, "#d9cdbb", 0, GATE_Z + 14);   // 门外广场
  for (const a of ATTRACTIONS) {               // 各景点门前的铺装
    const [x, z] = polar(a.a, FRONT_R + 1.5);
    flat(a.foot[0] * 0.8, 9, new THREE.Color(a.color).lerp(new THREE.Color("#efe4d2"), 0.72), x, z, 0.03, a.a * DEG);
  }

  /* ---------- 湖 ---------- */
  const water = waterShared();
  ctx.water = water;
  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAGOON_R + 0.4, 96).rotateX(-Math.PI / 2), waterMaterial(water, 0, 0, LAGOON_R, 1));
  lake.position.y = -0.45;
  lake.matrixAutoUpdate = false; lake.updateMatrix();
  scene.add(lake);
  // 湖岸石壁 + 压顶
  const lathe = new THREE.LatheGeometry([
    new THREE.Vector2(LAGOON_R + 0.2, -1.4), new THREE.Vector2(LAGOON_R + 0.2, 0.18), new THREE.Vector2(RAIL_R - 0.2, 0.18), new THREE.Vector2(RAIL_R - 0.2, 0.02),
  ], 96);
  k.put(lathe, "#cdbfa6", 0, 0, 0, { key: "std2" });
  // 栏杆（栈桥处留口）
  const PIER_A = 172;
  railArc(k, RAIL_R - 0.5, 0, PIER_A - 3.2);
  railArc(k, RAIL_R - 0.5, PIER_A + 3.2, 360);

  // 湖心岛 + 万象阁
  const island = k.at(0, 0, 0);
  island.cyl(8.4, 9.6, 1.2, "#8f8a7a", 0, -1.0, 0, { seg: 11, key: "flat" });
  island.cyl(7.6, 8.4, 0.5, "#6aa35a", 0, 0.2, 0, { seg: 11, key: "flat" });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; tree(island, Math.sin(a) * 6.2, Math.cos(a) * 6.2, i % 3 === 0 ? 2 : 1, 0.75); }
  for (let i = 0; i < 14; i++) { const a = R() * TAU; island.ico(0.5 + R() * 0.7, "#9a9486", Math.sin(a) * 8.6, 0.0, Math.cos(a) * 8.6, { sym: 0.6 }); }
  pagoda(island.at(0, 0.7, 0));

  /* ---------- 检票大门 ---------- */
  gate(k.at(0, 0, GATE_Z), ctx);

  /* ---------- 入口广场：浑天仪喷泉 ---------- */
  anim.push(fountain(k.at(PLAZA.x, 0, PLAZA.z), ctx, mats, water));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const [x, z] = [PLAZA.x + Math.sin(a) * 18.5, PLAZA.z + Math.cos(a) * 18.5];
    if (Math.abs(x) < 6 && z < PLAZA.z) continue;
    if (i % 2) lamp(k, x, z, lamps); else bench(k, x, z, a + Math.PI);
  }
  // 广场花坛
  for (const sx of [-1, 1]) {
    flowerBed(k, sx * 19, GATE_Z - 8, 6, 3, ctx);
    tree(k, sx * 21.5, GATE_Z - 3, 2, 1.0, true);
    tree(k, sx * 22, 100, 0, 1.05, true);
  }

  /* ---------- 主街两侧商店 ---------- */
  const SHOPS = [
    ["万象商店", "SOUVENIRS", "#f2c7a5", "#c0563f"], ["糖画", "SUGAR ART", "#a8d5c9", "#2f7f73"],
    ["星尘茶饮", "TEA HOUSE", "#f4e1a1", "#c2892d"], ["照相馆", "PHOTO", "#d9b9d6", "#7b4a8c"],
    ["纪念品", "GIFTS", "#bcd3ef", "#3d63a8"], ["冰淇淋", "ICE CREAM", "#f7c4c9", "#c4475a"],
    ["书签铺", "BOOKMARKS", "#d7e3b1", "#5f7f2d"], ["气球屋", "BALLOONS", "#f3cf9c", "#d06a2c"],
  ];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, j = i % 4;
    const z = 68 + j * 9.6;
    const [name, en, wall, trim] = SHOPS[i];
    shop(k.at(side * 21.5, 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2), 9, 8, 6.6 + ((i * 7) % 3) * 0.9, wall, trim, name, en);
  }
  for (const sx of [-1, 1]) {
    for (let z = 62; z <= 98; z += 9) lamp(k, sx * 12.5, z, lamps);
    for (let z = 66.5; z <= 98; z += 9) { tree(k, sx * 14.2, z, 0, 0.9, true); }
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
  // 景点之间的树丛
  for (let i = 0; i < ATTRACTIONS.length; i++) {
    const a0 = ATTRACTIONS[i].a, a1 = i + 1 < ATTRACTIONS.length ? ATTRACTIONS[i + 1].a : 360 + ATTRACTIONS[0].a;
    const mid = (a0 + a1) / 2;
    for (let j = 0; j < 9; j++) {
      const a = mid + (R() - 0.5) * (a1 - a0) * 0.35, r = 63 + R() * 18;
      if ((a % 360) < 16 || (a % 360) > 344) continue;
      const [x, z] = polar(a, r);
      tree(k, x, z, j % 4 === 0 ? 2 : j % 3 === 0 ? 1 : 0, 0.9 + R() * 0.5, true);
    }
  }
  // 外围：绿篱 + 树林
  for (let a = 0; a < 360; a += 2) {
    if (a < 12 || a > 348) continue;
    const [x, z] = polar(a + 1, PARK_R + 1);
    k.box(3.2, 2.2, 1.4, "#3f7a45", x, 0, z, { ry: (a + 1) * DEG, key: "flat" });
  }
  for (let i = 0; i < 170; i++) {
    const a = R() * 360, r = PARK_R + 6 + R() * 50;
    const [x, z] = polar(a, r);
    if (Math.abs(x) < 34 && z > 60) continue;
    tree(k, x, z, R() < 0.45 ? 1 : R() < 0.2 ? 3 : 0, 1.1 + R() * 0.8);
  }
  for (let i = 0; i < 40; i++) { // 大门外两侧
    const sx = R() < 0.5 ? -1 : 1, x = sx * (30 + R() * 30), z = 100 + R() * 80;
    tree(k, x, z, R() < 0.5 ? 1 : 0, 1.1 + R() * 0.6);
  }
  // 主街两侧外围的围墙
  for (const sx of [-1, 1]) {
    k.box(1.2, 2.4, 70, "#b78f6e", sx * 32, 0, 96);
    k.colBox(1.2, 70, sx * 32, 96);
  }

  /* ---------- 单轨轨道 ---------- */
  const segA = 3;
  for (let a = 0; a < 360; a += segA) {
    const [x, z] = polar(a + segA / 2, MONO_R);
    const len = 2 * MONO_R * Math.sin((segA / 2) * DEG) * 1.03;
    k.box(1.0, 1.05, len, "#e4e8ee", x, MONO_H - 1.05, z, { ry: (a + segA / 2) * DEG + Math.PI / 2 });
    k.box(1.12, 0.14, len, "#4bb3c4", x, MONO_H - 1.18, z, { ry: (a + segA / 2) * DEG + Math.PI / 2 });
  }
  for (let a = 6; a < 360; a += 12) {
    if (nearDoor(a, 5) || Math.abs(a - PIER_A) < 4) continue;
    const [x, z] = polar(a, MONO_R);
    const p = k.at(x, 0, z, a * DEG);
    p.cyl(0.42, 0.55, MONO_H - 1.6, "#d9dde4", 0, 0, 0, { seg: 10 });
    p.box(2.0, 0.55, 1.2, "#cfd5de", 0, MONO_H - 1.75, 0);
    p.cyl(0.7, 0.7, 0.3, "#9aa4b0", 0, 0, 0, { seg: 10 });
    k.colCircle(0.6, x, z);
  }

  /* ---------- 小吃摊 ---------- */
  stall(k, 230, 54, "糖葫芦", "#c8323a", "#fff3e0", ctx);
  stall(k, 296, 54, "爆米花", "#e0a020", "#fff", ctx);
  stall(k, 132, 54, "棉花糖", "#e58fb6", "#fff", ctx);
  stall(k, 98, 54.5, "烤肠", "#d86a3a", "#fff6e6", ctx);
  // 栈桥（伸进湖里，可以走上去）
  pier(k, PIER_A);

  return { lamps, anim, lake };
}

/* ---------- 部件 ---------- */
function railArc(k, r, a0, a1) {
  const arc = (a1 - a0) * DEG;
  for (const y of [0.62, 1.05]) {
    const g = new THREE.TorusGeometry(r, y > 1 ? 0.05 : 0.035, 4, Math.max(8, Math.round((a1 - a0) / 2)), arc).rotateX(-Math.PI / 2).rotateY((a0 - 90) * DEG);
    k.put(g, "#2b4b53", 0, y, 0, { key: "metal" });
  }
  for (let a = a0 + 1.5; a < a1; a += 3) {
    const [x, z] = polar(a, r);
    k.box(0.07, 1.05, 0.07, "#2b4b53", x, 0.15, z);
  }
}

function pier(k, aDeg) {
  const [x0, z0] = polar(aDeg, RAIL_R - 0.6);
  const p = k.at(x0, 0, z0, aDeg * DEG + Math.PI); // 局部 +z 指向湖心
  const L = 12.5;
  p.box(3.2, 0.22, L, "#9a6e45", 0, 0.0, L / 2 - 0.4);
  for (let i = 0; i < 14; i++) p.box(3.25, 0.03, 0.06, "#6e4c30", 0, 0.22, i * 0.9);
  for (let i = 0; i <= 4; i++) for (const sx of [-1.55, 1.55]) {
    p.cyl(0.13, 0.13, 2.6, "#5a3e28", sx, -1.6, i * (L / 4) - 0.3, { seg: 6 });
  }
  for (const sx of [-1.55, 1.55]) {
    p.box(0.08, 0.05, L - 0.6, "#5a3e28", sx, 1.0, L / 2);
    for (let i = 0; i < 6; i++) p.box(0.07, 0.8, 0.07, "#5a3e28", sx, 0.22, 0.8 + i * (L - 1.2) / 5);
  }
  // 系船桩
  for (const sx of [-1.2, 1.2]) p.cyl(0.14, 0.18, 0.5, "#333", sx, 0.22, L - 0.8, { seg: 8 });
  p.walkBox(2.6, L + 0.8, 0, L / 2 - 0.2);
}

function flowerBed(k, x, z, w, d, ctx) {
  const f = k.at(x, 0, z);
  f.box(w + 0.3, 0.38, d + 0.3, "#b8a88e", 0, 0, 0);
  f.box(w, 0.42, d, "#5a3f2c", 0, 0, 0);
  const cols = ["#ff6b8a", "#ffd34d", "#ffffff", "#b388ff", "#ff8c42", "#ff4d6d"];
  for (let i = 0; i < w * d * 2.2; i++) {
    const c = cols[Math.floor(R() * cols.length)];
    f.sphere(0.14 + R() * 0.08, c, (R() - 0.5) * (w - 0.3), 0.55 + R() * 0.15, (R() - 0.5) * (d - 0.3), { w: 5, h: 4 });
  }
  for (let i = 0; i < w * d; i++) f.ico(0.22, "#4f8f40", (R() - 0.5) * (w - 0.3), 0.45, (R() - 0.5) * (d - 0.3), { sym: 0.6 });
  k.colBox(w + 0.3, d + 0.3, x, z);
}

function stall(k, aDeg, r, name, c1, c2, ctx) {
  const [x, z] = polar(aDeg, r);
  const s = k.at(x, 0, z, aDeg * DEG + Math.PI);
  s.box(2.6, 1.0, 1.4, c1, 0, 0.3, 0);
  s.box(2.7, 0.08, 1.5, "#f6efe4", 0, 1.3, 0);
  for (const [sx, sz] of [[-1.1, -0.55], [1.1, -0.55]]) s.cyl(0.28, 0.28, 0.12, "#333", sx, 0.28, sz, { seg: 10, rx: Math.PI / 2 });
  s.cyl(0.04, 0.04, 2.4, "#ddd", 0, 1.3, 0, { seg: 5 });
  // 条纹伞
  for (let i = 0; i < 8; i++) s.cone(1.9, 0.8, i % 2 ? c1 : c2, 0, 3.0, 0, { seg: 8, theta: TAU / 8, ry: (i / 8) * TAU, key: "std2" });
  s.box(2.2, 0.08, 0.08, "#ddd", 0, 2.1, 0.75);
  s.sign(2.4, 0.6, (x2, W, H) => drawSign(x2, W, H, { bg: c2, fg: c1, accent: c1, title: name, titleSize: 0.62, font: FONT_SANS, radius: 0.3 }), 0, 1.75, 0.76, { px: 256, glow: 1.2 });
  // 摊上的货品
  for (let i = 0; i < 6; i++) s.sphere(0.12, i % 2 ? "#ff5a5a" : "#ffd166", -0.9 + i * 0.36, 1.48, 0.2, { w: 6, h: 4 });
  k.colBox(2.8, 1.6, x, z, aDeg * DEG);
}

function shop(k, w, d, h, wall, trim, name, en) {
  k.box(w, h, d, wall, 0, 0, -d / 2);
  k.box(w + 0.4, 0.35, d + 0.3, trim, 0, h, -d / 2);
  for (let i = 0; i < Math.floor(w / 1.2); i++) k.box(0.6, 0.5, 0.3, trim, -w / 2 + 0.6 + i * 1.2, h + 0.35, 0.0);
  k.box(w, 0.6, 0.2, "#6b5a4a", 0, 0, 0.05); // 勒脚
  k.box(w - 3.4, 2.3, 0.12, "#e9b678", 1.0, 0.7, 0.02, { key: "win" }); // 橱窗
  k.box(1.5, 2.6, 0.12, "#ffd38a", -w / 2 + 1.5, 0.0, 0.02, { key: "win" }); // 门
  k.box(1.8, 0.2, 0.3, trim, -w / 2 + 1.5, 2.6, 0.1);
  for (let i = 0; i < 3; i++) { // 二楼窗
    const x = -w / 2 + 1.8 + i * ((w - 3.6) / 2);
    k.box(1.1, 1.4, 0.12, "#ffe7b8", x, h - 2.4, 0.02, { key: "win" });
    k.box(1.4, 0.15, 0.35, trim, x, h - 2.55, 0.1);
  }
  // 条纹遮阳篷
  const n = 9, sw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) k.box(sw, 0.06, 1.9, i % 2 ? "#fbf4e6" : trim, -w / 2 + 0.2 + sw / 2 + i * sw, 3.15, 0.95, { rx: 0.38 });
  k.sign(w * 0.7, 1.05, (x, W, H) => drawSign(x, W, H, { bg: "#fbf4e6", fg: trim, accent: trim, title: name, sub: en, font: FONT_SERIF, titleSize: 0.48, subSize: 0.16 }), 0, 4.55, 0.14, { px: 512 });
  k.colBox(w, d, 0, -d / 2);
}

function gate(g, ctx) {
  // 两座主塔
  for (const sx of [-1, 1]) {
    const t = g.at(sx * 9.6, 0, 0);
    t.box(3.6, 0.8, 3.6, "#d6cbb6", 0, 0, 0);
    t.box(3.0, 11.2, 3.0, "#c8423a", 0, 0.8, 0);
    for (const y of [3.2, 7.6]) t.box(3.2, 0.35, 3.2, "#e3b866", 0, y, 0, { key: "metal" });
    t.box(3.6, 0.5, 3.6, "#e3b866", 0, 12, 0, { key: "metal" });
    t.cone(2.9, 2.6, "#2b6b6b", 0, 12.5, 0, { seg: 4, ry: Math.PI / 4, key: "flat" });
    t.sphere(0.4, "#e3b866", 0, 15.4, 0, { key: "metal" });
    for (const sz of [-1.52, 1.52]) for (let i = 0; i < 3; i++) t.box(0.5, 0.9, 0.06, "#ffe2a0", (i - 1) * 0.85, 9.2, sz, { key: "win" });
    g.colBox(3.6, 3.6, sx * 9.6, 0);
  }
  // 拱
  const arch = new THREE.TorusGeometry(9.6, 0.42, 8, 40, Math.PI);
  g.put(arch, "#e3b866", 0, 8.6, 0, { key: "metal", sy: 0.5 });
  g.put(arch, "#e3b866", 0, 8.6, 0, { key: "metal", sy: 0.5, sx: 0.98, sz: 1 });
  g.box(19.2, 0.6, 1.4, "#c8423a", 0, 8.4, 0);
  g.box(19.6, 0.2, 1.6, "#e3b866", 0, 9.0, 0, { key: "metal" });
  // 招牌（两面）
  g.box(11.4, 3.0, 0.4, "#1d2a44", 0, 9.4, 0);
  g.sign(11, 2.7, (x, W, H) => {
    drawSign(x, W, H, { bg: "#1d2a44", fg: "#ffe6b0", accent: "#e3b866", title: "万象乐园", sub: "WANXIANG  PARK", titleSize: 0.52, subSize: 0.15, glow: 18 });
  }, 0, 10.75, 0.21, { px: 1024, glow: 1.4 });
  g.sign(11, 2.7, (x, W, H) => {
    drawSign(x, W, H, { bg: "#1d2a44", fg: "#ffe6b0", accent: "#e3b866", title: "欢迎再来", sub: "SEE YOU AGAIN", titleSize: 0.5, subSize: 0.15, glow: 18 });
  }, 0, 10.75, -0.21, { px: 1024, ry: Math.PI, glow: 1.4 });
  // 拱顶的星
  g.sphere(0.7, "#ffe6a0", 0, 13.7, 0, { key: "lamp", w: 10, h: 8 });
  // 闸机：7 根立柱，6 条通道
  for (let i = 0; i < 7; i++) {
    const x = -6.6 + i * 2.2;
    g.box(0.36, 1.05, 1.5, "#d7dde4", x, 0, 0);
    g.box(0.38, 0.06, 1.52, "#4bb3c4", x, 1.05, 0, { key: "neon" });
    g.box(0.3, 0.12, 0.12, "#7affc0", x, 1.12, 0.6, { key: "neon" });
    if (i < 6) g.box(0.5, 0.5, 0.04, "#bfe8ff", x + 0.5, 0.45, 0, { key: "glass" });
    g.colBox(0.4, 1.6, x, 0);
  }
  // 两侧围墙 + 售票亭
  for (const sx of [-1, 1]) {
    g.box(14, 2.6, 0.8, "#e7d8bf", sx * 18.4, 0, 0);
    g.box(14.2, 0.3, 1.0, "#c8423a", sx * 18.4, 2.6, 0);
    for (let i = 0; i < 6; i++) g.box(0.5, 0.6, 0.5, "#c8423a", sx * (12 + i * 2.6), 2.9, 0);
    g.colBox(14, 0.8, sx * 18.4, 0);
    const b = g.at(sx * 14.8, 0, 4.2);
    b.box(4, 3.0, 2.8, "#f4ead8", 0, 0, 0);
    b.box(4.6, 0.3, 3.4, "#c8423a", 0, 3.0, 0);
    b.prism(4.6, 1.2, 3.4, "#2b6b6b", 0, 3.3, 0, { key: "flat" });
    b.box(2.8, 1.2, 0.08, "#ffe7b8", 0, 1.2, 1.42, { key: "win" });
    b.sign(2.2, 0.55, (x, W, H) => drawSign(x, W, H, { bg: "#c8423a", fg: "#fff3d6", accent: "#ffe6a0", title: sx < 0 ? "售票处" : "年卡中心", titleSize: 0.6, font: FONT_SANS }), 0, 2.65, 1.45, { px: 256 });
    g.colBox(4, 2.8, sx * 14.8, 4.2);
  }
  // 门外迎宾旗杆
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = sx * (8 + i * 6), z = 13;
    g.cyl(0.07, 0.09, 8, "#e9ecef", x, 0, z, { seg: 6 });
    g.sphere(0.14, "#e3b866", x, 8.1, z, { key: "metal", w: 6, h: 4 });
    ctx.flags.push({ p: g.world(x + 0.05, 7.8, z), ry: sx < 0 ? Math.PI : 0, color: ["#ff461f", "#ffb61e", "#177cb0", "#16a951", "#9d2933", "#6b9fc2"][i * 2 + (sx > 0 ? 1 : 0)], w: 2.2, h: 1.3 });
    g.colCircle(0.2, x, z);
  }
}

function fountain(f, ctx, mats, water) {
  // 水池
  const rim = new THREE.LatheGeometry([new THREE.Vector2(7.0, 0.1), new THREE.Vector2(7.0, 0.75), new THREE.Vector2(7.7, 0.75), new THREE.Vector2(7.9, 0.0)], 64);
  f.put(rim, "#ddd2bd", 0, 0, 0, { key: "std2" });
  f.cyl(7.0, 7.0, 0.1, "#2d6f78", 0, 0, 0, { seg: 48 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(7.05, 64).rotateX(-Math.PI / 2), waterMaterial(water, PLAZA.x, PLAZA.z, 7, 2.2));
  pool.position.copy(f.world(0, 0.5, 0));
  pool.matrixAutoUpdate = false; pool.updateMatrix();
  ctx.scene.add(pool);
  // 台座
  f.cyl(2.3, 2.6, 0.9, "#cfc3ab", 0, 0, 0, { seg: 16 });
  f.cyl(1.5, 1.9, 1.0, "#bfb196", 0, 0.9, 0, { seg: 16 });
  f.cyl(0.55, 0.75, 2.8, "#8a5a2b", 0, 1.9, 0, { seg: 12, key: "metal" });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    f.box(0.22, 3.6, 0.22, "#8a5a2b", Math.sin(a) * 1.4, 1.9, Math.cos(a) * 1.4, { key: "metal", rx: Math.cos(a) * -0.28, rz: Math.sin(a) * 0.28 });
  }
  f.colCircle(7.9, 0, 0);
  // 浑天仪（可动，单独的网格）
  const bronze = mats.metal;
  const root = new THREE.Group();
  root.position.copy(f.world(0, 7.6, 0));
  ctx.scene.add(root);
  const ring = (r, tube, color = "#b07a3a") => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 56), bronze.clone());
    m.material.vertexColors = false; m.material.color.set(color);
    m.castShadow = true;
    return m;
  };
  const meridian = ring(3.6, 0.16);
  root.add(meridian);
  const horizon = ring(3.85, 0.2, "#c9923f");
  horizon.rotation.x = Math.PI / 2;
  root.add(horizon);
  // 地平环上的刻度
  const tickGeo = new THREE.BoxGeometry(0.08, 0.1, 0.5);
  const ticks = new THREE.InstancedMesh(tickGeo, horizon.material, 24);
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
  const eq = ring(3.05, 0.13, "#d4a24f");
  eq.rotation.x = Math.PI / 2;
  spin.add(eq);
  const ecl = ring(2.75, 0.11, "#e0b45a");
  ecl.rotation.x = Math.PI / 2 + 0.41;
  spin.add(ecl);
  const inner = ring(2.4, 0.1, "#a8743a");
  spin.add(inner);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 8.2, 8), horizon.material);
  spin.add(axis);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 16), glowGlobe());
  spin.add(globe);
  // 支撑的四条龙柱简化为弧形托臂
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 6, 16, Math.PI / 2), horizon.material);
    arm.rotation.y = (i / 4) * TAU + Math.PI / 4;
    arm.position.y = -3.6;
    arm.position.x = Math.sin(arm.rotation.y) * 0.0;
    root.add(arm);
  }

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
        gl_FragColor = vec4(vec3(0.86, 0.95, 1.0) * uBright, (0.25 - d) * 3.2 * vA);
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
  const tex = canvasTex(256, 128, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#9fd8ff"); g.addColorStop(0.5, "#3a8fd8"); g.addColorStop(1, "#1a4f9a");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#e9d38a";
    for (let i = 0; i < 18; i++) { x.beginPath(); x.ellipse(R() * W, 20 + R() * (H - 40), 8 + R() * 22, 5 + R() * 14, R() * 3, 0, 7); x.fill(); }
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 1;
    for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, (i * H) / 8); x.lineTo(W, (i * H) / 8); x.stroke(); }
  }).tex;
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  m.userData.glowMap = true;
  return m;
}

function pagoda(p) {
  // 万象阁：五层，逐层收分；夜里每层窗亮
  p.cyl(4.6, 5.0, 0.8, "#d8cfbd", 0, 0, 0, { seg: 8 });
  let y = 0.8, w = 6.4;
  for (let i = 0; i < 5; i++) {
    const h = i === 0 ? 3.4 : 2.6;
    p.box(w, h, w, "#b8362c", 0, y, 0);
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU;
      const fx = Math.sin(a) * (w / 2 + 0.02), fz = Math.cos(a) * (w / 2 + 0.02);
      p.box(w * 0.55, h * 0.55, 0.08, "#ffcf7a", fx, y + h * 0.22, fz, { ry: a, key: "win" });
    }
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(0.35, h, 0.35, "#7a2420", (cx * w) / 2, y, (cz * w) / 2);
    y += h;
    // 屋檐：扁四棱锥 + 角上翘
    const ew = w + 2.6;
    p.box(ew * 0.82, 0.3, ew * 0.82, "#e3b866", 0, y, 0, { key: "metal" });
    p.cone(ew * 0.72, 1.3, "#2f5b57", 0, y + 0.2, 0, { seg: 4, ry: Math.PI / 4, key: "flat" });
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      p.box(0.25, 0.25, 1.4, "#e3b866", (cx * ew) / 2 * 0.92, y + 0.25, (cz * ew) / 2 * 0.92, { ry: Math.atan2(cx, cz), rx: -0.6, key: "metal" });
      p.sphere(0.22, "#ff8a5a", (cx * ew) / 2 * 0.86, y - 0.4, (cz * ew) / 2 * 0.86, { key: "lamp", w: 6, h: 5 });
    }
    y += 0.9;
    w *= 0.8;
  }
  p.cyl(0.12, 0.2, 3.4, "#e3b866", 0, y, 0, { seg: 6, key: "metal" });
  for (let i = 0; i < 4; i++) p.sphere(0.32 - i * 0.05, "#e3b866", 0, y + 0.8 + i * 0.7, 0, { key: "metal", w: 8, h: 6 });
  p.sphere(0.3, "#fff0b0", 0, y + 3.6, 0, { key: "lamp", w: 8, h: 6 });
}
