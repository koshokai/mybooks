// 把机甲（worlds/mech）打成一份能装进手机的离线包：node build.mjs
// 只装机甲用得到的文件，目录和网页版一样，所以里面的相对地址都不用改；不改动网页版。结果在 www/，每次重新生成
import { build, transform } from "esbuild";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "../.."), OUT = join(HERE, "www"), M = "worlds/mech", V = join(ROOT, "shared/vendor/three");
const cut = (s, re, b = "") => { if (!re.test(s)) throw new Error("找不到要换的一段：" + re); return s.replace(re, b); };
const put = async (f, d) => { await mkdir(dirname(join(OUT, f)), { recursive: true }); await writeFile(join(OUT, f), d); }, copy = async (f, to = f) => { await mkdir(dirname(join(OUT, to)), { recursive: true }); await cp(resolve(ROOT, f), join(OUT, to), { recursive: true }); };
const target = ["safari16.4", "chrome111"], opt = { minify: true, target, legalComments: "none", charset: "utf8" };
await rm(OUT, { recursive: true, force: true });

/* 1. 从两个入口和三种语言的词典出发，找出真正用到的脚本，一个个压缩，放在原来的位置 */
const langs = (await readdir(join(ROOT, M, "js"))).filter((f) => /^(ja|en)-\w+\.js$|^(ja|en)\.js$/.test(f)).map((f) => join(ROOT, M, "js", f));
const three = { name: "three", setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: join(V, "three.module.min.js") })); b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: join(V, "addons", a.path.slice(13)) })); } };
const seen = await build({ entryPoints: [join(ROOT, M, "js/main.js"), join(ROOT, M, "space/js/main.js"), ...langs], bundle: true, write: false, metafile: true, outdir: "x", format: "esm", plugins: [three], absWorkingDir: ROOT, logLevel: "error" });
const JS = new Set([...Object.keys(seen.metafile.inputs), "shared/gl-safe.js", "shared/arcade.js", M + "/js/lang.js", M + "/js/gate.js"]);
for (const f of JS) { let s = await readFile(join(ROOT, f), "utf8"); if (f.endsWith("js/lang.js")) s = cut(s, /if \(l === "ja"\) \{ var k = D\.createElement\("link"\).*?\}\n/, ""); await put(f, f.includes(".min.") ? s : (await transform(s, opt)).code); }
await build({ ...opt, entryPoints: [join(HERE, "src/native.js")], outfile: join(OUT, "native.js"), format: "iife", bundle: true });
await copy("shared/vendor/three/LICENSE", "three-license.txt");

/* 2. 素材。银河和环带行星换成自己生成的（网页版那两张的授权和商店的加密分发有冲突） */
for (const f of ["assets", "css", "space/space.css", "credits.html", "privacy.html"]) await copy(join(M, f)); await rm(join(OUT, M, "assets/font"), { recursive: true, force: true });
for (const f of ["earth.webp", "earth_s.webp", "earth_night.webp", "earth_night_s.webp", "rocks.bin", "rocks.webp", "rocks_n.webp"]) await copy("worlds/cosmos/assets/" + f);
for (const f of ["milky.webp", "milky_s.webp", "jupiter.webp", "jupiter_s.webp"]) await copy(join(HERE, "resources", f), "worlds/cosmos/assets/" + f);
await copy(join(HERE, "resources/font"), "font"); await put("font/font.css", [500, 700].map((w) => `@font-face{font-family:"Chakra Petch";font-weight:${w};src:url(chakra-petch-latin-${w}-normal.woff2) format("woff2")}`).join("\n"));

/* 3. 页面：去掉联网字体、离线缓存、返回乐园；接上手机自己的存档和震动 */
const buzz = `<script>try{if(parent!==window&&parent.WXNative&&parent.WXNative.native)Object.defineProperty(navigator,"vibrate",{configurable:true,value:function(v){return parent.navigator.vibrate(v)}})}catch(e){}</script>`;
for (const f of ["index.html", "space/index.html"]) {
  let h = await readFile(join(ROOT, M, f), "utf8"); h = cut(h, /\s*<link rel="preconnect"[^>]*>\s*<link rel="preconnect"[^>]*>/); h = cut(h, /<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="../../font/font.css" /><style>a.back{display:none!important}</style>' + buzz);
  h = cut(h, /\n\s*if \("serviceWorker" in navigator && [^\n]*/); h = h.replace(/\s*<meta property="og:image"[^>]*>/, ""); await put(join(M, f), h);
}
for (const f of ["land.html", "space/land.html"]) { let h = await readFile(join(ROOT, M, f), "utf8"); h = cut(h, /(<script src="[./]*js\/lang\.js" data-shell>)/, `<script src="${f === "land.html" ? "../../" : "../../../"}native.js"></script>$1`); h = cut(h, /<a class="back" href="[^"]*"/, '<a class="back" href="#"'); h = cut(h, /try \{ history\.replaceState\(history\.state, "", "\.\/" \+ location\.search \+ location\.hash\); \} catch \(e\) \{\}/); /* 地址要留着文件名：系统内存不够时会重启网页，只剩文件夹就打不开了 */ await put(join(M, f), h); }
await put("index.html", `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>潮心防线</title><style>html{background:#05080d}</style><script src="native.js"></script></head><body><script>/* 先把存档从系统文件里取回来，再开游戏 */WXNative.ready.then(function(){location.replace("/worlds/mech/land.html"+location.search)})</script></body></html>`);

/* 4. 检查：脚本、样式、图片，凡是写在页面和代码里的，包里都要有；不许有联网的地址 */
const bad = []; let n = 0, size = 0; const has = async (f) => stat(f).then(() => true, () => false);
const walk = async (d) => { for (const e of await readdir(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) { await walk(f); continue; } n++; size += (await stat(f)).size; if (!/\.(html|css|js)$/.test(e.name)) continue; const s = await readFile(f, "utf8"), r = relative(OUT, f);
  if (/fonts\.g(oogleapis|static)\.com|serviceWorker\.register/.test(s)) bad.push(r + " 还会联网");
  for (const m of s.matchAll(/["'`(=]((?:\.{0,2}\/)?(?:[\w-]+\/)*)\?(?:act|at|lv|back|bay|sortie|all|lang)\b/g)) if (m[1]) bad.push(`${r} 的跳转只写了文件夹：${m[0]}（App 里会被送回首页）`);
  const base = r === "worlds/mech/space/index.html" ? join(OUT, M) : dirname(f), L = [...(f.endsWith(".js") ? s.matchAll(/(?:from|import\(?)\s*["'](\.[^"'?]+)["']/g) : f.endsWith(".css") ? s.matchAll(/url\(["']?(?!data:)([^"')?#]+)/g) : s.matchAll(/(?:src|href)=["'](?!data:|\w+:|#)([^"'?#]+)/g))].map((m) => m[1]); for (const u of L) if (!(await has(join(base, u)))) bad.push(r + " → " + u); } }; await walk(OUT);
for (const f of ["assets/lan/lan.bin", "assets/space/carrier.bin", "assets/story/story1_s.webp", "assets/planet"]) if (!(await has(join(OUT, M, f)))) bad.push("少了 " + f);
if (bad.length) throw new Error("打包有问题：\n" + bad.join("\n")); console.log(`打好了：${n} 个文件，${(size / 1048576).toFixed(1)} MB`);
