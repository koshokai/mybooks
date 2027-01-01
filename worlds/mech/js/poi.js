/* 各关共用的固定地点，和「队友」挑选。单独成文件：星图只要关卡表，不必把整套战斗代码拉进来 */
import { tale } from "./tale.js";
export const POI = { lamp: [70, 56, 300], pumps: [[300, -90], [335, 15], [306, 80]], relays: [[-300, -95], [-385, 35], [-295, 150]], serpent: [-210, -300, 110], maw: [0, -400] };
/** 不是自己在开的那两位里，挑一位来说话 / 支援 */
export const mate = (G, i = 0) => ["ran", "ji", "zhi"].filter((p) => p !== G.U.pilot.id && !(p === "ran" && tale.away(G.chap)))[i] || "xi";
