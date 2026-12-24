// 숲 만들기: 땅, 나무, 고사리, 버섯, 이끼, 돌. 모두 코드로 만든 것이라 내려받는 그림이 없습니다.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './rules.js?v=2';

export const TRACK = 4.6, LANE = 1.4, CHUNK = 40;
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); const a = hash(X, Y), b = hash(X + 1, Y), c = hash(X, Y + 1), d = hash(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 7, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 3) * .15 + noise(x * 8.7, y * 8.7) * .08;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const cx = (s) => 6 * Math.sin(s / 95) + 2.2 * Math.sin(s / 43);
export const cxd = (s) => 6 / 95 * Math.cos(s / 95) + 2.2 / 43 * Math.cos(s / 43);
export const hy = (s) => 1.5 * Math.sin(s / 61) + .5 * Math.sin(s / 27);
export const halfRoad = (n) => n * TRACK / 2 + .9;
/** x는 길 가운데에서 잰 거리 */
export function ground(x, s, n) {
  const W = halfRoad(n), a = Math.abs(x), b = ss(W - .4, W + 8, a);
  const edge = (fbm(x * .16 + 50, s * .16) - .35);
  return hy(s) + (noise(x * .9, s * .9) - .5) * .16 + (noise(x * 3, s * 3) - .5) * .05 + b * (1.5 + 5.5 * edge) + ss(W + 8, 46, a) * 5;
}
const wetAt = (x, s) => ss(.56, .68, fbm(x * .22 + 9, s * .13 + 4));

function tileTex(size, fn, srgb, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const p = fn(x, y), i = (y * size + x) * 4; im.data[i] = p[0]; im.data[i + 1] = p[1]; im.data[i + 2] = p[2]; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 이어 붙여도 티 안 나는 잡음
function tileField(size, base, oct, seed) {
  const out = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2, amp *= .55) { tot += amp;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, X = Math.floor(u), Y = Math.floor(v), a = u - X, b = v - Y, U = a * a * (3 - 2 * a), V = b * b * (3 - 2 * b), h = (i, j) => hash((i % f) + seed * 91 + o * 17, (j % f) + seed * 37); out[y * size + x] += amp * ((h(X, Y) * (1 - U) + h(X + 1, Y) * U) * (1 - V) + (h(X, Y + 1) * (1 - U) + h(X + 1, Y + 1) * U) * V); } }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
export function makeTextures() {
  const S = 512, a = tileField(S, 8, 6, 1), b = tileField(S, 40, 3, 2), H = new Float32Array(S * S);
  for (let i = 0; i < H.length; i++) H[i] = a[i] * .6 + Math.pow(b[i], 1.6) * .6;
  const at = (x, y) => H[((y + S) % S) * S + (x + S) % S];
  const detail = tileTex(S, (x, y) => { const v = 95 + at(x, y) * 215; return [v, v, v]; }, true, 1);
  const normal = tileTex(S, (x, y) => { const k = 7, dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(dx, dy, 1); return [(dx / l * .5 + .5) * 255, (-dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255]; }, false, 1);
  const c = tileField(256, 6, 5, 4), bark = tileTex(256, (x, y) => { const r = Math.pow(Math.abs(Math.sin((x / 256 * 14 + c[y * 256 + x] * 2.4) * Math.PI)), .5), v = 60 + 150 * r * (.55 + c[y * 256 + x] * .7); return [v, v * .96, v * .9]; }, true, 1);
  return { detail, normal, bark };
}
const col = new THREE.Color();
function paint(geo, fn) { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i), i); col.toArray(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }
const plain = (g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; };
const flat = (hex) => (c) => c.set(hex);

function grassGeo() { // 풀잎 7장
  const P = [], C = [], r = rng(3), lo = new THREE.Color('#2c3d12'), hi = new THREE.Color('#9db33d');
  for (let k = 0; k < 7; k++) { const a = r() * 6.28, d = r() * .22, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .35 + r() * .55, w = .025 + r() * .02, la = r() * 6.28, lean = .12 + r() * .3, lx = Math.cos(la) * lean, lz = Math.sin(la) * lean, nx = -Math.sin(la) * w, nz = Math.cos(la) * w;
    const L = [[x - nx, 0, z - nz], [x + nx, 0, z + nz], [x + lx * .35 - nx * .8, h * .6, z + lz * .35 - nz * .8], [x + lx * .35 + nx * .8, h * .6, z + lz * .35 + nz * .8], [x + lx, h, z + lz]];
    for (const t of [[0, 1, 2], [2, 1, 3], [2, 3, 4]]) for (const i of t) { P.push(...L[i]); col.copy(lo).lerp(hi, L[i][1] / .9).toArray(C, C.length); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
}
function fernGeo() { // 고사리: 휘어진 줄기마다 잎이 마주 난다
  const P = [], C = [], N = [], r = rng(8), lo = new THREE.Color('#1f3a14'), hi = new THREE.Color('#78a838'), v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  for (let f = 0; f < 8; f++) { const a = f / 8 * 6.28 + r() * .5, len = 1.7 + r() * .9, up = .9 + r() * .7, dir = [Math.cos(a), Math.sin(a)], pt = (t) => [dir[0] * len * t, up * Math.sin(t * 2.1) * (1.15 - t * .35), dir[1] * len * t];
    for (let i = 1; i < 13; i++) { const t = i / 13, p = pt(t), q = pt(t + .06), l = .52 * Math.sin(Math.min(1, t * 1.7) * 1.57) * (1.06 - t);
      for (const sd of [-1, 1]) { const tip = [p[0] - dir[1] * l * sd + dir[0] * l * .45, p[1] - l * .28, p[2] + dir[0] * l * sd + dir[1] * l * .45]; const tri = [p, q, tip]; if (sd < 0) tri.reverse(); t1.fromArray(tri[1]).sub(v.fromArray(tri[0])); t2.fromArray(tri[2]).sub(v); t1.cross(t2).normalize(); if (t1.y < 0) t1.negate(); t1.y += .6; t1.normalize();
        for (const k of tri) { P.push(...k); N.push(t1.x, t1.y, t1.z); col.copy(lo).lerp(hi, t * .8 + r() * .25).toArray(C, C.length); } } } }
  const g = new THREE.BufferGeometry(); for (const [n, d] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, 3)); return g;
}
export function mushGeo(cap = '#ddd0b4', dots = false) {
  const V = (a) => a.map((p) => new THREE.Vector2(p[0], p[1]));
  const stem = paint(plain(new THREE.LatheGeometry(V([[.17, 0], [.13, .2], [.1, .6], [.11, .95], [.16, 1.05]]), 14)), (c, x, y) => c.set('#efe6d2').multiplyScalar(.62 + y * .36));
  const gill = paint(plain(new THREE.LatheGeometry(V([[.12, 1.02], [.35, .98], [.62, .93]]), 22)), (c, x, y, z) => c.set('#b59a78').multiplyScalar(.7 + .3 * Math.abs(Math.sin(Math.atan2(z, x) * 22))));
  const top = paint(plain(new THREE.LatheGeometry(V([[.62, .93], [.665, .97], [.64, 1.06], [.5, 1.23], [.3, 1.35], [.1, 1.4], [0, 1.41]]), 22)), (c, x, y) => c.set(cap).multiplyScalar(.72 + (y - .93) * .75));
  const parts = [stem, gill, top];
  if (dots) { const r = rng(4); for (let i = 0; i < 11; i++) { const a = r() * 6.28, d = .12 + r() * .43, g = new THREE.SphereGeometry(.035 + r() * .045, 7, 5); g.scale(1, .5, 1); g.translate(Math.cos(a) * d, 1.4 - d * d * 1.02, Math.sin(a) * d); parts.push(paint(plain(g), flat('#fff4df'))); } }
  return mergeGeometries(parts);
}
export function rockGeo(seed, moss = true) {
  let g = new THREE.IcosahedronGeometry(1, 7); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + (fbm(x * 1.3 + seed * 5 + 20, z * 1.3 + y * 1.7 + 20) - .5) * .95 + (noise(x * 6 + 40 + seed, y * 6 + z * 6 + 40) - .5) * .09; p.setXYZ(i, x * n * 1.15, y * n * .85, z * n); }
  g.computeVertexNormals(); const N = g.attributes.normal;
  return paint(g, (c, x, y, z, i) => { const m = moss ? ss(.25, .6, N.getY(i) + (noise(x * 4 + 30, z * 4 + 30) - .5) * .7) : 0, v = .75 + noise(x * 5 + 9, y * 5 + z * 3 + 9) * .5; c.set('#7f7a70').multiplyScalar(v); col2.set('#66782a').multiplyScalar(.6 + noise(x * 9 + 9, z * 9 + 9) * .7); c.lerp(col2, m); });
}
const col2 = new THREE.Color();
function trunkGeo() {
  const g = new THREE.CylinderGeometry(2.5, 3, 44, 40, 26, true); g.translate(0, 22, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), fl = Math.exp(-y / 2.6), k = 1 + fl * (.55 + .5 * Math.cos(a * 5 + 1)) + (noise(Math.cos(a) * 5 + 30, Math.sin(a) * 5 + y * .12 + 30) - .5) * .16; p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 7);
  return paint(g, (c, x, y, z) => { const m = ss(7, .5, y + noise(x + 50, z + y * .4 + 50) * 7 - 3); c.set('#7b6250').lerp(col2.set('#7d9434'), m * .8); });
}
function pebbleGeo() { const g = new THREE.IcosahedronGeometry(1, 1); g.scale(1, .55, .8); g.deleteAttribute('uv'); return paint(g, flat('#ffffff')); }
function leafGeo() { const s = new THREE.Shape(); s.moveTo(0, -.5); s.quadraticCurveTo(.42, 0, 0, .55); s.quadraticCurveTo(-.42, 0, 0, -.5); const g = new THREE.ShapeGeometry(s, 5); g.rotateX(-1.57); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * .5 + p.getZ(i) ** 2 * .35); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(plain(g), flat('#ffffff')); }
function flowerGeo() { const parts = [paint(plain(new THREE.CylinderGeometry(.012, .016, .5, 4).translate(0, .25, 0)), flat('#5a7a2a'))]; for (let i = 0; i < 5; i++) { const g = new THREE.SphereGeometry(.07, 6, 5); g.scale(1, .35, .7); g.translate(.07, .51, 0); g.rotateY(i * 1.257); parts.push(paint(plain(g), flat('#f3ecff'))); } parts.push(paint(plain(new THREE.SphereGeometry(.035, 6, 5).translate(0, .53, 0)), flat('#f3c33a'))); return mergeGeometries(parts); }

export class Forest {
  constructor(scene, tex) {
    this.scene = scene; this.tex = tex; this.root = new THREE.Group(); scene.add(this.root); this.wind = { value: 0 }; this.wet = { value: 0 }; this.chunks = [];
    const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o });
    const sway = (m, amt) => { m.onBeforeCompile = (sh) => { sh.uniforms.uWind = this.wind; sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; float w = sin(uWind*1.7 + ip.x*.35 + ip.z*.27) + .5*sin(uWind*3.9 + ip.z*.9);
      transformed.x += w*${amt.toFixed(3)}*position.y; transformed.z += w*${(amt * .5).toFixed(3)}*position.y;
      #endif`); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; m.customProgramCacheKey = () => 'sway' + amt; return m; };
    this.mat = {
      ground: std({ map: tex.detail, normalMap: tex.normal, normalScale: new THREE.Vector2(1.3, 1.3), envMapIntensity: 1 }),
      grass: sway(std({ side: THREE.DoubleSide, roughness: .75 }), .055), fern: sway(std({ side: THREE.DoubleSide, roughness: .6 }), .03), mush: std({ roughness: .5 }), rock: std({ normalMap: null }), trunk: std({ map: tex.bark, bumpMap: tex.bark, bumpScale: 6 }), leaf: std({ side: THREE.DoubleSide, roughness: .55 }),
    };
    this.mat.ground.onBeforeCompile = (sh) => { sh.uniforms.uWet = this.wet;
      sh.vertexShader = 'attribute float wet; varying float vWet;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = wet;');
      sh.fragmentShader = 'uniform float uWet; varying float vWet;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `vec3 d1 = texture2D(map, vMapUv).rgb, d2 = texture2D(map, vMapUv*.23+.37).rgb; diffuseColor.rgb *= d1*d2*2.6;
          float W = smoothstep(.28 - uWet*.25, .62, vWet + (d2.r-.5)*.45); diffuseColor.rgb *= mix(1., .42, W);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .1, W);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, W*.86));'); };
    this.geo = { grass: grassGeo(), fern: fernGeo(), mush: mushGeo(), mush2: mushGeo('#c98a4c'), rock: rockGeo(1), rock2: rockGeo(2), trunk: trunkGeo(), pebble: pebbleGeo(), leaf: leafGeo(), flower: flowerGeo() };
  }
  build(n, len, density) {
    this.clear(); this.n = n; const k0 = -3, k1 = Math.ceil((len + 100) / CHUNK);
    for (let k = k0; k < k1; k++) this.chunks.push(this.chunk(k, n, density));
  }
  clear() { for (const c of this.chunks) { this.root.remove(c); c.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.userData.own) o.geometry.dispose(); }); } this.chunks = []; }
  chunk(k, n, den) {
    const G = new THREE.Group(), s0 = k * CHUNK, r = rng(k * 7919 + 77), W = halfRoad(n); G.userData.s = s0 + CHUNK / 2;
    // 땅
    const X = []; for (let i = 0; i <= 70; i++) { const u = i / 35 - 1; X.push(Math.sign(u) * (Math.abs(u) * (W + 6) + Math.pow(Math.abs(u), 4) * 34)); }
    const R = 44, P = [], U = [], C = [], T = [], I = [], a = new THREE.Color(), b = new THREE.Color();
    for (let j = 0; j <= R; j++) for (const x of X) { const s = s0 + j / R * CHUNK, y = ground(x, s, n), e = Math.abs(x) - W; P.push(x + cx(s), y, -s); U.push((x + cx(s)) / 5, s / 5);
      const m = ss(-.6, 1.2, e + (fbm(x * .5 + 5, s * .5) - .5) * 5), lane = Math.abs(((x + n * TRACK / 2) % TRACK + TRACK) % TRACK - TRACK / 2), mid = e < 0 ? ss(2.05, 2.5, lane + .15 + (noise(x * 2, s * 1.1) - .5) * .7) * .8 : 0;
      a.set('#765239').lerp(b.set('#a17c55'), fbm(x * .4, s * .4 + 30)); if (e < 0) a.multiplyScalar(1 - .3 * Math.max(0, 1 - Math.abs(Math.abs(lane) - .85 + (noise(s * .3, x > 0 ? 3 : 8) - .5) * .5) * 3.2)); b.set('#667a26').lerp(col2.set('#95a03a'), noise(x * .35 + 3, s * .35)); if (noise(x * .2 + 80, s * .2) > .62) b.lerp(col2.set('#6a5430'), .5); a.lerp(b, Math.max(m, mid)); a.toArray(C, C.length); T.push(wetAt(x, s) * (1 - Math.max(m, mid))); }
    const w = X.length; for (let j = 0; j < R; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('wet', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I);
    // 이음매가 보이지 않게 법선은 식으로 구한다
    const N = new Float32Array(P.length), v = new THREE.Vector3(); let q = 0; for (let j = 0; j <= R; j++) for (const x of X) { const s = s0 + j / R * CHUNK, e = .25; v.set(-(ground(x + e, s, n) - ground(x - e, s, n)) / (2 * e), 1, (ground(x, s + e, n) - ground(x, s - e, n)) / (2 * e)).normalize().toArray(N, q); q += 3; }
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); const gm = new THREE.Mesh(g, this.mat.ground); gm.receiveShadow = true; gm.userData.own = 1; G.add(gm);
    // 식물 심기
    const o = new THREE.Object3D(), put = (geo, mat, cnt, fn, shadow, tint) => { const m = new THREE.InstancedMesh(geo, mat, cnt); let i = 0; for (let t = 0; t < cnt; t++) { o.rotation.set(0, r() * 6.28, 0); o.scale.setScalar(1); const p = fn(t); if (!p) continue; const [x, s, sc, dy = 0, tilt = 0] = p; o.position.set(x + cx(s), ground(x, s, n) + dy, -s); o.rotation.z = (r() - .5) * tilt; o.rotation.x = (r() - .5) * tilt; o.scale.multiplyScalar(sc); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) { tint(col); m.setColorAt(i, col); } i++; } m.count = m.userData.full = i; m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); return m; };
    const side = () => r() < .5 ? -1 : 1, S = () => s0 + r() * CHUNK, bank = (from, to, pow = 1) => side() * (W + from + Math.pow(r(), pow) * (to - from));
    put(this.geo.grass, this.mat.grass, Math.round(1500 * den), () => { const x = bank(-.4, 15, 1.6), s = S(); return fbm(x * .3 + 11, s * .3) < .42 ? null : [x, s, .55 + r() * .75]; }, false, (c) => c.setHSL(.2 + r() * .07, .5, .62 + r() * .3));
    put(this.geo.grass, this.mat.grass, Math.round(170 * den), () => { const t = Math.floor(r() * (n + 1)), x = (t - n / 2) * TRACK + (r() - .5) * .5; return [x, S(), .3 + r() * .3]; }, false, (c) => c.setHSL(.21, .5, .8));
    put(this.geo.fern, this.mat.fern, Math.round(34 * den) + 6, () => { const x = bank(1.6, 20); return [x, S(), 1 + r() * 1.3, -.05, .25]; }, true, (c) => c.setHSL(.24 + r() * .05, .35, .7 + r() * .25));
    const mc = []; for (let i = 0; i < 5; i++) mc.push([bank(.5, 6), S()]);
    for (const gg of [this.geo.mush, this.geo.mush2]) put(gg, this.mat.mush, 14, () => { const c = mc[Math.floor(r() * 5)]; const x = c[0] + (r() - .5) * 2.2; return Math.abs(x) < W + .25 ? null : [x, c[1] + (r() - .5) * 2.2, .5 + r() * r() * 1.7, -.05, .4]; }, true);
    for (const gg of [this.geo.rock, this.geo.rock2]) put(gg, this.mat.rock, 4, (t) => { const big = t === 0 && r() < .6, sc = big ? 2.6 + r() * 1.8 : .4 + r() * 1.1; return [bank(big ? sc * 1.1 + .6 : .8, 13), S(), sc, sc * .1, .5]; }, true);
    put(this.geo.trunk, this.mat.trunk, 13, (t) => { const near = t < 3; return [side() * (near ? W + 9 + r() * 7 : W + 17 + r() * 34), s0 + (t + r()) / 13 * CHUNK, near ? .75 + r() * .5 : .45 + r() * .75, -.6, .05]; }, true, (c) => c.setHSL(.08, .1, .75 + r() * .25));
    put(this.geo.pebble, this.mat.leaf, 170, () => { const x = (r() * 2 - 1) * (W + 1); return [x, S(), .03 + r() * r() * .13, .01, .6]; }, false, (c) => c.setHSL(.08, .12, .3 + r() * .4));
    put(this.geo.leaf, this.mat.leaf, 130, () => { const x = (r() * 2 - 1) * (W + 5); return [x, S(), .16 + r() * .2, .03, .8]; }, false, (c) => c.setHSL(.05 + r() * .09, .6, .25 + r() * .22));
    put(this.geo.flower, this.mat.mush, 12, () => [bank(0, 6), S(), .7 + r() * .6, 0, .3], false, (c) => c.setHSL(.75 + r() * .2, .6, .85));
    this.root.add(G); return G;
  }
  /** 풀·돌 수를 바로 줄인다 (k: 0~1) */
  thin(k, far) { this.far = far; for (const c of this.chunks) for (const m of c.children) if (m.isInstancedMesh && m.userData.full > 20) m.count = Math.ceil(m.userData.full * k); }
  update(t, s, back) { this.wind.value = t; const f = this.far || 135; for (const c of this.chunks) { const d = (c.userData.s - s) * (back ? -1 : 1); c.visible = d > -22 && d < f; } }
}
