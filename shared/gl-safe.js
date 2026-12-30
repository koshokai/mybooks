/*
 * 万象 · 着色器防护（要在任何 WebGL 代码之前载入，用普通 <script>，不要加 defer / module）
 *
 * 负数求幂、零向量归一化、acos 越界、负数开方在 GLSL 里是「未定义」：有的显卡能算对，
 * 很多手机和独立显卡给出 NaN。一个 NaN 像素经过辉光模糊，会糊成一大片黑。
 * 这里在着色器交给显卡之前：
 *   1. 把 pow / normalize / sqrt / inversesqrt / acos / asin / log 换成不会出 NaN 的写法；
 *   2. 在片元着色器出口再兜一次底：NaN 归零，过大的值压到半精度浮点放得下的范围。
 */
(() => {
  if (window.__glSafe) return; window.__glSafe = true;
  const T = ["float", "vec2", "vec3", "vec4"];
  const lib = (() => {
    const c = "xyzw"; let o = `
WXP float wxPow1(WXP float a, WXP float b){ return a > 0.0 ? pow(a, b) : (a < 0.0 && mod(b, 2.0) == 0.0 ? pow(-a, b) : (b == 0.0 ? 1.0 : 0.0)); }
WXP float wxNormalize(WXP float a){ return sign(a); }
`;
    T.forEach((t, i) => {
      const each = (f) => (i ? `${t}(${[...c.slice(0, i + 1)].map((k) => f("." + k)).join(", ")})` : f(""));
      o += `WXP ${t} wxPow(WXP ${t} a, WXP ${t} b){ return ${each((k) => `wxPow1(a${k}, b${k})`)}; }
WXP ${t} wxSqrt(WXP ${t} a){ return sqrt(max(a, 0.0)); }
WXP ${t} wxInvSqrt(WXP ${t} a){ return inversesqrt(max(a, 1e-20)); }
WXP ${t} wxAcos(WXP ${t} a){ return acos(clamp(a, -1.0, 1.0)); }
WXP ${t} wxAsin(WXP ${t} a){ return asin(clamp(a, -1.0, 1.0)); }
WXP ${t} wxLog(WXP ${t} a){ return log(max(a, 1e-20)); }
WXP ${t} wxLog2(WXP ${t} a){ return log2(max(a, 1e-20)); }
`;
      // 先按最大分量缩放再归一化：极小的向量（比如贴近看时的导数）也不会下溢成零
      if (i) o += `WXP ${t} wxNormalize(WXP ${t} v){ WXP ${t} q = abs(v); WXP float m = ${["max(q.x, q.y)", "max(max(q.x, q.y), q.z)", "max(max(q.x, q.y), max(q.z, q.w))"][i - 1]}; if (!(m > 0.0)) return ${t}(0.0); v /= m; return v * inversesqrt(dot(v, v)); }\n`;
    });
    return o + ["pow", "normalize", "sqrt", "inversesqrt", "acos", "asin", "log", "log2"].map((k) => `#undef ${k}\n`).join("") + "#define pow wxPow\n#define normalize wxNormalize\n#define sqrt wxSqrt\n#define inversesqrt wxInvSqrt\n#define acos wxAcos\n#define asin wxAsin\n#define log wxLog\n#define log2 wxLog2\n";
  })();
  const NEED = /\b(pow|normalize|sqrt|inversesqrt|acos|asin|log2?)\s*\(/;

  function safe(src, frag) {
    if (typeof src !== "string" || src.includes("wxPow1")) return src;
    const L = src.split("\n"), v3 = /^\s*#version\s+300/.test(src);
    let at = 0;
    for (let i = 0; i < L.length; i++) if (/^\s*#\s*(version|extension)\b/.test(L[i])) at = i + 1;
    // #extension 夹在 #ifdef 里时，插到整块之后
    let depth = 0; for (let i = 0; i < at; i++) { if (/^\s*#\s*if/.test(L[i])) depth++; else if (/^\s*#\s*endif/.test(L[i])) depth--; }
    while (depth > 0 && at < L.length) { if (/^\s*#\s*if/.test(L[at])) depth++; else if (/^\s*#\s*endif/.test(L[at])) depth--; at++; }
    let head = "";
    if (NEED.test(src)) head += (frag && !v3 ? "#ifdef GL_FRAGMENT_PRECISION_HIGH\n#define WXP highp\n#else\n#define WXP mediump\n#endif" : "#define WXP highp") + lib;
    let tail = "";
    if (frag && v3) {
      const m = src.match(/\bout\s+(?:(?:highp|mediump|lowp)\s+)?vec4\s+(\w+)\s*;/g);
      if (m && m.length === 1 && /\bvoid\s+main\s*\(/.test(src)) { // 只有一个颜色输出的才兜底
        const o = m[0].match(/(\w+)\s*;$/)[1];
        head += "#define main wxMain\n";
        tail = `\n#undef main\nvoid main(){ wxMain(); highp vec4 c = ${o}; highp uvec4 b = floatBitsToUint(c) & 0x7fffffffu; if (b.x > 0x7f800000u) c.x = 0.0; if (b.y > 0x7f800000u) c.y = 0.0; if (b.z > 0x7f800000u) c.z = 0.0; if (b.w > 0x7f800000u) c.w = 1.0; ${o} = clamp(c, -60000.0, 60000.0); }\n`;
      }
    }
    if (!head) return src;
    L.splice(at, 0, head);
    return L.join("\n") + tail;
  }
  window.__glSafeSrc = safe;
  const kind = new WeakMap();
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    /* 是顶点还是片元，建的时候就记下来。不能去问显卡：一问就得等它把前面的着色器全编译完，画面会跟着停住 */
    const f = C.prototype.shaderSource, mk = C.prototype.createShader, FRAG = C.FRAGMENT_SHADER;
    C.prototype.createShader = function (type) { const sh = mk.call(this, type); if (sh) kind.set(sh, type); return sh; };
    C.prototype.shaderSource = function (sh, src) {
      let s = src; try { s = safe(src, (kind.has(sh) ? kind.get(sh) : this.getShaderParameter(sh, this.SHADER_TYPE)) === FRAG); } catch {}
      return f.call(this, sh, s);
    };
  }

  /*
   * 手机显存紧张、或切到后台时，系统会把画面整个收走，稍后再还回来。
   * 页面给了 window.__glBack = { hold, redo, save, at } 的：什么都不盖（hold 先换上自己的底色），等画面还回来就地重做（redo），几秒还没回来就自动重进，
   *   重进后用 __glCame() 取回 at() 记下的位置；刚重进过又出事，才请人点一下。
   * 没给的页面：请人点一下重新载入（存档都在本机）。
   */
  const WORDS = { zh: ["画面被手机暂停了，点一下就能接着看", "接着看"], ja: ["画面が一時停止しました。タップすると続きを表示します", "続きを見る"], en: ["Your device paused the picture. Tap to pick up where you left off", "Continue"] };
  const FLAG = "wx.gl.back." + location.pathname, mem = (v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(FLAG) || "null"); sessionStorage.setItem(FLAG, JSON.stringify(v)); return true; } catch { return null; } };
  window.__glCame = () => { const m = mem(); if (!m || m.used || Date.now() - m.t > 60000) return null; mem({ ...m, used: 1 }); return m.at || null; };
  let shown = false, bye = false, hidAt = -1e9; addEventListener("pagehide", () => { bye = true; }); addEventListener("pageshow", () => { bye = false; }); /* 离开这一页时主动还掉的，不算 */ document.addEventListener("visibilitychange", () => { hidAt = performance.now(); });
  const ask = () => {
    if (shown) return; shown = true; const w = WORDS[(document.documentElement.lang || "zh").slice(0, 2)] || WORDS.zh;
    const d = document.createElement("div"); d.id = "glLost"; d.setAttribute("role", "alertdialog"); d.setAttribute("translate", "no");
    d.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(6,12,20,.94);color:#f4f0e8;font:500 16px/1.8 system-ui,'PingFang SC','Microsoft YaHei',sans-serif;text-align:center;padding:24px";
    d.innerHTML = `<div><p style="margin:0 0 18px">${w[0]}</p><button type="button" style="font:700 16px/1 inherit;padding:15px 34px;border:0;border-radius:999px;background:#f6efe2;color:#1b1712;cursor:pointer">${w[1]}</button></div>`;
    d.querySelector("button").onclick = () => location.reload();
    document.body.appendChild(d); d.querySelector("button").focus();
  };
  const again = (B) => { const m = mem(); let at = null; try { B.save && B.save(); at = B.at ? B.at() : 1; } catch {} if ((m && Date.now() - m.t < 90000) || !mem({ t: Date.now(), at })) return ask(); location.reload(); };
  addEventListener("webglcontextlost", (e) => {
    const c = e.target; if (!c || !c.isConnected || bye) return;
    e.preventDefault(); const away = () => document.hidden || performance.now() - hidAt < 3000;
    const r = c.getBoundingClientRect(), big = r.width >= innerWidth * 0.4 && r.height >= innerHeight * 0.3, B = window.__glBack;
    if (B && big) {
      /* 切到后台被收走的不算显存不够，不降画质 */
      if (!away()) try { window.__quality && window.__quality.lost(); } catch {}
      try { B.hold && B.hold(); } catch {}
      let done = 0, n = 0; c.addEventListener("webglcontextrestored", () => { done = 1; setTimeout(() => { try { B.redo(); } catch (x) { console.warn(x); again(B); } }, 0); }, { once: true });
      const t = setInterval(() => { if (done || !c.isConnected) return clearInterval(t); if (document.hidden || ++n < 16) return; clearInterval(t); again(B); }, 250);
      return;
    }
    setTimeout(() => {
      if (shown || !c.isConnected) return; const r = c.getBoundingClientRect();
      if (r.width < innerWidth * 0.4 || r.height < innerHeight * 0.3) return;
      try { window.__quality && window.__quality.lost(); } catch {}
      ask();
    }, 600);
  }, true);
})();
