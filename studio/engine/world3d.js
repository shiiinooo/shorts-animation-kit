// world3d.js: the 3D layer (Three.js r160, low-poly night look). An episode imports it in EPISODE.preload:
//   preload: async () => { W3 = await (await import('./world3d.js')).create({fog: .012}); },
// then builds the world in setup() and drives it with items.push(t => W3.render(t)).
// Everything is a pure function of t (no clocks, seeded random), so any frame renders the same every time.
// The WebGL canvas (#w3) sits behind #stage, so the host, captions and the 2D UI draw on top of it.
// W.prepare(t) runs the updaters + camera for t (cached), so 2D overlays can call W.toScreen(vec3, t) before W.render(t).
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
// v2 toolkit (2026-11-11, techniques ported from the MIT claude-animated-shorts cartoon-3d pipeline; all opt-in, old episodes
// render pixel-identical): W.whips() camera travels + sub-frame motion blur, W.dissolves() between places, W.st(t) scene clock,
// create({look: 'real', shadows: 'soft', dof: true, textures: [...]}), W.sun(), W.env(), W.dof(), W.backdrop(), W.blob(). See STYLE.md "3D v2".

export const C3 = {night: '#1a2242', skyTop: '#0f1630', horizon: '#2a3352', fog: '#232c48', ground: '#1d2534', hill: '#222b42', pine: '#1d2d33', pineHi: '#26393c',
  road: '#262b37', line: '#b9bfcc', edge: '#c9a144', metal: '#5b6274', ir: '#ff3d8b', lime: '#C9F04E', amber: '#ffb35c', red: '#ff3344',
  yellow: '#f2c200', cone: '#ff6a1a', accent: '#FF6B2C'};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = k => (k = clamp(k), k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3)/2);
const lerp = (a, b, k) => a + (b - a)*k;
export const glide = u => {const x = clamp(u); return x*x*x*(x*(6*x - 15) + 10);};   // smootherstep (whips)
const put =(m, p) => {m.position.copy(p); return m;};

export async function create(o = {}) {
  const Wd = o.w || 1080, Hd = o.h || 1920;
  const canvas = document.createElement('canvas'); canvas.id = 'w3';
  canvas.style.cssText = `position:absolute;left:0;top:0;width:${Wd}px;height:${Hd}px`;
  document.body.insertBefore(canvas, document.getElementById('stage'));
  for (const id of ['bg', 'vig']) {const e = document.getElementById(id); if (e) e.style.display = 'none';}
  const r = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  r.setSize(Wd, Hd, false); r.setPixelRatio(1); r.localClippingEnabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = o.exposure ?? 1.15;
  // v2 opt-ins: look 'real' = smooth shading + env reflections + a shadow-casting sun; shadows 'soft' | 'hard' | 'vsm'
  const REAL = o.look === 'real', SH = o.shadows ?? (REAL ? 'soft' : false);
  if (SH) {r.shadowMap.enabled = true; r.shadowMap.type = SH === 'vsm' ? THREE.VSMShadowMap : SH === 'hard' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;}
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(o.sky || C3.night);
  scene.fog = new THREE.FogExp2(o.fogColor || C3.fog, o.fog ?? .012);
  const cam = new THREE.PerspectiveCamera(o.fov || 50, Wd/Hd, .05, 2400);
  const hemi = new THREE.HemisphereLight('#8796d8', '#1a1424', o.ambient ?? (REAL ? .55 : 1.25)); scene.add(hemi);
  const moonLight = new THREE.DirectionalLight('#aab8ff', o.moon ?? (REAL ? 0 : .9)); moonLight.position.set(-30, 60, 20); scene.add(moonLight);

  const key = new THREE.DirectionalLight('#c9d4ff', o.key ?? (REAL ? .3 : .55)); scene.add(key); scene.add(key.target);
  // dof: the composer's buffers carry a depth texture so the lens pass can read distance (only when asked: same pipeline otherwise)
  const composer = new EffectComposer(r, o.dof ? new THREE.WebGLRenderTarget(Wd, Hd, {type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(Wd, Hd)}) : undefined);
  if (o.dof) composer.renderTarget2.depthTexture = new THREE.DepthTexture(Wd, Hd);   // a clone would share rt1's GPU depth (feedback loop)
  composer.addPass(new RenderPass(scene, cam));
  let lens = null;
  if (o.dof) {lens = new LensBlurPass(Wd, Hd, cam, typeof o.dof === 'object' ? o.dof : {}); lens.enabled = false; composer.addPass(lens);}
  const bloom = new UnrealBloomPass(new THREE.Vector2(Wd/2, Hd/2), o.bloom ?? .6, .45, o.bloomThreshold ?? .7);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  let seed = o.seed || 11; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const MAT0 = REAL ? {flatShading: false, roughness: .55, metalness: .05} : {flatShading: true, roughness: .85};
  const mat = (color, x = {}) => new THREE.MeshStandardMaterial({color, ...MAT0, ...x});
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({color, transparent: opacity < 1, opacity, fog: false});
  const add = (m, p) => {if (p) m.position.set(...p); scene.add(m); return m;};
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const updaters = [];   // per-frame callbacks f(t)
  const punches = [], shakes = [];
  let skyGroup = null;

  // canvas texture with text (plates, signs, screens)
  function textTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.canvas = c; return t;}
  function fitText(c, text, maxW, fs, weight = 'bold', fam = 'DM, sans-serif') {do c.font = `${weight} ${fs}px ${fam}`; while (c.measureText(text).width > maxW && --fs > 8); return fs;}

  // camera from the shot list for t, then 3D punch (fov) and shake (position) on top
  // raw shot camera for t (no whip, punch or shake): {p, l, fov, roll} with arrays; used to blend whips
  const arr = v => v && v.isVector3 ? v.toArray() : v;
  function rawCam(t) {
    const k = W._shots;
    if (typeof k === 'function') {const s = k(t); return {p: arr(s.p), l: arr(s.l), fov: s.fov || cam.fov, roll: s.roll || 0};}
    if (k && k.length) {let i = 0; while (i < k.length - 1 && t >= k[i + 1][0]) i++;
      const a = k[i], b = k[Math.min(i + 1, k.length - 1)], e = b === a ? 0 : ease((t - a[0])/(b[0] - a[0]));
      return {p: a[1].map((v, j) => lerp(v, b[1][j], e)), l: a[2].map((v, j) => lerp(v, b[2][j], e)), fov: lerp(a[3] || 50, b[3] || 50, e), roll: 0};}
    return {p: cam.position.toArray(), l: look.toArray(), fov: cam.fov, roll: 0};}
  const look = new THREE.Vector3(0, 0, -1);   // where the shot camera looks this frame (shadow frustum + default DOF focus)
  const whipL = [], dissL = [], blurL = [];
  const whipAt = t => whipL.length ? whipL.find(w => t >= w.tc - w.h && t < w.tc + w.h) : null;
  function applyCam(t) {
    const k = W._shots; let roll = 0, fov = cam.fov;
    const wp = whipAt(t);
    if (wp) {   // whip: travel from shot A's framing (at tc - h) to shot B's (at tc + h), smootherstep
      const A = rawCam(wp.tc - wp.h), B = rawCam(wp.tc + wp.h), e = glide((t - wp.tc + wp.h)/(2*wp.h));
      cam.position.set(...A.p.map((v, j) => lerp(v, B.p[j], e))); cam.up.set(0, 1, 0); look.set(...A.l.map((v, j) => lerp(v, B.l[j], e))); cam.lookAt(look);
      fov = lerp(A.fov, B.fov, e); roll = lerp(A.roll, B.roll, e);}
    else if (typeof k === 'function') {const s = k(t); cam.position.set(...s.p); cam.up.set(0, 1, 0); cam.lookAt(...s.l); look.set(...s.l); fov = s.fov || fov; roll = s.roll || 0;}
    else if (k && k.length) {
      let i = 0; while (i < k.length - 1 && t >= k[i + 1][0]) i++;
      const a = k[i], b = k[Math.min(i + 1, k.length - 1)], e = b === a ? 0 : ease((t - a[0])/(b[0] - a[0]));
      cam.position.set(...a[1].map((v, j) => lerp(v, b[1][j], e))); cam.up.set(0, 1, 0); cam.lookAt(...a[2].map((v, j) => lerp(v, b[2][j], e))); look.set(...a[2].map((v, j) => lerp(v, b[2][j], e)));
      fov = lerp(a[3] || 50, b[3] || 50, e);}
    for (const [pt, a] of punches) {const d = t - pt; if (d >= 0 && d < .7) fov *= 1 - a*(d < .07 ? d/.07 : Math.exp(-(d - .07)*7));}
    let sx = 0, sy = 0;
    for (const [st, a, du] of shakes) {const d = t - st; if (d >= 0 && d < du) {const q = Math.pow(1 - d/du, 2); sx += a*q*Math.sin(d*83); sy += a*q*Math.cos(d*71);}}
    if (sx || sy) {cam.updateMatrixWorld(); const R = V(1, 0, 0).applyQuaternion(cam.quaternion), U = V(0, 1, 0).applyQuaternion(cam.quaternion);
      cam.position.addScaledVector(R, sx).addScaledVector(U, sy);}
    if (roll) cam.rotateZ(roll*Math.PI/180);
    if (cam.fov !== fov || cam.aspect !== Wd/Hd) {cam.fov = fov; cam.aspect = Wd/Hd; cam.updateProjectionMatrix();}
    cam.updateMatrixWorld();
    if (skyGroup) skyGroup.position.copy(cam.position);
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);   // key light from just above the camera, aimed where it looks
    key.position.copy(cam.position).add(V(0, 6, 0)).addScaledVector(fwd, -4); key.target.position.copy(cam.position).addScaledVector(fwd, 20);
  }

  const W = {THREE, scene, cam, renderer: r, canvas, bloom, hemi, moonLight, key, rnd, mat, glow, add, textTex, fitText, C3, ease, V,
    on(f) {updaters.push(f); return f;},
    fog(d) {scene.fog.density = d;},

    // gradient sky dome (follows the camera) + stars + moon with a soft halo. Fog colour should match `horizon`.
    sky({stars = 900, moon = [-1, .3, -.35], top = C3.skyTop, horizon = C3.horizon} = {}) {
      skyGroup = new THREE.Group(); skyGroup.renderOrder = -10; scene.add(skyGroup);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), new THREE.ShaderMaterial({
        uniforms: {top: {value: new THREE.Color(top)}, hor: {value: new THREE.Color(horizon)}},
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*2.4, 0., 1.); gl_FragColor = vec4(mix(hor, top, pow(h, .55)), 1.); }',
        side: THREE.BackSide, depthWrite: false, fog: false}));
      dome.renderOrder = -10; skyGroup.add(dome);
      const g = new THREE.BufferGeometry(), p = [];
      for (let i = 0; i < stars; i++) {const th = rnd()*Math.PI*2, ph = (.06 + rnd()*.94)*.5*Math.PI; p.push(Math.cos(th)*Math.cos(ph)*1800, Math.sin(ph)*1800, Math.sin(th)*Math.cos(ph)*1800);}
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const st = new THREE.Points(g, new THREE.PointsMaterial({color: '#dfe6ff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: .8, depthWrite: false}));
      st.renderOrder = -9; skyGroup.add(st);
      if (moon) {const d = V(...moon).normalize().multiplyScalar(1700);
        const m = new THREE.Mesh(new THREE.CircleGeometry(26, 32), glow('#f4f1e6')); m.position.copy(d); m.lookAt(0, 0, 0); skyGroup.add(m);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({map: W.radial('rgba(220,228,255,.22)'), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending}));
        halo.position.copy(d.clone().multiplyScalar(.999)); halo.lookAt(0, 0, 0); skyGroup.add(halo); W.moonMesh = m;}
      return W;},

    // radial-gradient texture (spots, halos, pools)
    radial(inner = 'rgba(255,255,255,1)', size = 128) {
      return textTex(size, size, (c, w) => {const g = c.createRadialGradient(w/2, w/2, 0, w/2, w/2, w/2); g.addColorStop(0, inner); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w);});},

    // flat ground + low-poly mountains on both sides of a road along -z (kept out of |x| < clearX), plus far ridges
    // o.avoid = [[x, z, r], ...]: keep hills off side sets
    land({size = 5000, hills = 40, clearX = 330, z0 = 400, z1 = -2100, avoid = []} = {}) {
      const gnd = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(C3.ground)), [0, -.02, (z0 + z1)/2]); gnd.rotation.x = -Math.PI/2;
      const hill = (x, z, R, h) => {if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < R + ar)) return; const m = add(new THREE.Mesh(new THREE.ConeGeometry(R, h, 5 + Math.floor(rnd()*3)), mat(C3.hill)), [x, h/2 - 4, z]); m.rotation.y = rnd()*3;};
      for (let i = 0; i < hills; i++) {const s = i % 2 ? 1 : -1; hill(s*(clearX + rnd()*600), lerp(z0, z1, rnd()), 140 + rnd()*200, 70 + rnd()*170);}
      for (let i = 0; i < 9; i++) {hill(-900 + i*220 + rnd()*80, z1 - 150 - rnd()*200, 220 + rnd()*160, 90 + rnd()*160); hill(-900 + i*220 + rnd()*80, z0 + 250 + rnd()*200, 220 + rnd()*160, 80 + rnd()*120);}
      return W;},

    // pine forest (instanced): trees fill [x0,x1]×[z0,z1] except a clear corridor |x| < clear and `avoid` boxes [[x0,x1,z0,z1], ...]
    forest({x0 = -160, x1 = 160, z0 = 60, z1 = -900, n = 1400, clear = 14, scale = 1, avoid = []} = {}) {
      const cone = new THREE.ConeGeometry(1.6, 5, 6), cone2 = new THREE.ConeGeometry(1.2, 3.6, 6), trunk = new THREE.CylinderGeometry(.22, .3, 1.4, 5);
      const mA = new THREE.InstancedMesh(cone, mat(C3.pine), n), mB = new THREE.InstancedMesh(cone2, mat(C3.pineHi), n), mT = new THREE.InstancedMesh(trunk, mat('#2a2220'), n);
      const d = new THREE.Object3D(), inBox = (x, z) => avoid.some(([a, b, c, e]) => x > Math.min(a, b) && x < Math.max(a, b) && z > Math.min(c, e) && z < Math.max(c, e));
      for (let i = 0; i < n; i++) {
        let x, z, k = 0; do {x = lerp(x0, x1, rnd()); z = lerp(z0, z1, rnd());} while ((Math.abs(x) < clear + rnd()*6 || inBox(x, z)) && ++k < 50);
        const s = (.8 + rnd()*1.3)*scale*(1 + Math.min(Math.abs(x)/120, 1)*.6);
        d.scale.set(s, s*(.9 + rnd()*.6), s); d.rotation.y = rnd()*3;
        d.position.set(x, 3.1*d.scale.y, z); d.updateMatrix(); mA.setMatrixAt(i, d.matrix);
        d.position.set(x, 5.2*d.scale.y, z); d.updateMatrix(); mB.setMatrixAt(i, d.matrix);
        d.position.set(x, .7*d.scale.y, z); d.updateMatrix(); mT.setMatrixAt(i, d.matrix);}
      [mA, mB, mT].forEach(m => scene.add(m)); return W;},

    // straight divided highway along -z: lanes of `lane` width each side of a median (+ optional concrete barrier)
    highway({z0 = 60, z1 = -1000, lanes = 2, lane = 3.7, median = 2, shoulder = 3, barrier = true} = {}) {
      const half = lanes*lane, len = z0 - z1, zc = (z0 + z1)/2, g = new THREE.Group();
      for (const s of [-1, 1]) {
        const road = new THREE.Mesh(new THREE.PlaneGeometry(half + shoulder, len), mat(C3.road, {roughness: .7, metalness: .1}));
        road.rotation.x = -Math.PI/2; road.position.set(s*(median/2 + (half + shoulder)/2), .01, zc); g.add(road);
        for (const e of [median/2 + .15, median/2 + half - .1]) {   // solid edges (yellow inside, white outside)
          const l = new THREE.Mesh(new THREE.PlaneGeometry(.15, len), glow(e < median ? C3.edge : C3.line)); l.rotation.x = -Math.PI/2; l.position.set(s*e, .02, zc); g.add(l);}
        for (let k = 1; k < lanes; k++) for (let z = z0; z > z1; z -= 12) {   // dashed lane lines
          const l = new THREE.Mesh(new THREE.PlaneGeometry(.15, 3.2), glow(C3.line)); l.rotation.x = -Math.PI/2; l.position.set(s*(median/2 + k*lane), .02, z); g.add(l);}}
      const md = new THREE.Mesh(new THREE.PlaneGeometry(median, len), mat('#1f2730')); md.rotation.x = -Math.PI/2; md.position.set(0, .005, zc); g.add(md);
      if (barrier) {const b = new THREE.Mesh(new THREE.BoxGeometry(.4, .8, len), mat('#4b4f58', {roughness: .95})); b.position.set(0, .4, zc); g.add(b);}
      scene.add(g); W.road = {lane, median, lanes, x: i => (median/2 + lane*(i + .5))};   // x of lane i (0 = inner) on the +x side
      return g;},

    // overhead gantry across the +x carriageway at z, with camera boxes over each lane; returns {group, lenses}
    gantry(z, {span = 9.5, h = 6.6, label = ''} = {}) {
      const g = new THREE.Group(), M = mat(C3.metal, {metalness: .5, roughness: .45}), x0 = W.road ? W.road.median/2 - .6 : 0;
      for (const x of [x0, x0 + span]) {const p = new THREE.Mesh(new THREE.BoxGeometry(.35, h, .35), M); p.position.set(x, h/2, 0); g.add(p);}
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span + .6, .45, .45), M); beam.position.set(x0 + span/2, h, 0); g.add(beam);
      const lenses = [];
      for (let i = 0; i < (W.road ? W.road.lanes : 2); i++) {
        const x = W.road ? W.road.x(i) : 2 + i*3.7, box = new THREE.Mesh(new THREE.BoxGeometry(.7, .55, 1.0), mat('#c9ccd6', {roughness: .5}));
        box.position.set(x, h - .55, .2); g.add(box);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(.18, 20), glow('#1a1d2a')); lens.position.set(x, h - .58, .71); g.add(lens);
        lenses.push(V(x, h - .58, z + .71));}
      if (label) {const tex = textTex(512, 96, (c, w, h2) => {c.fillStyle = '#0d5a2c'; c.fillRect(0, 0, w, h2); c.fillStyle = '#fff'; fitText(c, label, w - 40, 54); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w/2, h2/2 + 2);});
        const s = new THREE.Mesh(new THREE.PlaneGeometry(4, .75), new THREE.MeshBasicMaterial({map: tex, color: '#9a9a9a'})); s.position.set(x0 + span/2, h + .7, .3); g.add(s);}
      g.position.z = z; scene.add(g); return {group: g, lenses};},

    // yellow pole camera (UK average-speed style): pole in the reservation at x, arm over the lane to armTo, head facing +z.
    // Returns {group, head, lens: Vector3, parts: {lens, leds, board}, setIR(k), xray(k)}. xray(k) scans the housing away (0 closed, 1 open).
    yellowCam(z, {x = .3, armTo = 2.85, h = 5.8, tilt = .16, scale = 1.3} = {}) {
      const g = new THREE.Group(), Y = mat(C3.yellow, {roughness: .5, metalness: .15, emissive: '#3a2a00'});
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.1, .13, h + .9, 10), Y); pole.position.set(x, (h + .9)/2, 0); g.add(pole);
      const base = new THREE.Mesh(new THREE.BoxGeometry(.55, .25, .55), mat('#6a7080')); base.position.set(x, .9, 0); g.add(base);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(armTo - x) + .25, .13, .13), Y); arm.position.set((x + armTo)/2, h + .78, 0); g.add(arm);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(armTo - x)*.6, .07, .07), Y); brace.position.set(x + (armTo - x)*.3, h + .45, 0); brace.rotation.z = Math.sign(armTo - x)*.5; g.add(brace);
      const head = new THREE.Group(); head.position.set(armTo, h, 0); head.rotation.x = tilt; head.scale.setScalar(scale); g.add(head);
      const clip = new THREE.Plane(V(0, -1, 0), 99);
      const hous = mat(C3.yellow, {roughness: .45, metalness: .15, emissive: '#4a3500', clippingPlanes: [clip], side: THREE.DoubleSide});
      const housD = mat('#c99d00', {roughness: .5, emissive: '#2e2200', clippingPlanes: [clip], side: THREE.DoubleSide});
      const faceM = mat('#0d1018', {roughness: .25, metalness: .4, clippingPlanes: [clip], side: THREE.DoubleSide});
      const stem = new THREE.Mesh(new THREE.BoxGeometry(.09, .52, .09), Y); stem.position.set(0, .5, -.1); head.add(stem);
      const box = new THREE.Mesh(new THREE.BoxGeometry(.66, .56, 1.04), hous); head.add(box);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(.76, .06, 1.3), housD); hood.position.set(0, .31, .12); head.add(hood);
      for (const s of [-1, 1]) {const fin = new THREE.Mesh(new THREE.BoxGeometry(.04, .2, .3), housD); fin.position.set(s*.36, .2, .62); head.add(fin);}
      const face = new THREE.Mesh(new THREE.BoxGeometry(.58, .48, .02), faceM); face.position.set(0, -.01, .52); head.add(face);
      const lensTex = textTex(256, 256, (c, w) => {const g2 = c.createRadialGradient(w*.5, w*.5, 0, w*.5, w*.5, w*.5); g2.addColorStop(0, '#0a0d18'); g2.addColorStop(.35, '#24346a'); g2.addColorStop(.8, '#0d1430'); g2.addColorStop(1, '#03040a');
        c.fillStyle = g2; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(120,150,230,.45)'; for (const rr of [.16, .27, .38, .46]) {c.lineWidth = rr > .4 ? 5 : 2.5; c.beginPath(); c.arc(w/2, w/2, rr*w, 0, 7); c.stroke();}
        c.fillStyle = '#05060b'; c.beginPath(); for (let i = 0; i < 7; i++) {const a2 = i/7*Math.PI*2; c.lineTo(w/2 + Math.cos(a2)*w*.11, w/2 + Math.sin(a2)*w*.11);} c.fill();
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.arc(w/2, w/2, w*.33, 3.6, 4.3); c.stroke(); c.lineWidth = 5; c.beginPath(); c.arc(w/2, w/2, w*.2, 3.7, 4.0); c.stroke();});
      const lensM = new THREE.MeshStandardMaterial({color: '#111522', roughness: .1, metalness: .6, emissive: '#ffffff', emissiveMap: lensTex, emissiveIntensity: .6});
      const lens = new THREE.Mesh(new THREE.CircleGeometry(.12, 28), lensM); lens.position.set(0, -.01, .532); head.add(lens);
      const lensRim = new THREE.Mesh(new THREE.TorusGeometry(.125, .018, 8, 28), mat('#8b93a6', {metalness: .7, roughness: .3})); lensRim.position.set(0, -.01, .532); head.add(lensRim);
      const ledM = glow(C3.ir), ledRing = new THREE.Group(), leds = [];
      for (let i = 0; i < 12; i++) {const a = i/12*Math.PI*2, m = new THREE.Mesh(new THREE.CircleGeometry(.02, 10), ledM.clone());
        m.position.set(Math.cos(a)*.18, -.01 + Math.sin(a)*.18, .534); ledRing.add(m); leds.push(m);}
      head.add(ledRing);
      // inside (seen through the x-ray): lens barrel, LED board ring, computer board with a chip, a cable
      const inner = new THREE.Group(); head.add(inner);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .5, 18), mat('#3b4150', {metalness: .6, roughness: .35})); barrel.rotation.x = Math.PI/2; barrel.position.set(0, -.01, .25); inner.add(barrel);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(.18, .035, 6, 24), mat('#20242e')); ringB.position.set(0, -.01, .47); inner.add(ringB);
      const innerLeds = [];
      for (let i = 0; i < 12; i++) {const a = i/12*Math.PI*2, m = new THREE.Mesh(new THREE.SphereGeometry(.028, 8, 6), ledM.clone()); m.position.set(Math.cos(a)*.18, -.01 + Math.sin(a)*.18, .49); inner.add(m); innerLeds.push(m);}
      const pcb = new THREE.Mesh(new THREE.BoxGeometry(.5, .025, .6), mat('#1f7a45', {roughness: .6})); pcb.position.set(0, -.2, -.15); inner.add(pcb);
      const chipM = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .16), mat('#111')); chipM.position.set(.05, -.17, -.15); inner.add(chipM);
      for (let i = 0; i < 4; i++) {const cmp = new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .08), mat(i % 2 ? '#c8c8c8' : '#333')); cmp.position.set(-.15 + i*.03, -.175, -.33 + i*.05); inner.add(cmp);}
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .7, 6), mat('#111')); cable.position.set(0, .1, -.38); cable.rotation.x = .5; inner.add(cable);
      inner.visible = false;
      // x-ray scan ring + ghost edges
      const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(.7, .001, 1.08));
      const scanRing = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({color: C3.lime, fog: false})); scanRing.visible = false; head.add(scanRing);
      const scanGlow = new THREE.Mesh(new THREE.PlaneGeometry(.74, 1.12), new THREE.MeshBasicMaterial({color: C3.lime, transparent: true, opacity: .14, side: THREE.DoubleSide, fog: false, depthWrite: false, blending: THREE.AdditiveBlending}));
      scanGlow.rotation.x = -Math.PI/2; scanGlow.visible = false; head.add(scanGlow);
      const ghostE = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.66, .56, 1.04)), new THREE.LineBasicMaterial({color: C3.lime, transparent: true, opacity: .45, fog: false})); ghostE.visible = false; head.add(ghostE);
      g.position.z = z; scene.add(g); g.updateMatrixWorld(true);
      const wp = (x2, y2, z2) => head.localToWorld(V(x2, y2, z2));
      const n = V(0, -1, 0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
      return {group: g, head, lens: wp(0, -.01, .54), parts: {lens: wp(0, -.01, .45), leds: wp(.18, -.01, .49), board: wp(.05, -.17, -.15), top: wp(0, .34, 0)},
        setIR(k, lit = 12) {const c = new THREE.Color(C3.ir);
          leds.forEach((m, i) => m.material.color.copy(c).multiplyScalar(i < lit ? .35 + k*2.6 : .2));
          innerLeds.forEach((m, i) => m.material.color.copy(c).multiplyScalar(i < lit ? .35 + k*2.6 : .15));
          lensM.emissiveIntensity = .55 + k*.35;},
        xray(k) {const on = k > .001; inner.visible = on; ghostE.visible = k > .02;
          const y = lerp(.36, -.36, clamp(k)); clip.setFromNormalAndCoplanarPoint(n, wp(0, y, 0));
          const mid = k > .001 && k < .999; scanRing.visible = scanGlow.visible = mid; scanRing.position.y = scanGlow.position.y = y;}};},

    // traffic cones (instanced): along x from z0 to z1 every `step` m; every `lampEvery`-th cone carries a blinking amber lamp (2 Hz)
    cones({x = 4.7, z0 = 20, z1 = -1350, step = 6, lampEvery = 5, period = .5} = {}) {
      const n = Math.floor((z0 - z1)/step), d = new THREE.Object3D();
      const mC = new THREE.InstancedMesh(new THREE.ConeGeometry(.17, .72, 10), mat(C3.cone, {roughness: .55, emissive: '#3a1200'}), n);
      const mW = new THREE.InstancedMesh(new THREE.CylinderGeometry(.105, .13, .14, 10), mat('#f2f2f2', {roughness: .4, emissive: '#333'}), n);
      const mB = new THREE.InstancedMesh(new THREE.BoxGeometry(.42, .06, .42), mat('#15171c'), n);
      const lampA = glow(C3.amber), lampB = glow(C3.amber), nl = Math.ceil(n/lampEvery);
      const lA = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 8, 6), lampA, nl), lB = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 8, 6), lampB, nl);
      let ia = 0, ib = 0;
      for (let i = 0; i < n; i++) {const z = z0 - i*step, xx = x + (rnd() - .5)*.08;
        d.rotation.set(0, rnd()*3, 0); d.scale.set(1, 1, 1);
        d.position.set(xx, .39, z); d.updateMatrix(); mC.setMatrixAt(i, d.matrix);
        d.position.set(xx, .36, z); d.updateMatrix(); mW.setMatrixAt(i, d.matrix);
        d.position.set(xx, .03, z); d.updateMatrix(); mB.setMatrixAt(i, d.matrix);
        if (i % lampEvery === 0) {d.position.set(xx, .82, z); d.updateMatrix(); ((i/lampEvery) % 2 ? lB : lA).setMatrixAt((i/lampEvery) % 2 ? ib++ : ia++, d.matrix);}}
      lA.count = ia; lB.count = ib; [mC, mW, mB, lA, lB].forEach(m => scene.add(m));
      const blink = t => ((t/period) % 1 + 1) % 1 < .5 ? 2.4 : .25;   // period: set it so the episode length is a whole number of blinks for a clean loop
      updaters.push(t => {lampA.color.set(C3.amber).multiplyScalar(blink(t)); lampB.color.set(C3.amber).multiplyScalar(blink(t + period/2));});
      return {n};},

    // white rectangular sub-plate ("AVERAGE SPEED CHECK" + a small camera glyph), facing +z at pos (centre)
    signPlate(text, pos, {w = 2.0, h = .66, glyph = true, posts = false} = {}) {
      const tex = textTex(640, Math.round(640*h/w), (c, cw, ch) => {c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#111'; c.lineWidth = 10; c.strokeRect(10, 10, cw - 20, ch - 20);
        const gx = glyph ? 120 : 0;
        if (glyph) {c.fillStyle = '#111'; c.fillRect(34, ch/2 - 26, 64, 46); c.beginPath(); c.moveTo(98, ch/2 - 10); c.lineTo(118, ch/2 - 22); c.lineTo(118, ch/2 + 16); c.lineTo(98, ch/2 + 4); c.fill(); c.fillRect(60, ch/2 + 20, 12, 22);}
        c.fillStyle = '#111'; const words = text.split(' '), half = Math.ceil(words.length/2), L = words.length > 2 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [text];
        const fs = Math.min(...L.map(s => fitText(c, s, cw - gx - 60, ch*.38, 'bold'))); c.font = `bold ${fs}px DM, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        L.forEach((s, i) => c.fillText(s, gx + (cw - gx)/2, ch/2 + (i - (L.length - 1)/2)*fs*1.05));});
      const g = new THREE.Group();
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({map: tex, roughness: .6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .12})); g.add(s);
      const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), mat('#888')); back.position.z = -.02; g.add(back);
      if (posts) for (const sx of [-w/3, w/3]) {const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, pos[1] + h/2, 6), mat(C3.metal)); p.position.set(sx, -(pos[1])/2, -.05); g.add(p);}
      g.position.set(...pos); scene.add(g); return g;},

    // number plate texture (black text on white, or `bg` e.g. yellow for UK rear plates); font defaults to a condensed plate-like face.
    // texture.userData.cx = centre of each character as a fraction of the width (for per-character boxes)
    plate(text, {w = 520, h = 120, bg = '#f2f2ee', font = '96px Anton, sans-serif', spacing = 6} = {}) {
      const cx = [];
      const t = textTex(w, h, (c) => {c.fillStyle = bg; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 14); c.fill();
        c.strokeStyle = '#111'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#111'; c.font = font; c.textBaseline = 'middle';
        const ws = [...text].map(ch => ch === ' ' ? 34 : c.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) + spacing*(text.length - 1); let x = w/2 - tot/2;
        [...text].forEach((ch, i) => {c.fillText(ch, x, h/2 + 5); cx.push((x + ws[i]/2)/w); x += ws[i] + spacing;});});
      t.userData.cx = cx; return t;},

    // low-poly sedan facing -z; returns {group, plateMat, frontPlate, setPlateGlow(k), setBrake(k), setLights(k), setPlateText(s), plateChar(i)}
    // o.light: real headlight spot + red brake glow light (hero car only; lights cost render time)
    car({color = '#d8dce6', plate = 'AB12 CDE', light = false, rearBg = '#f3c623', emissive = '#000000'} = {}) {
      const g = new THREE.Group(), body = mat(color, {roughness: .4, metalness: .15, emissive}), dark = mat('#141821', {roughness: .25, metalness: .6});
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, .62, 4.5), body); lower.position.y = .55; g.add(lower);
      const cabGeo = new THREE.BoxGeometry(1.62, .58, 2.3); const pos = cabGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setZ(i, pos.getZ(i)*.72);   // sloped glasshouse
      cabGeo.computeVertexNormals(); const cab = new THREE.Mesh(cabGeo, dark); cab.position.set(0, 1.14, .2); g.add(cab);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, 1.5), body); roof.position.set(0, 1.44, .2); g.add(roof);
      for (const [x, z] of [[-.9, -1.45], [.9, -1.45], [-.9, 1.45], [.9, 1.45]]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .28, 12), mat('#0d0f14')); wh.rotation.z = Math.PI/2; wh.position.set(x, .36, z); g.add(wh);}
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.0, .16, .04), mat('#0b0d12')); grille.position.set(0, .66, -2.26); g.add(grille);
      const headM = glow('#fff6dd'), tailM = glow('#ff2a3a');
      for (const x of [-.62, .62]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(.42, .14, .05), headM); hl.position.set(x, .7, -2.26); g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(.46, .14, .05), tailM); tl.position.set(x, .74, 2.26); g.add(tl);}
      const plateMat = new THREE.MeshBasicMaterial({map: W.plate(plate)}), rearMat = new THREE.MeshBasicMaterial({map: W.plate(plate, {bg: rearBg})});
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(.78, .18), rearMat); pl.position.set(0, .5, 2.27); g.add(pl);
      const plF = new THREE.Mesh(new THREE.PlaneGeometry(.78, .18), plateMat); plF.rotation.y = Math.PI; plF.position.set(0, .5, -2.27); g.add(plF);
      const beamGeo = new THREE.ConeGeometry(2.2, 14, 24, 1, true); beamGeo.translate(0, -7, 0); beamGeo.rotateX(Math.PI/2);   // apex at the lamps, opening forward (-z)
      const headBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({color: '#fff1c8', transparent: true, opacity: .03, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
      headBeam.userData.noGhost = true; headBeam.position.set(0, .7, -2.3); headBeam.rotation.x = .08; headBeam.visible = false; g.add(headBeam);
      let spot = null, brakeL = null;
      if (light) {
        spot = new THREE.SpotLight('#fff0d0', 0, 45, .48, .85, 1.5); spot.position.set(0, .8, -2.3); spot.target.position.set(0, 0, -18); g.add(spot); g.add(spot.target);
        brakeL = new THREE.PointLight('#ff2030', 0, 9, 1.6); brakeL.position.set(0, .8, 3.2); g.add(brakeL);}
      scene.add(g);
      let plateText = plate;
      const C = {group: g, plateMat, frontPlate: plF, spot, brakeL,
        setPlateGlow(k) {plateMat.color.setScalar(1 + k*1.6);},
        setBrake(k) {tailM.color.set(C3.red).multiplyScalar(1 + k*2.5); if (brakeL) brakeL.intensity = k*4;},
        setLights(k, glare = 1) {headBeam.material.opacity = .03*k; headM.color.setScalar(k > 0 ? (.5 + k*.9)*glare : .3); if (spot) spot.intensity = k*90;},
        setPlateText(s) {if (s === plateText) return; plateText = s; plateMat.map = W.plate(s); rearMat.map = W.plate(s, {bg: rearBg}); plateMat.needsUpdate = rearMat.needsUpdate = true;},
        // world position of character i of the front plate (Mono 84 px on a 520 px plate), after the group is placed
        plateChar(i) {const u = plateMat.map.userData.cx[i] ?? .5; g.updateMatrixWorld(true); return plF.localToWorld(V((u - .5)*.78, 0, .001));},
        plateCenter() {g.updateMatrixWorld(true); return plF.localToWorld(V(0, 0, .001));}};
      return C;},

    // translucent volumetric-looking light cone from `from` to `to` (Vector3s), e.g. an IR flash. Edges glow brighter, stronger toward the far end.
    // o.spot: a soft glowing pool on the ground at `to`; o.light: a coloured point light near `to` (tints the car)
    beam({color = C3.ir, radius = 2.2, spot = true, light = false} = {}) {
      const geo = new THREE.ConeGeometry(1, 1, 40, 1, true); geo.translate(0, -.5, 0); geo.rotateX(-Math.PI/2);
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: {color: {value: new THREE.Color(color)}, opacity: {value: 0}},
        vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); vN = normalize(normalMatrix*normal); vA = position.z; gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'uniform vec3 color; uniform float opacity; varying vec3 vN; varying vec3 vV; varying float vA; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = opacity*(.25 + .75*pow(1.-f, 1.4) + .25*f)*(.3 + .7*vA)*smoothstep(0., .08, vA); gl_FragColor = vec4(color*a*1.6, a); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
      m.userData.noGhost = true; scene.add(m);
      let pool = null, L = null;
      if (spot) {pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: W.radial('rgba(255,90,160,1)'), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
        pool.rotation.x = -Math.PI/2; scene.add(pool);}
      if (light) {L = new THREE.PointLight(color, 0, 14, 1.5); scene.add(L);}
      return {mesh: m, set(op, from, to, rad = radius) {m.material.uniforms.opacity.value = op; m.visible = op > .002; if (pool) pool.visible = m.visible; if (L) L.intensity = op*12;
        if (!from) return; const L2 = to.distanceTo(from); m.position.copy(from); m.lookAt(to); m.scale.set(rad, rad, L2);
        if (pool) {pool.position.set(to.x, .04, to.z); pool.scale.setScalar(rad*1.7); pool.material.opacity = Math.min(1, op*.9);}
        if (L) L.position.set(lerp(from.x, to.x, .8), to.y + 1.5, lerp(from.z, to.z, .8));}};},

    // wireframe copy of a group (EdgesGeometry, no fog); hides the original. Returns {group, set(opacity)}
    ghost(src, {color = '#dfe8ff', opacity = .7, remove = true} = {}) {
      const g = new THREE.Group(), lm = new THREE.LineBasicMaterial({color, transparent: true, opacity, fog: false, depthWrite: false});
      src.updateMatrixWorld(true);
      src.traverse(m => {if (!m.isMesh || m.userData.noGhost) return; const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), lm);
        m.matrixWorld.decompose(e.position, e.quaternion, e.scale); g.add(e);});
      if (remove) scene.remove(src); scene.add(g);
      return {group: g, material: lm, set(op) {lm.opacity = op; g.visible = op > .003;}};},

    // roadside speed-limit sign (UK style: red ring); o.h = height of the sign's bottom edge
    limitSign(n, pos, {size = 1.6, h = 3.0} = {}) {
      const tex = textTex(256, 256, (c, w) => {c.fillStyle = '#fff'; c.beginPath(); c.arc(w/2, w/2, w/2 - 4, 0, 7); c.fill(); c.lineWidth = 26; c.strokeStyle = '#d4202c'; c.beginPath(); c.arc(w/2, w/2, w/2 - 17, 0, 7); c.stroke();
        c.fillStyle = '#111'; c.font = 'bold 120px DM, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w/2, w/2 + 6);});
      const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, h + size/2, 8), mat(C3.metal)); pole.position.set(0, (h + size/2)/2, -.04); g.add(pole);
      const s = new THREE.Mesh(new THREE.CircleGeometry(size/2, 40), new THREE.MeshStandardMaterial({map: tex, roughness: .6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .12})); s.position.y = h + size/2; g.add(s);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(size/2, size/2, .03, 40), mat('#777')); back.rotation.x = Math.PI/2; back.position.set(0, h + size/2, -.02); g.add(back);
      g.position.set(...pos); scene.add(g); return g;},

    // street lights along the road (warm pools), every `step` m on both sides
    lamps({z0 = 20, z1 = -400, step = 40, x = 11, lit = 6} = {}) {
      const M = mat(C3.metal), bulbM = glow('#ffd8a0'); let i = 0;
      for (let z = z0; z > z1; z -= step) for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 9, 6), M); p.position.set(s*x, 4.5, z); scene.add(p);
        const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .18, .4), bulbM); b.position.set(s*(x - .7), 9, z); scene.add(b);
        if (i++ < lit) {const L = new THREE.PointLight('#ffb878', 60, 26, 1.6); L.position.set(s*(x - .7), 8.6, z); scene.add(L);}}
      return W;},

    // ================= 015: isometric night-city kit (isoCity, glassHouse, hotel, trail, dome) =================
    // glowing bar between two points (thick "neon" edge; WebGL lines are 1 px)
    bar(a, b, r, m) {const d = b.clone().sub(a), L = d.length(), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6, 1, true), m);
      o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;},

    // instanced dark city blocks on a street grid, faint lane dashes, window marks, per-block glowing edges + roof caps.
    // avoid = [[x, z, r]] keeps lots free (houses, plazas). Returns {group, blocks: [{x, z, w, d, h}], wave(t0, [x, z], speed, color, {dur, hold}), glow(i, k, color), update(t)}
    // wave: block edges + roofs light up ring by ring from (x, z) at `speed` m/s (call city.update(t) in an updater, or it runs itself)
    isoCity({x0 = -60, x1 = 60, z0 = -60, z1 = 60, pitch = 10, avoid = [], colors = {}, ground = 1400} = {}) {
      const C = {ground: '#0B1A1E', side: '#10262A', top: '#163338', win: '#2A4A4E', lit: '#3f6f70', street: '#12302F', dash: '#1E4444', edge: '#1E4444', ...colors};
      const g = new THREE.Group(); scene.add(g);
      const gnd = new THREE.Mesh(new THREE.PlaneGeometry(ground, ground), mat(C.ground, {roughness: 1})); gnd.rotation.x = -Math.PI/2; gnd.position.y = -.03; g.add(gnd);
      // streets on every grid line + dashed centre lines
      const stM = mat(C.street, {roughness: 1}), dashM = glow(C.dash);
      for (let x = Math.ceil(x0/pitch)*pitch; x <= x1; x += pitch) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, z1 - z0 + 20), stM); s.rotation.x = -Math.PI/2; s.position.set(x, -.015, (z0 + z1)/2); g.add(s);
        for (let z = z0; z < z1; z += 3) {const d = new THREE.Mesh(new THREE.PlaneGeometry(.12, 1.2), dashM); d.rotation.x = -Math.PI/2; d.position.set(x, -.01, z); g.add(d);}}
      for (let z = Math.ceil(z0/pitch)*pitch; z <= z1; z += pitch) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 20, 2.6), stM); s.rotation.x = -Math.PI/2; s.position.set((x0 + x1)/2, -.014, z); g.add(s);
        for (let x = x0; x < x1; x += 3) {const d = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .12), dashM); d.rotation.x = -Math.PI/2; d.position.set(x, -.009, z); g.add(d);}}
      // blocks
      const blocks = [];
      for (let x = x0 + pitch/2; x < x1; x += pitch) for (let z = z0 + pitch/2; z < z1; z += pitch) {
        const w = 5.6 + rnd()*2, d = 5.6 + rnd()*2, h = 2.5 + Math.pow(rnd(), 1.4)*7.5;
        if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
        blocks.push({x, z, w, d, h});}
      const winTex = textTex(64, 128, (c, w, h) => {c.fillStyle = C.side; c.fillRect(0, 0, w, h);
        for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) {c.fillStyle = (r*3 + k) % 7 === 2 ? C.lit : C.win; c.fillRect(8 + k*18, 10 + r*20, 10, 9);}});
      const sideM = new THREE.MeshStandardMaterial({color: '#ffffff', map: winTex, roughness: .9, flatShading: true, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: .35});
      const topM = mat(C.top, {roughness: .8});
      const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [sideM, sideM, topM, topM, sideM, sideM], blocks.length);
      const capM = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
      const caps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), capM, blocks.length);
      const o3 = new THREE.Object3D();
      blocks.forEach((b, i) => {o3.position.set(b.x, b.h/2, b.z); o3.scale.set(b.w, b.h, b.d); o3.rotation.set(0, 0, 0); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix);
        o3.position.set(b.x, b.h + .03, b.z); o3.scale.set(b.w*.96, b.d*.96, 1); o3.rotation.set(-Math.PI/2, 0, 0); o3.updateMatrix(); caps.setMatrixAt(i, o3.matrix); caps.setColorAt(i, new THREE.Color(0, 0, 0));});
      g.add(inst); g.add(caps);
      // edges: one LineSegments for all blocks, colour per vertex (24 verts per block)
      const pos = [], col = [], base = new THREE.Color(C.edge);
      blocks.forEach(b => {const xs = [b.x - b.w/2, b.x + b.w/2], zs = [b.z - b.d/2, b.z + b.d/2], ys = [0, b.h];
        const P = (i, j, k) => [xs[i], ys[j], zs[k]], seg = (a, c) => {pos.push(...a, ...c); col.push(base.r, base.g, base.b, base.r, base.g, base.b);};
        for (const j of [0, 1]) {seg(P(0, j, 0), P(1, j, 0)); seg(P(1, j, 0), P(1, j, 1)); seg(P(1, j, 1), P(0, j, 1)); seg(P(0, j, 1), P(0, j, 0));}
        for (const i of [0, 1]) for (const k of [0, 1]) seg(P(i, 0, k), P(i, 1, k));});
      const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); eg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const edges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({vertexColors: true, fog: false, transparent: true})); g.add(edges);
      const waves = [], manual = new Map(), k0 = new Float32Array(blocks.length).fill(-1);
      const tmp = new THREE.Color();
      const city = {group: g, blocks, inst, edges,
        wave(t0, [cx, cz], speed = 30, color = C3.accent, {dur = 99, rise = .25} = {}) {waves.push({t0, cx, cz, speed, color: new THREE.Color(color), dur, rise}); return city;},
        glow(i, k, color = C3.accent) {manual.set(i, [k, new THREE.Color(color)]); return city;},
        update(t) {const ca = eg.attributes.color.array; let dirty = false;
          blocks.forEach((b, i) => {let k = 0, c = null;
            for (const w of waves) {const d = t - w.t0 - Math.hypot(b.x - w.cx, b.z - w.cz)/w.speed; const kk = d < 0 ? 0 : clamp(d/w.rise)*(1 - clamp((t - w.t0 - w.dur)/.6)); if (kk > k) {k = kk; c = w.color;}}
            const m = manual.get(i); if (m && m[0] > k) {k = m[0]; c = m[1];}
            if (Math.abs(k - k0[i]) < .004) return; k0[i] = k; dirty = true;
            tmp.copy(base).lerp(c ? c.clone().multiplyScalar(1.6) : base, k);
            for (let v = 0; v < 24; v++) {ca[(i*24 + v)*3] = tmp.r; ca[(i*24 + v)*3 + 1] = tmp.g; ca[(i*24 + v)*3 + 2] = tmp.b;}
            caps.setColorAt(i, c ? c.clone().multiplyScalar(k*.9) : new THREE.Color(0, 0, 0));});
          if (dirty) {eg.attributes.color.needsUpdate = true; caps.instanceColor.needsUpdate = true;}}};
      updaters.push(t => city.update(t));
      return city;},

    // TV on a stand with a canvas screen: setScreen('off' | 'play' | 'lock', k) (play: k = time, animated soft colour blocks; lock: k = 0..1 snap-in)
    // The lock art comes from globalThis.paintLockCard(ctx, w, h) (engine.js), the same drawing as the 2D lockCard().
    _tv(parent, p, {w = 2.2, rotY = 0} = {}) {
      const h = w*.5625, tv = new THREE.Group(); tv.position.copy(p); tv.rotation.y = rotY; parent.add(tv);
      tv.add(put(new THREE.Mesh(new THREE.BoxGeometry(w + .12, h + .12, .08), mat('#0b0f12', {roughness: .3})), V(0, 0, -.05)));
      const stand = new THREE.Mesh(new THREE.BoxGeometry(.12, p.y - .1, .12), mat('#1a2226')); stand.position.set(0, -(p.y)/2 - h/4 + .05, -.08); tv.add(stand);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(.78, .78, .78), fog: false})); scr.position.z = .001; tv.add(scr);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(w*2.6, h*3), new THREE.MeshBasicMaterial({map: W.radial('rgba(255,255,255,1)'), color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
      halo.position.z = .05; tv.add(halo);
      let key = '';
      const setScreen = (mode, k = 1) => {const kk = mode === 'play' ? Math.floor(k*6) : Math.round(k*20); const nk = mode + kk; if (nk === key) return; key = nk; const c = cv.getContext('2d');
        c.globalAlpha = 1;
        if (mode === 'off') {c.fillStyle = '#05080a'; c.fillRect(0, 0, 512, 288); halo.material.opacity = 0;}
        else if (mode === 'play') {const ph = kk/6; const cols = ['#2c6f8f', '#e0a050', '#6a4cc0', '#3fae8c', '#c0506a'];
          for (let i = 0; i < 5; i++) {c.fillStyle = cols[(i + Math.floor(ph*.5)) % 5]; c.fillRect(i*103, 0, 104, 288);}
          c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(256 + 120*Math.sin(ph*1.3), 140 + 50*Math.cos(ph), 70, 0, 7); c.fill();
          c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 262, 512, 26); c.fillStyle = '#fff'; c.fillRect(20, 272, 472*((ph*.05) % 1), 6);
          halo.material.color.set('#9fd8ff'); halo.material.opacity = .22;}
        else {c.fillStyle = '#05080a'; c.fillRect(0, 0, 512, 288); c.globalAlpha = clamp(k*1.5); (globalThis.paintLockCard || ((cc, w2, h2) => {cc.fillStyle = C3.accent; cc.fillRect(0, 0, w2, h2);}))(c, 512, 288);
          c.globalAlpha = 1; halo.material.color.set(C3.accent); halo.material.opacity = .45*clamp(k);}
        tex.needsUpdate = true;};
      setScreen('off');
      return {group: tv, setScreen, center: () => {tv.updateMatrixWorld(true); return scr.localToWorld(V(0, 0, 0));}};},

    // seated low-poly figure (faces -z in its own frame): {group, setSlump(k), fade(k), head()}
    _figure(parent, p, {color = '#9aa3b0', rotY = 0, scale = 1} = {}) {
      const f = new THREE.Group(); f.position.copy(p); f.rotation.y = rotY; f.scale.setScalar(scale); parent.add(f);
      const M = new THREE.MeshStandardMaterial({color, roughness: .7, transparent: true, opacity: 1, emissive: new THREE.Color(color).multiplyScalar(.25)});
      const torso = new THREE.Group(); f.add(torso);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .55, 4, 10), M); body.position.y = .55; torso.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.24, 14, 10), M); head.position.y = 1.22; torso.add(head);
      for (const s of [-1, 1]) {const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .45, 4, 8), M); arm.position.set(s*.34, .62, -.18); arm.rotation.x = 1.1; torso.add(arm);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .5, 4, 8), M); leg.position.set(s*.14, .05, -.35); leg.rotation.x = Math.PI/2; f.add(leg);
        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .4, 4, 8), M); shin.position.set(s*.14, -.3, -.62); f.add(shin);}
      return {group: f, torso, mat: M, setSlump(k) {torso.rotation.x = -.45*k; torso.position.y = -.12*k; torso.position.z = -.12*k;},
        fade(k) {M.opacity = 1 - k; M.depthWrite = k < .01; f.visible = k < .995;},
        head() {f.updateMatrixWorld(true); return head.localToWorld(V(0, 0, 0));}};},

    // glowing wireframe cutaway house (ref-style: only edges drawn, back walls faintly tinted), couch, TV, router on a shelf, phone,
    // optional seated person with a popcorn bowl. Faces +z (camera looks from +x +z). Returns
    // {group, parts: {tv, router, routerFace, couch, door, roof, phone, center}, setScreen, setGlow(k), setSlump(k), fadePerson(k), person, popcorn, leds(t)}
    glassHouse({pos = [0, 0, 0], w = 9, d = 7, h = 3.4, roof = 6, color = '#5CF2C2', person = false, personColor = '#9aa3b0', edge = 1.5, poolOp = .32} = {}) {
      const g = new THREE.Group(); g.position.set(...pos); scene.add(g);
      const col = new THREE.Color(color), eM = new THREE.MeshBasicMaterial({color: col.clone().multiplyScalar(edge), fog: false, toneMapped: false});
      const x0 = -w/2, x1 = w/2, z0 = -d/2, z1 = d/2, r = .07, B = (a, b) => g.add(W.bar(V(...a), V(...b), r, eM));
      for (const y of [0, h]) {B([x0, y, z0], [x1, y, z0]); B([x1, y, z0], [x1, y, z1]); B([x1, y, z1], [x0, y, z1]); B([x0, y, z1], [x0, y, z0]);}
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) B([x, 0, z], [x, h, z]);
      const rg = new THREE.Group(); g.add(rg); const RB = (a, b) => rg.add(W.bar(V(...a), V(...b), r, eM));   // roof: hide it for top-down room shots (setRoof)
      RB([x0, roof, 0], [x1, roof, 0]); for (const x of [x0, x1]) {RB([x, h, z0], [x, roof, 0]); RB([x, h, z1], [x, roof, 0]);}
      B([x1 - .2, 0, z1 - 2.6], [x1 - .2, 2.3, z1 - 2.6]);   // door frame on the +x wall
      const fill = new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .09, side: THREE.DoubleSide, depthWrite: false, fog: false});
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fill); wb.position.set(0, h/2, z0); g.add(wb);
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(d, h), fill); wl.rotation.y = Math.PI/2; wl.position.set(x0, h/2, 0); g.add(wl);
      const gable = new THREE.Shape([new THREE.Vector2(z0, h), new THREE.Vector2(z1, h), new THREE.Vector2(0, roof)]);
      const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), fill); gm.rotation.y = Math.PI/2; gm.position.x = x0; rg.add(gm);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .2, d + .4), mat('#0E2326', {roughness: .9})); slab.position.y = -.1; g.add(slab);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(w*1.6, d*1.8), new THREE.MeshBasicMaterial({map: W.radial('rgba(255,255,255,1)'), color: col, transparent: true, opacity: poolOp, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
      pool.rotation.x = -Math.PI/2; pool.position.y = .02; g.add(pool);
      // couch facing the TV (-z), TV on the back wall, router on a shelf, phone on the couch arm
      const cM = mat('#2b5458', {roughness: .9}), cz = .9;
      g.add(put(new THREE.Mesh(new THREE.BoxGeometry(3.2, .5, 1.1), cM), V(-.6, .25, cz)));
      g.add(put(new THREE.Mesh(new THREE.BoxGeometry(3.2, .8, .3), cM), V(-.6, .7, cz + .5)));
      for (const s of [-1, 1]) g.add(put(new THREE.Mesh(new THREE.BoxGeometry(.3, .7, 1.1), cM), V(-.6 + s*1.6, .4, cz)));
      const TV = W._tv(g, V(-.6, 1.75, z0 + .25), {w: 2.4});
      g.add(put(new THREE.Mesh(new THREE.BoxGeometry(1.5, .08, .6), mat('#3a4a4c')), V(2.7, 1.0, z0 + .4)));
      const rM = mat('#EFE6D2', {roughness: .5, emissive: '#2a2620'});
      const router = new THREE.Mesh(new THREE.BoxGeometry(.9, .22, .45), rM); router.position.set(2.7, 1.15, z0 + .45); g.add(router);
      for (const s of [-1, 1]) {const an = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .55, 6), mat('#2a3236')); an.position.set(2.7 + s*.36, 1.5, z0 + .3); an.rotation.z = -s*.15; g.add(an);}
      const ledM = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({color: col.clone().multiplyScalar(1.8), fog: false, toneMapped: false}));
      ledM.forEach((m, i) => g.add(put(new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), m), V(2.48 + i*.16, 1.15, z0 + .68))));
      const phone = new THREE.Mesh(new THREE.BoxGeometry(.2, .03, .36), new THREE.MeshBasicMaterial({color: col.clone().multiplyScalar(1.2), fog: false})); phone.position.set(1.0, .78, cz); g.add(phone);
      let P = null, pop = [];
      if (person) {P = W._figure(g, V(-.6, .5, cz + .05), {color: personColor});
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(.26, 12, 6, 0, Math.PI*2, Math.PI/2, Math.PI/2), mat('#c9503e')); bowl.position.set(-.6, .95, cz - .45); P.torso.add(bowl); bowl.position.set(0, .45, -.4);
        const pm = new THREE.MeshBasicMaterial({color: '#fff3d6', fog: false});
        pop = Array.from({length: 6}, () => {const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 0), pm); g.add(m); return m;});}
      g.updateMatrixWorld(true);
      const L = (x, y, z) => g.localToWorld(V(x, y, z));
      const H = {group: g, color, person: P, popcorn: pop, tv: TV,
        parts: {tv: TV.center(), router: L(2.7, 1.15, z0 + .45), routerFace: L(2.7, 1.15, z0 + .7), couch: L(-.6, .6, cz), door: L(x1, 0, z1 - 2.6), roof: L(0, roof, 0), phone: L(1.0, .8, cz), center: L(0, h/2, 0),
          bowl: P ? L(-.6, 1.3, cz - .35) : null},
        setScreen: TV.setScreen, setRoof(v) {rg.visible = v;},
        setGlow(k) {eM.color.copy(col).multiplyScalar(edge*k); pool.material.opacity = poolOp*k;},
        setSlump(k) {if (P) P.setSlump(k);}, fadePerson(k) {if (P) P.fade(k); pop.forEach(m => m.visible = k < .5 && m.userData.on !== false);},
        leds(t) {ledM.forEach((m, i) => m.color.copy(col).multiplyScalar((Math.sin(t*9 + i*2.1) > -.2) ? 1.9 : .35));}};
      return H;},

    // striped hotel tower (dark teal, cream window stripes) with one glass cutaway room sticking out of its +z face at floor 3:
    // bed, orange suitcase, TV, router, a violet "you" figure. {group, parts: {tv, bed, suitcase, you, router, room, top}, rise(k), setScreen, you: figure, tv}
    hotel({pos = [0, 0, 0], w = 10, d = 10, h = 26, color = '#FF6B2C', youColor = '#8C7DFF'} = {}) {
      const g = new THREE.Group(); g.position.set(...pos); scene.add(g);
      const stripe = textTex(64, 256, (c, cw, ch) => {c.fillStyle = '#10262A'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#d9cfb8'; for (let i = 0; i < 9; i++) c.fillRect(0, 10 + i*28, cw, 7);});
      const tM = new THREE.MeshStandardMaterial({color: '#ffffff', map: stripe, roughness: .8, emissive: '#ffffff', emissiveMap: stripe, emissiveIntensity: .3});
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [tM, tM, mat('#163338'), mat('#163338'), tM, tM]); tower.position.y = h/2; g.add(tower);
      const room = new THREE.Group(); room.position.set(0, 7, d/2 + 3); g.add(room);
      const col = new THREE.Color(color), eM = new THREE.MeshBasicMaterial({color: col.clone().multiplyScalar(1.5), fog: false, toneMapped: false});
      const rw = 8, rd = 6, rh = 3.4, B = (a, b) => room.add(W.bar(V(...a), V(...b), .07, eM));
      for (const y of [0, rh]) {B([-rw/2, y, -rd/2], [rw/2, y, -rd/2]); B([rw/2, y, -rd/2], [rw/2, y, rd/2]); B([rw/2, y, rd/2], [-rw/2, y, rd/2]); B([-rw/2, y, rd/2], [-rw/2, y, -rd/2]);}
      for (const [x, z] of [[-rw/2, -rd/2], [rw/2, -rd/2], [rw/2, rd/2], [-rw/2, rd/2]]) B([x, 0, z], [x, rh, z]);
      room.add(put(new THREE.Mesh(new THREE.BoxGeometry(rw + .3, .25, rd + .3), mat('#0E2326')), V(0, -.12, 0)));
      const back = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false, fog: false})); back.position.set(0, rh/2, -rd/2 + .02); room.add(back);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(rw*1.3, rd*1.3), new THREE.MeshBasicMaterial({map: W.radial('rgba(255,255,255,1)'), color: col, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
      pool.rotation.x = -Math.PI/2; pool.position.y = .02; room.add(pool);
      room.add(put(new THREE.Mesh(new THREE.BoxGeometry(3, .5, 2.2), mat('#e8e2d4', {roughness: .9})), V(-.8, .25, .9)));        // bed
      room.add(put(new THREE.Mesh(new THREE.BoxGeometry(3, .9, .25), mat('#4a3a5c')), V(-.8, .55, 2.0)));                       // headboard
      room.add(put(new THREE.Mesh(new THREE.BoxGeometry(.9, .2, .5), mat('#ffffff')), V(-1.6, .6, 1.6)));                       // pillow
      const suit = new THREE.Group(); suit.position.set(1.6, 0, 1.4); room.add(suit);
      suit.add(put(new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .45), mat(color, {roughness: .5, emissive: '#3a1400'})), V(0, .62, 0)));
      suit.add(put(new THREE.Mesh(new THREE.TorusGeometry(.18, .04, 6, 12, Math.PI), mat('#222')), V(0, 1.18, 0)));
      const TV = W._tv(room, V(-.6, 1.8, -rd/2 + .2), {w: 2.2});
      room.add(put(new THREE.Mesh(new THREE.BoxGeometry(.6, .16, .32), mat('#EFE6D2', {emissive: '#2a2620'})), V(2.6, 1.0, -rd/2 + .3)));
      const you = W._figure(room, V(-.8, .55, .4), {color: youColor});
      const yph = new THREE.Mesh(new THREE.BoxGeometry(.14, .26, .03), new THREE.MeshBasicMaterial({color: '#5CF2C2', fog: false})); yph.position.set(.25, .9, -.42); yph.rotation.x = -.6; you.torso.add(yph);
      g.updateMatrixWorld(true);
      const L = (x, y, z) => {g.updateMatrixWorld(true); return room.localToWorld(V(x, y, z));};
      return {group: g, room, tower, you, tv: TV, setScreen: TV.setScreen, youPhone: yph,
        parts: {tv: () => TV.center(), bed: () => L(-.8, .6, .9), suitcase: () => L(1.6, 1.2, 1.4), you: () => you.head(), router: () => L(2.6, 1.0, -rd/2 + .3), room: () => L(0, rh/2, 0),
          top: () => {g.updateMatrixWorld(true); return g.localToWorld(V(0, h, 0));}, phone: () => {g.updateMatrixWorld(true); return yph.localToWorld(V(0, 0, 0));}},
        rise(k) {g.scale.set(1, Math.max(k, .001), 1); g.visible = k > .001;},
        setGlow(k) {eM.color.copy(col).multiplyScalar(1.5*k);}};},

    // glowing ground trail along a street polyline [[x, z], ...] (the 3D flow()): strip + soft halo + travelling dots.
    // set(op, progress = 1, t) draws it on (progress 0..1) and moves the dots with t. o.dashed: 1 m dashes
    trail(points, {color = '#5CF2C2', width = .4, dashed = false, dots = 4, speed = .22, y = .06, dot = .32, dotGain = 1.3} = {}) {
      const pts = points.map(([x, z]) => V(x, y, z)), seg = [], lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const total = lens[lens.length - 1];
      const at = u => {const s = clamp(u)*total; let i = 1; while (i < lens.length - 1 && lens[i] < s) i++; return pts[i - 1].clone().lerp(pts[i], (s - lens[i - 1])/Math.max(lens[i] - lens[i - 1], 1e-6));};
      const mkStrip = (wd, m) => {const pos = [], step = .5, n = Math.ceil(total/step);
        for (let k = 0; k < n; k++) {if (dashed && Math.floor(k*step) % 2) continue; const a = at(k/n), b = at((k + 1)/n), dir = b.clone().sub(a).normalize(), nx = V(-dir.z, 0, dir.x).multiplyScalar(wd/2);
          const p1 = a.clone().add(nx), p2 = a.clone().sub(nx), p3 = b.clone().add(nx), p4 = b.clone().sub(nx); pos.push(...p1.toArray(), ...p2.toArray(), ...p3.toArray(), ...p3.toArray(), ...p2.toArray(), ...p4.toArray());}
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const me = new THREE.Mesh(geo, m); me.userData.n = pos.length/3; scene.add(me); return me;};
      const c = new THREE.Color(color);
      const core = mkStrip(width, new THREE.MeshBasicMaterial({color: c.clone().multiplyScalar(1.6), transparent: true, opacity: 1, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide}));
      const halo = mkStrip(width*4, new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide}));
      halo.position.y = -.005;
      const dm = new THREE.MeshBasicMaterial({color: c.clone().lerp(new THREE.Color('#ffffff'), .35).multiplyScalar(dotGain), fog: false, toneMapped: false, transparent: true});
      const ds = Array.from({length: dots}, () => {const m = new THREE.Mesh(new THREE.SphereGeometry(dot, 10, 8), dm); scene.add(m); return m;});
      const T = {total, at, core, halo,
        set(op, progress = 1, t = 0) {const vis = op > .003 && progress > .001; core.visible = halo.visible = vis;
          core.material.opacity = op; halo.material.opacity = .25*op; dm.opacity = op;
          const n = Math.floor(core.userData.n*clamp(progress)/6)*6; core.geometry.setDrawRange(0, n); const nh = Math.floor(halo.userData.n*clamp(progress)/6)*6; halo.geometry.setDrawRange(0, nh);
          ds.forEach((m, i) => {const u = ((t*speed*20/Math.max(total, 1) + i/dots) % 1 + 1) % 1; m.visible = vis && u <= progress; if (m.visible) m.position.copy(at(u)).setY(y + dot*.6);});}};
      T.set(0); return T;},

    // translucent dome over a spot: hemisphere + 3 wire arcs + floor ring. set(k, t) grows it (0..1); pulse(t0) sends a ring up over it
    dome(center, r = 9, color = '#5CF2C2', {shellOp = .12, wireOp = .8, wire = .05} = {}) {
      const g = new THREE.Group(); g.position.copy(center); scene.add(g);
      const c = new THREE.Color(color);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 16, 0, Math.PI*2, 0, Math.PI/2), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending}));
      g.add(shell);
      const wm = new THREE.MeshBasicMaterial({color: c.clone().multiplyScalar(1.5), transparent: true, opacity: .8, fog: false, toneMapped: false});
      for (let i = 0; i < 3; i++) {const a = new THREE.Mesh(new THREE.TorusGeometry(r, wire, 5, 64, Math.PI), wm); a.rotation.y = i*Math.PI/3; g.add(a);}
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .09, 5, 72), wm); ring.rotation.x = Math.PI/2; g.add(ring);
      const pr = new THREE.Mesh(new THREE.TorusGeometry(1, .12, 5, 64), new THREE.MeshBasicMaterial({color: c.clone().multiplyScalar(2), transparent: true, fog: false, toneMapped: false})); pr.rotation.x = Math.PI/2; g.add(pr);
      const pulses = [];
      return {group: g, pulse(t0) {pulses.push(t0); return this;},
        set(k, t = 0) {g.visible = k > .002; const s = Math.max(k, .001); g.scale.set(s, s, s); shell.material.opacity = shellOp*clamp(k); wm.opacity = wireOp*clamp(k);
          let ph = -1; for (const p of pulses) {const d = (t - p)/1.1; if (d >= 0 && d < 1) ph = d;}
          pr.visible = ph >= 0 && k > .5; if (pr.visible) {const a = ph*Math.PI/2; pr.scale.setScalar(Math.max(r*Math.cos(a), .01)); pr.position.y = r*Math.sin(a); pr.material.opacity = 1 - ph;}}};},

    // 3D camera hits (the 2D punch/shake move only #stage): punch = quick fov squeeze, shake = position jitter in metres
    punch(t, amt = .05) {punches.push([t, amt]); return W;},
    shake(t, amt = .12, dur = .35) {shakes.push([t, amt, dur]); return W;},

    // camera keyframes: [[t, [px,py,pz], [lx,ly,lz], fov?], ...]; eased between keys. Or a function t => {p, l, fov, roll}.
    shots(keys) {W._shots = keys; return W;},
    // run the updaters + camera for t (cached per t); called by render(), toScreen() and overlays
    prepare(t) {if (W._t === t) return; W._t = t; for (const f of updaters) f(t); applyCam(t); for (const f of afterCam) f(t);},

    // ================= v2: transitions (no hard cuts) =================
    // whips([t, ...], {frames: 10, blur: 6}): at each scene change t inside ONE place, the camera travels from the outgoing
    // shot's framing (t - h) to the incoming one's (t + h) over `frames` (smootherstep), with `blur` averaged sub-frames.
    whips(list, {frames = 10, blur = 6} = {}) {
      for (const e of list) {const [tc, fr = frames] = Array.isArray(e) ? e : [e], h = fr/2/W.fps; whipL.push({tc, h}); if (blur > 1) blurL.push([tc - h - .5/W.fps, tc + h + .5/W.fps, blur]);}
      return W;},
    // dissolves([t, ...] or [[t, frames], ...], {frames: 9}): between PLACES, cross-fade the outgoing and incoming worlds over
    // `frames` centred on t. Both worlds stay live if the episode picks its scene with W.st(t) (see st); otherwise each side
    // holds its frame at the cut while it fades.
    dissolves(list, {frames = 9, blur = 0} = {}) {
      for (const e of list) {const [tc, fr = frames] = Array.isArray(e) ? e : [e], h = fr/2/W.fps; dissL.push({tc, h}); if (blur > 1) blurL.push([tc - h, tc + h, blur]);}
      return W;},
    // blur(t0, t1, subs = 4): sub-frame motion blur on any span (fast pans, spins). render.py --blur N overrides subs (0 = off)
    blur(t0, t1, subs = 4) {blurL.push([t0, t1, subs]); return W;},
    // scene clock: use sceneAt(W3.st(t)) (scene choice only, animate with t) so a dissolve can render both sides live
    st(t) {W._usesSt = true; const s = W._side; if (!s) return t; return s.a ? Math.min(t, s.tc - 1e-4) : Math.max(t, s.tc);},
    fps: o.fps || 30,

    // ================= v2: look =================
    // sun({az: 35, el: 50, color, intensity, size: 40, mapSize: 2048, center, bias, normalBias, radius}): a world-fixed
    // directional light (az 0 = toward -z, 90 = +x; el above the horizon) that casts the soft shadows. Its shadow box (size m)
    // follows the camera's look point (or `center`: [x, y, z] or t => [x, y, z]), snapped to texels so shadows never swim.
    // Returns {light, set(o)}: call set({az, el, intensity}) in an updater for a per-scene sun.
    sun(s = {}) {
      if (!sunH) {const L = new THREE.DirectionalLight('#ffffff', 1); scene.add(L); scene.add(L.target); sunH = {light: L, o: {az: 35, el: 50, color: '#c9d4ff', intensity: 1.6, size: 40, mapSize: 2048, bias: -.0004, normalBias: .02, radius: 3}, set(x) {Object.assign(sunH.o, x); cfgSun(); return sunH;}};
        afterCam.push(t => placeSun(t));}
      return sunH.set(s);},
    // env({top, horizon, ground, intensity, boxes: [[[dx, dy, dz], size, color, power], ...]}): soft image-based light from a
    // generated gradient room (PMREM). Gives smooth materials real reflections and gentle fill; colours bake in the intensity.
    env(e = {}) {scene.environment = makeEnv(e); return W;},
    // dof({cInf, focus, maxCoC} | t => ({cInf, focus})): lens blur (needs create({dof: true})). cInf = blur-disc radius in px at
    // 1080x1920 for things at infinity (close-ups 12-16, mediums 8-12, wides 0 = off). focus = a world point [x, y, z] /
    // Vector3, a distance in metres, or omitted (= the camera's look point). Values may be functions of t.
    dof(spec) {if (!lens) {console.warn('world3d: dof() needs create({dof: true})'); return W;} dofSpec = spec; return W;},
    // load(['assets/bg.png', ...]): preload textures (await it in preload, or pass create({textures})); tex(url) = cached one
    async load(urls) {for (const u of [].concat(urls)) if (!texCache[u]) {const tx = await new THREE.TextureLoader().loadAsync(u); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; texCache[u] = tx;} return W;},
    tex(u) {if (!texCache[u]) throw new Error(`world3d: texture ${u} not loaded (W3.load it in preload)`); return texCache[u];},
    // backdrop(src, o): a painted image (episode assets/) behind the real 3D props. Unlit by default (colours as painted).
    //  plane (default): {pos: [x, y, z], w, h (default from the image), rotY, lookAt: [x, y, z]}
    //  cylinder: {mode: 'cylinder', center, radius: 80, arc: 120 (deg), yaw: 0 (deg, 0 = centred on -z), y: 0 (bottom), height}
    //  screen: {mode: 'screen', parallax: .04}: fills the frame behind everything (a painted sky), slides a little as the camera turns
    //  all: {tint: 1 | '#hex', opacity, alpha (png cut-outs), fog: false, lit: false (true = MeshStandard, takes light + shadow)}
    backdrop(src, b = {}) {
      const tx0 = typeof src === 'string' ? W.tex(src) : src, asp = tx0.image ? tx0.image.height/tx0.image.width : .5625, mode = b.mode || 'plane';
      const tx = mode === 'cylinder' || mode === 'screen' ? tx0.clone() : tx0; tx.needsUpdate = true;
      const tint = typeof b.tint === 'number' ? new THREE.Color(b.tint, b.tint, b.tint) : new THREE.Color(b.tint || '#ffffff');
      const base = {map: tx, color: tint, transparent: !!b.alpha || (b.opacity ?? 1) < 1, opacity: b.opacity ?? 1, depthWrite: !b.alpha && mode !== 'screen', fog: !!b.fog};
      const M = b.lit ? new THREE.MeshStandardMaterial({...base, roughness: 1}) : new THREE.MeshBasicMaterial({...base, toneMapped: false});
      let m;
      if (mode === 'cylinder') {const R = b.radius || 80, arc = (b.arc || 120)*Math.PI/180, H = b.height || R*arc*asp, th = Math.PI + (b.yaw || 0)*Math.PI/180;
        M.side = THREE.BackSide; tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1; tx.offset.x = 1;
        m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true, th - arc/2, arc), M);
        const c = b.center || [0, 0, 0]; m.position.set(c[0], (b.y || 0) + H/2, c[2]);}
      else if (mode === 'screen') {M.depthTest = false; m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M); m.renderOrder = -9; m.frustumCulled = false;
        const D = b.dist || 1500, par = b.parallax ?? .04, iasp = 1/asp;
        afterCam.push(() => {const vh = 2*D*Math.tan(cam.fov*Math.PI/360), vw = vh*cam.aspect, cover = Math.max(vw/(vh*iasp), 1)*(1 + 2*par);
          m.scale.set(vh*iasp*cover, vh*cover, 1); m.position.copy(cam.position).addScaledVector(V(0, 0, -1).applyQuaternion(cam.quaternion), D); m.quaternion.copy(cam.quaternion);
          const yaw = Math.atan2(-look.x + cam.position.x, -look.z + cam.position.z), pit = Math.atan2(look.y - cam.position.y, Math.hypot(look.x - cam.position.x, look.z - cam.position.z));
          m.position.addScaledVector(V(1, 0, 0).applyQuaternion(cam.quaternion), Math.sin(yaw)*par*vw).addScaledVector(V(0, 1, 0).applyQuaternion(cam.quaternion), -Math.sin(pit)*par*vh);});}
      else {const w = b.w || 40, h = b.h || w*asp; m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M); m.position.set(...(b.pos || [0, h/2, -60])); m.rotation.y = b.rotY || 0; if (b.lookAt) m.lookAt(...b.lookAt);}
      if (b.alpha) m.renderOrder = -5;
      m.userData.noShadow = !b.lit; m.userData.noGhost = true; scene.add(m); return m;},
    // blob(pos, r, {opacity: .45}): soft round contact shadow on the ground (cheap; pair with real shadows or use alone)
    blob(p, rad = .5, {opacity = .45, color = '#000000', y = .012} = {}) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(rad*2, rad*2), new THREE.MeshBasicMaterial({map: W.radial('rgba(255,255,255,1)'), color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}));
      m.rotation.x = -Math.PI/2; const q = arr(p); m.position.set(q[0], (q[1] || 0) + y, q[2]); m.userData.noShadow = true; m.renderOrder = 1; scene.add(m); return m;},
    // shadowify(root = scene): every lit mesh casts + receives (glows, sprites, lines and depthWrite:false see-through stuff skipped).
    // Runs once by itself on the first render when shadows are on; call it again for things you add later.
    shadowify(root = scene, {cast = true, receive = true} = {}) {
      root.traverse(m => {if (!m.isMesh || m.userData.noShadow) return; const ms = [].concat(m.material);
        if (!ms.every(x => x && (x.isMeshStandardMaterial || x.isMeshLambertMaterial || x.isMeshPhongMaterial || x.isMeshToonMaterial) && !(x.transparent && !x.depthWrite))) return;
        m.castShadow = cast; m.receiveShadow = receive;});
      return W;},
    // world point -> stage px {x, y, behind} for time t (or for the current state if t is undefined)
    toScreen(v, t) {if (t !== undefined) W.prepare(t); const p = v.clone().project(cam); return {x: (p.x + 1)/2*Wd, y: (1 - p.y)/2*Hd, behind: p.z > 1};},
    // render a still of time t from a custom camera to a dataURL (w x h); call in setup() so it is identical in every render worker
    snapshot(t, pos, look, fov = 45, w = 360, h = 300) {
      ensure();
      for (const f of updaters) f(t);
      cam.position.set(...pos); cam.up.set(0, 1, 0); cam.lookAt(...look); cam.fov = fov; cam.aspect = w/h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      if (skyGroup) skyGroup.position.copy(cam.position);
      const lensOn = lens && lens.enabled; if (lens) lens.enabled = false;   // no stale-focus lens blur on snapshots
      r.setSize(w*2, h*2, false); composer.setSize(w*2, h*2); composer.render(); if (lens) lens.enabled = lensOn;
      const url = canvas.toDataURL('image/jpeg', .9);
      r.setSize(Wd, Hd, false); composer.setSize(Wd, Hd); cam.aspect = Wd/Hd; cam.updateProjectionMatrix(); W._t = NaN;
      return url;},
    render(t) {
      ensure();
      const plan = planAt(t);
      if (!plan) {W.prepare(t); composer.render(); W._t = NaN; if (postCv && postCv.style.display !== 'none') postCv.style.display = 'none'; return;}
      // composite: weighted running average of sub-frames / both sides of a dissolve on a 2D canvas over #w3
      if (!postCv) {postCv = document.createElement('canvas'); postCv.id = 'w3post'; postCv.width = Wd; postCv.height = Hd; postCv.style.cssText = canvas.style.cssText;
        canvas.after(postCv); postCtx = postCv.getContext('2d');}
      let acc = 0;
      for (const s of plan) {
        W._side = s.side; W._t = NaN;
        W.prepare(s.side && !W._usesSt ? (s.side.a ? Math.min(s.t, s.side.tc - 1e-4) : Math.max(s.t, s.side.tc)) : s.t);
        composer.render(); acc += s.w; postCtx.globalAlpha = s.w/acc; postCtx.drawImage(canvas, 0, 0);}
      W._side = null; W._t = NaN; postCtx.globalAlpha = 1;
      postCv.style.filter = canvas.style.filter; postCv.style.opacity = canvas.style.opacity; postCv.style.display = canvas.style.display === 'none' ? 'none' : '';}};

  // ---------- v2 internals ----------
  const afterCam = [], texCache = {};
  let sunH = null, dofSpec = null, postCv = null, postCtx = null, shadowed = !SH || o.autoShadow === false;
  function ensure() {if (!shadowed) {shadowed = true; W.shadowify();}}
  // render plan for t: null = a plain frame (the legacy path); else [{t, side, w}] samples to average
  function planAt(t) {
    if (!blurL.length && !dissL.length) return null;
    const ov = globalThis.W3_BLUR, bl = blurL.find(([a, b]) => t >= a && t < b);
    const n = bl ? (ov !== undefined ? (ov > 1 ? Math.round(ov) : 1) : bl[2]) : 1;
    const dAt = tt => dissL.find(d => tt >= d.tc - d.h && tt < d.tc + d.h);
    if (n <= 1 && !dAt(t)) return null;
    const S = [];
    for (let i = 0; i < n; i++) {const tt = t + (n > 1 ? ((i + .5)/n - .5)/W.fps : 0), d = dAt(tt);
      if (!d) {S.push({t: tt, side: null, w: 1/n}); continue;}
      const k = (tt - d.tc + d.h)/(2*d.h), kk = k*k*(3 - 2*k);
      if (kk < 1) S.push({t: tt, side: {a: true, tc: d.tc}, w: (1 - kk)/n});
      if (kk > 0) S.push({t: tt, side: {a: false, tc: d.tc}, w: kk/n});}
    return S;}
  function cfgSun() {const L = sunH.light, s = sunH.o; L.color.set(s.color); L.intensity = s.intensity;
    if (SH) {L.castShadow = true; if (L.shadow.mapSize.x !== s.mapSize) {L.shadow.mapSize.set(s.mapSize, s.mapSize); if (L.shadow.map) {L.shadow.map.dispose(); L.shadow.map = null;}}
      L.shadow.bias = s.bias; L.shadow.normalBias = s.normalBias; L.shadow.radius = s.radius; if (SH === 'vsm') L.shadow.blurSamples = 16;
      const c = L.shadow.camera, h = s.size/2; if (c.right !== h || c.far !== s.size*4) {c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.near = .1; c.far = s.size*4; c.updateProjectionMatrix();}}}
  const _sd = new THREE.Vector3(), _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sc = new THREE.Vector3();
  function placeSun(t) {const s = sunH.o, L = sunH.light, az = s.az*Math.PI/180, el = s.el*Math.PI/180;
    _sd.set(Math.sin(az)*Math.cos(el), Math.sin(el), -Math.cos(az)*Math.cos(el)).normalize();
    const c = typeof s.center === 'function' ? s.center(t) : s.center; _sc.copy(c ? V(...arr(c)) : look);
    _sr.crossVectors(V(0, 1, 0), _sd); if (_sr.lengthSq() < 1e-6) _sr.set(1, 0, 0); _sr.normalize(); _su.crossVectors(_sd, _sr).normalize();
    const tx = s.size/s.mapSize, a = Math.round(_sc.dot(_sr)/tx)*tx, b = Math.round(_sc.dot(_su)/tx)*tx, dd = _sc.dot(_sd);   // texel snap
    _sc.copy(_sr).multiplyScalar(a).addScaledVector(_su, b).addScaledVector(_sd, dd);
    L.target.position.copy(_sc); L.position.copy(_sc).addScaledVector(_sd, s.size*2); L.target.updateMatrixWorld(); L.updateMatrixWorld();}
  function makeEnv({top = '#3a4f86', horizon = '#1f2a4a', ground = '#0a0d16', intensity = 1, boxes = [[[.3, 1, .45], 30, '#dfe6ff', 3], [[-1, .35, -.2], 18, '#8fa6ff', 1.2]]} = {}) {
    const es = new THREE.Scene(), I = intensity;
    es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false,
      uniforms: {top: {value: new THREE.Color(top).multiplyScalar(I)}, hor: {value: new THREE.Color(horizon).multiplyScalar(I)}, gnd: {value: new THREE.Color(ground).multiplyScalar(I)}},
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0. ? mix(hor, top, pow(clamp(y*1.6, 0., 1.), .6)) : mix(hor, gnd, clamp(-y*4., 0., 1.)); gl_FragColor = vec4(c, 1.); }'})));
    for (const [d, sz, c, pw] of boxes) {const p = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(pw*I), side: THREE.DoubleSide}));
      p.position.copy(V(...d).normalize().multiplyScalar(40)); p.lookAt(0, 0, 0); es.add(p);}
    const pm = new THREE.PMREMGenerator(r), rt = pm.fromScene(es, .04); pm.dispose(); return rt.texture;}
  if (lens) afterCam.push(t => {const sp = typeof dofSpec === 'function' ? dofSpec(t) : dofSpec, val = x => typeof x === 'function' ? x(t) : x;
    const ci = sp ? val(sp.cInf) || 0 : 0; lens.enabled = ci > .25; if (!lens.enabled) return;
    const f = sp.focus === undefined ? look : val(sp.focus);
    lens.set(ci, typeof f === 'number' ? f : Math.max(.05, -V(...arr(f)).applyMatrix4(cam.matrixWorldInverse).z), val(sp.maxCoC));});
  if (REAL) {W.env(o.env === undefined || typeof o.env === 'object' ? o.env || {} : {intensity: o.env}); W.sun(o.sun || {});}
  else {if (o.env) W.env(typeof o.env === 'object' ? o.env : {intensity: o.env}); if (o.sun) W.sun(o.sun);}
  if (o.textures) await W.load(o.textures);
  return W;
}

// ---------- lens blur (port of the cartoon-3d-short thin-lens DOF, MIT): two deterministic gather passes ----------
// CoC radius (px at 1080x1920) = cInf * |1 - focus / depth|, x nearScale in front of the focus plane, clamped to maxCoC; every
// pixel size scales with output height / 1920. pre: 16 taps over .29 x CoC fills the gaps; main: Vogel disc over .96 x CoC.
// A sample counts only if its own CoC reaches this pixel; a farther sample never spreads wider than this pixel's own CoC
// (sharp subjects keep clean edges). Fixed pattern: no noise, no flicker. o.near = true adds a near-field gather (foreground bleed).
const LENS_FRAG = `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 resolution;
uniform float cameraNear, cameraFar, focus, cInf, nearScale, maxCoC;
varying vec2 vUv;
#define GOLDEN 2.39996323
float distAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
float cocAt(float d, float s) { float c = cInf*s*(1.0 - focus/max(d, 1e-3)); if (c < 0.0) c *= nearScale; return clamp(c, -maxCoC*s, maxCoC*s); }
void main() {
  vec4 base = texture2D(tColor, vUv); vec2 texel = 1.0/resolution;
  float s = resolution.y/1920.0, d0 = distAt(vUv), r0 = abs(cocAt(d0, s)), R = r0*SPREAD;
  vec3 acc = base.rgb; float wsum = 1.0;
  if (R > 0.5) {
    for (int i = 0; i < TAPS; i++) {
      float rr = sqrt((float(i) + 0.5)/float(TAPS))*R, a = float(i)*GOLDEN + ROT;
      vec2 suv = uv0(vUv + vec2(cos(a), sin(a))*rr*texel);
      float ds = distAt(suv), rs = abs(cocAt(ds, s))*SPREAD;
      if (ds > d0) rs = min(rs, R);
      float w = clamp(rs - rr + 0.5, 0.0, 1.0);
      acc += texture2D(tColor, suv).rgb*w; wsum += w;
    }
  }
  vec3 col = acc/wsum;
#if NEAR_TAPS > 0
  float M = maxCoC*s; vec3 fg = vec3(0.0); float fw = 0.0, cov = 0.0;
  for (int i = 0; i < NEAR_TAPS; i++) {
    float rr = sqrt((float(i) + 0.5)/float(NEAR_TAPS))*M; if (rr <= R) continue;
    float a = float(i)*GOLDEN + 1.0; vec2 suv = uv0(vUv + vec2(cos(a), sin(a))*rr*texel);
    float ds = distAt(suv); if (ds >= d0*0.97) continue;
    float rs = abs(cocAt(ds, s)), w = clamp(rs - rr + 0.5, 0.0, 1.0);
    fg += texture2D(tColor, suv).rgb*w; fw += w; cov += w*(M*M)/max(rs*rs, 1.0);
  }
  if (fw > 0.0) col = mix(col, fg/fw, clamp(cov/float(NEAR_TAPS), 0.0, 1.0));
#endif
  gl_FragColor = vec4(col, base.a);
}`;
// half (default): both gathers run at half resolution (offsets still in full-res px) and a full-res composite keeps
// in-focus pixels sharp (blend by CoC), about 5x cheaper on SwiftShader. half: false = the full-res original (+ near field).
const LENS_COMP = `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tBlur; uniform sampler2D tDepth; uniform vec2 resolution;
uniform float cameraNear, cameraFar, focus, cInf, nearScale, maxCoC;
varying vec2 vUv;
float distAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
float cocAt(float d, float s) { float c = cInf*s*(1.0 - focus/max(d, 1e-3)); if (c < 0.0) c *= nearScale; return clamp(c, -maxCoC*s, maxCoC*s); }
void main() { vec4 base = texture2D(tColor, vUv); float r0 = abs(cocAt(distAt(vUv), resolution.y/1920.0));
  gl_FragColor = vec4(mix(base.rgb, texture2D(tBlur, vUv).rgb, smoothstep(0.6, 2.0, r0)), base.a); }`;
class LensBlurPass extends Pass {
  constructor(w, h, cam, {maxCoC = 24, nearScale = 1.2, taps, near = false, half = true} = {}) {
    super(); this.cam = cam; this.half = half && !near;
    const uni = () => ({tColor: {value: null}, tBlur: {value: null}, tDepth: {value: null}, resolution: {value: new THREE.Vector2(w, h)}, cameraNear: {value: .1}, cameraFar: {value: 1000},
      focus: {value: 10}, cInf: {value: 0}, nearScale: {value: nearScale}, maxCoC: {value: maxCoC}});
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }';
    const mk = (T, spread, nt, rot) => new THREE.ShaderMaterial({defines: {TAPS: T, SPREAD: spread.toFixed(4), NEAR_TAPS: nt, ROT: rot.toFixed(4)}, uniforms: uni(), vertexShader: vs,
      fragmentShader: LENS_FRAG.replace('varying vec2 vUv;', 'varying vec2 vUv;\nvec2 uv0(vec2 u) { return clamp(u, vec2(0.0), vec2(1.0)); }'), depthTest: false, depthWrite: false});
    this.pre = mk(16, .287, 0, .61); this.main = mk(taps || (this.half ? 32 : 48), .958, near ? 32 : 0, 0); this.maxCoC0 = maxCoC;
    this.comp = new THREE.ShaderMaterial({uniforms: uni(), vertexShader: vs, fragmentShader: LENS_COMP, depthTest: false, depthWrite: false});
    this.mats = [this.pre, this.main, this.comp];
    const d = this.half ? 2 : 1; this.rtA = new THREE.WebGLRenderTarget(Math.ceil(w/d), Math.ceil(h/d), {type: THREE.HalfFloatType});
    this.rtB = this.half ? this.rtA.clone() : null; this.quad = new FullScreenQuad(this.pre);}
  set(cInf, focus, maxCoC) {for (const m of this.mats) {const u = m.uniforms; u.cInf.value = cInf; u.focus.value = focus; u.maxCoC.value = maxCoC ?? this.maxCoC0;}}
  setSize(w, h) {const d = this.half ? 2 : 1; this.rtA.setSize(Math.ceil(w/d), Math.ceil(h/d)); if (this.rtB) this.rtB.setSize(Math.ceil(w/d), Math.ceil(h/d)); for (const m of this.mats) m.uniforms.resolution.value.set(w, h);}
  render(renderer, writeBuffer, readBuffer) {
    for (const m of this.mats) {m.uniforms.tDepth.value = readBuffer.depthTexture; m.uniforms.cameraNear.value = this.cam.near; m.uniforms.cameraFar.value = this.cam.far;}
    const out = this.renderToScreen ? null : writeBuffer, draw = (m, rt) => {this.quad.material = m; renderer.setRenderTarget(rt); this.quad.render(renderer);};
    this.pre.uniforms.tColor.value = readBuffer.texture; draw(this.pre, this.rtA);
    this.main.uniforms.tColor.value = this.rtA.texture;
    if (!this.half) {draw(this.main, out); return;}
    draw(this.main, this.rtB);
    this.comp.uniforms.tColor.value = readBuffer.texture; this.comp.uniforms.tBlur.value = this.rtB.texture; draw(this.comp, out);}
}

