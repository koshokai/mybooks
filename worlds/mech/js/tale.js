/*
 * 《第四十二次》的骨架：三次选择、三个结局、操纵杆底下的字条、会记住你打法的蚀影。
 *   选择  ：第一道门（作战记录告诉谁）、第五道门（岳燃走了追不追）、第七道门（怎么结束）。重打那一关就能重新选。
 *   字条  ：每关出击前压在操纵杆底下的一句话。老灯仿着沈知潮的笔迹抄的。
 *   记性  ：黑色的澜每见一次就多学一样。1 照常打；2 你一闪它就把刀停住；3 封住你常闪的那一边；4 用你自己的连招。
 */
const KEY = "wx.mech.tale", HKEY = "wx.mech.habit";
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let S = load(KEY);
export const tale = {
  get: (k) => S[k] || "", set(k, v) { S[k] = v; save(KEY, S); },
  /** 寒渊选了「让他走」：整个铁坟都没有岳燃 */
  away: (id) => S.ran === "gone" && id > 25 && id < 31,
  get third() { return S.note === "open" && S.ran === "chase"; },
  ended(e) { S.end = [...new Set([...(S.end || []), e])]; save(KEY, S); return S.end; }, get ends() { return S.end || []; }, _reset() { S = {}; save(KEY, S); },
};

/** 字条：[第几次, 内容]。第几次为 0 的没写次数 */
export const NOTES = {
  1: [3, "它举刀的时候，迎上去砍。"], 2: [0, "别用腿追，飞过去。"], 3: [0, "守住一台就够。别三台都想要。"], 4: [17, "别跟它对枪，等它举盾。"], 5: [38, "三个人一起上。我一个人试过了。"],
  6: [0, "别回头看沙墙。"], 7: [26, "先打指挥机。别的不用管。"], 8: [0, "先拆近的巢。"], 9: [0, "别离开那艘船。"], 10: [0, "它记得上一次。换一招。"],
  11: [0, "冲过去，别停。"], 12: [0, "光停住，就是要开火。"], 13: [0, "喷得最凶的时候，退一步。"], 14: [0, "一次只惹一台。"], 15: [0, "它散热的时候，两边的炉子会亮。"],
  16: [0, "不要相信晶体里听见的声音。"], 17: [0, "先拔塔，再站进去。"], 18: [0, "躲到水晶后面，数到三。"], 19: [0, "白霁说的数字是对的。"], 20: [0, "它很重。从天上打。"],
  21: [0, "岳燃会在这里受伤。"], 22: [0, "不要靠近海底的红色管道。"], 23: [0, "冰会塌。别怕。"], 24: [0, "别追。等它回头。"], 25: [0, "如果他离开了，追上去。"],
  26: [0, "右侧的建筑可以通过。"], 27: [0, "对不起。"], 28: [0, "塔还在，壳就打不动。"], 29: [0, "它不会从背后打你。"], 30: [0, "先打快的那一台。"],
  31: [0, "别看漩涡。"], 32: [0, "这次不要一个人进去。"], 33: [0, "一台一台来。"], 34: [0, "门开之前，回头看他们一眼。"], 35: [0, ""],
};
export const noteOf = (id) => { const n = NOTES[id]; return n ? { n: n[0], t: n[1] } : null; };

/** 三个结局。pre = 选完以后、片尾之前在归墟里说的话 */
export const ENDS = {
  a: {
    pre: [["zhi", "松手吧。"], ["one", "……他们会死的。"], ["zhi", "可能会。可这次，是他们自己活的。"], ["one", "…………"], ["one", "门，交给你了。"]],
    lines: [["xi", "潮心停了。时间在往前走。"], ["deng", "氧气还剩三天。我把实话告诉全船了。四百一十二个人，没有一个骂我的。"], ["ji", "有人在写信。有人在甲板上看星星。"], ["xi", "第九十天。长明号停船了。"], ["xi", "第九十一天。……太阳升起来了。"], ["ran", "接下来去哪？"], ["zhi", "…………"]],
    final: ["明天", "我们无法改变过去，但我们终于拥有了未来。"], en: "TOMORROW",
  },
  b: {
    pre: [["zhi", "再给我一次。"], ["one", "……你和我一样。"], ["one", "坐好。会有一点冷。"]],
    lines: [["xi", "离港第一天。通讯正常，氧气九十天。"], ["ji", "岳燃，那是我的鸡蛋。"], ["ran", "你又不吃蛋黄！"], ["deng", "一号机，准备好了就出发。"], ["zhi", "操纵杆底下有张字条。"], ["zhi", "「它举刀的时候，迎上去砍。」"], ["zhi", "…………"]],
    final: ["第四十三次", "只要还有一次，就还有希望。"], en: "THE LOOP",
  },
  c: {
    pre: [["ran", "知潮！你们打的时候，我去翻了它们的仓库。氧气、水、种子，四十一船的东西，全都在！"], ["ji", "我算过了。够四百一十二个人，在澄海住下来。不用再开门。"], ["zhi", "我们已经试过四十一次了。"], ["zhi", "这次，不回去了。"], ["zhi", "我们在这里生活，好不好？"], ["one", "…………"], ["one", "……好。"]],
    lines: [["xi", "长明号掉头。航向，澄海。"], ["xi", "海底的工厂一座一座亮了。它们在帮我们卸货。"], ["ran", "给，喝水。澄海的水，滤过了，不咸。"], ["ji", "新基地一天要用的电，我算到小数点后三位了。"], ["xi", "今天我不在通讯室。我在海边。"], ["zhi", "老灯，以后呢？"], ["deng", "最后一张字条，你看，什么也没写。"], ["deng", "往后的事，我也没见过。"]],
    final: ["留在澄海", "这一次，我们不再寻找回家的路。"], en: "THE CRADLE",
  },
};
export const CREDITS = [["故事", "你和长明号"], ["一号机 · 澜", "沈知潮"], ["二号机 · 燧", "岳燃"], ["三号机 · 霆", "白霁"], ["通讯", "阿汐"], ["指挥 · 字条", "老灯"], ["第一次的一号机", "沈知潮"], ["长明号", "四百一十二人"], ["机体 · 星球 · 音乐", "原创制作"], ["地面与岩石材质", "Poly Haven（CC0）"], ["角色底模", "VRoid Project 示例模型"], ["字体", "思源宋体（OFL）"], ["引擎", "three.js（MIT）"], ["驾驶员", "你"]];

/** 你的习惯：往哪边闪、闪完是不是马上还手、一套打几下。蚀影照着学 */
const H = Object.assign({ L: 0, R: 0, n: 0, c: 0, k: 3 }, load(HKEY)); let dirty = 0;
export const habit = {
  /** 闪了一次：side = 朝着它看时的左右（+1 右 / -1 左 / 0 后退） */
  dodge(side) { if (side) { H[side > 0 ? "R" : "L"]++; if (H.L + H.R > 40) { H.L *= 0.6; H.R *= 0.6; } } H.n++; if (H.n > 40) { H.n *= 0.6; H.c *= 0.6; } dirty = 1; },
  counter() { H.c++; dirty = 1; }, combo(n) { if (n > 1) { H.k += (Math.min(6, n) - H.k) * 0.3; dirty = 1; } },
  /** 更常闪的那一边；看不出来时返回 0 */
  get side() { const s = H.L + H.R; return s < 3 ? 0 : H.R / s > 0.56 ? 1 : H.L / s > 0.56 ? -1 : 0; }, get countering() { return H.n > 2 && H.c / H.n > 0.3; }, get hits() { return Math.max(3, Math.min(5, Math.round(H.k))); },
  save() { if (dirty) { dirty = 0; save(HKEY, H); } },
  /** 开打前说一句它记住了什么 */
  line(learn) { return learn === 3 ? (this.side > 0 ? "它记得你爱往右闪。" : this.side < 0 ? "它记得你爱往左闪。" : "它在看你往哪边闪。") : learn >= 4 ? "它在用你自己的连招。" : learn === 2 ? "你一闪，它就把刀停住。等它真砍下来再躲。" : ""; },
};

/** 做选择：屏幕下方一排按钮，没有倒计时。返回选中的 k */
export function createChoice({ input, html, tr, sfx }) {
  let box = null, pick = null, cur = 0, pad = 0; const shut = () => { if (box) { box.remove(); box = null; document.body.classList.remove("choosing"); removeEventListener("keydown", key, true); } };
  const mark = (d) => { const B = [...box.querySelectorAll("button")]; cur = (cur + d + B.length) % B.length; B.forEach((b, i) => b.classList.toggle("on", i === cur)); }, take = (i) => { const b = box && box.querySelectorAll("button")[i]; if (b) { pick = b.dataset.k; sfx("ui"); } };
  function key(e) { if (!box || e.repeat || document.querySelector("#pause.on")) return; const n = "123".indexOf(e.key); if (n >= 0 && e.key) take(n); else if (/^(ArrowLeft|KeyA)$/.test(e.code)) mark(-1); else if (/^(ArrowRight|KeyD)$/.test(e.code)) mark(1); else if (/^(Enter|Space)$/.test(e.code)) take(cur); else return; e.preventDefault(); e.stopPropagation(); }
  const gp = () => { const g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!g) return; const v = (g.buttons[14] && g.buttons[14].pressed) || g.axes[0] < -0.6 ? -1 : (g.buttons[15] && g.buttons[15].pressed) || g.axes[0] > 0.6 ? 1 : g.buttons[0].pressed ? 2 : 0; if (v && !pad) v === 2 ? take(cur) : mark(v); pad = v; };
  return {
    shut, get on() { return !!box; },
    *ask(q, L) {
      shut(); pick = null; cur = 0; pad = 2; if (document.pointerLockElement) document.exitPointerLock(); box = document.createElement("div"); box.id = "cho"; box.innerHTML = html(`<p>${tr(q)}</p><div>${L.map((o, i) => `<button data-k="${o.k}"${i ? "" : ' class="on"'}><b>${tr(o.t)}</b><span>${tr(o.d)}</span></button>`).join("")}</div>`); document.body.append(box); document.body.classList.add("choosing"); addEventListener("keydown", key, true);
      box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !pick) { pick = b.dataset.k; sfx("ui"); } }); sfx("mission");
      while (!pick) { input.enabled = false; gp(); yield 0; } shut(); input.release(); input.enabled = true; return pick;
    },
  };
}
