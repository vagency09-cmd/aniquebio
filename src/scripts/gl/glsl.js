// Shared by the background and by every mesh, so the waterline is one line for the whole scene.
export const common = /* glsl */ `
uniform float uTime; uniform vec2 uRes; uniform float uLine; uniform float uFloor; uniform float uPond; uniform vec3 uPtr;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
// Height of the water surface, in pixels from the top of the viewport, at pixel column x.
float surfaceY(float x){
  float k=x/uRes.y, t=uTime;
  float h=sin(k*4.2+t*.85)*.010+sin(k*9.7-t*1.25)*.0055+sin(k*21.+t*2.1)*.0022;
  float d=k-uPtr.x; h+=uPtr.z*exp(-d*d*26.)*sin(d*30.-t*7.)*.020;
  return uLine+h*uRes.y;
}
float caustic(vec2 p,float t){
  mat2 m=mat2(1.6,1.2,-1.2,1.6); float c=0.,a=1.;
  for(int i=0;i<3;i++){ p=m*p+vec2(t*.35,-t*.28); c+=a*abs(sin(p.x+sin(p.y+t*.6))*cos(p.y*.9-t*.4)); a*=.55; }
  return pow(clamp(1.35-c,0.,1.),2.4);
}
vec3 waterRamp(float d){
  vec3 a=vec3(.235,.655,.570),b=vec3(.075,.455,.440),c=vec3(.035,.300,.325),e=vec3(.018,.190,.215);
  vec3 r=mix(a,b,smoothstep(0.,.055,d)); r=mix(r,c,smoothstep(.055,.42,d)); return mix(r,e,smoothstep(.42,1.,d));
}`;
