// The film set: daylight, camera, fire and smoke, highlights, cutaway and a field to stand on.
// 1 unit = 1 metre. Make one set, then call its tools from draw(t).
import { THREE, stage, mesh } from "./kit.js";
import { film, sky, skyLight, puffs, paint, hash } from "./film.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const CYAN = 0x27e3ff;

/** Stage with sun, sky, film finish and effects. sunDir points at the sun. smoke/flame = how many puffs can show at once. */
export function outdoors({ fov = 38, sunDir = [0.5, 0.62, 0.6], shadow = 8, smoke: ns = 220, flame: nf = 200, ao = 0.25, bloom = 0.3 } = {}) {
  const st = stage({ fov, shadowSize: 4 }), { scene, camera } = st, fx = film(st, { ao, bloom }); scene.children.filter((o) => o.isLight).forEach((l) => scene.remove(l));
  const dir = V(...sunDir).normalize(), sun = new THREE.DirectionalLight(0xfff0d8, 3.4), dome = sky({ sun: dir.toArray() }); scene.add(dome); skyLight(st, dome, 0.85);
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.5, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; scene.add(sun, sun.target);
  scene.fog = new THREE.Fog(0xcfe2ee, 30, 420); const fill = new THREE.HemisphereLight(0xdcebf5, 0x9a8f80, 0.75), fire = new THREE.PointLight(0xff8a35, 0, 9, 1.6); scene.add(fill, fire);
  const smoke = puffs(ns), flame = puffs(nf, { fire: true }); scene.add(smoke, flame);

  const env0 = scene.environmentIntensity, range = (r) => { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); }; let indoors = false;
  /** First line of every draw(t): clears smoke, fire and lens effects, and drifts the clouds. */
  const begin = (t, drift = 0.35) => { smoke.begin(); flame.begin(); fx.set(); fire.intensity = 0; fill.intensity = 0.75; if (indoors) { indoors = false; fill.color.set(0xdcebf5); fill.groundColor.set(0x9a8f80); scene.environmentIntensity = env0; range(shadow); } dome.userData.u.shift.value.set(t * drift, 0); };
  /** Inside a car, a cabin or a machine: call it right after begin(). Softer, brighter fill, less sky, and finer shadows within r metres of the look-at point. */
  const inside = ({ r = 1.6, light = 1.9, sky: k = 0.5 } = {}) => { indoors = true; fill.intensity = light; fill.color.set(0xffeedd); fill.groundColor.set(0xb09c86); scene.environmentIntensity = k; range(r); };
  /** Camera at p looking at l. roll in radians tilts the picture, whichever way the camera faces; keep fov between 30 and 55. */
  const look = (p, l, roll = 0, f = fov) => { camera.position.set(...p); camera.up.copy(UP); camera.lookAt(...l); if (roll) camera.rotateZ(-roll); camera.fov = f; camera.near = 0.03; camera.updateProjectionMatrix(); dome.position.copy(camera.position); sun.target.position.set(...l); sun.position.copy(sun.target.position).addScaledVector(dir, 12); };
  /** Hand-held shake: add it to the camera position. 0.003 calm, 0.02 violent. */
  const shake = (p, t, a) => [p[0] + Math.sin(t * 47) * a + Math.sin(t * 83) * a * 0.6, p[1] + Math.cos(t * 59) * a + Math.sin(t * 97) * a * 0.5, p[2] + Math.sin(t * 71) * a];
  /** Fire turning to smoke, streaming from o along d. hot 0 = smoke only. */
  const plume = (t, o, d, { n = 26, len = 1.6, size = 0.2, grow = 0.7, hot = 1, smokeOp = 0.5, rate = 5, wind = [0, 0, 0], seed = 0 } = {}) => {
    for (let i = 0; i < n; i++) { const f = ((i / n + t * rate) % 1 + 1) % 1, h = (k) => hash(i * 3.7 + k + seed) - 0.5, s = len * f, P = [0, 1, 2].map((k) => o[k] + d[k] * s + wind[k] * f * f + h(k + 1) * grow * f * 0.5);
      if (f < 0.5 && hot) flame.put(...P, size * (0.7 + f * 1.8), hot * (1 - f * 2) * 0.85, i, f < 0.14 ? 0xffe9b0 : f < 0.3 ? 0xff9a35 : 0xd8431a); if (smokeOp) smoke.put(...P, size * (0.8 + f * 3.4), smokeOp * (1 - f) * Math.min(1, f * 6), i * 2.1 + t, 0xb9b4ae); } };
  /** One explosion at time t0. */
  const burst = (t, t0, o, { n = 24, r = 1, size = 0.5, life = 0.6, seed = 0, rise = 0.4, hot = 1 } = {}) => { const a = (t - t0) / life; if (a < 0 || a > 1) return; const e = 1 - Math.pow(1 - a, 3);
    for (let i = 0; i < n; i++) { const q = hash(i + seed) * 6.28, w = hash(i + seed + 50) * 2 - 1, k = r * e * (0.4 + 0.6 * hash(i + seed + 90)), m = Math.sqrt(1 - w * w), p = [o[0] + Math.cos(q) * m * k, o[1] + w * k + rise * e, o[2] + Math.sin(q) * m * k]; if (hot && a < 0.45) flame.put(...p, size * (0.6 + a), (1 - a / 0.45) * 0.9 * hot, i, a < 0.15 ? 0xfff0c0 : 0xff8430); smoke.put(...p, size * (0.8 + a * 1.6), 0.5 * (1 - a) * Math.min(1, a * 8), i, 0x9d978f); } };
  return { st, scene, camera, fx, sun, fill, fire, dome, smoke, flame, begin, inside, look, shake, plume, burst };
}

/** Light up the part being named: k 0..1. Give that part its own material (m.clone()), or everything sharing it lights up. */
export const highlight = (m, k, c = CYAN) => { if (!m.userData.c) m.userData.c = m.color.clone(); m.color.copy(m.userData.c).lerp(new THREE.Color(c), k * 0.7); m.emissive.set(c); m.emissiveIntensity = k * 0.32; };

/** Slice the near side off an object so we can see inside. Returns set(on). Everything past world z = cut disappears, with a glowing edge.
 *  keep = meshes that must stay whole (the parts you want to show). Materials with their own onBeforeCompile keep it. */
export function cutaway(root, cut, keep = []) {
  const cache = new Map(), skip = new Set(keep), list = [];
  const of = (m) => { if (!cache.has(m)) { const q = m.clone(); q.side = THREE.DoubleSide; q.customProgramCacheKey = () => `${m.customProgramCacheKey()}|cut${cut}`; q.onBeforeCompile = (h, g) => { m.onBeforeCompile(h, g); h.vertexShader = h.vertexShader.replace("void main() {", "varying float wz;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\nwz=(modelMatrix*vec4(transformed,1.)).z;"); h.fragmentShader = h.fragmentShader.replace("void main() {", `varying float wz;\nvoid main() {if(wz>${cut.toFixed(3)})discard;`).replace("#include <opaque_fragment>", `#include <opaque_fragment>\nvec3 fN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(wz>${(cut - 0.014).toFixed(3)}&&abs(dot(fN,viewMatrix[2].xyz))<.94)gl_FragColor=vec4(.15,.95,1.15,1.);`); }; cache.set(m, q); } return cache.get(m); };
  root.traverse((o) => { if (o.isMesh && !skip.has(o) && o.material.isMeshStandardMaterial) list.push([o, o.material, o.castShadow]); });
  return (on) => list.forEach(([o, m, s]) => { o.material = on ? of(m) : m; o.userData.noAO = on; o.castShadow = on ? false : s; });
}

/** Grass, trees and far hills, ground level at y. road = width of an asphalt strip along x, 0 for none. */
export function field({ y = 0, road = 0 } = {}) {
  const f = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial(o), N = (k) => hash(k * 1.31); f.position.y = y;
  const tex = (base, spots, blades, rep) => paint(1024, 1024, (g) => { g.fillStyle = base; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 260; i++) { const a = N(i) * 1024, b = N(i + 500) * 1024, s = 30 + N(i + 900) * 150, q = g.createRadialGradient(a, b, 0, a, b, s); q.addColorStop(0, spots[N(i + 77) > 0.5 ? 0 : 1]); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(a - s, b - s, 2 * s, 2 * s); } for (let i = 0; i < 26000; i++) { g.fillStyle = blades[N(i) > 0.5 ? 0 : 1]; g.fillRect(N(i + 3) * 1024, N(i + 9000) * 1024, 1.5, 4); } }, { repeat: rep });
  const flat = (geo, m, h) => { const o = mesh(geo, m); o.rotation.x = -Math.PI / 2; o.position.y = h; f.add(o); return o; };
  flat(new THREE.CircleGeometry(230, 72), std({ map: tex("#5f7a37", ["rgba(140,140,70,.3)", "rgba(40,66,26,.32)"], ["rgba(190,200,110,.22)", "rgba(20,36,12,.26)"], [26, 26]), roughness: 1 }), -0.03);
  if (road) flat(new THREE.PlaneGeometry(400, road), std({ map: tex("#6d6f70", ["rgba(120,120,118,.3)", "rgba(40,40,42,.3)"], ["rgba(220,220,215,.1)", "rgba(10,10,10,.16)"], [400 / 13, road / 13]), roughness: 0.93 }), 0);
  const tg = new THREE.IcosahedronGeometry(1, 2), p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * hash(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 40) * 7 + Math.round(p.getZ(i) * 40) * 13); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } tg.computeVertexNormals();
  const trees = new THREE.InstancedMesh(tg, std({ color: 0xffffff, roughness: 1 }), 900), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < 900; i++) { const a = N(i) * 6.283, r = 95 + N(i + 2000) * 55, s = 2.6 + N(i + 4000) * 3.2; let x = Math.cos(a) * r, z = Math.sin(a) * r; if (road && Math.abs(z) < road) { x *= 1.35; z += Math.sign(z || 1) * (road + 4); } q.setFromAxisAngle(UP, N(i + 60) * 6); mt.compose(V(x, s * 0.7, z), q, V(s, s * 1.25, s)); trees.setMatrixAt(i, mt); trees.setColorAt(i, col.setHSL(0.25 + 0.05 * N(i + 80), 0.34, 0.17 + 0.1 * N(i + 81))); } trees.frustumCulled = false; f.add(trees);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = mesh(new THREE.SphereGeometry(60, 32, 16), std({ color: 0x6f8a78, roughness: 1 })); h.scale.set(1.5, 0.22 + 0.12 * N(i), 1); h.position.set(Math.cos(a) * 195, -4, Math.sin(a) * 195); f.add(h); }
  f.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); return f;
}
