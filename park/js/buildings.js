/*
 * 万象乐园 · 九座景点建筑
 * 每座建筑都在本地坐标里搭：门口在原点，+z 朝向湖心（游客来的方向），建筑向 -z 延伸。
 */
import * as THREE from "three";
import { TAU, DEG, rng, polar, drawSign, rr, fitText, FONT_SERIF, FONT_SANS } from "./util.js";
import { chineseRoof, roofTrim, gableRoof, vaultGeo, flutedColumn, windowUnit, cornice, rockGeo, hedgeGeo, treeVariants } from "./detail.js";
import { ATTRACTIONS, GAMES, FRONT_R, TRAD, RAIL_R } from "./data.js";

const R = rng(77);

/* 实景图片：开园后再悄悄下载，到了就把用到它的招牌重画一遍；下不来就保持原来的画法 */
const PICS = new Map();
let picGate = null;
function pic(url, redraw) {
  let e = PICS.get(url);
  if (!e) {
    PICS.set(url, (e = { img: null, subs: [] }));
    picGate = picGate || new Promise((r) => setTimeout(r, 2200));
    picGate.then(() => { const im = new Image(); im.decoding = "async"; im.onload = () => { e.img = im; e.subs.splice(0).forEach((f) => f()); }; im.src = url; });
  }
  if (redraw && !e.img) e.subs.push(redraw);
  return e;
}
/** 会自动换成实景的招牌：draw(c, W, H, img|null) */
function picSign(k, url, w, h, draw, x, y, z, o) {
  const e = pic(url);
  const mesh = k.sign(w, h, (c, W, H) => draw(c, W, H, e.img), x, y, z, o);
  if (!e.img) e.subs.push(k.ctx.redraws[k.ctx.redraws.length - 1]);
  return mesh;
}
/** 等比铺满（kx, ky 是取景重心 0~1） */
function cover(c, img, x, y, w, h, kx = 0.5, ky = 0.4) {
  const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
  c.drawImage(img, (img.width - sw) * kx, (img.height - sh) * ky, sw, sh, x, y, w, h);
}

/** 门洞 + 门框：门里直接看得见那个世界（图片没到之前是发光的渐变 + 景点字） */
function doorway(k, att, w, h, z = 0, frame = "#f3ead8", { arch = false, key = "marble" } = {}) {
  k.box(w + 0.8, h + 0.5, 0.5, frame, 0, 0, z - 0.1, { key });
  k.box(w + 0.1, 0.12, 0.62, "#ffffff", 0, h, z - 0.1, { key: "neon" });
  const draw = (c, W, H, img) => drawPortal(c, W, H, att.color, att.glyph, arch, img, att.pic && att.pic[1]);
  if (att.pic) picSign(k, att.pic[0], w, h, draw, 0, h / 2, z + 0.17, { px: 512, glow: 1.12 });
  else k.sign(w, h, draw, 0, h / 2, z + 0.17, { px: 256, glow: 1.3 });
}
const mixHex = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function drawPortal(c, W, H, color, glyph, arch, img, ky) {
  c.clearRect(0, 0, W, H);
  c.save();
  c.beginPath();
  if (arch) { c.moveTo(0, H); c.lineTo(0, W / 2); c.arc(W / 2, W / 2, W / 2, Math.PI, 0); c.lineTo(W, H); c.closePath(); } else c.rect(0, 0, W, H);
  c.clip();
  if (img) {
    cover(c, img, 0, 0, W, H, 0.5, ky);
    const v = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.72);
    v.addColorStop(0, "rgba(8,6,16,0)"); v.addColorStop(1, "rgba(8,6,16,.5)"); c.fillStyle = v; c.fillRect(0, 0, W, H);
    const b = c.createLinearGradient(0, H * 0.62, 0, H);
    b.addColorStop(0, "rgba(8,6,16,0)"); b.addColorStop(1, mixHex(color, "#0b0a18", 0.55)); c.fillStyle = b; c.fillRect(0, H * 0.62, W, H * 0.38);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.8)"; c.shadowBlur = W * 0.03;
    c.font = `800 ${Math.round(W * 0.075)}px ${FONT_SANS}`; c.fillText("入口 · ENTER", W / 2, H * 0.91);
    c.shadowBlur = 0;
  } else {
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
  }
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

export function buildAttractions(ctx, mats) {
  const { Kit } = ctx;
  const out = [];
  for (const att of ATTRACTIONS) {
    const [x, z] = polar(att.a, FRONT_R);
    const k = new Kit(ctx).at(x, 0, z, att.a * DEG + Math.PI);
    BUILDERS[att.id](k, att, ctx, mats);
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
  const W = 20, D = 15, H = 8.5, RH = 5.2;
  k.box(W, H, D, "#3d6a76", 0, 0, -D / 2, { key: "wood" });                          // 漆过的木板墙
  k.box(W + 0.3, 0.8, D + 0.3, "#7a6a58", 0, 0, -D / 2, { key: "stone" });            // 石基
  for (const sx of [-1, 1]) k.box(0.4, H, 0.4, "#e7dcc6", sx * (W / 2 - 0.1), 0.8, 0.12, { key: "paint", bevel: 0.04 }); // 转角白边
  k.box(W + 0.2, 0.28, 0.3, "#e7dcc6", 0, H - 0.28, 0.1, { key: "paint", bevel: 0.03 });
  // 双坡瓦顶 + 两端山墙
  k.put(gableRoof(W + 1.6, D + 1.4, RH), "#8f3b2c", 0, H, -D / 2, { key: "roof", keepUV: true });
  for (const z of [0.05, -D + 0.25]) k.prism(W, RH * (W / (W + 1.6)), 0.3, "#3d6a76", 0, H, z - 0.15, { key: "wood" });
  for (const sx of [-1, 1]) { // 博风板
    const L = Math.hypot((W + 1.6) / 2, RH), a = Math.atan2(RH, (W + 1.6) / 2);
    k.box(L, 0.36, 0.18, "#e7dcc6", sx * (W + 1.6) / 4, H + RH / 2 - 0.24, 0.78, { rz: -sx * a, key: "paint", bevel: false });
  }
  k.cyl(1.0, 1.0, 0.15, "#ffd49a", 0, H + 1.7, 0.08, { seg: 20, rx: -Math.PI / 2, key: "win" });
  k.put(new THREE.TorusGeometry(1.05, 0.14, 8, 28), "#e7dcc6", 0, H + 1.7, 0.18, { key: "paint" });
  for (let i = 0; i < 4; i++) k.box(2.0, 0.06, 0.08, "#e7dcc6", 0, H + 1.7, 0.2, { rz: (i * Math.PI) / 4, key: "paint", bevel: false });
  doorway(k, att, 5, 5.2, 0.15, "#e7dcc6", { key: "paint" });
  for (const sx of [-1, 1]) {
    k.box(2.9, 4.0, 0.25, "#1a1410", sx * 4.6, 1.2, 0.05, { key: "paint" });
    k.sign(2.6, 3.7, (c, Wc, Hc) => drawPoster(c, Wc, Hc, sx > 0), sx * 4.6, 3.2, 0.2, { px: 256, glow: 1.3 });
    windowUnit(k, 1.6, 2.0, sx * 7.9, 3.0, 0.08, { frame: "#e7dcc6", glow: "#ffd59a", cols: 2, rows: 3, key: "paint" });
    for (let q = 0; q < 4; q++) k.put(new THREE.TorusGeometry(0.55, 0.16, 8, 12, Math.PI / 2), q % 2 ? "#ffffff" : "#ff5a2a", sx * 7.9, 6.3, 0.2, { rz: (q * Math.PI) / 2, key: "paint" });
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
  cr.box(1.2, 13, 1.2, "#d9a13a", 0, 0, 0, { key: "paint" });
  for (let y = 1; y < 13; y += 1.6) cr.box(1.3, 0.1, 1.3, "#7a5a2a", 0, y, 0, { key: "paint" });
  cr.box(9, 0.9, 0.9, "#d9a13a", -2.5, 12.2, 0, { key: "paint" });
  cr.box(0.06, 5, 0.06, "#333", -6.2, 7.4, 0, { key: "metal" });
  cr.box(1.4, 0.8, 1.4, "#c0563f", -6.2, 6.8, 0, { key: "paint" });
  k.colBox(1.6, 1.6, W / 2 + 3, -3);
  // 货箱、系缆桩、渔网
  const cc = ["#a86a3a", "#4a7a8c", "#c0563f", "#8c7a4a"];
  for (let i = 0; i < 7; i++) {
    const x = -W / 2 - 2.5 + (i % 3) * 1.3, z = -2 + Math.floor(i / 3) * 1.4, y = i >= 6 ? 1.2 : 0;
    k.box(1.2, 1.2, 1.2, cc[i % 4], x, y, z, { ry: R() * 0.3, key: "wood", bevel: 0.04 });
  }
  k.colBox(4.2, 3.2, -W / 2 - 1.2, -0.6);
  for (const sx of [-1, 1]) k.cyl(0.25, 0.3, 0.7, "#2b2b2b", sx * 4, 0, 2.2, { seg: 12, key: "paint" });
  k.colBox(W + 0.4, D, 0, -D / 2);

  // ---- 湖里：半淹的屋顶（沉没之后）、灯塔 ----
  const roofs = [[156, 30, 6, 7, 1.4], [160, 26, 5, 5, 2.4], [194, 29.5, 7, 6, 0.8], [167, 20.5, 4, 4, 3.2], [158, 33, 5, 5, 4.2], [203, 33.5, 4, 5, 5.0], [197, 32, 5, 8, 2.0], [205, 25.5, 6, 5, 1.2], [150, 25, 4.5, 4.5, 0.5], [214, 30.5, 5, 6, 1.8]];
  const lk = new ctx.Kit(ctx);
  for (const [a, r, w, d, top] of roofs) {
    const [x, z] = polar(a, r);
    const b = lk.at(x, 0, z, a * DEG + R() * 0.4);
    const wallC = ["#c9b8a0", "#9fb0b8", "#d4c0a8", "#b8a690"][Math.floor(R() * 4)];
    b.box(w, top + 3, d, wallC, 0, -3, 0, { key: "plaster" });
    b.box(w + 0.3, 0.4, d + 0.3, "#7a7064", 0, top, 0, { key: "stone" });
    b.box(w - 0.6, 0.5, d - 0.6, "#5d5850", 0, top - 0.1, 0, { key: "stone" });
    for (let i = 0; i < Math.floor(w / 1.4); i++) windowUnit(b, 0.66, 0.8, -w / 2 + 0.8 + i * 1.4, top - 1.1, d / 2 + 0.06, { frame: "#e8e0d0", glow: "#ffcf8a", cols: 1, rows: 2, sill: null, key: "paint", depth: 0.1 });
    if (R() < 0.6) { b.cyl(0.8, 0.8, 1.6, "#7a8a90", w / 4, top + 0.4, -d / 4, { seg: 14, key: "metal" }); b.cone(0.9, 0.6, "#5a6a70", w / 4, top + 2.0, -d / 4, { seg: 14, key: "metal" }); }
    if (R() < 0.5) b.box(0.06, 2.4, 0.06, "#444", -w / 3, top + 0.4, d / 4, { key: "metal" });
  }
  // 一盏露出水面的老路灯
  const [lx, lz] = polar(168, 24);
  lk.cyl(0.07, 0.09, 3.2, "#2c3a3e", lx, -0.6, lz, { seg: 8, key: "paint" });
  lk.sphere(0.25, "#ffd9a0", lx, 2.75, lz, { key: "lamp", w: 8, h: 6 });
  // 灯塔
  const [tx, tz] = polar(184, 23.5);
  const lh = lk.at(tx, 0, tz);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, sc = 1.8 + R() * 1.6; lh.put(rockGeo(i + 3), "#8d877a", Math.sin(a) * 2.5, -0.3, Math.cos(a) * 2.5, { key: "rock", sx: sc, sy: sc * 0.7, sz: sc, ry: R() * TAU }); }
  lh.cyl(2.4, 2.8, 0.9, "#8a867a", 0, -0.5, 0, { seg: 16, key: "stone" });
  const lhH = 13;
  for (let i = 0; i < 5; i++) lh.cyl(1.55 - (i + 1) * 0.12, 1.55 - i * 0.12, lhH / 5, i % 2 ? "#c8423a" : "#f4f0e6", 0, 0.4 + (i * lhH) / 5, 0, { seg: 24, key: "plaster" });
  lh.cyl(1.45, 1.45, 0.3, "#2c2c2c", 0, lhH + 0.4, 0, { seg: 24, key: "paint" });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; lh.cyl(0.03, 0.03, 0.8, "#2c2c2c", Math.sin(a) * 1.4, lhH + 0.7, Math.cos(a) * 1.4, { seg: 4, key: "paint" }); }
  lh.cyl(0.85, 0.85, 1.4, "#fff4c8", 0, lhH + 0.7, 0, { seg: 16, key: "lamp" });
  lh.cone(1.15, 1.2, "#c8423a", 0, lhH + 2.1, 0, { seg: 16, key: "paint" });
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
function panelDome(seg = 32, rows = 10, seed = 5) {
  // 金属板拼成的圆顶：每块板颜色略有不同（板缝感）
  const g = new THREE.SphereGeometry(0.5, seg, rows, 0, TAU, 0, Math.PI / 2).toNonIndexed();
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  const r = rng(seed);
  for (let f = 0; f < n; f += 6) {
    const v = 0.9 + r() * 0.16;
    for (let i = f; i < Math.min(n, f + 6); i++) col.set([v * 0.86, v * 0.89, v * 0.95], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
function cosmos(k, att, ctx) {
  const r = 9, cz = -12.5;
  k.cyl(r + 0.5, r + 0.6, 0.8, "#c9c4b8", 0, 0, cz, { seg: 48, key: "stone" });
  k.cyl(r, r, 6.2, "#eef0f5", 0, 0.8, cz, { seg: 48, key: "plaster" });
  k.cyl(r + 0.3, r + 0.3, 0.6, "#2f3d7a", 0, 6.6, cz, { seg: 48, key: "paint" });
  k.cyl(r + 0.42, r + 0.42, 0.12, "#c9a45a", 0, 7.1, cz, { seg: 48, key: "metal" });
  // 圆顶：金属板 + 肋
  k.put(panelDome(36, 10), null, 0, 7.2, cz, { key: "metal", sx: r * 2, sy: r * 2, sz: r * 2 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    if (Math.abs(Math.sin(a)) < 0.15 && Math.cos(a) > 0) continue; // 观测缝的位置留空
    k.put(new THREE.TorusGeometry(r + 0.03, 0.07, 4, 20, Math.PI / 2), "#8e99ab", 0, 7.2, cz, { ry: a + Math.PI / 2, key: "metal" });
  }
  for (const lat of [0.42, 0.85]) k.put(new THREE.TorusGeometry(r * Math.cos(lat) + 0.03, 0.06, 4, 64), "#8e99ab", 0, 7.2 + r * Math.sin(lat), cz, { rx: Math.PI / 2, key: "metal" });
  // 观测缝（深色窄楔）
  k.sphere(r + 0.06, "#0e1430", 0, 7.2, cz, { geo: new THREE.SphereGeometry(0.5, 4, 12, Math.PI / 2 - 0.12, 0.24, 0, Math.PI / 2 * 0.96), key: "paint" });
  // 望远镜伸出观测缝
  k.cyl(0.75, 0.9, 8, "#d7dce6", 0, 9.5, cz + 2.0, { seg: 20, rx: 0.8, key: "paint" });
  k.cyl(0.95, 0.95, 0.5, "#2f3d7a", 0, 9.5 + Math.cos(0.8) * 7.6, cz + 2.0 + Math.sin(0.8) * 7.6, { seg: 20, rx: 0.8, key: "paint" });
  // 鼓座上的竖窗
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + TAU / 24;
    if (Math.cos(a) > 0.6) continue;
    windowUnit(k.at(0, 0, cz, a), 0.9, 2.2, 0, 2.6, r + 0.05, { frame: "#dfe3ec", glow: "#bcd0ff", cols: 1, rows: 3, sill: null, key: "paint", arch: true });
  }
  // 门廊
  k.box(8.4, 0.5, 5.0, "#c9c4b8", 0, 0, -2.3, { key: "stone" });
  k.box(8, 5.6, 4.6, "#2f3d7a", 0, 0.5, -2.3, { key: "plaster" });
  cornice(k, 8, 4.6, 6.0, "#e3e8f4", -2.3, "plaster", 0.6);
  for (const sx of [-1, 1]) k.box(0.6, 5.6, 0.3, "#e3e8f4", sx * 3.7, 0.5, -0.05, { key: "plaster", bevel: 0.04 });
  doorway(k, att, 3.2, 4.0, 0.1, "#e3e8f4", { key: "plaster" });
  mainSign(k, att, 10, 2.1, 0, 7.75, 0.4, { bg: "#0b1233", accent: "#86a8ff", fg: "#e8eeff" });
  // 鼓座上的星点
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU + R() * 0.1, y = 1.2 + R() * 5;
    const [x, z] = [Math.sin(a) * (r + 0.03), Math.cos(a) * (r + 0.03)];
    if (Math.cos(a) > 0.6) continue;
    const s = 0.08 + R() * 0.12;
    k.box(s, s, 0.05, R() < 0.3 ? "#ffd98a" : "#bcd0ff", x, y, cz + z, { ry: a, key: "neon" });
  }
  // 门前：行星仪雕塑
  const o = k.at(7.5, 0, 5.5);
  o.cyl(0.8, 1.0, 0.8, "#2f3d7a", 0, 0, 0, { seg: 20, key: "stone" });
  o.cyl(0.08, 0.08, 3.4, "#c9923f", 0, 0.8, 0, { seg: 8, key: "metal" });
  o.sphere(0.7, "#ffcf5a", 0, 4.4, 0, { key: "lamp", w: 20, h: 14 });
  [[1.6, "#9fb0c8", 0.25], [2.4, "#e3a86a", 0.35], [3.3, "#6aa8e8", 0.4], [4.2, "#d8644a", 0.3]].forEach(([d, c, s], i) => {
    const a = i * 1.7;
    o.put(new THREE.TorusGeometry(d, 0.03, 6, 64), "#c9923f", 0, 4.4, 0, { rx: Math.PI / 2, key: "metal" });
    o.sphere(s, c, Math.sin(a) * d, 4.4, Math.cos(a) * d, { w: 16, h: 12, key: "paint" });
  });
  k.colCircle(1.2, 7.5, 5.5);
  k.colCircle(r + 0.6, 0, cz);
  k.colBox(8.6, 5, 0, -2.4);
}

/* ======================= 世界之树温室 ======================= */
function flora(k, att, ctx, mats) {
  const L = 16, r = 6.5, cz = -L / 2 - 1.5;
  const WHITE = "#f4f6f2";
  // 拱形玻璃廊（半圆柱，轴沿 z）+ 白色钢架
  k.box(2 * r + 0.6, 0.6, L + 0.4, "#ddd6c6", 0, 0, cz, { key: "stone" });
  k.put(vaultGeo(r, L, 24), "#d9f2ea", 0, 0.6, cz, { key: "glass" });
  for (let i = 0; i <= 8; i++) k.put(new THREE.TorusGeometry(r + 0.05, 0.08, 6, 28, Math.PI), WHITE, 0, 0.6, cz - L / 2 + (i * L) / 8, { key: "paint" });
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; k.box(0.1, 0.1, L, WHITE, Math.cos(a) * (r + 0.05), 0.55 + Math.sin(a) * (r + 0.05), cz, { key: "paint", bevel: false }); }
  // 廊里的植物
  for (let i = 0; i < 14; i++) {
    const sx = i % 2 ? 1 : -1, z = cz - L / 2 + 1.2 + (i >> 1) * 2.2;
    k.put(hedgeGeo(1.4, 1.2 + R() * 0.8, 1.4, i), null, sx * (r - 2.0), 0.6, z, { key: "leaf", ry: R() * TAU });
  }
  // 后部大圆顶：石座 + 玻璃鼓座 + 玻璃穹顶 + 肋
  const dz = cz - L / 2 - 4;
  k.cyl(8.7, 8.9, 0.6, "#ddd6c6", 0, 0, dz, { seg: 40, key: "stone" });
  k.cyl(8.5, 8.5, 2.4, "#d6f2e4", 0, 0.6, dz, { seg: 40, open: true, key: "glass" });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; k.box(0.12, 2.4, 0.12, WHITE, Math.sin(a) * 8.5, 0.6, dz + Math.cos(a) * 8.5, { key: "paint", bevel: false }); }
  k.cyl(8.6, 8.6, 0.18, WHITE, 0, 3.0, dz, { seg: 40, key: "paint", open: true });
  k.sphere(8.5, "#d6f2e4", 0, 3, dz, { geo: new THREE.SphereGeometry(0.5, 32, 14, 0, TAU, 0, Math.PI / 2), key: "glass" });
  for (let i = 0; i < 12; i++) k.put(new THREE.TorusGeometry(8.55, 0.08, 6, 24, Math.PI), WHITE, 0, 3, dz, { ry: (i / 12) * Math.PI, key: "paint" });
  for (const lat of [0.45, 0.9]) k.put(new THREE.TorusGeometry(8.55 * Math.cos(lat), 0.07, 6, 48), WHITE, 0, 3 + 8.55 * Math.sin(lat), dz, { rx: Math.PI / 2, key: "paint" });
  k.sphere(0.5, WHITE, 0, 11.5, dz, { w: 12, h: 8, key: "paint" });
  // 世界之树：在玻璃穹顶里（透过玻璃看得见）
  const tw = k.world(0, 0.6, dz);
  const tg = treeVariants(0, 1, 1)[0];
  const tm = new THREE.Mesh(tg, mats.leaf);
  tm.position.copy(tw);
  tm.scale.set(1.85, 1.55, 1.85);
  tm.castShadow = tm.receiveShadow = true;
  tm.matrixAutoUpdate = false;
  tm.updateMatrix();
  ctx.scene.add(tm);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.put(hedgeGeo(1.6, 0.9, 1.2, i), null, Math.sin(a) * 6.2, 0.6, dz + Math.cos(a) * 6.2, { key: "leaf", ry: a }); }
  // 门厅
  k.box(5.6, 4.6, 3.2, "#ece6d8", 0, 0, -1.6, { key: "plaster" });
  k.box(6.0, 0.3, 3.6, "#4f9d6c", 0, 4.4, -1.6, { key: "paint" });
  k.prism(6.2, 1.6, 3.6, "#d8f2e4", 0, 4.6, -1.6, { key: "glass" });
  for (const sx of [-1, 1]) windowUnit(k, 0.9, 3.0, sx * 2.0, 0.6, 0.06, { frame: WHITE, glow: "#c9f0dc", cols: 1, rows: 4, key: "paint", sill: null });
  doorway(k, att, 2.8, 3.4, 0.05, WHITE, { key: "paint" });
  mainSign(k, att, 7.6, 1.6, 0, 5.4, 0.35, { bg: "#0f2a1c", accent: "#86e3a9", fg: "#eafff0" });
  // 两侧花坛（石砌边）
  const fc = ["#ff7aa2", "#ffd34d", "#ffffff", "#c69cff", "#ff9a5a", "#7ad1ff"];
  for (const sx of [-1, 1]) {
    k.box(4.8, 0.45, 3.6, "#cdbfa5", sx * 5.6, 0, 1.6, { key: "stone", bevel: 0.05 });
    k.box(4.4, 0.5, 3.2, "#47331f", sx * 5.6, 0, 1.6, { bevel: false });
    for (let i = 0; i < 34; i++) k.ico(0.12 + R() * 0.06, fc[Math.floor(R() * fc.length)], sx * 5.6 + (R() - 0.5) * 4, 0.72 + R() * 0.18, 1.6 + (R() - 0.5) * 2.9, { detail: 0 });
    for (let i = 0; i < 10; i++) k.put(hedgeGeo(0.7, 0.45, 0.7, i), null, sx * 5.6 + (R() - 0.5) * 3.6, 0.45, 1.6 + (R() - 0.5) * 2.6, { key: "leaf" });
    k.colBox(4.8, 3.6, sx * 5.6, 1.6);
  }
  k.colBox(2 * r + 0.6, L + 0.4, 0, cz);
  k.colCircle(8.9, 0, dz);
  k.colBox(5.8, 3.4, 0, -1.6);
}

/* ======================= 水族馆 ======================= */
function aquarium(k, att, ctx) {
  const R0 = 16, cz = -R0, H = 9;
  // 弧形蓝玻璃外墙
  k.cyl(R0, R0, H, "#5cc4e6", 0, 0, cz, { seg: 24, theta0: -50 * DEG, theta: 100 * DEG, open: true, key: "glass" });
  // 内墙（深蓝，让玻璃后面有「水」的深度）
  k.cyl(R0 - 3, R0 - 3, H, "#0f4f74", 0, 0, cz, { seg: 24, theta0: -60 * DEG, theta: 120 * DEG, open: true, key: "std2" });
  k.cyl(R0 + 0.15, R0 + 0.15, 0.6, "#e6efef", 0, 0, cz, { seg: 40, theta0: -50 * DEG, theta: 100 * DEG, key: "marble" });
  // 竖向白色肋
  for (let i = 0; i <= 10; i++) {
    const a = -50 * DEG + (i / 10) * 100 * DEG;
    k.box(0.22, H, 0.3, "#f2fbff", Math.sin(a) * R0, 0, cz + Math.cos(a) * R0, { ry: a, key: "paint" });
  }
  // 波浪形屋顶
  for (let i = 0; i < 24; i++) {
    const a = -55 * DEG + (i / 23) * 110 * DEG;
    const y = H + 0.4 + Math.sin(i * 0.9) * 0.45;
    k.box(2.3, 0.35, 5.2, "#f6fbff", Math.sin(a) * (R0 - 1.2), y, cz + Math.cos(a) * (R0 - 1.2), { ry: a, key: "paint" });
  }
  k.box(26, H + 0.4, 10, "#3a7a96", 0, 0, cz - 4, { key: "plaster" }); // 后部主体
  cornice(k, 26, 10, H + 0.4, "#eef6f8", cz - 4, "plaster", 0.5);
  // 门：白色拱门
  k.box(6, 6.5, 1.6, "#f2f6f4", 0, 0, -0.4, { key: "marble" });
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
  for (const sx of [-1, 1]) { k.cyl(0.9, 1.1, 0.5, "#e9f0f0", sx * 6.5, 0, 2.7, { seg: 24, key: "marble" }); k.colCircle(1.2, sx * 6.5, 2.7); }
  ctx.fishTank = { center: k.world(0, 0, cz), r: R0 - 1.5, yaw: k.yaw };
  k.colCircle(R0 + 0.2, 0, cz);
  k.colBox(26, 10, 0, cz - 4);
  k.colBox(6, 1.6, 0, -0.4);
}

/* ======================= 名画美术馆 ======================= */
function gallery(k, att, ctx) {
  const W = 22, MARBLE = "#efe9dc", STONE = "#e8dcc4";
  for (let i = 0; i < 3; i++) k.box(W - i * 0.9, 0.22, 7.2 - i * 0.9, "#e4ddcf", 0, i * 0.22, -3.6 - i * 0.45, { key: "marble", bevel: 0.03 });
  const cz = -6.6;
  // 柱廊：凹槽柱身 + 柱础 + 多立克柱头
  const shaft = flutedColumn(0.52, 7.1, 20);
  for (let i = 0; i < 6; i++) {
    const x = -8.5 + i * 3.4;
    k.box(1.3, 0.3, 1.3, MARBLE, x, 0.66, -3.6, { key: "marble", bevel: 0.03 });
    k.put(new THREE.TorusGeometry(0.56, 0.1, 8, 24), MARBLE, x, 1.06, -3.6, { rx: Math.PI / 2, key: "marble" });
    k.put(shaft, MARBLE, x, 1.06, -3.6, { key: "marble" });
    k.cyl(0.62, 0.46, 0.32, MARBLE, x, 8.16, -3.6, { seg: 24, key: "marble" });
    k.box(1.4, 0.24, 1.4, MARBLE, x, 8.48, -3.6, { key: "marble", bevel: 0.03 });
  }
  // 檐部：额枋、檐壁（三陇板）、檐口
  k.box(W, 0.8, 6.4, STONE, 0, 8.72, -4.6, { key: "marble" });
  k.box(W + 0.1, 0.7, 6.5, STONE, 0, 9.52, -4.6, { key: "marble" });
  for (let i = 0; i < 13; i++) { const x = -9.6 + i * 1.6; if (Math.abs(x) > 6.5) k.box(0.5, 0.62, 0.1, "#d8ccb4", x, 9.56, -1.33, { key: "marble", bevel: false }); }
  k.box(W + 0.8, 0.3, 7.0, "#f2ece0", 0, 10.22, -4.6, { key: "marble", bevel: 0.04 });
  // 山花：三角楣 + 内凹的山花面 + 斜檐
  const PH = 3.2;
  k.prism(W + 0.6, PH, 6.8, STONE, 0, 10.52, -4.6, { key: "marble" });
  k.prism(W - 2.4, PH - 0.9, 0.12, "#ddd0b6", 0, 10.85, -1.17, { key: "marble" });
  const sl = Math.hypot((W + 0.6) / 2, PH), sa = Math.atan2(PH, (W + 0.6) / 2);
  for (const sx of [-1, 1]) k.box(sl + 0.3, 0.32, 0.5, "#f2ece0", sx * (W + 0.6) / 4, 10.52 + PH / 2 - 0.16, -1.05, { rz: -sx * sa, key: "marble", bevel: false });
  k.put(gableRoof(W + 1.4, 7.2, PH + 0.15), "#7d8a8c", 0, 10.52, -4.6, { key: "roof", keepUV: true });
  // 主体：方整石块（砂岩）
  k.box(W - 2, 10.5, 14, "#efe5d2", 0, 0.66, cz - 7, { key: "stone" });
  k.box(W - 1.6, 0.66, 14.4, "#d9cdb6", 0, 0, cz - 7, { key: "stone" });
  cornice(k, W - 2, 14, 11.16, "#f2ece0", cz - 7, "marble", 0.6);
  doorway(k, att, 3.4, 5.2, cz + 0.05, "#d8ccb0");
  for (const sx of [-1, 1]) {
    windowUnit(k, 1.6, 3.0, sx * 6.5, 2.6, cz + 0.06, { frame: "#e9e0cc", glow: "#ffe6b0", cols: 2, rows: 3, key: "marble", arch: true });
    // 侧翼
    k.box(8, 7.5, 12, "#ebe0cb", sx * 14.5, 0, cz - 5, { key: "stone" });
    cornice(k, 8, 12, 7.5, "#f2ece0", cz - 5, "marble", 0.5);
    k.box(8.2, 0.6, 12.2, "#d9cdb6", sx * 14.5, 0, cz - 5, { key: "stone" });
    for (let i = 0; i < 2; i++) windowUnit(k, 1.4, 3.2, sx * (12.5 + i * 4), 2.3, cz + 1.06, { frame: "#e9e0cc", glow: "#ffe6b0", cols: 2, rows: 3, key: "marble", arch: true });
    k.colBox(8, 12, sx * 14.5, cz - 5);
  }
  mainSign(k, att, 12, 1.25, 0, 9.55, -1.25, { bg: "#ece3cf", fg: "#6a4a1a", accent: "#b38a3a", glow: 0, titleSize: 0.62, sub: "", border: false });
  // 两幅垂幅：馆里真的在展的两张画（大都会博物馆 CC0）
  const banner = (x, id, title, by, kx, bg) => picSign(k, `worlds/gallery/img/${id}_s.webp`, 2.2, 5.6, (c, Wc, Hc, img) => {
    c.fillStyle = bg; c.fillRect(0, 0, Wc, Hc);
    if (img) cover(c, img, 0, 0, Wc, Hc * 0.8, kx, 0.5);
    c.fillStyle = "#f3e6c8"; c.fillRect(0, Hc * 0.8, Wc, Hc * 0.006);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = `900 ${Wc * 0.17}px ${FONT_SERIF}`; c.fillText(title, Wc / 2, Hc * 0.875);
    c.fillStyle = "#e6d3a4"; c.font = `700 ${Wc * 0.085}px ${FONT_SANS}`; c.fillText(by, Wc / 2, Hc * 0.945);
  }, x, 5.2, -3.1, { px: 256, glow: 1.12 });
  banner(-5.1, 436535, "麦田与柏树", "梵高 · 1889", 0.88, "#2a3c6a"); banner(5.1, 45434, "神奈川冲浪里", "葛饰北斋 · 约1831", 0.18, "#1c3350");
  // 门前两座方尖碑
  for (const sx of [-1, 1]) {
    k.box(1.3, 0.9, 1.3, "#d8ccb0", sx * 9.8, 0, 1.4, { key: "marble" });
    k.box(0.8, 0.2, 0.8, "#c99a45", sx * 9.8, 0.9, 1.4, { key: "metal", bevel: 0.03 });
    k.cone(0.45, 4.2, "#ece4d4", sx * 9.8, 1.1, 1.4, { seg: 4, ry: Math.PI / 4, key: "marble" });
    k.colBox(1.2, 1.2, sx * 9.8, 1.4);
  }
  k.colBox(W, 7.2, 0, -3.6);
  k.colBox(W - 2, 14, 0, cz - 7);
}

/* ======================= 镜花坊（新艺术风格的精品店） ======================= */
function bloom(k, att, ctx) {
  const W = 17, D = 12, H = 8.6, CREAM = "#fbeae6", PINK = "#eba6b8", GOLD = "#d8a95c", ROSE = "#c9587c";
  k.box(W + 1.2, 0.6, D + 1.2, "#e7d8d2", 0, 0, -D / 2 - 0.2, { key: "marble" });
  k.box(W, H, D, CREAM, 0, 0.4, -D / 2, { key: "plaster" });
  k.box(W + 0.3, 0.3, D + 0.3, GOLD, 0, 5.5, -D / 2, { key: "metal", bevel: 0.03 });
  cornice(k, W, D, H + 0.4, "#fff6f0", -D / 2, "marble", 0.6);
  for (const x of [-8.1, -2.9, 2.9, 8.1]) { k.box(0.7, H - 0.2, 0.35, PINK, x, 0.6, 0.1, { key: "marble", bevel: 0.04 }); k.cyl(0.5, 0.36, 0.5, GOLD, x, H - 0.1, 0.15, { seg: 14, key: "metal" }); }
  // 橱窗：拱形，粉白条纹雨棚
  for (const sx of [-1, 1]) {
    const x = sx * 5.5;
    k.box(3.9, 3.3, 0.14, "#ffe3c4", x, 1.2, 0.04, { key: "win" });
    k.cyl(1.95, 1.95, 0.14, "#ffe3c4", x, 4.5, -0.03, { seg: 28, rx: Math.PI / 2, sym: 1, key: "win" });
    for (const m of [-1.95, 0, 1.95]) k.box(0.12, 3.4, 0.2, GOLD, x + m, 1.15, 0.12, { key: "metal", bevel: false });
    k.box(4.3, 0.3, 0.7, "#fff6f0", x, 0.9, 0.3, { key: "marble", bevel: 0.04 });
    for (let i = 0; i < 9; i++) k.box(0.5, 0.09, 1.75, i % 2 ? "#fff6f2" : ROSE, x - 2 + i * 0.5, 4.25, 0.95, { rx: 0.42, key: "paint", bevel: false });
    for (let i = 0; i < 9; i++) k.cyl(0.25, 0.25, 0.07, i % 2 ? "#fff6f2" : ROSE, x - 2 + i * 0.5, 3.9, 1.74, { seg: 14, rx: Math.PI / 2, key: "paint" });
    // 橱窗里：人台礼服、香水瓶
    k.cone(0.75, 1.7, sx < 0 ? "#b8304e" : "#5a4a9a", x - 0.95, 1.25, 0.42, { seg: 20, key: "paint", szm: 0.4 });
    k.cyl(0.3, 0.2, 0.75, sx < 0 ? "#b8304e" : "#5a4a9a", x - 0.95, 2.7, 0.42, { seg: 16, key: "paint", szm: 0.5 });
    k.cyl(0.07, 0.07, 0.35, "#f0dccb", x - 0.95, 3.45, 0.42, { seg: 10, key: "marble" });
    k.box(0.75, 0.95, 0.3, "#f6b9c8", x + 0.95, 1.25, 0.42, { key: "paint", bevel: 0.08 });
    k.cyl(0.14, 0.14, 0.2, GOLD, x + 0.95, 2.2, 0.42, { seg: 12, key: "metal" });
    k.sphere(0.26, "#fff2dc", x + 0.95, 2.62, 0.42, { key: "lamp" });
    // 二层小圆窗
    k.cyl(0.95, 0.95, 0.12, "#ffd9b0", x, 7.3, 0.02, { seg: 28, rx: Math.PI / 2, key: "win" });
    k.put(new THREE.TorusGeometry(0.98, 0.11, 10, 36), GOLD, x, 7.3, 0.12, { key: "metal" });
    k.box(0.08, 1.9, 0.1, GOLD, x, 6.35, 0.12, { key: "metal", bevel: false }); k.box(1.9, 0.08, 0.1, GOLD, x, 7.26, 0.12, { key: "metal", bevel: false });
    // 尖顶小塔
    k.cyl(1.5, 1.7, 2.4, CREAM, sx * 6.6, H + 0.9, -2.2, { seg: 20, key: "plaster" });
    k.cyl(1.72, 1.72, 0.22, GOLD, sx * 6.6, H + 3.2, -2.2, { seg: 24, key: "metal" });
    k.cone(1.95, 3.4, ROSE, sx * 6.6, H + 3.4, -2.2, { seg: 24, key: "roof" });
    k.sphere(0.24, GOLD, sx * 6.6, H + 6.95, -2.2, { key: "metal" });
    for (const a of [-0.6, 0, 0.6]) k.box(0.5, 1.3, 0.1, "#ffdcae", sx * 6.6 + Math.sin(a) * 1.62, H + 1.4, -2.2 + Math.cos(a) * 1.62, { ry: a, key: "win" });
  }
  // 玫瑰玻璃穹顶 + 金肋
  const cz = -D / 2 - 0.6, R0 = 4.6;
  k.cyl(R0 + 0.25, R0 + 0.45, 1.5, "#fff1ec", 0, H + 0.8, cz, { seg: 40, key: "marble" });
  k.cyl(R0 + 0.4, R0 + 0.4, 0.22, GOLD, 0, H + 2.25, cz, { seg: 40, key: "metal" });
  k.sphere(R0, "#f6a8bf", 0, H + 2.4, cz, { geo: new THREE.SphereGeometry(0.5, 36, 14, 0, TAU, 0, Math.PI / 2), key: "paint" });
  for (let i = 0; i < 6; i++) k.put(new THREE.TorusGeometry(R0 + 0.04, 0.09, 8, 40, Math.PI), GOLD, 0, H + 2.4, cz, { ry: (i / 6) * Math.PI, key: "metal" });
  k.cyl(0.55, 0.8, 0.8, GOLD, 0, H + 6.85, cz, { seg: 18, key: "metal" });
  k.sphere(0.6, "#fff0e0", 0, H + 8.05, cz, { key: "lamp" });
  k.cone(0.16, 1.5, GOLD, 0, H + 8.5, cz, { seg: 10, key: "metal" });
  doorway(k, att, 3, 4.3, 0.12, GOLD, { arch: true, key: "metal" });
  mainSign(k, att, 7.4, 1.75, 0, 7.5, 0.5, { bg: "#4a1730", accent: "#f0c78a", fg: "#ffeef2", title: "镜花坊", sub: "BEAUTY · TAROT · COUTURE" });
  // 门边：金色大手镜、香水瓶
  const mr = k.at(-W / 2 - 2.6, 0, 1.6, 0.4);
  mr.cyl(1.2, 1.35, 0.5, "#fff1ec", 0, 0, 0, { seg: 28, key: "marble" });
  mr.cyl(0.2, 0.3, 2.2, GOLD, 0, 0.5, 0, { seg: 16, key: "metal" });
  mr.put(new THREE.TorusGeometry(1.5, 0.2, 14, 48), GOLD, 0, 4.1, 0, { key: "metal" });
  mr.cyl(1.45, 1.45, 0.1, "#ffd3df", 0, 4.1, -0.05, { seg: 36, rx: Math.PI / 2, key: "win" });
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; mr.sphere(0.24, i === 2 ? "#fff0e0" : ROSE, Math.sin(a) * 1.72, 4.1 + Math.cos(a) * 1.72, 0.08, { key: i === 2 ? "lamp" : "paint", w: 12, h: 8 }); }
  k.colCircle(1.5, -W / 2 - 2.6, 1.6);
  const pf = k.at(W / 2 + 2.6, 0, 1.6, -0.4);
  pf.cyl(1.2, 1.35, 0.5, "#fff1ec", 0, 0, 0, { seg: 28, key: "marble" });
  pf.box(2.1, 2.3, 1.1, "#f29ab2", 0, 0.5, 0, { key: "paint", bevel: 0.28 });
  pf.cyl(0.42, 0.42, 0.5, GOLD, 0, 2.8, 0, { seg: 20, key: "metal" });
  pf.sphere(0.72, "#fff0e6", 0, 3.85, 0, { key: "lamp", w: 20, h: 14 });
  pf.sign(1.4, 0.8, (c, w, h) => { c.fillStyle = "#4a1730"; c.font = `600 ${h * 0.6}px ${FONT_SERIF}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("镜花", w / 2, h * 0.54); }, 0, 1.65, 0.57, { px: 256, glow: 1 });
  k.colCircle(1.5, W / 2 + 2.6, 1.6);
  k.colBox(W + 0.6, D + 0.6, 0, -D / 2);
}

/* ======================= 染坊 · 传统色 ======================= */
function colors(k, att, ctx) {
  const W = 15, D = 11, RED = "#a3342a", TEAL = "#2d5f5a", GOLD = "#d4a54e";
  k.box(W + 1.6, 0.7, D + 1.6, "#c9bfac", 0, 0, -D / 2 - 0.6, { key: "stone" });   // 台基
  for (let i = 0; i < 3; i++) k.box(5 - i * 0.2, 0.23, 0.6, "#cfc5b2", 0, i * 0.23, 2.1 - i * 0.3 + 0.0, { key: "stone", bevel: 0.02 }); // 踏步
  k.box(W - 2, 5.0, D - 2.5, "#efe3cc", 0, 0.7, -D / 2 - 1.2, { key: "plaster" });  // 墙
  // 格窗（棂格）
  for (const x of [-4.5, 4.5]) {
    k.box(2.6, 2.4, 0.1, "#ffd9a0", x, 2.2, -2.42, { key: "win" });
    for (let i = 0; i < 5; i++) k.box(0.06, 2.4, 0.14, "#6a2a20", x - 1.3 + i * 0.65, 2.2, -2.36, { key: "paint", bevel: false });
    for (let i = 0; i < 5; i++) k.box(2.6, 0.06, 0.14, "#6a2a20", x, 2.2 + i * 0.6, -2.36, { key: "paint", bevel: false });
    k.box(2.9, 0.16, 0.2, "#6a2a20", x, 2.04, -2.34, { key: "paint", bevel: false });
  }
  // 红柱 + 柱础
  for (let i = 0; i < 4; i++) for (const z of [-1.3, -D + 0.3]) {
    k.cyl(0.42, 0.46, 0.3, "#cfc5b2", -6.3 + i * 4.2, 0.7, z, { seg: 16, key: "stone" });
    k.cyl(0.28, 0.3, 4.7, RED, -6.3 + i * 4.2, 1.0, z, { seg: 16, key: "paint" });
  }
  // 额枋 + 彩画 + 斗拱层
  k.box(W, 0.7, 0.5, TEAL, 0, 5.4, -1.3, { key: "paint" });
  k.box(W, 0.18, 0.55, GOLD, 0, 5.3, -1.3, { key: "metal", bevel: false });
  for (let i = 0; i < 12; i++) k.box(0.4, 0.35, 0.6, i % 2 ? TEAL : "#3f7a72", -6.6 + i * 1.2, 6.0, -1.25, { key: "paint", bevel: false });
  k.box(W - 1, 0.5, D - 1.5, "#3b2a26", 0, 5.7, -D / 2 - 0.4, { key: "paint", bevel: false });
  // 重檐歇山：下檐（四面坡的裙檐）+ 上层屋身 + 上檐
  const cy = -D / 2 - 0.4;
  const low = chineseRoof(W + 3.2, D + 2.6, 2.3, { lift: 0.75, flare: 0.55, sag: 1.5 });
  k.put(low, "#3a3f46", 0, 6.0, cy, { key: "roof", keepUV: true });
  k.box(W - 3, 3.2, D - 4, RED, 0, 6.6, cy, { key: "plaster" });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(0.2, 0.2, 3.2, "#7a2420", sx * (W - 3) / 2, 6.6, cy + sz * (D - 4) / 2, { seg: 10, key: "paint" });
  k.box(W - 2.6, 0.5, D - 3.6, TEAL, 0, 9.85, cy, { key: "paint", bevel: false });
  for (const x of [-4.3, 4.3]) k.box(2.0, 1.3, 0.1, "#ffd9a0", x, 7.8, cy + (D - 4) / 2 + 0.02, { key: "win" });
  const up = chineseRoof(W - 0.2, D - 1.6, 3.6, { lift: 0.95, flare: 0.6, sag: 1.75 });
  k.put(up, "#3a3f46", 0, 10.1, cy, { key: "roof", keepUV: true });
  roofTrim(k.at(0, 0, cy), up, W - 0.2, D - 1.6, 3.6, 10.1, { ridge: "#25282c", lift: 0.95, flare: 0.6, ornament: GOLD });
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const c = low.userData.hip(cx, cz, 0);
    k.sphere(0.42, "#ff5a3a", c[0] * 0.96, 6.0 + c[1] - 0.75, cy + c[2] * 0.96, { key: "lamp", sym: 1.25, w: 12, h: 10 });
    k.cyl(0.02, 0.02, 0.5, "#222", c[0] * 0.96, 6.0 + c[1] - 0.25, cy + c[2] * 0.96, { seg: 4, key: "paint" });
  }
  doorway(k, att, 3, 4.2, -2.35, "#6a2a20", { key: "paint" });
  // 牌匾（挂在上层屋身正面）
  k.box(6.0, 1.5, 0.3, "#2a1a14", 0, 7.45, cy + (D - 4) / 2 + 0.1, { key: "paint" });
  k.box(6.3, 1.8, 0.2, GOLD, 0, 7.3, cy + (D - 4) / 2 + 0.02, { key: "metal", bevel: false });
  k.sign(5.6, 1.25, (c, Wc, Hc) => drawSign(c, Wc, Hc, { bg: "#2a1a14", fg: "#ffd98a", accent: "#e3b866", title: "绛唇 · 口红工坊", titleSize: 0.52, glow: 10, radius: 0.08 }), 0, 8.2, cy + (D - 4) / 2 + 0.27, { px: 1024, glow: 1.3 });
  // 晾布架 + 布条（布条在 life.js 里动）
  for (const sx of [-1, 1]) {
    const cx = sx * 8.8, cz = 3.2;
    for (const dx of [-2.6, 2.6]) k.cyl(0.09, 0.11, 6.4, "#8a6a42", cx + dx, 0, cz, { seg: 8, key: "wood" });
    k.cyl(0.07, 0.07, 5.6, "#8a6a42", cx, 6.2, cz, { seg: 8, rz: Math.PI / 2, key: "wood" });
    for (let i = 0; i < 5; i++) {
      const col = TRAD[(i + (sx > 0 ? 5 : 0)) % TRAD.length];
      ctx.cloth.push({ p: k.world(cx - 2.2 + i * 1.1, 6.15, cz), ry: k.yaw, color: col[1], h: 4.6 + R() * 0.8 });
    }
    k.colBox(6, 0.6, cx, cz);
    // 染缸
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * 1.6, z = cz + 2.4;
      k.cyl(0.6, 0.5, 0.9, "#4a3a2e", x, 0, z, { seg: 20, key: "paint" });
      k.cyl(0.52, 0.52, 0.05, TRAD[(i * 4 + (sx > 0 ? 2 : 0)) % TRAD.length][1], x, 0.86, z, { seg: 20, key: "paint" });
      k.colCircle(0.65, x, z);
    }
  }
  k.colBox(W + 1.6, D + 1.6, 0, -D / 2 - 0.6);
}

/* ======================= 霓虹游戏厅 ======================= */
function arcade(k, att, ctx) {
  const W = 22, D = 15, H = 11;
  k.box(W, H, D, "#2a1640", 0, 0, -D / 2, { key: "plaster" });
  k.box(W + 0.3, 0.7, D + 0.3, "#1a0e28", 0, 0, -D / 2, { key: "stone" });
  k.box(W + 0.4, 0.6, D + 0.4, "#160a24", 0, H, -D / 2, { key: "paint" });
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
  k.box(15, 3.4, 0.4, "#12081e", 0, 7.7, 0.1, { key: "paint" });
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
  k.box(0.2, 2.2, 0.2, "#333", 6.5, H + 0.6, -1.5, { key: "metal" });
  k.colBox(W, D, 0, -D / 2);
}

/* ======================= 机甲机库 ======================= */
function mech(k, att, ctx) {
  const r = 11, L = 22, cz = -L / 2 - 0.5, fz = cz + L / 2;
  // 拱形机库（半圆柱，轴沿 z）
  k.put(vaultGeo(r, L, 28), "#8f989f", 0, 0, cz, { key: "corr", keepUV: true });
  for (let i = 0; i <= 11; i++) k.put(new THREE.TorusGeometry(r + 0.08, 0.16, 6, 28, Math.PI), "#5f686f", 0, 0, cz - L / 2 + (i * L) / 11, { key: "paint" });
  k.box(2 * r + 1, 0.6, L + 0.6, "#8a8478", 0, 0, cz, { key: "stone" });
  // 正面山墙（半圆，波纹板）+ 敞开的大门
  k.put(new THREE.CircleGeometry(r, 32, 0, Math.PI), "#b3bac0", 0, 0, fz + 0.05, { key: "corr" });
  k.put(new THREE.TorusGeometry(r + 0.02, 0.3, 8, 40, Math.PI), "#e8792a", 0, 0, fz + 0.12, { key: "paint" });
  k.box(10.6, 8.6, 0.3, "#0c1016", 0, 0, fz + 0.1, { key: "paint" });
  k.box(11.4, 0.5, 0.9, "#2a323a", 0, 8.6, fz + 0.3, { key: "paint" });
  k.box(10.4, 0.12, 0.2, "#dff6ff", 0, 8.46, fz + 0.62, { key: "neon" });
  for (const sx of [-1, 1]) {
    k.box(0.5, 8.8, 0.9, "#2a323a", sx * 5.5, 0, fz + 0.3, { key: "paint" });
    k.box(0.12, 8.2, 0.12, "#63dcff", sx * 5.16, 0.2, fz + 0.72, { key: "neon" });
    k.box(3.0, 7.0, 0.4, "#6d7a84", sx * 7.4, 0.2, fz + 0.45, { key: "corr" }); // 滑到两侧的门板
    for (let i = 0; i < 5; i++) k.box(0.14, 6.8, 0.16, "#4a555e", sx * 7.4 + (i - 2) * 0.62, 0.3, fz + 0.72, { key: "paint", bevel: false });
    for (let i = 0; i < 6; i++) k.box(0.5, 0.5, 0.06, i % 2 ? "#1a1a1a" : "#ffb000", sx * 7.4 + (i - 2.5) * 0.5, 0.3, fz + 0.82, { key: "paint", bevel: false });
    for (let i = 0; i < 5; i++) k.box(0.5, 0.05, 1.3, "#ffb35a", sx * 4.2, 0.05, 1.2 + i * 2.6, { key: "neon", bevel: false }); // 滑行道灯
  }
  // 门里的景象（实机画面，单独加载）
  ctx.mech = { door: k.world(0, 4.3, fz + 0.28), ry: att.a * DEG + Math.PI, statue: k.world(17.2, 1.7, cz + 6) };
  mainSign(k, att, 9, 1.9, 0, 10.1, fz + 0.5, { bg: "#20252b", accent: "#ffb000", fg: "#fff2cc", sub: "MECH HANGAR" });
  // 「澜」立像的基座
  const pd = k.at(17.2, 0, cz + 6);
  pd.cyl(4.6, 4.9, 1.0, "#7f8a92", 0, 0, 0, { seg: 40, key: "stone" }); pd.cyl(3.9, 4.2, 0.7, "#2a323a", 0, 1.0, 0, { seg: 40, key: "paint" });
  pd.put(new THREE.TorusGeometry(4.35, 0.07, 6, 48), "#63dcff", 0, 1.03, 0, { rx: Math.PI / 2, key: "neon" });
  pd.sign(3.6, 0.8, (c, W, H) => drawSign(c, W, H, { bg: "#14191f", fg: "#ffffff", accent: "#ff8a3a", title: "澜 · LAN-01", titleSize: 0.62, font: FONT_SANS, radius: 0.12 }), 0, 0.55, 4.95, { px: 384, glow: 1.2 });
  k.colBox(9, 9, 17.2, cz + 6);
  // 工具与油桶
  for (const [x, z, c] of [[-8.6, 1.6, "#c0563f"], [-9.5, 2.3, "#3f6f7c"], [-8.3, 2.8, "#c7a43a"]]) { k.cyl(0.42, 0.42, 1.15, c, x, 0, z, { seg: 16, key: "paint" }); k.put(new THREE.TorusGeometry(0.43, 0.035, 6, 20), "#2a2a2a", x, 0.6, z, { rx: Math.PI / 2, key: "paint" }); }
  k.colBox(2 * r + 0.6, L, 0, cz);
}

/* ======================= 确认よし教习所 ======================= */
function drive(k, att) {
  const W = 11, D = 9.5, H = 7.2, BLUE = "#1f5fae", WHITE = "#f4f3ee", GREY = "#4a5058";
  k.box(W + 0.6, 0.4, D + 0.6, "#cfc9bd", 0, 0, -D / 2, { key: "stone" });
  k.box(W, H, D, WHITE, 0, 0.3, -D / 2, { key: "plaster" });
  k.box(W + 0.24, 0.7, D + 0.24, BLUE, 0, 3.7, -D / 2, { key: "paint", bevel: 0.04 });          // 楼层之间的蓝带
  k.box(W + 0.7, 0.35, D + 0.7, "#dfe3e6", 0, H + 0.3, -D / 2, { key: "paint", bevel: 0.05 });
  for (const sx of [-1, 1]) {
    k.box(2.5, 2.1, 0.12, "#cfe6f5", sx * 3.7, 1.3, 0.04, { key: "win" });
    k.box(2.7, 0.12, 0.3, GREY, sx * 3.7, 1.2, 0.1, { key: "metal", bevel: false }); k.box(0.1, 2.1, 0.18, GREY, sx * 3.7, 1.3, 0.1, { key: "metal", bevel: false });
  }
  doorway(k, att, 3.0, 3.0, 0, "#e9edf0");
  k.box(4.6, 0.22, 1.8, BLUE, 0, 3.62, 0.95, { key: "paint", bevel: 0.04 });
  mainSign(k, att, 9.6, 1.9, 0, 5.9, 0.12, { bg: "#ffffff", fg: BLUE, accent: BLUE, sub: "DRIVING PRACTICE", glow: 0, glowGain: 1, titleSize: 0.46, font: FONT_SANS });
  // 门口左边：红绿灯；右边：止まれ
  const L = k.at(-5.0, 0, 1.7);
  L.cyl(0.09, 0.11, 3.9, "#aeb4b8", 0, 0, 0, { seg: 12, key: "metal" }); L.box(1.75, 0.62, 0.3, "#2b3034", 0.5, 3.5, 0.1, { key: "paint", bevel: 0.08 });
  ["#2fe0a0", "#6a5a20", "#6a2420"].forEach((c, i) => { L.cyl(0.2, 0.2, 0.06, c, 0 + i * 0.5, 3.81, 0.28, { seg: 20, rx: Math.PI / 2, key: i ? "paint" : "neon" }); });
  const T = k.at(5.0, 0, 1.7);
  T.cyl(0.06, 0.06, 3.3, "#d7dadd", 0, 0, 0, { seg: 10, key: "metal" });
  T.sign(1.25, 1.1, (c, w, h) => { // 逆三角的「止まれ」
    c.clearRect(0, 0, w, h); c.lineJoin = "round"; const tri = (m) => { c.beginPath(); c.moveTo(m, m * 0.8); c.lineTo(w - m, m * 0.8); c.lineTo(w / 2, h - m * 1.1); c.closePath(); };
    tri(w * 0.05); c.fillStyle = c.strokeStyle = "#fff"; c.lineWidth = w * 0.05; c.fill(); c.stroke(); tri(w * 0.1); c.fillStyle = "#c8161d"; c.fill();
    c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 ${Math.round(w * 0.2)}px ${FONT_SANS}`; c.fillText("止まれ", w / 2, h * 0.3);
  }, 0, 2.95, 0.09, { px: 256, glow: 1, double: true });
  k.colBox(W, D, 0, -D / 2); k.colBox(0.5, 0.5, -5, 1.7); k.colBox(0.5, 0.5, 5, 1.7);
}

/* ======================= 游戏亭 ======================= */
function kiosk(k, g, ctx) {
  k.box(2.4, 2.3, 1.8, "#1e1230", 0, 0, -0.9, { key: "paint" });
  k.box(2.6, 0.2, 2.4, g.color, 0, 2.3, -0.8, { key: "neon" });
  k.box(2.8, 0.25, 2.6, "#2a1a40", 0, 2.5, -0.8, { key: "paint" });
  k.box(1.6, 1.0, 0.08, g.color, 0, 1.05, 0.02, { key: "neon" });
  picSign(k, g.pic[0], 1.5, 0.94, (c, W, H, img) => { // 屏幕：正在演示的实机画面
    c.fillStyle = "#0c0716"; c.fillRect(0, 0, W, H);
    if (img) cover(c, img, 0, 0, W, H, 0.5, g.pic[1]);
    else { c.fillStyle = g.color; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${H * 0.5}px ${FONT_SERIF}`; c.fillText(g.glyph, W / 2, H / 2); }
  }, 0, 1.55, 0.075, { px: 256, glow: 1.2 });
  k.box(1.9, 0.2, 0.5, "#3a2a50", 0, 0.85, 0.2, { key: "paint" });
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

const BUILDERS = { tide, cosmos, flora, aquarium, gallery, bloom, colors, arcade, mech, drive };
