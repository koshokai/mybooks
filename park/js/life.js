/*
 * 万象乐园 · 会动的东西
 * 单轨列车、人群（实例化低模小人）、气球、旗子、染坊布条、锦鲤花车、游船、水族馆里的鱼、
 * 跑马灯、灯塔光束、塔吊、夜间烟花、路灯地面光晕、景点门口的光圈。
 */
import * as THREE from "three";
import { Batcher, Kit, TAU, DEG, rng, polar, clamp, radialTexture, wavyMaterial } from "./util.js";
import { MONO_R, MONO_H, PLAZA, GATE_Z, TRAD } from "./data.js";

const R = rng(99);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

function buildGroup(mats, fn) {
  const ctx = { batch: new Batcher(), cols: { boxes: [], circles: [], walk: [] }, signs: new THREE.Group(), redraws: [] };
  const k = new Kit(ctx);
  fn(k, ctx);
  const g = new THREE.Group();
  ctx.batch.build(mats, g);
  g.add(ctx.signs);
  g.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.castShadow = false; } });
  return g;
}

export function createLife(scene, mats, ctx, opts) {
  const updaters = [];
  const nightUpd = [];
  const mobile = opts.mobile;

  /* ---------- 单轨列车 ---------- */
  const CAR_L = 5.4, NCAR = 3;
  const cars = [];
  for (let i = 0; i < NCAR; i++) {
    const lead = i === 0, tail = i === NCAR - 1;
    const g = buildGroup(mats, (k) => {
      k.box(2.5, 2.3, CAR_L, "#f4f5f7", 0, 0, 0 - CAR_L / 2, { key: "paint", bevel: 0.18 });
      k.box(2.54, 0.3, CAR_L + 0.02, "#1f9aab", 0, 0.45, -CAR_L / 2, { key: "paint", bevel: 0.05 });
      k.box(2.56, 0.12, CAR_L + 0.02, "#ff8a5a", 0, 0.8, -CAR_L / 2, { key: "paint", bevel: false });
      k.box(2.56, 0.85, CAR_L - 1.0, "#ffe2a8", 0, 1.05, -CAR_L / 2, { key: "win" });
      for (let i = 0; i < 5; i++) k.box(2.58, 0.85, 0.08, "#f4f5f7", 0, 1.05, -0.6 - i * (CAR_L - 1.2) / 4, { key: "paint", bevel: false });
      k.box(2.2, 0.25, CAR_L - 0.4, "#dfe4ea", 0, 2.3, -CAR_L / 2, { key: "paint", bevel: 0.08 });
      k.box(1.25, 0.9, CAR_L - 0.6, "#5d6873", 0, -0.75, -CAR_L / 2, { key: "metal" });
      if (lead || tail) {
        const z = lead ? CAR_L / 2 : -CAR_L / 2;
        k.sphere(1.25, "#f4f5f7", 0, 1.15, z - CAR_L / 2, { sxm: 1, sym: 0.92, szm: 1.6, w: 24, h: 16, key: "paint" });
        k.sphere(1.0, "#2a3a4a", 0, 1.45, z - CAR_L / 2 + (lead ? 0.75 : -0.75), { sxm: 1, sym: 0.55, szm: 1.2, key: "win", w: 20, h: 12 });
      }
    });
    g.children.forEach((o) => o.position.z += CAR_L / 2);
    g.children.forEach((o) => o.updateMatrix());
    scene.add(g);
    cars.push(g);
  }
  let monoA = R() * TAU;
  updaters.push((dt) => {
    monoA += dt * (8.5 / MONO_R);
    for (let i = 0; i < NCAR; i++) {
      const a = monoA - i * ((CAR_L + 0.4) / MONO_R);
      const c = cars[i];
      c.position.set(Math.sin(a) * MONO_R, MONO_H + 0.85, Math.cos(a) * MONO_R);
      c.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
    }
  });

  /* ---------- 人群：比例正常的小人，四肢在着色器里摆动，每人衣服颜色不同 ---------- */
  const N = 0; // 不再放木偶一样的路人：园子留给来的人
  const personGeo = buildPerson();
  const pmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  const crowdU = { uTime: { value: 0 } };
  pmat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = crowdU.uTime;
    sh.vertexShader = sh.vertexShader
      .replace("void main() {", "attribute float aPart; attribute float aMat; attribute vec3 iShirt; attribute vec3 iPants; attribute vec3 iSkin; attribute vec3 iHair; attribute vec3 iAnim; uniform float uTime;\nvoid main() {")
      .replace("#include <beginnormal_vertex>", `
        float swg = sin(uTime * iAnim.x + iAnim.y) * iAnim.z;
        float ang = 0.0, piv = 0.0;
        if (aPart > 0.5 && aPart < 2.5) { ang = (aPart < 1.5 ? 0.75 : -0.75) * swg; piv = 1.5; }
        else if (aPart > 2.5) { ang = (aPart < 3.5 ? -1.0 : 1.0) * swg; piv = 0.92; }
        float cA = cos(ang), sA = sin(ang);
        vec3 objectNormal = vec3(normal.x, normal.y * cA - normal.z * sA, normal.y * sA + normal.z * cA);
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(tangent.xyz);
        #endif`)
      .replace("#include <begin_vertex>", `
        vec3 transformed = position; transformed.y -= piv;
        transformed = vec3(transformed.x, transformed.y * cA - transformed.z * sA, transformed.y * sA + transformed.z * cA);
        transformed.y += piv;`)
      .replace("#include <color_vertex>", "vColor = aMat < 0.5 ? iShirt : aMat < 1.5 ? iPants : aMat < 2.5 ? iSkin : aMat < 3.5 ? iHair : vec3(0.06, 0.055, 0.05);");
  };
  pmat.customProgramCacheKey = () => "wxcrowd";
  const bodies = new THREE.InstancedMesh(personGeo, pmat, N + 1);
  bodies.frustumCulled = false;
  bodies.castShadow = false;
  bodies.receiveShadow = true;
  scene.add(bodies);
  const iShirt = new Float32Array((N + 1) * 3), iPants = new Float32Array((N + 1) * 3), iSkin = new Float32Array((N + 1) * 3), iHair = new Float32Array((N + 1) * 3), iAnim = new Float32Array((N + 1) * 3);
  const SHIRTS = ["#d9534f", "#3f7fd6", "#f0c04a", "#4fb07e", "#9a72d6", "#f08a55", "#f6f3ee", "#2f3d5c", "#e06aa0", "#5cc2d6", "#8a5a3a", "#2a2a2c", "#c9b79a", "#7a9a6a", "#b0302f", "#e8e0d0", "#486a8c", "#f2a7a0"];
  const PANTS = ["#2f3f5f", "#3b4f73", "#24262b", "#6b6258", "#c9b896", "#4a4a50", "#e9e4da", "#5a3f2c", "#2a3a52"];
  const SKIN = ["#f1cdb0", "#e5b994", "#d6a37e", "#b98260", "#f5d9c0", "#8d5a3d"];
  const HAIR = ["#1a1410", "#2a1c14", "#3b2a1e", "#120f0d", "#5a3c26", "#8a6a4a", "#b9b2a8", "#1a1410"];
  const setCol = (arr, i, hex) => { _c.set(hex); arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const people = [];
  const BLVD = [[-5.5, 154], [-5.5, 133], [-11, 121], [-11, 100], [-5.5, 90], [-5.5, 58], [5.5, 58], [5.5, 90], [11, 100], [11, 121], [5.5, 133], [5.5, 154]];
  const BL = BLVD.map((a, i) => { const b = BLVD[(i + 1) % BLVD.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); });
  const blvdLen = BL.reduce((a, b) => a + b, 0);
  for (let i = 0; i < N; i++) {
    const p = { s: 0.92 + R() * 0.16, speed: 0.9 + R() * 0.6, ph: R() * TAU, balloon: R() < 0.14 ? Math.floor(R() * 8) : -1 };
    if (R() < 0.12) p.s *= 0.66; // 小朋友
    const t = R();
    if (i < 6) { p.type = "float"; p.off = (i + 1) * 1.4 + 3.5; p.lat = (i % 2 ? -1 : 1) * (0.8 + R() * 0.6); }
    else if (t < 0.55) { p.type = "ring"; p.r = R() < 0.65 ? 41.5 + R() * 7 : 52 + R() * 4; p.a = R() * TAU; p.dir = R() < 0.5 ? -1 : 1; }
    else if (t < 0.8) { p.type = "blvd"; p.u = R() * blvdLen; p.lat = (R() - 0.5) * 1.2; }
    else if (t < 0.92) { p.type = "plaza"; p.r = 10.5 + R() * 5; p.a = R() * TAU; p.dir = R() < 0.5 ? -1 : 1; }
    else { p.type = "idle"; const a = R() * TAU, r = 40.5 + R() * 1.5; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.yaw = Math.atan2(-Math.sin(a), -Math.cos(a)); p.speed = 0; }
    p.freq = p.type === "float" ? 5 : p.speed > 0 ? 6.5 * p.speed : 1.2;
    setCol(iShirt, i, pick(SHIRTS)); setCol(iPants, i, pick(PANTS)); setCol(iSkin, i, pick(SKIN)); setCol(iHair, i, pick(HAIR));
    iAnim.set([p.freq, p.ph, p.type === "float" ? 0.55 : p.speed > 0 ? 0.42 : 0.04], i * 3);
    people.push(p);
  }
  // 气球（有人手里拿着，也有气球小贩）
  const BAL = ["#ff4a5a", "#ffd23a", "#4ac2ff", "#7aff8a", "#ff7ad9", "#b48cff", "#ff9a3a", "#ffffff"];
  const carried = people.filter((p) => p.balloon >= 0);
  const vendorN = 0;
  const NB = carried.length + vendorN;
  const balGeo = new THREE.SphereGeometry(0.32, 10, 8); balGeo.scale(1, 1.18, 1);
  const balMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.0 });
  const balloons = new THREE.InstancedMesh(balGeo, balMat, NB);
  balloons.frustumCulled = false;
  const strPos = new Float32Array(NB * 6);
  const strGeo = new THREE.BufferGeometry(); strGeo.setAttribute("position", new THREE.BufferAttribute(strPos, 3));
  const strings = new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ color: "#ddd", transparent: true, opacity: 0.6 }));
  strings.frustumCulled = false;
  scene.add(balloons, strings);
  carried.forEach((p, i) => balloons.setColorAt(i, _c.set(BAL[p.balloon])));
  const vendor = { x: 9, z: GATE_Z - 9 };
  const vb = [];
  for (let i = 0; i < vendorN; i++) {
    vb.push({ ox: (R() - 0.5) * 1.6, oz: (R() - 0.5) * 1.6, h: 2.8 + R() * 1.2, ph: R() * TAU });
    balloons.setColorAt(carried.length + i, _c.set(BAL[i % BAL.length]));
  }
  // 小贩本人：用一个固定的「idle」小人
  people.push({ type: "fixed", x: vendor.x, z: vendor.z, yaw: Math.PI, s: 1, speed: 0, ph: 0, balloon: -1, freq: 1.2 });
  setCol(iShirt, N, "#e85a8a"); setCol(iPants, N, "#2f3f5f"); setCol(iSkin, N, SKIN[0]); setCol(iHair, N, HAIR[0]);
  iAnim.set([1.2, 0, 0.04], N * 3);
  personGeo.setAttribute("iShirt", new THREE.InstancedBufferAttribute(iShirt, 3));
  personGeo.setAttribute("iPants", new THREE.InstancedBufferAttribute(iPants, 3));
  personGeo.setAttribute("iSkin", new THREE.InstancedBufferAttribute(iSkin, 3));
  personGeo.setAttribute("iHair", new THREE.InstancedBufferAttribute(iHair, 3));
  personGeo.setAttribute("iAnim", new THREE.InstancedBufferAttribute(iAnim, 3));

  /* ---------- 接触阴影（贴地的柔和暗斑）：静态道具 + 跟着人走 ---------- */
  const statics = ctx.blobs || [];
  const blobTex = radialTexture(64, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]);
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  blobMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n #ifdef USE_INSTANCING_COLOR\n diffuseColor.a *= vColor.r;\n #endif\n diffuseColor.rgb = vec3(0.0);");
  };
  blobMat.customProgramCacheKey = () => "wxblob";
  const NBL = statics.length + N + 1;
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat, NBL);
  statics.forEach((b, i) => {
    _m.compose(_p.set(b.x, (b.y || 0) + 0.05, b.z), _q.identity(), _s.set(b.r * 2, 1, b.r * 2));
    blobs.setMatrixAt(i, _m);
    blobs.setColorAt(i, _c.setRGB(b.o ?? 0.35, 0, 0));
  });
  for (let i = 0; i <= N; i++) blobs.setColorAt(statics.length + i, _c.setRGB(0.42, 0, 0));
  blobs.frustumCulled = false;
  blobs.renderOrder = 1;
  scene.add(blobs);
  _s.set(1, 1, 1);
  nightUpd.push((n) => { blobMat.opacity = 1 - n * 0.35; });

  const floatState = { a: R() * TAU, r: 45.5 };
  const tmpPos = new THREE.Vector3();
  const blvdAt = (u, lat) => {
    u = ((u % blvdLen) + blvdLen) % blvdLen;
    let acc = 0;
    for (let i = 0; i < BLVD.length; i++) {
      const a = BLVD[i], b = BLVD[(i + 1) % BLVD.length];
      const L = BL[i];
      if (u <= acc + L) {
        const t = (u - acc) / L, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
        return [a[0] + (b[0] - a[0]) * t - dz * lat, a[1] + (b[1] - a[1]) * t + dx * lat, Math.atan2(dx, dz)];
      }
      acc += L;
    }
    return [0, 100, 0];
  };
  let crowdTick = 0;
  updaters.push((dt, t, cam) => {
    crowdTick++;
    let bi = 0;
    for (let i = 0; i < people.length && i < N + 1; i++) {
      const p = people[i];
      let x, z, yaw;
      if (p.type === "ring") {
        p.a += (p.dir * p.speed * dt) / p.r;
        x = Math.sin(p.a) * p.r; z = Math.cos(p.a) * p.r;
        yaw = Math.atan2(p.dir * Math.cos(p.a), -p.dir * Math.sin(p.a));
      } else if (p.type === "plaza") {
        p.a += (p.dir * p.speed * dt) / p.r;
        x = PLAZA.x + Math.sin(p.a) * p.r; z = PLAZA.z + Math.cos(p.a) * p.r;
        yaw = Math.atan2(p.dir * Math.cos(p.a), -p.dir * Math.sin(p.a));
      } else if (p.type === "blvd") {
        p.u += p.speed * dt;
        [x, z, yaw] = blvdAt(p.u, p.lat);
      } else if (p.type === "float") {
        const a = floatState.a + p.off / floatState.r;
        const r = floatState.r + p.lat;
        x = Math.sin(a) * r; z = Math.cos(a) * r;
        yaw = Math.atan2(-Math.cos(a), Math.sin(a));
      } else { x = p.x; z = p.z; yaw = p.yaw; }
      const moving = p.speed > 0 || p.type === "float";
      const ph = t * p.freq + p.ph;
      const bob = moving ? Math.abs(Math.cos(ph)) * 0.045 * p.s : 0;
      const sway = moving ? Math.sin(ph) * 0.035 : 0;
      const jump = p.type === "float" ? Math.max(0, Math.sin(t * 3 + p.ph)) * 0.25 : 0;
      _q.setFromEuler(_e.set(0, yaw + (p.type === "float" ? Math.sin(t * 2 + p.ph) * 0.6 : 0), sway));
      _m.compose(_p.set(x, bob + jump, z), _q, _s.set(p.s, p.s, p.s));
      bodies.setMatrixAt(i, _m);
      _m.compose(_p.set(x, 0.055, z), _q.identity(), _s.set(0.95 * p.s, 1, 0.95 * p.s));
      blobs.setMatrixAt(statics.length + i, _m);
      if (p.balloon >= 0) {
        const bx = x + Math.cos(yaw) * 0.3 * p.s, bz = z - Math.sin(yaw) * 0.3 * p.s;
        const by = 1.2 * p.s + 1.3 + Math.sin(t * 1.7 + p.ph) * 0.06;
        const sx = bx + Math.sin(t + p.ph) * 0.12, sz = bz + Math.cos(t * 0.8 + p.ph) * 0.12;
        _m.compose(_p.set(sx, by, sz), _q.identity(), _s.set(1, 1, 1));
        balloons.setMatrixAt(bi, _m);
        strPos.set([bx, 0.95 * p.s + bob, bz, sx, by - 0.36, sz], bi * 6);
        bi++;
      }
    }
    for (let i = 0; i < vendorN; i++) {
      const v = vb[i], bx = vendor.x + v.ox * 0.4, bz = vendor.z + v.oz * 0.4;
      const sx = vendor.x + v.ox + Math.sin(t * 0.9 + v.ph) * 0.15, sz = vendor.z + v.oz + Math.cos(t * 0.7 + v.ph) * 0.15, sy = v.h + Math.sin(t * 1.3 + v.ph) * 0.08;
      _m.compose(_p.set(sx, sy, sz), _q.identity(), _s.set(1, 1, 1));
      balloons.setMatrixAt(bi, _m);
      strPos.set([bx, 1.3, bz, sx, sy - 0.36, sz], bi * 6);
      bi++;
    }
    bodies.instanceMatrix.needsUpdate = blobs.instanceMatrix.needsUpdate = balloons.instanceMatrix.needsUpdate = true;
    crowdU.uTime.value = t;
    strGeo.attributes.position.needsUpdate = true;
  });
  bodies.count = 0; bodies.visible = balloons.visible = strings.visible = false; people.length = 0; blobs.count = statics.length;

  /* ---------- 锦鲤花车（沿环湖步道巡游） ---------- */
  const float = buildGroup(mats, (k) => {
    k.box(3.4, 0.7, 6.4, "#c8423a", 0, 0.35, 0, { key: "paint" });
    k.box(3.6, 0.18, 6.6, "#e3b866", 0, 1.05, 0, { key: "metal" });
    for (const [sx, sz] of [[-1.5, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2]]) k.cyl(0.42, 0.42, 0.3, "#2b2b2b", sx, 0.42, sz, { seg: 16, rz: Math.PI / 2, key: "paint" });
    // 锦鲤
    k.sphere(1.4, "#ff7a2a", 0, 2.9, 0.2, { sxm: 0.85, sym: 0.95, szm: 2.1, w: 24, h: 16, key: "paint" });
    k.sphere(0.8, "#ffffff", 0.55, 3.4, -0.6, { sxm: 0.7, szm: 1.4, key: "paint", w: 16, h: 10 });
    k.sphere(0.7, "#ffffff", -0.5, 3.2, 1.0, { sxm: 0.7, szm: 1.3, key: "paint", w: 16, h: 10 });
    k.sphere(0.55, "#d8321a", -0.3, 3.9, 0.3, { sxm: 0.8, szm: 1.3, key: "paint", w: 16, h: 10 });
    for (const sx of [-1, 1]) {
      k.sphere(0.16, "#ffffff", sx * 0.72, 3.2, 2.6, { w: 8, h: 6 });
      k.sphere(0.09, "#111", sx * 0.8, 3.22, 2.68, { w: 6, h: 4 });
      k.cone(0.5, 1.1, "#ffb07a", sx * 1.1, 2.4, 0.6, { seg: 6, rz: sx * 1.9, szm: 0.25 });
    }
    k.cone(1.2, 1.8, "#ff9a4a", 0, 3.0, -2.3, { seg: 8, rx: -Math.PI / 2, sxm: 0.2 });
    k.cone(0.4, 0.9, "#ff7a2a", 0, 4.1, 0.2, { seg: 6, szm: 2.4 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.sphere(0.28, "#ff4a3a", Math.sin(a) * 1.7, 1.55, Math.cos(a) * 2.9, { key: "lamp", sym: 1.3, w: 8, h: 6 }); k.box(0.04, 0.4, 0.04, "#333", Math.sin(a) * 1.7, 1.8, Math.cos(a) * 2.9); }
    for (let i = 0; i < 4; i++) k.cyl(0.03, 0.03, 2.6, "#e3b866", (i % 2 ? 1 : -1) * 1.5, 1.2, (i < 2 ? -1 : 1) * 2.8, { seg: 4 });
  });
  scene.add(float);
  const floatCol = { x: 0, z: 0, r: 3.3 };
  ctx.cols.dyn.push(floatCol);
  updaters.push((dt, t) => {
    floatState.a -= dt * 1.05 / floatState.r;
    const a = floatState.a;
    float.position.set(Math.sin(a) * floatState.r, Math.abs(Math.sin(t * 2.2)) * 0.05, Math.cos(a) * floatState.r);
    float.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a));
    float.children.forEach(() => {});
    floatCol.x = float.position.x; floatCol.z = float.position.z;
  });

  /* ---------- 旗子 / 布条 ---------- */
  const flagMat = wavyMaterial({ mode: "flag", amp: 0.22, speed: 4.5 });
  const flagGeo = new THREE.PlaneGeometry(1, 1, 8, 2).translate(0.5, -0.5, 0);
  // 主街路灯上的竖幅 + 屋顶旗
  const flags = ctx.flags.slice();
  for (const sx of [-1, 1]) for (let z = 62; z <= 98; z += 9) flags.push({ p: new THREE.Vector3(sx * 12.5 - sx * 0.05, 4.1, z), ry: sx > 0 ? Math.PI : 0, color: TRAD[(z / 9 + (sx > 0 ? 3 : 0)) % TRAD.length | 0][1], w: 0.9, h: 1.6, banner: true });
  const fm = new THREE.InstancedMesh(flagGeo, flagMat, flags.length);
  flags.forEach((f, i) => {
    _m.compose(f.p, _q.setFromEuler(_e.set(0, f.ry, 0)), _s.set(f.w, f.h, 1));
    fm.setMatrixAt(i, _m); fm.setColorAt(i, _c.set(f.color));
  });
  scene.add(fm);
  const clothMat = wavyMaterial({ mode: "cloth", amp: 0.35, speed: 1.6 });
  const clothGeo = new THREE.PlaneGeometry(1, 1, 1, 8).translate(0, -0.5, 0);
  const cm = new THREE.InstancedMesh(clothGeo, clothMat, Math.max(1, ctx.cloth.length));
  ctx.cloth.forEach((f, i) => {
    _m.compose(f.p, _q.setFromEuler(_e.set(0, f.ry, 0)), _s.set(0.95, f.h, 1));
    cm.setMatrixAt(i, _m); cm.setColorAt(i, _c.set(f.color));
  });
  cm.count = ctx.cloth.length;
  scene.add(cm);
  updaters.push((dt, t) => { flagMat.userData.u.uTime.value = t; clothMat.userData.u.uTime.value = t; });

  /* ---------- 游船 ---------- */
  const boats = [];
  for (let i = 0; i < 3; i++) {
    const c = ["#ffffff", "#ffd6e0", "#d6f0ff"][i];
    const b = buildGroup(mats, (k) => {
      k.box(1.8, 0.6, 3.0, c, 0, -0.2, 0, { key: "paint", bevel: 0.1 });
      k.box(1.9, 0.12, 3.1, "#e3b866", 0, 0.38, 0, { key: "metal" });
      k.cyl(0.18, 0.24, 1.6, c, 0, 0.3, 1.2, { seg: 12, rx: -0.3, key: "paint" });
      k.sphere(0.32, c, 0, 2.0, 1.75, { w: 12, h: 8, szm: 1.3, key: "paint" });
      k.cone(0.12, 0.35, "#ff8a2a", 0, 1.9, 2.15, { seg: 6, rx: Math.PI / 2 });
      for (let j = 0; j < 2; j++) k.box(0.12, 1.2, 0.12, "#aaa", (j ? 1 : -1) * 0.7, 0.4, -0.6);
      k.box(1.8, 0.08, 1.4, ["#ff6a8a", "#4ac2ff", "#ffd23a"][i], 0, 1.6, -0.6, { key: "paint" });
    });
    scene.add(b);
    boats.push({ g: b, a: (i / 3) * TAU, r: 15.5 + i * 1.6, sp: 0.06 + i * 0.012 });
  }
  updaters.push((dt, t) => {
    for (const b of boats) {
      b.a += dt * b.sp;
      b.g.position.set(Math.sin(b.a) * b.r, -0.2 + Math.sin(t * 1.4 + b.a * 3) * 0.06, Math.cos(b.a) * b.r);
      b.g.rotation.set(Math.sin(t * 1.1 + b.r) * 0.04, Math.atan2(Math.cos(b.a), -Math.sin(b.a)), Math.sin(t * 0.9 + b.r) * 0.05);
    }
  });

  /* ---------- 水族馆玻璃后的鱼 ---------- */
  if (ctx.fishTank) {
    const ft = ctx.fishTank, NF = 14;
    const fg = new THREE.SphereGeometry(0.5, 10, 6); fg.scale(0.5, 0.8, 1.6);
    const tail = new THREE.ConeGeometry(0.45, 0.8, 4).rotateX(-Math.PI / 2).translate(0, 0, -1.1);
    const fishGeo = mergeTwo(fg, tail);
    const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), NF);
    fish.frustumCulled = false;
    const fd = [];
    for (let i = 0; i < NF; i++) {
      fd.push({ a: R() * 80 - 40, y: 1.4 + R() * 6, sp: (R() < 0.5 ? -1 : 1) * (6 + R() * 8), s: 0.6 + R() * 1.0, r: ft.r + (R() - 0.5) * 1.6 });
      fish.setColorAt(i, _c.set(["#ffb14a", "#ff6a8a", "#5affd8", "#ffe14a", "#8ac6ff", "#ff8a3a"][i % 6]));
    }
    scene.add(fish);
    nightUpd.push((n) => { fish.material.color.setScalar(1 + n * 0.5); });
    updaters.push((dt, t) => {
      for (let i = 0; i < NF; i++) {
        const f = fd[i];
        f.a += f.sp * dt;
        if (f.a > 46) f.sp = -Math.abs(f.sp); if (f.a < -46) f.sp = Math.abs(f.sp);
        const a = ft.yaw + f.a * DEG;
        const x = ft.center.x + Math.sin(a) * f.r, z = ft.center.z + Math.cos(a) * f.r;
        const dir = Math.sign(f.sp);
        _q.setFromEuler(_e.set(0, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(t * 6 + i) * 0.15, 0));
        _m.compose(_p.set(x, f.y + Math.sin(t * 0.8 + i) * 0.3, z), _q, _s.set(f.s, f.s, f.s));
        fish.setMatrixAt(i, _m);
      }
      fish.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- 跑马灯 ---------- */
  if (ctx.bulbs.length) {
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), ctx.bulbs.length);
    ctx.bulbs.forEach((p, i) => { _m.makeTranslation(p.x, p.y, p.z); bm.setMatrixAt(i, _m); bm.setColorAt(i, _c.setRGB(1, 0.8, 0.4)); });
    scene.add(bm);
    let acc = 0, step = 0, night = 0;
    nightUpd.push((n) => { night = n; });
    updaters.push((dt) => {
      acc += dt;
      if (acc < 0.12) return;
      acc = 0; step++;
      const hi = 1.2 + night * 1.4;
      for (let i = 0; i < ctx.bulbs.length; i++) {
        const on = (i + step) % 4 < 2;
        bm.setColorAt(i, on ? _c.setRGB(hi, hi * 0.8, hi * 0.35) : _c.setRGB(0.35, 0.22, 0.12));
      }
      bm.instanceColor.needsUpdate = true;
    });
  }

  /* ---------- 灯塔光束 / 塔吊 ---------- */
  if (ctx.lighthouse) {
    const beamGeo = new THREE.ConeGeometry(1.8, 34, 16, 1, true).rotateZ(Math.PI / 2).translate(20, 0, 0);
    const beamMat = new THREE.MeshBasicMaterial({ color: "#fff2c0", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const beam = new THREE.Group();
    const b1 = new THREE.Mesh(beamGeo, beamMat), b2 = new THREE.Mesh(beamGeo, beamMat);
    b2.rotation.y = Math.PI;
    beam.add(b1, b2);
    beam.position.copy(ctx.lighthouse);
    scene.add(beam);
    nightUpd.push((n) => { beamMat.opacity = Math.max(0, n - 0.3) * 0.13; beam.visible = n > 0.3; });
    updaters.push((dt) => { beam.rotation.y += dt * 0.6; });
  }
  if (ctx.mech) { // 机甲机库：门里的实机画面 + 门口的「澜」立像（9000 面，109 KB）
    const at = ctx.mech, tl = new THREE.TextureLoader();
    tl.load("worlds/mech/assets/door2.webp", (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 8.4), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.15, 1.15, 1.15), fog: false })); m.position.copy(at.door); m.rotation.y = at.ry; scene.add(m); });
    fetch("park/assets/luan_statue.bin").then((r) => r.arrayBuffer()).then((buf) => {
      const n = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; const P = new Int16Array(buf, o, h.nv * 3); o += h.nv * 6; o += (4 - (o % 4)) % 4; const I = new Uint16Array(buf, o, h.nf * 3), K = new Uint8Array(buf, o + h.nf * 6, h.nf * 3), k = h.m / 32767;
      const pos = new Float32Array(h.nf * 9), col = new Float32Array(h.nf * 9); for (let i = 0; i < h.nf * 3; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = P[I[i] * 3 + j] * k;
      for (let f = 0; f < h.nf; f++) { _c.setRGB(K[f * 3] / 255, K[f * 3 + 1] / 255, K[f * 3 + 2] / 255, THREE.SRGBColorSpace); for (let j = 0; j < 3; j++) _c.toArray(col, f * 9 + j * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); const mats2 = [new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.4, 3.2) })];
      g.addGroup(0, h.ns * 3, 0); g.addGroup(h.ns * 3, (h.nf - h.ns) * 3, 1); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mats2); m.scale.setScalar(0.86); m.position.copy(at.statue); m.rotation.y = at.ry - 0.35; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); scene.add(m); 
    }).catch(() => {});
  }

  /* ---------- 路灯地面光晕 ---------- */
  const poolTex = radialTexture(64, [[0, "rgba(255,210,150,0.9)"], [0.35, "rgba(255,190,120,0.45)"], [1, "rgba(255,170,100,0)"]]);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false }), opts.lamps.length);
  opts.lamps.forEach((p, i) => { _m.compose(_p.set(p.x, 0.06, p.z), _q.identity(), _s.set(9, 1, 9)); pools.setMatrixAt(i, _m); });
  pools.renderOrder = 1;
  scene.add(pools);
  nightUpd.push((n) => { pools.material.opacity = clamp((n - 0.25) / 0.6, 0, 1) * 0.75; pools.visible = n > 0.25; });

  /* ---------- 景点门口的光圈 ---------- */
  const spots = opts.spots;
  const ringMat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.6 });
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(1.15, 1.45, 40).rotateX(-Math.PI / 2), ringMat, spots.length);
  spots.forEach((s, i) => {
    const sc = s.small ? 0.7 : 1.4;
    _m.compose(_p.set(s.approach.x, 0.07, s.approach.z), _q.identity(), _s.set(sc, 1, sc));
    rings.setMatrixAt(i, _m);
    rings.setColorAt(i, _c.set(s.att.soon ? "#ffb000" : s.att.color).multiplyScalar(1.4));
  });
  rings.renderOrder = 1;
  scene.add(rings);
  updaters.push((dt, t) => { ringMat.opacity = 0.45 + Math.sin(t * 3) * 0.25; });

  /* ---------- 烟花（夜里，湖心上空） ---------- */
  const FW = { max: 6 * 110, n: 110 };
  const fwPos = new Float32Array(FW.max * 3), fwCol = new Float32Array(FW.max * 3), fwA = new Float32Array(FW.max);
  const fwVel = new Float32Array(FW.max * 3), fwLife = new Float32Array(FW.max);
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute("position", new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute("color", new THREE.BufferAttribute(fwCol, 3));
  fwGeo.setAttribute("aA", new THREE.BufferAttribute(fwA, 1));
  const fwU = { uScale: { value: 500 } };
  const fw = new THREE.Points(fwGeo, new THREE.ShaderMaterial({
    uniforms: fwU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uScale; attribute vec3 color; attribute float aA; varying vec3 vC; varying float vA;
      void main() { vC = color; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aA > 0.001 ? clamp(uScale / max(-mv.z, 1.0), 1.5, 40.0) : 0.0; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; float k = (0.25 - d) * 4.0; gl_FragColor = vec4(vC * (0.6 + k * 1.6), k * vA); }`,
  }));
  fw.frustumCulled = false;
  fw.renderOrder = 4;
  scene.add(fw);
  let fwNight = 0, fwNext = 3, slot = 0;
  const rockets = [];
  nightUpd.push((n) => { fwNight = n; });
  const FWC = ["#ff5a6a", "#ffd23a", "#5ad8ff", "#9aff7a", "#ff7ad9", "#ffffff", "#ffaa3a", "#b48cff"];
  function burst(x, y, z) {
    const base = slot * FW.n; slot = (slot + 1) % 6;
    const c1 = new THREE.Color(FWC[Math.floor(Math.random() * FWC.length)]), c2 = new THREE.Color(FWC[Math.floor(Math.random() * FWC.length)]);
    const sp = 9 + Math.random() * 6;
    for (let i = 0; i < FW.n; i++) {
      const j = base + i;
      const u = Math.random() * 2 - 1, th = Math.random() * TAU, rr2 = Math.sqrt(1 - u * u);
      const v = sp * (0.85 + Math.random() * 0.15);
      fwVel.set([Math.cos(th) * rr2 * v, u * v, Math.sin(th) * rr2 * v], j * 3);
      fwPos.set([x, y, z], j * 3);
      const c = i % 3 ? c1 : c2;
      fwCol.set([c.r, c.g, c.b], j * 3);
      fwLife[j] = 1.8 + Math.random() * 0.8;
      fwA[j] = 1;
    }
  }
  updaters.push((dt, t) => {
    if (fwNight > 0.6) {
      fwNext -= dt;
      if (fwNext <= 0) {
        fwNext = 2.5 + Math.random() * 6;
        const n = Math.random() < 0.3 ? 3 : 1;
        for (let i = 0; i < n; i++) rockets.push({ x: (Math.random() - 0.5) * 30, z: (Math.random() - 0.5) * 30, y: 3, vy: 26 + Math.random() * 6, top: 34 + Math.random() * 14, d: i * 0.35 });
      }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      if (r.d > 0) { r.d -= dt; continue; }
      r.y += r.vy * dt;
      if (r.y >= r.top) { burst(r.x, r.y, r.z); rockets.splice(i, 1); }
    }
    let any = false;
    for (let j = 0; j < FW.max; j++) {
      if (fwLife[j] <= 0) { if (fwA[j] !== 0) { fwA[j] = 0; any = true; } continue; }
      any = true;
      fwLife[j] -= dt;
      fwVel[j * 3 + 1] -= 6 * dt;
      const drag = 1 - 1.4 * dt;
      fwVel[j * 3] *= drag; fwVel[j * 3 + 1] *= drag; fwVel[j * 3 + 2] *= drag;
      fwPos[j * 3] += fwVel[j * 3] * dt; fwPos[j * 3 + 1] += fwVel[j * 3 + 1] * dt; fwPos[j * 3 + 2] += fwVel[j * 3 + 2] * dt;
      fwA[j] = clamp(fwLife[j] / 1.2, 0, 1) * (0.75 + 0.25 * Math.sin(t * 30 + j));
    }
    // 上升中的火箭用第 0 个粒子位之外的独立显示：简单起见用一个点
    if (any) { fwGeo.attributes.position.needsUpdate = fwGeo.attributes.aA.needsUpdate = fwGeo.attributes.color.needsUpdate = true; }
    fw.visible = any || rockets.length > 0;
  });
  // 火箭尾迹
  const rkGeo = new THREE.BufferGeometry(); const rkPos = new Float32Array(8 * 3);
  rkGeo.setAttribute("position", new THREE.BufferAttribute(rkPos, 3));
  const rk = new THREE.Points(rkGeo, new THREE.PointsMaterial({ color: "#ffe0a0", size: 3, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  rk.frustumCulled = false;
  scene.add(rk);
  updaters.push(() => {
    rkPos.fill(0);
    let n = 0;
    for (const r of rockets) if (r.d <= 0 && n < 8) { rkPos.set([r.x, r.y, r.z], n * 3); n++; }
    rkGeo.setDrawRange(0, n);
    rkGeo.attributes.position.needsUpdate = true;
    rk.visible = n > 0;
  });

  return {
    update(dt, t, cam) { for (const f of updaters) f(dt, t, cam); },
    setNight(n) { for (const f of nightUpd) f(n); },
    setViewport(h) { fwU.uScale.value = h * 0.9; },
    burst,
  };
}

function mergeTwo(a, b) {
  const A = a.index ? a.toNonIndexed() : a, B = b.index ? b.toNonIndexed() : b;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(A.attributes.position.array.length + B.attributes.position.array.length);
  pos.set(A.attributes.position.array, 0); pos.set(B.attributes.position.array, A.attributes.position.array.length);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 一个小人（约 1.72 米）：aPart 0 身体 / 1 左臂 / 2 右臂 / 3 左腿 / 4 右腿；aMat 0 上衣 / 1 裤子 / 2 皮肤 / 3 头发 / 4 鞋 */
function buildPerson() {
  const parts = [];
  const add = (geo, part, mat, x, y, z, o = {}) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, 0, o.rz || 0)), _s.set(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
    g.setAttribute("aMat", new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1));
    parts.push(g);
  };
  for (const [sx, part] of [[-1, 3], [1, 4]]) {
    add(new THREE.BoxGeometry(0.11, 0.08, 0.25), part, 4, sx * 0.09, 0.04, 0.04);
    add(new THREE.CylinderGeometry(0.078, 0.056, 0.86, 8), part, 1, sx * 0.09, 0.08 + 0.43, 0);
  }
  add(new THREE.BoxGeometry(0.31, 0.2, 0.19), 0, 1, 0, 0.95, 0);
  add(new THREE.CylinderGeometry(0.2, 0.16, 0.54, 10), 0, 0, 0, 1.3, 0, { sz: 0.62 });
  add(new THREE.SphereGeometry(0.2, 10, 4, 0, TAU, 0, Math.PI / 2), 0, 0, 0, 1.56, 0, { sy: 0.4, sz: 0.62 });
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8), 0, 2, 0, 1.63, 0);
  add(new THREE.SphereGeometry(0.105, 12, 8), 0, 2, 0, 1.755, 0.005, { sx: 0.95, sy: 1.08 });
  add(new THREE.SphereGeometry(0.113, 12, 5, 0, TAU, 0, Math.PI * 0.56), 0, 3, 0, 1.77, -0.012);
  for (const [sx, part] of [[-1, 1], [1, 2]]) {
    add(new THREE.CylinderGeometry(0.058, 0.05, 0.32, 8), part, 0, sx * 0.245, 1.4, 0, { rz: sx * 0.07 });
    add(new THREE.CylinderGeometry(0.044, 0.038, 0.3, 8), part, 2, sx * 0.262, 1.1, 0, { rz: sx * 0.03 });
    add(new THREE.SphereGeometry(0.046, 6, 4), part, 2, sx * 0.266, 0.92, 0.01);
  }
  const g = new THREE.BufferGeometry();
  for (const a of ["position", "normal", "aPart", "aMat"]) {
    const size = parts[0].attributes[a].itemSize;
    let n = 0;
    for (const p of parts) n += p.attributes[a].count;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const p of parts) { arr.set(p.attributes[a].array, o); o += p.attributes[a].array.length; }
    g.setAttribute(a, new THREE.BufferAttribute(arr, size));
  }
  // 着色器里用的是 aMat 选颜色；补一个占位的 color 属性
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  g.computeBoundingSphere();
  return g;
}
