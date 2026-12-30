import * as THREE from 'three';
import profiles from '../../data/profiles.json';
import { packGeometry, packMaterial } from './pack.js';

// One fixed canvas. One world unit is one CSS pixel at z = 0, so a mesh can be laid
// directly over any element: CSS decides the layout and the 3D pack follows it.
const FOV = 26, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export class Stage {
  constructor(canvas, { reduced = false } = {}) {
    this.canvas = canvas; this.reduced = reduced; this.small = matchMedia('(max-width: 760px)').matches;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
    this.shared = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uLine: { value: -1e5 }, uFloor: { value: 1e5 }, uPond: { value: 0 }, uPtr: { value: new THREE.Vector3(0.5, 0, 0) }, uDpr: { value: 1 } };
    this.ptr = { x: 0, y: 0, tx: 0, ty: 0 }; this.packs = []; this.time = 0; this.last = 0; this.frames = 0; this.slow = 0; this.running = true;
    this.maxDpr = Math.min(devicePixelRatio || 1, this.small ? 1.5 : 1.75); this.dpr = this.maxDpr;
    this.loader = new THREE.TextureLoader(); this.geo = {};
    this.resize = this.resize.bind(this); this.loop = this.loop.bind(this);
    addEventListener('resize', this.resize);
    addEventListener('pointermove', (e) => { this.ptr.tx = (e.clientX / this.w) * 2 - 1; this.ptr.ty = (e.clientY / this.h) * 2 - 1; const u = this.shared.uPtr.value; u.x = e.clientX / this.h; if (this.pond && Math.abs(e.clientY - this.shared.uLine.value) < 160) u.z = Math.min(1, u.z + 0.07); }, { passive: true });
    document.addEventListener('visibilitychange', () => { this.last = 0; });
    this.resize();
  }
  resize() {
    // Mobile browsers change innerHeight as the address bar hides; the canvas uses the large viewport so nothing jumps.
    this.w = document.documentElement.clientWidth; this.h = this.canvas.clientHeight || innerHeight;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false);
    this.shared.uRes.value.set(this.w, this.h); this.shared.uDpr.value = this.dpr;
    this.camera.aspect = this.w / this.h; this.dist = this.h / 2 / Math.tan((FOV * Math.PI) / 360); this.camera.position.z = this.dist; this.camera.far = this.dist * 4; this.camera.near = this.dist * 0.1; this.camera.updateProjectionMatrix();
    this.onresize?.();
  }
  scan(root = document) {
    root.querySelectorAll('[data-pack]').forEach((el) => {
      if (el._gl || !profiles[el.dataset.pack]) return;
      const d = el.dataset, p = { el, slug: d.pack, profile: profiles[d.pack], scene: el.closest('[data-scene]'), from: +(d.from ?? -58), to: +(d.to ?? 58), float: +(d.float ?? 1), z: +(d.z ?? 0), lean: +(d.lean ?? 0), rim: d.rim || '#ffffff', drag: 0, dragV: 0, seed: Math.random() * 9, mode: d.mode || 'pass', show: 0, ry: null };
      el._gl = p; this.packs.push(p); if (d.drag !== undefined) this.draggable(p);
    });
  }
  draggable(p) {
    let x = null; const el = p.el; el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    el.addEventListener('pointerdown', (e) => { x = e.clientX; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; });
    el.addEventListener('pointermove', (e) => { if (x === null) return; const dx = e.clientX - x; x = e.clientX; p.drag += dx * 0.011; p.dragV = dx * 0.011; });
    const up = () => { x = null; el.style.cursor = 'grab'; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') p.dragV = -0.09; else if (e.key === 'ArrowRight') p.dragV = 0.09; else return; e.preventDefault(); });
    p.held = () => x !== null;
  }
  build(p) {
    p.building = true;
    this.loader.load(`/packs/${p.slug}-tex.webp`, (t) => {
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      const g = (this.geo[p.slug] ||= packGeometry(p.profile)); p.mesh = new THREE.Mesh(g, packMaterial(t, this.shared, p.rim)); p.mesh.frustumCulled = false; p.mesh.renderOrder = 10; p.mesh.visible = false; this.scene.add(p.mesh);
      if (p.el.dataset.stand !== undefined) { p.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float d=1.-clamp(length(v),0.,1.); gl_FragColor=vec4(.03,.025,.02,d*d*(3.-2.*d)*.9); }' })); p.shadow.renderOrder = 5; p.shadow.visible = false; this.scene.add(p.shadow); }
    }, undefined, () => { p.failed = true; });
  }
  world(x, y, z = 0) { // screen pixel to world position at depth z
    const k = (this.dist - z) / this.dist; return [(x - this.w / 2) * k, (this.h / 2 - y) * k, k];
  }
  updatePack(p, dt) {
    const r = p.el.getBoundingClientRect(), H = this.h;
    if (r.top > H * 1.9 || r.bottom < -H * 0.9 || !r.height) { if (p.mesh) p.mesh.visible = false; if (p.shadow) p.shadow.visible = false; return false; }
    if (!p.mesh) { if (!p.building && !p.failed) this.build(p); return false; }
    if (r.top > H * 1.15 || r.bottom < -H * 0.15) { p.mesh.visible = false; if (p.shadow) p.shadow.visible = false; return false; }
    if (!p.live) { p.live = true; p.el.classList.add('is-gl'); }
    const m = p.mesh; m.visible = true; p.show = damp(p.show, 1, 5, dt);
    let q; if (p.scene) { const s = p.scene.getBoundingClientRect(); q = clamp(-s.top / Math.max(1, s.height - H), 0, 1); } else q = clamp((H - r.top) / (H + r.height), 0, 1);
    // spin in, dwell facing the reader, spin out
    const c = (q - 0.5) * 2, e = Math.sign(c) * Math.pow(Math.abs(c), p.mode === 'spin' ? 1.0 : 1.7);
    let deg = p.mode === 'spin' ? lerp(p.from, p.to, q) : e < 0 ? -e * p.from : e * p.to;
    if (this.reduced) deg = 0;
    if (!p.held?.()) { p.drag += p.dragV; p.dragV *= 0.94; if (Math.abs(p.dragV) < 0.002) { const turn = Math.round(p.drag / (Math.PI * 2)) * Math.PI * 2; p.drag = damp(p.drag, turn, 1.4, dt); } }
    const t = this.time, f = this.reduced ? 0 : p.float, target = THREE.MathUtils.degToRad(deg) + this.ptr.x * 0.10 * (this.small ? 0 : 1);
    p.ry = p.ry === null ? target : damp(p.ry, target, 9, dt);
    const w = r.width, h = r.height, a = p.profile.aspect, hh = Math.min(h, w / a);
    let x = r.left + w / 2, y = p.el.dataset.stand !== undefined ? r.bottom - hh / 2 : r.top + h / 2;
    y += Math.sin(t * 1.05 + p.seed) * 5 * f; x += Math.sin(t * 0.6 + p.seed * 2) * 3 * f;
    const [wx, wy, k] = this.world(x, y, p.z); m.position.set(wx, wy, p.z);
    m.scale.setScalar(Math.max(1e-4, hh * k * (0.86 + 0.14 * p.show) * (p.el.parentElement._k ?? 1))); m.rotation.set(this.ptr.y * 0.05 + (p.tiltX || 0), p.ry + p.drag, THREE.MathUtils.degToRad(p.lean) + Math.sin(t * 0.8 + p.seed) * 0.022 * f);
    if (p.shadow) { const pw = hh * a * k; p.shadow.visible = true; p.shadow.position.set(wx, wy - hh * k * 0.492, p.z); p.shadow.scale.set(pw * 1.55, pw * 0.34, 1); }
    return true;
  }
  start() { requestAnimationFrame(this.loop); }
  loop(now) {
    requestAnimationFrame(this.loop); if (document.hidden) return;
    const raw = this.last ? (now - this.last) / 1000 : 0.016; this.last = now; const dt = Math.min(raw, 0.05); if (!this.reduced) this.time += dt; this.shared.uTime.value = this.time;
    const P = this.ptr; P.x = damp(P.x, P.tx, 4, dt); P.y = damp(P.y, P.ty, 4, dt); this.shared.uPtr.value.z *= Math.exp(-1.5 * dt);
    let any = this.before ? this.before(dt) : false; for (const p of this.packs) any = this.updatePack(p, dt) || any;
    if (any) { this.renderer.render(this.scene, this.camera); this.drawn = true; this.watch(raw); } else if (this.drawn) { this.renderer.clear(); this.drawn = false; }
  }
  watch(raw) { // step the resolution down on slow machines rather than dropping frames
    if (raw > 0.2) return; this.frames++; if (raw > 0.024) this.slow++;
    if (this.frames >= 70) { if (this.slow > 42 && this.dpr > 0.8) { this.dpr = Math.max(0.8, this.dpr * 0.8); this.resize(); } this.frames = this.slow = 0; }
  }
}
