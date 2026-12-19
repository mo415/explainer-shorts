// Parachutes, landing gear and the airfield.
import { THREE, mesh } from "./assets/kit.js";
import { worn, paint, hash } from "./assets/film.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z), std = (o) => new THREE.MeshStandardMaterial(o), UP = V(0, 1, 0);

/** A round parachute. place(attach, dir, open, t): attach = where the lines meet, dir = which way it trails, open 0..1 */
export function makeChute(R, L, gores, colors, lineR = 0.006) {
  const grp = new THREE.Group(), nu = gores * 6, nv = 16, n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), C = new Float32Array(n * 3), I = [], cols = colors.map((c) => new THREE.Color(c));
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const i = v * (nu + 1) + u, c = cols[Math.floor(Math.min(u, nu - 1) / 6) % cols.length], sh = (u % 6 === 0 ? 0.62 : 1) * (v % 5 === 0 ? 0.88 : 1); C.set([c.r * sh, c.g * sh, c.b * sh], i * 3); if (u < nu && v < nv && v > 0) I.push(i, i + nu + 1, i + 1, i + 1, i + nu + 1, i + nu + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  const m = mesh(g, std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.0 })); m.frustumCulled = false; grp.add(m);
  const lm = std({ color: 0xd8d3c4, roughness: 0.9 }), lg = new THREE.CylinderGeometry(lineR, lineR, 1, 5); lg.translate(0, 0.5, 0); const lines = []; for (let i = 0; i < gores; i++) { const l = mesh(lg, lm); lines.push(l); grp.add(l); }
  grp.place = (at, dir, open, t) => {
    const d = dir.clone().normalize(); grp.position.copy(at).addScaledVector(d, L); grp.quaternion.setFromUnitVectors(UP, d); const rad = (ph) => Math.sin(ph) * (0.05 + 0.95 * open), stretch = 1 + 0.9 * (1 - open);
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const i = (v * (nu + 1) + u) * 3, ph = 0.1 + (v / nv) * 1.5, a = (u / nu) * Math.PI * 2, sc = Math.abs(Math.sin(a * gores / 2)), puff = 1 + 0.07 * sc * Math.sin(ph), wob = 1 + (0.02 + 0.1 * (1 - open)) * Math.sin(a * 3 + t * 13 + v * 0.5), r = R * rad(ph) * puff * wob; P[i] = Math.cos(a) * r; P[i + 2] = Math.sin(a) * r; P[i + 1] = R * (0.82 * Math.cos(ph) * stretch) + (v === nv ? 0.07 * R * sc * open : 0); }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const o = V(0, -L, 0); lines.forEach((l, k) => { const i = (nv * (nu + 1) + k * 6) * 3, e = V(P[i], P[i + 1], P[i + 2]); l.position.copy(o); const q = e.sub(o); l.scale.set(1, q.length(), 1); l.quaternion.setFromUnitVectors(UP, q.normalize()); });
  };
  return grp;
}

export function makeGear(M) {
  const g = new THREE.Group(), wheel = (x, z, r, top) => { const t = mesh(new THREE.TorusGeometry(r * 0.72, r * 0.3, 16, 40), M.rubber); t.position.set(x, -1.9 + r, z); g.add(t); const h = mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, r * 0.4, 28), M.steel); h.rotation.x = Math.PI / 2; h.position.copy(t.position); g.add(h); const s = mesh(new THREE.CylinderGeometry(0.055, 0.045, top + 1.9 - r, 18), M.steel); s.position.set(x, (top - 1.9 + r) / 2, z + (z ? -Math.sign(z) * 0.14 : 0.14)); g.add(s); const d = mesh(new THREE.BoxGeometry(0.7, 0.45, 0.025), M.skin); d.position.set(x + 0.1, top - 0.28, z + (z ? Math.sign(z) * 0.28 : 0.3)); g.add(d); };
  wheel(3.0, 0, 0.27, -0.5); wheel(-4.4, 1.25, 0.38, -0.4); wheel(-4.4, -1.25, 0.38, -0.4); return g;
}

/** Runway, grass, trees and hills, ground level at y = -1.9 */
export function makeField() {
  const f = new THREE.Group(); f.position.y = -1.9; const N = (k) => hash(k * 1.31);
  const grassT = paint(1024, 1024, (g) => { g.fillStyle = "#5f7a37"; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 260; i++) { const x = N(i) * 1024, y = N(i + 500) * 1024, s = 30 + N(i + 900) * 150, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, N(i + 77) > 0.5 ? "rgba(140,140,70,.3)" : "rgba(40,66,26,.32)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - s, y - s, 2 * s, 2 * s); } for (let i = 0; i < 26000; i++) { g.fillStyle = N(i) > 0.5 ? "rgba(190,200,110,.22)" : "rgba(20,36,12,.26)"; g.fillRect(N(i + 3) * 1024, N(i + 9000) * 1024, 1.5, 4); } }, { repeat: [26, 26] });
  const grass = mesh(new THREE.CircleGeometry(230, 72), std({ map: grassT, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; f.add(grass);
  const roadT = worn("#6d6f70", { seed: 31, stains: 120, scratches: 500, dark: 0.3 }); roadT.repeat.set(16, 2); const road = mesh(new THREE.PlaneGeometry(400, 26), std({ map: roadT, roughness: 0.93 })); road.rotation.x = -Math.PI / 2; f.add(road);
  const paintM = std({ color: 0xe9e6da, roughness: 0.9 }), yl = std({ color: 0xe0b02c, roughness: 0.9 }); for (const z of [-11.5, 11.5]) { const l = mesh(new THREE.PlaneGeometry(400, 0.35), paintM); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.012, z); f.add(l); } const cl = mesh(new THREE.PlaneGeometry(400, 0.18), yl); cl.rotation.x = -Math.PI / 2; cl.position.set(0, 0.012, 0); f.add(cl); for (let i = 0; i < 30; i++) { const s = mesh(new THREE.PlaneGeometry(0.05, 26), std({ color: 0x3e4041, roughness: 1 })); s.rotation.x = -Math.PI / 2; s.position.set(-90 + i * 6, 0.01, 0); f.add(s); }
  const tg = new THREE.IcosahedronGeometry(1, 2); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * hash(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 40) * 7 + Math.round(p.getZ(i) * 40) * 13); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } tg.computeVertexNormals(); }
  const trees = new THREE.InstancedMesh(tg, std({ color: 0xffffff, roughness: 1 }), 900), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); for (let i = 0; i < 900; i++) { const a = N(i) * 6.283, r = 95 + N(i + 2000) * 55, s = 2.6 + N(i + 4000) * 3.2, z = Math.sin(a) * r, x = Math.cos(a) * r; q.setFromAxisAngle(UP, N(i + 60) * 6); mt.compose(V(Math.abs(z) < 24 ? x * 1.35 : x, s * 0.7, Math.abs(z) < 24 ? z + Math.sign(z || 1) * 30 : z), q, V(s, s * 1.25, s)); trees.setMatrixAt(i, mt); trees.setColorAt(i, col.setHSL(0.25 + 0.05 * N(i + 80), 0.34, 0.17 + 0.1 * N(i + 81))); } trees.frustumCulled = false; f.add(trees);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = mesh(new THREE.SphereGeometry(60, 32, 16), std({ color: 0x6f8a78, roughness: 1 })); h.scale.set(1.5, 0.22 + 0.12 * N(i), 1); h.position.set(Math.cos(a) * 195, -4, Math.sin(a) * 195); f.add(h); }
  const hangar = new THREE.Group(); const hb = mesh(new THREE.CylinderGeometry(9, 9, 26, 40, 1, false, 0, Math.PI), std({ map: worn("#9aa3a8", { seed: 44, panels: 16 }), metalness: 0.4, roughness: 0.6 })); hb.rotation.set(0, 0, Math.PI / 2); hangar.add(hb); const door = mesh(new THREE.BoxGeometry(16, 6, 0.3), std({ color: 0x4c555b, roughness: 0.8 })); hangar.position.set(-34, 0, -46); hangar.add(door); door.position.set(0, 2.6, 8.4); f.add(hangar);
  f.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); return f;
}
