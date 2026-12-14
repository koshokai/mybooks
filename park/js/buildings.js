/*
 * 万象乐园 · 九座景点建筑
 * 每座建筑都在本地坐标里搭：门口在原点，+z 朝向湖心（游客来的方向），建筑向 -z 延伸。
 */
import * as THREE from "three";
import { TAU, DEG, rng, polar, drawSign, rr, fitText, FONT_SERIF, FONT_SANS } from "./util.js";
import { tree } from "./world.js";
import { ATTRACTIONS, GAMES, FRONT_R, TRAD, RAIL_R } from "./data.js";

const R = rng(77);

/** 发光门洞 + 门框：门里是一块会发光的画布（渐变 + 光束 + 景点字） */
function doorway(k, att, w, h, z = 0, frame = "#f3ead8", { arch = false } = {}) {
  k.box(w + 0.8, h + 0.5, 0.5, frame, 0, 0, z - 0.1);
  k.box(w + 0.1, 0.12, 0.62, "#ffffff", 0, h, z - 0.1, { key: "neon" });
  k.sign(w, h, (c, W, H) => drawPortal(c, W, H, att.color, att.glyph, arch), 0, h / 2, z + 0.17, { px: 256, glow: 1.3 });
}
const mixHex = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function drawPortal(c, W, H, color, glyph, arch) {
  c.save();
  c.beginPath();
  if (arch) { c.moveTo(0, H); c.lineTo(0, W / 2); c.arc(W / 2, W / 2, W / 2, Math.PI, 0); c.lineTo(W, H); c.closePath(); } else c.rect(0, 0, W, H);
  c.clip();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mixHex(color, "#0b0a18", 0.6)); g.addColorStop(0.5, mixHex(color, "#0b0a18", 0.15)); g.addColorStop(1, mixHex(color, "#ffffff", 0.42));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    c.fillStyle = `rgba(255,255,255,${0.05 + (i % 3) * 0.03})`;
    const x0 = W * (0.05 + i * 0.14);
    c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + W * 0.07, 0); c.lineTo(W / 2 + (i - 3) * W * 0.05 + W * 0.02, H); c.lineTo(W / 2 + (i - 3) * W * 0.05, H); c.fill();
  }
  const rg = c.createRadialGradient(W / 2, H, 0, W / 2, H, H * 0.75);
  rg.addColorStop(0, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.5})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H * 0.8, 1 + Math.random() * 2.5, 0, 7); c.fill(); }
  c.globalCompositeOperation = "source-over";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.shadowColor = color; c.shadowBlur = 24;
  c.fillStyle = "rgba(255,255,255,.92)";
  c.font = `900 ${Math.round(W * 0.46)}px ${FONT_SERIF}`;
  c.fillText(glyph, W / 2, H * 0.42);
  c.shadowBlur = 0;
  c.font = `800 ${Math.round(W * 0.1)}px ${FONT_SANS}`;
  c.fillStyle = mixHex(color, "#1a1208", 0.7);
  c.fillText("入口 · ENTER", W / 2, H * 0.87);
  c.restore();
  c.lineWidth = W * 0.035; c.strokeStyle = "rgba(255,255,255,.85)";
  c.beginPath();
  if (arch) { c.moveTo(c.lineWidth / 2, H); c.lineTo(c.lineWidth / 2, W / 2); c.arc(W / 2, W / 2, W / 2 - c.lineWidth / 2, Math.PI, 0); c.lineTo(W - c.lineWidth / 2, H); } else c.rect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H);
  c.stroke();
}
function mainSign(k, att, w, h, x, y, z, opt = {}) {
  return k.sign(w, h, (c, W, H) => drawSign(c, W, H, {
    bg: opt.bg || "#141a2a", fg: opt.fg || "#fff", accent: opt.accent || att.color, title: opt.title || att.name, sub: opt.sub ?? att.sub,
    glow: opt.glow ?? 14, titleSize: opt.titleSize || 0.5, subSize: opt.subSize || 0.16, font: opt.font || FONT_SERIF, radius: opt.radius ?? 0.18, border: opt.border ?? true,
  }), x, y, z, { px: opt.px || 1024, glow: opt.glowGain ?? 1.35, ry: opt.ry || 0 });
}

export function buildAttractions(ctx) {
  const { Kit } = ctx;
  const out = [];
  for (const att of ATTRACTIONS) {
    const [x, z] = polar(att.a, FRONT_R);
    const k = new Kit(ctx).at(x, 0, z, att.a * DEG + Math.PI);
    BUILDERS[att.id](k, att, ctx);
    const ap = k.world(0, 0, att.front + 1.2);
    const out1 = k.world(0, 0, att.front + 5);
    const view = k.world(0, 0, att.front + 14.5);
    out.push({ att, approach: ap, exitPos: out1, viewPos: view, door: k.world(0, 0, 0) });
  }
  // 游戏厅门口的五台小亭
  GAMES.forEach((g, i) => {
    const a = 52 + i * 4.6;
    const [x, z] = polar(a, 54.2);
    const k = new Kit(ctx).at(x, 0, z, a * DEG + Math.PI);
    kiosk(k, g, ctx);
    out.push({ att: { ...g, kiosk: true, parent: "arcade", sub: "霓虹游戏厅 · 小游戏亭" }, approach: k.world(0, 0, 2.2), exitPos: k.world(0, 0, 4.5), viewPos: k.world(0, 0, 8), door: k.world(0, 0, 0), small: true });
  });
  return out;
}

/* ======================= 潮汐码头 · 沉没之后 ======================= */
function tide(k, att, ctx) {
  const W = 20, D = 15, H = 8.5;
  k.box(W, H, D, "#2f5f6c", 0, 0, -D / 2);
  for (let y = 0.8; y < H; y += 0.75) k.box(W + 0.06, 0.07, D + 0.06, "#244a55", 0, y, -D / 2); // 木板缝
  k.box(W + 0.3, 0.8, D + 0.3, "#5a4a3a", 0, 0, -D / 2); // 石基
  // 山墙屋顶（屋脊沿 z）
  k.prism(W + 1.4, 5.2, D + 1.2, "#8f3b2c", 0, H, -D / 2, { key: "flat" });
  k.prism(W - 1.5, 3.8, 0.2, "#2f5f6c", 0, H, 0.2);
  k.cyl(1.0, 1.0, 0.15, "#ffd49a", 0, H + 1.8, 0.62, { seg: 16, rx: -Math.PI / 2, key: "win" });
  k.put(new THREE.TorusGeometry(1.05, 0.12, 6, 20), "#d9c7a8", 0, H + 1.8, 0.7); // 山墙圆窗简化
  // 门：大仓库门，琥珀色光
  doorway(k, att, 5, 5.2, 0.15, "#d9c7a8");
  // 两侧：电影海报灯箱 + 窗 + 救生圈
  for (const sx of [-1, 1]) {
    k.box(2.9, 4.0, 0.25, "#1a1410", sx * 4.6, 1.2, 0.05);
    k.sign(2.6, 3.7, (c, Wc, Hc) => drawPoster(c, Wc, Hc, sx > 0), sx * 4.6, 3.2, 0.2, { px: 256, glow: 1.3 });
    k.box(1.6, 2.0, 0.12, "#ffd59a", sx * 7.9, 3.0, 0.04, { key: "win" });
    k.box(2.0, 0.18, 0.3, "#d9c7a8", sx * 7.9, 2.85, 0.1);
    for (let q = 0; q < 4; q++) k.put(new THREE.TorusGeometry(0.55, 0.16, 6, 10, Math.PI / 2), q % 2 ? "#ffffff" : "#ff5a2a", sx * 7.9, 6.3, 0.2, { rz: (q * Math.PI) / 2 });
  }
  mainSign(k, att, 9.5, 2.0, 0, 6.6, 0.32, { bg: "#0d2430", accent: "#f2b86b", fg: "#ffe8c4" });
  // 「新剧场」悬浮徽章（动画：上下浮动）
  const badge = k.sign(3.6, 1.6, (c, Wc, Hc) => {
    rr(c, 6, 6, Wc - 12, Hc - 12, Hc * 0.3);
    const g = c.createLinearGradient(0, 0, Wc, 0); g.addColorStop(0, "#ff7a45"); g.addColorStop(1, "#ffb547");
    c.fillStyle = g; c.fill();
    c.lineWidth = 6; c.strokeStyle = "#fff3d6"; c.stroke();
    c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${Hc * 0.44}px ${FONT_SANS}`; c.fillText("★ 新剧场", Wc / 2, Hc * 0.44);
    c.font = `700 ${Hc * 0.17}px ${FONT_SANS}`; c.fillText("NEW · 互动电影", Wc / 2, Hc * 0.77);
  }, 0, 15.2, -1, { px: 512, glow: 1.4, double: true });
  ctx.bobbers.push({ mesh: badge, base: badge.matrix.clone(), amp: 0.35, speed: 1.6 });
  // 码头吊车
  const cr = k.at(W / 2 + 3, 0, -3);
  cr.box(1.2, 13, 1.2, "#d9a13a", 0, 0, 0);
  for (let y = 1; y < 13; y += 1.6) cr.box(1.3, 0.1, 1.3, "#7a5a2a", 0, y, 0, { ry: 0.0 });
  cr.box(9, 0.9, 0.9, "#d9a13a", -2.5, 12.2, 0, { ry: 0 });
  cr.box(0.06, 5, 0.06, "#333", -6.2, 7.4, 0);
  cr.box(1.4, 0.8, 1.4, "#c0563f", -6.2, 6.8, 0);
  k.colBox(1.6, 1.6, W / 2 + 3, -3);
  // 货箱、系缆桩、渔网
  const cc = ["#a86a3a", "#4a7a8c", "#c0563f", "#8c7a4a"];
  for (let i = 0; i < 7; i++) {
    const x = -W / 2 - 2.5 + (i % 3) * 1.3, z = -2 + Math.floor(i / 3) * 1.4, y = i >= 6 ? 1.2 : 0;
    k.box(1.2, 1.2, 1.2, cc[i % 4], x, y, z, { ry: R() * 0.3 });
  }
  k.colBox(4.2, 3.2, -W / 2 - 1.2, -0.6);
  for (const sx of [-1, 1]) k.cyl(0.25, 0.3, 0.7, "#2b2b2b", sx * 4, 0, 2.2, { seg: 8 });
  k.colBox(W + 0.4, D, 0, -D / 2);

  // ---- 湖里：半淹的屋顶（沉没之后）、灯塔 ----
  const roofs = [[156, 30, 6, 7, 1.4], [160, 26, 5, 5, 2.4], [194, 29.5, 7, 6, 0.8], [167, 20.5, 4, 4, 3.2], [158, 33, 5, 5, 4.2], [203, 33.5, 4, 5, 5.0], [197, 32, 5, 8, 2.0], [205, 25.5, 6, 5, 1.2], [150, 25, 4.5, 4.5, 0.5], [214, 30.5, 5, 6, 1.8]];
  const lk = new ctx.Kit(ctx);
  for (const [a, r, w, d, top] of roofs) {
    const [x, z] = polar(a, r);
    const b = lk.at(x, 0, z, a * DEG + R() * 0.4);
    const wallC = ["#c9b8a0", "#9fb0b8", "#d4c0a8", "#b8a690"][Math.floor(R() * 4)];
    b.box(w, top + 3, d, wallC, 0, -3, 0);
    b.box(w + 0.3, 0.4, d + 0.3, "#7a7064", 0, top, 0);
    b.box(w - 0.6, 0.5, d - 0.6, "#5d5850", 0, top - 0.1, 0);
    for (let i = 0; i < Math.floor(w / 1.4); i++) b.box(0.7, 0.8, 0.08, "#ffcf8a", -w / 2 + 0.8 + i * 1.4, top - 1.1, d / 2 + 0.02, { key: "win" });
    if (R() < 0.6) { b.cyl(0.8, 0.8, 1.6, "#7a8a90", w / 4, top + 0.4, -d / 4, { seg: 10 }); b.cone(0.9, 0.6, "#5a6a70", w / 4, top + 2.0, -d / 4, { seg: 10 }); }
    if (R() < 0.5) b.box(0.06, 2.4, 0.06, "#444", -w / 3, top + 0.4, d / 4);
  }
  // 一盏露出水面的老路灯
  const [lx, lz] = polar(168, 24);
  lk.cyl(0.07, 0.09, 3.2, "#2c3a3e", lx, -0.6, lz, { seg: 6 });
  lk.sphere(0.25, "#ffd9a0", lx, 2.75, lz, { key: "lamp", w: 8, h: 6 });
  // 灯塔
  const [tx, tz] = polar(184, 23.5);
  const lh = lk.at(tx, 0, tz);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; lh.ico(1.0 + R() * 0.9, "#7d7a70", Math.sin(a) * 2.4, -0.2, Math.cos(a) * 2.4, { sym: 0.7 }); }
  lh.cyl(2.4, 2.8, 0.9, "#8a867a", 0, -0.5, 0, { seg: 10, key: "flat" });
  const lhH = 13;
  for (let i = 0; i < 5; i++) lh.cyl(1.55 - (i + 1) * 0.12, 1.55 - i * 0.12, lhH / 5, i % 2 ? "#c8423a" : "#f4f0e6", 0, 0.4 + (i * lhH) / 5, 0, { seg: 14 });
  lh.cyl(1.25, 1.25, 0.3, "#333", 0, lhH + 0.4, 0, { seg: 14 });
  lh.cyl(0.85, 0.85, 1.4, "#fff4c8", 0, lhH + 0.7, 0, { seg: 12, key: "lamp" });
  lh.cone(1.15, 1.2, "#c8423a", 0, lhH + 2.1, 0, { seg: 12 });
  lh.sphere(0.18, "#e3b866", 0, lhH + 3.4, 0, { key: "metal", w: 6, h: 4 });
  ctx.lighthouse = lh.world(0, lhH + 1.4, 0);
}

function drawPoster(c, W, H, alt) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, alt ? "#f2b86b" : "#1c2a44"); g.addColorStop(0.55, alt ? "#c0604a" : "#3a5a7a"); g.addColorStop(1, "#0a1622");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!alt) { c.strokeStyle = "rgba(200,220,255,.35)"; c.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const x = Math.random() * W, y = Math.random() * H * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 18); c.stroke(); } }
  else { c.fillStyle = "#ffe2a8"; c.beginPath(); c.arc(W * 0.5, H * 0.38, W * 0.16, 0, 7); c.fill(); }
  // 被淹的城市天际线
  c.fillStyle = "#0a1622";
  const bs = [[0.05, 0.2], [0.18, 0.32], [0.3, 0.16], [0.42, 0.4], [0.58, 0.24], [0.7, 0.34], [0.84, 0.2]];
  for (const [x, h] of bs) c.fillRect(W * x, H * (0.66 - h * 0.5), W * 0.1, H);
  c.fillStyle = "rgba(90,160,190,.55)"; c.fillRect(0, H * 0.62, W, H);
  c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `900 ${W * 0.19}px ${FONT_SERIF}`; c.fillText("沉没之后", W / 2, H * 0.14);
  c.font = `700 ${W * 0.07}px ${FONT_SANS}`; c.fillText(alt ? "AFTER THE TIDE · 序章" : "互动电影 · 新剧场", W / 2, H * 0.24);
  c.font = `700 ${W * 0.08}px ${FONT_SANS}`; c.fillStyle = "#f2b86b"; c.fillText(alt ? "约 5 分钟" : "现正上映", W / 2, H * 0.88);
  c.strokeStyle = "#f2b86b"; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
}

/* ======================= 星海天文台 ======================= */
function cosmos(k, att, ctx) {
  const r = 9, cz = -12.5;
  k.cyl(r, r, 7, "#eef0f7", 0, 0, cz, { seg: 32 });
  k.cyl(r + 0.25, r + 0.25, 0.6, "#2f3d7a", 0, 6.6, cz, { seg: 32 });
  k.cyl(r + 0.4, r + 0.4, 0.8, "#c9cfdc", 0, 0, cz, { seg: 32 });
  // 圆顶（金属感）
  k.sphere(r, "#dfe6f3", 0, 7.2, cz, { geo: new THREE.SphereGeometry(0.5, 32, 12, 0, TAU, 0, Math.PI / 2), key: "metal" });
  // 观测缝（深色窄楔）
  k.sphere(r + 0.06, "#121a3a", 0, 7.2, cz, { geo: new THREE.SphereGeometry(0.5, 4, 12, Math.PI / 2 - 0.12, 0.24, 0, Math.PI / 2 * 0.96) });
  // 望远镜伸出观测缝
  k.cyl(0.75, 0.9, 8, "#c9d2e6", 0, 9.5, cz + 2.0, { seg: 12, rx: 0.8 });
  k.cyl(0.95, 0.95, 0.5, "#2f3d7a", 0, 9.5 + Math.cos(0.8) * 7.6, cz + 2.0 + Math.sin(0.8) * 7.6, { seg: 12, rx: 0.8 });
  // 门廊
  k.box(8, 5.6, 4.6, "#2f3d7a", 0, 0, -2.3);
  k.box(8.6, 0.5, 5.0, "#e3e8f4", 0, 5.6, -2.3);
  doorway(k, att, 3.2, 4.0, 0.1, "#e3e8f4");
  mainSign(k, att, 10, 2.1, 0, 7.2, 0.4, { bg: "#0b1233", accent: "#86a8ff", fg: "#e8eeff" });
  // 基座上的星点
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU + R() * 0.1, y = 1.2 + R() * 5;
    const [x, z] = [Math.sin(a) * (r + 0.03), Math.cos(a) * (r + 0.03)];
    const s = 0.1 + R() * 0.16;
    k.box(s, s, 0.05, R() < 0.3 ? "#ffd98a" : "#bcd0ff", x, y, cz + z, { ry: a, key: "neon" });
  }
  // 门前：行星仪雕塑
  const o = k.at(7.5, 0, 5.5);
  o.cyl(0.8, 1.0, 0.8, "#2f3d7a", 0, 0, 0, { seg: 12 });
  o.cyl(0.08, 0.08, 3.4, "#c9923f", 0, 0.8, 0, { seg: 6, key: "metal" });
  o.sphere(0.7, "#ffcf5a", 0, 4.4, 0, { key: "lamp" });
  [[1.6, "#9fb0c8", 0.25], [2.4, "#e3a86a", 0.35], [3.3, "#6aa8e8", 0.4], [4.2, "#d8644a", 0.3]].forEach(([d, c, s], i) => {
    const a = i * 1.7;
    o.put(new THREE.TorusGeometry(d, 0.025, 4, 48), "#c9923f", 0, 4.4, 0, { rx: Math.PI / 2, key: "metal" });
    o.sphere(s, c, Math.sin(a) * d, 4.4, Math.cos(a) * d, { w: 10, h: 8 });
  });
  k.colCircle(1.2, 7.5, 5.5);
  k.colCircle(r + 0.5, 0, cz);
  k.colBox(8.6, 5, 0, -2.4);
}

/* ======================= 世界之树温室 ======================= */
function flora(k, att, ctx) {
  const L = 16, r = 6.5, cz = -L / 2 - 1.5;
  // 拱形玻璃廊（半圆柱，轴沿 z）
  k.box(2 * r + 0.6, 0.6, L + 0.4, "#e8e4da", 0, 0, cz);
  k.cyl(r, r, L, "#cfeee0", 0, 0.6, cz + L / 2, { seg: 16, theta0: -Math.PI / 2, theta: Math.PI, rx: -Math.PI / 2, key: "glass", open: true });
  for (let i = 0; i <= 6; i++) {
    const z = cz - L / 2 + (i * L) / 6;
    k.put(new THREE.TorusGeometry(r + 0.05, 0.09, 4, 20, Math.PI), "#ffffff", 0, 0.6, z, { key: "std" });
  }
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; k.box(0.12, 0.12, L, "#ffffff", Math.cos(a) * (r + 0.05), 0.6 + Math.sin(a) * (r + 0.05) - 0.06, cz); }
  // 后部大圆顶
  const dz = cz - L / 2 - 4;
  k.cyl(8.5, 8.5, 3, "#e8e4da", 0, 0, dz, { seg: 20 });
  k.sphere(8.3, "#d6f2e4", 0, 3, dz, { geo: new THREE.SphereGeometry(0.5, 20, 10, 0, TAU, 0, Math.PI / 2), key: "glass" });
  for (let i = 0; i < 10; i++) k.put(new THREE.TorusGeometry(8.35, 0.08, 4, 16, Math.PI), "#ffffff", 0, 3, dz, { ry: (i / 10) * Math.PI });
  k.sphere(0.5, "#ffffff", 0, 11.3, dz, { w: 8, h: 6 });
  // 世界之树（从圆顶里长出来）
  const t = k.at(0, 3, dz);
  t.cyl(0.9, 1.6, 9, "#6b4a2e", 0, 0, 0, { seg: 9, key: "flat" });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; t.cyl(0.25, 0.5, 4.5, "#6b4a2e", Math.sin(a) * 0.9, 6, Math.cos(a) * 0.9, { seg: 6, rx: Math.cos(a) * 0.8, rz: -Math.sin(a) * 0.8 }); }
  const leaves = ["#5fbf6a", "#7ad17a", "#4aa860", "#f2a6c2", "#9be08a"];
  for (let i = 0; i < 16; i++) {
    const a = R() * TAU, d = 1.5 + R() * 4.5;
    t.ico(2 + R() * 1.8, leaves[i % leaves.length], Math.sin(a) * d, 9 + R() * 4.5, Math.cos(a) * d, { sym: 0.75, detail: 1 });
  }
  // 门厅
  k.box(5.6, 4.6, 3.2, "#e8e4da", 0, 0, -1.6);
  k.box(6.0, 0.3, 3.6, "#5fae7a", 0, 4.4, -1.6);
  k.prism(6.2, 1.6, 3.6, "#d8f2e4", 0, 4.6, -1.6, { key: "glass" });
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.5, 3.4, 0.08, "#bfeee0", sx * (1.9 + i * 0.01), 0.6, 0.02, { key: "glass" });
  doorway(k, att, 2.8, 3.4, 0.05, "#ffffff");
  mainSign(k, att, 7.6, 1.6, 0, 5.4, 0.35, { bg: "#0f2a1c", accent: "#86e3a9", fg: "#eafff0" });
  // 两侧花坛
  const fc = ["#ff7aa2", "#ffd34d", "#ffffff", "#c69cff", "#ff9a5a", "#7ad1ff"];
  for (const sx of [-1, 1]) {
    k.box(4.4, 0.45, 3.2, "#5a3f2c", sx * 5.6, 0, 1.6);
    for (let i = 0; i < 26; i++) k.sphere(0.16 + R() * 0.08, fc[Math.floor(R() * fc.length)], sx * 5.6 + (R() - 0.5) * 4, 0.6 + R() * 0.2, 1.6 + (R() - 0.5) * 2.9, { w: 5, h: 4 });
    for (let i = 0; i < 10; i++) k.ico(0.28, "#4f8f40", sx * 5.6 + (R() - 0.5) * 4, 0.5, 1.6 + (R() - 0.5) * 2.9, { sym: 0.6 });
    k.colBox(4.4, 3.2, sx * 5.6, 1.6);
  }
  k.colBox(2 * r + 0.6, L + 0.4, 0, cz);
  k.colCircle(8.6, 0, dz);
  k.colBox(5.8, 3.4, 0, -1.6);
}

/* ======================= 水族馆 ======================= */
function aquarium(k, att, ctx) {
  const R0 = 16, cz = -R0, H = 9;
  // 弧形蓝玻璃外墙
  k.cyl(R0, R0, H, "#5cc4e6", 0, 0, cz, { seg: 24, theta0: -50 * DEG, theta: 100 * DEG, open: true, key: "glass" });
  // 内墙（深蓝，让玻璃后面有「水」的深度）
  k.cyl(R0 - 3, R0 - 3, H, "#0f4f74", 0, 0, cz, { seg: 24, theta0: -60 * DEG, theta: 120 * DEG, open: true, key: "std2" });
  k.cyl(R0, R0, 0.6, "#e9f6fb", 0, 0, cz, { seg: 24, theta0: -50 * DEG, theta: 100 * DEG });
  // 竖向白色肋
  for (let i = 0; i <= 10; i++) {
    const a = -50 * DEG + (i / 10) * 100 * DEG;
    k.box(0.22, H, 0.3, "#f2fbff", Math.sin(a) * R0, 0, cz + Math.cos(a) * R0, { ry: a });
  }
  // 波浪形屋顶
  for (let i = 0; i < 24; i++) {
    const a = -55 * DEG + (i / 23) * 110 * DEG;
    const y = H + 0.4 + Math.sin(i * 0.9) * 0.45;
    k.box(2.3, 0.35, 5.2, "#f6fbff", Math.sin(a) * (R0 - 1.2), y, cz + Math.cos(a) * (R0 - 1.2), { ry: a });
  }
  k.box(26, H + 0.4, 10, "#2a6f8f", 0, 0, cz - 4); // 后部主体
  // 门：白色拱门
  k.box(6, 6.5, 1.6, "#f2fbff", 0, 0, -0.4);
  doorway(k, att, 3.2, 4.5, 0.45, "#f2fbff", { arch: true });
  // 鱼形招牌
  k.sign(9, 4, (c, W, Hh) => {
    c.save();
    c.translate(W * 0.47, Hh / 2);
    const g = c.createLinearGradient(-W * 0.4, 0, W * 0.4, 0);
    g.addColorStop(0, "#2fc4c0"); g.addColorStop(1, "#5fd6ff");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-W * 0.42, 0);
    c.bezierCurveTo(-W * 0.2, -Hh * 0.5, W * 0.22, -Hh * 0.46, W * 0.34, 0);
    c.bezierCurveTo(W * 0.22, Hh * 0.46, -W * 0.2, Hh * 0.5, -W * 0.42, 0);
    c.fill();
    c.beginPath(); // 尾
    c.moveTo(W * 0.3, 0); c.lineTo(W * 0.49, -Hh * 0.36); c.lineTo(W * 0.45, 0); c.lineTo(W * 0.49, Hh * 0.36); c.closePath(); c.fill();
    c.lineWidth = 10; c.strokeStyle = "#ffffff"; c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(-W * 0.31, -Hh * 0.06, Hh * 0.07, 0, 7); c.fill();
    c.fillStyle = "#0b3a4a"; c.beginPath(); c.arc(-W * 0.31, -Hh * 0.06, Hh * 0.035, 0, 7); c.fill();
    c.fillStyle = "#ffffff"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${Hh * 0.3}px ${FONT_SERIF}`; c.fillText("水族馆", W * 0.0, -Hh * 0.02);
    c.font = `700 ${Hh * 0.09}px ${FONT_SANS}`; c.fillText("AQUARIUM", 0, Hh * 0.2);
    c.restore();
  }, 0, H + 3.2, -0.6, { px: 1024, glow: 1.35 });
  // 门前的气泡雕塑
  for (let i = 0; i < 9; i++) {
    const sx = i < 5 ? -1 : 1;
    k.sphere(0.35 + R() * 0.55, "#bff0ff", sx * (5.5 + R() * 2), 0.5 + R() * 3.6, 2 + R() * 1.5, { key: "glass", w: 12, h: 8 });
  }
  for (const sx of [-1, 1]) { k.cyl(0.9, 1.1, 0.5, "#e9f6fb", sx * 6.5, 0, 2.7, { seg: 14 }); k.colCircle(1.2, sx * 6.5, 2.7); }
  ctx.fishTank = { center: k.world(0, 0, cz), r: R0 - 1.5, yaw: k.yaw };
  k.colCircle(R0 + 0.2, 0, cz);
  k.colBox(26, 10, 0, cz - 4);
  k.colBox(6, 1.6, 0, -0.4);
}

/* ======================= 名画美术馆 ======================= */
function gallery(k, att, ctx) {
  const W = 22;
  for (let i = 0; i < 3; i++) k.box(W - i * 0.9, 0.22, 7.2 - i * 0.9, "#e8e0cc", 0, i * 0.22, -3.6 - i * 0.45);
  const cz = -6.6;
  // 柱廊
  for (let i = 0; i < 6; i++) {
    const x = -8.5 + i * 3.4;
    k.cyl(0.6, 0.6, 0.4, "#e6dcc6", x, 0.66, -3.6, { seg: 10 });
    k.cyl(0.48, 0.55, 7.6, "#f1e9d6", x, 1.0, -3.6, { seg: 12 });
    k.box(1.3, 0.4, 1.3, "#e6dcc6", x, 8.6, -3.6);
  }
  k.box(W, 1.5, 6.4, "#ece3cf", 0, 9.0, -4.6);
  k.prism(W + 0.4, 3.4, 6.8, "#ece3cf", 0, 10.5, -4.6);
  k.prism(W - 2.4, 2.4, 0.2, "#d8ccb0", 0, 10.85, -1.15);
  k.box(W + 0.6, 0.3, 7, "#d8ccb0", 0, 10.5, -4.6);
  // 主体
  k.box(W - 2, 10.5, 14, "#efe7d4", 0, 0, cz - 7);
  doorway(k, att, 3.4, 5.2, cz + 0.05, "#d8ccb0");
  for (const sx of [-1, 1]) {
    k.box(1.6, 3.0, 0.1, "#ffe6b0", sx * 6.5, 2.4, cz + 0.02, { key: "win" });
    // 侧翼
    k.box(8, 7.5, 12, "#e9dfca", sx * 14.5, 0, cz - 5);
    k.box(8.4, 0.5, 12.4, "#d8ccb0", sx * 14.5, 7.5, cz - 5);
    for (let i = 0; i < 2; i++) k.box(1.4, 3.2, 0.1, "#ffe6b0", sx * (12.5 + i * 4), 2.2, cz + 1.02, { key: "win" });
    k.colBox(8, 12, sx * 14.5, cz - 5);
  }
  mainSign(k, att, 12, 1.25, 0, 9.75, -1.38, { bg: "#ece3cf", fg: "#6a4a1a", accent: "#b38a3a", glow: 0, titleSize: 0.62, sub: "", border: false });
  // 两幅垂幅（程序化「名画」）
  const banner = (x, style) => k.sign(2.2, 5.6, (c, Wc, Hc) => {
    const g = c.createLinearGradient(0, 0, 0, Hc);
    if (style === 0) { g.addColorStop(0, "#1c2a6a"); g.addColorStop(1, "#0a1030"); }
    else { g.addColorStop(0, "#6aa08a"); g.addColorStop(1, "#2a5040"); }
    c.fillStyle = g; c.fillRect(0, 0, Wc, Hc);
    if (style === 0) { // 星夜漩涡
      c.strokeStyle = "#ffd36a"; c.lineWidth = 6;
      for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(Wc * (0.3 + (i % 3) * 0.2), Hc * (0.15 + i * 0.07), 18 + i * 4, i, i + 4); c.stroke(); }
      c.fillStyle = "#ffe8a0"; c.beginPath(); c.arc(Wc * 0.75, Hc * 0.12, 24, 0, 7); c.fill();
      c.fillStyle = "#14301e"; c.beginPath(); c.moveTo(Wc * 0.15, Hc); c.quadraticCurveTo(Wc * 0.2, Hc * 0.45, Wc * 0.3, Hc * 0.4); c.quadraticCurveTo(Wc * 0.36, Hc * 0.6, Wc * 0.45, Hc); c.fill();
    } else { // 睡莲池
      for (let i = 0; i < 26; i++) { c.fillStyle = ["#e9a6c0", "#f6f0d8", "#8fc0a0", "#4f8a70"][i % 4]; c.beginPath(); c.ellipse(R() * Wc, R() * Hc * 0.85, 10 + R() * 18, 5 + R() * 8, 0, 0, 7); c.fill(); }
    }
    c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, Hc * 0.84, Wc, Hc * 0.16);
    c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `700 ${Wc * 0.13}px ${FONT_SERIF}`;
    c.fillText(style === 0 ? "星夜特展" : "睡莲特展", Wc / 2, Hc * 0.93);
  }, x, 5.2, -3.1, { px: 256, glow: 1.15 });
  banner(-5.1, 0); banner(5.1, 1);
  // 门前石狮简化为两座方尖碑
  for (const sx of [-1, 1]) {
    k.box(1.2, 0.8, 1.2, "#d8ccb0", sx * 9.8, 0, 1.4);
    k.cone(0.45, 4.2, "#e6dcc6", sx * 9.8, 0.8, 1.4, { seg: 4, ry: Math.PI / 4 });
    k.colBox(1.2, 1.2, sx * 9.8, 1.4);
  }
  k.colBox(W, 7.2, 0, -3.6);
  k.colBox(W - 2, 14, 0, cz - 7);
}

/* ======================= 书房 · 万卷楼 ======================= */
function books(k, att, ctx) {
  const W = 17, D = 12, H = 11;
  const brick = "#9a4a35";
  k.box(W, H, D, brick, 0, 0, -D / 2, { key: "brick" });
  k.box(W + 0.4, 0.9, D + 0.4, "#5a3a2a", 0, 0, -D / 2);
  k.box(W + 0.5, 0.35, D + 0.5, "#e8dcc4", 0, 5.4, -D / 2);
  k.box(W + 0.6, 0.45, D + 0.6, "#e8dcc4", 0, H, -D / 2);
  // 木构山墙
  k.prism(W + 0.6, 5.5, D + 0.8, "#3a3f4a", 0, H + 0.45, -D / 2, { key: "flat" });
  k.prism(W - 1.6, 4.4, 0.3, "#efe2c6", 0, H + 0.45, 0.25);
  for (const x of [-4, -1.4, 1.4, 4]) k.box(0.25, 4.4 - Math.abs(x) * 0.9, 0.12, "#4a2e1e", x, H + 0.45, 0.42);
  k.box(2.4, 1.2, 0.15, "#ffd28a", 0, H + 1.6, 0.44, { key: "win" });
  // 拱窗（两层）
  for (const row of [0, 1]) for (const x of [-6, -3, 3, 6]) {
    const y = row ? 6.4 : 1.6;
    k.box(1.6, 2.8, 0.12, "#ffcf7a", x, y, 0.02, { key: "win" });
    k.cyl(0.8, 0.8, 0.12, "#ffcf7a", x, y + 2.8, 0.1, { seg: 10, theta0: -Math.PI / 2, theta: Math.PI, rx: -Math.PI / 2, key: "win" });
    k.box(2.0, 0.2, 0.4, "#e8dcc4", x, y - 0.2, 0.15);
    k.box(0.12, 2.8, 0.16, "#4a2e1e", x, y, 0.08);
  }
  doorway(k, att, 3, 4.4, 0.05, "#4a2e1e", { arch: true });
  k.cyl(2.0, 2.0, 0.5, "#4a2e1e", 0, 4.9, -0.25, { seg: 12, theta0: -Math.PI / 2, theta: Math.PI, rx: -Math.PI / 2 });
  mainSign(k, att, 7.8, 1.5, 0, 9.0, 0.3, { bg: "#2a1a10", accent: "#d9b26a", fg: "#ffe9c0", title: "万卷楼", sub: "书房 · THE LIBRARY" });
  // 巨书堆雕塑
  const bk = k.at(-W / 2 - 2.6, 0, 1.5, 0.3);
  const covers = ["#7a2a20", "#1d2b45", "#23412f", "#c9a46a"];
  let y = 0;
  for (let i = 0; i < 4; i++) {
    const w = 3.2 - i * 0.3, d = 2.3 - i * 0.15, h = 0.7;
    const ry = (R() - 0.5) * 0.5;
    bk.box(w, h, d, covers[i], 0, y, 0, { ry });
    bk.box(w - 0.15, h - 0.16, d + 0.04, "#f3ead6", 0.05, y + 0.08, 0, { ry });
    y += h;
  }
  k.colCircle(1.9, -W / 2 - 2.6, 1.5);
  // 门边的书报亭式长椅
  for (const sx of [-1, 1]) { k.box(0.8, 0.9, 0.8, "#5a3a2a", sx * 3.2, 0, 1.0); k.box(0.9, 0.12, 0.9, "#d9b26a", sx * 3.2, 0.9, 1.0); k.colBox(0.8, 0.8, sx * 3.2, 1.0); }
  k.colBox(W + 0.4, D + 0.4, 0, -D / 2);
}

/* ======================= 染坊 · 传统色 ======================= */
function colors(k, att, ctx) {
  const W = 15, D = 11;
  k.box(W + 1.6, 0.7, D + 1.6, "#cfc6b4", 0, 0, -D / 2 - 0.6);
  k.box(W - 2, 5.0, D - 2.5, "#efe3cc", 0, 0.7, -D / 2 - 1.2); // 墙
  // 格窗
  for (const x of [-4.5, 4.5]) {
    k.box(2.6, 2.4, 0.1, "#ffd9a0", x, 2.2, -2.42, { key: "win" });
    for (let i = 0; i < 4; i++) k.box(0.06, 2.4, 0.14, "#6a2a20", x - 1 + i * 0.66, 2.2, -2.38);
    for (let i = 0; i < 4; i++) k.box(2.6, 0.06, 0.14, "#6a2a20", x, 2.2 + i * 0.66, -2.38);
  }
  // 红柱
  for (let i = 0; i < 4; i++) for (const z of [-1.3, -D + 0.3]) k.cyl(0.28, 0.3, 5.0, "#a8322a", -6.3 + i * 4.2, 0.7, z, { seg: 10 });
  // 额枋 + 彩画
  k.box(W, 0.7, 0.5, "#2f5b57", 0, 5.4, -1.3);
  k.box(W, 0.18, 0.55, "#e3b866", 0, 5.3, -1.3, { key: "metal" });
  // 重檐歇山（简化：两层四坡 + 翘角）
  const roofC = "#3a3d44";
  k.cone(11.6, 2.0, roofC, 0, 5.9, -D / 2 - 0.4, { seg: 4, ry: Math.PI / 4, sxm: 1.15, szm: 0.85, key: "flat" });
  k.box(W - 3, 2.4, D - 4, "#a8322a", 0, 7.0, -D / 2 - 0.4);
  k.cone(9.0, 3.6, roofC, 0, 9.2, -D / 2 - 0.4, { seg: 4, ry: Math.PI / 4, sxm: 1.2, szm: 0.8, key: "flat" });
  k.sphere(0.35, "#e3b866", 0, 12.75, -D / 2 - 0.4, { key: "metal", w: 8, h: 6 });
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    k.sphere(0.42, "#ff5a3a", cx * 7.6, 5.0, -D / 2 - 0.4 + cz * 5.0, { key: "lamp", sym: 1.25, w: 10, h: 8 });
  }
  doorway(k, att, 3, 4.2, -2.35, "#6a2a20");
  // 牌匾
  k.box(6.0, 1.5, 0.3, "#2a1a14", 0, 7.45, -2.35);
  k.sign(5.6, 1.25, (c, Wc, Hc) => drawSign(c, Wc, Hc, { bg: "#2a1a14", fg: "#ffd98a", accent: "#e3b866", title: "染坊 · 传统色", titleSize: 0.56, glow: 10, radius: 0.08 }), 0, 8.2, -2.19, { px: 1024, glow: 1.3 });
  // 晾布架 + 布条（布条在 life.js 里动）
  for (const sx of [-1, 1]) {
    const cx = sx * 8.8, cz = 3.2;
    for (const dx of [-2.6, 2.6]) k.cyl(0.09, 0.11, 6.4, "#8a7a4a", cx + dx, 0, cz, { seg: 6 });
    k.cyl(0.07, 0.07, 5.6, "#8a7a4a", cx, 6.2, cz, { seg: 6, rz: Math.PI / 2 });
    for (let i = 0; i < 5; i++) {
      const col = TRAD[(i + (sx > 0 ? 5 : 0)) % TRAD.length];
      ctx.cloth.push({ p: k.world(cx - 2.2 + i * 1.1, 6.15, cz), ry: k.yaw, color: col[1], h: 4.6 + R() * 0.8 });
    }
    k.colBox(6, 0.6, cx, cz);
    // 染缸
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * 1.6, z = cz + 2.4;
      k.cyl(0.6, 0.5, 0.9, "#5a4a3a", x, 0, z, { seg: 12 });
      k.cyl(0.52, 0.52, 0.05, TRAD[(i * 4 + (sx > 0 ? 2 : 0)) % TRAD.length][1], x, 0.86, z, { seg: 12 });
      k.colCircle(0.65, x, z);
    }
  }
  k.colBox(W + 1.6, D + 1.6, 0, -D / 2 - 0.6);
}

/* ======================= 霓虹游戏厅 ======================= */
function arcade(k, att, ctx) {
  const W = 22, D = 15, H = 11;
  k.box(W, H, D, "#241338", 0, 0, -D / 2);
  k.box(W + 0.4, 0.6, D + 0.4, "#160a24", 0, H, -D / 2);
  // 霓虹边线
  const neon = (w, h, d, c, x, y, z, o) => k.box(w, h, d, c, x, y, z, { ...o, key: "neon" });
  neon(W + 0.2, 0.18, 0.18, "#ff3fd8", 0, H - 0.2, 0.05);
  neon(W + 0.2, 0.18, 0.18, "#3ff0ff", 0, 0.9, 0.05);
  for (const sx of [-1, 1]) neon(0.18, H - 0.9, 0.18, sx < 0 ? "#3ff0ff" : "#ff3fd8", sx * (W / 2 + 0.05), 0.9, 0.05);
  // 斜向闪电条纹
  for (let i = 0; i < 5; i++) neon(0.16, 3.2, 0.12, ["#ffe14a", "#3ff0ff", "#ff3fd8", "#7aff7a", "#ff8a3f"][i], -9 + i * 0.7, 1.6, 0.06, { rz: 0.5 });
  for (let i = 0; i < 5; i++) neon(0.16, 3.2, 0.12, ["#ff8a3f", "#7aff7a", "#ff3fd8", "#3ff0ff", "#ffe14a"][i], 6.2 + i * 0.7, 1.6, 0.06, { rz: -0.5 });
  // 像素格窗
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) k.box(1.2, 1.2, 0.1, ["#ff6ad5", "#59f2ff", "#ffe14a"][(i + j) % 3], -8 + i * 3.2, 5.0 + j * 1.6, 0.03, { key: "neon" });
  doorway(k, att, 5, 4.4, 0.05, "#3a1f5a");
  // 大招牌（会闪）
  k.box(15, 3.4, 0.4, "#12081e", 0, 7.7, 0.1);
  const s = k.sign(14.4, 3.0, (c, Wc, Hc) => {
    c.fillStyle = "#12081e"; rr(c, 0, 0, Wc, Hc, 30); c.fill();
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${Hc * 0.5}px ${FONT_SANS}`;
    c.shadowColor = "#ff3fd8"; c.shadowBlur = 30;
    c.lineWidth = 8; c.strokeStyle = "#ff3fd8"; c.strokeText("霓虹游戏厅", Wc / 2, Hc * 0.42);
    c.fillStyle = "#ffe3fb"; c.fillText("霓虹游戏厅", Wc / 2, Hc * 0.42);
    c.shadowColor = "#3ff0ff"; c.font = `800 ${Hc * 0.16}px ${FONT_SANS}`; c.fillStyle = "#bffcff";
    c.fillText("W A N X I A N G   A R C A D E", Wc / 2, Hc * 0.8);
  }, 0, 9.4, 0.32, { px: 1024, glow: 1.5 });
  ctx.flashers.push(s);
  // 跑马灯泡
  for (let i = 0; i < 30; i++) {
    const t = i / 30, per = 2 * (15 + 3.4);
    let d = t * per, x, y;
    if (d < 15) { x = -7.5 + d; y = 11.4; } else if (d < 18.4) { x = 7.5; y = 11.4 - (d - 15); } else if (d < 33.4) { x = 7.5 - (d - 18.4); y = 8.0; } else { x = -7.5; y = 8.0 + (d - 33.4); }
    ctx.bulbs.push(k.world(x, y, 0.36));
  }
  // 屋顶的星
  k.sign(5.4, 5.4, (c, Wc) => {
    c.translate(Wc / 2, Wc / 2);
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? Wc * 0.2 : Wc * 0.46, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath();
    c.fillStyle = "#ffe14a"; c.shadowColor = "#ffb000"; c.shadowBlur = 30; c.fill();
    c.lineWidth = 10; c.strokeStyle = "#fff6c0"; c.stroke();
  }, 6.5, H + 3.4, -1.5, { px: 256, glow: 1.6, double: true });
  k.box(0.2, 2.2, 0.2, "#333", 6.5, H + 0.6, -1.5);
  k.colBox(W, D, 0, -D / 2);
}

/* ======================= 机甲机库（施工中） ======================= */
function mech(k, att, ctx) {
  const r = 11, L = 22, cz = -L / 2 - 0.5;
  // 拱形机库（半圆柱，轴沿 z）
  k.cyl(r, r, L, "#8d969e", 0, 0, cz + L / 2, { seg: 18, theta0: -Math.PI / 2, theta: Math.PI, rx: -Math.PI / 2, key: "std2", open: true });
  for (let i = 0; i <= 11; i++) k.put(new THREE.TorusGeometry(r + 0.08, 0.14, 4, 18, Math.PI), "#6d767e", 0, 0, cz - L / 2 + (i * L) / 11);
  // 正面山墙（半圆）+ 大门洞
  const gable = new THREE.CircleGeometry(r, 24, 0, Math.PI);
  k.put(gable, "#b9c0c6", 0, 0, cz + L / 2 + 0.05);
  k.box(11, 9, 0.3, "#15171b", 0, 0, cz + L / 2 + 0.1);
  // 半开的门板（黄黑警示条在招牌贴图里）
  for (const sx of [-1, 1]) k.box(3.2, 9.4, 0.5, "#c7a43a", sx * 6.6, 0, cz + L / 2 + 0.4);
  // 门里：盖着篷布的巨大轮廓
  k.box(4, 4, 3, "#3a4a3a", 0, 0, cz + 4);
  k.box(5.2, 4.2, 3.4, "#44563f", 0, 4, cz + 4);
  k.sphere(1.4, "#3a4a3a", 0, 9.4, cz + 4, { w: 8, h: 6 });
  k.box(1.4, 4.2, 1.4, "#3a4a3a", -3.4, 3.8, cz + 4, { rz: 0.15 });
  k.box(1.4, 4.2, 1.4, "#3a4a3a", 3.4, 3.8, cz + 4, { rz: -0.15 });
  // 施工围挡 + 警示牌
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = sx * (2.0 + i * 2.2);
    k.box(2.0, 1.1, 0.12, i % 2 ? "#ffd23a" : "#ff8a2a", x, 0, 2.2);
    k.box(0.1, 1.2, 0.5, "#333", x - 1, 0, 2.2);
  }
  k.colBox(13.5, 0.6, 0, 2.2);
  k.sign(7, 2.0, (c, Wc, Hc) => {
    c.fillStyle = "#1a1a1a"; c.fillRect(0, 0, Wc, Hc);
    c.save(); c.beginPath(); c.rect(0, 0, Wc, Hc * 0.16); c.rect(0, Hc * 0.84, Wc, Hc * 0.16); c.clip();
    for (let x = -Hc; x < Wc + Hc; x += 60) { c.fillStyle = "#ffcc00"; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x + 30 - Hc, Hc); c.lineTo(x - Hc, Hc); c.fill(); }
    c.restore();
    c.fillStyle = "#ffcc00"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${Hc * 0.36}px ${FONT_SANS}`; c.fillText("施工中 · 即将开放", Wc / 2, Hc * 0.44);
    c.font = `700 ${Hc * 0.12}px ${FONT_SANS}`; c.fillStyle = "#fff"; c.fillText("UNDER CONSTRUCTION · COMING SOON", Wc / 2, Hc * 0.7);
  }, 0, 1.7, 2.3, { px: 512, glow: 1.2 });
  mainSign(k, att, 9, 1.9, 0, 10.1, cz + L / 2 + 0.4, { bg: "#20252b", accent: "#ffb000", fg: "#fff2cc", sub: "MECH HANGAR" });
  // 雪糕筒
  for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4 + R() * 0.4; k.cone(0.28, 0.75, "#ff6a1a", x, 0, 3.6, { seg: 8 }); k.box(0.62, 0.06, 0.62, "#ff6a1a", x, 0, 3.6); k.cyl(0.2, 0.23, 0.12, "#ffffff", x, 0.35, 3.6, { seg: 8 }); }
  // 脚手架（右侧）
  const sc = k.at(r + 2.2, 0, cz + 4);
  for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 4; iz++) sc.cyl(0.06, 0.06, 12, "#9aa4ae", ix * 1.8, 0, iz * 2.4, { seg: 5 });
  for (let lv = 1; lv <= 4; lv++) {
    const y = lv * 2.8;
    for (let ix = 0; ix < 3; ix++) sc.box(0.08, 0.08, 7.2, "#9aa4ae", ix * 1.8, y, 3.6);
    for (let iz = 0; iz < 4; iz++) sc.box(3.6, 0.08, 0.08, "#9aa4ae", 1.8, y, iz * 2.4);
    sc.box(3.8, 0.08, 7.4, "#b0844a", 1.8, y + 0.08, 3.6);
    sc.box(0.06, 3.0, 0.06, "#9aa4ae", 0.9, y - 2.8, 1.2 + (lv % 2) * 2.4, { rx: 0.7 });
  }
  k.colBox(4.6, 8.2, r + 4, cz + 7.6);
  // 塔吊（吊臂会慢慢转）
  const [cx, , czw] = [r + 8, 0, cz - 4];
  k.box(1.4, 26, 1.4, "#ffb000", cx, 0, czw);
  for (let y = 1.5; y < 26; y += 2.2) k.box(1.5, 0.12, 1.5, "#c88a00", cx, y, czw);
  k.box(2.4, 2.0, 2.4, "#2a2a2a", cx, 26, czw);
  k.colBox(2, 2, cx, czw);
  ctx.crane = { pos: k.world(cx, 28, czw) };
  k.colBox(2 * r + 0.6, L, 0, cz);
}

/* ======================= 游戏亭 ======================= */
function kiosk(k, g, ctx) {
  k.box(2.4, 2.3, 1.8, "#1e1230", 0, 0, -0.9);
  k.box(2.6, 0.2, 2.4, g.color, 0, 2.3, -0.8, { key: "neon" });
  k.box(2.8, 0.25, 2.6, "#2a1a40", 0, 2.5, -0.8);
  k.box(1.6, 1.0, 0.08, g.color, 0, 1.05, 0.02, { key: "neon" });
  k.box(1.9, 0.2, 0.5, "#3a2a50", 0, 0.85, 0.2);
  for (const sx of [-0.4, 0, 0.4]) k.cyl(0.07, 0.07, 0.12, ["#ff4a6a", "#ffe14a", "#4affb0"][Math.round(sx * 2.5 + 1)], sx, 1.05, 0.32, { seg: 6 });
  k.sign(1.5, 1.5, (c, W) => {
    c.beginPath(); c.arc(W / 2, W / 2, W * 0.46, 0, 7);
    c.fillStyle = "#12081e"; c.fill();
    c.lineWidth = W * 0.05; c.strokeStyle = g.color; c.shadowColor = g.color; c.shadowBlur = 20; c.stroke();
    c.shadowBlur = 0; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 ${W * 0.5}px ${FONT_SERIF}`; c.fillText(g.glyph, W / 2, W * 0.53);
  }, 0, 3.6, -0.8, { px: 256, glow: 1.5, double: true });
  k.colBox(2.4, 1.9, 0, -0.9);
}

const BUILDERS = { tide, cosmos, flora, aquarium, gallery, books, colors, arcade, mech };
