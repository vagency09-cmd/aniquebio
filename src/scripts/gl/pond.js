import * as THREE from 'three';
import { common } from './glsl.js';

// One full-screen pass paints everything that is not a solid object:
// the sunrise photo above the line, the water column below it, and the pond floor.
export function pondBackground(shared) {
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { ...shared, uPhoto: { value: null }, uPhotoAspect: { value: 16 / 9 }, uText: { value: null }, uHasText: { value: 0 }, uScroll: { value: 0 }, uMobile: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv;
      uniform sampler2D uPhoto,uText; uniform float uPhotoAspect,uHasText,uScroll,uMobile;
      ${common}
      vec3 photo(vec2 px){
        // cover the area above the waterline and drift slower than the page
        float span=max(uLine+uScroll,1.)*1.12; vec2 size=vec2(max(uRes.x,span*uPhotoAspect),0.); size.y=size.x/uPhotoAspect;
        vec2 p=vec2((px.x-(uRes.x-size.x)*mix(.5,.36,uMobile))/size.x,(px.y+uScroll*.72)/size.y);
        return texture2D(uPhoto,vec2(p.x,1.-clamp(p.y,0.,1.))).rgb;
      }
      float textAt(vec2 px){ vec2 q=vec2(px.x/uRes.x,(px.y+uScroll)/uRes.y); if(q.y<0.||q.y>1.||q.x<0.||q.x>1.) return 0.; return texture2D(uText,vec2(q.x,1.-q.y)).a*uHasText; }
      vec3 sky(vec2 px){
        vec3 c=photo(px); float y=px.y/uRes.y;
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08);
        // morning mist: lifts the palms so the headline reads
        vec3 mist=mix(vec3(.985,.925,.835),vec3(.96,.955,.92),smoothstep(.0,.5,y));
        return mix(c,mist,.50+.10*smoothstep(.35,.0,y));
      }
      void main(){
        vec2 px=vec2(vUv.x*uRes.x,(1.-vUv.y)*uRes.y); float k=uRes.y;
        float sy=surfaceY(px.x), d=px.y-sy; vec3 col;
        if(d<0.){
          col=sky(px);
          col=mix(col,vec3(.043,.165,.160),textAt(px));
          col*=1.-.22*smoothstep(-.02*k,0.,d);
        } else {
          float depth=clamp((px.y-uLine)/max(uFloor-uLine,1.),0.,1.), n=d/k;
          col=waterRamp(depth);
          // light shafts, fanning out from the sun
          float ang=(px.x/k-uRes.x/k*.40)/(n+.55+depth*2.5);
          float ray=fbm(vec2(ang*7.+uTime*.05,uTime*.07))*fbm(vec2(ang*17.-uTime*.04,3.));
          col+=vec3(.75,.95,.62)*pow(ray*2.1,2.2)*.34*exp(-n*1.1)*(1.-smoothstep(.0,.55,depth));
          // underside of the surface
          float ca=caustic(vec2(px.x/k*3.2,n*9./(1.+n*8.)),uTime);
          col+=vec3(.8,1.,.75)*ca*.55*exp(-n*13.);
          vec2 wob=vec2(noise(vec2(px.y/k*22.,uTime*1.4))-.5,noise(vec2(px.x/k*18.,uTime*1.1))-.5);
          col=mix(col,sky(vec2(px.x+wob.x*.09*k,sy-d*1.5))*vec3(.62,.86,.72),.55*exp(-n*20.));
          col+=(fbm(px/k*2.6+vec2(uTime*.02,uScroll/k*.9))-.45)*.035;
          // the headline keeps going under water, bent by the waves
          float amp=smoothstep(0.,.05,n)*.014+.003;
          vec2 bend=vec2(sin(px.y/k*42.+uTime*1.9)+.6*sin(px.y/k*91.-uTime*2.6),.5*sin(px.x/k*30.+uTime*1.3))*amp*k;
          float tx=textAt(px+bend); col=mix(col,mix(vec3(.93,1.,.94),col,.10+smoothstep(.0,.35,n)*.4),tx);
          // pond floor
          float fy=uFloor+ (noise(vec2(px.x/k*2.3,4.))-.5)*.022*k;
          if(px.y>fy-.10*k){
            float g=(px.y-fy)/k, z=.30/(max(g,0.)+.035); vec2 w=vec2((px.x/k-uRes.x/k*.5)*z,z);
            float s=fbm(w*2.2)*.6+fbm(w*9.)*.4; vec3 soil=mix(vec3(.150,.098,.062),vec3(.42,.29,.185),s);
            soil+=vec3(.62,.72,.42)*caustic(w*1.5,uTime)*.30*smoothstep(0.,.25,g);
            float fog=clamp(exp(-(z-.9)*.33),0.,1.)*.92; soil=mix(col,soil,fog);
            col=mix(col,soil,smoothstep(-.004,.012,g));
          }
        }
        // meniscus
        float e=abs(d); col=mix(col,vec3(.90,1.,.93),smoothstep(3.2,.4,e)*.85); col*=1.-.20*smoothstep(9.,3.,abs(d-7.));
        col+=(hash(px+fract(uTime))-.5)*.012;
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; m.renderOrder = -100; return m;
}

export function plankton(shared, count) {
  const p = new Float32Array(count * 3), s = new Float32Array(count);
  for (let i = 0; i < count; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i] = Math.pow(Math.random(), 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uScroll: { value: 0 } },
    vertexShader: /* glsl */ `attribute float aS; uniform float uScroll,uDpr; varying float vA; ${common}
      void main(){ float par=.35+position.z*.9; float y=fract(position.y-uScroll/uRes.y*par*.55-uTime*.004*(1.+position.z)); float x=fract(position.x+sin(uTime*.12+position.z*40.)*.012);
        vec2 px=vec2(x,y)*uRes; vA=(.12+.5*aS)*smoothstep(0.,40.,px.y-surfaceY(px.x))*smoothstep(0.,60.,uFloor-px.y+60.);
        gl_Position=vec4(x*2.-1.,1.-y*2.,0.,1.); gl_PointSize=(1.2+aS*7.*position.z)*uDpr; }`,
    fragmentShader: `precision highp float; varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.80,1.,.78),smoothstep(.5,.1,r)*vA); }` });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = -50; return m;
}
