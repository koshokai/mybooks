// 存档（只在本机）与星尘账户
const KEY = 'wx.cosmos.v1', PH = 'wx.cosmos.ph.';
const base = () => ({ e: {}, main: 0, step: 0, side: {}, track: null, data: 0, up: { engine: 0, scan: 0 }, paint: 'pearl', paints: ['pearl'], best: {}, day: null, streak: 0, best_streak: 0, open: ['sol'], region: 'sol', con: {}, samples: 0, set: { mute: false, free: false, inv: false }, first: 0, done: false, km: 0 });
export const S = base();
export function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') { const b = base(); Object.assign(S, b, v, { up: { ...b.up, ...v.up }, set: { ...b.set, ...v.set } }); } } catch {} return S; }
let t = 0; export function save(now) { clearTimeout(t); const w = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }; if (now) w(); else t = setTimeout(w, 250); }
addEventListener('pagehide', () => save(true));
export const stars = () => Object.values(S.e).reduce((a, v) => a + (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), 0);
export const found = () => Object.keys(S.e).length;
export const photo = (id) => { try { return localStorage.getItem(PH + id); } catch { return null; } };
export const setPhoto = (id, url) => { try { localStorage.setItem(PH + id, url); } catch {} };
export function reward(data, dust) { S.data += data; if (dust && window.WXArcade) window.WXArcade.addStardust(dust, 'cosmos'); save(); }
