// 把 worlds/aquarium 打成一份能装进手机的离线包：node build.mjs
// 不改动网页版的任何文件；结果在 www/，每次都重新生成
import { build } from "esbuild";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "../.."), SRC = join(ROOT, "worlds/aquarium"), SH = join(ROOT, "shared"), OUT = join(HERE, "www");
const must = (s, a, b) => { if (!s.includes(a)) throw new Error("找不到要换的一段：" + a.slice(0, 80)); return s.replace(a, b); };
const cut = (s, re, b = "") => { if (!re.test(s)) throw new Error("找不到要换的一段：" + re); return s.replace(re, b); };

await rm(OUT, { recursive: true, force: true }); await mkdir(join(OUT, "js"), { recursive: true });
const keep = new Set(); const three = { name: "three", setup(b) { /* 装进 App 的照片只留作者放弃了权利的（CC0）；要署名的几张只在网页版里用 */ b.onLoad({ filter: /fish-photos\.js$/ }, async (a) => { const t = await readFile(a.path, "utf8"), i = t.indexOf("{"), D = JSON.parse(t.slice(i, t.lastIndexOf("}") + 1)); for (const k in D) { D[k] = D[k].filter((q) => q.license === "CC0"); for (const q of D[k]) keep.add(q.src).add(q.thumb); } return { contents: "export const FISH_PHOTOS = " + JSON.stringify(D), loader: "js" }; }); b.onResolve({ filter: /^three$/ }, () => ({ path: join(SH, "vendor/three/three.module.min.js") })); b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: join(SH, "vendor/three/addons", a.path.slice(13)) })); } };
const base = { bundle: true, minify: true, target: ["safari16.4", "chrome111"], legalComments: "none", charset: "utf8", logLevel: "warning" };
await build({ ...base, entryPoints: { app: join(SRC, "js/app.js"), planted: join(SRC, "js/main.js"), i18n: join(SRC, "js/i18n.js") }, outdir: join(OUT, "js"), format: "esm", splitting: true, chunkNames: "c-[hash]", plugins: [three] });
await build({ ...base, entryPoints: [join(HERE, "src/native.js")], outfile: join(OUT, "js/native.js"), format: "iife" });
await build({ ...base, bundle: false, entryPoints: { "gl-safe": join(SH, "gl-safe.js"), arcade: join(SH, "arcade.js"), lang: join(SRC, "js/lang.js") }, outdir: join(OUT, "js") });

/* 页面：去掉离线缓存、清单、返回乐园，换成打好的包 */
let h = await readFile(join(SRC, "index.html"), "utf8");
h = h.replaceAll("../../shared/gl-safe.js", "js/gl-safe.js").replaceAll("../../shared/arcade.js", "js/arcade.js");
h = cut(h, /<script type="importmap">.*?<\/script>/s, '<script src="js/native.js"></script>'); h = cut(h, /<script>if \("serviceWorker".*?<\/script>/s); h = cut(h, /\s*<link rel="manifest"[^>]*>/); h = cut(h, /\s*<a id="back".*?<\/a>/s, '\n    <a id="back" hidden></a>');
h = must(h, '<html lang="zh-CN">', '<html lang="zh-CN" class="app">'); h = must(h, 'import("./js/i18n.js")', 'window.WXNative.ready.then(() => import("./js/i18n.js"))'); await writeFile(join(OUT, "index.html"), h);
let p = await readFile(join(SRC, "planted.html"), "utf8");
p = p.replaceAll("../../shared/gl-safe.js", "js/gl-safe.js").replaceAll("../../shared/arcade.js", "js/arcade.js"); p = cut(p, /\s*<script type="importmap">.*?<\/script>/s); p = cut(p, /<script>if \("serviceWorker".*?<\/script>/s); p = p.replace(/\s*<link rel="manifest"[^>]*>/, ""); p = must(p, "js/main.js", "js/planted.js"); await writeFile(join(OUT, "planted.html"), p);
let c = await readFile(join(SRC, "credits.html"), "utf8"); c = must(c, "<h2>自制部分</h2>", '<h2>程序</h2><p>画面用 Three.js 绘制（MIT 授权，<a href="three-license.txt">授权全文</a>），手机壳子用 Capacitor（MIT 授权）。</p><h2>自制部分</h2>'); await writeFile(join(OUT, "credits.html"), c);
await cp(join(SH, "vendor/three/LICENSE"), join(OUT, "three-license.txt"));
for (const f of ["keeper.css", "hud.css", "aquarium.css", "icon-192.png", "icon-512.png", "privacy.html"]) await cp(join(SRC, f), join(OUT, f));
await cp(join(SRC, "assets"), join(OUT, "assets"), { recursive: true }); await mkdir(join(OUT, "photos")); for (const f of keep) await cp(join(SRC, f), join(OUT, f));
await writeFile(join(OUT, "photos/CREDITS.md"), (await readFile(join(SRC, "photos/CREDITS.md"), "utf8")).split("\n").filter((l) => !/`[a-z]+-\w+\.jpg`/.test(l) || l.includes("[CC0]")).join("\n").replace("仅使用 CC0、CC BY、CC BY-SA 授权的照片", "仅使用 CC0 授权的照片"));

/* 检查：还有没有指到包外面的地址 */
const bad = []; let n = 0, size = 0; const walk = async (d) => { for (const e of await readdir(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) await walk(f); else { n++; size += (await stat(f)).size; if (/\.(html|css|js)$/.test(e.name)) { const s = await readFile(f, "utf8"); for (const m of s.matchAll(/["'(`](\.\.\/\.\.\/[^"')`]*)/g)) bad.push(e.name + " → " + m[1]); for (const m of s.matchAll(/["'`(=]((?:\.{0,2}\/)?(?:[\w-]+\/)*)\?(?:hall|lang|back|app)\b/g)) if (m[1]) bad.push(`${e.name} 的跳转只写了文件夹：${m[0]}（App 里会被送回首页）`); } } } }; await walk(OUT);
/* 页面里写到的脚本、样式、图标，包里都得真有 */
const has = async (f) => stat(f).then(() => true, () => false); for (const f of ["index.html", "planted.html", "credits.html", "privacy.html"]) for (const m of (await readFile(join(OUT, f), "utf8")).matchAll(/(?:src|href|import\()\s*=?\s*["']([^"'#?]+)/g)) if (!/^(\w+:|\/\/)/.test(m[1]) && !(await has(join(OUT, m[1])))) bad.push(f + " → " + m[1] + "（包里没有）");
if (bad.length) throw new Error("地址不对：\n" + bad.join("\n")); console.log(`打好了：${n} 个文件，${(size / 1048576).toFixed(1)} MB`);
