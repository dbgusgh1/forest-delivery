// 무대: 빛, 트럭, 장애물, 물보라, 카메라, 렌즈 효과. 규칙은 모르고 받은 상태를 그리기만 합니다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Forest, makeTextures, ground, cx, cxd, hy, TRACK, LANE, mushGeo, rockGeo, halfRoad, noise } from './world.js?v=3';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHARS } from './chars.js?v=3';

export const TEAMS = [
  { name: '1팀', hex: '#d8342b', dark: '#8d1a15', char: 'c001', who: '덩크', mark: 'stripe' },
  { name: '2팀', hex: '#2b6fd6', dark: '#173f86', char: 'c019', who: '바둑', mark: 'dot' },
  { name: '3팀', hex: '#f2b51d', dark: '#9b6a05', char: 'c029', who: '삐약', mark: 'star' },
  { name: '4팀', hex: '#2f9e55', dark: '#14592c', char: 'c025', who: '개굴', mark: 'plain' },
  { name: '5팀', hex: '#8b4fc9', dark: '#4d2478', char: 'c001', who: '덩크', mark: 'stripe' },
  { name: '6팀', hex: '#ee7a2e', dark: '#96430f', char: 'c019', who: '바둑', mark: 'dot' },
];
export const THEMES = [
  { name: '아침 안개', fog: '#cfc6b0', sky: '#7f979c', sun: '#ffdca6', sunI: 6.4, hemi: 1.15, sky2: '#b9cfe0', gnd: '#5b4a2c', dens: .0115, wet: 0, ray: .5, expo: 1.0 },
  { name: '비 온 뒤', fog: '#b9c8c4', sky: '#7e979c', sun: '#f3ecd2', sunI: 4.0, hemi: 1.25, sky2: '#b4cfdf', gnd: '#46513a', dens: .0125, wet: 1, ray: .36, expo: 1.05 },
  { name: '노을', fog: '#d6a98c', sky: '#7d7596', sun: '#ffb877', sunI: 6.0, hemi: 1.15, sky2: '#b3a6d6', gnd: '#5a4436', dens: .0115, wet: .5, ray: .5, expo: 1.0 },
];
const ease = (x) => { const c = 1.70158; return x >= 1 ? 1 : x <= 0 ? 0 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const FONT = "'Jua','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
// 칠이 벗겨지고 흙 묻은 양철
function tin(hex, o = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = hex; g.fillRect(0, 0, w, h); let s = o.seed || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (o.band) { g.fillStyle = '#f4ead2'; g.fillRect(0, h * .12, w, h * .26); }
    if (o.draw) o.draw(g, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,245,220' : '60,35,20'},${R() * .07})`; g.fillRect(R() * w, R() * h, 1 + R() * 26, 1 + R() * 3); }
    for (let i = 0; i < 46; i++) { const e = R() < .5, x = e ? (R() < .5 ? R() * 10 : w - R() * 10) : R() * w, y = e ? R() * h : (R() < .5 ? R() * 9 : h - R() * 16); g.fillStyle = R() < .5 ? '#8a8074' : '#6d4a35'; g.beginPath(); g.ellipse(x, y, 1 + R() * 5, 1 + R() * 3, R() * 3, 0, 7); g.fill(); }
    const d = g.createLinearGradient(0, h * .6, 0, h); d.addColorStop(0, 'rgba(96,66,42,0)'); d.addColorStop(1, 'rgba(96,66,42,.8)'); g.fillStyle = d; g.fillRect(0, h * .6, w, h * .4);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(92,62,40,${.2 + R() * .5})`; const y = h - Math.pow(R(), 2) * h * .5; g.beginPath(); g.arc(R() * w, y, 1 + R() * 5, 0, 7); g.fill(); }
  });
}
function markDraw(g, w, h, m, c) { g.fillStyle = c; if (m === 'stripe') for (let i = -4; i < 10; i++) { g.save(); g.translate(i * w * .16, 0); g.transform(1, 0, -.5, 1, 0, 0); g.fillRect(0, 0, w * .06, h); g.restore(); } if (m === 'dot') for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { g.beginPath(); g.arc((x + (y % 2) * .5) * w / 6.4, (y + .5) * h / 5, w * .035, 0, 7); g.fill(); } if (m === 'star') for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) star(g, (x + .5 + (y % 2) * .4) * w / 4, (y + .5) * h / 3, w * .055); }
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .6283 - 1.5708, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }

/** 같은 재질의 고정된 조각을 하나로 합쳐 그리는 횟수를 줄인다 */
function mergeStatic(p) {
  const by = new Map(); for (const o of [...p.children]) if (o.isMesh && !o.children.length && !Array.isArray(o.material) && !o.userData.keep) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); }
  for (const [m, L] of by) { if (L.length < 2) continue; const g = mergeGeometries(L.map((o) => { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q.applyMatrix4(o.matrix); })); const n = new THREE.Mesh(g, m); n.castShadow = n.receiveShadow = true; for (const o of L) p.remove(o); p.add(n); }
}
/** 캐릭터: 한 관절에 붙은 조각들을 꼭짓점 색 하나로 합친다 */
function mergeChar(root) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), jobs = []; root.traverse((p) => { const L = p.children.filter((o) => o.isMesh && !o.children.length); if (L.length) jobs.push([p, L]); });
  for (const [p, L] of jobs) { const g = mergeGeometries(L.map((o) => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, n = q.attributes.position.count, out = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = q.attributes[k], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } out.setAttribute(k, new THREE.BufferAttribute(f, 3)); } const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) o.material.color.toArray(c, i * 3); out.setAttribute('color', new THREE.BufferAttribute(c, 3)); return out.applyMatrix4(o.matrix); })); for (const o of L) p.remove(o); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; p.add(m); }
}
function buildTruck(T, i) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const side = tin(T.hex, { seed: 11 + i, band: 1, draw: (g, w, h) => { g.save(); g.beginPath(); g.rect(0, h * .12, w, h * .26); g.clip(); g.globalAlpha = .9; markDraw(g, w, h, T.mark, T.hex); g.restore(); } });
  const M = (o) => new THREE.MeshPhysicalMaterial({ roughness: .36, metalness: .1, clearcoat: .7, clearcoatRoughness: .25, ...o });
  const paint = M({ map: side }), plain = M({ map: tin(T.hex, { seed: 31 + i }) }), cream = M({ map: tin('#efe3c6', { seed: 51 + i }) }), chrome = new THREE.MeshStandardMaterial({ color: '#d9d4c8', metalness: 1, roughness: .22 }), brass = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: .28 }), rubber = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: .85 }), glass = M({ color: '#26323a', roughness: .08, metalness: 0 });
  const add = (g, m, x, y, z, p = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, box = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 3, r);
  // 앞은 -z
  add(box(1.55, .2, 3.5, .08), rubber, 0, .46, 0);
  add(box(1.5, .62, .95, .2), paint, 0, .82, -1.3);              // 앞머리
  add(box(1.62, .62, 1.05, .12), paint, 0, .86, -.5);            // 운전석
  add(box(1.36, .5, .07, .03), glass, 0, 1.34, -.93).rotation.x = -.22;
  add(box(1.5, .07, .1, .03), cream, 0, 1.6, -.86); for (const s of [-1, 1]) add(box(.07, .5, .09, .02), cream, s * .72, 1.36, -.92).rotation.x = -.22;
  const bed = 1.02; add(box(1.66, .1, 1.95, .04), cream, 0, .62, bed - .1);
  for (const s of [-1, 1]) { add(box(.09, .5, 1.95, .035), paint, s * .8, .86, bed - .1); add(box(.13, .07, 2, .03), cream, s * .8, 1.12, bed - .1); }
  const gate = canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#f4ead2'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(w * .4, 0, w * .6, h); g.clip(); g.globalAlpha = .95; markDraw(g, w, h * 1.3, T.mark, T.hex); g.restore(); g.fillStyle = T.hex; g.fillRect(0, 0, w * .4, h); g.fillStyle = '#fff8e6'; g.font = `${h * .95}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, w * .2, h * .54); const d = g.createLinearGradient(0, h * .5, 0, h); d.addColorStop(0, 'rgba(96,66,42,0)'); d.addColorStop(1, 'rgba(96,66,42,.55)'); g.fillStyle = d; g.fillRect(0, 0, w, h); });
  const gm = M({ map: gate }), G = new THREE.Mesh(new THREE.BoxGeometry(1.64, .5, .09), [plain, plain, cream, plain, gm, plain]); G.position.set(0, .86, bed + .9); G.castShadow = true; body.add(G);
  add(box(1.8, .14, .16, .06), chrome, 0, .46, bed + 1.0); add(box(1.75, .16, .16, .07), chrome, 0, .46, -1.82);
  const lampG = new THREE.CylinderGeometry(.1, .1, .07, 16).rotateX(1.5708), red = new THREE.MeshStandardMaterial({ color: '#ff3a22', emissive: '#ff2a10', emissiveIntensity: 2.2, roughness: .3 }), warm = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffe2a0', emissiveIntensity: 2.5 });
  for (const s of [-1, 1]) { add(lampG, red, s * .7, .66, bed + .98); add(new THREE.CylinderGeometry(.15, .15, .1, 18).rotateX(1.5708), warm, s * .5, .88, -1.8); }
  // 태엽 열쇠
  const key = new THREE.Group(); key.position.set(0, .74, bed + 1.02); body.add(key); add(new THREE.CylinderGeometry(.06, .06, .34, 12).rotateX(1.5708), brass, 0, 0, .12, key);
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(.19, .065, 10, 22), brass, s * .25, 0, .28, key); add(new THREE.SphereGeometry(.1, 12, 10), brass, 0, 0, .28, key);
  // 깃발
  add(new THREE.CylinderGeometry(.022, .022, 2.6, 8), chrome, .8, 2.05, bed + .75);
  const flagT = canvasTex(256, 180, (g, w, h) => { g.fillStyle = T.hex; g.fillRect(0, 0, w, h); g.globalAlpha = .28; markDraw(g, w, h, T.mark, '#fff'); g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = `150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = T.dark; g.strokeText(i + 1, w / 2, h * .54); g.fillText(i + 1, w / 2, h * .54); });
  const fg = new THREE.PlaneGeometry(1.05, .74, 8, 1); fg.translate(.53, 0, 0); const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagT, roughness: .8, emissive: '#fff', emissiveMap: flagT, emissiveIntensity: .3 })); { const bt = flagT.clone(); bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = -1; bt.offset.x = 1; const bk = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: bt, side: THREE.BackSide, roughness: .8, emissive: '#fff', emissiveMap: bt, emissiveIntensity: .3 })); flag.add(bk); } flag.position.set(.8, 2.95, bed + .75); flag.castShadow = true; body.add(flag); flag.userData.p = fg.attributes.position.array.slice();
  // 바퀴
  const tire = new THREE.TorusGeometry(.27, .125, 12, 26).rotateY(1.5708), hub = new THREE.CylinderGeometry(.2, .2, .2, 18).rotateZ(1.5708), cap = new THREE.SphereGeometry(.09, 10, 8), wheels = [];
  for (const [x, z] of [[-.84, -1.2], [.84, -1.2], [-.84, 1.15], [.84, 1.15]]) { const w = new THREE.Group(), sp = new THREE.Group(); w.add(sp); add(tire, rubber, 0, 0, 0, sp).scale.set(1.25, 1, 1); add(hub, cream, 0, 0, 0, sp); add(cap, chrome, x > 0 ? .1 : -.1, 0, 0, sp); add(box(.05, .05, .38, .02), chrome, x > 0 ? .1 : -.1, 0, 0, sp); w.position.set(x, .4, z); root.add(w); wheels.push({ g: w, sp, x, z, y: 0 }); }
  for (const s of [-1, 1]) for (const z of [-1.2, 1.15]) { const f = add(new THREE.TorusGeometry(.43, .07, 8, 18, Math.PI).rotateY(1.5708), plain, s * .84, .46, z); f.scale.x = 2; }
  // 짐
  const cargo = []; const card = canvasTex(128, 128, (g) => { g.fillStyle = '#c08a55'; g.fillRect(0, 0, 128, 128); for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(80,48,20,${Math.random() * .12})`; g.fillRect(0, Math.random() * 128, 128, 1); } g.fillStyle = '#e3c795'; g.fillRect(54, 0, 20, 128); g.fillStyle = '#fbf5e4'; g.fillRect(12, 74, 36, 28); g.fillStyle = T.hex; g.fillRect(16, 80, 20, 5); g.fillStyle = '#777'; g.fillRect(16, 90, 28, 3); });
  const cardM = new THREE.MeshStandardMaterial({ map: card, roughness: .85 }), ballT = canvasTex(128, 64, (g) => { g.fillStyle = '#e0752a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#3b2115'; g.lineWidth = 2.5; for (let x = 0; x < 128; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); g.stroke(); }), ballM = new THREE.MeshStandardMaterial({ map: ballT, roughness: .6 }), white = new THREE.MeshStandardMaterial({ color: '#f5f1e6', roughness: .5 }), cone = new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: .5 }), mat = new THREE.MeshStandardMaterial({ color: '#3f7fc4', roughness: .8 });
  for (let k = 0; k < 12; k++) { const lay = Math.floor(k / 6), c = k % 2, rw = Math.floor(k % 6 / 2), g = new THREE.Group(), kind = lay === 0 ? 0 : [1, 0, 3, 1, 2, 0][k - 6]; g.position.set((c - .5) * .72, .67 + lay * .52, bed - .72 + rw * .62); 
    if (kind === 0) add(box(.62, .5, .56, .025), cardM, 0, .25, 0, g).rotation.y = (k % 3 - 1) * .07; else if (kind === 1) add(new THREE.SphereGeometry(.28, 20, 14), k === 9 ? white : ballM, 0, .27, 0, g).rotation.set(k, k * 2, 0); else if (kind === 2) { add(new THREE.ConeGeometry(.2, .5, 16), cone, 0, .29, 0, g); add(new THREE.CylinderGeometry(.115, .145, .1, 16), white, 0, .31, 0, g); add(box(.5, .05, .5, .02), cone, 0, .03, 0, g); } else add(new THREE.CylinderGeometry(.2, .2, .66, 18).rotateZ(1.5708), mat, 0, .2, 0, g); body.add(g); cargo.push({ g, y: g.position.y, x: g.position.x, z: g.position.z, j: 0, jv: 0 }); }
  mergeStatic(body); for (const w of wheels) mergeStatic(w.sp); mergeStatic(root); for (const c of cargo) mergeStatic(c.g);
  root.scale.setScalar(1.06); return { root, body, wheels, key, flag, cargo, seat: new THREE.Vector3(0, .98, -.42) };
}

const FS = `varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}`;
export class Stage {
  constructor(canvas, opt = {}) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping; R.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 16 / 9, .3, 260); this.q = opt.q ?? 2; this.time = 0; this.shake = 0; this.fovP = 0; this.camS = -14; this.camA = 0; this.spread = 0; this.free = [];
    this.sun = new THREE.DirectionalLight('#fff', 4); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = -26; c.right = 26; c.top = 30; c.bottom = -22; c.near = 1; c.far = 110; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#000', 1); this.scene.add(this.hemi); this.scene.fog = new THREE.FogExp2('#fff', .017);
    this.tex = makeTextures(); this.forest = new Forest(this.scene, this.tex);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; uniform vec3 a,b,s; void main(){ float g=pow(max(dot(normalize(p),normalize(vec3(.28,.42,-1.))),0.),5.); gl_FragColor=vec4(mix(a,b,smoothstep(.05,.9,p.y))+s*g*.55,1.);}' })); this.scene.add(this.sky);
    this.rays = []; const rt = canvasTex(64, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.pow(Math.sin(x / w * Math.PI), 2) * (.55 + .45 * noise(x * .16, 3)) * Math.pow(1 - y / h, .55) * Math.min(1, y / 20), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = a * 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4 + (i % 3) * 2.4, 46), new THREE.MeshBasicMaterial({ map: rt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide })); m.rotation.z = -.42; m.userData = { x: -26 + i * 8.6 + (i % 2) * 3, s: i * 13 }; this.rays.push(m); this.scene.add(m); }
    this.initParticles(); this.initPost(); this.resize();
  }
  async load() { const L = new GLTFLoader(); this.chars = {}; for (const k in CHARS) { const b = Uint8Array.from(atob(CHARS[k]), (c) => c.charCodeAt(0)).buffer; const g = await L.parseAsync(b, ''); mergeChar(g.scene); this.chars[k] = g; } }
  setup(n, theme, len) {
    this.n = n; this.len = len; this.theme(theme); if (this.forest.n !== n || this.den !== this.density()) { this.den = this.density(); this.forest.build(n, len, this.den); } this.forest.thin(1, [80, 105, 135][this.q]);
    for (const t of this.trucks || []) this.scene.remove(t.root, t.props); for (const f of this.free) this.scene.remove(f.o); this.free = []; for (const p of this.P) p.life = 0;
    const g = this.pg ||= { rock: rockGeo(5, false), mush: mushGeo('#d9402c', true), crate: new RoundedBoxGeometry(1, 1, 1, 2, .07) }, tex = this.pt ||= {
      crate: canvasTex(128, 128, (c) => { c.fillStyle = '#a9753f'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#b98349' : '#a06d38'; c.fillRect(0, i * 32, 128, 30); } c.strokeStyle = '#6f4722'; c.lineWidth = 12; c.strokeRect(4, 4, 120, 120); c.fillStyle = '#fff3d2'; c.font = `96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#5a3818'; c.lineWidth = 9; c.strokeText('?', 64, 70); c.fillText('?', 64, 70); }),
      go: canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#fff6cf'; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(14, 64 + i * 44); c.lineTo(64, 14 + i * 44); c.lineTo(114, 64 + i * 44); c.lineTo(114, 84 + i * 44); c.lineTo(64, 36 + i * 44); c.lineTo(14, 84 + i * 44); c.fill(); } }), wood: canvasTex(128, 128, (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = ['#6b4a2e', '#765335', '#5f4127'][i % 3]; c.fillRect(0, i * 21.4, 128, 20); c.fillStyle = 'rgba(40,22,8,.8)'; c.fillRect(0, i * 21.4 + 19.5, 128, 2); } }) };
    const V = this.pm ||= { rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), mush: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: .5 }), crate: new THREE.MeshStandardMaterial({ map: tex.crate, roughness: .7 }), water: new THREE.MeshPhysicalMaterial({ color: '#4b4a3c', roughness: .04, metalness: 0, clearcoat: 1, transparent: true, opacity: .93 }), go: new THREE.MeshBasicMaterial({ map: tex.go, transparent: true, depthWrite: false, fog: false }), wood: new THREE.MeshStandardMaterial({ map: tex.wood, roughness: .85, color: '#b9aea0' }), log: new THREE.MeshStandardMaterial({ map: this.tex.bark, color: '#9b7a58', roughness: .9 }) };
    const ramp = new THREE.BufferGeometry(); { const w = 2.15, a = [-w, 0, 5], b = [w, 0, 5], c = [w, 1, 0], d = [-w, 1, 0], e = [-w, -.4, 0], f = [w, -.4, 0]; const P = [], U = []; const quad = (p, q, r, s) => { for (const v of [p, q, r, p, r, s]) P.push(...v); U.push(0, 0, 1, 0, 1, 1.6, 0, 0, 1, 1.6, 0, 1.6); }; quad(a, b, c, d); quad(c, f, e, d); quad(a, d, e, a); quad(b, f, c, b); ramp.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ramp.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); ramp.computeVertexNormals(); }
    this.trucks = Array.from({ length: n }, (_, i) => {
      const T = TEAMS[i], t = buildTruck(T, i); this.scene.add(t.root); const src = this.chars[T.char], ch = src.scene.clone(true); ch.rotation.y = Math.PI; ch.position.copy(t.seat); ch.scale.setScalar(1.3); t.body.add(ch);
      const mx = new THREE.AnimationMixer(ch), act = {}; for (const a of src.animations) act[a.name] = mx.clipAction(a); act.idle.play(); act.idle.time = i * .37;
      this.blob ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: '#1a1008', map: canvasTex(64, 128, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(Math.abs(x / w * 2 - 1), 0), b = Math.abs(y / h * 2 - 1), d = Math.max(0, 1 - Math.hypot(Math.max(0, a - .35) / .65, Math.max(0, b - .5) / .5)); const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = d * d * (3 - 2 * d) * 190; } g.putImageData(im, 0, 0); }) });
      t.blob = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 4.8).rotateX(-1.5708), this.blob); t.blob.renderOrder = 1; t.root.add(t.blob);
      const pr = new THREE.Group(); this.scene.add(pr); const mk = (ge, m, sh = true) => { const o = new THREE.Mesh(ge, m); o.castShadow = sh; o.receiveShadow = true; o.visible = false; pr.add(o); return o; };
      const lanes = [0, 1, 2].map(() => ({ crate: mk(g.crate, V.crate), 0: mk(g.rock, V.rock), 1: mk(g.mush, V.mush), 2: mk(new THREE.CircleGeometry(1, 28).rotateX(-1.5708), V.water, false), go: mk(new THREE.PlaneGeometry(1.2, 1.2).rotateX(-1.5708), V.go, false) }));
      const rp = mk(ramp, V.wood), pool = mk(new THREE.PlaneGeometry(4.6, 9, 1, 1).rotateX(-1.5708), V.water, false), logs = [0, 1, 2].map(() => mk(new THREE.CylinderGeometry(.42, .46, 4.4, 14).rotateZ(1.5708), V.log));
      return Object.assign(t, { i, ch, mx, act, cur: 'idle', props: pr, lanes, ramp: rp, pool, logs, vs: 0, x: 0, y: 0, vy: 0, h: 0, hv: 0, pitch: 0, pv: 0, roll: 0, rv: 0, spin: 0, sq: 0, sv: 0, lane: 1, air: 0, bob: i * 1.7, park: 0, pop: 0, pos: 0, forkS: 0, dropN: 12 });
    });
    this.buildGoal(); this.camS = -15; this.camA = 0; this.side = 0; this.spread = 0; this.shake = 0;
  }
  buildGoal() { // 숲속 체육관
    if (this.goal) this.scene.remove(this.goal); const G = this.goal = new THREE.Group(), s = this.len + 20, W = this.pm.wood, L = this.pm.log, add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
    add(new THREE.BoxGeometry(15, 6, 9), W, 0, 3, 0); for (let i = 0; i < 7; i++) for (const x of [-7.5, 7.5]) add(new THREE.CylinderGeometry(.48, .48, 10, 12).rotateX(1.5708), L, x, .5 + i * .9, 0);
    const rf = new THREE.MeshStandardMaterial({ color: '#6d7f2c', roughness: 1, map: this.tex.detail }); for (const d of [-1, 1]) add(new THREE.BoxGeometry(10, .6, 11.5), rf, d * 4.1, 7.6, 0, 0, 0, -d * .42);
    add(new THREE.CylinderGeometry(0, 6.6, 3.1, 3, 1).rotateY(Math.PI / 6), W, 0, 6.9, 3.2).scale.set(1.15, 1, .28);
    this.glow = new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffae3a', emissiveIntensity: 1.6 }); add(new THREE.BoxGeometry(3.4, 3.8, .2), this.glow, 0, 1.9, 4.5); for (const x of [-5, 5]) add(new THREE.BoxGeometry(2.3, 1.7, .2), this.glow, x, 3.2, 4.5); for (const x of [-5, 5]) { add(new THREE.BoxGeometry(2.5, .16, .3), L, x, 3.2, 4.55); add(new THREE.BoxGeometry(.16, 1.9, .3), L, x, 3.2, 4.55); }
    const sign = canvasTex(1024, 220, (g, w, h) => { g.fillStyle = '#5b3a1c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e9c98b'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#fff1cf'; g.font = `150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('숲속 체육관', w / 2, h * .54); }); add(new THREE.BoxGeometry(8.4, 1.8, .2), new THREE.MeshStandardMaterial({ map: sign, emissive: '#fff', emissiveMap: sign, emissiveIntensity: .3 }), 0, 5.3, 4.9);
    G.position.set(cx(s), hy(s), -s - 4); G.rotation.y = -cxd(s); this.goalLight = new THREE.PointLight('#ffb552', 60, 30, 1.6); this.goalLight.position.set(0, 3, 8); G.add(this.goalLight);
    // 결승 줄
    const s1 = this.len, W1 = halfRoad(this.n) + .6, F = new THREE.Group(); F.position.set(cx(s1), hy(s1), -s1); F.rotation.y = -cxd(s1); for (const x of [-W1, W1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.28, .36, 7, 12), L); o.position.set(x, 3.3, 0); o.castShadow = true; F.add(o); }
    const bn = canvasTex(1024, 128, (g, w, h) => { const c = ['#d8342b', '#2b6fd6', '#f2b51d', '#2f9e55']; for (let i = 0; i < 16; i++) { g.fillStyle = c[i % 4]; g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 118); g.fill(); } }); const bm = new THREE.Mesh(new THREE.PlaneGeometry(W1 * 2, 1.6), new THREE.MeshStandardMaterial({ map: bn, transparent: true, alphaTest: .4, side: THREE.DoubleSide })); bn.wrapS = THREE.RepeatWrapping; bm.position.y = 5.9; F.add(bm); G.userData.f = F; if (this.fin) this.scene.remove(this.fin); this.fin = F; this.scene.add(G, F);
  }
  theme(k) {
    const T = this.th = THEMES[k % THEMES.length]; this.scene.fog.color.set(T.fog); this.scene.fog.density = T.dens; const u = this.sky.material.uniforms; u.a.value.set(T.fog); u.b.value.set(T.sky); u.s.value.set(T.sun); this.sun.color.set(T.sun); this.sun.intensity = T.sunI; this.hemi.color.set(T.sky2); this.hemi.groundColor.set(T.gnd); this.hemi.intensity = T.hemi; this.forest.wet.value = T.wet; for (const r of this.rays) { r.material.color.set(T.sun); r.material.opacity = T.ray; }
    const e = new THREE.Scene(), sk = this.sky.clone(); sk.scale.setScalar(.2); e.add(sk); const bar = new THREE.MeshBasicMaterial({ color: '#2f3226', side: THREE.DoubleSide }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + .2, m = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + (i % 3), 40), bar); m.position.set(Math.cos(a) * 22, 6, Math.sin(a) * 22); m.lookAt(0, 6, 0); e.add(m); } const f = new THREE.Mesh(new THREE.CircleGeometry(40, 20).rotateX(-1.5708), new THREE.MeshBasicMaterial({ color: '#54452c' })); f.position.y = -4; e.add(f);
    const pm = new THREE.PMREMGenerator(this.r); this.env?.dispose(); this.env = pm.fromScene(e, .02); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .55; pm.dispose();
  }
  setGoal(k) { this.glow.emissiveIntensity = .25 + k * 2.6; this.goalLight.intensity = 10 + k * 130; }
  density() { return [.35, .7, 1][this.q]; }
  setQuality(q) { this.q = q; this.resize(); this.forest.thin(Math.min(1, this.density() / this.den), [80, 105, 135][q]); }
  initParticles() {
    const N = this.N = 700; this.P = Array.from({ length: N }, () => ({ life: 0 })); this.pi = 0; const g = this.pgeo = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['col', 4], ['size', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    this.pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 500 } }, vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float h; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(size*h/max(-p.z,.5),260.);}', fragmentShader: 'varying vec4 c; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float soft=c.a<.5?1.-d:smoothstep(1.,.6,d); vec3 k=c.rgb*(1.05-.35*q.y*.0-.3*d)+ (c.a>.5? .5*smoothstep(.25,0.,dot(q-vec2(-.3,-.35),q-vec2(-.3,-.35))):0.); gl_FragColor=vec4(k,c.a*soft);}' });
    const m = this.points = new THREE.Points(g, this.pmat); m.frustumCulled = false; this.scene.add(m);
    this.motes = Array.from({ length: 70 }, () => [Math.random() * 40 - 20, Math.random() * 9, Math.random() * 40, Math.random() * 6]);
  }
  emit(x, y, z, vx, vy, vz, size, life, r, g, b, a, grav = 14, grow = 0) { const p = this.P[this.pi = (this.pi + 1) % (this.N - 70)]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, r, g, b, a, grav, grow }); }
  burst(kind, t, n = 40, pow = 1) {
    const o = t.root.position, R = Math.random; if (this.q === 0) n = n * .5 | 0;
    for (let i = 0; i < n; i++) { const sd = R() < .5 ? -1 : 1, x = o.x + sd * (.6 + R() * .5), z = o.z + (R() - .6) * 2.6, a = R();
      if (kind === 'water') { this.emit(x, o.y + .2, z, sd * (1.5 + R() * 4) * pow, (3 + R() * 6) * pow, -t.v * .55 + (R() - .5) * 4, .05 + R() * .13, .5 + R() * .6, .8, .82, .78, .85); if (i % 3 === 0) this.emit(x, o.y + .2, z, sd * (1 + R() * 2.5) * pow, 2 + R() * 3 * pow, -t.v * .5, .5 + R() * .6, .5 + R() * .4, .86, .86, .82, .3, 7, 2); }
      else if (kind === 'dirt') { const k = .5 + R() * .5; this.emit(x, o.y + .15, z, sd * (R() * 3) * pow, (1.5 + R() * 4.5) * pow, -t.v * .35 + R() * 3, .05 + R() * .12, .5 + R() * .6, .33 * k, .2 * k, .11 * k, 1); if (i % 4 === 0) this.emit(x, o.y + .2, z, sd * R() * 2, .6 + R() * 1.4, -t.v * .25, .5 + R() * .5, .7 + R() * .6, .62, .5, .36, .28, .2, 1.6); }
      else if (kind === 'star') { const c = new THREE.Color(TEAMS[t.i].hex); const w = R() < .5; this.emit(o.x + (R() - .5) * 2, o.y + 2.2, o.z, (R() - .5) * 8, 4 + R() * 7, -t.v * .7 + (R() - .5) * 6, .1 + R() * .12, .8 + R() * .7, w ? 1 : c.r * 1.3, w ? .85 : c.g * 1.3, w ? .4 : c.b * 1.3, 1, 9); } }
  }
  event(e) {
    const t = this.trucks[e.ti]; if (!t) return;
    if (e.e === 'hit') { t.pop = 1; if (e.kind === 2) { this.burst('water', t, 60, 1.1); t.pv -= 1.2; } else { this.burst('dirt', t, 46, 1.1); t.hv += e.kind === 1 ? 5 : 3.4; t.pv += 2.6; t.rv += (Math.random() - .5) * 4; } this.shake = Math.min(1, this.shake + .32); }
    if (e.e === 'clear') this.burst('dirt', t, 10, .6);
    if (e.e === 'jump') { t.air = 1e-4; this.play(t, 'jump', 1.5); this.burst('dirt', t, 24); }
    if (e.e === 'land') { t.sv -= 7; this.burst(t.jumpK ? 'water' : 'dirt', t, 60, 1.25); this.shake = Math.min(1, this.shake + .4); if (e.f >= .6) this.burst('star', t, 30); }
    if (e.e === 'drop') this.drop(t, e.box);
    if (e.e === 'balance' && e.f >= .5) t.rv += 0;
    if (e.e === 'finish') { this.play(t, 'cheer', 99); this.burst('star', t, 70); }
  }
  play(t, name, sec) { const a = t.act[name]; if (!a) return; a.reset().fadeIn(.12).play(); t.act[t.cur]?.fadeOut(.12); t.cur = name; t.until = this.time + sec; }
  drop(t, left) { const c = t.cargo[left]; if (!c || !c.g.visible) return; c.g.updateWorldMatrix(true, false); const o = c.g.clone(); c.g.matrixWorld.decompose(o.position, o.quaternion, o.scale); c.g.visible = false; this.scene.add(o); const sd = t.tiltV > 0 ? 1 : -1; this.free.push({ o, vx: sd * (2 + Math.random() * 1.5), vy: 4.5, vz: -t.v * .55, wx: 4 + Math.random() * 5, wz: -sd * 5, t: 0 }); }
  initPost() {
    const o = { type: THREE.HalfFloatType, depthBuffer: true }; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.b1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.b2 = this.b1.clone(); this.b3 = this.b1.clone();
    const S = (f, u) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: 'varying vec2 v;\n' + f, uniforms: u, depthTest: false, depthWrite: false }), U = (x) => ({ value: x });
    this.mB = S('uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++)for(int j=-1;j<2;j++) c+=min(texture2D(t,v+vec2(i,j)*px).rgb,vec3(8.)); c/=9.; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th,th+.8,l),1.);}', { t: U(null), px: U(new THREE.Vector2()), th: U(.95) });
    this.mG = S('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.16; float w=.16; for(int i=1;i<10;i++){ float k=.15*exp(-float(i*i)/28.); c+=k*(texture2D(t,v+d*float(i)).rgb+texture2D(t,v-d*float(i)).rgb); w+=2.*k;} gl_FragColor=vec4(c/w,1.);}', { t: U(null), d: U(new THREE.Vector2()) });
    this.mF = S(`uniform sampler2D t,dp,bl; uniform vec2 px; uniform float near,far,focus,dof,expo,mb,flash,time; uniform vec3 tint;
      float Z(vec2 u){ float d=texture2D(dp,u).r; return near*far/(far-d*(far-near)); }
      float coc(float z){ return clamp((abs(z-focus)-focus*.3)/focus*(z<focus?2.2:.62),0.,1.); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      void main(){ vec2 q=v-.5; vec3 c=texture2D(t,v).rgb; float z=Z(v);
        #ifdef DOF
        float cc=coc(z)*dof; vec3 s=c; float w=1.; float a0=h(v*917.)*6.28;
        for(int i=0;i<TAPS;i++){ float f=float(i)+.5, r=sqrt(f/float(TAPS)), a=f*2.39996+a0*.12; vec2 o=vec2(cos(a),sin(a))*r*px*11.; vec2 u=v+o*max(cc,.0); float zc=coc(Z(u))*dof; float k=(zc>=r*.55*cc||Z(u)>=z-.6)?1.:.08; vec3 x=texture2D(t,u).rgb; k*=1.+min(max(x.r,max(x.g,x.b)),3.)*.5; s+=x*k; w+=k; } c=mix(c,s/w,smoothstep(0.,.12,cc));
        if(mb>.01){ vec3 m=c; float e=dot(q,q)*mb; float j=h(v*517.); for(int i=0;i<9;i++) m+=texture2D(t,v-q*e*(float(i)+j)*.06).rgb; c=mix(c,m/10.,smoothstep(.06,.2,dot(q,q))); }
        #endif
        c+=texture2D(bl,v).rgb*.55; c*=expo*(1.-dot(q,q)*.62); c=aces(c*.92); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); c=mix(c*vec3(.97,1.,1.03),c*tint,smoothstep(.15,.8,l)); c=mix(c,vec3(1.),flash);
        c=pow(c,vec3(1./2.2)); c+=(h(v*811.+fract(time))-.5)*.018; gl_FragColor=vec4(c,1.);}`, { t: U(null), dp: U(null), bl: U(null), px: U(new THREE.Vector2()), near: U(.3), far: U(260), focus: U(16), dof: U(1), expo: U(1), mb: U(0), flash: U(0), time: U(0), tint: U(new THREE.Color('#fff4e4')) });
    this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mF); this.qm.frustumCulled = false; this.qs.add(this.qm);
  }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min([.7, .72, 1][this.q], [.7, .72, 1.25][this.q] * 1920 / Math.max(w, 640)); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.max(2, w * pr | 0), H = Math.max(2, h * pr | 0); const sp = [0, 2, 4][this.q]; if (this.rt.samples !== sp) { this.rt.dispose(); this.rt.samples = sp; } this.rt.setSize(W, H); for (const b of [this.b1, this.b2, this.b3]) b.setSize(W >> 2, H >> 2); this.mF.uniforms.px.value.set(1080 / 1920 / H * H / 1080, 1 / 1080); this.mB.uniforms.px.value.set(1 / W, 1 / H); this.pmat.uniforms.h.value = H * 1.2; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.mF.defines = this.q > 0 ? { DOF: 1, TAPS: this.q > 1 ? 18 : 9 } : {}; this.mF.needsUpdate = true; const sm = [1024, 2048, 2048][this.q]; if (this.sun.shadow.mapSize.x !== sm) { this.sun.shadow.mapSize.set(sm, sm); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }
  /** st: 팀마다 { pos, v, lane, spring, box, tilt, jumpS, forkS, open, closed, plan, fin, order } */
  update(dt, st, mode = 'race') {
    this.time += dt; const N = this.n, T = this.trucks, lead = Math.max(...st.map((s) => s.pos)); let lo = 1e9, hi = -1e9, airMax = 0;
    st.forEach((s, i) => {
      const t = T[i], d = lead - s.pos, vis = lead - 13 * (1 - Math.exp(-d / 13)); t.v = s.v; t.pos = s.pos; t.park = damp(t.park, s.fin ? 6 - s.order * .2 : 0, 1.3, dt); t.vs = vis + t.park;
      const old = t.lane; t.lane = damp(t.lane, s.lane, 5, dt); const lv = (t.lane - old) / Math.max(dt, 1e-4), S = t.vs, x = (i - (N - 1) / 2) * TRACK + (t.lane - 1) * LANE; t.x = x;
      if (s.box !== undefined) for (let k = 0; k < 12; k++) if (k < s.box) t.cargo[k].g.visible = true;
      // 땅에 닿은 네 바퀴
      const yaw = -Math.atan(cxd(S)) - lv * .035; let gy = 0; const k = 1.06, W = t.wheels; for (const w of W) { w.gy = ground(x + w.x * k, S - w.z * k, N); gy += w.gy / 4; }
      let up = 0; const js = s.jumpS; t.jumpK = s.jumpK; if (js !== undefined) { const u = s.pos - js; if (u > -5 && u <= 0) up = (u + 5) / 5; if (t.air) { t.air = Math.min(1, s.air); const a = t.air; up = 1 - a + 4 * 2.3 * a * (1 - a); airMax = Math.max(airMax, Math.sin(a * Math.PI)); if (a >= 1) t.air = 0; } }
      const gp = Math.atan2((W[0].gy + W[1].gy - W[2].gy - W[3].gy) / 2, 2.5), gr = Math.atan2((W[1].gy + W[3].gy - W[0].gy - W[2].gy) / 2, 1.78);
      const acc = 90, fr = 11, bump = (noise(S * 1.4, i * 9) - .5) * Math.min(1, s.v / 8) * 5; t.hv += (-t.h * acc - t.hv * fr + bump * 3) * dt; t.h += t.hv * dt; t.pv += (-t.pitch * acc - t.pv * fr + bump) * dt; t.pitch += t.pv * dt;
      t.tiltV = damp(t.tiltV || 0, s.tilt || 0, 5, dt); const rt = -lv * .06 - t.tiltV * (.2 + .05 * Math.sin(this.time * 9)); t.rv += ((rt - t.roll) * acc - t.rv * fr) * dt; t.roll += t.rv * dt; t.sv += (-t.sq * 160 - t.sv * 13) * dt; t.sq += t.sv * dt;
      t.blob.position.y = .07 - up / 1.06; t.blob.scale.setScalar(1 + up * .12); t.blob.visible = up < 2; t.y = gy + up; t.root.position.set(x + cx(S), t.y, -S); t.root.rotation.set(gp + (up > 0 ? (t.air ? .3 - t.air * .62 : .19) : 0), yaw, gr, 'YXZ');
      t.body.position.y = clamp(t.h, -.14, .7) + Math.max(-.12, t.sq * .25); t.body.rotation.set(clamp(t.pitch, -.4, .4), 0, clamp(t.roll, -.42, .42)); const q = clamp(1 + t.sq * .35, .82, 1.15); t.body.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
      const spd = (s.fin ? 6 * Math.max(0, 1 - (t.park / 5)) : s.v); t.spin += spd * dt / .42; for (const w of W) { w.sp.rotation.x = -t.spin; w.g.position.y = .4 + (t.air ? -.16 : clamp((w.gy - gy) * .4, -.08, .08)); if (w.z < 0) w.g.rotation.y = clamp(-lv * .2, -.5, .5); }
      t.key.rotation.z -= dt * (1 + s.spring * .11); const pa = t.flag.geometry.attributes.position, p0 = t.flag.userData.p; for (let j = 0; j < pa.count; j++) pa.array[j * 3 + 2] = Math.sin(p0[j * 3] * 5 - this.time * 9 + i) * .1 * p0[j * 3]; pa.needsUpdate = true;
      for (const c of t.cargo) { const tx = -t.roll * .35 * (c.y - .4); c.jv += ((tx - c.j) * 70 - c.jv * 6) * dt; c.j += c.jv * dt; c.g.position.x = c.x + c.j; c.g.rotation.z = -c.j * .9; c.g.position.y = c.y + Math.max(0, -t.hv * .02) + (t.air ? Math.sin(t.air * Math.PI) * .13 : 0); }
      if (t.until && this.time > t.until) { t.until = 0; const c = t.cur; t.cur = 'x'; this.play(t, 'idle', 1e9); t.act[c].fadeOut(.15); } t.mx.update(dt);
      if (!t.air && !s.fin && s.v > 5 && Math.random() < dt * 14) { const w = W[2 + (Math.random() < .5 ? 0 : 1)]; this.emit(t.root.position.x + w.x, gy + .1, -S + 1.4, (Math.random() - .5), 1 + Math.random() * 1.6, -s.v * .3, .05 + Math.random() * .07, .5, .28, .18, .1, 1); if (Math.random() < .35) this.emit(t.root.position.x + w.x, gy + .15, -S + 1.5, (Math.random() - .5) * .6, .5, -s.v * .3, .45, .8, .66, .56, .42, .2, -.2, 1.3); }
      this.props(t, s, vis, dt); lo = Math.min(lo, t.vs); hi = Math.max(hi, t.vs);
    });
    for (let i = this.free.length - 1; i >= 0; i--) { const f = this.free[i]; f.t += dt; f.vy -= 16 * dt; const p = f.o.position; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt; const g = ground(p.x - cx(-p.z), -p.z, N); if (p.y < g && f.vy < 0) { p.y = g; f.vy *= -.42; f.vx *= .6; f.vz *= .55; f.wx *= .5; f.wz *= .5; } f.o.rotateX(f.wx * dt); f.o.rotateZ(f.wz * dt); if (f.t > 5) { this.scene.remove(f.o); this.free.splice(i, 1); } }
    this.camera(dt, lo, hi, airMax, mode); this.parts(dt); this.forest.update(this.time, this.camS, mode === 'lobby'); const s = this.camS;
    this.sun.target.position.set(cx(s + 14), hy(s + 14), -s - 14); this.sun.position.copy(this.sun.target.position).add(sunOff); this.sky.position.copy(this.cam.position);
    for (const r of this.rays) { const u = r.userData; if (u.s < s + 8) u.s += 92; if (u.s > s + 101) u.s = s + 20 + Math.random() * 70; r.position.set(u.x + cx(u.s), hy(u.s) + 15, -u.s); r.material.opacity = this.th.ray * (.65 + .35 * Math.sin(this.time * .4 + u.x)) * clamp((u.s - s - 8) / 14); }
    this.goal.visible = s > this.len - 130; this.fin.visible = this.goal.visible && mode === 'race';
  }
  props(t, s, vis, dt) {
    const at = (o, S, lat, dy) => { o.position.set(lat + cx(S), ground(lat, S, this.n) + dy, -S); o.rotation.y = -Math.atan(cxd(S)); }, c = (t.i - (this.n - 1) / 2) * TRACK;
    if (s.forkS && s.open) { if (t.forkS !== s.forkS) { t.forkS = s.forkS; t.fo = 0; t.fc = 0; t.plan = s.plan; } }
    const S = t.forkS ? vis + t.park + (t.forkS - s.pos) : 0, gone = t.forkS && s.pos > t.forkS + 9; if (gone) t.forkS = 0;
    t.fo = (t.fo || 0) + dt * 2.6; if (s.closed || s.pos > t.forkS - 1) t.fc = (t.fc || 0) + dt * 3.4;
    t.lanes.forEach((L, l) => { const on = !!t.forkS, lat = c + (l - 1) * LANE; for (const k in L) L[k].visible = false; if (!on) return; const a = ease(t.fo), b = ease(t.fc || 0), sh = clamp(1 - (t.fc || 0) * 2);
      if (sh > 0) { L.crate.visible = true; at(L.crate, S, lat, .5 * a * sh + Math.abs(Math.sin(this.time * 3 + l)) * .07); L.crate.scale.setScalar(.95 * a * sh + .001); L.crate.rotation.y += Math.sin(this.time * 2 + l) * .12; }
      if (b > 0) { const safe = l === t.plan.safe, o = safe ? L.go : L[t.plan.kinds[l]]; o.visible = true; if (safe) { at(o, S + 1.5 - (this.time * 2 % 1) * .8, lat, .12); o.scale.setScalar(b); } else { const k = t.plan.kinds[l]; at(o, S, lat, k === 2 ? .07 : k === 1 ? -.05 : .1); o.scale.set(...(k === 2 ? [.78 * b, 1, 1.5 * b] : k === 1 ? [1.0 * b, .9 * b, 1.0 * b] : [.6 * b, .75 * b, .6 * b]));
          if (t.lane > l - .5 && t.lane < l + .5 && s.pos > t.forkS - .6 && k !== 2) { const q = clamp((s.pos - t.forkS + .6) / 1.2); o.scale.y *= 1 - q * .8; } } } });
    const js = s.jumpS, on = js !== undefined && Math.abs(js - s.pos) < 75; t.ramp.visible = on && s.pos < js + 5; t.pool.visible = on && !!s.jumpK; for (const g of t.logs) g.visible = on && !s.jumpK;
    if (on) { const J = vis + t.park + (js - s.pos); at(t.ramp, J, c, 0); t.ramp.position.y = hy(J) + .05; if (s.jumpK) { at(t.pool, J + 6, c, 0); t.pool.position.y = hy(J + 6) + .19 + Math.sin(this.time * 2) * .01; } else t.logs.forEach((g, i) => { at(g, J + 3.2 + i * 2.2, c, .3); }); }
  }
  camera(dt, lo, hi, air, mode) {
    const n = this.n, w = halfRoad(n), asp = this.cam.aspect; this.spread = damp(this.spread, hi - lo, 1.5, dt); this.side = damp(this.side, mode === 'race' ? air : 0, air > this.side ? 2.6 : 1.6, dt); const base = Math.max(w * 1.0 / (Math.tan(.349) * asp), 9.5), back = base + .6, orbit = this.time * .12;
    let fov = 40, S = lo - back, x = Math.sin(this.time * .23) * .6, y = 4.1 + this.spread * .17, ls = (lo + hi) / 2 + 7, ly = 1.3, lx = 0;
    if (mode === 'lobby') { S = 9.5; const a = Math.sin(orbit) * .5; x = Math.sin(a) * w * 1.2; y = 1.55; ls = -2; ly = 1.35; fov = 44; S = Math.max(w * 1.15 / (Math.tan(.384) * asp), 8.5); }
    if (mode === 'end') { S = this.len + 8 - Math.max(w * 1.5 / (Math.tan(.349) * asp), 17); y = 5.6; ls = this.len + 12; ly = -.9; x = Math.sin(this.time * .2) * 2; }
    if (this.modeWas !== mode) { this.snap = true; this.modeWas = mode; } const k = this.snap ? 1e3 : 4; this.camS = damp(this.camS, S, mode === 'race' ? (this.snap ? 1e3 : 7) : k, dt); this.cy = damp(this.cy ?? y, y, k, dt); this.cxx = damp(this.cxx ?? x, x, k, dt); this.snap = false;
    const C = this.cam, sd = this.side * .62; let cs = this.camS + sd * back * .42, clat = this.cxx + sd * (w + 1.5), cyy = this.cy - sd * 1.6; C.position.set(cx(cs) + clat, Math.max(hy(cs) + cyy, ground(clat, cs, n) + 1.0), -cs); tmp.set(cx(ls) * (1 - .0) + lx, hy(ls) + ly + sd * .9, -(ls - sd * 5)); C.lookAt(tmp);
    this.shake = Math.max(0, this.shake - dt * 1.5); const z = this.shake ** 2, f = this.time * 27, h = (a) => noise(f, a) * 2 - 1; C.position.x += h(1) * z * .5; C.position.y += h(7) * z * .4; C.rotation.z += h(13) * z * .05 + Math.sin(this.time * .7) * .004;
    this.fovP = damp(this.fovP, air * 5, 5, dt); C.fov = fov + this.fovP; C.updateProjectionMatrix(); const u = this.mF.uniforms; u.focus.value = damp(u.focus.value, C.position.distanceTo(tmp2.set(cx((lo + hi) / 2), hy(lo) + 1, -(lo + hi) / 2)) * 1.0, 6, dt); u.dof.value = mode === 'race' ? .75 : 1; u.mb.value = mode === 'race' ? .16 + this.side * .5 : 0;
  }
  parts(dt) {
    const A = this.pgeo.attributes, P = A.position.array, C = A.col.array, Z = A.size.array; for (let i = 0; i < this.N; i++) { const p = this.P[i]; if (i >= this.N - 70) { const m = this.motes[i - this.N + 70], s = this.camS + 6 + ((m[2] - this.camS % 40 + 80) % 40), x = m[0] + Math.sin(this.time * .3 + m[3]) * 1.5; P[i * 3] = x + cx(s); P[i * 3 + 1] = hy(s) + 1 + m[1] + Math.sin(this.time * .5 + m[3] * 3) * .4; P[i * 3 + 2] = -s; C[i * 4] = 1.5; C[i * 4 + 1] = 1.3; C[i * 4 + 2] = .9; C[i * 4 + 3] = .4; Z[i] = .05; continue; }
      if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; const f = clamp(p.life / p.max * 2); C[i * 4] = p.r; C[i * 4 + 1] = p.g; C[i * 4 + 2] = p.b; C[i * 4 + 3] = p.a > .5 ? .55 + .45 * f : p.a * f; Z[i] = p.a > .5 ? p.size * f : p.size; } else Z[i] = 0; }
    A.position.needsUpdate = A.col.needsUpdate = A.size.needsUpdate = true;
  }
  render() {
    const R = this.r, q = (m, t) => { this.qm.material = m; R.setRenderTarget(t); R.render(this.qs, this.qc); }; R.info.reset(); this.fr = (this.fr | 0) + 1; R.shadowMap.autoUpdate = this.q > 1 || this.fr % (3 - this.q) === 0; R.setRenderTarget(this.rt); R.render(this.scene, this.cam); this.calls = R.info.render.calls; this.tris = R.info.render.triangles;
    this.mB.uniforms.t.value = this.rt.texture; q(this.mB, this.b1); const g = this.mG.uniforms, w = this.b1.width, h = this.b1.height; g.t.value = this.b1.texture; g.d.value.set(1.8 / w, 0); q(this.mG, this.b2); g.t.value = this.b2.texture; g.d.value.set(0, 1.8 / h); q(this.mG, this.b3);
    const u = this.mF.uniforms; u.t.value = this.rt.texture; u.dp.value = this.rt.depthTexture; u.bl.value = this.b3.texture; u.expo.value = this.th.expo; u.time.value = this.time % 10; q(this.mF, null);
  }
  /** 한 장을 실제로 그리는 데 걸리는 시간(ms) */
  cost() { const g = this.r.getContext(), p = new Uint8Array(4), f = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); f(); const t = performance.now(); for (let i = 0; i < 2; i++) { this.render(); f(); } return (performance.now() - t) / 2; }
  /** 트럭 머리 위 점을 화면 좌표로 */
  label(i, out) { const t = this.trucks[i]; tmp.copy(t.root.position); tmp.y += 3.9; tmp.project(this.cam); out.x = (tmp.x * .5 + .5) * innerWidth; out.y = (-tmp.y * .5 + .5) * innerHeight; return out; }
}
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), sunOff = new THREE.Vector3(14, 30, -36);
