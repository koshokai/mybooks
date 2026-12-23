/* 远征 · 工具：数学、随机、存档 */
(function () {
  'use strict';
  const Q = (window.Q = window.Q || {});
  const TAU = Math.PI * 2;
  Q.TAU = TAU;
  Q.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  Q.lerp = (a, b, t) => a + (b - a) * t;
  Q.rand = (a, b) => a + Math.random() * (b - a);
  Q.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  Q.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  Q.chance = (p) => Math.random() < p;
  Q.angDiff = (a, b) => {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
    return d;
  };
  Q.hash2 = (x, y, s) => {
    let h = (x | 0) * 374761393 + (y | 0) * 668265263 + ((s | 0) * 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  Q.mulberry = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Q.easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
  Q.easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  Q.fmtTime = (s) => {
    s = Math.max(0, Math.floor(s));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  Q.fmtNum = (n) => {
    n = Math.round(n);
    if (n >= 1e8) return (n / 1e8).toFixed(2).replace(/\.?0+$/, '') + '亿';
    if (n >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  };
  /** 按权重随机抽取（不放回），list 元素需有 w 属性 */
  Q.weightedPick = (list, n) => {
    const pool = list.slice();
    const out = [];
    while (out.length < n && pool.length) {
      let sum = 0;
      for (const it of pool) sum += it.w;
      let r = Math.random() * sum;
      let idx = 0;
      for (; idx < pool.length; idx++) { r -= pool[idx].w; if (r <= 0) break; }
      if (idx >= pool.length) idx = pool.length - 1;
      out.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return out;
  };
  Q.hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  };
  Q.rgba = (hex, a) => { const c = Q.hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  Q.mix = (h1, h2, t) => {
    const a = Q.hexToRgb(h1), b = Q.hexToRgb(h2);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  Q.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- 本地存档 ---------- */
  const KEY = 'wx.quest.v1';
  const DEF = () => ({
    runes: {},
    unlocked: { guard: true, mage: true, ranger: false },
    settings: { sfx: true, music: true, autoAim: false, numbers: true, shake: true },
    stats: { runs: 0, wins: 0, quickWins: 0, kills: 0, bestTime: 0, bestStage: 0, heroWins: {}, bossKills: 0 },
    seenHelp: false,
    daily: { d: '', p: {}, got: {}, streak: 0, last: '' },
    lastHero: 'guard',
    lastMode: 'normal',
  });
  function loadSave() {
    const d = DEF();
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v === 'object') {
        Object.assign(d.runes, v.runes || {});
        Object.assign(d.unlocked, v.unlocked || {});
        Object.assign(d.settings, v.settings || {});
        Object.assign(d.stats, v.stats || {});
        d.stats.heroWins = Object.assign({}, (v.stats && v.stats.heroWins) || {});
        d.seenHelp = !!v.seenHelp;
        if (v.daily && typeof v.daily === 'object') Object.assign(d.daily, v.daily);
        if (v.lastHero) d.lastHero = v.lastHero;
        if (v.lastMode) d.lastMode = v.lastMode;
      }
    } catch (e) { /* 忽略损坏的存档 */ }
    return d;
  }
  Q.save = loadSave();
  Q.persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(Q.save)); } catch (e) { /* 存储不可用 */ }
  };
  Q.reloadSave = () => { Q.save = loadSave(); return Q.save; };

  /* ---------- 每日委托：每天三件小事，按日期抽取，跨局累计 ---------- */
  const DQ = [
    { id: 'kills', name: '击败魔物', n: 1500, v: (r) => r.kills, w: 20 },
    { id: 'altar', name: '点亮祭坛', n: 3, v: (r) => r.altars, w: 25 },
    { id: 'ult', name: '放出绝技', n: 8, v: (r) => r.ults, w: 20 },
    { id: 'combo', name: '单局连斩', n: 300, v: (r) => r.bestCombo, w: 25, max: true },
    { id: 'boss', name: '击败首领', n: 2, v: (r) => r.bossKills, w: 30 },
    { id: 'elite', name: '击破精英', n: 5, v: (r) => r.elites, w: 25 },
    { id: 'time', name: '累计征战（分）', n: 12, v: (r) => Math.floor(r.time / 60), w: 20 },
  ];
  const dayKey = (off) => { const d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  Q.daily = {
    bonus: 30,
    list() {
      const S = Q.save.daily, k = dayKey();
      if (S.d !== k) { S.d = k; S.p = {}; S.got = {}; if (S.last !== dayKey(-1)) S.streak = 0; }
      let h = 2166136261;
      for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
      const pool = DQ.slice(), out = [];
      while (out.length < 3) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
      return out.map((q) => ({ id: q.id, name: q.name, n: q.n, w: q.w, cur: Math.min(q.n, S.p[q.id] | 0), ok: !!S.got[q.id] }));
    },
    /** 一局结束时结算，返回奖励的星尘 */
    settle(r) {
      const S = Q.save.daily, L = this.list();
      let gain = 0;
      for (const t of L) {
        const q = DQ.find((x) => x.id === t.id), v = Math.max(0, q.v(r) | 0);
        S.p[q.id] = q.max ? Math.max(S.p[q.id] | 0, v) : (S.p[q.id] | 0) + v;
        if (!S.got[q.id] && S.p[q.id] >= q.n) { S.got[q.id] = 1; gain += q.w; }
      }
      if (!S.got.all && L.every((t) => S.got[t.id])) { S.got.all = 1; gain += this.bonus; S.streak = (S.streak | 0) + 1; S.last = S.d; }
      return gain;
    },
  };

  /* 共享星尘账户的安全包装（arcade.js 不存在时也能运行） */
  const A = () => window.WXArcade;
  Q.arcade = {
    dust: () => { try { return A() ? A().getStardust() : 0; } catch (e) { return 0; } },
    add: (n) => { try { return A() ? A().addStardust(n, 'quest') : 0; } catch (e) { return 0; } },
    refund: (n) => { try { return A() ? A().addStardust(n) : 0; } catch (e) { return 0; } },
    spend: (n) => { try { return A() ? A().spendStardust(n) : false; } catch (e) { return false; } },
    best: (sec) => { try { return A() ? A().recordBest('quest', Math.round(sec), 'high') : false; } catch (e) { return false; } },
    getBest: () => { try { return A() ? A().getBest('quest') : null; } catch (e) { return null; } },
    unlock: (id, name) => { try { return A() ? A().unlock('quest:' + id, name) : false; } catch (e) { return false; } },
    has: (id) => { try { return A() ? A().achievements().some((a) => a.id === 'quest:' + id) : false; } catch (e) { return false; } },
  };
})();
