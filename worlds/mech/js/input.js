/* 操控：手机双手触屏 / 键盘鼠标 / 手柄，统一成 mx,my,lx,ly 和一组按钮 */
export function createInput(root, canvas) {
  const held = {}, press = {}, S = { mx: 0, my: 0, lx: 0, ly: 0, idle: 9, touch: false, enabled: false }, keys = {}; let stick = null, look = null, md = null; const sens = 0.0052;
  const down = (n) => { if (!held[n]) press[n] = 1; held[n] = (held[n] || 0) + 1; }, up = (n) => { held[n] = Math.max(0, (held[n] || 0) - 1); };
  S.held = (n) => !!held[n]; S.pressed = (n) => { if (press[n]) { return true; } return false; }; S.endFrame = () => { for (const k in press) delete press[k]; };
  S.tap = (n) => { press[n] = 1; }; S.release = () => { for (const k in held) held[k] = 0; for (const k in keys) delete keys[k]; stick = look = null; S.mx = S.my = 0; knob && (knob.parentNode.style.opacity = ""); };
  const KEY = { Space: "jump", ShiftLeft: "boost", ShiftRight: "boost", KeyF: "melee", KeyE: "melee", KeyQ: "tide", KeyV: "view", KeyR: "reload", Tab: "lock", KeyJ: "fire", KeyK: "melee" };
  addEventListener("keydown", (e) => { if (!S.enabled || e.repeat) { if (S.enabled && (e.code === "Space" || e.code === "Tab")) e.preventDefault(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; keys[e.code] = 1; const k = KEY[e.code]; if (k) { down(k); e.preventDefault(); } });
  addEventListener("keyup", (e) => { if (!keys[e.code]) return; delete keys[e.code]; const k = KEY[e.code]; if (k) up(k); });
  addEventListener("blur", () => S.release());
  // 鼠标
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => { if (!S.enabled || S.touch) return; if (document.pointerLockElement !== canvas && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch {} } const n = e.button === 0 ? "fire" : e.button === 2 ? "melee" : "lock"; md = md || {}; md[e.button] = n; down(n); });
  addEventListener("mouseup", (e) => { if (md && md[e.button]) { up(md[e.button]); delete md[e.button]; } });
  addEventListener("mousemove", (e) => { if (!S.enabled || S.touch) return; if (document.pointerLockElement === canvas || (md && Object.keys(md).length)) { S.lx += e.movementX * 0.0024; S.ly += e.movementY * 0.0021; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) S.idle = 0; } });
  addEventListener("wheel", (e) => { if (S.enabled && Math.abs(e.deltaY) > 20) press.lockw = 1; }, { passive: true });
  // 触屏
  const pad = root.querySelector("#stick"), knob = root.querySelector("#knob"), zone = root.querySelector("#touch"); const RAD = 52;
  const start = (e) => { S.touch = true; document.body.classList.add("touch"); if (!S.enabled) return; for (const t of e.changedTouches) { const b = t.target.closest && t.target.closest("[data-b]"); if (b) { b._t = t.identifier; b.classList.add("on"); down(b.dataset.b); if (b.dataset.b === "fire") look = look || { id: t.identifier, x: t.clientX, y: t.clientY, soft: 1 }; e.preventDefault(); continue; } if (!zone.contains(t.target)) continue; e.preventDefault(); if (t.clientX < innerWidth * 0.45 && !stick) { stick = { id: t.identifier, x: t.clientX, y: t.clientY }; pad.style.left = t.clientX + "px"; pad.style.top = t.clientY + "px"; pad.classList.add("on"); } else if (!look || look.soft) look = { id: t.identifier, x: t.clientX, y: t.clientY }; } };
  const move = (e) => { if (!S.enabled) return; for (const t of e.changedTouches) { if (stick && t.identifier === stick.id) { let dx = t.clientX - stick.x, dy = t.clientY - stick.y; const d = Math.hypot(dx, dy); if (d > RAD) { stick.x += dx * (1 - RAD / d); stick.y += dy * (1 - RAD / d); pad.style.left = stick.x + "px"; pad.style.top = stick.y + "px"; dx *= RAD / d; dy *= RAD / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, Math.hypot(dx, dy) / RAD), k = m < 0.14 ? 0 : m; S.mx = (dx / (RAD * (m || 1))) * k; S.my = (-dy / (RAD * (m || 1))) * k; e.preventDefault(); } else if (look && t.identifier === look.id) { const dx = t.clientX - look.x, dy = t.clientY - look.y; S.lx += dx * sens; S.ly += dy * sens * 0.85; look.x = t.clientX; look.y = t.clientY; if (Math.abs(dx) + Math.abs(dy) > 1.5) S.idle = 0; e.preventDefault(); } } };
  const end = (e) => { for (const t of e.changedTouches) { root.querySelectorAll("[data-b].on").forEach((b) => { if (b._t === t.identifier) { b.classList.remove("on"); b._t = null; up(b.dataset.b); } }); if (stick && t.identifier === stick.id) { stick = null; S.mx = S.my = 0; pad.classList.remove("on"); knob.style.transform = ""; pad.style.left = pad.style.top = ""; } if (look && t.identifier === look.id) look = null; } };
  root.addEventListener("touchstart", start, { passive: false }); root.addEventListener("touchmove", move, { passive: false }); root.addEventListener("touchend", end); root.addEventListener("touchcancel", end);
  // 桌面端点按界面按钮
  root.querySelectorAll("[data-b]").forEach((b) => { b.addEventListener("mousedown", (e) => { if (S.touch) return; e.stopPropagation(); down(b.dataset.b); const f = () => { up(b.dataset.b); removeEventListener("mouseup", f); }; addEventListener("mouseup", f); }); });
  const gp = {}; const GP = { 0: "jump", 1: "melee", 2: "melee", 3: "tide", 4: "boost", 5: "boost", 7: "fire", 6: "lock", 9: "pause", 11: "view", 10: "boost" };
  S.poll = (dt) => {
    S.idle += dt; if (!stick) { let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } S.mx = x; S.my = y;
      const g = navigator.getGamepads && [...navigator.getGamepads()].find((q) => q && q.connected); if (g && S.enabled) { const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v); if (dz(g.axes[0]) || dz(g.axes[1])) { S.mx = dz(g.axes[0]); S.my = -dz(g.axes[1]); } if (dz(g.axes[2]) || dz(g.axes[3])) { S.lx += dz(g.axes[2]) * dt * 2.6; S.ly += dz(g.axes[3]) * dt * 1.8; S.idle = 0; } for (const i in GP) { const v = g.buttons[i] && g.buttons[i].pressed; if (v && !gp[i]) down(GP[i]); if (!v && gp[i]) up(GP[i]); gp[i] = v; } } }
  };
  return S;
}
