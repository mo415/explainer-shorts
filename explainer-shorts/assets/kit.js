// Explainer Shorts kit: a 1080x1920 3D stage whose every frame depends only on the time.
import * as THREE from "three";
import { RoomEnvironment } from "./RoomEnvironment.js";
export { THREE };

/* ---------- timing ---------- */
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
/** Start time of a word or, safer, a short phrase ("with five"). n picks a repeat. Throws if it isn't in the script. */
export function cue(phrase, n = 1) {
  const want = phrase.split(/\s+/).map(norm), W = window.WORDS;
  const hit = W.filter((_, i) => want.every((w, j) => W[i + j] && norm(W[i + j].w) === w))[n - 1];
  if (!hit) throw new Error(`cue: "${phrase}" #${n} is not in the voiceover`);
  return hit.s;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = {
  io: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
  back: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
  lin: (k) => k,
};
/** 0 to 1 over [t0, t0+d]. */
export const ramp = (t, t0, d, e = "io") => ease[e](clamp((t - t0) / d));
/** Goes up at t0, holds, comes down at t1. */
export const pulse = (t, t0, t1, d = 0.25) => ramp(t, t0, d, "out") * (1 - ramp(t, t1, d, "in"));
/** Keyframes: [[time, value, ease?], ...]. Values are numbers or arrays. The ease belongs to the arrival. */
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = "io"] = keys[i], [t0, v0] = keys[i - 1];
    if (t < t1) {
      const k = ease[e](clamp((t - t0) / (t1 - t0)));
      return Array.isArray(v1) ? v1.map((v, j) => lerp(v0[j], v, k)) : lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

/* ---------- stage ---------- */
export function stage({ fov = 30, shadowSize = 9 } = {}) {
  const canvas = document.getElementById("stage");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(1080, 1920, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.95;
  const camera = new THREE.PerspectiveCamera(fov, 1080 / 1920, 0.1, 300);
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 60 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xbfe0ff, 1.1);
  scene.add(rim, rim.target);
  /** Aim the camera; the lights follow, so every shot is lit the same way. */
  const aim = ([px, py, pz], [lx, ly, lz]) => {
    camera.position.set(px, py, pz); camera.lookAt(lx, ly, lz);
    key.target.position.set(lx, ly, lz); key.position.set(lx - 6, ly + 10, lz + 14);
    rim.target.position.set(lx, ly, lz); rim.position.set(lx + 9, ly + 2, lz + 5);
  };
  return { renderer, scene, camera, aim };
}

/* ---------- parts ---------- */
export const mat = {
  metal: (c, rough = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: rough }),
  paint: (c, rough = 0.45) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0, roughness: rough, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }),
  matte: (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0, roughness: 0.85 }),
};
export function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m;
}
/** A flat outline given thickness and soft edges, centred on z. */
export function slab(shape, depth, bevel = 0.04, segments = 18) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: segments });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}
export function poly(points) {
  const s = new THREE.Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s;
}
export function roundRect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
}
/** Chunky arrow pointing along +x, starting at 0. */
export function arrow(color, len = 1.5, thick = 0.34) {
  const h = thick / 2, k = thick * 1.25;
  return mesh(slab(poly([[0, -h], [len - k, -h], [len - k, -k], [len, 0], [len - k, k], [len - k, h], [0, h]]), 0.22, 0.05), mat.paint(color));
}
const tint = new THREE.Color();
/** Blend a material towards a highlight colour; k = 0 puts it back. */
export function glow(material, color, k, strength = 0.45) {
  if (!material.userData.base) material.userData.base = material.color.clone();
  tint.set(color); material.color.copy(material.userData.base).lerp(tint, k);
  if (material.emissive) { material.emissive.copy(tint); material.emissiveIntensity = k * strength; }
}

/* ---------- captions: short phrases, key words coloured ---------- */
const SMALL = new Set("a an the and or but so of in on at to by as for with its it's is are was that you can there's".split(" "));
function phrases(maxChars = window.CAPTION_CHARS || 17) {
  const out = []; let cur = [];
  const push = () => { if (cur.length) out.push(cur); cur = []; };
  for (const w of window.WORDS) {
    if (cur.length && (cur.map((x) => x.w).join(" ") + " " + w.w).length > maxChars) {
      const carry = []; // never leave a phrase hanging on "a" or "the"
      while (cur.length > 1 && SMALL.has(norm(cur.at(-1).w))) carry.unshift(cur.pop());
      push(); cur = carry;
    }
    cur.push(w); if (/[.,?!]$/.test(w.w)) push();
  }
  push();
  return out.map((g, i, all) => ({ words: g, s: g[0].s, e: all[i + 1] ? Math.min(all[i + 1][0].s, g.at(-1).e + 0.45) : g.at(-1).e + 0.35 }));
}

/** Start the Short. draw(t) must set everything from t alone. */
export function run({ stage: st, duration, keywords = [], draw }) {
  const list = phrases(), cap = document.getElementById("caption"), keys = new Set(keywords.map(norm));
  let shown = null, lastT = null;
  const frame = (t) => {
    if (t === lastT) return; lastT = t;
    draw(t); st.render ? st.render(t) : st.renderer.render(st.scene, st.camera);
    const p = list.find((x) => t >= x.s - 0.04 && t < x.e) || null;
    if (p !== shown) {
      shown = p; cap.replaceChildren();
      if (p) p.words.forEach((w) => { const el = document.createElement("span"); el.textContent = w.w.replace(/[.,]$/, ""); if (keys.has(norm(w.w))) el.className = "key"; cap.append(el); });
    }
    if (p) { const k = ease.out(clamp((t - p.s + 0.04) / 0.14)); cap.style.transform = `translateY(${(1 - k) * 22}px) scale(${0.94 + 0.06 * k})`; cap.style.opacity = 0.2 + 0.8 * k; }
  };
  const tl = gsap.timeline({ paused: true });
  tl.to({ p: 0 }, { p: 1, duration, ease: "none", onUpdate() { frame(tl.time()); } }, 0);
  window.addEventListener("hf-seek", (e) => frame(e.detail.time));
  frame(0);
  window.__timelines = window.__timelines || {}; window.__timelines.main = tl;
}
