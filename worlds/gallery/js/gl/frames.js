/* 画框工坊：巴洛克雕花金框、沙龙金框、荷兰乌木框、胡桃木框、细木衬纸框、手卷框、立轴装裱、折屏、现代细框 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rectFrame, geo, quad, box, toIndexed } from "./kit.js";
const M4 = new THREE.Matrix4();
export const FRAMES = { baroque: "巴洛克金框", salon: "沙龙金框", dutch: "荷兰乌木框", walnut: "胡桃木框", mat: "细木衬纸框", slim: "现代细框", scroll: "绫裱立轴", hand: "手卷长框" };
/** 把 v 方向翻转成贴图坐标（贴图上沿是画框内侧） */
const flipV = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };
const tint = (g, c) => { const n = g.attributes.position.count, a = g.attributes.color, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = c[k] * (a ? a.array[i * 3 + k] : 1); g.setAttribute("color", new THREE.BufferAttribute(o, 3)); return g; };
const plane = (w, h, z, uvs = 1) => quad([-w / 2, -h / 2, z], [w, 0, 0], [0, h, 0], { uvs, n: [0, 0, 1] });

/** 返回 { parts: [[材质名, 几何体]...], out: 画框外沿比画面多出的宽度, dep: 离墙高度, face: 画面离墙距离, mat: 衬纸宽 } ；局部坐标，中心在画面中心 */
export function makeFrame(type, w, h) {
  const m = Math.min(w, h), parts = [], P = (k, ...g) => g.forEach((x) => parts.push([k, x])); let out = 0.1, dep = 0.06, face = 0.022, matW = 0;
  if (type === "baroque" || type === "salon") {
    const b = type === "baroque", s = (b ? 1 : 0.68) * Math.min(1.12, Math.max(0.62, m / 0.95)), c = b ? [1, 1, 1] : [1.06, 1.02, 0.94], q = (x) => x * s;
    const pr = [[0, .018], [0, .034], [.012, .040], [.030, .046], [.034, .040], [.048, .043], [.072, .056], [.094, .078], [.104, .094], [.110, .093], [.120, .101], [.134, .104], [.148, .098], [.156, .086], [.160, .087], [.172, .080], [.180, .064], [.182, .05]].map(([o, z], i) => [q(o), i < 1 ? z : 0.018 + (z - 0.018) * (0.7 + 0.3 * s)]);
    P("gilt", tint(flipV(rectFrame(w, h, pr, { tile: 0.36 * s })), c), rectFrame(w, h, [[q(.182), 0.05], [q(.182), 0]], { color: [0.5, 0.42, 0.3] })); out = q(.182); dep = pr[11][1];
  } else if (type === "dutch") {
    const s = Math.min(1.1, Math.max(0.7, m / 0.95)), pr = [[0, .018], [0, .03]], q = (x) => x * s; for (let i = 0; i < 7; i++) pr.push([q(.012 + i * .009), .033 + (i % 2) * .005]); pr.push([q(.08), .04], [q(.10), .062], [q(.118), .072], [q(.134), .070]); for (let i = 0; i < 5; i++) pr.push([q(.139 + i * .008), .064 - i * .004 + (i % 2) * .005]); pr.push([q(.182), .035], [q(.185), 0]);
    P("ebony", rectFrame(w, h, pr, { vN: false })); P("gilt", tint(flipV(rectFrame(w - 0.002, h - 0.002, [[0, .02], [0, .032], [.006, .036], [.011, .033]], { tile: 0.36 })), [1, .95, .85])); out = q(.185); dep = .072;
  } else if (type === "walnut") {
    const s = Math.min(1.1, Math.max(0.7, m / 0.95)), q = (x) => x * s; P("gilt", tint(flipV(rectFrame(w, h, [[0, .018], [0, .03], [q(.02), .036], [q(.03), .03]], { tile: 0.36 })), [1, .96, .86])); P("walnut", rectFrame(w, h, [[q(.03), .024], [q(.034), .040], [q(.05), .044], [q(.10), .058], [q(.112), .068], [q(.13), .070], [q(.142), .062], [q(.146), .04], [q(.146), 0]], { vN: false, tile: 0.5 })); out = q(.146); dep = .07;
  } else if (type === "mat") {
    matW = Math.max(0.10, m * 0.17); const W = w + matW * 2, H = h + matW * 2; P("paper", plane(W, H, .016), rectFrame(w, h, [[0, .010], [.006, .0165]], { vN: false })); P("darkwood", rectFrame(W, H, [[0, .012], [0, .036], [.004, .038], [.020, .038], [.024, .034], [.024, 0]], { vN: false })); out = matW + .024; dep = .038; face = .0172;
  } else if (type === "slim") {
    P("shadow", plane(w + .024, h + .024, .008)); P("brass", rectFrame(w + .02, h + .02, [[0, .004], [0, .044], [.002, .046], [.012, .046], [.014, .044], [.014, 0]], { vN: false })); out = .024; dep = .046; face = .034;
  } else if (type === "hand") {
    const b = Math.max(.05, h * .11), W = w + b * 2.6, H = h + b * 2; P("silk", tint(plane(W, H, .014, 3.2), [1, 1, 1])); P("gilt", tint(flipV(rectFrame(w, h, [[0, .0145], [.004, .016], [.007, .0145]], { tile: 0.36 })), [.9, .86, .8])); P("rosewood", rectFrame(W, H, [[0, .012], [0, .034], [.008, .04], [.026, .042], [.034, .036], [.036, 0]], { vN: false })); out = b * 1.3 + .036; dep = .042; face = .0155;
  } else if (type === "scroll") {
    const sd = Math.max(.035, w * .07), top = Math.min(.42, h * .20 + .06), bot = top * .62, W = w + sd * 2; const g = (y0, y1, c, k = 3.2) => tint(quad([-W / 2, y0, .010], [W, 0, 0], [0, y1 - y0, 0], { uvs: k, n: [0, 0, 1] }), c);
    P("silk", g(-h / 2 - .03, h / 2 + .03, [.95, .93, .86]), g(h / 2 + .03, h / 2 + top, [.62, .70, .72]), g(-h / 2 - bot, -h / 2 - .03, [.62, .70, .72])); for (const s of [-.17, .17]) P("silk", tint(quad([W * s - .011, h / 2 + .03, .0115], [.022, 0, 0], [0, top - .03, 0], { uvs: 5, n: [0, 0, 1] }), [.93, .88, .74]));
    const cyl = (r, L, y, z) => { const c = toIndexed(new THREE.CylinderGeometry(r, r, L, 14, 1)); c.applyMatrix4(M4.makeRotationZ(Math.PI / 2).setPosition(0, y, z)); return c; };
    P("darkwood", cyl(.009, W, h / 2 + top, .013), cyl(.019, W + .02, -h / 2 - bot, .02)); for (const s of [-1, 1]) { const k = cyl(.024, .05, -h / 2 - bot, .02); k.translate(s * (W / 2 + .03), 0, 0); P("ivory", k); const L = Math.hypot(W * .3, .16), st = box([0, 0, 0], [L, .004, .004], 0, 9); st.applyMatrix4(M4.makeRotationZ((-s * Math.atan2(.16, W * .3))).setPosition(s * W * .15, h / 2 + top + .08, .013)); P("darkwood", st); }
    out = sd + .01; dep = .02; face = .012; return { parts, out, outTop: top + .02, outBot: bot + .02, dep, face, matW };
  }
  return { parts, out, outTop: out, outBot: out, dep, face, matW };
}
/** 折屏：把整幅画折成 n 扇，返回 [画面几何体(带 uv), 骨架几何体...] */
export function foldScreen(w, h, n, ang = 0.42) {
  const pw = w / n, art = [], blk = [], bk = []; let x = 0, z = 0; const step = pw * Math.cos(ang), P = [], N = [], U = [], I = [], W = step * n;
  for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, x0 = -W / 2 + i * step, z0 = i % 2 ? pw * Math.sin(ang) : 0, dx = step, dz = s * pw * Math.sin(ang), nx = -dz / pw, nz = dx / pw, b = P.length / 3; for (const [a, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = .012, k = a ? 1 - m : m; P.push(x0 + dx * k + nx * .012, y * h, z0 + dz * k + nz * .012); N.push(nx, 0, nz); U.push((i + k) / n, y); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); const c = box([x0 + dx / 2, h / 2, z0 + dz / 2], [pw, h + .05, .02], -Math.atan2(dz, dx), 9); blk.push(c); }
  return { art: geo(P, N, U, I), wood: mergeGeometries(blk), W, D: pw * Math.sin(ang) };
}
