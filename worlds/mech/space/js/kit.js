/*
 * 同一份装备，装到太空机体上：把 js/gear.js 的词条、改装、弹种、模块换算成太空战场用的参数。
 * 地面的数值涨得快（一发几百伤害），太空按 0.55 次方收一收：手感跟着变强，又不至于一枪一台。
 */
import * as gear from "../../js/gear.js";
import { look } from "../../js/arms.js";
const soft = (v, e = 0.55, cap = 9) => Math.min(cap, (1 + Math.max(0, v) / 100) ** e), up = gear.upLv;
export const LV = { easy: 0, normal: 1, hard: 2 }, DID = ["easy", "normal", "hard"];

/** 当前这身装备。plain = 入学、测试用的出厂状态 */
export function kit(plain = false) {
  const { t, uq, sg } = plain ? { t: new Proxy({}, { get: () => 0 }), uq: new Set(), sg: {} } : gear.sum(), F = plain ? { pod: "swarm", mod: "mirror" } : gear.fitted(), L = (k) => (plain ? 0 : up(k)), it = plain ? null : gear.equipped("gun"), blade = plain ? null : gear.equipped("blade"), D = it && look(it);
  const all = soft(t.dmg), as = soft(t.as, 0.5, 1.5);
  return {
    pod: F.pod, mod: F.mod, uq, sg, it, blade, dmg: all, gunK: all * soft(t.gun), as, crit: Math.min(0.45, t.crit / 100), mel: all * soft(t.blade), reg: Math.min(1.6, t.reg) * 0.5, D,
    /** 主武器：底子是这台机体自己的枪，缴获的枪决定怎么打（散射、双管、贯穿、转轮、追踪、重炮） */
    gun(base) {
      const g = { ...base, id: "pulse", q: it ? it.r : 0, col: D ? D.col.map((q) => q * 2.4) : null, thru: uq.has("gun") ? 1 : 0 }, f = (D && D.f) || {}; g.dmg *= this.gunK * (f.dmg || 1); g.cd = (g.cd * (f.cd || 1)) / as; g.heat = (g.heat * (f.cd || 1)) / as; g.sp *= Math.min(1.6, f.sp || 1); g.n *= f.n || 1; if (f.fan) g.spread = Math.max(g.spread, f.fan * 0.3); if (f.spread) g.spread *= 1 + (f.spread - 1) * 0.35;
      if (f.pierce) { g.pen = Math.max(g.pen, 0.35); g.thru = 1; } if (f.home) g.u = "home"; if (f.splash) g.boom = f.splash[1] * 0.5; if (f.w > 1.3) g.r = (g.r || 0.9) * 1.25; return g;
    },
    /** 导弹：挂架、追踪、射程、威力、装填五条改装线，加上导弹架的词条 */
    pods(PODS) {
      const k = { ...PODS[F.pod] }, n = L("mN"), d = L("mD"), tr = L("mT"); k.max += F.pod === "swarm" ? n >> 1 : n >> 2; k.max = gear.locks(k.max); k.dd = all * soft(t.mD, 0.7) * (t.mD < 0 ? 1 + t.mD / 100 : 1); k.dmg *= k.dd; k.splash = d >= 5 ? (d >= 8 ? 34 : 24) : 0; k.gd = soft(t.mT, 0.6, 1.6); k.turn *= k.gd; k.step /= 1 + 0.05 * tr; k.fool = 0.85 - 0.055 * tr; k.range *= soft(t.mR, 0.6, 1.7); k.cd /= 1 + 0.06 * L("mC"); k.split = uq.has("pod") ? 1 : 0; return k;
    },
    mods(MODS) { const m = { ...MODS[F.mod] }, l = L("mod"); if (F.mod === "mirror") { m.parry += 0.12 * l; m.refl += 0.2 * l; } else if (F.mod === "fin") { m.cool += 0.08 * l; m.hp += 0.03 * l; } else { m.dashHeat -= 0.08 * l; m.block += 0.06 * l; } return m; },
    /** 机体：装甲、减伤、护盾、速度、散热、充能；六件神级的特性在 sim.js 里各有落处 */
    body() { const df = Math.min(48, t.def), sp = Math.min(45, t.spd); return { hp: soft(t.hp) * (t.hp < 0 ? 1 + t.hp / 100 : 1), res: 1 - Math.min(0.36, (df / 100) * 0.75), blk: 1 + df / 90, spd: soft(sp, 0.7), dh: 1 - sp / 160, dc: 1 - sp / 180, cool: soft(t.as, 0.45, 1.4), hot: soft(t.as, 0.35, 1.35), ult: soft(t.tide, 0.7), last: uq.has("armor"), trail: uq.has("drive"), chain: uq.has("core"), wave: uq.has("blade") }; },
    wing: Math.min(5, Math.round(L("jet") * 0.65)), bay: L("jet") >> 2, bayGun: L("jet") * 0.4,
    /** 装备越好，敌人也结实一点点（和地面同一个幅度）；强敌和首领跟得更紧，不然带着一身传奇来，十几秒就倒了 */
    foe: 1 + (all * soft(t.gun) * Math.min(1.25, as) - 1) * 0.35,
    elite: 1 + (all * soft(t.gun) * as * (1 + Math.min(0.45, t.crit / 100) * 0.8) * (0.65 + 0.35 * soft(t.mD, 0.7)) - 1) * 0.8,
  };
}
