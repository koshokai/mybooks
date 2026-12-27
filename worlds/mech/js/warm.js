/*
 * 上场前让显卡把要用的东西备好：编译着色器、上传贴图和模型、每种材质先悄悄画一次。
 * 全挤在第一帧里会顿住，所以切成小份，每份几毫秒，中间让屏幕上的画面照常动。
 */
import * as THREE from "three";
const rest = () => new Promise((f) => { let k = 0; const g = () => k++ || f(); requestAnimationFrame(g); setTimeout(g, 60); });
const LY = 30; let small = null;
/** root：要备的东西；scene：它们所在的场景（灯光从这里取）；samples：和正式画面一样的抗锯齿档 */
export async function ready(renderer, scene, camera, { root = scene, samples = 0, ms = 9, wait = 6000, skip = [], stop = () => false } = {}) {
  // 主线程交活比显卡做活快得多：不等它，活会全压在第一帧结账，一卡就是一两秒。所以每歇一次都等显卡把手上的做完
  const gl = renderer.getContext(), idle = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 40; i++) { await rest(); const r = gl.clientWaitSync(f, 0, 0); if (r !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); };
  let t0 = performance.now(); const due = async (n = 0) => { if (n || performance.now() - t0 > ms) { await idle(); t0 = performance.now(); } }, S = renderer.shadowMap;
  const L = [], seen = new Set(), lights = [], T = new Set(), no = new Set(skip); scene.traverse((o) => o.isLight && lights.push(o));
  (function walk(o) {
    if (no.has(o)) return; if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material) {
      const ms = [].concat(o.material), k = ms.map((m) => m.uuid).join() + "|" + (o.geometry ? o.geometry.uuid : "") + (o.isInstancedMesh ? "i" : "") + (o.isSkinnedMesh ? "s" : "") + (o.castShadow ? "c" : "") + (o.receiveShadow ? "r" : "");
      if (!seen.has(k)) { seen.add(k); L.push(o); for (const m of ms) { for (const n in m) if (m[n] && m[n].isTexture) T.add(m[n]); if (m.uniforms) for (const n in m.uniforms) { const v = m.uniforms[n] && m.uniforms[n].value; if (v && v.isTexture) T.add(v); } } }
    } for (const c of o.children) walk(c);
  })(root);
  // 着色器一帧只交出去几个。能在后台编的机器一次多给点，不能的一次一个，屏幕上的动画才不会僵住
  const par = renderer.getContext().getExtension("KHR_parallel_shader_compile") ? 4 : 1, pn = () => (renderer.info.programs || []).length, uni = new Set(); let n0 = pn();
  for (const o of L) {
    const k = [].concat(o.material).map((m) => m.uuid).join() + (o.isInstancedMesh ? "i" : "") + (o.isSkinnedMesh ? "s" : "") + (o.receiveShadow ? "r" : ""); if (uni.has(k)) continue; uni.add(k);
    try { renderer.compile({ traverse: (f) => f(o), traverseVisible() {} }, camera, scene); } catch (e) { console.warn(e); } if (pn() - n0 >= par) { n0 = pn(); await due(1); } else await due(); if (stop()) return;
  }
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((ok) => setTimeout(ok, wait))]); } catch (e) { console.warn(e); } if (stop()) return; t0 = performance.now();
  for (const x of T) { if (x.isRenderTargetTexture || x.isDepthTexture || x.isFramebufferTexture || !x.image || x.image.data === null) continue; try { renderer.initTexture(x); } catch { /* 还没载完的，用到时再传 */ } await due(); if (stop()) return; }
  if (!small || small.samples !== samples) { small && small.dispose(); small = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, depthBuffer: true, samples }); }
  const cam = camera.clone(); cam.layers.set(LY); if (cam.view) cam.clearViewOffset(); const lit = lights.filter((l) => !l.layers.isEnabled(LY));
  for (const o of L) {
    if (!o.parent) continue; const cull = o.frustumCulled, hid = [], au = S.autoUpdate, nu = S.needsUpdate, tg = renderer.getRenderTarget();
    for (const l of lit) l.layers.enable(LY); o.layers.enable(LY); o.frustumCulled = false; for (let q = o; q; q = q.parent) if (!q.visible) { hid.push(q); q.visible = true; }
    S.autoUpdate = false; S.needsUpdate = o.castShadow; renderer.setRenderTarget(small); try { renderer.render(scene, cam); } catch (e) { console.warn(e); }
    renderer.setRenderTarget(tg); S.autoUpdate = au; S.needsUpdate = nu; o.layers.disable(LY); o.frustumCulled = cull; for (const q of hid) q.visible = false; for (const l of lit) l.layers.disable(LY);
    await due(); if (stop()) return;
  }
}
