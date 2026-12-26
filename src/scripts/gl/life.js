import * as THREE from 'three';
import { common } from './glsl.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- vannamei shrimp
// Built around a spine so the gut and hepatopancreas can sit where they really are.
function spine() {
  const N = 120, pts = []; let x = 0.5, y = 0.02;
  for (let i = 0; i <= N; i++) {
    const s = i / N; pts.push(V(x, y, 0));
    const bend = THREE.MathUtils.smoothstep(s, 0.36, 1.0), a = -0.06 + bend * 1.32;
    x -= Math.cos(a) / N * 1.02; y -= Math.sin(a) / N * 1.02 - (s < 0.3 ? 0.0004 : 0);
  }
  return new THREE.CatmullRomCurve3(pts);
}
const segStart = 0.4, segs = 6;
function radius(s) {
  if (s < segStart) { const u = Math.min(1, s / 0.27); return 0.004 + 0.094 * Math.pow(Math.sin((u * Math.PI) / 2), 0.78); } // tapers to the rostrum
  const t = (s - segStart) / (1 - segStart), k = t * segs, f = k - Math.floor(k);
  return (0.098 - 0.064 * Math.pow(t, 1.15)) * (0.955 + 0.075 * Math.min(f, 1));
}
function tube(curve, r, opt = {}) {
  const { rings = 170, rad = 26, from = 0, to = 1, off = 0, ky = 1.16, kz = 0.82 } = opt;
  const pos = [], nor = [], uv = [], sway = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const s = from + (to - from) * (i / rings), c = curve.getPointAt(Math.min(1, s)), t = curve.getTangentAt(Math.min(1, s)), up = V(-t.y, t.x, 0).multiplyScalar(t.x < 0 ? -1 : 1).normalize();
    const R = r(s), o = up.clone().multiplyScalar(typeof off === 'function' ? off(s) : off);
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2, n = up.clone().multiplyScalar(Math.cos(a) * ky).add(V(0, 0, Math.sin(a) * kz));
      pos.push(c.x + o.x + n.x * R, c.y + o.y + n.y * R, n.z * R); n.normalize(); nor.push(n.x, n.y, n.z); uv.push(s, j / rad); sway.push(0);
      if (i < rings && j < rad) { const k = i * (rad + 1) + j; idx.push(k, k + rad + 1, k + 1, k + 1, k + rad + 1, k + rad + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1)); g.setIndex(idx); return g;
}
function limb(points, r0, r1, sway = 0) {
  const c = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(c, points.length > 4 ? 90 : 24, 1, 6, false), p = g.attributes.position, u = g.attributes.uv, a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const t = u.getX(i), q = c.getPointAt(t), r = r0 + (r1 - r0) * t; p.setXYZ(i, q.x + (p.getX(i) - q.x) * r, q.y + (p.getY(i) - q.y) * r, q.z + (p.getZ(i) - q.z) * r); a[i] = t * sway; }
  g.setAttribute('aSway', new THREE.BufferAttribute(a, 1)); return g;
}
function paddle(len, w) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w, -len * 0.25, w * 0.9, -len * 0.85, 0, -len); s.bezierCurveTo(-w * 0.7, -len * 0.8, -w * 0.6, -len * 0.25, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10); g.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g;
}

export function shrimp(shared) {
  const U = { ...shared, uShell: { value: 0 }, uGut: { value: 0 }, uHepa: { value: 0 }, uBody: { value: 0 }, uFade: { value: 1 } };
  const vert = /* glsl */ `attribute float aSway; varying vec3 vN,vP; varying vec2 vUv; varying vec3 vL; uniform float uTime;
    void main(){ vUv=uv; vL=position; vec3 p=position; p.y+=sin(aSway*5.-uTime*1.5)*.055*aSway; p.z+=cos(aSway*4.-uTime*1.1)*.07*aSway;
      p.y+=sin(p.x*3.+uTime*1.3)*.006; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(p,1.); vP=m.xyz; gl_Position=projectionMatrix*m; }`;
  const shellFrag = /* glsl */ `precision highp float; varying vec3 vN,vP,vL; varying vec2 vUv; uniform float uShell,uBody,uFade,uDpr; ${common}
    void main(){ vec3 N=normalize(vN),V=normalize(-vP); if(dot(N,V)<0.) N=-N; float f=pow(1.-clamp(dot(N,V),0.,1.),1.7);
      vec3 c=mix(vec3(.62,.80,.72),vec3(1.,.96,.86),f); float a=.10+.80*f;
      ${'' /* segment edges, speckle and wet highlight are only meaningful on the body tube */}
      #ifdef BODY
        float t=(vUv.x-${segStart.toFixed(2)})/(1.-${segStart.toFixed(2)})*${segs.toFixed(1)}; float e=t>0.?min(fract(t),1.-fract(t)):1.; float band=smoothstep(.10,.0,e);
        c=mix(c,vec3(.98,.90,.74),band*.7); a+=band*.38;
        float sp=smoothstep(.70,.80,noise(vec2(vUv.x*95.,vUv.y*46.))); c=mix(c,vec3(.36,.20,.16),sp*.55); a+=sp*.16;
        float cer=smoothstep(.018,.0,abs(vUv.x-.265-.05*cos(vUv.y*6.283))); a+=cer*.18;
        float scan=smoothstep(.10,.0,abs(fract(vUv.x*.8-uTime*.13)-.5)); c=mix(c,vec3(1.,.56,.08),uShell*(.45+.55*f+scan*.5)); a+=uShell*(.10+scan*.45*f+.12*band);
        c=mix(c,vec3(1.,.72,.30),uBody*.55); a+=uBody*(.12+.10*sin(uTime*2.+vUv.x*9.));
      #endif
      vec3 r=reflect(-V,N); a+=smoothstep(.55,.95,r.y)*.42; c+=smoothstep(.6,.95,r.y)*.35;
      gl_FragColor=vec4(c,clamp(a,0.,.94)*uFade); }`;
  const mk = (frag, side, def = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, side, transparent: true, depthWrite: false, defines: def });
  const curve = spine(), g = new THREE.Group(), body = tube(curve, radius);
  const back = new THREE.Mesh(body, mk(shellFrag, THREE.BackSide, { BODY: 1 })), front = new THREE.Mesh(body, mk(shellFrag, THREE.FrontSide, { BODY: 1 }));
  const thin = mk(shellFrag, THREE.DoubleSide);
  back.renderOrder = 1; front.renderOrder = 6;
  const add = (geo, mat, o, parent = g) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = o; parent.add(m); return m; };
  g.add(back, front);

  // organs
  const organ = (col, hot, k, extra = '') => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: vert, fragmentShader: `precision highp float; varying vec3 vN,vP,vL; varying vec2 vUv; uniform float uGut,uHepa,uBody,uFade,uTime;
    void main(){ vec3 N=normalize(vN),V=normalize(-vP); float d=clamp(dot(N,V),0.,1.); vec3 c=${col}*(.55+.6*d); float h=${k}; float pulse=.75+.25*sin(uTime*3.); ${extra}
    c=mix(c,${hot}*(.8+.5*d)*pulse*1.15,h); gl_FragColor=vec4(c,(.82+.18*h)*smoothstep(0.,.35,d)*uFade); }` });
  add(tube(curve, (s) => 0.0075 + 0.003 * Math.sin(s * 60), { from: 0.3, to: 0.985, off: (s) => radius(s) * 0.62, rad: 8, rings: 120, ky: 1, kz: 1 }), organ('vec3(.20,.17,.09)', 'vec3(1.,.55,.06)', 'uGut', 'float w=fract(vUv.x*7.-uTime*.5); h*=.65+.6*smoothstep(.35,.0,abs(w-.5));'), 4);
  add(tube(curve, (s) => radius(s) * 0.7, { from: 0.43, to: 0.97, rad: 18, rings: 80 }), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: vert,
    fragmentShader: `precision highp float; varying vec3 vN,vP,vL; varying vec2 vUv; uniform float uBody,uFade; void main(){ float d=clamp(dot(normalize(vN),normalize(-vP)),0.,1.); float s=.5+.5*sin(vUv.x*260.+vUv.y*9.); vec3 c=mix(vec3(.80,.86,.78),vec3(1.,.70,.42),uBody*.7); gl_FragColor=vec4(c,(.10+.10*s+uBody*.20)*d*uFade); }` }), 2);
  const lobed = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * 7 + 1) * Math.sin(y * 6) * 0.6 + Math.sin(x * 13 + z * 5) * 0.25 + Math.sin(y * 11 - z * 7) * 0.22); p.setXYZ(i, x * n, y * n * (1 + 0.22 * x), z * n); } g.computeVertexNormals(); return g; };
  const hp = new THREE.SphereGeometry(1, 28, 20); hp.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(hp.attributes.position.count), 1));
  const sw = (g) => { g.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; };
  const cH = curve.getPointAt(0.265), h1 = add(sw(lobed(new THREE.SphereGeometry(1, 60, 40), 0.17)), organ('vec3(.50,.24,.10)', 'vec3(1.,.50,.05)', 'uHepa'), 3); h1.scale.set(0.088, 0.056, 0.05); h1.position.set(cH.x, cH.y + 0.014, 0); h1.rotation.z = -0.12;
  const cS = curve.getPointAt(0.155), st = add(sw(lobed(new THREE.SphereGeometry(1, 40, 28), 0.12)), organ('vec3(.30,.20,.12)', 'vec3(1.,.60,.15)', 'uGut*.7'), 3); st.scale.set(0.034, 0.028, 0.026); st.position.set(cS.x, cS.y + 0.012, 0);

  // rostrum, eyes, antennae, legs, swimmerets, tail fan
  const h0 = curve.getPointAt(0.02);
  add(limb([V(h0.x - 0.16, h0.y + 0.094, 0), V(h0.x - 0.06, h0.y + 0.066, 0), V(h0.x + 0.05, h0.y + 0.050, 0), V(h0.x + 0.15, h0.y + 0.072, 0)], 0.012, 0.0012), thin, 7);
  const eyeM = new THREE.ShaderMaterial({ uniforms: U, transparent: true, vertexShader: vert, fragmentShader: `precision highp float; varying vec3 vN,vP; uniform float uFade; void main(){ vec3 N=normalize(vN),V=normalize(-vP); vec3 r=reflect(-V,N); float f=pow(1.-clamp(dot(N,V),0.,1.),2.); gl_FragColor=vec4(vec3(.03,.035,.04)+f*vec3(.30,.40,.38)+smoothstep(.80,.93,dot(r,normalize(vec3(-.3,.7,.5)))),uFade); }` });
  for (const z of [-1, 1]) {
    add(limb([V(h0.x - 0.02, h0.y + 0.03, z * 0.02), V(h0.x + 0.022, h0.y + 0.042, z * 0.056)], 0.008, 0.007), thin, 7);
    const e = add(hp, eyeM, 8); e.scale.setScalar(0.021); e.position.set(h0.x + 0.03, h0.y + 0.045, z * 0.064);
    add(limb([V(h0.x, h0.y, z * 0.02), V(h0.x + 0.16, h0.y + 0.05, z * 0.07), V(h0.x + 0.22, h0.y + 0.20, z * 0.16), V(h0.x - 0.1, h0.y + 0.33, z * 0.26), V(h0.x - 0.6, h0.y + 0.30, z * 0.34), V(h0.x - 1.15, h0.y + 0.14, z * 0.38)], 0.0052, 0.0012, 1), thin, 7);
    for (const q of [0, 1]) add(limb([V(h0.x, h0.y + 0.01, z * 0.012), V(h0.x + 0.12, h0.y + 0.03 - q * 0.03, z * 0.03), V(h0.x + 0.26, h0.y + 0.07 - q * 0.09, z * (0.05 + q * 0.03))], 0.004, 0.001, 0.3), thin, 7);
    const plate = add(paddle(0.10, 0.022), thin, 7); plate.position.set(h0.x + 0.01, h0.y - 0.004, z * 0.026); plate.rotation.set(0, z * 0.3, 1.5);
  }
  const swim = [];
  for (const z of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const s = 0.10 + i * 0.062, c = curve.getPointAt(s), y = c.y - radius(s) * 1.0, fwd = 0.075 - i * 0.045;
      add(limb([V(c.x, y, z * 0.03), V(c.x + fwd * 0.6, y - 0.055, z * 0.075), V(c.x + fwd, y - 0.10, z * 0.07), V(c.x + fwd * 1.5 + 0.02, y - 0.165 + i * 0.006, z * 0.055)], 0.0065, 0.0022, 0.22), thin, 0);
    }
    for (let i = 0; i < 5; i++) {
      const s = 0.445 + i * 0.1, c = curve.getPointAt(s), t = curve.getTangentAt(s), piv = new THREE.Group(), n = V(t.y, -t.x, 0).multiplyScalar(t.x < 0 ? -1 : 1);
      piv.position.set(c.x - n.x * radius(s) * 0.98 * -1, c.y + n.y * radius(s) * 0.98 * (n.y < 0 ? 1 : -1), z * 0.03);
      const base = Math.atan2(t.y, t.x) + Math.PI; add(paddle(0.10 - i * 0.008, 0.024), thin, 0, piv); piv.userData = { base: base - 0.35, i, z }; g.add(piv); swim.push(piv);
    }
  }
  const tail = new THREE.Group(), cT = curve.getPointAt(1), tT = curve.getTangentAt(1); tail.position.copy(cT); tail.rotation.z = Math.atan2(tT.y, tT.x) + Math.PI / 2;
  [[0, 0.15, 0.02], [0.42, 0.17, 0.034], [-0.42, 0.17, 0.034], [0.8, 0.16, 0.036], [-0.8, 0.16, 0.036]].forEach(([a, l, w], i) => { const m = add(paddle(l, w), thin, 5, tail); m.rotation.set(a * 0.5, 0, a * 0.52); m.position.z = a * 0.02; const m2 = add(paddle(l * 0.96, w), thin, 5, tail); m2.rotation.set(a, Math.PI / 2, 0); m2.position.z = a * 0.02; });
  g.add(tail);

  g.traverse((o) => { o.frustumCulled = false; });
  const root = new THREE.Group(); g.position.set(-0.02, 0.09, 0); root.add(g);
  return { root, U, tick(t, beat = 1) { for (const p of swim) p.rotation.z = p.userData.base + Math.sin(t * 7.5 * beat - p.userData.i * 0.85) * 0.42; tail.rotation.z = Math.atan2(tT.y, tT.x) + Math.PI / 2 + Math.sin(t * 1.3) * 0.08; } };
}

// ---------------------------------------------------------------- circling fish, after the ring on the product sheets
export function school(shared, count) {
  const prof = [[0.5, 0.004], [0.46, 0.045], [0.36, 0.092], [0.2, 0.126], [0.02, 0.128], [-0.16, 0.092], [-0.3, 0.046], [-0.37, 0.026]];
  const pos = [], nor = [], idx = [], K = 10;
  prof.forEach(([x, r], i) => { for (let j = 0; j <= K; j++) { const a = (j / K) * Math.PI * 2; pos.push(x, Math.cos(a) * r, Math.sin(a) * r * 0.45); nor.push(0.1, Math.cos(a) * 0.5, Math.sin(a)); if (i < prof.length - 1 && j < K) { const k = i * (K + 1) + j; idx.push(k, k + 1, k + K + 1, k + 1, k + K + 2, k + K + 1); } } });
  const tri = (...v) => { const b = pos.length / 3; v.forEach((p) => { pos.push(p[0], p[1], 0); nor.push(0, 0, 1); }); idx.push(b, b + 1, b + 2); };
  tri([-0.34, 0, 0], [-0.54, 0.13, 0], [-0.46, 0, 0]); tri([-0.34, 0, 0], [-0.46, 0, 0], [-0.54, -0.13, 0]); tri([0.16, 0.12, 0], [-0.1, 0.19, 0], [-0.12, 0.1, 0]); tri([0.05, -0.12, 0], [-0.1, -0.17, 0], [-0.1, -0.1, 0]);
  const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); base.setIndex(idx);
  const seed = new Float32Array(count); for (let i = 0; i < count; i++) seed[i] = Math.random(); base.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...shared, uFade: { value: 0 }, uFar: { value: 400 } },
    vertexShader: /* glsl */ `attribute float aSeed; varying vec3 vN,vP; varying float vS,vY,vZ; uniform float uTime,uFar;
      void main(){ vS=aSeed; vec3 p=position; vY=p.y; p.z+=sin(p.x*7.+uTime*(7.+aSeed*3.)+aSeed*40.)*.06*(.55-p.x);
        vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vZ=clamp(.5-c.z/uFar*.5,0.,1.);
        vN=normalize(normalMatrix*mat3(instanceMatrix)*normal); vec4 m=modelViewMatrix*instanceMatrix*vec4(p,1.); vP=m.xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 vN,vP; varying float vS,vY,vZ; uniform float uFade,uDpr; ${common}
      void main(){ vec3 N=normalize(vN),V=normalize(-vP); if(dot(N,V)<0.) N=-N; vec2 px=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr);
        vec3 w=waterRamp(clamp((px.y-uLine)/max(uFloor-uLine,1.),0.,1.));
        vec3 backc=vS>.80?vec3(.93,.52,.10):(vS>.5?vec3(.16,.42,.47):vec3(.24,.44,.36)); vec3 belly=vec3(.86,.95,.88);
        vec3 c=mix(belly,backc,smoothstep(-.05,.06,vY)); c*=.55+.6*clamp(dot(N,normalize(vec3(-.3,.8,.5))),0.,1.); c+=pow(1.-clamp(dot(N,V),0.,1.),2.)*.25;
        c=mix(c,w*1.25,vZ*.78); gl_FragColor=vec4(c,uFade*(1.-vZ*.35)); }` });
  const mesh = new THREE.InstancedMesh(base, mat, count); mesh.frustumCulled = false; mesh.renderOrder = 0;
  const f = Array.from({ length: count }, (_, i) => ({ a: (i / count) * Math.PI * 2 + Math.random() * 0.4, r: 0.8 + Math.random() * 0.55, y: (Math.random() - 0.5), v: 0.16 + Math.random() * 0.1, s: 0.55 + Math.random() * 0.75 }));
  const o = new THREE.Object3D();
  return { mesh, mat, tick(t, cx, cy, R, spin) {
    mat.uniforms.uFar.value = R * 1.3;
    for (let i = 0; i < count; i++) { const q = f[i], a = q.a + t * q.v + spin; const tilt = 0.32;
      const x = Math.cos(a) * R * q.r, z = Math.sin(a) * R * q.r; o.position.set(cx + x, cy + q.y * R * 0.95 + z * tilt * 0.6 + Math.sin(t * 0.6 + i) * R * 0.03, z);
      o.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 0.7 + i) * 0.12); o.scale.setScalar(R * 0.2 * q.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
    mesh.instanceMatrix.needsUpdate = true; } };
}
