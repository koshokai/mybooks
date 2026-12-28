/*
 * 自动画质（3D 世界共用）
 * 目标：清楚，而且不卡。持续量真实帧时间，慢了才降清晰度，顺了就慢慢升回来。
 * - 换厅、载入时的一下停顿不算“跑不动”（连着两段都慢才动手），不会越玩越糊；
 * - 降了却一点没变快，说明不是画面太重（iPhone 省电模式会把网页锁在 30 帧），马上还原，不再白白变糊；
 * - 高分屏最低也有 1 倍清晰度，只有真的很卡才会再低一点；
 * - 升上去又卡就退回，隔更久再试。选定的档位记在本机。
 *
 * 用法：
 *   const q = autoQuality({ id: "flora", maxPR: 2, setPR: (pr) => {...}, setBloom: (on) => {...} });
 *   每帧调用 q.tick(真实帧间隔秒数)。换场景时可以 q.pause(秒) 先不计时。
 *   crisp：最低也要守住的倍数（海洋馆用）。吃力时一小步一小步往下找，找到变顺的那一档就停；怎么降都没用就还原。每次进来都从清楚的那档开始。
 *   cap：允许的最高倍数（默认 2）；start：第一次进来先用的倍数（默认 2）；q.setMode("sharp") 固定用高清，"auto" 交给程序。
 */
export function autoQuality({ id, maxPR, setPR, setBloom, warmup = 3, slowMs = 30, cap = 2, start = 2, crisp = 0 }) {
  const top = Math.max(0.75, Math.min(maxPR || 1, cap)), base = Math.min(top, 2), floor = base >= 1.5 ? 1 : 0.75;
  const prs = crisp ? [top, 2.5, 2, crisp].filter((v, i, L) => v <= top && v >= crisp && L.indexOf(v) === i) : [...new Set([top, ...[1, 0.86, 0.75, 0.66, 0.58, 0.5].map((k) => Math.max(floor, base * k))].map((v) => +v.toFixed(2)))].sort((a, b) => b - a);
  const low = crisp || floor, levels = prs.map((pr) => ({ pr, bloom: true })).concat([{ pr: low, bloom: false }], crisp ? [{ pr: +(crisp * 0.8).toFixed(2), bloom: false }] : floor === 1 ? [{ pr: 0.8, bloom: false }] : []), last = levels.length - 1;
  const key = `wx.quality.v2.${id}`, capKey = `wx.qcap.${id}`, modeKey = `wx.qmode.${id}`;
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const first = levels.findIndex((l) => l.pr <= start + 0.01);
  let min = 0; { const [n, t] = (get(capKey) || "").split("@"); if (+t > Date.now() - 6048e5) min = Math.min(last, Math.max(0, +n || 0)); } // 一周内显存不够过，就别再升到那一档
  const saved = parseInt(get(key), 10); let level = Math.min(last, Math.max(min, !crisp && saved >= 0 ? saved : first)), mode = get(modeKey) === "sharp" ? "sharp" : "auto";
  try { localStorage.removeItem(`wx.quality.${id}`); } catch {}

  let settle = warmup, T = [], sum = 0, hang = 0, bad = 0, good = 0, wait = 8, up = false, test = null, locked = 0, fps = 0;
  const clear = () => { T = []; sum = 0; };
  const apply = (keep = true) => { const L = levels[level]; setPR(L.pr); setBloom && setBloom(L.bloom); if (keep && mode === "auto") put(key, String(level)); settle = Math.max(settle, 1); clear(); bad = good = 0; };
  if (mode === "sharp") level = min; apply(false);

  const api = {
    get pr() { return levels[level].pr; }, get level() { return level; }, get fps() { return Math.round(fps); }, get locked() { return locked > 0; }, get mode() { return mode; }, levels,
    /** 接下来几秒在载入，不计时 */
    pause(s = 2) { settle = Math.max(settle, s); clear(); bad = 0; if (test) { level = test.level; test = null; apply(); } },
    tick(raw) {
      if (!(raw > 0) || document.hidden) return;
      if (raw >= 0.1) { if (++hang < 4) return; raw = Math.min(raw, 0.4); } else hang = 0; // 偶尔一下长停顿不算，连着四帧都这么慢才算
      if (settle > 0) { settle -= raw; return; }
      T.push(raw); sum += raw; if (sum < 1.5 || T.length < 6) return;
      const n = T.length, avg = sum / n, span = sum, L = T.sort((a, b) => a - b), mid = L[n >> 1], even = L.filter((v) => Math.abs(v - mid) < 0.003).length / n, ms = avg * 1000; clear(); fps = 1 / avg;
      if (mode === "sharp") return;
      if (test) { const q = test; test = null; if (avg > q.avg * 0.9) { if (crisp && level < last) { level++; test = q; apply(false); return; } locked = avg; level = q.level; apply(); return; } put(key, String(level)); } // 降了没用：还原
      if (locked) { if (avg > locked * 0.8 && avg < locked * 1.25) return; locked = 0; }
      if (ms > slowMs) {
        good = 0; if (level >= last || (++bad < 2 && ms < 55)) return;
        if (up) { wait = Math.min(180, wait * 3); up = false; level = Math.min(last, level + 1); apply(); return; } // 刚升上来就卡：退回上一个稳的档
        test = { avg, level }; if (crisp) { level++; wait = Math.min(wait, 5); apply(false); return; } const goal = levels[level].pr * Math.sqrt(15 / ms); let to = level + 2; while (to < last && levels[to].pr > goal) to++; // 屏幕按整格刷新，降一小步看不出差别：一次降够，再慢慢升回来
        level = Math.min(last, Math.max(to, even > 0.85 ? level + 3 : 0)); wait = Math.min(wait, 5); apply(false);
      } else { bad = 0; if (ms < slowMs * (crisp ? 0.92 : 0.62)) good += span; if (up && good > 6) up = false; if (good > wait && level > min) { up = true; level--; apply(); } }
    },
    setMode(m) { mode = m === "sharp" ? "sharp" : "auto"; put(modeKey, mode); locked = 0; test = null; wait = 8; level = mode === "sharp" ? min : Math.max(min, first); apply(); },
    /** 显存不够、画面被系统收走：降一档重来，一周内不再升到出事的那一档 */
    lost() { min = Math.min(last, level + 1); mode = "auto"; put(modeKey, mode); put(capKey, min + "@" + Date.now()); put(key, String(Math.min(last, Math.max(3, level + 1)))); },
    reset() { locked = 0; test = null; wait = 8; level = min; apply(); }, // 调试：恢复最高画质
  };
  window.__quality = api;
  return api;
}
