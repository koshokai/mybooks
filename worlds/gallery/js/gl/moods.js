/* 我的展厅的三种光线（各有一份离线烘焙） */
export const LIGHTS = {
  day: { name: "白天", up: "#eef3fa", down: "#d8c8b0", amb: 0.3, spot: 0.45, lamp: "#fff0d8", sky: "skyglow", skyC: "#eef4ff", skyK: 1.3, winC: "#f2f6ff", winK: 2.6, expo: 0.6 },
  dusk: { name: "傍晚", up: "#f4e2cc", down: "#d8b48c", amb: 0.24, spot: 0.65, lamp: "#ffe4bc", sky: "duskglow", skyC: "#ffe0c0", skyK: 0.55, winC: "#ffc48c", winK: 3.4, expo: 0.36 },
  night: { name: "夜里", up: "#cfd6ea", down: "#d8a878", amb: 0.16, spot: 0.85, lamp: "#ffdcae", sky: "nightglow", skyC: "#8fa2cc", skyK: 0.14, winC: "#8098cc", winK: 0.25, night: true, expo: 0.18 },
};
