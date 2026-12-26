import * as THREE from 'three';
import { common } from './glsl.js';

// Each pack is a real solid built from the outline of its own photo:
// every pixel row gives a left and right edge, and the shape type gives the cross-section.
const SHAPES = {
  round: { n: 2, d: (hw) => hw * 0.96, cap: 0.015 },
  can: { n: 5, d: (hw) => hw * 0.6, cap: 0.05 },
  tub: { n: 6, d: (hw) => hw * 0.8, cap: 0.02 },
  pouch: { n: 1.75, d: () => 0.115, seal: 0.05 },
  bag: { n: 2.1, d: () => 0.15, seal: 0.035 },
};

export function packGeometry(profile) {
  const { rows, aspect } = profile, S = SHAPES[profile.shape], R = 72, C = 26;
  const edge = (v, k) => { const f = Math.min(Math.max(v, 0), 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(f)); return rows[i][k] + (rows[i + 1][k] - rows[i][k]) * (f - i); };
  const hwMax = Math.max(...rows.map((r) => r[1] - r[0])) * aspect / 2;
  const point = (v, th) => {
    const l = edge(v, 0), r = edge(v, 1), cx = ((l + r) / 2 - 0.5) * aspect, hw = ((r - l) / 2) * aspect;
    const c = Math.cos(th), s = Math.sin(th);
    let x = c, z = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(c), S.n)), 1 / S.n) * Math.sign(s || 1);
    let depth = S.d(S.n > 3 ? hwMax : hw);
    if (S.seal) { const e = Math.min(v, 1 - v); depth *= Math.pow(THREE.MathUtils.smoothstep(e, S.seal, 0.42), 0.62) + 0.02; }
    else { const e = Math.min(v, 1 - v) / S.cap; if (e < 1) depth *= Math.sqrt(1 - (1 - e) * (1 - e)); }
    return [cx + x * hw, 0.5 - v, z * depth, cx, hw];
  };
  const pos = [], nor = [], uv = [], idx = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let side = 0; side < 2; side++) {
    const base = pos.length / 3;
    for (let i = 0; i <= R; i++) for (let j = 0; j <= C; j++) {
      const v = i / R, th = side * Math.PI + (j / C) * Math.PI, e = 0.02, ev = 0.012;
      const p = point(v, th), p1 = point(v, th + e), p0 = point(v, th - e), q1 = point(Math.min(1, v + ev), th), q0 = point(Math.max(0, v - ev), th);
      a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); b.set(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]);
      n.crossVectors(b, a).normalize(); if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) n.set(Math.cos(th), 0, Math.sin(th));
      if (n.x * Math.cos(th) * 0.5 + n.z * Math.sin(th) < -0.01) n.negate();
      pos.push(p[0], p[1], p[2]); nor.push(n.x, n.y, n.z);
      // The back carries the same label, turned to read correctly from behind.
      const tx = side === 0 ? p[0] : 2 * p[3] - p[0];
      uv.push(tx / aspect + 0.5, 1 - v);
      if (i < R && j < C) { const k = base + i * (C + 1) + j; idx.push(k, k + 1, k + C + 1, k + 1, k + C + 2, k + C + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export function packMaterial(map, shared, rim) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, map: { value: map }, uRim: { value: new THREE.Color(rim) }, uGloss: { value: 1 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vP; varying vec2 vUv;
      void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 vN; varying vec3 vP; varying vec2 vUv; uniform sampler2D map; uniform vec3 uRim; uniform float uGloss,uDpr;
      ${common}
      void main(){
        vec3 c=texture2D(map,vUv).rgb; vec3 N=normalize(vN), V=normalize(-vP); if(dot(N,V)<0.) N=-N;
        float nl=dot(N,normalize(vec3(-.38,.42,.82)));
        c*=mix(.42,1.07,smoothstep(-.25,.85,nl));
        vec3 r=reflect(-V,N);
        float soft=smoothstep(.17,.03,abs(r.x+.52))*smoothstep(-.7,.1,r.y)*.20+smoothstep(.10,.0,abs(r.x-.66))*smoothstep(-.4,.4,r.y)*.12;
        c+=soft*uGloss;
        float fr=pow(1.-clamp(dot(N,V),0.,1.),2.6);
        vec2 px=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr);
        float sy=surfaceY(px.x), under=uPond*smoothstep(-1.,2.,px.y-sy);
        vec3 w=waterRamp(clamp((px.y-uLine)/max(uFloor-uLine,1.),0.,1.));
        vec3 above=c+fr*uRim*.30;
        float depth=clamp((px.y-uLine)/max(uFloor-uLine,1.),0.,1.);
        vec3 below=mix(c*vec3(.94,1.,.985),w,.06+.07*depth)+fr*(w+.18)*.75;
        below+=caustic(px/uRes.y*5.+vP.xy*.0004,uTime)*.20*(1.-depth*.7)*smoothstep(-.3,.8,N.y+.35);
        c=mix(above,below,under);
        c+=uPond*smoothstep(3.,0.,abs(px.y-sy))*.35;
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
