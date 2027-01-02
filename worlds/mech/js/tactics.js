/*
 * 打法：弱点、护壳、印记反应、换人连携。地面用 createTactics；表（EL / WEAK / REACT……）太空也用。
 * 弱点   ：每种重型敌人怕一种属性。澜 = 潮，燧 = 炎，霆 = 雷。首领每破一次防，弱点换成下一种。
 * 护壳   ：精英和首领血条上面那一条。用对属性削得快，用错只有三成；专属技能、终结技、一闪削得更多。
 *          打空 = 破防：瘫几秒、伤害大增。六秒没人碰它，护壳会自己长回来。
 * 印记   ：技能类的招式给敌人留下属性印记，十秒内换另一台机体再补一个不同的，就会起反应。
 * 连携   ：破防、见切、弹反、拼刀之后有几秒窗口，这时换人不看冷却，新上场的直接打出登场技。
 */
import * as THREE from "three";
const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), t1 = new V();

/** 属性：名字、画面颜色、界面颜色 */
export const EL = {
  flow: { id: "flow", n: "潮", u: "lan", c: [0.5, 2.0, 3.2], css: "#62d8ff" },
  burn: { id: "burn", n: "炎", u: "sui", c: [3.4, 1.3, 0.3], css: "#ff9a4a" },
  volt: { id: "volt", n: "雷", u: "ting", c: [2.3, 1.5, 3.6], css: "#c9a2ff" },
};
export const ELOF = { lan: "flow", sui: "burn", ting: "volt" }, SQUAD = ["lan", "sui", "ting"];
/** 各种敌人怕什么；数组 = 每破一次防换下一种 */
export const WEAK = {
  blade: "flow", shield: "burn", gunner: "volt", chui: "flow", crab: "burn", limu: "volt", pylon: "volt", nest: "burn",
  jelly: "volt", ray: "flow", wing: "volt", urchin: "burn", yi: "flow", ding: "burn",
  boss: ["burn", "volt", "flow"], eel: ["volt", "burn", "flow"], maw: ["flow", "volt", "burn"],
};
/** 蚀影怕克制它的那一台 */
export const RIVALWEAK = { lan: "volt", sui: "flow", ting: "burn" };
/** 有护壳的敌人：护壳占血量的比例 */
export const SHELL = { blade: 0.3, shield: 0.34, gunner: 0.26, chui: 0.32, crab: 0.3, limu: 0.3, rival: 0.22, boss: 0.15, eel: 0.14, maw: 0.11 };
/** 数量少了，每一台都更结实 */
export const TOUGH = { yi: 1.5, ding: 1.5, jelly: 1.6, ray: 2.2, wing: 1.4, blade: 2.4, shield: 2.0, gunner: 2.5, chui: 2.5, crab: 2.8, limu: 1.9 };
/** 各种出手削护壳的倍率 */
export const PEEL = { shot: 1, melee: 1.6, skill: 2.2, heavy: 3.4, fin: 2, iai: 2.6, enter: 2.6, ult: 2.6 };
const MARKS = new Set(["skill", "heavy", "fin", "iai", "enter", "ult"]);
/** 两种印记碰到一起 */
export const REACT = {
  "burn+flow": { id: "steam", n: "汽爆", d: "炸开一圈，周围的护壳一起掉", c: [2.6, 2.2, 1.8] },
  "flow+volt": { id: "arc", n: "导电", d: "电流跳到旁边的敌人，八秒内受伤加重", c: [1.2, 2.2, 3.8] },
  "burn+volt": { id: "over", n: "过载", d: "护壳猛掉一截，打断正在出的招", c: [3.8, 1.4, 2.6] },
};
export const reactOf = (a, b) => REACT[[a, b].sort().join("+")];
export const weakOf = (type, kit, n = 0) => { const w = type === "rival" ? RIVALWEAK[kit] || "volt" : WEAK[type]; return Array.isArray(w) ? w[n % w.length] : w || null; };
const SWAPCD = 6, WIN = { break: 4.5, dodge: 3, parry: 3.5, clash: 3.5 }, NOBREAK = new Set(["in", "rise", "up", "sleep", "roar", "intro", "idle0", "dying", "die", "collapse", "pinned"]);

/** H：游戏给的手（blast、enter、wear……） */
export function createTactics(G, H) {
  const { fx, hud, snd } = H; let cur = null; const pl = G.pl;
  const T = {
    on: false, win: null, squad: [], stat: {}, lock: 0,
    get cur() { return cur; }, set cur(s) { cur = s; },
    as(s, f) { const o = cur; cur = s; try { return f(); } finally { cur = o; } },
    tag: (k) => ({ a: ELOF[G.U.id], u: G.U.id, k, hit: new Set() }),
    begin(on, ids) {
      T.on = on; T.win = null; T.lock = 0; cur = null; T.stat = { breaks: 0, chains: 0, reacts: 0, dodges: 0, swaps: 0 }; shotTag = {};
      T.squad = on && ids && ids.length > 1 ? SQUAD.filter((u) => ids.includes(u)).map((u) => { const U = H.stats(u); return { u, max: U.hp, hp: U.hp, tide: pl.tide, mag: U.gun.mag, skN: U.skill.charges || 1, skCd: 0, n: U.skill.charges || 1, skT: U.skill.cd, cd: 0, down: 0 }; }) : []; tide0 = pl.tide;
    },
    me: () => T.squad.find((q) => q.u === G.U.id), bench: () => T.squad.filter((q) => q.u !== G.U.id),
    /** 敌人登场：定血量、护壳、弱点 */
    meet(f) {
      hook(f); f.tb = 0; f.calm = 9; f.mk = null; f.cond = 0; f.cyc = 0; f.sh = f.shM = 0; f.wk = null; if (!T.on || f.light) return; f.wk = weakOf(f.type, f.id, 0);
      if (TOUGH[f.type]) { f.hp = f.max = f.max * TOUGH[f.type]; } const k = SHELL[f.type]; if (k) f.sh = f.shM = f.max * k * (f.opt && f.opt.sig && f.type === "crab" ? 0.55 : 1) * ((f.opt && f.opt.lord && f.opt.lord.shell) || 1);
    },
    /** 直接削护壳（弹反、拼刀、反应） */
    peel(f, k) { if (!T.on || !f || !f.on || f.dead || !f.shM || f.tb > 0) return; f.sh -= f.shM * k; f.calm = 0; if (f.sh <= 0) crack(f); },
    /** 换人窗口 */
    open(why) { if (!T.on || T.squad.length < 2) return; const t = WIN[why] + (quick() ? 1.2 : 0); if (T.win && T.win.t > t) return; T.win = { t, T: t, why, used: new Set([G.U.id]) }; },
    can: (q) => T.on && q && !q.down && !q.off && q.u !== G.U.id && T.lock <= 0 && (q.cd <= 0 || (T.win && !T.win.used.has(q.u))),
    swap(u, force) {
      const q = T.squad.find((x) => x.u === u), me = T.me(); if (!q || !me || q === me || q.down || (!force && !T.can(q))) return false;
      const link = !force && T.win && !T.win.used.has(u); Object.assign(me, { hp: pl.hp, max: pl.max, tide: pl.tide, mag: pl.mag, skN: pl.skN, skCd: pl.skCd, cd: quick() ? 3.8 : SWAPCD }); H.wear(u); Object.assign(pl, { hp: q.hp, max: q.max, tide: q.tide, mag: q.mag, skN: q.skN, skCd: q.skCd }); tide0 = pl.tide; T.lock = 0.35; T.stat.swaps++; shotTag = {};
      const c = EL[ELOF[u]].c, p = new V(pl.p.x, pl.p.y + 9, pl.p.z); fx.ball(p, 2, 20, 0.28, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], 0.75, 0.05); fx.spark(p, 18, 60, c); G.sfx(snd("blink", "dash"), null, 0.8); pl.inv = Math.max(pl.inv, 0.6);
      if (link) { T.win.used.add(u); T.win.t = Math.max(T.win.t, 2.2); T.stat.chains++; hud.word && hud.word(p, "连携", "ch"); H.enter(u); } return true;
    },
    /** 这一台倒了：有人能顶上就顶上，都倒了返回 false */
    fallen() { const me = T.me(); if (!me) return false; const q = T.bench().filter((x) => !x.down && !x.off).sort((a, b) => b.hp / b.max - a.hp / a.max)[0]; if (!q) return false; me.down = me.fell = 1; T.swap(q.u, true); me.hp = 0; me.down = 1; pl.inv = 2.2; return true; },
    /** 修复：后备的也修一半，倒下的站起来 */
    mend(k) { for (const q of T.bench()) { if (q.down) { q.down = 0; q.hp = q.max * Math.max(0.3, k * 0.6); } else q.hp = Math.min(q.max, q.hp + q.max * k * 0.6); } },
    dodge() { T.stat.dodges++; T.open("dodge"); }, parry(f) { if (f) T.peel(f, 0.3); T.open("parry"); }, clash(f) { T.peel(f, 0.25); T.open("clash"); },
    step(dt) {
      if (!T.on) return; T.lock -= dt; if (T.win && (T.win.t -= dt) <= 0) T.win = null; const up = Math.max(0, pl.tide - tide0); tide0 = pl.tide;
      for (const q of T.squad) { if (q.u === G.U.id) continue; q.cd = Math.max(0, q.cd - dt); if (q.down) continue; q.tide = Math.min(100, q.tide + up * 0.5); if (G.mode === "play") q.hp = Math.min(q.max, q.hp + q.max * 0.006 * dt); if (q.skN < q.n && (q.skCd -= dt) <= 0) { q.skN++; q.skCd = q.skN < q.n ? q.skT : 0; } }
      for (const f of G.foes) { if (!f.on || f.dead || f.light) continue; if (f.mk && (f.mk.t -= dt) <= 0) f.mk = null; if (f.cond > 0) { f.cond -= dt; if (R() < dt * 9) fx.spark(f.w[0], 3, 24, EL.volt.c); } if (f.mk && R() < dt * 5) { const c = EL[f.mk.a].c, w = f.w[0]; fx.emit(w.x + rr(-4, 4), w.y + rr(-3, 5), w.z + rr(-4, 4), 0, 5, 0, 0.6, 1, 0.2, 0, c[0], c[1], c[2]); }
        if (!f.shM) continue; f.calm += dt; if (f.sh > 0 && f.calm < 1.5 && !(f.tb > 0)) f.sh -= (f.shM * dt) / [38, 60, 95][G.lvD ?? 1]; /* 一直在打它，用错机体护壳也会慢慢磨开；用对颜色仍然快得多 */ if (f.tb > 0) { if ((f.tb -= dt) <= 0) mend(f); } else if (f.sh <= 0) crack(f); else if (f.calm > 6) f.sh = Math.min(f.shM, f.sh + f.shM * 0.1 * dt); }
    },
  };
  let tide0 = 0, shotTag = {}; const quick = () => G.plan && G.plan.ting;
  const now = (melee) => cur || (shotTag[melee ? 1 : 0] ||= { a: ELOF[G.U.id], u: G.U.id, k: melee ? "melee" : "shot", hit: null }); T.shot = () => now(false);
  /** 护壳碎了 */
  function crack(f) {
    if (f.tb > 0 || !f.on || f.dead) return; f.sh = 0; if (NOBREAK.has(f.st) || f.dormant || (f.type === "boss" && f.st === "idle")) return; const big = f.big || f.type === "rival" || (f.opt && f.opt.sig); f.tb = big ? 6 : 4.5; T.stat.breaks++; f.poise = 0; G.note && G.note("brk"); f.bal = 0;
    if (f.type === "boss") { f.set("down"); G.onBreak(f); } else if (f.type === "eel") { f.stag(); G.onBreak(f); } else if (f.type === "maw") { f.expose = Math.max(f.expose || 0, 6); f.set("stun"); G.onBreak(f); }
    else { if (f.type === "rival") { if (f.jet) f.toMech(); f.stagT = f.tb; f.go("stag"); f.an.stop(); f.an.hurt(1.6, 0, 1); } else if (f.stagger) f.stagger(f.tb); else f.stun = f.tb; if (big) G.onBreak(f); else { G.slow(0.3, 0.3); pl.tide = Math.min(100, pl.tide + 10); } }
    const p = f.w[0].clone(), c = EL[f.wk || "flow"].c; fx.ball(p, 3, big ? 40 : 24, 0.4, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7], 0.9, 0.05); fx.hit(p, c, big ? 3.4 : 2.4); fx.spark(p, 30, 78, c); G.sfx("break", p, 1); hud.word && hud.word(p, "破防", "bk"); T.open("break"); T.seen && T.seen("break");
  }
  /** 缓过来：护壳长满；首领换弱点 */
  function mend(f) { f.tb = 0; f.sh = f.shM; f.calm = 0; const w = WEAK[f.type]; if (Array.isArray(w)) { f.cyc++; f.wk = weakOf(f.type, null, f.cyc); T.seen && T.seen("turn", f); } }
  /** 留印记；已经有另一种就起反应 */
  function mark(f, s) {
    if (s.hit) { if (s.hit.has(f)) return; s.hit.add(f); } const o = f.mk; if (!o || o.a === s.a) { f.mk = { a: s.a, t: 10 }; return; } f.mk = null; const q = reactOf(o.a, s.a), p = f.w[0].clone(), k = H.power(); T.stat.reacts++; T.seen && T.seen("react", f); hud.word && hud.word(p, q.n, q.id); G.slow(0.3, 0.16);
    G.later(0.05, () => T.as({ a: null, k: "react" }, () => {
      if (q.id === "steam") { fx.boom(p, 1.3, [1.5, 1.0, 0.7]); fx.ball(p, 4, 32, 0.4, [0.35, 0.33, 0.3], 0.7, 0.05); for (let i = 0; i < 12; i++) fx.emit(p.x, p.y, p.z, rr(-22, 22), rr(2, 18), rr(-22, 22), 1.1, 2, 8, 7, 0.8, 0.78, 0.76, { drag: 1.6 }); G.sfx("boom2", p, 0.9); G.shake(0.7, p); for (const x of G.alive()) if (x.shM && x.w[0].distanceTo(p) < 30 + x.r) T.peel(x, 0.22); H.blast(p, 30, 190 * k); }
      else if (q.id === "arc") { if (f.on && !f.dead) { f.cond = 8; G.dealt(f, f.damage(150 * k, p, null), p, true); } const A = G.alive().filter((x) => x !== f && x.w[0].distanceTo(p) < 95).sort((a, b) => a.w[0].distanceToSquared(p) - b.w[0].distanceToSquared(p)).slice(0, 5); let a = p; for (const x of A) { G.bolt(a, x.w[0], 1.4, q.c); a = x.w[0].clone(); if (!x.light) x.cond = 5; G.dealt(x, x.damage(110 * k, a, null), a, true); } fx.hit(p, q.c, 2.6); G.sfx(snd("bolt", "lhit"), p, 1); }
      else { fx.ball(p, 2, 26, 0.3, [q.c[0] * 0.5, q.c[1] * 0.5, q.c[2] * 0.5], 0.9, 0.05); fx.hit(p, q.c, 3.2); fx.spark(p, 30, 80, q.c); G.sfx("boom", p, 1); G.shake(0.6, p); if (f.on && !f.dead) { G.dealt(f, f.damage(170 * k, p, null), p, true); if (!f.dead) { T.peel(f, 0.38); if (!f.dead && !(f.tb > 0) && !f.big && f.type !== "rival" && !NOBREAK.has(f.st)) { if (f.stagger) f.stagger(1.2); else if (f.type === "crab" || f.type === "limu") f.stun = Math.max(f.stun || 0, 1.2); } } } }
    }));
  }
  /** 接在每个敌人的 damage 前后：算弱点、削护壳、留印记。老的“失衡”计数在有护壳时停用 */
  function hook(f) {
    if (f._tac) return; f._tac = 1; const base = f.damage;
    f.damage = function (d, p, dir, melee) {
      if (!T.on || f.light || d >= 5000 || !f.on || f.dead) return base.call(f, d, p, dir, melee); const s = now(melee), good = s.a && s.a === f.wk; let m = 1;
      if (f.shM) { m = f.tb > 0 ? 1.5 : good || !s.a ? 1 : 0.75; f.bal = 0; f.poise = 0; if (f.wear && f.type !== "shield") f.wear = 0; } else if (s.a) m = good ? 1.35 : 0.9; if (f.cond > 0) m *= 1.25; if (good) m *= G.X.weak();
      const r = base.call(f, d * m, p, dir, melee); if (!r || f.dead) return r; if (f.shM) { f.bal = 0; f.poise = 0; if (!(f.tb > 0) && s.a) { f.sh -= (r / m) * (PEEL[s.k] || 1) * (good ? 1 : 0.3); f.calm = 0; f.good = good ? 1 : 0; if (f.sh <= 0) crack(f); } }
      if (s.a && MARKS.has(s.k) && !f.dead) mark(f, s); return r;
    };
  }
  return T;
}
