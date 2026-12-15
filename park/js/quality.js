/*
 * 万象乐园 · 画质档位（高 / 中 / 低）
 * 默认「自动」：看设备（手机 / 电脑）和显卡型号挑一档；HUD 里的「画质」按钮可以手动指定，记在本机。
 * 测试时也可以用 ?q=high|medium|low 指定。
 * 任何档位都保留：PBR 贴图、环境光照（IBL）、电影色调映射、调色 —— 这些很便宜，却决定了「质感」。
 */
const KEY = "wx.park.tier";
export const TIER_NAMES = { high: "高", medium: "中", low: "低" };

export function gpuInfo(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
  } catch { return ""; }
}

/** 根据设备猜一个档位 */
export function guessTier(mobile, gpu) {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|software|microsoft basic/.test(g)) return "low";
  if (mobile) {
    // 苹果 A 系列 / 骁龙 6xx 以上 / Mali-G7x 以上 / Xclipse / Immortalis：中；其余：低
    if (/apple/.test(g)) return "medium";
    const adreno = /adreno[^\d]*(\d{3})/.exec(g);
    if (adreno) return +adreno[1] >= 640 ? "medium" : "low";
    if (/immortalis|xclipse/.test(g)) return "medium";
    const mali = /mali-g(\d+)/.exec(g);
    if (mali) return +mali[1] >= 72 ? "medium" : "low";
    return "low";
  }
  if (/intel/.test(g) && /(hd graphics|uhd graphics [56]\d\d|hd \d{3,4})/.test(g)) return "medium";
  return "high";
}

export function getChoice() {
  const m = /[?&]q=(high|medium|low|auto)\b/.exec(location.search);
  if (m) return m[1];
  try { const v = localStorage.getItem(KEY); if (v && /^(high|medium|low|auto)$/.test(v)) return v; } catch {}
  return "auto";
}
export function setChoice(v) { try { localStorage.setItem(KEY, v); } catch {} }

/** 各档位的具体设置 */
export function tierSettings(tier, mobile) {
  const T = {
    high: {
      shadow: mobile ? 2048 : 2048, softShadow: true, msaa: 4, maxPR: mobile ? 2 : 1.75,
      reflectWater: true, waterRT: mobile ? 384 : 512, ao: !mobile, bloomDay: true, fxaa: false,
      pointLights: mobile ? 3 : 6, crowd: mobile ? 90 : 140, trees: 1, leafCards: true, cloudSprites: 26,
    },
    medium: {
      shadow: mobile ? 1024 : 2048, softShadow: true, msaa: mobile ? 2 : 4, maxPR: mobile ? 1.75 : 1.5,
      reflectWater: false, waterRT: 0, ao: false, bloomDay: true, fxaa: false,
      pointLights: mobile ? 2 : 4, crowd: mobile ? 72 : 110, trees: 0.85, leafCards: !mobile, cloudSprites: 20,
    },
    low: {
      shadow: 1024, softShadow: false, msaa: 0, maxPR: mobile ? 1.5 : 1.25,
      reflectWater: false, waterRT: 0, ao: false, bloomDay: false, fxaa: true,
      pointLights: 0, crowd: mobile ? 48 : 80, trees: 0.65, leafCards: false, cloudSprites: 14,
    },
  };
  return { tier, ...T[tier] };
}
