/* 我的展厅：墙、地、灯、框，和要挂的画 */
import { LIGHTS } from "./gl/moods.js";
import { S, save, fav, rank } from "./save.js";
import { BY, daily, dayN } from "./data.js";
const W = (name, color, lv, o = {}) => ({ name, lv, sw: color, spec: { color, rough: 0.95, env: 0.1, ...o } });
export const WALLS = {
  sage: W("灰绿", "#8b9184", 0), white: W("石膏白", "#e2ddd2", 0, { detK: 0.35 }), navy: W("深蓝布", "#48556c", 0, { det: "linen", env: 0.12 }), clay: W("陶土", "#97705e", 1), ochre: W("赭黄", "#ab946c", 1),
  red: W("酒红锦缎", "#7a3a38", 2, { tex: "damask", pattern: 0.55, patColor: "#874542", scale: 0.62, rough: 0.9, env: 0.15 }), green: W("墨绿锦缎", "#2f4a3e", 2, { tex: "damask", pattern: 0.55, patColor: "#3c5b4c", scale: 0.62, rough: 0.9, env: 0.15 }), char: W("炭灰", "#4a4846", 3), gold: W("旧金锦缎", "#a88950", 4, { tex: "damask", pattern: 0.5, patColor: "#bd9f66", scale: 0.62, rough: 0.85, env: 0.18 }),
};
const F = (name, map, scale, color, lv, o = {}) => ({ name, lv, img: `tex/${map}.webp`, spec: { map, scale, color, gloss: 0.28, blur: 2.8, env: 0.3, ...o } });
export const FLOORS = { oak: F("人字拼橡木", "oak", 3.4, "#e6cdb8", 0), boards: F("长条木板", "boards", 1.7, "#e9dccd", 0), walnut: F("深色人字拼", "oak", 3.4, "#97705c", 1), lime: F("石灰岩", "limestone", 2.4, "#f2ece2", 2), checker: F("黑白石砖", "checker", 3.0, "#ffffff", 3, { gloss: 0.34, blur: 2.4 }) };
export const FRAMES = { baroque: ["金雕花", 0], salon: ["沙龙金框", 0], walnut: ["胡桃木", 0], dutch: ["乌木", 0], slim: ["细边", 0], mat: ["卡纸", 0] };
export { LIGHTS };
const START = ["met437127", "met436535", "met437881", "met436121"];
/** 收藏还不多时，先借来的几幅一直留在备选里 */
export const lent = () => (fav.length < 4 ? START.map((i) => BY[i]).filter(Boolean) : []);
/** 要挂的画：选过就按选的，没选过用收藏，再没有就先借几幅 */
export function hung() { const m = S.mine, find = (id) => fav.find((f) => String(f.id) === String(id)) || BY[id]; let L = m.ids ? m.ids.map(find).filter(Boolean) : fav.slice(0, 8).map((f) => BY[f.id] || f); if (!L.length && !m.ids) L = START.map((i) => BY[i]).filter(Boolean); return L.slice(0, 10); }
export const extra = () => { const m = S.mine, w = WALLS[m.wall] || WALLS.sage, f = FLOORS[m.floor] || FLOORS.oak, l = LIGHTS[m.light] || LIGHTS.day; return { mine: { light: m.light in LIGHTS ? m.light : "day", wallSpec: w.spec, floorSpec: f.spec, trim: "ivorypaint", count: hung().length, lightSpec: l }, frameOf: (a) => m.frames[a.id] }; };
