/* 自动画质（机甲专用，地面和太空共用）
 * 目标是稳住刷新率，同时尽量清楚：
 * - soft 是“还算清楚”的底线：一般只降到这里；到了底线还不到 36 帧，才允许再往下（打斗不能卡），最低到 floor；
 * - 每次进来都不低于底线，不会因为上次卡过一回就一直糊着；
 * - 慢了才降，按“差多少降多少”小步走，不会一下子糊掉；
 * - 降了却一点没变快，说明不是显卡的问题（iPhone 省电模式会把网页锁在 30 帧），就升回来，不再白白变糊；
 * - 一直很流畅就试着升，升上去又卡就退回，下次隔更久再试。
 * pace()：把显示器节拍上的小抖动（16 / 17 / 16 毫秒……）取整，镜头转起来不发颤。 */
export function createQuality({ id, top, set, soft = 0, floor = 0.8 }) {
  const key = "wx.quality." + id, cap = "wx.qcap." + id; try { const [n, t] = (localStorage.getItem(cap) || "").split("@"); if (+n > 0 && +t > Date.now() - 6048e5) top = Math.min(top, +n); } catch {} // 一周内显存不够过，就别再升到那么高
  const FLOOR = Math.min(top, floor), SOFT = Math.max(FLOOR, Math.min(top, soft)), low = (avg) => (avg > 0.028 ? (pr > SOFT + 0.01 ? SOFT : FLOOR) : Math.min(pr, SOFT)); let pr = top;
  try { const v = parseFloat(localStorage.getItem(key)); if (v > 0) pr = Math.min(top, Math.max(SOFT, top * v)); } catch {}
  let T = [], sum = 0, settle = 2.5, good = 0, bad = 0, wait = 10, test = null, locked = 0, fps = 0, up = 0, per = 1 / 60, bank = 0, hang = 0;
  const save = () => { try { localStorage.setItem(key, (pr / top).toFixed(3)); } catch {} };
  const go = (p, keep = true) => { p = Math.min(top, Math.max(FLOOR, Math.round(p * 100) / 100)); if (p !== pr) { pr = p; set(pr); } if (keep) save(); settle = 0.7; T = []; sum = 0; good = bad = 0; };
  const api = {
    get pr() { return pr; }, get fps() { return Math.round(fps); }, get ratio() { return pr / top; }, get locked() { return locked > 0; }, get lite() { return pr < top * 0.8; },
    /** 每帧一次。calm：现在不在交手，适合试着升清晰度 */
    tick(raw, calm = true) { // 偶尔一下长停顿不算，连着四帧都这么慢才算
      if (!(raw > 0)) return; if (raw >= 0.1) { if (++hang < 4) return; raw = Math.min(raw, 0.4); } else hang = 0; if (settle > 0) { settle -= raw; return; } T.push(raw); sum += raw; if (sum < 1.2 || T.length < 12) return;
      const n = T.length, avg = sum / n, L = T.sort((a, b) => a - b), mid = L[n >> 1], even = L.filter((v) => Math.abs(v - mid) < 0.003).length / n; T = []; sum = 0; fps = 1 / avg;
      if (test) { // 刚降过一次，看有没有用
        const q = test; test = null; if (avg > q.avg * 0.93) { const f = low(avg); if (pr > f + 0.01) { test = q; go(Math.max(f, pr * 0.8), false); return; } locked = avg; go(q.pr); return; } save(); }
      if (locked) { if (avg < locked * 0.8) locked = 0; else if (avg < locked * 1.25) return; else locked = 0; } // 锁帧解除，或者真的变慢了，才重新判断
      if (avg > 0.0205) { good = 0; if (++bad >= (avg > 0.028 ? 1 : 2) && pr > low(avg) + 0.01) { if (up) { wait = Math.min(120, wait * 3); up = 0; } const k = Math.min(0.92, Math.max(0.72, Math.sqrt(0.0162 / avg))); test = { avg, pr }; const t = test; go(Math.max(low(avg), even > 0.85 && avg > 0.031 ? pr * 0.72 : pr * k), false); if (pr === t.pr) test = null; } }
      else { bad = 0; if (avg < 0.0182) good += avg * n; if (good > wait && calm && pr < top) { up = 1; go(pr / 0.88); } }
    },
    /** 真实间隔 → 平滑后的间隔。误差记在账上慢慢还，时间不会越走越偏 */
    pace(raw) { if (raw > 0.05) { bank = 0; return raw; } if (raw < 0.0125) per += (raw - per) * 0.02; else if (raw < 0.021) per += (1 / 60 - per) * 0.1; const k = Math.max(1, Math.round(raw / per)), s = k * per; if (Math.abs(raw - s) > per * 0.3) { bank = 0; return raw; } bank += raw - s; const b = Math.max(-0.0006, Math.min(0.0006, bank * 0.1)); bank -= b; return s + b; },
    /** 显存不够、画面被系统收走：记低一档，重新载入后生效 */
    lost() { top = Math.max(1, pr * 0.75); try { localStorage.setItem(cap, top.toFixed(2) + "@" + Date.now()); } catch {} },
    reset() { locked = 0; test = null; wait = 10; go(top); },
  };
  set(pr); if (typeof window !== "undefined") window.__quality = api; return api;
}
