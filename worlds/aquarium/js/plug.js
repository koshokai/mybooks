// 后来加的展厅都在这里登记。每个 *-data.js 默认导出一份内容（格式见 hall.js 顶部），导出 null 就不出现
import cold from "./cold-data.js";
import polar from "./polar-data.js";
import bay from "./bay-data.js";
import old from "./old-data.js";
import gem from "./gem-data.js";
import cave from "./cave-data.js";
import deep from "./deep-data.js";
import river from "./river-data.js";
export const PLUGS = [cold, polar, bay, old, gem, cave, deep, river].filter(Boolean);
export const PLUG = Object.fromEntries(PLUGS.map((p) => [p.hall.id, p]));
