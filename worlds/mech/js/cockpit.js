/* 驾驶舱：风挡骨架、仪表台、三块屏幕、两根操纵杆。叠在外景上面画。 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const V = THREE.Vector3, ex = (dt, k) => 1 - Math.exp(-dt * k), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createCockpit(env) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.02, 20), rig = new THREE.Group(); scene.add(rig); scene.environment = env; scene.environmentIntensity = 0.55;
  const shell = [], trim = [], glow = [], metal = [];
  const clean = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); return g; };
  const prof = (w, h, b = 0.25) => { const s = new THREE.Shape(), x = w / 2, y = h / 2, c = Math.min(w, h) * b; s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.lineTo(x, -y + c); s.lineTo(x, y - c); s.lineTo(x - c, y); s.lineTo(-x + c, y); s.lineTo(-x, y - c); s.lineTo(-x, -y + c); s.closePath(); return s; };
  const beam = (pts, w, h, n = 20) => clean(new THREE.ExtrudeGeometry(prof(w, h), { steps: n, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))) }));
  const plate = (pts, d, bev = 0.008) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return clean(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 })); };
  const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, b = 0.012) => { const g = plate([[-w / 2 + b, -h / 2], [w / 2 - b, -h / 2], [w / 2, -h / 2 + b], [w / 2, h / 2 - b], [w / 2 - b, h / 2], [-w / 2 + b, h / 2], [-w / 2, h / 2 - b], [-w / 2, -h / 2 + b]], d, Math.min(0.006, d * 0.3)); g.translate(0, 0, -d / 2); g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1))); return g; };
  // 风挡骨架
  for (const s of [-1, 1]) {
    shell.push(beam([[s * 1.55, -0.75, -0.55], [s * 1.30, 0.02, -1.20], [s * 0.86, 0.60, -1.42], [s * 0.42, 0.90, -1.28]], 0.085, 0.13));
    trim.push(beam([[s * 1.505, -0.68, -0.62], [s * 1.262, 0.03, -1.20], [s * 0.835, 0.585, -1.40]], 0.012, 0.02));
    shell.push(beam([[s * 1.38, -0.20, -1.02], [s * 1.75, 0.02, -0.35], [s * 1.8, 0.1, 0.3]], 0.06, 0.09)); // 侧横梁
    shell.push(box(0.62, 0.30, 0.10, s * 1.22, -0.72, -0.78, -0.55, s * -0.55, s * 0.10)); metal.push(box(0.48, 0.18, 0.03, s * 1.20, -0.655, -0.735, -0.55, s * -0.55, s * 0.10));
    for (let i = 0; i < 4; i++) glow.push(box(0.05, 0.012, 0.01, s * (1.06 + i * 0.085), -0.625 - i * 0.004, -0.72 + i * 0.05, -0.55, s * -0.55, s * 0.1, 0.003));
    metal.push(beam([[s * 1.02, -0.93, -0.62], [s * 0.98, -0.78, -0.72], [s * 0.84, -0.70, -0.86]], 0.05, 0.05, 10));
  }
  shell.push(beam([[-0.46, 0.90, -1.27], [0, 0.96, -1.30], [0.46, 0.90, -1.27]], 0.16, 0.12, 10)); trim.push(box(0.16, 0.016, 0.01, 0, 0.872, -1.235, 0.4, 0, 0, 0.004));
  // 仪表台：一条弧形台面 + 中间突起
  shell.push(beam([[-1.36, -0.80, -0.70], [-0.72, -0.66, -1.10], [0, -0.63, -1.20], [0.72, -0.66, -1.10], [1.36, -0.80, -0.70]], 0.30, 0.16, 30)); trim.push(beam([[-1.02, -0.655, -0.90], [-0.60, -0.572, -1.07], [0, -0.545, -1.13], [0.60, -0.572, -1.07], [1.02, -0.655, -0.90]], 0.010, 0.014, 30));
  shell.push(plate([[-0.40, -0.17], [0.40, -0.17], [0.34, 0.12], [0.24, 0.16], [-0.24, 0.16], [-0.34, 0.12]], 0.07, 0.012).rotateX(-0.42).translate(0, -0.555, -1.06));
  for (const s of [-1, 1]) shell.push(plate([[-0.24, -0.13], [0.24, -0.13], [0.21, 0.12], [-0.19, 0.12]], 0.05, 0.010).rotateX(-0.42).rotateY(s * -0.42).translate(s * 0.66, -0.60, -0.965));
  const M = (o) => new THREE.MeshStandardMaterial(o), mk = (a, m) => { const o = new THREE.Mesh(mergeGeometries(a), m); rig.add(o); return o; };
  mk(shell, M({ color: 0x1c232c, metalness: 0.55, roughness: 0.42 })); mk(metal, M({ color: 0x59646d, metalness: 0.9, roughness: 0.35 })); mk(trim, M({ color: 0xf0700e, metalness: 0.2, roughness: 0.45, emissive: 0x7a2c02, emissiveIntensity: 0.6 })); const gl = mk(glow, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 2.9) }));
  // 屏幕
  const cv = document.createElement("canvas"); cv.width = 768; cv.height = 256; const c = cv.getContext("2d"), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const sm = new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.9, 1.9, 1.9) });
  const scr = (w, h, u0, rx, ry, p) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (u0 + uv.getX(i)) / 3); g.rotateX(rx).rotateY(ry).translate(...p); rig.add(new THREE.Mesh(g, sm)); };
  scr(0.56, 0.25, 1, -0.42, 0, [0, -0.522, -0.965]); scr(0.36, 0.20, 0, -0.42, 0.42, [-0.633, -0.578, -0.898]); scr(0.36, 0.20, 2, -0.42, -0.42, [0.633, -0.578, -0.898]);
  // 操纵杆
  const stick = (s) => { const g = new THREE.Group(); g.position.set(s * 0.52, -0.86, -0.72); const a = [], b = []; a.push(clean(new THREE.CylinderGeometry(0.020, 0.028, 0.20, 12)).translate(0, 0.08, 0)); b.push(clean(new THREE.CapsuleGeometry(0.030, 0.09, 6, 14)).rotateX(0.25).translate(0, 0.235, -0.004)); b.push(box(0.07, 0.028, 0.055, 0, 0.300, -0.012, 0.25)); const tr = box(0.016, 0.035, 0.02, 0, 0.255, -0.043, 0.25, 0, 0, 0.003); g.add(new THREE.Mesh(mergeGeometries(a), M({ color: 0x6b767e, metalness: 0.9, roughness: 0.3 })), new THREE.Mesh(mergeGeometries(b), M({ color: 0x12171d, metalness: 0.2, roughness: 0.6 })), new THREE.Mesh(tr, M({ color: 0xf0700e, roughness: 0.4 }))); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 10).translate(0.012 * s, 0.32, -0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.7, 0.2) })); g.add(cap); rig.add(g); return g; };
  const sL = stick(-1), sR = stick(1);
  // 平视仪：地平线刻度
  const lp = []; const seg = (x0, y0, x1, y1) => lp.push(x0, y0, 0, x1, y1, 0); for (let i = -4; i <= 4; i++) { const w = i ? 0.05 : 0.11, y = i * 0.085; seg(-0.30 - w, y, -0.30, y); seg(0.30, y, 0.30 + w, y); } const hg = new THREE.BufferGeometry(); hg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); const ladder = new THREE.LineSegments(hg, new THREE.LineBasicMaterial({ color: new THREE.Color(0.7, 1.9, 2.3), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); ladder.position.set(0, 0.02, -1.6); rig.add(ladder);
  const key = new THREE.DirectionalLight(0xffb27a, 1.1), fill = new THREE.PointLight(0x66d4ff, 0.35, 2.4, 1.6); key.position.set(0.6, 0.9, -1.4); fill.position.set(0, -0.32, -0.72); scene.add(key, fill);
  let t = 0, st = 9, bx = 0, by = 0, br = 0;
  const draw = (G, k) => {
    const p = G.pl; c.fillStyle = "#03141d"; c.fillRect(0, 0, 768, 256); const on = (a) => k > a; c.font = "700 20px 'Chakra Petch', sans-serif"; c.textBaseline = "alphabetic"; const cy = "#7fe6ff", am = "#ffb45e", bar = (x, y, w, v, col) => { c.fillStyle = "rgba(127,230,255,.16)"; c.fillRect(x, y, w, 14); c.fillStyle = col; c.fillRect(x, y, w * clamp(v, 0, 1), 14); };
    if (on(0.25)) { c.fillStyle = cy; c.fillText("ARMOR", 24, 44); c.fillText(String(Math.round(p.hp)), 184, 44); bar(24, 56, 208, p.hp / p.max, p.hp < 300 ? "#ff5a36" : cy); c.fillStyle = am; c.fillText("MISSILE", 24, 118); bar(24, 130, 208, p.mis / G.U.ms.n, am); c.strokeStyle = "rgba(127,230,255,.4)"; c.beginPath(); for (let i = 0; i < 208; i += 4) { const y = 208 + Math.sin(i * 0.11 + t * 6) * 13 * Math.sin(i * 0.031 + t); i ? c.lineTo(24 + i, y) : c.moveTo(24, y); } c.stroke(); }
    if (on(0.05)) { c.save(); c.beginPath(); c.rect(264, 8, 240, 240); c.clip(); c.translate(384, 128); if (on(0.55)) { c.save(); c.rotate(br * 1.6); const h = by * 260; c.fillStyle = "#0d4a66"; c.fillRect(-240, -300 + h, 480, 300); c.fillStyle = "#6b3413"; c.fillRect(-240, h, 480, 300); c.strokeStyle = "#dff8ff"; c.lineWidth = 2; for (let i = -4; i <= 4; i++) { c.beginPath(); const w = i ? 26 : 90; c.moveTo(-w, h + i * 26); c.lineTo(w, h + i * 26); c.stroke(); } c.restore(); c.strokeStyle = am; c.lineWidth = 4; c.beginPath(); c.moveTo(-52, 0); c.lineTo(-18, 0); c.lineTo(0, 14); c.lineTo(18, 0); c.lineTo(52, 0); c.stroke(); c.fillStyle = "rgba(3,20,29,.7)"; c.fillRect(-120, 78, 240, 44); c.fillStyle = "#e9fbff"; c.font = "700 26px 'Chakra Petch', sans-serif"; c.fillText(Math.round(Math.hypot(p.v.x, p.v.z) * 3.6) + " km/h", -106, 110); c.fillText(Math.round(p.p.y) + " m", 44, 110); } else { c.fillStyle = cy; c.font = "900 92px 'Noto Sans SC', sans-serif"; c.textAlign = "center"; c.fillText("澜", 0, 22); c.font = "700 22px 'Chakra Petch', sans-serif"; c.fillText("SYSTEM BOOT " + Math.round(k * 180) + "%", 0, 78); c.textAlign = "left"; } c.restore(); }
    if (on(0.4)) { c.fillStyle = cy; c.fillText("BEAM RIFLE", 536, 44); for (let i = 0; i < 32; i++) { c.fillStyle = i < p.mag && p.reload <= 0 ? cy : "rgba(127,230,255,.16)"; c.fillRect(536 + (i % 16) * 13, 56 + Math.floor(i / 16) * 20, 9, 15); } c.fillStyle = am; c.fillText("TIDE", 536, 138); c.fillText(Math.round(p.tide) + "%", 690, 138); bar(536, 150, 208, p.tide / 100, p.tide >= 100 ? "#ffffff" : am); c.fillStyle = "rgba(127,230,255,.6)"; c.fillText(G.target ? "LOCK" : "SCAN", 536, 214); }
    tx.needsUpdate = true;
  };
  return {
    relight(e) { scene.environment = e; },
    scene, camera, rig,
    update(dt, G, k, cam) { // k：开机进度
      t += dt; const S = G.S, I = G.I || { mx: 0, my: 0 }; gl.material.color.setRGB(0.5 * k, 2.2 * k, 2.9 * k); fill.intensity = 0.35 * k + 0.05; const tilt = clamp(S.vx * 0.004, -0.1, 0.1); br += (tilt - br) * ex(dt, 5); by += (clamp(-G.cam.pitch * 0.5, -0.4, 0.4) - by) * ex(dt, 6); bx += (clamp(S.vz * 0.0008 + (G.pl.boost ? 0.02 : 0), -0.05, 0.06) - bx) * ex(dt, 4);
      const sh = G.cam.shake * 0.02; rig.position.set(-br * 0.12 + Math.sin(t * 37) * sh, Math.sin(t * 1.3) * 0.004 + Math.sin(t * 43 + 1) * sh - S.vy * 0.0006, bx); rig.rotation.set(-S.vy * 0.0006, 0, -br * 0.35); ladder.rotation.z = -br * 1.2; ladder.position.y = 0.02 + by * 0.3; ladder.visible = k > 0.7;
      sL.rotation.set(-(I.my || 0) * 0.28, 0, -(I.mx || 0) * 0.24); sR.rotation.set(-G.cam.pitch * 0.3 - (G.pl.boost ? 0.22 : 0), 0, -br * 1.4); if ((st += dt) > 0.09) { st = 0; draw(G, k); }
    },
  };
}
