// 天文历算：行星位置（JPL 近似轨道根数，1800–2050 年）、月相、恒星时、今晚能看到什么
// 场景坐标：x 指向春分点，y 指向黄道北极，z = −黄道 y。全部在本机算，不联网。
const D2R = Math.PI / 180, TAU = Math.PI * 2;
const sin = (d) => Math.sin(d * D2R), cos = (d) => Math.cos(d * D2R);
export const norm = (d) => ((d % 360) + 360) % 360;
const EPS = 23.4392911;

//            a, e, I, L, 近日点黄经, 升交点黄经（每行后半是每世纪变化）
const EL = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  pluto: [39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
};
export const PLANETS = Object.keys(EL);

export const julian = (date) => date.getTime() / 86400000 + 2440587.5;
const cent = (date) => (julian(date) - 2451545) / 36525;

function orbitPoint(a, e, I, w, O, E) { // 偏近点角 E（弧度）→ 黄道直角坐标
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = cos(w), sw = sin(w), cO = cos(O), sO = sin(O), cI = cos(I), sI = sin(I);
  return [
    (cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y,
    (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y,
    sw * sI * x + cw * sI * y,
  ];
}
const el = (id, T) => { const q = EL[id]; return [0, 1, 2, 3, 4, 5].map((i) => q[i] + q[i + 6] * T); };
export function kepler(M, e) { let E = M + e * Math.sin(M); for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }

/** 日心黄道坐标 [x, y, z]，单位：天文单位 */
export function helio(id, date) {
  const [a, e, I, L, p, O] = el(id, cent(date));
  const M = norm(L - p) * D2R;
  return orbitPoint(a, e, I, p - O, O, kepler(M, e));
}
/** 一整圈轨道上的点（画轨道线用） */
export function orbitPath(id, date, n = 256) {
  const [a, e, I, , p, O] = el(id, cent(date)), r = [];
  for (let i = 0; i <= n; i++) r.push(orbitPoint(a, e, I, p - O, O, i / n * TAU));
  return r;
}
/** 自定义轨道（矮行星、彗星）：a, e, i, Ω, ω, 平近点角（度） */
export const customOrbit = (a, e, I, O, w, M) => orbitPoint(a, e, I, w, O, kepler(M * D2R, e));
export function customPath(a, e, I, O, w, n = 256) { const r = []; for (let i = 0; i <= n; i++) r.push(orbitPoint(a, e, I, w, O, i / n * TAU)); return r; }

export const eclToScene = ([x, y, z]) => [x, z, -y];
/** 赤经赤纬（度）→ 场景方向 */
export function eqDir(ra, dec) {
  const x = cos(dec) * cos(ra), y = cos(dec) * sin(ra), z = sin(dec), c = cos(EPS), s = sin(EPS);
  return [x, -s * y + c * z, -(c * y + s * z)];
}
/** 场景方向 → [赤经, 赤纬]（度） */
export function dirToEq([x, y, z]) {
  const c = cos(EPS), s = sin(EPS), n = Math.hypot(x, y, z), ye = -s * y - c * z, ze = c * y - s * z;
  return [norm(Math.atan2(ye, x) / D2R), Math.asin(ze / n) / D2R];
}

/** 太阳地心黄经（度） */
export function sunLon(date) { const [x, y] = helio('earth', date); return norm(Math.atan2(-y, -x) / D2R); }

/** 月球地心黄经、黄纬（度），误差约 0.1° */
export function moonLonLat(date) {
  const T = cent(date);
  const L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T;
  const N = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const lon = L + 6.288774 * sin(N) + 1.274027 * sin(2 * D - N) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * N) - 0.185116 * sin(M) - 0.114332 * sin(2 * F)
    + 0.058793 * sin(2 * D - 2 * N) + 0.057066 * sin(2 * D - M - N) + 0.053322 * sin(2 * D + N) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - N) - 0.03472 * sin(D) - 0.030383 * sin(M + N);
  const lat = 5.128122 * sin(F) + 0.280602 * sin(N + F) + 0.277693 * sin(N - F) + 0.173237 * sin(2 * D - F) + 0.055413 * sin(2 * D - N + F) + 0.046271 * sin(2 * D - N - F) + 0.032573 * sin(2 * D + F);
  return [norm(lon - 1.39697 * T), lat]; // 换到 J2000 分点，和行星位置一致
}
export function moonDir(date) { const [l, b] = moonLonLat(date); return eclToScene([cos(b) * cos(l), cos(b) * sin(l), sin(b)]); }

const PHASES = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];
/** 月相：角距 0 新月 → 180 满月；lit 为被照亮的比例 */
export function moonPhase(date) {
  const ang = norm(moonLonLat(date)[0] - sunLon(date)), lit = (1 - cos(ang)) / 2;
  let i = Math.floor(norm(ang + 22.5) / 45);
  // 四个「正相」只在前后约一天内这么叫
  const near = (t) => Math.abs(norm(ang - t + 180) - 180) < 8;
  if (near(0)) i = 0; else if (near(90)) i = 2; else if (near(180)) i = 4; else if (near(270)) i = 6;
  else i = ang < 90 ? 1 : ang < 180 ? 3 : ang < 270 ? 5 : 7;
  return { ang, lit, name: PHASES[i], waxing: ang < 180 };
}
/** 从 date 起，月相角下一次到达 target 的时刻 */
export function nextPhase(date, target) {
  let t = date.getTime(), a = norm(target - moonPhase(date).ang);
  t += a / 12.1908 * 86400000;
  for (let i = 0; i < 6; i++) { const d = norm(target - moonPhase(new Date(t)).ang + 180) - 180; t += d / 12.1908 * 86400000; }
  return new Date(t);
}

/** 行星地心方向（场景坐标，单位向量）与距离（天文单位） */
export function geoDir(id, date) {
  const p = helio(id, date), e = helio('earth', date), v = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], r = Math.hypot(...v);
  return { dir: eclToScene(v.map((k) => k / r)), au: r, lon: norm(Math.atan2(v[1], v[0]) / D2R) };
}
/** 五颗肉眼行星今晚的状况 */
export function planetWatch(date) {
  const s = sunLon(date);
  return [['mercury', '水星', 12], ['venus', '金星', 10], ['mars', '火星', 18], ['jupiter', '木星', 14], ['saturn', '土星', 16]].map(([id, zh, lim]) => {
    const g = geoDir(id, date), d = norm(g.lon - s + 180) - 180, a = Math.abs(d);
    const when = a < lim ? '离太阳太近，看不到' : a > 150 ? '几乎整夜可见' : d > 0 ? (a > 100 ? '入夜到后半夜' : '日落后的西方') : (a > 100 ? '前半夜升起，亮到天亮' : '日出前的东方');
    return { id, zh, when, ok: a >= lim, elong: d, au: g.au, lon: g.lon };
  });
}

/** 恒星时（度）。没有定位权限：经度按时区估算 */
export function siderealDeg(date, lonDeg) { return norm(280.46061837 + 360.98564736629 * (julian(date) - 2451545) + lonDeg); }
export const guessLon = () => -new Date().getTimezoneOffset() / 4;

/** 太阳此刻所在的黄道星座（IAU 边界，按黄经；注意和占星的「星座日期」不同） */
const ZOD = [[29, '双鱼座'], [53.5, '白羊座'], [90.4, '金牛座'], [118, '双子座'], [138, '巨蟹座'], [173.9, '狮子座'], [217.8, '室女座'], [241, '天秤座'], [247.7, '天蝎座'], [266.3, '蛇夫座'], [299.7, '人马座'], [327.9, '摩羯座'], [351.6, '宝瓶座'], [361, '双鱼座']];
export const sunIn = (date) => ZOD.find(([k]) => sunLon(date) < k)[1];

/** 每年固定的主要流星雨 [月, 日, 名字, 说明] */
export const SHOWERS = [[1, 4, '象限仪座流星雨', '年初第一场，高峰只有几小时'], [4, 22, '天琴座流星雨', '中国古书里就有它的记录'], [5, 6, '宝瓶座 η 流星雨', '哈雷彗星留下的尘埃'], [8, 13, '英仙座流星雨', '夏夜里最受欢迎的一场'], [10, 21, '猎户座流星雨', '同样来自哈雷彗星'], [11, 17, '狮子座流星雨', '历史上多次出现流星暴雨'], [12, 14, '双子座流星雨', '全年最稳定、最热闹的一场'], [12, 22, '小熊座流星雨', '冬至前后，小而安静']];
const ECLIPSES = [['2027-02-06', '日环食', '南美洲与非洲西部'], ['2027-08-02', '日全食', '北非与中东，全食最长超过 6 分钟'], ['2028-01-26', '日环食', '南美洲与西班牙'], ['2028-07-22', '日全食', '澳大利亚与新西兰'], ['2030-06-01', '日环食', '北非、中国东北与日本北部'], ['2030-11-25', '日全食', '非洲南部与澳大利亚'], ['2034-03-20', '日全食', '非洲、中东到中国西部'], ['2035-09-02', '日全食', '中国北方（含北京）、朝鲜半岛与日本']];
export function nextShower(date) {
  const y = date.getFullYear(), day = new Date(y, date.getMonth(), date.getDate());
  let best = null;
  for (const k of [0, 1]) for (const [m, d, zh, note] of SHOWERS) { const t = new Date(y + k, m - 1, d), n = Math.round((t - day) / 86400000); if (n >= -1 && (!best || n < best.days)) best = { zh, note, days: Math.max(0, n), m, d }; }
  return best;
}
export function nextEclipse(date) { for (const [d, kind, where] of ECLIPSES) { const t = new Date(d + 'T12:00:00Z'); if (t > date) return { date: d, kind, where, days: Math.ceil((t - date) / 86400000) }; } return null; }
