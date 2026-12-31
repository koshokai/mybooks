/* 三种语言。L(中, 日, 英) */
const get = () => { try { return localStorage.getItem("wx.lang"); } catch { return null; } }; const q = new URLSearchParams(location.search).get("lang"), nav = (navigator.language || "zh").slice(0, 2);
export let lang = ["zh", "ja", "en"].includes(q) ? q : ["zh", "ja", "en"].includes(get()) ? get() : nav === "ja" ? "ja" : nav === "zh" ? "zh" : "en";
export const setLang = (l) => { lang = l; try { localStorage.setItem("wx.lang", l); } catch {} };
export const IX = () => ({ zh: 0, ja: 1, en: 2 }[lang]);
export const L = (zh, ja, en) => [zh, ja, en];
export const T = (a) => (Array.isArray(a) ? a[IX()] : a);
/* 要看的地方、要做的动作 */
export const W = {
  room: L("后视镜", "ルームミラー", "Room mirror"), L: L("左侧镜", "左ドアミラー", "Left mirror"), R: L("右侧镜", "右ドアミラー", "Right mirror"), eyeL: L("左后死角", "左後方 目視", "Left blind spot"), eyeR: L("右侧死角", "右の死角 目視", "Right blind spot"), left: L("看左边", "左を確認", "Look left"), right: L("看右边", "右を確認", "Look right"), back: L("回头看后面", "後方を直視", "Look behind"), meter: L("仪表盘", "メーター", "Gauges"),
  sigL: L("打左灯", "左合図", "Signal left"), sigR: L("打右灯", "右合図", "Signal right"), sec: L("打灯满 3 秒", "合図 3 秒", "Signal 3 s"), clearL: L("左边没车", "左 安全", "Left clear"), clearR: L("右边没车", "右 安全", "Right clear"), moveL: L("往左打方向", "左へ寄る", "Steer left"), moveR: L("往右打方向", "右へ寄る", "Steer right"), turnL: L("左转", "左折", "Turn left"), turnR: L("右转", "右折", "Turn right"),
  cancel: L("关转向灯", "合図を消す", "Signal off"), slow: L("减速慢行", "徐行", "Slow down"), stop: L("停在线前", "停止線で停止", "Stop at line"), opp: L("没有来车和行人", "対向車・歩行者なし", "Path clear"), ped: L("让行人", "歩行者なし", "Crossing clear"), win: L("开车窗听", "窓を開けて聞く", "Window down, listen"), brake: L("踩刹车", "ブレーキ", "Brake on"), D: L("挂 D 挡", "D レンジ", "Shift to D"), Rg: L("挂 R 挡", "R レンジ", "Shift to R"), P: L("挂 P 挡", "P レンジ", "Shift to P"), hbOff: L("松手刹", "ハンドブレーキ解除", "Release handbrake"), hbOn: L("拉手刹", "ハンドブレーキ", "Set handbrake"), go: L("起步", "発進", "Move off"),
  door: L("车门关好", "ドア", "Door shut"), seat: L("调座椅", "シート", "Seat"), wheel: L("方向盘位置", "ハンドル", "Wheel position"), mir: L("调镜子", "ミラー", "Mirrors"), belt: L("系安全带", "シートベルト", "Seat belt"), start: L("启动发动机", "エンジン始動", "Start engine"), lamps: L("看警告灯", "警告灯の確認", "Check warning lamps"), off: L("关发动机", "エンジン停止", "Engine off"), unbelt: L("解安全带", "ベルトを外す", "Belt off"), crack: L("开一条缝", "少し開ける", "Open a little"), out: L("下车", "降車", "Get out"),
  alarm: L("警报停、栏杆升起", "警報が止まるまで待つ", "Wait for the alarm to stop"), clearX: L("左右没有来车", "左右 安全", "Both ways clear"),
  oF: L("车头前面", "車の前", "Front"), oL: L("车左侧和车底", "左側と車の下", "Left side, underneath"), oB: L("车尾后面", "車の後ろ", "Behind"), oR: L("车右侧", "右側", "Right side"), oE: L("开门前看后方", "後方確認してドアを開ける", "Look back, open the door"), wait: L("等信号", "信号待ち", "Wait"), park: L("靠边停车", "路端に停車", "Pull over"), bay: L("倒进车位", "車庫に入れる", "Back into the bay"), rev: L("边看后面边倒", "後方を見ながら後退", "Reverse, looking back"),
};

/* 看的按钮上用的短名字 */
export const SHORT = { L: L("左侧镜", "左ミラー", "L mirror"), room: L("后视镜", "ルーム", "Room"), eyeL: L("左后方", "左後方", "L blind"), left: L("左", "左", "Left"), back: L("正后方", "後ろ", "Behind"), R: L("右侧镜", "右ミラー", "R mirror"), right: L("右", "右", "Right"), eyeR: L("右死角", "右の死角", "R blind") };
/** 一步叫什么 */
export function stepName(st) { if (!st) return L("", "", ""); const s = st.side < 0 ? "L" : "R"; switch (st.k) { case "look": return W[st.w]; case "sig": return W["sig" + s]; case "clear": return W["clear" + s]; case "move": return W["move" + s]; case "turn": return W["turn" + s]; case "slow": return L(`减到 ${st.v} 以下`, `${st.v} km/h 以下`, `Under ${st.v} km/h`); case "stop": return W[st.w || "stop"]; case "cross": return W.clearX; case "gear": return W[{ D: "D", R: "Rg", P: "P" }[st.g]]; case "hb": return W[st.on ? "hbOn" : "hbOff"]; case "do": return W[st.id]; case "ped": return st.id === "alarm" ? W.alarm : W.ped; case "fn": return W[st.w || "rev"]; default: return W[st.k] || L("", "", ""); } }
