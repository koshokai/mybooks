/*
 * 万象乐园 · 入园
 * 镜头从高处慢慢落到大门前，标题浮在天空里；点「入园」，穿过月洞门，走到广场，交还给玩家。
 */
import * as THREE from "three";
import { clamp } from "./util.js";
import { GATE_Z } from "./data.js";

const sm = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
export function createIntro({ player, onDone }) {
  const el = document.getElementById("intro"), btn = document.getElementById("introGo"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t = 0, go = -1, done = false; const p = new THREE.Vector3(), q = new THREE.Vector3(), from = new THREE.Vector3(), fromQ = new THREE.Vector3();
  const place = () => { const port = innerWidth < innerHeight, k = calm ? 1 : sm(t / 7), z0 = port ? 35 : 25; p.set(Math.sin(t * 0.09) * (calm ? 0 : 0.7) + (1 - k) * 3.5, 1.75 + (1 - k) * 5.5, GATE_Z + z0 + (1 - k) * 6); q.set(0, port ? 7.4 : 6.6, GATE_Z); };
  const start = () => { if (go >= 0) return; go = 0; from.copy(p); fromQ.copy(q); el.classList.add("leave"); };
  btn.addEventListener("click", start); const key = (e) => { if ((e.key === "Enter" || e.key === " ") && el.classList.contains("on")) { e.preventDefault(); start(); } }; addEventListener("keydown", key);
  return {
    show() { el.hidden = false; requestAnimationFrame(() => el.classList.add("on")); },
    start,
    update(dt, cam) {
      if (done) return; t += dt;
      if (go < 0) place(); else {
        go += dt; const D = calm ? 0.6 : 5.2, k = sm(go / D), e = GATE_Z - 5.5; p.set(from.x * (1 - k), from.y + (1.68 - from.y) * sm(go / D * 1.4), from.z + (e - from.z) * k); q.set(0, fromQ.y + (2.6 - fromQ.y) * k, GATE_Z - 24 * k - 0.001);
        if (go >= D) { done = true; player.teleport(0, e, 0, 0.03); el.classList.remove("on"); setTimeout(() => { el.hidden = true; }, 600); removeEventListener("keydown", key); onDone(); return; }
      }
      cam.position.copy(p); cam.rotation.set(Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), Math.atan2(-(q.x - p.x), -(q.z - p.z)), 0, "YXZ"); cam.updateMatrixWorld();
    },
  };
}
