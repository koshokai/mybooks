/*
 * 「澜」的动作系统（全部是程序化的，没有动画文件）
 * 1. 每一帧先按状态混合出「目标姿势」：站立 / 步行 / 滑行 / 腾空 / 持枪 / 近战关键帧
 * 2. 腿用两段 IK 反解：脚踩在地上，身体下沉膝盖自然弯；落地、受击只要推一下身体高度就行
 * 3. 每个关节都有自己的弹簧（频率、阻尼不同），所以动作有起手、有过冲、有余震 —— 重量感从这里来
 */
import * as THREE from "three";

const PI = Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => t * t * (3 - 2 * t);
const EASE = { in: (t) => t * t * t, out: (t) => 1 - Math.pow(1 - t, 4), io: sm, hold: (t) => Math.min(1, t * 6), lin: (t) => t, back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };

// 腿的尺寸（来自模型骨骼）
const HIP0 = [1.25, 9.9, 0], L10 = 4.15, L20 = 4.388, R10 = Math.atan2(-0.06, 4.15), R20 = Math.atan2(0.26, 4.38), ANK0 = [1.66, 1.37, -0.2];

/* 近战：b = 骨骼姿势；root = [身体高度, 前倾, 转身]；feet = [左脚 x,z, 右脚 x,z]。t 为秒 */
export const MOVES = {
  slash1: { dur: 0.62, hit: [0.20, 0.36], cancel: 0.44, lunge: [0.10, 0.30], keys: [
    { t: 0.0, e: "io", root: [-0.9, 0.18, -0.55], feet: [0.9, 1.4, 1.0, -1.8], b: { spine: [0.1, -0.45, 0], chest: [0.1, -0.55, 0.05], "upperarm.L": [-1.25, -0.2, -0.75], "forearm.L": [-1.25, 0, 0], "upperarm.R": [0.5, 0, -0.5], "forearm.R": [-0.6, 0, 0], head: [0, 0.7, 0] } },
    { t: 0.20, e: "io", root: [-1.6, 0.28, -0.85], feet: [1.0, 0.6, 1.2, -2.6], b: { spine: [0.15, -0.55, 0], chest: [0.12, -0.7, 0.05], "upperarm.L": [-1.35, -0.3, -1.0], "forearm.L": [-1.45, 0, 0], "upperarm.R": [0.7, 0, -0.7], "forearm.R": [-0.7, 0, 0], head: [0, 0.95, 0] } },
    { t: 0.33, e: "out", root: [-1.9, 0.34, 0.75], feet: [1.5, 3.4, 1.6, -3.0], b: { spine: [0.12, 0.45, 0], chest: [0.1, 0.6, -0.05], "upperarm.L": [-1.45, 0.25, 0.95], "forearm.L": [-0.08, 0, 0], "upperarm.R": [0.9, 0, -0.6], "forearm.R": [-0.5, 0, 0], head: [0, -0.7, 0] } },
    { t: 0.62, e: "io", root: [-1.5, 0.25, 0.6], feet: [1.5, 3.2, 1.6, -2.8], b: { spine: [0.1, 0.32, 0], chest: [0.08, 0.42, 0], "upperarm.L": [-1.2, 0.35, 1.2], "forearm.L": [-0.25, 0, 0], "upperarm.R": [0.8, 0, -0.5], "forearm.R": [-0.6, 0, 0], head: [0, -0.8, 0] } },
  ] },
  slash2: { dur: 0.60, hit: [0.17, 0.33], cancel: 0.42, lunge: [0.08, 0.26], keys: [
    { t: 0.0, e: "io", root: [-0.9, -0.05, 0.6], feet: [1.4, 1.8, 1.5, -2.2], b: { spine: [-0.1, 0.35, 0], chest: [-0.15, 0.4, 0], "upperarm.L": [-2.3, 0.2, 0.7], "forearm.L": [-0.6, 0, 0], "upperarm.R": [0.2, 0, -0.5], "forearm.R": [-0.8, 0, 0], head: [0.1, -0.6, 0] } },
    { t: 0.17, e: "io", root: [-0.5, -0.12, 0.7], feet: [1.4, 0.6, 1.4, -2.0], b: { spine: [-0.18, 0.4, 0], chest: [-0.25, 0.45, 0.1], "upperarm.L": [-2.95, 0.2, 0.45], "forearm.L": [-0.75, 0, 0], "upperarm.R": [0.1, 0, -0.6], "forearm.R": [-0.9, 0, 0], head: [0.2, -0.7, 0] } },
    { t: 0.29, e: "out", root: [-2.7, 0.5, -0.55], feet: [1.3, 3.8, 1.5, -3.2], b: { spine: [0.35, -0.3, 0], chest: [0.35, -0.4, 0], "upperarm.L": [-0.75, -0.1, -0.45], "forearm.L": [-0.05, 0, 0], "upperarm.R": [0.9, 0, -0.8], "forearm.R": [-0.4, 0, 0], head: [-0.4, 0.5, 0] } },
    { t: 0.60, e: "io", root: [-2.3, 0.42, -0.6], feet: [1.3, 3.6, 1.5, -3.0], b: { spine: [0.3, -0.35, 0], chest: [0.3, -0.45, 0], "upperarm.L": [-0.45, -0.1, -0.55], "forearm.L": [-0.2, 0, 0], "upperarm.R": [0.8, 0, -0.7], "forearm.R": [-0.5, 0, 0], head: [-0.35, 0.6, 0] } },
  ] },
  slash3: { dur: 0.98, hit: [0.36, 0.60], cancel: 0.80, lunge: [0.22, 0.46], spin: [0.18, 0.52], keys: [
    { t: 0.0, e: "io", root: [-2.4, 0.3, -0.7], feet: [1.0, 2.0, 1.3, -2.4], b: { spine: [0.2, -0.5, 0], chest: [0.15, -0.6, 0], "upperarm.L": [-0.9, -0.2, -0.95], "forearm.L": [-1.2, 0, 0], "upperarm.R": [0.4, 0, -0.9], "forearm.R": [-0.9, 0, 0], head: [0, 0.9, 0] } },
    { t: 0.20, e: "io", root: [-2.9, 0.42, -0.95], feet: [0.9, 1.0, 1.1, -2.0], b: { spine: [0.28, -0.6, 0], chest: [0.2, -0.75, 0], "upperarm.L": [-1.0, -0.3, -1.15], "forearm.L": [-1.4, 0, 0], "upperarm.R": [0.5, 0, -1.1], "forearm.R": [-0.9, 0, 0], head: [0, 1.0, 0] } },
    { t: 0.52, e: "io", root: [-1.6, 0.22, 0.4], feet: [1.8, 2.6, 1.9, -2.6], b: { spine: [0.1, 0.4, 0], chest: [0.05, 0.6, 0], "upperarm.L": [-1.5, 0.3, 1.1], "forearm.L": [-0.05, 0, 0], "upperarm.R": [0.3, 0, -1.3], "forearm.R": [-0.4, 0, 0], head: [0, -0.6, 0] } },
    { t: 0.98, e: "out", root: [-1.9, 0.30, 0.45], feet: [1.9, 3.0, 1.9, -3.0], b: { spine: [0.15, 0.3, 0], chest: [0.1, 0.42, 0], "upperarm.L": [-1.25, 0.4, 1.35], "forearm.L": [-0.15, 0, 0], "upperarm.R": [0.4, 0, -1.2], "forearm.R": [-0.5, 0, 0], head: [0, -0.8, 0] } },
  ] },
  dive: { dur: 0.75, hit: [0.22, 0.60], cancel: 0.6, lunge: [0.1, 0.45], keys: [ // 空中下劈
    { t: 0.0, e: "io", root: [0, -0.2, 0.3], b: { spine: [-0.25, 0.3, 0], chest: [-0.3, 0.3, 0], "upperarm.L": [-3.0, 0.2, 0.35], "forearm.L": [-0.7, 0, 0], "upperarm.R": [0.4, 0, -1.0], "forearm.R": [-0.7, 0, 0] } },
    { t: 0.22, e: "io", root: [0, -0.3, 0.4], b: { spine: [-0.35, 0.35, 0], chest: [-0.4, 0.4, 0], "upperarm.L": [-3.2, 0.2, 0.3], "forearm.L": [-0.9, 0, 0], "upperarm.R": [0.5, 0, -1.2], "forearm.R": [-0.7, 0, 0] } },
    { t: 0.36, e: "out", root: [0, 0.75, -0.3], b: { spine: [0.4, -0.2, 0], chest: [0.4, -0.3, 0], "upperarm.L": [-0.6, 0, -0.2], "forearm.L": [-0.05, 0, 0], "upperarm.R": [1.1, 0, -0.9], "forearm.R": [-0.3, 0, 0] } },
    { t: 0.75, e: "io", root: [0, 0.6, -0.3], b: { spine: [0.35, -0.2, 0], chest: [0.35, -0.3, 0], "upperarm.L": [-0.4, 0, -0.2], "forearm.L": [-0.2, 0, 0], "upperarm.R": [1.0, 0, -0.8], "forearm.R": [-0.4, 0, 0] } },
  ] },
  iai: { dur: 0.86, hit: [0.13, 0.34], lunge: [0.12, 0.30], keys: [ // 一闪：收刀沉身 → 瞬间拉开 → 残心
    { t: 0.0, e: "io", root: [-2.6, 0.42, -0.8], feet: [1.0, 1.6, 1.2, -2.8], b: { spine: [0.25, -0.55, 0], chest: [0.2, -0.75, 0], "upperarm.L": [-0.9, -0.3, -1.1], "forearm.L": [-1.5, 0, 0], "upperarm.R": [-0.7, 0, 0.35], "forearm.R": [-1.3, 0, 0], head: [-0.2, 1.1, 0] } },
    { t: 0.12, e: "io", root: [-3.2, 0.5, -1.0], feet: [0.9, 1.0, 1.1, -3.2], b: { spine: [0.3, -0.65, 0], chest: [0.25, -0.85, 0], "upperarm.L": [-0.9, -0.3, -1.25], "forearm.L": [-1.6, 0, 0], "upperarm.R": [-0.7, 0, 0.4], "forearm.R": [-1.4, 0, 0], head: [-0.25, 1.2, 0] } },
    { t: 0.22, e: "out", root: [-2.8, 0.55, 0.7], feet: [1.5, 4.0, 1.6, -3.6], b: { spine: [0.2, 0.45, 0], chest: [0.15, 0.7, 0], "upperarm.L": [-1.5, 0.3, 1.15], "forearm.L": [-0.03, 0, 0], "upperarm.R": [1.0, 0, -0.9], "forearm.R": [-0.3, 0, 0], head: [-0.2, -0.8, 0] } },
    { t: 0.62, e: "io", root: [-2.7, 0.42, 0.7], feet: [1.5, 3.8, 1.6, -3.4], b: { spine: [0.16, 0.42, 0], chest: [0.12, 0.62, 0], "upperarm.L": [-1.3, 0.35, 1.3], "forearm.L": [-0.1, 0, 0], "upperarm.R": [0.9, 0, -0.9], "forearm.R": [-0.4, 0, 0], head: [-0.1, -0.8, 0] } },
    { t: 0.86, e: "io", root: [-1.2, 0.2, 0.3], feet: [1.4, 2.0, 1.5, -2.0], b: { spine: [0.1, 0.2, 0], chest: [0.08, 0.3, 0], "upperarm.L": [-0.7, 0.2, 0.7], "forearm.L": [-0.5, 0, 0], "upperarm.R": [0.4, 0, -0.5], "forearm.R": [-0.7, 0, 0], head: [0, -0.4, 0] } },
  ] },
  wave: { dur: 0.95, hit: [0.30, 0.46], cancel: 0.78, lunge: [0.18, 0.32], keys: [ // 第四击：双手举过头顶，全身下劈
    { t: 0.0, e: "io", root: [-1.6, -0.1, 0.3], feet: [1.5, 1.4, 1.6, -2.0], b: { spine: [-0.15, 0.2, 0], chest: [-0.2, 0.25, 0], "upperarm.L": [-2.2, 0.1, 0.3], "forearm.L": [-0.9, 0, 0], "upperarm.R": [-1.9, 0, -0.2], "forearm.R": [-1.2, 0, 0], head: [0.2, -0.2, 0] } },
    { t: 0.28, e: "io", root: [0.4, -0.3, 0.35], feet: [1.6, 0.4, 1.6, -1.6], b: { spine: [-0.32, 0.22, 0], chest: [-0.42, 0.28, 0], "upperarm.L": [-3.2, 0.1, 0.15], "forearm.L": [-1.0, 0, 0], "upperarm.R": [-2.9, 0, 0.05], "forearm.R": [-1.1, 0, 0], head: [0.4, -0.2, 0] } },
    { t: 0.40, e: "out", root: [-3.4, 0.66, -0.15], feet: [1.6, 4.2, 1.8, -3.6], b: { spine: [0.42, -0.1, 0], chest: [0.42, -0.15, 0], "upperarm.L": [-0.7, 0, -0.1], "forearm.L": [-0.05, 0, 0], "upperarm.R": [-0.7, 0, 0.25], "forearm.R": [-0.5, 0, 0], head: [-0.6, 0.2, 0] } },
    { t: 0.95, e: "io", root: [-3.0, 0.55, -0.15], feet: [1.6, 4.0, 1.8, -3.4], b: { spine: [0.36, -0.1, 0], chest: [0.36, -0.15, 0], "upperarm.L": [-0.5, 0, -0.1], "forearm.L": [-0.2, 0, 0], "upperarm.R": [-0.5, 0, 0.2], "forearm.R": [-0.7, 0, 0], head: [-0.5, 0.2, 0] } },
  ] },
  // 收刀跪地（打倒首领之后才用）：右膝砸地、左拳撑住水面、右手的枪甩向身后 → 定住 → 抬头 → 起身。feet 后四位 = 左脚[高,俯] 右脚[高,俯]
  land: { dur: 3.0, keys: [
    { t: 0.0, e: "io", root: [-3.4, 0.3, 0.25], feet: [1.6, 2.4, 3.4, -2.4, 0, 0, 0.4, 0.4], b: { spine: [0.22, -0.2, -0.12], chest: [0.2, -0.26, -0.1], neck: [0.15, 0, 0], head: [0.2, 0, 0], "clav.L": [0.1, 0, -0.2], "upperarm.L": [-0.9, 0.05, 0.12], "forearm.L": [-0.15, 0, 0], "upperarm.R": [0.7, 0, -1.0], "forearm.R": [-0.25, 0, 0], "hand.R": [-0.9, 0, 0] } },
    { t: 0.12, e: "out", root: [-6.3, 0.38, 0.5], feet: [1.4, 3.4, 5.6, -2.4, 0, 0, 0.3, 0.25], b: { spine: [0.22, -0.2, -0.12], chest: [0.2, -0.26, -0.1], neck: [0.15, 0, 0], head: [0.42, 0.15, 0], "clav.L": [0.1, 0, -0.2], "upperarm.L": [-0.9, 0.05, 0.12], "forearm.L": [-0.15, 0, 0], "upperarm.R": [0.85, 0.1, -1.3], "forearm.R": [-0.25, 0, 0], "hand.R": [-0.9, 0, 0] } },
    { t: 1.05, e: "io", root: [-6.0, 0.34, 0.48], feet: [1.4, 3.4, 5.6, -2.4, 0, 0, 0.3, 0.25], b: { spine: [0.19, -0.2, -0.12], chest: [0.17, -0.26, -0.1], neck: [0.15, 0, 0], head: [0.38, 0.15, 0], "clav.L": [0.1, 0, -0.2], "upperarm.L": [-0.9, 0.05, 0.12], "forearm.L": [-0.15, 0, 0], "upperarm.R": [0.75, 0.1, -1.2], "forearm.R": [-0.35, 0, 0], "hand.R": [-0.9, 0, 0] } },
    { t: 1.42, e: "back", root: [-5.9, 0.28, 0.45], feet: [1.4, 3.4, 5.6, -2.4, 0, 0, 0.3, 0.25], b: { spine: [0.12, -0.14, -0.1], chest: [0.06, -0.18, -0.08], neck: [-0.3, 0, 0], head: [-0.5, -0.05, 0], "clav.L": [0.1, 0, -0.2], "upperarm.L": [-0.8, 0.05, 0.12], "forearm.L": [-0.25, 0, 0], "upperarm.R": [0.7, 0.1, -1.1], "forearm.R": [-0.35, 0, 0], "hand.R": [-0.9, 0, 0] } },
    { t: 2.2, e: "io", root: [-2.8, 0.18, 0.22], feet: [1.5, 2.4, 3.0, -2.4, 0, 0, 0.3, 0.3], b: { spine: [0.1, -0.05, 0], chest: [0.04, -0.05, 0], neck: [-0.1, 0, 0], head: [-0.15, 0, 0], "upperarm.L": [-0.2, 0, 0.4], "forearm.L": [-0.6, 0, 0], "upperarm.R": [0.4, 0, -0.6], "forearm.R": [-0.5, 0, 0], "hand.R": [0, 0, 0] } },
    { t: 3.0, e: "io", root: [-0.3, 0.02, 0.05], feet: [0.7, 0.8, 0.85, -0.8, 0, 0, 0, 0], b: { spine: [0, 0, 0], chest: [-0.05, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], "upperarm.L": [0.1, 0, 0.25], "forearm.L": [-0.3, 0, 0], "upperarm.R": [0.1, 0, -0.25], "forearm.R": [-0.4, 0, 0], "hand.R": [0.32, 0, 0] } },
  ] },
  // 空降触水：双脚一前一后踩实、沉腰滑行、双臂张开稳住 → 起身举枪进入战斗架势（单膝跪地只留给打倒首领之后）
  touch: { dur: 1.75, keys: [
    { t: 0.0, e: "io", root: [-2.2, 0.05, 0.3], feet: [1.7, 1.8, 1.9, -2.0, 0, 0, 0, 0], b: { spine: [0.1, -0.1, 0], chest: [0.06, -0.12, 0], head: [-0.1, 0.1, 0], "upperarm.L": [-0.1, 0, 0.9], "forearm.L": [-0.4, 0, 0], "upperarm.R": [0.5, 0, -0.9], "forearm.R": [-0.4, 0, 0], "hand.R": [0, 0, 0] } },
    { t: 0.12, e: "out", root: [-4.3, 0.42, 0.55], feet: [2.0, 3.1, 2.2, -3.0, 0, 0, 0.1, 0.12], b: { spine: [0.2, -0.2, 0], chest: [0.14, -0.24, 0], head: [-0.5, 0.3, 0], "upperarm.L": [-0.55, 0.1, 1.05], "forearm.L": [-0.35, 0, 0], "upperarm.R": [0.85, 0, -1.15], "forearm.R": [-0.45, 0, 0], "hand.R": [-0.2, 0, 0] } },
    { t: 0.72, e: "io", root: [-3.7, 0.34, 0.5], feet: [2.0, 2.9, 2.2, -2.8, 0, 0, 0.1, 0.12], b: { spine: [0.16, -0.18, 0], chest: [0.1, -0.22, 0], head: [-0.45, 0.28, 0], "upperarm.L": [-0.5, 0.1, 0.9], "forearm.L": [-0.5, 0, 0], "upperarm.R": [0.7, 0, -1.0], "forearm.R": [-0.5, 0, 0], "hand.R": [-0.1, 0, 0] } },
    { t: 1.12, e: "back", root: [-1.6, 0.1, 0.4], feet: [1.6, 2.2, 1.8, -2.1, 0, 0, 0.05, 0.08], b: { spine: [0.04, -0.12, 0], chest: [0.0, -0.18, 0], head: [-0.05, 0.25, 0], "upperarm.L": [-0.5, 0, 0.3], "forearm.L": [-1.0, 0, 0], "upperarm.R": [-1.05, 0.1, -0.15], "forearm.R": [-0.5, 0, 0], "hand.R": [0, 0, 0] } },
    { t: 1.75, e: "io", root: [-0.7, 0.04, 0.2], feet: [1.0, 1.4, 1.2, -1.2, 0, 0, 0, 0], b: { spine: [0.02, -0.04, 0], chest: [-0.03, -0.06, 0], head: [0, 0.08, 0], "upperarm.L": [-0.15, 0, 0.25], "forearm.L": [-0.6, 0, 0], "upperarm.R": [-0.35, 0, -0.22], "forearm.R": [-0.6, 0, 0], "hand.R": [0.2, 0, 0] } },
  ] },
  tide: { dur: 3.0, keys: [ // 潮涌（澜）：沉身蓄力 → 展翼列阵 → 右手一指，齐射 → 左手举过头顶 → 挥下，巨枪落地
    { t: 0.0, e: "io", root: [-1.2, 0.25, 0], feet: [1.3, 0.8, 1.3, -1.0], b: { spine: [0.35, 0, 0], chest: [0.35, 0, 0], head: [0.5, 0, 0], "upperarm.L": [-0.5, 0, -0.25], "forearm.L": [-1.5, 0, 0], "upperarm.R": [-0.5, 0, 0.25], "forearm.R": [-1.5, 0, 0] } },
    { t: 0.42, e: "io", root: [-2.2, 0.32, 0], feet: [1.5, 1.0, 1.5, -1.2], b: { spine: [0.45, 0, 0], chest: [0.4, 0, 0], head: [0.6, 0, 0], "upperarm.L": [-0.6, 0, -0.35], "forearm.L": [-1.7, 0, 0], "upperarm.R": [-0.6, 0, 0.35], "forearm.R": [-1.7, 0, 0] } },
    { t: 0.62, e: "out", root: [0.1, -0.16, 0], feet: [1.8, 0.9, 1.8, -0.9], b: { spine: [-0.2, 0, 0], chest: [-0.28, 0, 0], head: [-0.25, 0, 0], "upperarm.L": [0.25, 0, 1.05], "forearm.L": [-0.35, 0, 0], "upperarm.R": [0.25, 0, -1.05], "forearm.R": [-0.35, 0, 0] } },
    { t: 1.16, e: "io", root: [-0.1, -0.12, -0.2], feet: [1.8, 0.9, 1.8, -0.9], b: { spine: [-0.16, -0.12, 0], chest: [-0.22, -0.2, 0], head: [-0.12, 0.2, 0], "upperarm.L": [0.2, 0, 0.95], "forearm.L": [-0.45, 0, 0], "upperarm.R": [-0.2, 0, -1.2], "forearm.R": [-1.1, 0, 0] } },
    { t: 1.32, e: "out", root: [-1.2, 0.16, 0.3], feet: [1.8, 2.0, 1.9, -1.8], b: { spine: [0.1, 0.16, 0], chest: [0.08, 0.26, 0], head: [-0.05, -0.3, 0], "upperarm.L": [0.4, 0, 0.8], "forearm.L": [-0.6, 0, 0], "upperarm.R": [-1.5, 0.05, -0.1], "forearm.R": [-0.06, 0, 0] } },
    { t: 1.84, e: "io", root: [-1.2, 0.14, 0.3], feet: [1.8, 2.0, 1.9, -1.8], b: { spine: [0.08, 0.14, 0], chest: [0.06, 0.24, 0], head: [-0.05, -0.28, 0], "upperarm.L": [0.4, 0, 0.8], "forearm.L": [-0.6, 0, 0], "upperarm.R": [-1.48, 0.05, -0.1], "forearm.R": [-0.08, 0, 0] } },
    { t: 2.1, e: "io", root: [-0.2, -0.16, -0.1], feet: [1.8, 1.4, 1.9, -1.4], b: { spine: [-0.18, 0, 0], chest: [-0.24, 0, 0], head: [-0.2, 0, 0], "upperarm.L": [-2.95, 0, 0.3], "forearm.L": [-0.2, 0, 0], "upperarm.R": [0.3, 0, -0.7], "forearm.R": [-0.5, 0, 0] } },
    { t: 2.34, e: "out", root: [-2.4, 0.34, -0.2], feet: [1.8, 2.6, 1.9, -2.4], b: { spine: [0.26, -0.1, 0], chest: [0.24, -0.15, 0], head: [-0.3, 0.1, 0], "upperarm.L": [-0.95, 0, 0.25], "forearm.L": [-0.08, 0, 0], "upperarm.R": [0.6, 0, -0.8], "forearm.R": [-0.5, 0, 0] } },
    { t: 3.0, e: "io", root: [-1.4, 0.16, 0], feet: [1.7, 1.8, 1.8, -1.6], b: { spine: [0.1, 0, 0], chest: [0.08, 0, 0], head: [-0.1, 0, 0], "upperarm.L": [-0.4, 0, 0.35], "forearm.L": [-0.5, 0, 0], "upperarm.R": [0.2, 0, -0.5], "forearm.R": [-0.6, 0, 0] } },
  ] },
};
/* 分支和追击的招式：穿刺、回旋两圈、跃起劈山、五连斩。steps = 到了这些时刻，同一个敌人可以再挨一下 */
const kf = (m, i, t, e = "io") => ({ ...MOVES[m].keys[i], t, e });
Object.assign(MOVES, {
  thrust: { dur: 0.66, hit: [0.12, 0.32], cancel: 0.46, lunge: [0.08, 0.28], keys: [
    { t: 0.0, e: "io", root: [-1.8, 0.4, -0.9], feet: [1.0, 1.6, 1.2, -2.6], b: { spine: [0.2, -0.5, 0], chest: [0.15, -0.8, 0], "upperarm.L": [0.55, -0.1, -0.35], "forearm.L": [-1.9, 0, 0], "upperarm.R": [-0.9, 0, 0.1], "forearm.R": [-0.6, 0, 0], head: [-0.2, 1.1, 0] } },
    { t: 0.10, e: "io", root: [-2.4, 0.5, -1.0], feet: [0.9, 1.2, 1.1, -3.0], b: { spine: [0.25, -0.55, 0], chest: [0.2, -0.9, 0], "upperarm.L": [0.7, -0.1, -0.4], "forearm.L": [-2.1, 0, 0], "upperarm.R": [-1.1, 0, 0.1], "forearm.R": [-0.4, 0, 0], head: [-0.3, 1.2, 0] } },
    { t: 0.20, e: "out", root: [-3.0, 0.62, 0.9], feet: [1.3, 4.6, 1.5, -4.0], b: { spine: [0.25, 0.5, 0], chest: [0.15, 0.8, 0], "upperarm.L": [-1.62, 0.1, 0.1], "forearm.L": [0, 0, 0], "upperarm.R": [1.0, 0, -0.5], "forearm.R": [-0.3, 0, 0], head: [-0.4, -1.0, 0] } },
    { t: 0.44, e: "io", root: [-2.9, 0.56, 0.9], feet: [1.3, 4.4, 1.5, -3.8], b: { spine: [0.22, 0.46, 0], chest: [0.12, 0.75, 0], "upperarm.L": [-1.55, 0.1, 0.15], "forearm.L": [-0.05, 0, 0], "upperarm.R": [0.9, 0, -0.5], "forearm.R": [-0.4, 0, 0], head: [-0.35, -0.95, 0] } },
    { t: 0.66, e: "io", root: [-1.4, 0.25, 0.4], feet: [1.3, 2.4, 1.5, -2.4], b: { spine: [0.1, 0.25, 0], chest: [0.08, 0.35, 0], "upperarm.L": [-0.9, 0.2, 0.5], "forearm.L": [-0.5, 0, 0], "upperarm.R": [0.5, 0, -0.5], "forearm.R": [-0.6, 0, 0], head: [0, -0.5, 0] } },
  ] },
  whirl: { dur: 1.12, hit: [0.20, 0.90], cancel: 0.94, lunge: [0.10, 0.30], spin: [0.14, 0.88], turns: 2, steps: [0.52], keys: [kf("slash3", 0, 0), kf("slash3", 1, 0.14), { ...MOVES.slash3.keys[2], t: 0.34, root: [-2.6, 0.34, 0.2] }, { ...MOVES.slash3.keys[2], t: 0.84, root: [-1.8, 0.2, 0.3] }, kf("slash3", 3, 1.12, "out")] },
  smash: { dur: 1.16, hit: [0.50, 0.74], cancel: 0.98, lunge: [0.34, 0.56], keys: [
    { t: 0.0, e: "io", root: [-3.2, 0.5, 0], feet: [1.3, 0.8, 1.3, -1.0], b: { spine: [0.35, 0, 0], chest: [0.3, 0, 0], "upperarm.L": [0.4, 0, -0.4], "forearm.L": [-0.9, 0, 0], "upperarm.R": [0.4, 0, 0.4], "forearm.R": [-0.9, 0, 0], head: [-0.4, 0, 0] } },
    { t: 0.18, e: "io", root: [0, -0.35, 0], b: { spine: [-0.35, 0, 0], chest: [-0.45, 0, 0], "upperarm.L": [-3.05, 0.1, -0.25], "forearm.L": [-0.9, 0, 0], "upperarm.R": [-2.9, -0.1, 0.3], "forearm.R": [-1.0, 0, 0], head: [0.35, 0, 0] } },
    { t: 0.44, e: "io", root: [0, -0.5, 0], b: { spine: [-0.45, 0, 0], chest: [-0.55, 0, 0], "upperarm.L": [-3.3, 0.1, -0.25], "forearm.L": [-1.1, 0, 0], "upperarm.R": [-3.1, -0.1, 0.3], "forearm.R": [-1.2, 0, 0], head: [0.4, 0, 0] } },
    { t: 0.58, e: "out", root: [-3.8, 0.85, 0], feet: [1.7, 3.2, 1.7, -2.6], b: { spine: [0.55, 0, 0], chest: [0.5, 0, 0], "upperarm.L": [-0.75, 0, -0.1], "forearm.L": [-0.05, 0, 0], "upperarm.R": [-0.6, 0, 0.15], "forearm.R": [-0.3, 0, 0], head: [-0.7, 0, 0] } },
    { t: 0.92, e: "io", root: [-3.5, 0.75, 0], feet: [1.7, 3.1, 1.7, -2.5], b: { spine: [0.5, 0, 0], chest: [0.45, 0, 0], "upperarm.L": [-0.6, 0, -0.1], "forearm.L": [-0.15, 0, 0], "upperarm.R": [-0.5, 0, 0.15], "forearm.R": [-0.4, 0, 0], head: [-0.6, 0, 0] } },
    { t: 1.16, e: "io", root: [-1.6, 0.3, 0], feet: [1.5, 1.8, 1.5, -1.8], b: { spine: [0.2, 0, 0], chest: [0.15, 0, 0], "upperarm.L": [-0.4, 0, -0.2], "forearm.L": [-0.5, 0, 0], "upperarm.R": [0.1, 0, 0.2], "forearm.R": [-0.7, 0, 0], head: [-0.2, 0, 0] } },
  ] },
  flurry: { dur: 1.06, hit: [0.07, 0.88], cancel: 0.90, lunge: [0.04, 0.18], steps: [0.22, 0.38, 0.53, 0.68], keys: [kf("slash1", 1, 0), kf("slash1", 2, 0.13, "out"), kf("slash2", 1, 0.20), kf("slash2", 2, 0.30, "out"), kf("slash1", 1, 0.37), kf("slash1", 2, 0.46, "out"), kf("slash2", 1, 0.53), kf("slash2", 2, 0.62, "out"), kf("slash3", 1, 0.70), kf("slash3", 2, 0.82, "out"), kf("slash3", 3, 1.06)] },
});

// 起手姿势沿用上一段：把第一帧的权重交给弹簧去追

/** 阻尼弹簧的精确解：不管一帧多长都不会发散（低帧率手机上必须如此） */
const SP = [0, 0];
function spring(x, v, to, w, z, dt) {
  const d = x - to;
  if (z >= 0.999) { const e = Math.exp(-w * dt), c = v + w * d; SP[0] = to + (d + c * dt) * e; SP[1] = (v - w * c * dt) * e; return SP; }
  const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), co = Math.cos(wd * dt), si = Math.sin(wd * dt) / wd;
  SP[0] = to + e * (d * co + (v + z * w * d) * si); SP[1] = e * (v * co - (z * w * v + w * w * d) * si); return SP;
}

/** 机库里的站姿：重心压在右腿，左脚跨开；右手斜提着枪，左手空着握拳，头偏向枪口那边。[x, y, z] */
export const SHOW = { L: [3.0, -0.3], R: [1.3, 1.4], dy: -0.75, pitch: 0.02, roll: -0.05, yaw: 0.02,
  b: { spine: [0.02, 0.08, 0.05], chest: [0.05, 0.16, 0.06], neck: [0.05, -0.2, 0], head: [0.14, -0.34, -0.06], "clav.R": [0, 0, 0.05], "upperarm.R": [0.05, 0.2, -0.62], "forearm.R": [-0.45, 0, 0.1], "hand.R": [-0.18, -0.5, 0], "upperarm.L": [0.18, 0, 0.44], "forearm.L": [-0.5, 0, -0.18], "hand.L": [0.05, 0, 0], "f1.L": [-1.25, 0, 0], "f2.L": [-1.35, 0, 0] } };
export function createAnimator(rig) {
  const B = rig.bones, names = Object.keys(B);
  // 腿长从模型骨骼里量，机体身材不同也能踩稳
  let HIP = HIP0, ANK = ANK0, L1 = L10, L2 = L20, R1 = R10, R2 = R20; if (rig.rest && rig.rest["thigh.L"] && rig.rest["shin.L"] && rig.rest["foot.L"]) { const h = rig.rest["thigh.L"], k = rig.rest["shin.L"], a = rig.rest["foot.L"]; HIP = [h.x, h.y, h.z]; ANK = [a.x, a.y, a.z]; L1 = Math.hypot(h.y - k.y, k.z - h.z); L2 = Math.hypot(k.y - a.y, a.z - k.z); R1 = Math.atan2(h.z - k.z, h.y - k.y); R2 = Math.atan2(k.z - a.z, k.y - a.y); }
  const T = {}, X = {}, Vv = {}; for (const n of names) { T[n] = [0, 0, 0]; X[n] = [0, 0, 0]; Vv[n] = [0, 0, 0]; }
  const F = {}; for (const n of names) F[n] = /thigh|shin|foot|toe/.test(n) ? [9, 1] : /wing|w[123]/.test(n) ? [2.2, 0.55] : /skirt/.test(n) ? [2.6, 0.35] : /head|neck/.test(n) ? [3.2, 0.85] : /upperarm|clav/.test(n) ? [3.8, 0.72] : /forearm|hand/.test(n) ? [4.6, 0.7] : /pauldron|shield|calf/.test(n) ? [3.4, 0.4] : [3.4, 0.75];
  const st = { phase: 0, dy: 0, vdy: 0, pitch: 0, vpitch: 0, roll: 0, vroll: 0, yaw: 0, vyaw: 0, feet: { L: { x: 0, z: 0, y: 0, p: 0 }, R: { x: 0, z: 0, y: 0, p: 0 } }, walk: 0, boost: 0, air: 0, aim: 0, spread: 0, power: 1, move: null, mt: 0, mw: 0, recoil: 0, vrec: 0, hitP: 0, hitR: 0, t: 0, ax: 0, az: 0, lvx: 0, lvz: 0, spin: 0, blade: 0, flap: 0, down: 0 };
  const cb = { step: null };
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const set = (n, x, y = 0, z = 0) => { const t = T[n]; t[0] = x; t[1] = y; t[2] = z; };
  const mix = (n, x, y, z, w) => { const t = T[n]; t[0] += (x - t[0]) * w; t[1] += (y - t[1]) * w; t[2] += (z - t[2]) * w; };
  const mixLR = (n, x, y, z, w) => { mix(n + ".L", x, y, z, w); mix(n + ".R", x, -y, -z, w); };

  /** 一条腿：脚踝目标（相对髋关节，身体坐标），返回关节角 */
  function leg(s, sx, f, drop, hp, hr) {
    let x = f.x, y = ANK[1] + f.y - (HIP[1] + drop), z = ANK[2] + f.z; // 相对髋
    const c = Math.cos(-hp), si = Math.sin(-hp), yy = y * c - z * si, zz = y * si + z * c; y = yy; z = zz;
    const la = Math.atan2(x + 0.41 * 0, -y) - hr * sx; y = -Math.hypot(y, x);
    const D = clamp(Math.hypot(y, z), 3.2, L1 + L2 - 0.03), phi = Math.atan2(-z, -y);
    const al = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), be = Math.acos(clamp((L2 * L2 + D * D - L1 * L1) / (2 * L2 * D), -1, 1));
    const th = phi - al - R1, sh = phi + be - R2;
    set("thigh" + s, th, 0, la * sx); set("shin" + s, sh - th, 0, 0); set("knee" + s, (sh - th) * 0.5, 0, 0); set("foot" + s, f.p - sh - hp, 0, -la * sx * 0.9); set("toe" + s, Math.max(0, -Math.min(0, -f.p)) * -0.7, 0, 0);
  }

  function sampleMove(m, t) {
    const K = m.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], k = EASE[b.e](clamp((t - a.t) / (b.t - a.t), 0, 1)); return [a, b, k];
  }

  function update(dt, S) {
    dt = Math.min(dt, 0.05); st.t += dt; const t = st.t, P = st.power;
    const sp = Math.hypot(S.vx, S.vz), g = S.grounded ? 1 : 0, e = (cur, to, k) => cur + (to - cur) * (1 - Math.exp(-dt * k));
    st.air = e(st.air, 1 - g, g ? 14 : 7); st.boost = e(st.boost, S.boost && g ? 1 : 0, 7); st.walk = e(st.walk, g && !S.boost ? clamp(sp / 9, 0, 1) : 0, 8); st.aim = e(st.aim, S.aim ? 1 : 0, S.aim ? 16 : 5);
    st.spread = e(st.spread, S.spread ?? Math.max(st.boost * 0.55, st.air * 0.8), 5); st.blade = e(st.blade, S.blade ? 1 : 0, S.blade ? 26 : 8); st.down = e(st.down, S.down || 0, 6);
    const ax = (S.vx - st.lvx) / Math.max(dt, 0.004), az = (S.vz - st.lvz) / Math.max(dt, 0.004); st.lvx = S.vx; st.lvz = S.vz; st.ax = e(st.ax, clamp(ax, -120, 120), 8); st.az = e(st.az, clamp(az, -120, 120), 8);

    // —— 步态 ——
    const T0 = lerp(1.32, 1.0, clamp(sp / 15, 0, 1)), old = st.phase; if (st.walk > 0.02) st.phase = (st.phase + (dt / T0) * clamp(sp / 4, 0.25, 1)) % 1; else st.phase = e(st.phase, st.phase > 0.5 ? 1 : 0.0, 3) % 1;
    const ph = st.phase, W = st.walk, dirx = sp > 0.2 ? S.vx / sp : 0, dirz = sp > 0.2 ? S.vz / sp : 1, stance = 0.6, half = clamp(sp, 0, 15) * T0 * stance * 0.5;
    const cross = (p) => (old <= ph ? old < p && ph >= p : old < p || ph >= p);
    if (W > 0.35 && g) { if (cross(0.02)) { st.vdy -= 4.2 * W; cb.step && cb.step("L", W); } if (cross(0.52)) { st.vdy -= 4.2 * W; cb.step && cb.step("R", W); } }
    const foot = (p) => { // p=0 落地；0..stance 踩地向后；之后抬脚向前
      p = (p + 1) % 1; if (p < stance) { const k = p / stance; return [half * (1 - 2 * k), k > 0.72 ? sm((k - 0.72) / 0.28) * 0.9 : 0, k < 0.12 ? -0.22 * (1 - k / 0.12) : k > 0.7 ? sm((k - 0.7) / 0.3) * 0.5 : 0]; }
      const k = (p - stance) / (1 - stance); return [half * (-1 + 2 * sm(k)), 0.9 * (1 - k) * (1 - k) + Math.sin(k * PI) * 2.0, lerp(0.5, -0.24, sm(clamp(k * 1.25, 0, 1)))];
    };
    const fl = foot(ph - 0.02), fr = foot(ph - 0.52), Ft = {};
    const HT = !!rig.hold && rig.hold.mode === "two", pz = (st.pz = e(st.pz || 0, S.show && !st.move ? 1 : 0, S.show ? 5 : 30)), idleL = [lerp(0.55, SHOW.L[0], pz), lerp(1.35, SHOW.L[1], pz), 0], idleR = [lerp(1.0, SHOW.R[0], pz), lerp(-0.85, SHOW.R[1], pz), 0];
    /* 架势：端起枪就沉腰、跨步、一脚在前，重心一直在两腿之间挪，不会直挺挺站着打。双手重炮的两台蹲得更低更宽 */
    if (HT) { idleL[0] = lerp(idleL[0], 3.3, pz); idleL[1] = lerp(idleL[1], 1.0, pz); idleR[0] = lerp(idleR[0], 2.0, pz); idleR[1] = lerp(idleR[1], -1.2, pz); }
    const bt = (st.bt = e(st.bt || 0, g && !st.move ? Math.max(S.stance || 0, st.aim * 0.85) * (1 - W) * (1 - st.boost) : 0, 7)) * (1 - pz), shf = Math.sin(t * 1.15), BT = HT ? [2.3, 2.3, 2.5, -2.6, -2.15] : [1.7, 2.7, 2.1, -3.0, -1.8];
    idleL[0] = lerp(idleL[0], BT[0], bt); idleL[1] = lerp(idleL[1], BT[1], bt); idleR[0] = lerp(idleR[0], BT[2], bt); idleR[1] = lerp(idleR[1], BT[3], bt); idleR[2] = lerp(0, 0.3, bt);
    for (const [s, w, id, bz, bx, bp] of [["L", fl, idleL, 2.7, 0.55, 0], ["R", fr, idleR, -3.1, 0.9, 0.42]]) {
      const sx = s === "L" ? 1 : -1; let x = lerp(id[0], 0.05, W) + dirx * w[0] * W * sx, z = lerp(id[1], 0, W) + dirz * w[0] * W, y = w[1] * W, p = w[2] * W * (dirz >= -0.2 ? 1 : -0.6) + id[2] * (1 - W);
      const sk = Math.sin(t * 2.1 + (s === "L" ? 0 : 1.7)) * 0.25; x = lerp(x, bx + sk * 0.3, st.boost); z = lerp(z, bz + sk, st.boost); y = lerp(y, s === "R" ? 0.55 : 0, st.boost); p = lerp(p, bp, st.boost);
      Ft[s] = { x, y, z, p };
    }
    // —— 身体 ——
    const br = Math.sin(t * 1.5) * P, bob = -Math.cos(ph * 4 * PI) * 0.28 * W;
    let dy = lerp(-0.22, -0.95, W) + bob + br * 0.05, pitch = lerp(0.02, 0.10, W) * dirz, roll = Math.sin(ph * 2 * PI) * 0.035 * W, yaw = Math.sin(ph * 2 * PI) * 0.10 * W * dirz;
    dy = lerp(dy, -2.15, st.boost); pitch = lerp(pitch, 0.34 * (dirz > -0.2 ? 1 : -0.5), st.boost); roll = lerp(roll, -dirx * 0.26 - clamp(st.ax * 0.0022, -0.2, 0.2), st.boost);
    pitch = lerp(pitch, clamp(S.vz * 0.010, -0.35, 0.5) - clamp(S.vy * 0.006, -0.12, 0.15), st.air); roll = lerp(roll, -clamp(S.vx * 0.010, -0.4, 0.4), st.air); dy = lerp(dy, 0, st.air); st.dv = e(st.dv || 0, S.dive === 1 ? 1 : 0, 6); st.flr = e(st.flr || 0, S.dive === 2 ? 1 : 0, 9); pitch = lerp(pitch, 1.05, st.dv * st.air); pitch = lerp(pitch, -0.12, st.flr * st.air);
    pitch += clamp(st.az * 0.0016, -0.16, 0.16); dy = lerp(dy, -4.6, st.down); pitch = lerp(pitch, 0.3, st.down);
    st.crouch = e(st.crouch || 0, S.crouch || 0, 6); dy = lerp(dy, -3.3, st.crouch); pitch = lerp(pitch, 0.42, st.crouch);
    if (bt > 0.01) { dy = lerp(dy, BT[4] + shf * 0.14 + br * 0.05, bt); pitch += 0.10 * bt; roll += (HT ? 0.02 : 0.045) * shf * bt; yaw += 0.05 * Math.sin(t * 0.8 + 1) * bt; }
    const tw = S.twist || 0, pt = S.pitch || 0; // 上半身瞄准
    for (const n of names) set(n, 0);
    const sway = Math.sin(ph * 2 * PI) * W;
    set("spine", 0.03 - pitch * 0.35 * st.boost + br * 0.012, tw * 0.45 - yaw * 0.9, -roll * 0.4); set("chest", 0.02 + br * 0.018 - pitch * 0.25 * st.boost, tw * 0.55 - yaw * 0.9, -roll * 0.4); set("neck", -pitch * 0.4, 0, 0); set("head", -pt * 0.55 - pitch * 0.3 + (1 - P) * 0.5, yaw * 0.5, -roll * 0.3);
    const cool = (1 - W) * (1 - st.boost) * (1 - st.air) * (1 - st.aim) * P; if (cool > 0.01) { mix("spine", -0.05, 0.10 + tw * 0.45, 0.03, cool); mix("chest", -0.07, 0.10 + tw * 0.55, 0.03, cool); mix("head", 0.13 - pt * 0.55, -0.16, -0.05, cool); roll -= 0.03 * cool; yaw -= 0.1 * cool; }
    const armS = sway * 0.42 * dirz;
    set("upperarm.L", 0.05 - armS * -1, 0, 0.13 + br * 0.012); set("forearm.L", -0.22 - Math.max(0, armS) * 0.5 - W * 0.12); set("upperarm.R", 0.02 - armS, 0, -0.13 - br * 0.012); set("forearm.R", -0.34 - W * 0.1); set("hand.R", 0.32 + W * 0.1); // 枪口略朝下
    if (cool > 0.01) { mix("upperarm.L", 0.12, 0, 0.27 + br * 0.012, cool); mix("forearm.L", -0.38, 0, -0.10, cool); mix("upperarm.R", 0.10, 0, -0.24 - br * 0.012, cool); }
    for (const s of [".L", ".R"]) { set("f1" + s, s === ".L" ? -0.25 : 0); set("f2" + s, s === ".L" ? -0.35 : 0); }
    // 滑行 / 腾空的手臂
    mixLR("upperarm", 0.55, 0, 0.42, st.boost); mixLR("forearm", -0.55, 0, 0, st.boost);
    mixLR("upperarm", 0.25, 0, 0.62, st.air); mixLR("forearm", -0.6, 0, 0, st.air); if (st.dv > 0.01) { const a = st.dv * st.air; mix("upperarm.L", 0.75, 0, 0.75, a); mix("forearm.L", -0.45, 0, 0, a); mix("upperarm.R", 0.95, 0, -0.85, a); mix("forearm.R", -0.3, 0, 0, a); mix("spine", 0.22, 0.1, 0, a); mix("chest", 0.18, 0.12, 0, a); mix("head", -0.85, 0, 0, a); } if (st.flr > 0.01) { const a = st.flr * st.air; mixLR("upperarm", 0.15, 0, 1.0, a); mixLR("forearm", -0.45, 0, 0, a); mix("spine", 0.08, 0, 0, a); mix("chest", 0.05, 0, 0, a); mix("head", 0.35, 0, 0, a); }
    // 持枪
    if (st.aim > 0.01) { const a = st.aim; mix("upperarm.R", -1.12 - pt * 0.8, 0.10, -0.10, a); mix("forearm.R", -0.52, 0, 0.0, a); mix("upperarm.L", -0.55, 0, 0.12, a * (1 - st.boost * 0.4)); mix("forearm.L", -1.15, 0, 0, a * (1 - st.boost * 0.4)); mix("clav.R", 0, 0.12, 0, a); }
    // 持法（见 firepower.js）：双枪 = 两臂一起举；双手端 = 侧身，左肩在前，两只手都在枪上
    const H = rig.hold, two = !!H && H.mode === "two", dual = !!H && H.mode === "dual", busy = S.blade || S.guard || st.move; st.hw = e(st.hw || 0, two && !busy ? 1 : 0, two && !busy ? 11 : 26);
    if (dual) { const a = st.aim, b = (1 - a) * (1 - st.blade); mix("hand.R", -0.42 - st.boost * 0.35, 0, 0, b); mix("hand.L", -0.42 - st.boost * 0.35, 0, 0, b); mix("forearm.L", -0.42 - W * 0.1, 0, 0, b * (1 - st.boost) * (1 - st.air)); if (a > 0.01) { mix("upperarm.R", -0.95 - pt * 0.8, 0.12, -0.56, a); mix("forearm.R", -0.74, 0, 0, a); mix("upperarm.L", -0.95 - pt * 0.8, -0.12, 0.56, a); mix("forearm.L", -0.74, 0, 0, a); mix("clav.L", 0, -0.12, 0, a); } }
    if (dual && cool > 0.01) { const a = cool * (1 - pz); mix("upperarm.L", -0.28 + br * 0.02, 0, 0.34, a); mix("forearm.L", -0.98 + br * 0.03, 0, -0.16, a); mix("hand.L", -0.1, 0, 0, a); mix("upperarm.R", 0.2, 0, -0.36, a); mix("forearm.R", -0.3, 0, 0.06, a); mix("chest", 0.02, -0.12 + tw * 0.55, 0.04, a); mix("head", 0.02 - pt * 0.55, 0.06, -0.02, a); }
    if (pz > 0.01 && dual) { const k = Math.sin(t * 0.9), q = Math.sin(t * 0.37 + 1); dy = lerp(dy, SHOW.dy + br * 0.06, pz); pitch = lerp(pitch, SHOW.pitch, pz); roll = lerp(roll, SHOW.roll + q * 0.004, pz); yaw = lerp(yaw, SHOW.yaw + q * 0.015, pz); for (const n in SHOW.b) { const b = SHOW.b[n]; mix(n, b[0], b[1], b[2], pz); } T.chest[0] += br * 0.014 * pz; T.head[1] += q * 0.05 * pz; T["upperarm.R"][0] += k * 0.012 * pz; T["forearm.L"][0] -= k * 0.02 * pz; } if (dual && H.left) H.left.visible = pz < 0.5;
    if (pz > 0.01 && two) { const q = Math.sin(t * 0.6); dy = lerp(dy, -1.35 + br * 0.07, pz); roll = lerp(roll, -0.05 + q * 0.008, pz); yaw = lerp(yaw, 0.10 + q * 0.02, pz); mix("spine", 0.04 + br * 0.012, 0.10, 0.05, pz); mix("chest", 0.05 + br * 0.018, 0.16, 0.05, pz); T.head[1] += q * 0.05 * pz; mix("upperarm.L", 0.16, 0, 0.30 + br * 0.01, pz); mix("forearm.L", -0.34, 0, -0.10, pz); mix("f1.L", -1.2, 0, 0, pz); mix("f2.L", -1.3, 0, 0, pz); mix("head", 0.10, -0.22, -0.04, pz); } /* 机库里：左手放开主炮垂在身侧，盾不挡胸口和头 */
    if (st.hw > 0.01) { const a = st.hw, y = (H.yaw || 0.6) * (1 - 0.92 * pz); T.spine[1] -= y * 0.4 * a; T.chest[1] -= y * 0.6 * a; T.neck[1] += y * 0.35 * a; T.head[1] += y * 0.55 * a; mix("clav.L", 0, -0.14, 0, a); dy -= (0.35 + 0.75 * st.aim) * a * (1 - st.air) * (1 - W * 0.6); }
    if (bt > 0.01) { T.spine[0] -= 0.03 * bt; T.chest[0] -= 0.06 * bt; T.spine[2] -= 0.03 * shf * bt; T.chest[1] += (HT ? 0.03 : 0.05) * Math.sin(t * 1.15 + 0.6) * bt; T.head[0] -= 0.05 * bt; T.head[2] += 0.02 * shf * bt; }
    // 举盾：左臂横在身前，沉腰
    st.guard = e(st.guard || 0, S.guard ? 1 : 0, S.guard ? 26 : 10); if (st.guard > 0.01) { const a = st.guard; mix("upperarm.L", -1.25, 0.45, -0.25, a); mix("forearm.L", -1.35, 0, 0, a); mix("chest", 0.12, -0.35, 0, a); mix("head", 0, 0.3, 0, a); dy -= 0.9 * a * (1 - st.air); }
    // 缓冲：从高处落地时一脚在前一脚在后深蹲下去，左手探向地面，右臂向后甩，再顺势弹起来
    st.lndT = (st.lndT ?? 9) + dt; const lw = (st.lnd || 0) * (st.lndT < 0.12 ? st.lndT / 0.12 : Math.max(0, 1 - Math.pow((st.lndT - 0.12) / (0.35 + 0.35 * (st.lnd || 0)), 1.6))) * (1 - st.boost * 0.75) * (st.move ? 0 : 1);
    if (lw > 0.01) { dy -= 3.7 * lw; pitch += 0.42 * lw; roll += 0.05 * lw; mix("spine", 0.25, -0.12, 0, lw); mix("chest", 0.22, -0.2, 0, lw * (1 - st.aim)); mix("head", -0.55, 0.15, 0, lw * (1 - st.aim)); mix("upperarm.L", -0.8, 0.1, 0.25, lw); mix("forearm.L", -0.35, 0, 0, lw); mix("upperarm.R", 0.8, 0, -0.75, lw * (1 - st.aim)); mix("forearm.R", -0.5, 0, 0, lw * (1 - st.aim)); const L = Ft.L, Q = Ft.R; L.x = lerp(L.x, 1.1, lw); L.z = lerp(L.z, 2.7, lw); L.y = lerp(L.y, 0, lw); L.p = lerp(L.p, 0, lw); Q.x = lerp(Q.x, 1.0, lw); Q.z = lerp(Q.z, -3.2, lw); Q.y = lerp(Q.y, 0.55, lw); Q.p = lerp(Q.p, 0.65, lw); }
    // 腾空的腿
    const legAir = st.air;
    let rootYaw = yaw, spin = 0;
    // —— 近战 / 必杀关键帧 ——
    st.mw = e(st.mw, st.move ? 1 : 0, st.move ? 30 : 7);
    if (st.move) {
      st.mt += dt * (S.moveRate ?? 1); const m = MOVES[st.move], [a, b, k] = sampleMove(m, st.mt), w = Math.min(1, st.mw * 1.15);
      for (const n in b.b) { const p = a.b[n] || b.b[n], r = b.b[n]; mix(n, lerp(p[0], r[0], k), lerp(p[1], r[1], k), lerp(p[2], r[2], k), w); }
      dy = lerp(dy, lerp(a.root[0], b.root[0], k), w * (1 - st.air)); pitch = lerp(pitch, lerp(a.root[1], b.root[1], k), w); rootYaw = lerp(rootYaw, lerp(a.root[2], b.root[2], k) * 0.45, w);
      if (b.feet && a.feet) for (const [s, i] of [["L", 0], ["R", 2]]) { const f = Ft[s]; f.x = lerp(f.x, lerp(a.feet[i], b.feet[i], k) - 0.4, w); f.z = lerp(f.z, lerp(a.feet[i + 1], b.feet[i + 1], k), w); const F8 = b.feet.length > 4, c = i + 4, A8 = a.feet.length > 4 ? a.feet : b.feet; f.y = lerp(f.y, F8 ? lerp(A8[c], b.feet[c], k) : s === "R" ? 0.35 : 0, w); f.p = lerp(f.p, F8 ? lerp(A8[c + 1], b.feet[c + 1], k) : s === "R" ? 0.3 : 0, w); }
      if (m.spin) { const u = clamp((st.mt - m.spin[0]) / (m.spin[1] - m.spin[0]), 0, 1); spin = sm(u) * PI * 2 * (m.turns || 1); }
      if (st.mt >= m.dur) { st.move = null; }
    }
    st.spin = spin;
    // 弹簧身体（落地下沉、受击后仰）
    const spr = (x, vv, to, f, z) => spring(x, vv, to, 2 * PI * f, z, dt), fast = st.move ? 6.5 : 2.6;
    [st.dy, st.vdy] = spr(st.dy, st.vdy, dy, fast, 0.62); [st.pitch, st.vpitch] = spr(st.pitch, st.vpitch, pitch, fast, 0.7); [st.roll, st.vroll] = spr(st.roll, st.vroll, roll, 2.4, 0.7); [st.yaw, st.vyaw] = spr(st.yaw, st.vyaw, rootYaw, st.move ? 7 : 3, 0.8); [st.recoil, st.vrec] = spr(st.recoil, st.vrec, 0, 5.5, 0.55);
    st.dy = clamp(st.dy, -6.3, 1.2);
    // 腿
    const D = st.dy * (1 - legAir);
    for (const s of ["L", "R"]) leg("." + s, s === "L" ? 1 : -1, Ft[s], D, st.pitch, st.roll);
    if (legAir > 0.01) {
      const fall = clamp(-S.vy / 30, 0, 1), up = clamp(S.vy / 25, 0, 1), sw = Math.sin(t * 1.7) * 0.05;
      const dv = st.dv || 0, fr_ = st.flr || 0, pp = st.pitch * 0.5; // dv：头朝下俯冲，双腿并拢拖在身后；fr_：收势，双腿前伸、膝盖微屈，两脚一起迎水
      const A = [["L", lerp(lerp(-0.55 + up * 0.35 - fall * 0.25, 0.10 + pp, dv), -0.62 + pp, fr_), lerp(lerp(0.85 - up * 0.5, 0.20, dv), 0.80, fr_), lerp(lerp(0.55, 1.15, dv), 0.30, fr_)], ["R", lerp(lerp(0.12 + up * 0.15 - fall * 0.45, 0.20 + pp, dv), -0.40 + pp, fr_), lerp(lerp(0.70 - up * 0.2 + fall * 0.3, 0.34, dv), 0.72, fr_), lerp(lerp(0.75, 1.2, dv), 0.35, fr_)]];
      for (const [s, a, b, c] of A) { const sx = s === "L" ? 1 : -1; mix("thigh." + s, a + sw * sx - st.pitch * 0.5, 0, 0.10 * sx, legAir); mix("shin." + s, b, 0, 0, legAir); mix("knee." + s, b * 0.5, 0, 0, legAir); mix("foot." + s, c - fall * 0.5, 0, 0, legAir); mix("toe." + s, 0.25, 0, 0, legAir); }
    }
    // 次级运动：裙甲被大腿顶起、肩甲晃、背翼张合
    for (const s of ["L", "R"]) { const th = T["thigh." + s][0], sx = s === "L" ? 1 : -1; set("skirtF." + s, Math.min(0, th * 0.78 + 0.1) - Math.max(0, S.vz) * 0.002, 0, 0); set("skirtB." + s, Math.max(0, th * 0.6) + st.boost * 0.25 + st.air * 0.15, 0, 0); set("skirtS." + s, 0, 0, sx * (0.05 + Math.max(0, T["thigh." + s][2] * sx) * 0.8 + st.boost * 0.12 + st.air * 0.1)); set("pauldron." + s, T["upperarm." + s][0] * 0.12, 0, T["upperarm." + s][2] * 0.35); set("calf." + s, -0.10 * st.boost - 0.12 * st.air); set("shield." + s, 0, 0, sx * 0.05 * st.boost); }
    const spd = clamp(st.spread, 0, 1.3), fl2 = Math.sin(t * 2.3) * 0.02 * (0.3 + spd) + st.flap;
    st.flap *= Math.exp(-dt * 5);
    const WG = (rig.ext && rig.ext.wing) || { root: [[0, -0.10, 0], [0.10, -0.42, 0.10]], w1: [0, 1.35], w2: [0, 0.92], w3: [0, 0.48], max: 1.3 }, wk = Math.min(Math.max(spd, (WG.slash || 0) * (st.blade || 0)), WG.max), wr = (i) => WG.root[0][i] + WG.root[1][i] * wk, wa = (n, f) => WG[n][0] + WG[n][1] * wk + fl2 * f;
    for (const s of ["L", "R"]) { const sx = s === "L" ? 1 : -1; set("wing." + s, wr(0), sx * wr(1), sx * wr(2)); set("w1." + s, wa("w1", 1)); set("w2." + s, wa("w2", 1.2)); set("w3." + s, wa("w3", 1.4)); }

    // —— 写回骨骼 ——
    const snap = st.move ? 2.6 : 1;
    for (const nm of names) {
      if (nm === "root" || nm === "hips" || nm === "rifle" || nm === "blade") continue;
      let [f, z] = F[nm]; if (snap > 1 && f < 9 && !/w[123]|wing|skirt/.test(nm)) { f *= snap; z = Math.max(z, 0.8); } else if (nm === "upperarm.R" || nm === "forearm.R") f *= 1 + st.aim * 1.2;
      const w = 2 * PI * f, x = X[nm], vv = Vv[nm], tt = T[nm];
      for (let j = 0; j < 3; j++) { spring(x[j], vv[j], tt[j], w, z, dt); x[j] = SP[0]; vv[j] = SP[1]; if (!(Math.abs(x[j]) < 20)) { x[j] = tt[j]; vv[j] = 0; } }
      if (nm[0] === "w" && nm[1] !== "i") B[nm].quaternion.setFromAxisAngle(rig.wingAxis[nm.slice(-1)], x[0]);
      else B[nm].rotation.set(x[0], x[1], x[2]);
    }
    const hy = B.hips.userData.rest.y; B.hips.position.y = hy + st.dy; B.hips.rotation.set(st.pitch + st.hitP, st.yaw, st.roll + st.hitR); st.hitP *= Math.exp(-dt * 6); st.hitR *= Math.exp(-dt * 6);
    B.root.rotation.y = spin; B.chest.rotation.x -= st.recoil * 0.05; B.chest.rotation.y -= st.recoil * 0.05; { const s = dual && st.side ? "L" : "R", k = st.recoil * (1 - (st.hw || 0)); B["forearm." + s].rotation.x -= k * 0.10; B["upperarm." + s].position.z = B["upperarm." + s].userData.rest.z - k * 0.35; B["upperarm." + (s === "L" ? "R" : "L")].position.z = B["upperarm." + (s === "L" ? "R" : "L")].userData.rest.z; }
    B.blade.scale.set(st.blade > 0.02 ? 1 : 0.0001, Math.max(0.0001, st.blade), st.blade > 0.02 ? 1 : 0.0001);
    // 枪口对准目标
    if (two) grasp(H, S); else if (st.aim > 0.02 && S.aimDir) for (const h of dual ? ["R", "L"] : ["R"]) {
      const w = h === "L" ? st.aim * (1 - Math.max(st.blade, st.guard || 0)) : st.aim; if (w < 0.02) continue; if (h === "R") rig.group.updateWorldMatrix(true, false); let o = B["hand." + h].parent; const chain = []; while (o && o !== rig.group) { chain.push(o); o = o.parent; } for (let i = chain.length - 1; i >= 0; i--) { chain[i].updateMatrix(); chain[i].matrixWorld.multiplyMatrices(chain[i].parent.matrixWorld, chain[i].matrix); }
      v.copy(S.aimDir); v2.crossVectors(UP, v).normalize(); v3.crossVectors(v, v2); m4.makeBasis(v2, v3, v); q.setFromRotationMatrix(m4); if (dual) q.multiply(BQ); B["forearm." + h].getWorldQuaternion(q2).invert(); q.premultiply(q2); B["hand." + h].quaternion.slerp(q, w); X["hand." + h][0] = B["hand." + h].rotation.x * 0.5;
    }
  }

  // —— 双手端枪：先定枪在身前的位置和朝向，再让两条手臂去够它（全部在机体自己的坐标里算） ——
  const BQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.05), LM = {}, gQ = new THREE.Quaternion(), hQ = new THREE.Quaternion(), gp = new THREE.Vector3(), gd = new THREE.Vector3(), rd = new THREE.Vector3(), wr3 = new THREE.Vector3(), sh3 = new THREE.Vector3(), dr = new THREE.Vector3(), pl = new THREE.Vector3(), el = new THREE.Vector3(), n3 = new THREE.Vector3(), y3 = new THREE.Vector3(), z3 = new THREE.Vector3(), pQ = new THREE.Quaternion(), sc3 = new THREE.Vector3(), tp = new THREE.Vector3(), AR = {};
  const local = (n) => { const o = B[n], up = o.parent, M = LM[n] || (LM[n] = new THREE.Matrix4()); o.updateMatrix(); return up && LM[up.name] ? M.multiplyMatrices(LM[up.name], o.matrix) : M.copy(o.matrix); };
  const basisQ = (out, x, dir) => { y3.copy(dir).negate(); z3.crossVectors(x, y3).normalize(); n3.crossVectors(y3, z3); return out.setFromRotationMatrix(m4.makeBasis(n3, y3, z3)); }; // 骨头朝 -Y，肘的转轴是 X
  if (rig.rest && rig.rest["hand.L"]) for (const s of ["L", "R"]) { const u = rig.rest["upperarm." + s], f = rig.rest["forearm." + s], h = rig.rest["hand." + s], X1 = new THREE.Vector3(1, 0, 0), d1 = f.clone().sub(u), d2 = h.clone().sub(f); AR[s] = { a: d1.length(), b: d2.length(), q1: basisQ(new THREE.Quaternion(), X1, d1.clone().normalize()).invert(), q2: basisQ(new THREE.Quaternion(), X1, d2.clone().normalize()).invert() }; }
  function reach(s, w, wrist, hand, px, py, pz) { // 肩 → 肘 → 腕，两段够到 wrist；肘往 (px,py,pz) 那边弯
    const A = AR[s], U = B["upperarm." + s], F1 = B["forearm." + s], Hd = B["hand." + s]; sh3.setFromMatrixPosition(LM["upperarm." + s]); dr.copy(wrist).sub(sh3); let D = dr.length(); dr.divideScalar(D || 1); st["reach" + s] = D / (A.a + A.b); D = clamp(D, 1.2, A.a + A.b - 0.02);
    const ca = clamp((A.a * A.a + D * D - A.b * A.b) / (2 * A.a * D), -1, 1), sa = Math.sqrt(1 - ca * ca); pl.set(px, py, pz); pl.addScaledVector(dr, -pl.dot(dr)).normalize(); el.copy(sh3).addScaledVector(dr, A.a * ca).addScaledVector(pl, A.a * sa); tp.copy(sh3).addScaledVector(dr, D); // 够不着就伸直
    const u = y3.copy(el).sub(sh3).normalize().clone(), l = z3.copy(tp).sub(el).normalize().clone(), hx = new THREE.Vector3().crossVectors(l, u); if (hx.lengthSq() < 1e-6) hx.set(1, 0, 0); hx.normalize();
    LM["clav." + s].decompose(tp, pQ, sc3); basisQ(q, hx, u).multiply(A.q1); q2.copy(pQ).invert().multiply(q); U.quaternion.slerp(q2, w); basisQ(hQ, hx, l).multiply(A.q2); /* 前臂：相对上臂 */ q2.copy(q).invert().multiply(hQ); F1.quaternion.slerp(q2, w); local("upperarm." + s); local("forearm." + s); LM["forearm." + s].decompose(tp, pQ, sc3); q2.copy(pQ).invert().multiply(hand); Hd.quaternion.slerp(q2, w); X["hand." + s][0] = Hd.rotation.x * 0.5;
  }
  const gw = new THREE.Quaternion(), hr = new THREE.Quaternion(), of = new THREE.Vector3();
  function grasp(H, S) {
    const w = st.hw; if (w < 0.01 || !AR.L) return; for (const n of ["root", "hips", "spine", "chest", "clav.L", "clav.R", "upperarm.L", "upperarm.R"]) local(n);
    rig.group.updateWorldMatrix(true, false); rig.group.matrixWorld.decompose(tp, gw, sc3); gw.invert(); rd.set(...H.ready).normalize(); if (st.pz > 0.01) rd.lerp(v.set(-0.16, -0.42, 0.89), st.pz).normalize(); rd.applyAxisAngle(UP, B.root.rotation.y + st.yaw); if (S.aimDir) { gd.copy(S.aimDir).applyQuaternion(gw).normalize(); gd.lerp(rd, 1 - st.aim).normalize(); } else gd.copy(rd); if (Math.abs(gd.y) > 0.97) { gd.z += 0.2; gd.normalize(); }
    v2.crossVectors(UP, gd).normalize(); v3.crossVectors(gd, v2); gQ.setFromRotationMatrix(m4.makeBasis(v2, v3, gd)); const c = rig.rest.chest, k = 1 - st.aim; gp.set(H.r[0] - c.x + k * (H.low ? H.low[0] : 0), H.r[1] - c.y + k * (H.low ? H.low[1] : 0) + gd.y * 1.6 * st.aim, H.r[2] - c.z + k * (H.low ? H.low[2] : 0)).applyMatrix4(LM.chest).addScaledVector(gd, -st.recoil * (H.kick || 0.6));
    hr.copy(gQ).multiply(BQ); of.copy(B.rifle.position).applyQuaternion(hr); wr3.copy(gp).sub(of); reach("R", w, wr3, hr, -0.55, -0.75, -0.45);
    of.set(-B.rifle.position.x, B.rifle.position.y, B.rifle.position.z).applyQuaternion(hr); wr3.set(...H.grip).applyQuaternion(gQ).add(gp).sub(of); reach("L", w * (1 - (st.pz || 0)), wr3, hr, 0.75, -0.65, -0.1);
  }

  return {
    st, cb, update,
    play(name) { st.move = name; st.mt = 0; }, stop() { st.move = null; },
    land(k) { if (st.move === "land" || st.move === "touch") return; st.vdy -= 10 + k * 16; st.vpitch += 0.8 * k; st.flap += 0.45 * k; if (k > 0.45) { st.lnd = Math.min(1, k); st.lndT = 0; } },
    recoil(k = 1, side = 0) { st.vrec += 14 * k; st.side = side; },
    hurt(k, lx, lz) { st.hitP -= clamp(lz, -1, 1) * 0.16 * k; st.hitR += clamp(lx, -1, 1) * 0.12 * k; st.vdy -= 3 * k; },
    flap(k) { st.flap += k; },
    reset() { for (const n of names) { X[n].fill(0); Vv[n].fill(0); } Object.assign(st, { dy: 0, vdy: 0, pitch: 0, vpitch: 0, roll: 0, vroll: 0, yaw: 0, move: null, mw: 0, walk: 0, boost: 0, air: 0, aim: 0, spread: 0, spin: 0, blade: 0, recoil: 0, vrec: 0, lnd: 0, lndT: 9, dv: 0, guard: 0, hw: rig.hold && rig.hold.mode === "two" ? 1 : 0, side: 0 }); },
  };
}
