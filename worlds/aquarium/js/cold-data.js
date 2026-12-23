// 冷海厅的内容登记：照看的事、住客、图鉴、提问、存档（格式见 hall.js 顶部）
const M = (o, k, r, h, lo) => { if (o[k] > lo) o[k] = Math.max(lo, o[k] - r * h); };
const NAME = { king: "红帝王蟹", snow: "松叶蟹", lobster: "美洲螯龙虾" };
export default {
  hall: { id: "cold", n: "冷海厅", s: "五度的深水，长腿的住客", a: "帝王蟹、松叶蟹、龙虾", k: "冷", c: "#8fb0c4", day: 2 },
  before: "horse",
  load: async () => (await import("./hall-cold.js")).ColdHall,
  save: { food: 60, temp: 5, set: 5, split: 1, molts: 0, list: [{ id: "c1", sp: "king", k: 1 }, { id: "c2", sp: "king", k: 0.82 }, { id: "c3", sp: "snow", k: 1 }, { id: "c4", sp: "snow", k: 0.86 }, { id: "c5", sp: "lobster", k: 1 }, { id: "c6", sp: "lobster", k: 0.9 }] },
  jobs: {
    "cold.temp": { t: "水有点暖，大将不舒服", call: "水有点暖，大将懒得走动了", yes: "凉下来了，大将又走动起来", who: "c1", tool: "temp", tn: "调温", how: "往左拖冷水机，让水温停在 4 到 6 度", why: "它们来自寒冷的深水。水一暖，氧气变少，心跳加快，很快就会虚弱。", coin: 20 },
    "cold.feed": { t: "大将饿了", call: "大将饿了，在石头间慢慢翻找", yes: "长腿的住客都吃饱了", who: "c1", tool: "feed", tn: "喂食", how: "把贻贝和鱿鱼块放到每只身边", why: "一只一只地喂，才知道谁没胃口。快要脱壳的蟹常常先停食。", coin: 22 },
    "cold.molt": { t: "有只蟹要换新壳了", call: "有只蟹的旧壳裂了条缝，要换新壳了", yes: "新壳还软，让它安静待着", who: "c3", tool: "cage", tn: "隔离罩", how: "找到背甲后缘裂开的那只，给它罩上网罩", why: "刚脱壳时身体是软的，要防着同伴。旧壳先留着，它会吃掉一些，把钙补回来。", coin: 28 },
    "cold.part": { t: "龙虾想静一静", call: "阿钳举着螯，想一个人静一静", yes: "各有各的地盘，都放松了", who: "c5", tool: "wall", tn: "隔板", how: "点一下它们中间，放下隔板", why: "龙虾领地意识很强，关在一起会打架，断螯也不稀奇，所以要分开养。", coin: 24 },
  },
  friends: [
    { id: "c1", sp: "king", n: "大将", food: "贻贝", idle: "大将迈着长腿，慢慢走过窗前", back: "大将一步一步走到了玻璃边", night: "大将收起长腿，伏在石头旁边", habits: ["走路不紧不慢，每一步都先用脚尖探一探。", "右边的螯更大，专门用来压开贝壳。", "腹部偏向一边，因为它和寄居蟹是近亲。"] },
    { id: "c3", sp: "snow", n: "长腿", food: "鱿鱼块", idle: "长腿横着走了几步，又停下来", back: "长腿横着挪到了窗前", night: "长腿把自己半埋进沙里，睡得最早", habits: ["喜欢把身子半埋进沙里，只露出眼睛。", "横着走，八条腿从不打架。", "闻到食物，会先抬起小螯，在水里挥一挥。"] },
    { id: "c5", sp: "lobster", n: "阿钳", food: "冷水小鱼和贝肉", idle: "阿钳守在自己的石头边，触角扫来扫去", back: "阿钳爬到了玻璃边，两根长触角先到", night: "阿钳没睡，它喜欢夜里出门", habits: ["白天守着石头，天黑了才出门散步。", "两只螯分工不同，粗的压壳，细的切肉。", "用长触角探路，也用小触角闻味道。"] },
  ],
  pool: (st) => { const L = ["cold.feed", "cold.temp", "cold.molt"]; if (st.list.filter((q) => q.sp === "lobster").length > 1) L.push("cold.part"); return L; },
  codex: [
    { id: "king", h: "cold", n: "红帝王蟹", a: "也叫堪察加拟石蟹", l: "Paralithodes camtschaticus", f: ["名字里有蟹，其实和寄居蟹是近亲。", "看得见的步足只有三对。还有一对很小，藏在壳里，用来清理鳃。", "生活在北太平洋的冷水里，大个体两腿张开能超过一米五。", "年幼时会成百上千只叠成一堆，互相保护。"] },
    { id: "snow", h: "cold", n: "灰眼雪蟹", a: "俗称松叶蟹、楚蟹", l: "Chionoecetes opilio", f: ["背甲又扁又平，四对步足细细长长。", "住在日本海、白令海和北大西洋的冷水海底，大多不到四度。", "雄蟹比雌蟹大得多。最后一次脱壳以后，就不再长大了。"] },
    { id: "lobster", h: "cold", n: "美洲螯龙虾", a: "俗称波士顿龙虾", l: "Homarus americanus", f: ["两只螯不一样：粗的用来压碎贝壳，细的用来夹和切。", "活着时大多是深绿或棕黑色，煮过才变红。", "脱壳后会吃掉一部分旧壳，补充钙。", "脾气不好，水族馆里通常一只一间。"] },
    { id: "plumose", h: "cold", n: "羽毛海葵", l: "Metridium", f: ["顶端有成百上千根细触手，像一朵白色的绒花。", "喜欢冷水和水流，靠触手拦住漂过的浮游生物。"] },
  ],
  quiz: [
    { h: "cold", who: "背书包的男孩", q: "帝王蟹有几条看得见的腿？", a: ["三对步足，加一对螯", "四对步足，加一对螯", "五对步足，没有螯"], e: "帝王蟹还有一对很小的足藏在壳里。松叶蟹才是四对步足都看得见。" },
    { h: "cold", who: "一位爷爷", q: "龙虾不是红色的吗？它怎么发黑？", a: ["活着时多是深绿或棕黑，加热后才变红", "它生病了", "这里灯太暗"], e: "壳里的虾青素平时和蛋白质结合，看起来发暗。加热以后蛋白质变了形，红色才露出来。" },
    { h: "cold", who: "一位妈妈", q: "蟹壳这么硬，它怎么长大？", a: ["脱掉旧壳，趁新壳还软时变大", "壳会跟着慢慢撑大", "把旧壳换给别人"], e: "它从旧壳后面的缝里退出来，吸水涨大，再等新壳变硬。" },
    { h: "cold", who: "扎辫子的小女孩", q: "这个缸摸起来怎么这么凉？", a: ["它们来自冷水，要用冷水机保持五度左右", "忘了开暖气", "里面放了冰块"], e: "水太暖，它们会缺氧、生病。玻璃也特别厚，免得结满水珠。" },
  ],
  diary: () => ["龙虾又举着螯对我示威。我隔着玻璃，还是退了半步。", "帝王蟹走得很慢，每一步都像想好了才放下。", "在冷水里泡了一上午的手，中午捧着碗才缓过来。"],
  drift: (st, h) => { M(st, "food", 1.2, h, 32); st.set = Math.min(9, st.set + 0.02 * h); },
  night: (st, S, done) => { st.food = Math.max(35, st.food - 22); if (!done.includes("cold.temp")) st.set = Math.min(8.5, st.set + 0.6); for (const q of st.list) if (q.soft) q.soft--; if (done.includes("cold.molt")) st.molts++; },
  care: (st) => [st.food, 100 - Math.max(0, Math.abs(st.temp - 5) - 1) * 28],
  done: (k, st) => { if (k === "cold.feed") st.food = 100; if (k === "cold.part") st.split = 1; },
  drag: [],
  tip: { feed: "点它们身边的石头或沙地，放下食物", cage: "点一下背甲后缘裂开的那只", wall: "点两只龙虾中间的沙地" },
  icons: { snowf: "M12 3v18|M4.2 7.5l15.6 9|M19.800 7.5l-15.6 9|M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500", cage: "M4 20V11a8 8 0 0 1 16 0v9z|M8 20v-8M12 20V4M16 20v-8|M4 13h16", wall: "M12 3v18|M9.500 3h5M9.500 21h5|M3 14c1.500-2 3.500-2 5 0M16 14c1.500-2 3.500-2 5 0" },
  panels: { temp: ({ st, gauges, audio }) => [`<div class="sl"><span>更冷</span><div class="rg"><s><i style="left:23%;width:23%"></i></s><input type="range" min="0" max="100" value="${((st.set - 2) / 9) * 100}" aria-label="冷水机设定"></div><b id="cT" style="min-width:3.4em;text-align:right;font-variant-numeric:tabular-nums">${st.temp.toFixed(1)}°C</b></div>`, (p) => { const i = p.querySelector("input"); i.oninput = () => { st.set = 2 + (i.value / 100) * 9; gauges(); }; i.onchange = () => audio.click(); }] },
  strip: (j, st, hall) => { if (j.k === "cold.temp") return st.set > 6.2 ? "往左拖，把冷水机调到绿色区间" : st.temp > 6 ? `水在慢慢变凉，现在 ${st.temp.toFixed(1)} 度` : null; if (j.k === "cold.feed") { const n = hall.list.filter((q) => q.full).length; return n ? `还有 ${hall.list.filter((q) => !q.full && q !== hall.cand).length} 只没吃到，点它们身边放食物` : null; } if (j.k === "cold.molt" && hall.molt) return "罩好了，别打扰它，看它慢慢退出来"; return null; },
  thumb: async (id, objThumb) => {
    if (id === "plumose") { const { plumose } = await import("./hall-cold.js"); return objThumb("cold-plumose", () => plumose(3), { fw: 1.1, fh: 1.35, c: [0, 0.55, 0], elev: 0.12 }); }
    const { coldMesh } = await import("./cold-animals.js"); return objThumb("cold-" + id, () => { const g = coldMesh(id); g.rotation.y = { king: -1.15, snow: -1.15, lobster: -0.75 }[id]; return g; }, { fw: id === "lobster" ? 1.7 : 2.3, fh: id === "lobster" ? 1.2 : 1.35, c: id === "lobster" ? [0.12, 0.12, 0] : [0, 0.12, 0], elev: 0.55 });
  },
  shop: { max: 9, items: [{ k: "snow", n: NAME.snow, c: 180 }, { k: "king", n: NAME.king, c: 260 }], count: (st) => st.list.length, add: (st, it, nid) => st.list.push({ id: nid("c"), sp: it.k, k: 0.8 + Math.random() * 0.22 }) },
};
