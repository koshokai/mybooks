// 星环列车 · 车站：拱门、站台、等快递的小机器人。包裹每送到一站就换下一单
import * as THREE from 'three';
import { GB, bend, canvasTex, BEND_GLSL, BEND } from './util.js';
import { DECK_HW, stationDist, stationName } from '../config.js';
import { MIX } from './biomes.js';

const CROWD = 14;

function signTexture() {
  const tex = canvasTex(1024, 256, () => {});
  tex.userData.draw = (k) => {
    const c = tex.image, g = c.getContext('2d'), w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(6,8,18,.86)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb547'; g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, w, 6);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff';
    g.font = '900 138px "Noto Serif SC", "Songti SC", serif';
    g.fillText(stationName(k).split('').join(' '), w / 2, h * 0.47);
    g.textAlign = 'left'; g.fillStyle = '#ffd88f'; g.font = '700 40px "Noto Serif SC", serif';
    g.fillText('收货站', 40, h * 0.3);
    g.textAlign = 'right'; g.fillText(`第 ${k} 单`, w - 40, h * 0.3);
    tex.needsUpdate = true;
  };
  return tex;
}

export class Stations {
  constructor(scene, atlas) {
    const X = DECK_HW + 1.3;
    const f = new GB(), g = new GB();
    // 拱门：两根斜撑立柱 + 横梁 + 侧翼
    for (const sx of [-1, 1]) {
      f.box(0.9, 9.6, 1.1, { x: sx * X, y: 3.6, color: 0x4a5574 });
      f.box(0.5, 4.2, 0.8, { x: sx * (X + 1.1), y: 8.2, rz: sx * 0.55, color: 0x39425c });
      f.box(1.5, 0.5, 1.7, { x: sx * X, y: -0.9, color: 0x2b3246 });
      f.box(1.5, 0.35, 1.6, { x: sx * X, y: 7.9, color: 0x6b7796 });
      f.box(0.7, 3.0, 0.9, { x: sx * (X - 0.75), y: 7.55, rz: -sx * 0.7, color: 0x4a5574 });
      g.box(0.12, 8.2, 0.12, { x: sx * (X - 0.5), y: 3.9, z: 0.56, color: 0xffffff });
      g.box(0.12, 8.2, 0.12, { x: sx * (X - 0.5), y: 3.9, z: -0.56, color: 0xffffff });
      for (let i = 0; i < 5; i++) g.box(0.5, 0.1, 0.06, { x: sx * X, y: 0.8 + i * 1.5, z: 0.58, color: 0xffffff });
    }
    f.box(X * 2 + 2.6, 0.55, 1.3, { y: 8.35, color: 0x4a5574 });
    f.box(X * 2 + 1.2, 0.3, 1.0, { y: 10.75, color: 0x4a5574 });
    for (let i = -3; i <= 3; i++) f.box(0.18, 2.3, 0.3, { x: i * 1.55, y: 9.5, z: -0.3, color: 0x39425c });
    g.box(X * 2 + 2.4, 0.09, 0.1, { y: 8.05, z: 0.62, color: 0xffffff });
    g.box(X * 2 + 0.9, 0.09, 0.1, { y: 10.95, z: 0.5, color: 0xffffff });
    // 站台：地板、雨棚、立柱、灯带、货箱
    for (const sx of [-1, 1]) {
      const px = sx * (DECK_HW + 2.5);
      f.box(3.4, 0.5, 34, { x: px, y: 0.0, z: 0, color: 0x515d7d });
      f.box(3.5, 0.2, 34.2, { x: px, y: -0.35, z: 0, color: 0x222838 });
      f.box(3.2, 0.16, 30, { x: px + sx * 0.4, y: 4.1, z: 0, rz: sx * 0.12, color: 0x5c6888 });
      for (let i = -2; i <= 2; i++) if (i) f.box(0.18, 4, 0.18, { x: px + sx * 1.3, y: 2.1, z: i * 6.5, color: 0x39425c });
      f.box(0.12, 2.6, 30, { x: px + sx * 1.6, y: 1.5, z: 0, color: 0x2f374d });
      g.box(0.1, 0.07, 34, { x: px - sx * 1.68, y: 0.26, z: 0, color: 0x777777 });
      g.box(0.12, 0.06, 29.6, { x: px - sx * 0.9, y: 3.88, z: 0, color: 0x999999 });
      for (let i = -3; i <= 3; i++) g.box(0.04, 0.9, 2.6, { x: px + sx * 1.52, y: 1.75, z: i * 4.1, color: new THREE.Color(0.2, 0.15, 0.09) });
      const B = [[0.8, 0.7, -12], [1.0, 0.9, -10.8], [0.6, 0.55, 9.5], [0.9, 0.8, 11]];
      for (const [w, h, z] of B) {
        f.box(w, h, w, { x: px + sx * 0.9, y: 0.25 + h / 2, z, ry: z, color: 0xc8935a });
        f.box(w * 0.18, h + 0.01, w + 0.01, { x: px + sx * 0.9, y: 0.25 + h / 2, z, ry: z, color: 0xffd08a });
      }
    }
    const mF = bend(new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.55, metalness: 0.2 }));
    this.mG = bend(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(2, 2, 2) }));
    const geoF = f.build(), geoG = g.build();
    // 光幕：玩家穿过时像冲线
    const veilMat = () => new THREE.ShaderMaterial({
      uniforms: { uBendY: BEND.y, uBendX: BEND.x, uCol: { value: new THREE.Color() }, uT: { value: 0 }, uA: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: BEND_GLSL + `varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); w.xyz = bendWorld(w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uCol; uniform float uT, uA; varying vec2 vUv;
        void main(){ float l = pow(0.5 + 0.5 * sin(vUv.y * 60.0 - uT * 5.0), 6.0);
          float e = pow(abs(vUv.x - 0.5) * 2.0, 3.0) + pow(1.0 - vUv.y, 6.0);
          float up = 0.10 + 0.35 * pow(vUv.y, 3.0);
          float a = (l * 0.22 + e * 0.5 + up) * uA * smoothstep(0.0, 0.03, vUv.y); gl_FragColor = vec4(uCol * a, a); }`,
    });
    // 等快递的小机器人
    const c = new GB(), ce = new GB();
    c.add(new THREE.CapsuleGeometry(0.24, 0.3, 4, 10), { y: 0.45, color: 0xffffff });
    c.add(new THREE.SphereGeometry(0.27, 14, 10), { y: 1.05, sy: 0.85, color: 0xffffff });
    for (const s of [-1, 1]) c.add(new THREE.CapsuleGeometry(0.06, 0.34, 3, 6), { x: s * 0.36, y: 0.98, rz: -s * 0.45, color: 0xffffff });
    c.box(0.36, 0.22, 0.05, { y: 1.05, z: 0.235, color: 0x141a26 });
    for (const s of [-1, 1]) ce.box(0.07, 0.1, 0.03, { x: s * 0.09, y: 1.05, z: 0.27, color: new THREE.Color(0.5, 0.95, 1) });
    ce.sphere(0.05, 8, 6, { y: 1.42, color: new THREE.Color(1, 0.75, 0.3) });
    const geoC = c.build(), geoCe = ce.build();
    const mC = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 }));
    this.list = [];
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      const tex = signTexture();
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1, 6, 1), bend(new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) })));
      sign.position.set(0, 9.55, 0.68);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 - 0.9, 7.9), veilMat());
      veil.position.y = 4.1;
      const crowd = new THREE.InstancedMesh(geoC, mC, CROWD), eyes = new THREE.InstancedMesh(geoCe, this.mG, CROWD);
      const seats = [];
      const pal = ['#ffd2a0', '#a8d8ff', '#ffb0c8', '#c8f0c0', '#f3eee6', '#d8c8ff'];
      for (let k = 0; k < CROWD; k++) {
        const side = k % 2 ? 1 : -1;
        seats.push({ x: side * (DECK_HW + 1.5 + (k * 37 % 10) * 0.09), z: -13 + (k >> 1) * 4.1 + (k * 13 % 7) * 0.22, side, ph: k * 1.7, sc: 0.85 + (k * 29 % 10) * 0.045 });
        crowd.setColorAt(k, new THREE.Color(pal[k % pal.length]));
      }
      grp.add(new THREE.Mesh(geoF, mF), new THREE.Mesh(geoG, this.mG), sign, veil, crowd, eyes);
      grp.traverse((o) => { o.frustumCulled = false; });
      grp.visible = false;
      scene.add(grp);
      this.list.push({ grp, tex, veil, crowd, eyes, seats, k: 0 });
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  // next：下一站序号
  update(dist, time, next) {
    for (let i = 0; i < 2; i++) {
      // 0 号负责刚过的站，1 号负责下一站，按奇偶轮换，避免闪烁
      const k = next % 2 === i ? next : next - 1;
      const S = this.list[i];
      if (k < 1) { S.grp.visible = false; continue; }
      const z = dist - stationDist(k);
      S.grp.visible = z < 34 && z > -250;
      if (!S.grp.visible) continue;
      if (S.k !== k) { S.k = k; S.tex.userData.draw(k); }
      S.grp.position.z = z;
      const near = Math.min(1, Math.max(0, (z + 250) / 60));
      S.veil.material.uniforms.uCol.value.copy(MIX.deckGlow);
      S.veil.material.uniforms.uT.value = time;
      S.veil.material.uniforms.uA.value = near * (z > -0.5 ? 0 : Math.min(1, 0.35 + (-z) / 50));
      for (let n = 0; n < CROWD; n++) {
        const o = S.seats[n];
        const hop = Math.abs(Math.sin(time * (5 + (n % 3)) + o.ph)) * 0.42;
        this._e.set(0, -o.side * 0.5, Math.sin(time * 6 + o.ph) * 0.1);
        this._q.setFromEuler(this._e); this._p.set(o.x, 0.25 + hop, o.z); this._s.setScalar(o.sc);
        this._m.compose(this._p, this._q, this._s);
        S.crowd.setMatrixAt(n, this._m); S.eyes.setMatrixAt(n, this._m);
      }
      S.crowd.instanceMatrix.needsUpdate = S.eyes.instanceMatrix.needsUpdate = true;
    }
    this.mG.color.copy(MIX.deckGlow).lerp(_w, 0.35).multiplyScalar(1.9);
  }
}
const _w = new THREE.Color(1, 1, 1);
