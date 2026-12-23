// 远征、挑战、每日航务、问答
import { moonPhase, siderealDeg, guessLon, eqDir, dirToEq } from './ephem.js';
const s = (id, say) => ({ t: 'scan', id, say }), n = (id, say) => ({ t: 'near', id, say }), f = (id, say) => ({ t: 'far', id, say }), con = (id, say) => ({ t: 'con', id, say }), gate = (to, say) => ({ t: 'gate', to, say });

export const MAIN = [
  { id: 'm1', zh: '启航', sub: '认识你的船，拜访地球和月球', region: 'sol', steps: [
    { t: 'fly', zh: '拖动摇杆，让流萤飞起来', key: '按住 W 向前飞，用方向键或拖动画面转向', say: '你好，我是流萤号的向导。先试着飞起来吧。' }, { t: 'boost', zh: '按住「加速」冲一段', key: '按住 Shift 加速', say: '很稳。离星球越近，我会自动减速，不用担心撞上。' },
    s('earth', '点一下目标的名字，我就会自动飞过去。到了以后，点「扫描」。'), s('tiangong', '看见那座空间站了吗？它离地面只有四百千米。'), s('moon', '月亮此刻就在这个方向，和你今晚抬头看到的一样。'), n('moon', '研究分三步：扫描、低空掠过、绕到另一面。来，贴着月面飞一次。')] },
  { id: 'm2', zh: '岩石世界', sub: '太阳和离它最近的几颗行星', region: 'sol', steps: [s('venus', '往太阳的方向走。先去最热的那颗行星。'), s('mercury', '再往里。水星一年只有八十八天。'), s('parker', '有个勇敢的小家伙，比谁都靠近太阳。'), s('sun', '欢迎来到太阳系的中心。'), s('mars', '转身，去那颗红色的。'), s('phobos', '火星旁边有颗小月亮，正在慢慢坠落。')] },
  { id: 'm3', zh: '碎石带', sub: '火星与木星之间', region: 'sol', steps: [s('belt', '前面的石头其实离得很远，我把它们挪近了一些，好让你看得见。'), { t: 'sample', n: 8, zh: '在小行星带采集 8 份样本', say: '那些发光的是冰晶样本。碰到就算采集，小心石头。' }, s('ceres', '去看看这里最大的住户。'), f('ceres', '它有几块奇怪的亮斑，绕到另一面找找看。')] },
  { id: 'm4', zh: '木星宫廷', sub: '一颗行星，近百颗卫星', region: 'sol', steps: [s('jupiter', '行星之王。它比其他行星加起来还重。'), s('io', '那颗黄色的小球，全是火山。'), s('europa', '这一颗的冰下面，可能有一片海。'), s('ganymede', '太阳系最大的卫星就在旁边。'), s('juno', '木星北极上空，有位值班的访客。')] },
  { id: 'm5', zh: '光环之主', sub: '土星和它的冰', region: 'sol', steps: [s('saturn', '慢一点靠近，这一眼值得。'), { t: 'run', id: 'ring', zh: '飞完「冰环竞速」', say: '光环大部分地方只有几十米厚。沿着它飞一圈吧。' }, s('enceladus', '看它的南极，正往太空喷水。'), s('titan', '最后去看看那颗橙色的，那里会下甲烷雨。')] },
  { id: 'm6', zh: '远方', sub: '走到太阳风的尽头', region: 'sol', steps: [s('uranus', '接下来的路，只有旅行者 2 号走过。'), s('neptune', '太阳在这里只剩一个亮点了。'), s('triton', '这颗卫星倒着走，它可能不是在这里出生的。'), s('pluto', '那颗有心的星球。'), s('heliopause', '太阳的风吹到这里就停了。'), s('voyager1', '看，它就在前面。离家最远的那一个。'), gate('stars', '前面是跃迁门。穿过去，尺度会变大几万倍。')] },
  { id: 'm7', zh: '邻居们', sub: '太阳附近的恒星', region: 'stars', steps: [s('proxima', '最近的恒星，光也要走四年多。'), s('alphacen', '它的两位家人就在旁边。'), s('sirius', '夜空最亮的那颗。'), s('vega', '七夕的主角之一。'), s('altair', '另一位主角。从这里看，他们离得并不近。'), s('betelgeuse', '走近一点，感受一下它有多大。'), gate('life', '下一站，去看恒星怎样出生，又怎样离开。')] },
  { id: 'm8', zh: '恒星的一生', sub: '出生、壮年、告别', region: 'life', steps: [s('orion', '一切从一团冷气体开始。'), s('hltau', '气体塌缩、旋转，中间亮了起来。'), s('mainseq', '长大以后，颜色就决定了命运。'), s('mira', '较轻的恒星会变成红巨星。'), s('ring', '然后轻轻吐出一个环。'), s('siriusb', '最后留下一颗余烬。这也是太阳的结局。'), s('etacar', '回到另一条路：最重的恒星。'), s('sn1987a', '它们会爆炸。'), s('pulsar', '炸剩的核心，可能变成一座灯塔。'), s('cygx1', '如果更重一些，连光也留不住。'), gate('galaxy', '是时候退远一点了。')] },
  { id: 'm9', zh: '银河之心', sub: '看一眼我们住的城市', region: 'galaxy', steps: [s('orionarm', '太阳在这里，一条不起眼的小旋臂上。'), s('milkyway', '往上飞，去看整座银河。'), s('omegacen', '银河外围守着一些很老很老的星团。'), s('sgra', '所有恒星都绕着它转。'), n('sgra', '再近一点。看光线怎样被它弯折。'), gate('group', '银河系之外，还有别的银河。')] },
  { id: 'm10', zh: '更大的家', sub: '银河系的邻居与远亲', region: 'group', steps: [s('lmc', '南半球的人，肉眼就能看到它。'), s('andromeda', '最大的邻居，正朝我们走来。'), s('m51', '第一个被看清旋臂的星系。'), s('antennae', '两座星系拥抱的样子。'), s('hoag', '有些形状，到现在也没人说得清。'), gate('web', '最后一次跃迁。')] },
  { id: 'm11', zh: '回到最初的光', sub: '走到能看见的尽头', region: 'web', steps: [s('virgo', '离我们最近的星系都市。'), s('m87', '第一张黑洞照片，拍的就是它。'), s('bootes', '然后是一片几乎什么都没有的地方。'), s('quasar', '那时候的宇宙，比现在热闹。'), s('jades', '最早亮起来的灯。'), s('cmb', '再往前，就是最初的光了。')], finale: 1 },
];
export const SIDE = [
  { id: 's1', zh: '彗星猎人', sub: '追上拖着尾巴的旅行者', region: 'sol', need: 1, steps: [s('halley'), n('halley'), { t: 'run', id: 'tail', zh: '飞完「彗尾冲浪」' }, s('c67p'), s('oumuamua')] },
  { id: 's2', zh: '冰与火的卫星', sub: '每颗月亮都有自己的脾气', region: 'sol', need: 3, steps: [n('io'), f('europa'), s('callisto'), s('mimas'), n('enceladus'), s('iapetus'), s('miranda')] },
  { id: 's3', zh: '矮行星点名', sub: '冥王星并不孤单', region: 'sol', need: 5, steps: [s('ceres'), s('pluto'), s('charon'), s('haumea'), s('makemake'), s('eris'), s('sedna')] },
  { id: 's4', zh: '先驱者', sub: '向那些先出发的人造小船致意', region: 'sol', need: 1, steps: [s('tiangong'), s('jwst'), s('parker'), s('tianwen1'), s('juno'), s('newhorizons'), s('voyager2'), s('voyager1')] },
  { id: 's5', zh: '四季星空', sub: '用望远镜把星星连起来', region: 'sky', need: 0, steps: [con('Ori', '冬天的代表。'), con('Leo', '春天的狮子。'), con('Lyr', '夏夜头顶。'), con('Cyg'), con('Peg', '秋天的大方框。'), con('Cas'), con('UMa', '最后，找到北斗。')] },
  { id: 's6', zh: '黄道一圈', sub: '太阳一年走过的星座，一共十三个', region: 'sky', need: 0, steps: ['Ari', 'Tau', 'Gem', 'Cnc', 'Leo', 'Vir', 'Lib', 'Sco', 'Oph', 'Sgr', 'Cap', 'Aqr', 'Psc'].map((k) => con(k)) },
  { id: 's7', zh: '星座的秘密', sub: '从侧面看，猎户就散了', region: 'stars', need: 6, steps: [s('betelgeuse', '你看，蓝色的连线是猎户座。'), s('rigel', '从地球看它们并排，其实一前一后差了几百光年。'), f('rigel', '绕到另一边，猎户已经认不出来了。'), s('aldebaran'), s('antares')] },
  { id: 's8', zh: '星云画廊', sub: '宇宙里最美的几团云', region: 'life', need: 7, steps: [s('pillars'), s('horsehead'), s('carina'), s('helix'), s('crab'), s('pleiades')] },
  { id: 's9', zh: '星系收藏家', sub: '没有两座是一样的', region: 'group', need: 9, steps: [s('m33'), s('m81'), s('m82'), s('cena'), s('m104'), s('stephan')] },
  { id: 's10', zh: '黑洞巡礼', sub: '大的、小的，和最亮的', region: 'web', need: 10, steps: [n('m87'), f('m87'), s('gw'), n('quasar'), s('darkenergy')] },
];
export const QUESTS = new Map([...MAIN, ...SIDE].map((q) => [q.id, q]));

/** 挑战：三条赛道 + 采样。奖牌按秒数（采样按分数） */
export const RUNS = {
  ring: { zh: '冰环竞速', sub: '贴着土星环飞一圈', at: 'saturn', region: 'sol', need: 4, medal: [20, 27, 40] },
  tail: { zh: '彗尾冲浪', sub: '顺着哈雷的尾巴往下滑', at: 'halley', region: 'sol', need: 1, medal: [13, 18, 28] },
  jove: { zh: '木星回旋', sub: '在四颗大卫星之间穿梭', at: 'jupiter', region: 'sol', need: 3, medal: [20, 28, 42] },
  sample: { zh: '碎石带采样', sub: '六十秒，能采多少采多少', at: 'belt', region: 'sol', need: 2, medal: [2400, 1500, 700], score: 1 },
};
export const RANKS = [[0, '见习观测员'], [12, '近地领航员'], [30, '行星巡游者'], [60, '恒星旅人'], [100, '深空向导'], [160, '星系行者'], [240, '宇宙漫游者'], [330, '星海守望者']];
export const rankOf = (stars) => { let i = 0; while (RANKS[i + 1] && stars >= RANKS[i + 1][0]) i++; return { i, zh: RANKS[i][1], next: RANKS[i + 1] || null, from: RANKS[i][0] }; };
export const UP = {
  engine: { zh: '引擎', sub: '巡航更快', cost: [80, 200, 420], val: [1, 1.25, 1.55, 1.9] },
  scan: { zh: '扫描仪', sub: '扫得更远、更快', cost: [60, 160, 340], val: [1, 1.35, 1.75, 2.3] },
};

// 第一个是正确答案
export const QUIZ = [
  ['太阳系里最热的行星是哪颗？', '金星', '水星', '火星', 'venus'], ['哪颗行星几乎躺着绕太阳转？', '天王星', '土星', '海王星', 'uranus'], ['太阳系最大的卫星属于谁？', '木星', '土星', '地球', 'ganymede'], ['火星为什么是红色的？', '表面有氧化铁', '温度很高', '被夕阳照着', 'mars'],
  ['月球总是用同一面对着我们，是因为？', '自转和公转一样快', '它不会自转', '背面被挡住了', 'moon'], ['从地球看，北极星为什么几乎不动？', '地轴几乎正对着它', '它离得最远', '它是最亮的星', 'polaris'], ['先用数学算出位置，再被找到的行星是？', '海王星', '天王星', '土星', 'neptune'], ['土星环主要由什么组成？', '冰块', '气体', '金属', 'saturn'],
  ['哪颗卫星有浓厚的大气和甲烷湖？', '土卫六', '木卫二', '海卫一', 'titan'], ['下一次哈雷彗星回归大约在哪一年？', '2061 年', '2038 年', '2099 年', 'halley'], ['冥王星现在属于哪一类？', '矮行星', '行星', '彗星', 'pluto'], ['人类第一次看到地球以外的活火山是在？', '木卫一', '火星', '金星', 'io'],
  ['离太阳最近的恒星是？', '比邻星', '天狼星', '织女星', 'proxima'], ['夜空中最亮的恒星是？', '天狼星', '北极星', '织女星', 'sirius'], ['恒星里，哪种颜色的温度最高？', '蓝色', '红色', '黄色', 'mainseq'], ['太阳最后会变成什么？', '白矮星', '黑洞', '中子星', 'siriusb'],
  ['行星状星云和行星有什么关系？', '没有关系', '是行星爆炸', '正在形成行星', 'ring'], ['公元 1054 年的「客星」留下了什么？', '蟹状星云', '猎户座大星云', '昴星团', 'crab'], ['脉冲星其实是什么？', '旋转的中子星', '闪烁的行星', '双星互相遮挡', 'pulsar'], ['《诗经》「七月流火」的「火」指什么？', '心宿二', '火星', '太阳', 'antares'],
  ['夏季大三角不包括哪一颗？', '天狼星', '织女星', '天津四', 'deneb'], ['银河系的中心是什么？', '一个超大质量黑洞', '一颗巨大的恒星', '什么都没有', 'sgra'], ['银河系的直径大约是？', '10 万光年', '1 千光年', '1 亿光年', 'milkyway'], ['本星系群里最大的星系是？', '仙女座星系', '银河系', '三角座星系', 'andromeda'],
  ['第一张黑洞照片拍的是？', 'M87*', '人马座 A*', '天鹅座 X-1', 'm87'], ['引力波第一次被直接测到是在？', '2015 年', '1969 年', '1998 年', 'gw'], ['宇宙的年龄大约是？', '138 亿年', '46 亿年', '930 亿年', 'cmb'], ['宇宙中普通物质大约只占？', '5%', '50%', '95%', 'bullet'],
  ['暗能量让宇宙怎么样？', '膨胀越来越快', '慢慢缩小', '停止膨胀', 'darkenergy'], ['离家最远的人造物体是？', '旅行者 1 号', '新视野号', '韦布望远镜', 'voyager1'], ['韦布望远镜主要用什么光观测？', '红外线', 'X 射线', '无线电波', 'jwst'], ['太阳每年会经过几个星座？', '十三个', '十二个', '七个', 'con_Oph'],
  ['织女星在哪个星座？', '天琴座', '天鹰座', '天鹅座', 'con_Lyr'], ['顺着北斗的斗柄弧线能找到？', '大角星', '天狼星', '参宿四', 'arcturus'], ['第一颗被发现的小行星是？', '谷神星', '灶神星', '贝努', 'ceres'], ['海卫一最特别的地方是？', '逆着行星自转方向公转', '有浓厚大气', '是最大的卫星', 'triton'],
  ['太阳的光到地球大约要多久？', '8 分多钟', '1 秒多', '4 小时', 'earth'], ['「星系相撞」时，恒星通常会？', '几乎不会撞在一起', '全部爆炸', '都变成黑洞', 'andromeda'], ['哪艘飞船拜访过天王星和海王星？', '旅行者 2 号', '旅行者 1 号', '卡西尼号', 'voyager2'], ['帕克探测器的目的地是？', '太阳', '木星', '月球', 'parker'],
  ['草帽星系的「帽檐」是什么？', '尘埃带', '黑洞', '冰环', 'm104'], ['发现「越亮的造父变星变得越慢」的是？', '勒维特', '哈雷', '伽利略', 'smc'], ['昴星团在西方叫什么？', '七姐妹', '三王星', '七勇士', 'pleiades'], ['火卫一未来的命运是？', '撞上火星或碎成环', '飞离太阳系', '变成行星', 'phobos'],
];

const seedOf = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayKey = (d = new Date()) => String(seedOf(d));
const rnd = (sd) => () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
const NIGHT = ['Ori', 'UMa', 'Cas', 'Lyr', 'Cyg', 'Aql', 'Sco', 'Sgr', 'Leo', 'Tau', 'Gem', 'Vir', 'Boo', 'And', 'Peg', 'Per', 'CMa', 'Ari', 'Aqr'];
/** 今天晚上九点，北纬 35 度最高的几个星座 */
export function tonight(skyBy, date = new Date(), lat = 35, hour = 21) {
  const t = new Date(date); t.setHours(hour, 0, 0, 0); const lst = siderealDeg(t, guessLon()), z = eqDir(lst, lat);
  return NIGHT.filter((k) => skyBy.has(k)).map((k) => { const d = skyBy.get(k).dir; return { ab: k, alt: Math.asin(Math.max(-1, Math.min(1, d.x * z[0] + d.y * z[1] + d.z * z[2]))) * 57.2958 }; }).filter((o) => o.alt > 28).sort((a, b) => b.alt - a.alt);
}
export function daily(skyBy, ids, date = new Date()) {
  const r = rnd(seedOf(date)); r(); const up = tonight(skyBy, date), c = up[Math.floor(r() * Math.min(6, up.length))] || { ab: 'UMa' }, qs = []; while (qs.length < 3) { const k = Math.floor(r() * QUIZ.length); if (!qs.includes(k)) qs.push(k); }
  return { visit: ids[Math.floor(r() * ids.length)], con: c.ab, quiz: qs, phase: moonPhase(date) };
}
/** 星座最适合观赏的月份（晚上九点前后升到最高） */
export function bestMonth(dir) { const [ra] = dirToEq([dir.x, dir.y, dir.z]); return ((Math.floor(9.7 + (ra / 15 - 21) / 2) - 1) % 12 + 12) % 12 + 1; }
