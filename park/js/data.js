/*
 * 万象乐园 · 园区数据
 * 坐标：米。湖心在原点，大门在南（+z），角度 a 从 +z 起算、顺时针看地图时向东为正。
 * 每个景点的门脸朝向湖心，门口在半径 FRONT_R 处。
 */
export const LAGOON_R = 36.6;     // 湖面半径
export const RAIL_R = 37.7;       // 湖边栏杆（不能再往里走）
export const FRONT_R = 60;        // 景点门脸所在半径
export const PARK_R = 86;         // 园区外缘
export const MONO_R = 50;         // 单轨列车环线半径
export const MONO_H = 8.2;        // 轨道梁顶面高度
export const PLAZA = { x: 0, z: 110, r: 24 }; // 入口广场（浑天仪喷泉）
export const GATE_Z = 134;        // 检票大门
export const SPAWN = { x: 0, z: 157, yaw: 0 };

// pic：门里和卡片上的实机画面 [路径, 取景纵向重心]
export const ATTRACTIONS = [
  { id: "arcade", pic: ["worlds/arcade/shots/racing.webp", 0.6], ready: "game", a: 45, name: "霓虹游戏厅", sub: "WANXIANG ARCADE", glyph: "游", color: "#ff7ad9",
    href: "worlds/arcade/", desc: "五台原创游戏机：远征、竞速、星轨、暗域、星环列车，共用一个星尘账户。", foot: [22, 16], front: 0.6 },
  { id: "aquarium", pic: ["hub/img/aquarium-2.webp", 0.35], a: 82, name: "海角水族馆", sub: "CAPE AQUARIUM", glyph: "鱼", color: "#5fd6c4",
    href: "worlds/aquarium/", desc: "有人饿了，有人想和你玩。去看看水母、珊瑚、海龟，还有住在极地厅的白鲸、北极熊和企鹅。", foot: [25, 16], front: 0.6 },
  { id: "cosmos", pic: ["hub/img/cosmos.webp", 0.5], a: 118, name: "星海天文台", sub: "STAR SEA OBSERVATORY", glyph: "星", color: "#86a8ff",
    href: "worlds/cosmos/", desc: "驾着探测船从地球出发，飞过行星、恒星、星云和黑洞，一直走到最初的光。", foot: [19, 20], front: 0.6 },
  { id: "flora", pic: ["hub/img/flora.webp", 0.3], a: 150, name: "世界之树温室", sub: "WORLD TREE CONSERVATORY", glyph: "植", color: "#86e3a9",
    href: "worlds/flora/", desc: "一棵随四季变换的世界之树，和十二种漂浮的植物。", foot: [16, 24], front: 0.6 },
  { id: "tide", pic: ["hub/img/tide.webp", 0.05], a: 180, name: "潮汐码头", sub: "沉没之后 · 序章", glyph: "潮", color: "#f2b86b", badge: "新剧场",
    href: "worlds/tide/", desc: "互动电影序章：风暴、漂流，醒来时那座岛并不是岛。约 5 分钟。", foot: [20, 16], front: 0.6 },
  { id: "gallery", pic: ["hub/img/gallery.webp", 0.4], a: 210, name: "名画美术馆", sub: "THE OPEN GALLERY", glyph: "画", color: "#e3b866",
    href: "worlds/gallery/", desc: "闭馆之后，灯只为你亮着。走进七个展厅，凑近看一百多幅名画的笔触，再布置一间自己的展厅。", foot: [22, 18], front: 0.6 },
  { id: "bloom", pic: ["worlds/bloom/img/gown.webp", 0.3], a: 242, name: "镜花坊", sub: "BEAUTY · TAROT · COUTURE", glyph: "花", color: "#f29ab2", badge: "新开放",
    href: "worlds/bloom/", desc: "三间小店：做穿戴甲、抽塔罗看星盘、缝高定礼服。", foot: [18, 14], front: 0.6 },
  { id: "drive", pic: ["hub/img/drive.webp", 0.45], a: 260, name: "确认よし教习所", sub: "DRIVING PRACTICE", glyph: "驾", color: "#4f9bf0", badge: "新开放",
    href: "worlds/drive/", desc: "为考日本普通车（AT）驾照准备的驾驶练习：第一视角，先看镜子和死角，确认完了方向盘才转得动。八节课和模拟路考，中文 / 日本語 / English。", foot: [12, 11], front: 0.6 },
  { id: "colors", pic: ["hub/img/colors.webp", 0.85], a: 278, name: "绛唇 · 口红工坊", sub: "LIPSTICK ATELIER", glyph: "唇", color: "#e0685a",
    href: "worlds/colors/", desc: "用胭脂、朱砂、绛紫这些老颜色，亲手做一支口红：称色粉、化蜡、浇模、刻字、系丝带。", foot: [18, 14], front: 0.6 },
  { id: "mech", pic: ["worlds/mech/assets/door2.webp", 0.4], a: 315, name: "机甲机库", sub: "MECH HANGAR", glyph: "机", color: "#ffb000", badge: "新开放", ownBack: true,
    href: "worlds/mech/", desc: "机甲战役《潮心防线》：你以为自己在消灭怪物，其实打的是前四十一次失败的自己。三台原创机甲，七道星门，五十四关，从地面一直打到太空；三次选择，三个结局。中文 / 日本語。", foot: [24, 24], front: 0.6 },
];

/** 游戏厅门口的五台小亭子，直接进游戏（护照算在游戏厅） */
export const GAMES = [
  { id: "quest", pic: ["worlds/arcade/shots/quest.webp", 0.5], glyph: "征", name: "远征", color: "#ff6b4a", href: "worlds/arcade/quest/", desc: "奇幻动作 RPG：选英雄，升级挑技能，打首领。" },
  { id: "racing", pic: ["worlds/arcade/shots/racing.webp", 0.6], glyph: "速", name: "星际竞速", color: "#4de8ff", href: "worlds/arcade/racing/", desc: "悬浮飞船在霓虹赛道上漂移、蓄力加速。" },
  { id: "orbit", pic: ["worlds/arcade/shots/orbit.webp", 0.4], glyph: "轨", name: "星轨", color: "#ff7ad9", href: "worlds/game/", desc: "拉开、松手，借行星引力绕出完美弧线。" },
  { id: "shadow", pic: ["worlds/arcade/shots/shadow.webp", 0.5], glyph: "影", name: "暗域", color: "#b48cff", href: "worlds/arcade/shadow/", desc: "漂流的废弃空间站里打着手电潜行。" },
  { id: "metro", pic: ["worlds/arcade/shots/metro.webp", 0.5], glyph: "驰", name: "星环列车", color: "#ffb547", href: "worlds/arcade/metro/", desc: "小机器人在环绕星球的轨道上狂奔飞跃。" },
];

/** 传统色（染坊的布条、旗子用） */
export const TRAD = [
  ["月白", "#d6ecf0"], ["天青", "#6b9fc2"], ["胭脂", "#9d2933"], ["黛蓝", "#425066"], ["藤黄", "#ffb61e"],
  ["石绿", "#16a951"], ["朱砂", "#ff461f"], ["靛青", "#177cb0"], ["秋香", "#d9b611"], ["藕荷", "#e4c6d0"],
  ["绛紫", "#8c4356"], ["竹青", "#789262"],
];

export const isReady = (att) => !att.soon && (window.WX_READY || {})[att.ready || att.id] !== false;
