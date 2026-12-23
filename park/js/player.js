/*
 * 万象乐园 · 第一人称行走
 * 手机：左侧虚拟摇杆走（推到底自动小跑）、右侧拖动环顾、「奔跑」按钮。
 * 电脑：WASD / 方向键（←→ 转身）走，拖动鼠标环顾，Shift 奔跑。
 * 碰撞：圆形 / 旋转矩形障碍物 + 「可行走区域」（不能走进湖里，栈桥除外）。
 */
import { clamp } from "./util.js";
import { RAIL_R, PARK_R, PLAZA, GATE_Z } from "./data.js";

const EYE = 1.65, RADIUS = 0.35, WALK = 4.2, RUN = 8.0;

export function createPlayer(camera, surface, cols, { enabled = () => true, joyEl, knobEl } = {}) {
  const st = { x: 0, z: 150, yaw: 0, pitch: -0.02, vx: 0, vz: 0, bob: 0, speed: 0, moved: 0 };
  const keys = new Set();
  let runHeld = false;
  const joy = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
  const look = { id: null, lx: 0, ly: 0 };
  const listeners = { move: [] };

  /* ---------- 键盘 ---------- */
  addEventListener("keydown", (e) => {
    if (!enabled() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.code;
    if (/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|ShiftLeft|ShiftRight)$/.test(k)) { keys.add(k); e.preventDefault(); }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => { keys.clear(); joy.id = look.id = null; hideJoy(); });

  /* ---------- 触摸 / 鼠标 ---------- */
  const isTouch = (e) => e.pointerType === "touch" || e.pointerType === "pen";
  surface.addEventListener("pointerdown", (e) => {
    if (!enabled()) return;
    if (isTouch(e) && e.clientX < innerWidth * 0.45 && joy.id === null) {
      joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.dx = joy.dy = 0;
      showJoy(e.clientX, e.clientY);
    } else if (look.id === null && (isTouch(e) || e.button === 0)) {
      look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY;
      surface.classList.add("dragging");
    } else return;
    try { surface.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });
  surface.addEventListener("pointermove", (e) => {
    if (e.pointerId === joy.id) {
      let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
      const max = 56, d = Math.hypot(dx, dy);
      if (d > max) { dx *= max / d; dy *= max / d; }
      joy.dx = dx / max; joy.dy = dy / max;
      if (knobEl) knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === look.id) {
      const sens = isTouch(e) ? 0.0052 : 0.0034;
      st.yaw -= (e.clientX - look.lx) * sens;
      st.pitch = clamp(st.pitch - (e.clientY - look.ly) * sens, -1.2, 1.2);
      look.lx = e.clientX; look.ly = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerId === joy.id) { joy.id = null; joy.dx = joy.dy = 0; hideJoy(); }
    if (e.pointerId === look.id) { look.id = null; surface.classList.remove("dragging"); }
  };
  surface.addEventListener("pointerup", up);
  surface.addEventListener("pointercancel", up);
  surface.addEventListener("contextmenu", (e) => e.preventDefault());

  function showJoy(x, y) { if (!joyEl) return; joyEl.style.left = x + "px"; joyEl.style.top = y + "px"; joyEl.classList.add("on"); knobEl.style.transform = ""; }
  function hideJoy() { if (joyEl) joyEl.classList.remove("on"); }

  /* ---------- 可行走区域 ---------- */
  function inBox(b, x, z, pad = 0) {
    const dx = x - b.x, dz = z - b.z;
    const lx = b.c * dx - b.s * dz, lz = b.s * dx + b.c * dz;
    return Math.abs(lx) <= b.hw - pad && Math.abs(lz) <= b.hd - pad;
  }
  function walkable(x, z) {
    const r = Math.hypot(x, z);
    if (r < RAIL_R) return cols.walk.some((b) => inBox(b, x, z, RADIUS));
    if (r < PARK_R - 0.5) return true;
    if (Math.abs(x) < 15 && z > 50 && z < 100) return true;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.6) return true;
    if (Math.abs(x) < 27 && z >= GATE_Z - 10 && z < GATE_Z + 26) return true;
    return false;
  }
  function pushOut(p) {
    for (let it = 0; it < 2; it++) {
      for (const c of cols.circles) circ(p, c);
      for (const c of cols.dyn) circ(p, c);
      for (const b of cols.boxes) {
        const dx = p.x - b.x, dz = p.z - b.z;
        if (Math.abs(dx) > b.hw + b.hd + 1 || Math.abs(dz) > b.hw + b.hd + 1) continue;
        let lx = b.c * dx - b.s * dz, lz = b.s * dx + b.c * dz;
        const qx = clamp(lx, -b.hw, b.hw), qz = clamp(lz, -b.hd, b.hd);
        let ex = lx - qx, ez = lz - qz;
        const d = Math.hypot(ex, ez);
        if (d >= RADIUS) continue;
        if (d > 1e-6) { lx = qx + (ex / d) * RADIUS; lz = qz + (ez / d) * RADIUS; }
        else { // 在盒子里面：从最近的边推出去
          const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
          if (px < pz) lx = Math.sign(lx || 1) * (b.hw + RADIUS); else lz = Math.sign(lz || 1) * (b.hd + RADIUS);
        }
        p.x = b.x + b.c * lx + b.s * lz;
        p.z = b.z - b.s * lx + b.c * lz;
      }
    }
  }
  function circ(p, c) {
    const dx = p.x - c.x, dz = p.z - c.z, m = c.r + RADIUS;
    if (Math.abs(dx) > m || Math.abs(dz) > m) return;
    const d = Math.hypot(dx, dz);
    if (d >= m) return;
    if (d < 1e-6) { p.x = c.x + m; return; }
    p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m;
  }
  const tryMove = (nx, nz) => {
    const p = { x: nx, z: nz };
    pushOut(p);
    if (walkable(p.x, p.z)) { st.x = p.x; st.z = p.z; return true; }
    return false;
  };

  /* ---------- 每帧 ---------- */
  function update(dt) {
    let f = 0, s = 0, turn = 0;
    if (enabled()) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
      if (keys.has("KeyD")) s += 1;
      if (keys.has("KeyA")) s -= 1;
      if (keys.has("ArrowLeft")) turn += 1;
      if (keys.has("ArrowRight")) turn -= 1;
      if (joy.id !== null) { f -= joy.dy; s += joy.dx; }
    }
    st.yaw += turn * dt * 1.9;
    let mag = Math.hypot(f, s);
    if (mag > 1) { f /= mag; s /= mag; mag = 1; }
    const running = runHeld || keys.has("ShiftLeft") || keys.has("ShiftRight") || (joy.id !== null && Math.hypot(joy.dx, joy.dy) > 0.96);
    const sp = running ? RUN : WALK;
    const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
    const tvx = (fx * f + rx * s) * sp, tvz = (fz * f + rz * s) * sp;
    const k = 1 - Math.exp(-dt * (mag > 0 ? 9 : 12));
    st.vx += (tvx - st.vx) * k; st.vz += (tvz - st.vz) * k;
    const dx = st.vx * dt, dz = st.vz * dt;
    if (Math.abs(dx) + Math.abs(dz) > 1e-5) {
      const ox = st.x, oz = st.z;
      if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
      const moved = Math.hypot(st.x - ox, st.z - oz);
      st.moved += moved;
      st.speed = moved / Math.max(dt, 1e-4);
      if (moved > 0.001) listeners.move.forEach((fn) => fn(st));
    } else st.speed *= 0.8;
    // 被花车推着走时也要修正位置
    const p = { x: st.x, z: st.z };
    for (const c of cols.dyn) circ(p, c);
    if (walkable(p.x, p.z)) { st.x = p.x; st.z = p.z; }
    // 走路时轻微的头部起伏：上下（每步一次）+ 左右（每两步一次）+ 极小的侧倾；幅度平滑地跟着速度变化
    const want = Math.min(1.25, st.speed / WALK);
    st.bobA = (st.bobA || 0) + (want - (st.bobA || 0)) * (1 - Math.exp(-dt * 5));
    st.bob += dt * Math.max(st.speed, WALK * 0.6 * st.bobA) * 1.15;
    const a = st.bobA;
    const bobY = (Math.abs(Math.sin(st.bob)) - 0.6) * 0.055 * a;
    const side = Math.cos(st.bob) * 0.028 * a;
    camera.position.set(st.x + Math.cos(st.yaw) * side, EYE + bobY, st.z - Math.sin(st.yaw) * side);
    camera.rotation.set(st.pitch, st.yaw, Math.cos(st.bob) * 0.0045 * a, "YXZ");
  }

  return {
    state: st,
    update,
    walkable,
    free(x, z) { if (!walkable(x, z)) return false; const p = { x, z }; pushOut(p); return Math.hypot(p.x - x, p.z - z) < 0.02; },
    teleport(x, z, yaw, pitch = -0.04) {
      st.x = x; st.z = z; st.yaw = yaw; st.pitch = pitch; st.vx = st.vz = 0;
      const p = { x, z }; pushOut(p); if (walkable(p.x, p.z)) { st.x = p.x; st.z = p.z; }
      camera.position.set(st.x, EYE, st.z);
      camera.rotation.set(st.pitch, st.yaw, 0, "YXZ");
    },
    setRun(v) { runHeld = v; },
    on(ev, fn) { listeners[ev]?.push(fn); },
    release() { keys.clear(); joy.id = look.id = null; joy.dx = joy.dy = 0; hideJoy(); surface.classList.remove("dragging"); },
  };
}

/** 朝向某点的 yaw（相机看向 -z 为 0） */
export const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
