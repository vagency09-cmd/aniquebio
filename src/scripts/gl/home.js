import * as THREE from 'three';
import { Stage } from './stage.js';
import { pondBackground, plankton } from './pond.js';
import { shrimp, school } from './life.js';

const clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function startHome(canvas, opts) {
  const stage = new Stage(canvas, opts); stage.pond = true; stage.shared.uPond.value = 1;
  const S = stage.shared, bg = pondBackground(S), pk = plankton(S, stage.small ? 90 : 210), sh = shrimp(S), fish = school(S, stage.small ? 26 : 54);
  stage.scene.add(bg, pk, sh.root, fish.mesh);
  const pond = document.querySelector('[data-pond]'), hero = document.querySelector('[data-hero]'), lineEl = document.querySelector('[data-waterline]'), floorEl = document.querySelector('[data-floor]'), h1 = hero.querySelector('h1');
  const anchors = [...document.querySelectorAll('[data-shrimp]')], ring = document.querySelector('[data-school]'), rows = [...document.querySelectorAll('[data-shoal] .pack')], shoal = { x: null, y: 0, r: 200 }, steps = [...document.querySelectorAll('[data-organ]')];
  let linePx = 0, floorPx = 0;

  // Paint the headline into a texture so the shader can bend the part that is under water.
  const cv = document.createElement('canvas'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const drawText = () => {
    const d = Math.min(2, Math.max(1, stage.maxDpr)), top = scrollY; cv.width = Math.round(stage.w * d); cv.height = Math.round(stage.h * d);
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, stage.w, stage.h); c.fillStyle = '#000'; c.textBaseline = 'alphabetic';
    h1.querySelectorAll('[data-line]').forEach((el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); c.font = `${s.fontWeight} ${parseFloat(s.fontStretch) > 118 ? 'expanded' : parseFloat(s.fontStretch) > 106 ? 'semi-expanded' : 'normal'} ${s.fontSize} "Anybody Variable"`; const m = c.measureText(el.textContent), natural = m.width || 1, asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent; const base = r.top + top + (r.height - (asc + desc)) / 2 + asc; c.save(); c.translate(r.left, base); c.scale(r.width / natural, 1); c.fillText(el.textContent, 0, 0); c.restore(); });
    tex.dispose(); tex.needsUpdate = true; bg.material.uniforms.uText.value = tex; bg.material.uniforms.uHasText.value = 1; document.documentElement.classList.add('gl-text');
  };
  const measure = () => { const y = scrollY; linePx = lineEl.getBoundingClientRect().top + y; floorPx = floorEl.getBoundingClientRect().top + y; };
  stage.onresize = () => { measure(); if (stage.ready) drawText(); bg.material.uniforms.uMobile.value = stage.w < 760 ? 1 : 0; };
  new THREE.TextureLoader().load('/img/aerator-sunrise.webp', (t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; bg.material.uniforms.uPhoto.value = t; stage.photo = true; });
  document.fonts.load('800 80px "Anybody Variable"').then(() => document.fonts.ready).then(() => { stage.ready = true; stage.resize(); measure(); drawText(); });
  new ResizeObserver(measure).observe(document.body);

  const cur = { x: null, y: 0, s: 1, flip: 0, fade: 0 }; let spin = 0, ringFade = 0, lastY = scrollY, vel = 0;
  stage.before = (dt) => {
    const y = scrollY, H = stage.h, end = pond.getBoundingClientRect().bottom; vel = damp(vel, (y - lastY) / Math.max(dt, 0.008), 6, dt); lastY = y;
    const on = end > 0; bg.visible = pk.visible = sh.root.visible = on; if (!on || !stage.photo) { fish.mesh.visible = false; if (!stage.photo) return false; return false; }
    S.uLine.value = linePx - y; S.uFloor.value = floorPx - y; bg.material.uniforms.uScroll.value = y; pk.material.uniforms.uScroll.value = y;
    if (!stage.revealed) { stage.revealed = true; document.documentElement.classList.add('gl-on'); dispatchEvent(new CustomEvent('gl:on')); }

    // The shrimp swims to whichever anchor is nearest the middle of the screen.
    let best = null, bd = 1e9; for (const a of anchors) { const r = a.getBoundingClientRect(); if (!r.width) continue; const d = Math.abs(r.top + r.height / 2 - H / 2); if (d < bd) { bd = d; best = { r, a }; } }
    if (best) {
      const { r, a } = best, tx = r.left + r.width / 2, ty = r.top + r.height / 2, face = +(a.dataset.face || -1), k = a.dataset.shrimp === 'study' ? 7 : 3.2;
      if (cur.x === null) { cur.x = tx; cur.y = ty; cur.s = r.width; cur.flip = face; }
      const px = cur.x; cur.x = damp(cur.x, tx, k, dt); cur.y = damp(cur.y, ty, k + 3, dt); cur.s = damp(cur.s, r.width, 4, dt); cur.flip = damp(cur.flip, face, 3, dt);
      cur.fade = damp(cur.fade, bd > H * 1.05 ? 0 : 1, 5, dt); const study = a.dataset.shrimp === 'study', t = stage.time;
      const [wx, wy] = stage.world(cur.x, cur.y + Math.sin(t * 0.9) * 7, 0); sh.root.position.set(wx, wy, study ? -60 : 40); sh.root.scale.setScalar(cur.s * 0.86);
      const sc = study ? clamp(-a.closest('[data-scene]').getBoundingClientRect().top / Math.max(1, a.closest('[data-scene]').offsetHeight - H), 0, 1) : 0;
      const yaw = (1 - (cur.flip + 1) / 2) * Math.PI; sh.root.rotation.set(study ? Math.sin(sc * Math.PI * 2) * 0.10 : 0, yaw + (study ? (sc - 0.5) * 1.05 : Math.sin(t * 0.5) * 0.22) + stage.ptr.x * 0.08, clamp((cur.x - px) * 0.012, -0.3, 0.3) + (study ? 0 : 0.10 * -face) + Math.sin(t * 0.7) * 0.025);
      sh.U.uFade.value = cur.fade; sh.tick(t, 1 + Math.min(1.2, Math.abs(vel) / 1600));
      // Light whichever organ the visible step talks about.
      let act = ''; if (study) { let m = 1e9; for (const s of steps) { const q = s.getBoundingClientRect(), d = Math.abs(q.top + q.height / 2 - H * 0.5); if (d < m) { m = d; act = s.dataset.organ; } } if (m > H * 0.8) act = ''; }
      sh.U.uShell.value = damp(sh.U.uShell.value, act === 'shell' ? 1 : 0, 4, dt); sh.U.uHepa.value = damp(sh.U.uHepa.value, act === 'hepa' ? 1 : 0, 4, dt); sh.U.uGut.value = damp(sh.U.uGut.value, act === 'gut' ? 1 : 0, 4, dt); sh.U.uBody.value = damp(sh.U.uBody.value, act === 'body' ? 1 : 0, 4, dt);
    }
    // The shoal circles the packs in the water section.
    const rr = ring.getBoundingClientRect(), vis = rr.top < H * 1.1 && rr.bottom > -H * 0.1; ringFade = damp(ringFade, vis ? 1 : 0, 3, dt); fish.mesh.visible = ringFade > 0.01;
    if (fish.mesh.visible) { spin += vel * dt * 0.0011; fish.mat.uniforms.uFade.value = ringFade; let b = null, bd = 1e9; for (const el of rows) { const r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - H / 2); if (d < bd) { bd = d; b = r; } }
      const gx = b.left + b.width / 2, gy = b.top + b.height / 2, gr = Math.min(b.width * 0.62, stage.w * 0.2); if (shoal.x === null) Object.assign(shoal, { x: gx, y: gy, r: gr }); shoal.x = damp(shoal.x, gx, 2.4, dt); shoal.y = damp(shoal.y, clamp(gy, -H * 0.4, H * 1.4), 5, dt); shoal.r = damp(shoal.r, gr, 2.4, dt);
      const [fx, fy] = stage.world(shoal.x, shoal.y, 0); fish.tick(stage.time, fx, fy, shoal.r, spin); }
    return true;
  };
  stage.scan(); measure(); stage.start(); window.__stage = stage; return stage;
}
