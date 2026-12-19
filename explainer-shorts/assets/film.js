// The film look: real sky light, soft contact shadows, glow, worn surfaces, smoke and fire.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;

/** Sky dome with a sun, high haze and a moving cloud deck below. */
export function sky({ sun = [0.55, 0.5, 0.65], top = 0x1c5fb4, horizon = 0xa9d0ee, ground = 0x4f7fa6 } = {}) {
  const u = { sun: { value: new THREE.Vector3(...sun).normalize() }, top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, gr: { value: new THREE.Color(ground) }, shift: { value: new THREE.Vector2() } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;uniform vec3 sun,top,hor,gr;uniform vec2 shift;${NOISE}
    void main(){vec3 v=normalize(d);float s=max(dot(v,sun),0.);vec3 c=mix(hor,top,pow(clamp(v.y,0.,1.),.55));
    if(v.y>0.02){vec2 p=v.xz/(v.y+.12)*.9+shift*.05;float k=smoothstep(.52,.85,fbm(p*vec2(1.,2.2)));c=mix(c,vec3(1.),k*.5*smoothstep(.02,.3,v.y));}
    if(v.y<0.){vec2 p=v.xz/(-v.y+.035)*1.15+shift;float n=fbm(p),k=smoothstep(.34,.66,n);float lit=clamp((n-fbm(p+sun.xz*.14))*4.+.62,0.,1.);
      vec3 cl=mix(vec3(.47,.56,.68),vec3(1.,.98,.95),lit);vec3 land=mix(gr*.55,gr,fbm(p*3.));c=mix(hor,mix(land,cl,k),smoothstep(0.,.16,-v.y));}
    c+=vec3(1.,.93,.8)*(pow(s,900.)*7.+pow(s,26.)*.28+pow(s,5.)*.1);gl_FragColor=vec4(c,1.);}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 32), m); mesh.frustumCulled = false; mesh.userData.u = u; mesh.userData.noAO = true; return mesh;
}

/** Light the scene from its own sky. */
export function skyLight(st, dome, intensity = 0.85) {
  const s = new THREE.Scene(); const c = new THREE.Mesh(dome.geometry, dome.material); s.add(c);
  const pm = new THREE.PMREMGenerator(st.renderer); st.scene.environment = pm.fromScene(s, 0, 0.1, 2000).texture; st.scene.environmentIntensity = intensity;
}

/** Canvas helper: returns a texture from a drawing function. */
export function paint(w, h, draw, { color = true, repeat } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Worn surface: base colour with stains, streaks, scratches and, if asked, panel lines with rivets. */
export function worn(base, { w = 1024, h = 1024, panels = 0, stains = 60, scratches = 160, seed = 1, dark = 0.22, streak = true } = {}) {
  return paint(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); let n = seed * 100; const r = () => hash(n++);
    for (let i = 0; i < stains; i++) { const x = r() * w, y = r() * h, s = (0.04 + r() * 0.2) * w, q = g.createRadialGradient(x, y, 0, x, y, s), k = r() > 0.45 ? "0,0,0" : "255,255,255"; q.addColorStop(0, `rgba(${k},${dark * 0.5 * r()})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
    if (streak) for (let i = 0; i < stains; i++) { g.fillStyle = `rgba(20,16,12,${0.05 * r()})`; g.fillRect(r() * w, r() * h, (0.03 + r() * 0.16) * w, 2 + r() * 10); }
    if (panels) { const line = (x, y, lw, lh) => { g.fillStyle = "rgba(10,14,20,.55)"; g.fillRect(x, y, lw, lh); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x + (lw < lh ? 2 : 0), y + (lw < lh ? 0 : 2), lw, lh); };
      for (let i = 0; i < panels; i++) { const x = Math.round((i + 0.2 + r() * 0.6) * w / panels); line(x, 0, 2, h); for (let y = 6; y < h; y += 15) { g.fillStyle = "rgba(10,14,20,.4)"; g.fillRect(x - 8, y, 3, 3); g.fillRect(x + 8, y, 3, 3); } }
      for (let i = 0; i < panels; i++) { const y = r() * h, x = r() * w; line(x, y, (0.1 + r() * 0.3) * w, 2); } for (let i = 0; i < panels * 1.5; i++) { const x = r() * w, y = r() * h, a = 30 + r() * 80, b = 24 + r() * 50; g.strokeStyle = "rgba(10,14,20,.5)"; g.lineWidth = 2; g.strokeRect(x, y, a, b); } }
    for (let i = 0; i < scratches; i++) { g.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.22 * r()})` : `rgba(0,0,0,${0.22 * r()})`; g.lineWidth = 0.5 + r(); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 26); g.stroke(); }
  });
}
/** Soft bumps for cloth folds (stretch them with sx, sy) or cast metal. */
export function bumps(sx = 6, sy = 18, size = 256, seed = 3) {
  return paint(size, size, (g) => { const d = g.createImageData(size, size); const per = (v, p) => ((v % p) + p) % p;
    const vn = (x, y, px, py) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, q = y - j, s = f * f * (3 - 2 * f), t = q * q * (3 - 2 * q), H = (a, b) => hash(per(a, px) * 57 + per(b, py) * 131 + seed); return (H(i, j) * (1 - s) + H(i + 1, j) * s) * (1 - t) + (H(i, j + 1) * (1 - s) + H(i + 1, j + 1) * s) * t; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let v = 0, a = 0.55, px = sx, py = sy; for (let o = 0; o < 4; o++) { v += a * vn((x / size) * px, (y / size) * py, px, py); px *= 2; py *= 2; a *= 0.5; } const k = (y * size + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v * 255; d.data[k + 3] = 255; } g.putImageData(d, 0, 0); }, { color: false });
}

/** Flight-suit style cloth: mottled colour, weave and stitched seams. */
export function cloth(base, seed = 1) {
  return paint(512, 512, (g) => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); let n = seed * 50; const r = () => hash(n++);
    for (let i = 0; i < 160; i++) { const x = r() * 512, y = r() * 512, s = 14 + r() * 70, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, r() > 0.5 ? `rgba(0,0,0,${0.2 * r()})` : `rgba(255,245,210,${0.15 * r()})`); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let i = 0; i < 512; i += 4) { g.fillStyle = "rgba(0,0,0,.07)"; g.fillRect(i, 0, 1, 512); g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(0, i, 512, 1); }
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(254, 0, 3, 512); for (let y = 0; y < 512; y += 12) { g.fillStyle = "rgba(230,225,190,.5)"; g.fillRect(246, y, 2, 7); g.fillRect(262, y, 2, 7); } });
}

/** A cloud of soft sprites. Each frame: p.begin(), then p.put(x, y, z, size, opacity, spin, color) for each puff. */
export function puffs(count, { color = 0xffffff, fire = false } = {}) {
  const tex = paint(256, 256, (g) => { for (let i = 0; i < 70; i++) { const a = hash(i) * 6.28, r = Math.pow(hash(i + 99), 0.7) * 74, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = 18 + hash(i + 7) * 36, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(255,255,255,${0.1 + 0.12 * hash(i + 31)})`); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } });
  const grp = new THREE.Group(), list = [];
  for (let i = 0; i < count; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !fire })); s.visible = false; grp.add(s); list.push(s); }
  let used = 0;
  grp.put = (x, y, z, size, op, spin = 0, c) => { const s = list[used++]; if (!s || op <= 0.004) return; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(size); s.material.opacity = op; s.material.rotation = spin; if (c !== undefined) s.material.color.set(c); };
  grp.begin = () => { used = 0; list.forEach((s) => (s.visible = false)); };
  return grp;
}

/** Turns on the film finish. Returns an object whose set() changes it per shot. */
export function film(st, { ao = 0.35, bloom = 0.35 } = {}) {
  const { renderer, scene, camera } = st; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const rt = new THREE.WebGLRenderTarget(1080, 1920, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt);
  comp.setPixelRatio(1); comp.setSize(1080, 1920); comp.addPass(new RenderPass(scene, camera));
  let g = null; if (ao) { g = new GTAOPass(scene, camera, 1080, 1920); g.updateGtaoMaterial({ radius: ao, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 10 }); g.blendIntensity = 0.95; g.normalMaterial.side = THREE.DoubleSide; comp.addPass(g);
    const draw = g.render.bind(g); // smoke, glass and sky must not cast contact shadows
    g.render = (...a) => { const off = []; scene.traverseVisible((o) => { if (o.isSprite || o.userData.noAO) off.push(o); }); off.forEach((o) => (o.visible = false)); draw(...a); off.forEach((o) => (o.visible = true)); }; }
  const b = new UnrealBloomPass(new THREE.Vector2(540, 960), bloom, 0.55, 1.0); comp.addPass(b); comp.addPass(new OutputPass());
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, flash: { value: 0 }, blur: { value: new THREE.Vector2() }, zoom: { value: 0 } },
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,flash,zoom;uniform vec2 blur;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.13)*43758.5453);}
    void main(){vec3 c=vec3(0.);float j=h(u*991.)-.5;for(int i=0;i<9;i++){float k=(float(i)+j)/8.-.5;c+=texture2D(tDiffuse,u+blur*k+(u-.5)*zoom*k).rgb;}c/=9.;
    float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.2);c=mix(c,c*c*(3.-2.*c),.35);c*=mix(vec3(.94,.99,1.06),vec3(1.02,1.0,.98),smoothstep(.1,.8,l));
    float v=length((u-.5)*vec2(.9,1.05));c*=1.-.42*smoothstep(.35,.8,v);c+=(h(u*1777.)-.5)*.035;c=mix(c,vec3(1.,.96,.88),flash);gl_FragColor=vec4(c,1.);}` });
  comp.addPass(grade);
  st.render = (t) => { grade.uniforms.t.value = t % 10; comp.render(0); };
  return { set({ flash = 0, blur = [0, 0], zoom = 0 } = {}) { grade.uniforms.flash.value = flash; grade.uniforms.blur.value.set(...blur); grade.uniforms.zoom.value = zoom; }, bloom: b, ao: g };
}
