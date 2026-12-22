// 原创角色立绘：全部是手写的内联 SVG（赛璐璐平涂，3/4 侧脸，肩部以上）。
// portrait(id, { size, mood, crop, flip }) → <svg>；mood: "calm" | "talk" | "hurt"；crop: "bust"(300×360) | "face"(正方形特写)
const INK = "#17131c", LINE = "#5a3430", NS = "http://www.w3.org/2000/svg";
let uid = 0;
const o = (w = 2.4, c = INK) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, fill, x = "") => `<path d="${d}" fill="${fill}" ${x}/>`;
const S = (d, c = LINE, w = 2, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const r1 = (n) => Math.round(n * 10) / 10;

// 一只眼睛。far=远侧眼（更窄），lid=眼睑下压 0..1，tilt=外眼角上挑
function eye({ x, y, a, b, c1, c2, far = false, lid = 0, tilt = 0, lash = 1, look = 0, soft = 1 }) {
  const s = far ? 1 : -1, top = b * (1 - lid), id = "pe" + (++uid);
  const O = [x + s * a, y + 2 - tilt], I = [x - s * a, y + 1 + tilt * 0.3];
  const up = `C${r1(x + s * a * 0.85)} ${r1(y - top * 1.08)} ${r1(x - s * a * 0.3)} ${r1(y - top * 1.22)} ${r1(I[0])} ${r1(I[1])}`;
  const white = `M${r1(O[0])} ${r1(O[1])}${up}C${r1(x - s * a * 0.7)} ${r1(y + b * 0.86)} ${r1(x + s * a * 0.5)} ${r1(y + b * 0.98)} ${r1(O[0])} ${r1(O[1])}Z`;
  const lashD = `M${r1(O[0] + s * 6)} ${r1(O[1] + 4 - tilt * 1.4)}C${r1(x + s * a * 0.98)} ${r1(y - top * 1.3 - 3.4 * lash)} ${r1(x - s * a * 0.3)} ${r1(y - top * 1.44 - 3.2 * lash)} ${r1(I[0] - s * 1.5)} ${r1(I[1] - 3)}L${r1(I[0])} ${r1(I[1])}C${r1(x - s * a * 0.3)} ${r1(y - top * 1.22)} ${r1(x + s * a * 0.85)} ${r1(y - top * 1.08)} ${r1(O[0])} ${r1(O[1])}Z`;
  const cx = x - s * a * 0.06 + look, cy = y - b * 0.04 + lid * b * 0.25, rx = a * (far ? 0.6 : 0.52), ry = b * 0.98;
  return `<clipPath id="${id}"><path d="${white}"/></clipPath>` + P(white, "#fbfbf7") +
    `<g clip-path="url(#${id})"><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${c1}"/><ellipse cx="${r1(cx)}" cy="${r1(cy + ry * 0.46)}" rx="${r1(rx * 0.74)}" ry="${r1(ry * 0.5)}" fill="${c2}"/><ellipse cx="${r1(cx)}" cy="${r1(cy - ry * 0.02)}" rx="${r1(rx * 0.36)}" ry="${r1(ry * 0.4)}" fill="#120d18"/><ellipse cx="${r1(x)}" cy="${r1(y - top * 1.05)}" rx="${r1(a * 1.3)}" ry="${r1(top * 0.62)}" fill="#1a1020" opacity=".3"/>` +
    `<circle cx="${r1(cx - rx * 0.42)}" cy="${r1(cy - ry * 0.4)}" r="${r1(rx * 0.34)}" fill="#fff"/><circle cx="${r1(cx + rx * 0.42)}" cy="${r1(cy + ry * 0.5)}" r="${r1(rx * 0.17)}" fill="#fff" opacity=".85"/></g>` +
    P(lashD, INK) + (soft ? S(`M${r1(x + s * a * 0.55)} ${r1(y + b * 0.97)}Q${r1(x)} ${r1(y + b * 1.08)} ${r1(x - s * a * 0.5)} ${r1(y + b * 0.9)}`, LINE, 1.5) : "") +
    S(`M${r1(x + s * a * 0.8)} ${r1(y - top * 1.35 - 6)}Q${r1(x)} ${r1(y - top * 1.6 - 7)} ${r1(x - s * a * 0.7)} ${r1(y - top * 1.25 - 5)}`, LINE, 1.3, 'opacity=".55"');
}
const brow = (x1, y1, x2, y2, bend, w, c) => S(`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 - bend} ${x2} ${y2}`, c, w);
// 三种表情打包
const moods = (calm, talk, hurt) => `<g class="pt-calm">${calm}</g><g class="pt-talk">${talk}</g><g class="pt-hurt">${hurt}</g>`;
const mouthO = (x, y, w, h) => P(`M${x - w} ${y}Q${x} ${y - h * 0.5} ${x + w} ${y}Q${x + w * 0.7} ${y + h} ${x} ${y + h}Q${x - w * 0.7} ${y + h} ${x - w} ${y}Z`, "#7c2a30", o(2, LINE)) + P(`M${x - w * 0.5} ${y + h * 0.72}Q${x} ${y + h * 0.45} ${x + w * 0.5} ${y + h * 0.72}Q${x} ${y + h * 1.02} ${x - w * 0.5} ${y + h * 0.72}Z`, "#e0756f");
const grit = (x, y, w, h) => P(`M${x - w} ${y}Q${x} ${y - 2} ${x + w} ${y - 1}L${x + w - 2} ${y + h}Q${x} ${y + h + 2} ${x - w + 2} ${y + h}Z`, "#fff", o(2, LINE)) + S(`M${x - w + 2} ${y + h * 0.5}L${x + w - 2} ${y + h * 0.5}`, LINE, 1.2);
const sweat = (x, y) => P(`M${x} ${y}q-6 10 0 13q6 -3 0 -13z`, "#bfeaff", o(1.4, "#4a8fb0"));
const face = (d, skin, shade, extra = "") => P(d, skin, o()) + extra;
const FACE_F = "M100 104C95 138 98 172 116 196C130 212 148 223 162 223C177 222 192 207 202 187C208 175 211 164 210 153C209 145 212 135 212 118L212 86L100 86Z";
const FACE_M = "M98 100C93 138 95 170 110 194C122 210 142 227 163 227C180 226 195 212 204 191C210 177 213 165 212 153C211 145 214 135 214 118L214 82L98 82Z";
const neck = (skin, shade, x1 = 122, x2 = 174) => P(`M${x1} 190L${x1 - 4} 262L${x2 + 6} 262L${x2} 200Z`, skin, o()) + P(`M${x1} 196C${x1 + 14} 214 ${x2 - 16} 226 ${x2} 206L${x2 + 3} 232C${x2 - 14} 244 ${x1 + 8} 236 ${x1 - 2} 222Z`, shade);
const ear = (skin, shade, x = 96, y = 158) => P(`M${x + 4} ${y - 16}C${x - 10} ${y - 20} ${x - 14} ${y + 2} ${x - 6} ${y + 14}C${x - 2} ${y + 20} ${x + 4} ${y + 18} ${x + 6} ${y + 12}Z`, skin, o()) + S(`M${x - 1} ${y - 9}C${x - 7} ${y - 6} ${x - 6} ${y + 4} ${x - 1} ${y + 8}`, LINE, 1.5);
const nose = (x = 175, y = 170) => S(`M${x} ${y}Q${x + 6} ${y + 9} ${x + 3} ${y + 12}Q${x} ${y + 13} ${x - 3} ${y + 12}`, LINE, 1.8);
const blush = (c = "#f29a8e") => `<ellipse cx="118" cy="180" rx="15" ry="7" fill="${c}" opacity=".38"/><ellipse cx="196" cy="179" rx="9" ry="6" fill="${c}" opacity=".34"/>`;

// 驾驶服：sideL/sideR 肩甲，V 形硬领，胸口卡扣
function suit({ main, shade, dark = "#262a35", trim, lite = "#fff", heavy = 0, mark = "" }) {
  const hv = heavy ? P("M-6 360C-4 300 22 262 78 246L112 258L96 300C60 310 44 334 42 360Z", dark, o()) + P("M306 360C304 306 284 268 232 248L190 258L206 300C240 312 256 336 258 360Z", dark, o()) + S("M6 330C14 296 36 272 76 258", trim, 5) + S("M296 334C288 300 268 276 234 260", trim, 5) : "";
  return P("M10 360C14 304 54 276 112 258L190 258C240 274 276 300 286 360Z", main, o()) + P("M10 360C14 304 54 276 112 258L128 268C84 290 58 320 54 360Z", shade) + P("M112 258L190 258L186 276C168 292 132 292 116 276Z", shade) +
    P("M64 360C68 328 86 302 114 286L122 300C102 316 92 338 90 360Z", dark, 'opacity=".9"') + P("M238 360C236 332 222 306 196 288L188 300C206 316 214 338 214 360Z", dark, 'opacity=".9"') +
    S("M30 352C46 310 80 288 116 276", trim, 5) + S("M272 352C258 316 232 294 194 278", trim, 5) + hv +
    P("M122 226L178 226L164 266L150 276L136 266Z", "#1b1e27") + S("M124 238Q150 248 177 238", "#3a3f4c", 2) +
    P("M104 230L122 222L140 262L150 272L160 262L180 222L196 232L202 268C178 290 124 290 98 268Z", dark, o()) + P("M122 222L140 262L150 272L160 262L180 222L172 226L158 258L150 264L142 258L130 226Z", trim) + S("M101 256C112 264 122 270 134 274M199 256C190 264 180 270 166 274", lite, 1.6, 'opacity=".35"') +
    P("M134 300L166 300L174 318L150 336L126 318Z", dark, o(2)) + P("M141 307L159 307L164 318L150 328L136 318Z", trim) + S("M286 358C278 322 262 300 238 284", lite, 2.5, 'opacity=".5"') + mark;
}
const stencil = (t, x, y, c, r = -24) => `<text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})" font-family="Chakra Petch,Arial Narrow,Arial,sans-serif" font-weight="700" font-size="17" fill="${c}" letter-spacing="1">${t}</text>`;

const DEFS = {
  // ── 沈知潮：深色波波头 + 橙色发夹，月白驾驶服 ──
  zhi() {
    const sk = "#fae2d2", sh = "#edbfae", h = "#27304a", hd = "#151a2a", hl = "#5f7cb4";
    const E = { c1: "#0d5a78", c2: "#62dcee", lash: 1.15 }, e = (lid, tilt) => eye({ x: 131, y: 156, a: 19, b: 17, lid, tilt, ...E }) + eye({ x: 187, y: 156, a: 12.5, b: 16.5, far: true, lid, tilt, ...E });
    return P("M150 44C94 44 66 86 68 142C69 180 76 204 86 222L94 238L102 222L112 232L120 212L120 150L214 150L212 204L220 216L228 202C236 196 238 190 238 178C244 118 224 44 150 44Z", hd, o()) +
      neck(sk, sh, 126, 172) + suit({ main: "#eef2f3", shade: "#bfccd2", trim: "#f0700e", mark: stencil("01", 44, 338, "#f0700e") }) +
      face(FACE_F, sk, sh) + P("M100 104C120 98 190 98 212 110L212 132C190 122 150 124 132 134C120 140 110 150 104 166C99 150 98 126 100 104Z", sh, 'opacity=".62"') + blush() + nose(175, 174) +
      moods(
        e(0.03, 1) + brow(111, 131, 149, 130, 5, 3, hd) + brow(178, 130, 201, 133, 4, 3, hd) + S("M157 201Q166 205 176 200", LINE, 2.2),
        e(0.03, 1) + brow(111, 129, 149, 128, 5, 3, hd) + brow(178, 128, 201, 131, 4, 3, hd) + mouthO(166, 198, 8, 11),
        e(0.36, 4) + brow(111, 129, 151, 137, 2, 3.4, hd) + brow(177, 137, 202, 130, 2, 3.4, hd) + grit(166, 197, 10, 7) + sweat(216, 134)) +
      P("M150 42C100 42 72 78 72 130C72 162 78 192 86 214L96 232L104 218L112 226C106 196 102 170 104 150C106 138 108 130 112 120Q114 134 120 142Q124 128 133 115Q138 132 147 144Q150 127 158 113Q164 128 172 139Q176 126 184 113Q190 126 198 137Q202 128 207 118C210 140 210 170 213 200L220 212L228 196C232 188 232 182 232 176C236 150 234 120 228 100C218 62 190 42 150 42Z", h, o()) +
      P("M72 130C72 162 78 192 86 214L96 232L104 218L112 226C106 196 102 170 104 150C94 150 80 144 72 130Z", hd, 'opacity=".62"') + P("M207 118C210 140 210 170 213 200L220 212L228 196C232 188 232 182 232 176C226 160 218 140 207 118Z", hd, 'opacity=".5"') +
      P("M94 100C108 78 130 66 152 65C178 64 200 74 216 92L212 99L203 90L196 100L186 87L178 98L166 84L156 97L144 84L134 97L124 88L115 101L107 95L99 107Z", hl, 'opacity=".55"') +
      S("M133 115C131 98 134 80 142 64M158 113C158 96 157 80 153 62M184 113C182 96 176 78 166 64M112 120C108 104 110 88 118 74", hd, 1.5, 'opacity=".7"') + S("M233 150C236 126 232 102 222 84", "#ffb27a", 2.5, 'opacity=".75"') +
      `<g transform="rotate(-14 92 152)"><rect x="74" y="143" width="32" height="7.5" rx="3.7" fill="#f0700e" ${o(1.8)}/><rect x="74" y="156" width="32" height="7.5" rx="3.7" fill="#ff9a3c" ${o(1.8)}/></g>`;
  },
  // ── 岳燃：后梳短发、鼻梁创可贴、大笑，朱红与炭灰的重装驾驶服 ──
  ran() {
    const sk = "#f0c6a2", sh = "#d79c7a", h = "#7a2c1c", hd = "#451610", hl = "#c2553a";
    const E = { c1: "#7a2f0c", c2: "#f5a03c", lash: 0.75 }, e = (lid, tilt) => eye({ x: 131, y: 153, a: 19, b: 14.5, lid, tilt, ...E }) + eye({ x: 188, y: 153, a: 12.5, b: 14, far: true, lid, tilt, ...E });
    const plaster = `<g transform="rotate(14 171 166)"><rect x="159" y="161.5" width="24" height="9" rx="4" fill="#f6ead0" ${o(1.5, LINE)}/><rect x="167" y="163" width="8" height="6" rx="2" fill="#e3cfa4"/></g>`;
    const cheek = S("M112 176l6 -5M120 178l6 -5", "#c8785e", 1.8);
    return P("M150 30C96 30 78 76 84 128L92 176L214 150C226 96 212 30 150 30Z", hd, o()) +
      neck(sk, sh, 118, 180) + suit({ main: "#e2261a", shade: "#a8160f", trim: "#f3efe6", heavy: 1, mark: stencil("02", 46, 344, "#f3efe6") }) +
      ear(sk, sh, 97, 160) + face("M98 100C93 138 95 166 106 188L132 217C143 226 155 229 166 228C182 226 196 212 204 192C210 178 213 166 212 154C211 146 214 136 214 118L214 82L98 82Z", sk, sh) + P("M98 104C94 138 96 166 107 189C112 176 108 150 108 128C108 116 104 108 98 104Z", sh, 'opacity=".6"') + P("M108 100C140 92 180 92 212 100L212 124C180 112 140 114 108 130Z", sh, 'opacity=".55"') + S("M177 168Q182 178 179 182Q176 184 171 182", LINE, 1.9) +
      moods(
        e(0.08, 3) + brow(108, 131, 151, 136, 6, 5.5, hd) + brow(176, 136, 204, 131, 5, 5.5, hd) + plaster + cheek + P("M150 196Q169 202 190 189Q188 205 171 208Q157 207 150 196Z", "#fff", o(2, LINE)) + S("M192 185q4 3 2 8", LINE, 1.6),
        e(0.08, 3) + brow(108, 130, 150, 131, 6, 5.5, hd) + brow(177, 131, 204, 129, 4, 5.5, hd) + plaster + cheek + P("M147 191Q168 198 191 189Q190 216 169 218Q150 214 147 191Z", "#7c2a30", o(2, LINE)) + P("M150 193Q168 200 189 191L187 198Q168 205 152 199Z", "#fff") + P("M158 211Q170 204 182 211Q170 218 158 211Z", "#e0756f"),
        e(0.4, 5) + brow(108, 130, 152, 140, 2, 6, hd) + brow(176, 140, 205, 130, 2, 6, hd) + plaster + grit(169, 195, 17, 10) + S("M160 196L160 205M169 195L169 206M178 196L178 205", LINE, 1) + sweat(108, 120)) +
      P("M100 150C96 134 86 112 90 86C94 66 104 54 116 48L104 30L132 42L128 16L154 36L164 12L176 38L196 22L198 46C214 58 222 82 216 114L212 134C211 118 207 106 199 98L193 118L184 96L176 124L164 94L153 120L142 96L129 112L121 96C110 104 106 124 108 140Z", h, o()) +
      P("M121 96C110 104 106 124 108 140L100 150C96 134 86 112 90 86C96 84 110 88 121 96Z", hd, 'opacity=".55"') +
      P("M120 60L132 42L128 16L150 44L140 66Z", hl, 'opacity=".6"') + P("M160 50L164 12L176 38L178 62Z", hl, 'opacity=".5"') + S("M132 84C128 70 128 56 132 44M154 78C152 64 154 50 160 38M178 82C180 68 184 54 192 42M204 96C208 82 206 66 200 52", hd, 1.5, 'opacity=".7"');
  },
  // ── 白霁：遮住一只眼的乱银发，脖子上挂耳机，靛蓝驾驶服 ──
  ji() {
    const sk = "#fbe9de", sh = "#e7c3b8", h = "#e9edf4", hd = "#a7b2cb", hl = "#fff", dk = "#1c1a30";
    const E = { c1: "#9a6a04", c2: "#ffe04a", lash: 0.9 }, e = (lid, tilt) => eye({ x: 131, y: 157, a: 19, b: 15, lid, tilt, ...E }) + eye({ x: 187, y: 157, a: 12.5, b: 14.5, far: true, lid, tilt, ...E });
    const cup = (x, y) => `<circle cx="${x}" cy="${y}" r="23" fill="${dk}" ${o()}/><circle cx="${x}" cy="${y}" r="14" fill="#2c2850" stroke="#f4d43a" stroke-width="2.8"/><circle cx="${x}" cy="${y}" r="4.5" fill="#f4d43a"/>`;
    return P("M150 40C100 38 72 78 74 128L60 142L78 150L66 172L88 174L84 198L104 190L120 150L214 150L216 186L232 170L226 150L242 138L228 120C232 80 210 42 150 40Z", hd, o()) +
      S("M100 250C102 212 200 212 204 252", dk, 9) + neck(sk, sh, 127, 171) + suit({ main: "#4a3cc0", shade: "#2d2484", trim: "#f4d43a", dark: "#1f1c3a", mark: stencil("03", 44, 338, "#f4d43a") }) + cup(98, 256) + cup(206, 258) +
      face(FACE_F, sk, sh) + P("M100 104C120 98 190 98 212 110L212 138C190 128 150 130 132 140C120 146 110 154 104 170C99 150 98 126 100 104Z", sh, 'opacity=".6"') + nose(175, 175) +
      moods(
        e(0.34, 4) + brow(111, 138, 149, 140, 3, 2.6, "#7d86a0") + S("M158 202L173 200", LINE, 2.2),
        e(0.34, 4) + brow(111, 136, 149, 138, 3, 2.6, "#7d86a0") + mouthO(166, 199, 7, 8),
        e(0.5, 6) + brow(111, 136, 151, 145, 1, 3, "#7d86a0") + grit(166, 198, 9, 6) + sweat(108, 128)) +
      P("M146 40L134 20L162 36C198 38 228 68 228 112L242 126L226 134L224 178L213 164L205 198L196 170L186 192L178 162L170 180C170 152 166 132 160 116L152 143L146 121L136 147L128 124L120 148L112 130L107 170L99 150L92 188L85 160L70 170L80 140L62 132L76 116C70 72 100 42 146 40Z", h, o()) +
      P("M228 112L242 126L226 134L224 178L213 164L205 198L196 170L186 192L178 162L170 180C170 152 166 132 160 116C182 100 208 100 228 112Z", hd, 'opacity=".5"') + P("M76 116L62 132L80 140L70 170L85 160L92 188L99 150L107 170L112 130C100 124 88 120 76 116Z", hd, 'opacity=".5"') +
      P("M96 96C110 74 132 62 154 62C180 62 202 74 216 94L206 92L198 102L188 88L178 100L166 84L156 98L144 86L134 100L122 90L112 104L104 96Z", "#fff", 'opacity=".9"') +
      S("M128 124C126 104 130 84 140 66M146 121C146 102 150 82 156 62M160 116C166 98 174 82 186 68M112 130C104 112 106 92 116 74M196 170C200 148 198 126 190 108M213 164C216 146 214 128 208 114", "#8f9ab6", 1.5, 'opacity=".8"') + S("M229 110C229 86 220 66 204 52", "#ffe98a", 2.4, 'opacity=".9"');
  },
  // ── 阿汐：马尾、耳麦，青色夹克 ──
  xi() {
    const sk = "#f8dcc6", sh = "#e7b79e", h = "#8a5230", hd = "#57301c", hl = "#c98a54", dk = "#22262f";
    const E = { c1: "#5c3210", c2: "#e8a850", lash: 1.1 }, e = (lid, tilt) => eye({ x: 131, y: 155, a: 19, b: 16, lid, tilt, ...E }) + eye({ x: 187, y: 155, a: 12.5, b: 15.5, far: true, lid, tilt, ...E });
    const jacket = P("M10 360C14 304 54 276 112 258L190 258C240 274 276 300 286 360Z", "#1f8e9a", o()) + P("M10 360C14 304 54 276 112 258L128 268C84 290 58 320 54 360Z", "#156b76") +
      P("M124 226L176 226L182 262L150 300L118 262Z", "#f3ecdc", o()) + S("M126 240Q150 250 176 240M124 252Q150 262 178 252", "#d8cdb4", 1.6) +
      S("M150 296L150 360", "#0f4f58", 3) + P("M104 240L124 228L150 296L128 316L94 284Z", "#2aa9b6", o()) + P("M198 240L178 228L150 296L172 316L208 284Z", "#2aa9b6", o()) + S("M108 250L132 306M194 250L168 306", "#4fd8ff", 2.5) + `<rect x="145" y="300" width="10" height="16" rx="3" fill="#dfe7ea" ${o(1.6)}/>` +
      S("M30 352C46 310 80 288 110 276M272 352C258 316 232 294 198 278", "#4fd8ff", 4) + `<rect x="58" y="318" width="26" height="17" rx="2" fill="#f3ecdc" ${o(1.6)} transform="rotate(-18 70 326)"/>` + S("M62 330l14 -5", "#1f8e9a", 2) + S("M286 358C278 322 262 300 238 284", "#fff", 2.5, 'opacity=".45"');
    return P("M96 64C60 50 30 70 26 110C22 150 34 186 30 220C44 214 54 200 58 184C62 204 74 214 86 216C76 184 84 140 100 110Z", h, o()) + P("M58 184C62 204 74 214 86 216C76 184 84 140 100 110C80 120 62 150 58 184Z", hd, 'opacity=".6"') + S("M40 110C36 140 44 170 42 196M64 86C52 110 54 140 62 164", hd, 1.5, 'opacity=".7"') +
      P("M150 44C100 44 78 84 82 132L92 168L214 150C226 100 212 44 150 44Z", hd, o()) + neck(sk, sh, 126, 172) + jacket +
      ear(sk, sh, 97, 162) + face(FACE_F, sk, sh) + P("M100 104C120 98 190 98 212 110L212 130C190 120 150 122 132 132C120 138 110 150 104 166C99 150 98 126 100 104Z", sh, 'opacity=".6"') + blush() + nose(175, 173) +
      moods(
        e(0.02, 0) + brow(111, 130, 149, 128, 6, 3, hd) + brow(178, 128, 201, 131, 5, 3, hd) + S("M154 198Q167 208 181 196", LINE, 2.3),
        e(0.02, 0) + brow(111, 128, 149, 126, 6, 3, hd) + brow(178, 126, 201, 129, 5, 3, hd) + P("M153 196Q167 201 181 195Q178 211 167 212Q156 211 153 196Z", "#7c2a30", o(2, LINE)) + P("M159 207Q167 202 175 207Q167 213 159 207Z", "#e0756f"),
        e(0.12, -3) + brow(111, 134, 149, 126, 3, 3, hd) + brow(178, 126, 201, 134, 3, 3, hd) + mouthO(167, 198, 6, 9) + sweat(216, 132)) +
      P("M106 72C82 58 80 100 84 128C86 146 90 160 94 172L102 150C104 136 110 124 120 114C140 122 170 118 190 104C196 116 204 126 212 132C222 96 210 54 164 44C140 40 120 50 106 72Z", h, o()) +
      P("M94 172L102 150C104 136 110 124 120 114C108 112 92 118 84 128C86 146 90 160 94 172Z", hd, 'opacity=".55"') + P("M112 76C128 60 150 54 172 58C190 62 202 74 208 90C192 80 170 74 150 76C136 78 122 84 112 96Z", hl, 'opacity=".55"') +
      S("M120 114C132 96 150 84 172 80M190 104C188 90 182 78 172 68", hd, 1.5, 'opacity=".7"') +
      S("M90 150C78 100 112 52 164 42", dk, 7) + S("M92 140C84 100 114 60 160 48", "#59606e", 1.6, 'opacity=".9"') + `<circle cx="93" cy="160" r="16" fill="${dk}" ${o()}/><circle cx="93" cy="160" r="8.5" fill="none" stroke="#4fd8ff" stroke-width="2.6"/><circle cx="93" cy="160" r="3" fill="#4fd8ff"/>` +
      S("M98 174C102 202 122 216 144 214", dk, 3.6) + `<rect x="141" y="207" width="15" height="10" rx="4" fill="${dk}" ${o(1.6)}/><circle cx="151" cy="212" r="1.8" fill="#4fd8ff"/>`;
  },
  // ── 老灯：灰胡子、毛线帽、旧大衣 ──
  deng() {
    const sk = "#e6ba98", sh = "#c58f6c", g = "#d5d8dc", gd = "#9aa1ab", cap = "#2c3a4c", capd = "#1c2734", coat = "#55503f", coatd = "#38352a", ac = "#d7a23c";
    const E = { c1: "#2e2018", c2: "#8a6a48", lash: 0.45, soft: 0 }, e = (lid, tilt) => eye({ x: 132, y: 154, a: 14, b: 8.5, lid, tilt, ...E }) + eye({ x: 188, y: 154, a: 10, b: 8, far: true, lid, tilt, ...E });
    const br = (dy, k) => P(`M106 ${138 + dy + k}C118 ${128 + dy} 138 ${128 + dy} 152 ${138 + dy - k}L150 ${144 + dy - k}C136 ${138 + dy} 120 ${138 + dy} 108 ${146 + dy + k}Z`, g, o(1.8)) + P(`M176 ${138 + dy - k}C186 ${130 + dy} 198 ${130 + dy} 206 ${138 + dy + k}L205 ${145 + dy + k}C196 ${139 + dy} 186 ${139 + dy} 178 ${144 + dy - k}Z`, g, o(1.8));
    const wr = S("M108 152l-8 -4M108 158l-9 1M146 166C138 170 128 170 120 166M196 166C192 168 186 168 182 166M150 176C144 182 142 188 144 194", "#a26f50", 1.5, 'opacity=".8"');
    const beard = P("M98 158C96 196 110 228 136 246C152 256 178 256 192 242C206 226 214 200 213 170C206 186 196 194 187 192C177 187 160 185 148 190C132 194 112 184 98 158Z", g, o()) + P("M98 158C96 196 110 228 136 246C146 252 160 255 172 254C150 244 130 224 122 196C112 190 104 176 98 158Z", gd, 'opacity=".75"') + S("M130 208C134 222 142 234 152 242M152 206C154 220 160 232 168 240M178 206C178 220 180 230 184 238", gd, 1.5);
    const mous = P("M140 194C150 182 166 182 173 190C180 182 192 183 198 193C192 203 180 202 173 197C164 204 148 205 140 194Z", "#e6e8ea", o(2)) + S("M173 190L173 197", gd, 1.4);
    return P("M92 100C84 130 86 160 96 184L210 170C218 150 220 124 214 100Z", gd, o()) + neck(sk, sh, 118, 180) +
      P("M4 360C8 300 50 272 110 256L192 256C244 272 282 300 292 360Z", coat, o()) + P("M4 360C8 300 50 272 110 256L126 268C82 290 56 320 52 360Z", coatd) +
      P("M100 232C128 252 176 252 200 234L208 268C180 292 122 292 94 268Z", ac, o()) + S("M112 244L110 274M126 250L125 281M142 254L142 285M158 254L159 285M174 250L176 281M189 244L192 273", "#a87a22", 1.6) + P("M150 284L172 280L180 360L146 360Z", ac, o()) + S("M158 296L160 356M168 294L171 356", "#a87a22", 1.6) +
      P("M92 262L64 250L40 300L84 326L120 290Z", coat, o()) + P("M210 262L236 252L258 300L218 324L186 290Z", coat, o()) + P("M92 262L120 290L84 326L78 316L106 290L84 268Z", coatd) + `<circle cx="112" cy="338" r="5" fill="${coatd}" ${o(1.6)}/>` + S("M292 358C284 322 266 300 242 284", "#ffd98a", 2.5, 'opacity=".4"') +
      ear(sk, sh, 97, 160) + face(FACE_M, sk, sh) + P("M98 100C94 138 96 168 110 194C116 176 112 150 114 134L214 130L214 100Z", sh, 'opacity=".55"') + S("M176 150Q188 174 184 182Q178 187 168 183", LINE, 2) + wr +
      moods(
        beard + e(0.1, -1) + br(0, 0) + mous,
        beard + e(0.1, -1) + br(-2, 0) + P("M158 202Q172 210 186 201Q174 218 158 202Z", "#6a2228", o(1.8, LINE)) + mous,
        beard + e(0.42, 2) + br(2, 4) + grit(172, 200, 13, 7) + mous + sweat(108, 142)) +
      P("M90 128C80 70 112 28 156 28C200 28 230 66 220 124C190 108 124 108 90 128Z", cap, o()) + P("M90 128C80 70 112 28 156 28C132 40 112 70 112 116C104 118 96 122 90 128Z", capd, 'opacity=".7"') + S("M130 40C122 60 118 84 120 110M156 30C152 54 152 84 154 106M184 38C188 60 190 84 188 108", capd, 1.6) +
      P("M86 118C120 98 190 98 224 114L222 146C190 128 122 128 88 150Z", cap, o()) + S("M100 114L102 142M114 108L116 136M130 104L132 132M146 102L148 130M162 102L163 130M178 104L179 132M194 107L194 136M208 112L208 140", capd, 1.8) + S("M87 136C122 116 190 116 223 132", ac, 4);
  },
  // ── 「蚀」：不是脸，是一枚带故障撕裂的日蚀之眼 ──
  shi() {
    const c = "#ff4a1c", id = "ps" + (++uid);
    const core = (dx) => `<g transform="translate(${dx} 0)"><circle cx="150" cy="172" r="78" fill="${c}"/><circle cx="158" cy="165" r="74" fill="#0a0506"/><path d="M84 172Q150 128 216 172Q150 216 84 172Z" fill="none" stroke="${c}" stroke-width="3.5"/><path class="pt-pupil" d="M150 140C160 160 160 184 150 204C140 184 140 160 150 140Z" fill="${c}"/><circle cx="150" cy="172" r="5" fill="#0a0506"/></g>`;
    const slice = (y, hgt, dx) => `<clipPath id="${id}${y}"><rect x="0" y="${y}" width="300" height="${hgt}"/></clipPath><g clip-path="url(#${id}${y})">${core(dx)}</g>`;
    return `<circle cx="150" cy="172" r="112" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="2 9" opacity=".7"/><circle cx="150" cy="172" r="96" fill="none" stroke="${c}" stroke-width="1" opacity=".45"/>` +
      S("M150 44L150 70M150 274L150 300M22 172L48 172M252 172L278 172", c, 2) +
      moods(
        slice(60, 72, 0) + slice(132, 14, -12) + slice(146, 44, 0) + slice(190, 10, 9) + slice(200, 90, 0) + `<rect x="30" y="131" width="40" height="3" fill="${c}"/><rect x="238" y="190" width="34" height="3" fill="${c}"/><rect x="226" y="120" width="18" height="2" fill="${c}" opacity=".6"/>`,
        slice(60, 60, 0) + slice(120, 18, 14) + slice(138, 40, -4) + slice(178, 16, -16) + slice(194, 96, 0) + `<rect x="222" y="121" width="52" height="3" fill="${c}"/><rect x="24" y="180" width="44" height="3" fill="${c}"/><rect x="40" y="206" width="20" height="2" fill="${c}" opacity=".6"/>`,
        slice(60, 50, -6) + slice(110, 22, 18) + slice(132, 30, -14) + slice(162, 20, 10) + slice(182, 24, -20) + slice(206, 90, 4) + S("M118 110L140 150L128 168L156 196L146 232", "#0a0506", 5) + S("M118 110L140 150L128 168L156 196L146 232", c, 1.5) + `<rect x="18" y="118" width="60" height="4" fill="${c}"/><rect x="228" y="170" width="54" height="4" fill="${c}"/><rect x="20" y="214" width="36" height="3" fill="${c}"/>`);
  },
};

const CROP = { zhi: "54 52 192 192", ran: "58 44 194 194", ji: "50 44 204 204", xi: "44 50 200 200", deng: "54 40 204 204", shi: "22 44 256 256" };
const CSS = `.pt .pt-talk,.pt .pt-hurt{display:none}.pt[data-mood=talk] .pt-calm,.pt[data-mood=hurt] .pt-calm{display:none}.pt[data-mood=talk] .pt-talk,.pt[data-mood=hurt] .pt-hurt{display:inline}.pt.pt-speak .pt-calm,.pt.pt-speak .pt-talk{display:inline}.pt.pt-speak .pt-calm{animation:ptflap .3s steps(1) infinite}.pt.pt-speak .pt-talk{animation:ptflap .3s steps(1) -.15s infinite}@keyframes ptflap{0%{opacity:1}50%,100%{opacity:0}}@media (prefers-reduced-motion:reduce){.pt.pt-speak .pt-calm{animation:none;opacity:0}.pt.pt-speak .pt-talk{animation:none}}`;
export const PORTRAIT_IDS = Object.keys(DEFS);
export function hasPortrait(id) { return !!DEFS[id]; }
export function portrait(id, { size = 96, mood = "calm", crop = "bust", flip = false } = {}) {
  if (!document.getElementById("pt-css")) { const st = document.createElement("style"); st.id = "pt-css"; st.textContent = CSS; document.head.append(st); }
  const svg = document.createElementNS(NS, "svg"), face = crop === "face", vb = face ? CROP[id] || "56 58 188 188" : "0 0 300 360";
  svg.setAttribute("viewBox", vb); svg.setAttribute("class", "pt pt-" + id); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("preserveAspectRatio", "xMidYMin slice");
  const w = typeof size === "number" ? size + "px" : size; // 数字=像素宽；也可以传 "100%" 之类交给外层排版
  svg.style.cssText = `display:block;overflow:hidden;fill:none;stroke:none;width:${w};height:auto;aspect-ratio:${face ? "1" : "5/6"}`;
  svg.dataset.mood = mood === "tense" ? "hurt" : mood || "calm"; svg.dataset.id = id;
  svg.innerHTML = `<g${flip ? ' transform="translate(300 0) scale(-1 1)"' : ""}>${DEFS[id] ? DEFS[id]() : ""}</g>`;
  svg.setMood = (m) => { svg.dataset.mood = m === "tense" ? "hurt" : m || "calm"; return svg; };
  return svg;
}
