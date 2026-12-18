// Brightwater: mats.js
import { N, onSize } from "./util.js";

function noiseTex() {
  const S2 = 256, d = new Uint8Array(S2 * S2 * 4), lat = (p, s) => {
    const a = new Float32Array(p * p);
    let r = s;
    for (let i = 0; i < a.length; i++) {
      r = Math.imul(r ^ r >>> 15, 2246822519) + 2654435769 | 0;
      a[i] = ((r ^ r >>> 13) >>> 0) / 4294967296;
    }
    return a;
  };
  const layer = (p, s) => {
    const a = lat(p, s);
    return (x, y) => {
      const X = x / S2 * p, Y = y / S2 * p, xi = X | 0, yi = Y | 0;
      let u = X - xi, v = Y - yi;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      const A2 = (i, j) => a[j % p * p + i % p];
      return (A2(xi, yi) * (1 - u) + A2(xi + 1, yi) * u) * (1 - v) + (A2(xi, yi + 1) * (1 - u) + A2(xi + 1, yi + 1) * u) * v;
    };
  };
  const mk = (ps, s) => {
    const l = ps.map((p, i) => layer(p, s + i * 31));
    return (x, y) => {
      let r = 0, a = 0.5, t2 = 0;
      for (const f3 of l) {
        r += a * f3(x, y);
        t2 += a;
        a *= 0.55;
      }
      return r / t2;
    };
  };
  const f2 = [mk([4, 8, 16, 32], 1), mk([16, 32, 64], 91), mk([64, 128], 47), mk([8, 16, 32, 64, 128], 17)];
  for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) for (let c = 0; c < 4; c++) d[(y * S2 + x) * 4 + c] = f2[c](x, y) * 255;
  const t = new THREE.DataTexture(d, S2, S2);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

var tileTex = (f2 = THREE.LinearFilter) => {
  const t = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N);
  t.magFilter = t.minFilter = f2;
  t.needsUpdate = true;
  return t;
};
var U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uLate: { value: 0 },
  uSnow: { value: 0 },
  uWet: { value: 0 },
  uOv: { value: 0 },
  uMap: { value: 128 }, // tiles along one side
  uDry: { value: 0 }, // desert
  uOvTex: { value: null },
  uZoneTex: { value: null },
  uZoneA: { value: 0 },
  uGrid: { value: 0 },
  uNoise: { value: noiseTex() },
  uCloud: { value: 0.3 },
  uDepth: { value: null },
  uSky: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color() }
};
onSize(() => {
  U.uOvTex.value?.dispose();
  U.uZoneTex.value?.dispose();
  U.uOvTex.value = tileTex();
  U.uZoneTex.value = tileTex(THREE.NearestFilter);
  U.uMap.value = N;
});
var common = (
  /*glsl*/
  `
uniform float uMap,uDry,uTime,uNight,uLate,uSnow,uWet,uOv,uZoneA,uGrid,uCloud; uniform sampler2D uOvTex,uZoneTex,uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float cloudSh(vec2 p){float n=texture2D(uNoise,p*.0045+uTime*vec2(.0011,.0005)).r;return smoothstep(.5,.68,n)*uCloud;}
vec3 overlay(vec3 c,vec2 w,float k){ if(uOv<=0.)return c; vec4 o=texture2D(uOvTex,(w+uMap*.5)/uMap); float l=dot(c,vec3(.3,.55,.15)); vec3 b=mix(vec3(.36+l*.45),o.rgb*(.5+l*.6),o.a*k); return mix(c,b,uOv);}
`
);
var uni = (s) => {
  for (const k in U) s.uniforms[k] = U[k];
};

function cityMaterial(opt2 = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...opt2 });
  m.onBeforeCompile = (s) => {
    uni(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aCol; attribute vec4 aFx; attribute vec4 iData; attribute vec4 iState;
varying vec3 vC; varying vec3 vFx; varying vec4 vSt; varying vec3 vWp; varying float vSeed; varying vec3 vWn; uniform float uTime;`).replace("#include <begin_vertex>", `vec3 transformed=position;
if(aFx.z>19.5){ float L=floor(aFx.z-19.5), sg=(L==0.||L==3.)?1.:-1., pv=L<1.5?.06:.103, an=sin(uTime*(8.+iState.x*2.)+iData.w*6.283)*(L<1.5?.62:.5)*sg*min(iState.x,1.3), yy=transformed.y-pv, zz=transformed.z; transformed.y=pv+yy*cos(an)-zz*sin(an); transformed.z=yy*sin(an)+zz*cos(an); }`).replace("#include <fog_vertex>", `#include <fog_vertex>
vC=mix(aCol,aCol*iData.rgb,aFx.w); vFx=aFx.xyz; vSt=iState; vSeed=iData.w;
vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
#endif
vWp=(modelMatrix*wq).xyz; vWn=normalize(mat3(modelMatrix)*wn);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vC; varying vec3 vFx; varying vec4 vSt; varying vec3 vWp; varying float vSeed; varying vec3 vWn;
float fxR,fxM; vec3 fxE;` + common).replace(
      "#include <color_fragment>",
      /*glsl*/
      `
vec3 col=vC; fxR=roughness; fxM=0.; fxE=vec3(0.); float ty=floor(vFx.z+.5); vec2 g=vFx.xy; vec2 fw=max(fwidth(g),vec2(1e-4));
float nz=texture2D(uNoise,vWp.xz*.35+vWp.y*.41).b; float nz2=texture2D(uNoise,(vWp.xz+vWp.yy*.7)*.06).g;
float far=clamp(max(fw.x,fw.y)*1.5-.3,0.,1.); float on=uNight*vSt.x;
if(ty==1.||ty==2.||ty==5.||ty==11.){
  vec4 r=ty==2.?vec4(.035,.06,.965,.96):ty==5.?vec4(-.2,.3,1.2,.84):ty==11.?vec4(.28,.26,.72,.8):vec4(.2,.22,.8,.82);
  vec2 c=floor(g),f=fract(g);
  vec2 lo=smoothstep(r.xy-fw,r.xy+fw,f),hi2=1.-smoothstep(r.zw-fw,r.zw+fw,f);
  float w=mix(lo.x*lo.y*hi2.x*hi2.y,(min(r.z,1.)-max(r.x,0.))*(r.w-r.y),far);
  vec2 sd=smoothstep(r.xy-.045-fw,r.xy-.045+fw,f)*(1.-smoothstep(r.zw+.045-fw,r.zw+.045+fw,f));
  if(ty!=2.)col=mix(col,col*1.22+.03,sd.x*sd.y*(1.-far)*.8);
  if(ty==1.&&f.y<.2)col*=mix(1.,.86,(1.-far)*smoothstep(.2,.16,f.x)*0.);
  float rn=h21(c+floor(vSeed*57.)), rn2=h21(c*1.7+floor(vSeed*91.)+3.1);
  vec3 gl=ty==2.?mix(vC*.82,vC*1.1,rn):mix(vec3(.05,.075,.1),vec3(.13,.18,.23),rn);
  if(ty!=2.&&rn2>.7)gl=mix(gl,vec3(.55,.52,.46),.35*step(.55,f.y)); // part-drawn blinds
  if(ty==2.){ float sp=smoothstep(.0,.0+fw.y,.16-f.y); gl=mix(gl,vC*.55,sp*(1.-far)*.6); }
  col=mix(ty==2.?vC*.42:col,gl,w); fxR=mix(fxR,ty==2.?.07:.14,w); fxM=w*(ty==2.?.88:.55);
  float p=ty==2.?.3:.5; p*=mix(1.,.38,uLate); float l=mix(step(1.-p,rn2),p,far);
  vec3 lc=mix(vec3(1.,.66,.32),vec3(.82,.9,1.),step(ty==2.?.45:.8,rn));
  float cn=1.-clamp(max(fw.x,fw.y)*8.,0.,1.); float cur=smoothstep(.12,.0,abs(f.x-r.x-.06))+smoothstep(.12,.0,abs(f.x-r.z+.06)); fxE=lc*l*w*on*(ty==2.?.7:1.)*(.4+.75*rn)*mix(1.,(.5+.6*f.y)*(1.-.45*min(cur,1.)),cn*(ty==2.?.4:1.));
}else if(ty==3.){ // shopfront
  vec2 f=fract(g); vec2 a=smoothstep(vec2(.05,.08)-fw,vec2(.05,.08)+fw,f)*(1.-smoothstep(vec2(.95,.9)-fw,vec2(.95,.9)+fw,f)); float w=mix(a.x*a.y,.75,far);
  float rn=h21(floor(g)+floor(vSeed*31.)); vec3 V=vWp-cameraPosition; vec3 T=normalize(vec3(vWn.z,0.,-vWn.x)+1e-5); float dn=min(dot(V,vWn),-.02);
  vec2 q=g+vec2(dot(V,T)/-dn*.5,V.y/-dn*.45); vec2 sf=vec2(fract(q.x*5.),fract(q.y*4.)); float h3=h21(floor(q*vec2(5.,4.))+floor(vSeed*31.)), nr=1.-clamp(fw.x*9.,0.,1.); // shelves seen through the glass
  vec3 room=mix(vec3(.34,.27,.2),vec3(.5,.46,.4),rn); vec3 goods=.25+.75*vec3(h3,fract(h3*7.3),fract(h3*13.7)); float item=step(.14,sf.x)*step(sf.x,.86)*step(.16,sf.y)*step(sf.y,.4+.5*h3)*step(.2,h3); room=mix(room,mix(room*.45,goods,item),nr*.85*step(0.,q.y)*step(q.y,.8)); 
  col=mix(vC*.5,mix(vec3(.12,.15,.17),room*.55,.35+.4*nr),w); fxR=mix(.6,.1,w); fxM=w*.35*(1.-.5*nr);
  fxE=mix(vec3(1.,.74,.42),vec3(.9,.95,1.),step(.6,rn))*mix(vec3(.75),room*1.5,nr)*w*(on*1.2*(1.-uLate*.6)+.05*vSt.x);
}else if(ty==4.){ fxE=vC*(uNight*2.4+.12)*vSt.x; fxR=.4;
}else if(ty==6.){ float n=texture2D(uNoise,vWp.xz*.9+uTime*.03).b; col=mix(vec3(.05,.42,.55),vec3(.22,.68,.76),n); fxR=.06; fxM=.2; fxE=vec3(.02,.2,.26)*uNight;
}else if(ty==7.){ col*=.72+.5*nz+.16*(nz2-.5); fxR=1.;
}else if(ty==8.){ vec2 f=fract(g); vec2 a=step(vec2(.06),f); float w=mix(a.x*a.y,.88,far); col=mix(vec3(.5),vec3(.02,.05,.14),w); fxR=.12; fxM=.6;
}else if(ty==9.){ fxE=vC*4.*smoothstep(.3,.9,sin(uTime*3.+vSeed*20.))*(.3+uNight); 
}else if(ty==10.){ float s=.5+.5*sin(g.x*6.2832*4.); col*=mix(.84+.2*s,.94,clamp(fw.x*5.,0.,1.)); fxR=.5; fxM=.25;
}else if(ty==12.){ vec2 q=vec2(g.x*5.+step(1.,mod(g.y*7.,2.))*.5,g.y*7.); vec2 f=fract(q); col*=mix(.8+.25*f.y+.12*h21(floor(q)),.96,clamp(fw.y*6.,0.,1.)); fxR=.9;
}else if(ty==13.){ vec2 q=g*vec2(6.,14.); q.x+=step(1.,mod(q.y,2.))*.5; vec2 f=fract(q); float b=step(.07,f.x)*step(.14,f.y); col*=mix(mix(1.25,.86+.24*h21(floor(q)),b),.98,clamp(fw.y*12.,0.,1.));
}else if(ty==14.){ fxM=.9; fxR=.28;
}else if(ty==15.){ fxM=.3; fxR=.2;
}else if(ty==16.){ fxM=.55; fxR=.06; }
if(ty!=4.&&ty!=9.&&ty!=2.&&ty<14.)col*=.9+.2*nz2;
float ao=smoothstep(-.05,.5,g.y); 
col=mix(col,col*vec3(.2,.18,.17),vSt.y); fxE*=1.-vSt.y;
float sn=uSnow*smoothstep(.45,.8,vWn.y+nz*.3-.15); col=mix(col,vec3(.88,.91,.96),sn); fxR=mix(fxR,.8,sn); fxM*=1.-sn;
col*=1.-.3*cloudSh(vWp.xz)*(1.-uNight);
col=overlay(col,vWp.xz,.9); fxE*=1.-uOv; fxM*=1.-uOv;
if(vSt.z>.5&&vSt.z<1.5)fxE+=vec3(.16,.2,.22)*(.6+.4*sin(uTime*5.));
if(vSt.z>1.5&&vSt.z<2.5){col=mix(col,vec3(.5,.95,.65),.35);fxE+=vec3(.02,.1,.04);}
if(vSt.z>2.5){col=mix(col,vec3(1.,.2,.12),.6);fxE+=vec3(.2,.0,.0);}
if(vSt.w>0.)fxE+=vec3(1.,.3,.05)*vSt.w*(.3+.3*sin(uTime*9.+vWp.y*9.));
diffuseColor.rgb=col;`
    ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=fxR*(1.-uWet*.35);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=fxM;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=fxE;");
  };
  m.customProgramCacheKey = () => "city";
  return m;
}

function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    uni(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;" + common).replace(
      "#include <color_fragment>",
      /*glsl*/
      `
vec2 w=vWp.xz; vec4 n1=texture2D(uNoise,w*.011), n2=texture2D(uNoise,w*.09), n3=texture2D(uNoise,w*.75);
float sl=1.-normalize(vWn).y, h=vWp.y;
vec3 gA=vec3(.105,.215,.045), gB=vec3(.2,.3,.07), gC=vec3(.3,.31,.1);
vec3 c=mix(gA,gB,smoothstep(.3,.7,n1.r*.6+n2.g*.4)); c=mix(c,gC,smoothstep(.55,.8,n1.a)*.55);
if(uDry>0.){ vec3 d=mix(vec3(.5,.36,.2),vec3(.62,.47,.27),n1.r*.6+n2.g*.4); d=mix(d,vec3(.36,.24,.15),smoothstep(.62,.85,n1.a)*.6); c=mix(c,d,uDry*smoothstep(.34,.62,h+(n2.r-.5)*.2)); }
c*=(.68+.34*n3.b+.34*n2.b)*(.62+.76*texture2D(uNoise,w*6.).b);
vec3 rock=mix(vec3(.23,.21,.19),vec3(.4,.37,.33),n2.a)*(.65+.6*n3.g);
c=mix(c,rock,smoothstep(.16,.34,sl+(n2.g-.5)*.16)); c=mix(c,rock,smoothstep(9.,14.,h+n2.r*4.)*.75);
c=mix(c,vec3(.85,.88,.93),smoothstep(14.5,17.5,h+n2.g*4.-sl*5.));
vec3 sand=vec3(.62,.52,.35)*(.82+.3*n3.b); c=mix(sand,c,smoothstep(.1,.34,h+(n2.r-.5)*.3)); c=mix(vec3(.12,.16,.13),c,smoothstep(-.9,.02,h));
float sn=uSnow*smoothstep(.2,.5,n3.b+.35-sl*1.5)*smoothstep(.0,.2,h); c=mix(c,vec3(.86,.89,.95),sn);
vec2 t=w+uMap*.5; bool in_=t.x>0.&&t.y>0.&&t.x<uMap&&t.y<uMap;
if(in_){
  vec4 z=texture2D(uZoneTex,t/uMap); z.rgb=z.rgb*z.rgb*.8; vec2 f=abs(fract(t)-.5); vec2 fw=fwidth(t);
  float e=max(f.x,f.y); float bd=smoothstep(.42-fw.x,.42+fw.x,e);
  if(z.a>.2&&z.a<.95){ c=mix(c,z.rgb,(uZoneA*.62+.14)*(1.-bd*.5)); c=mix(c,z.rgb*1.3,uZoneA*smoothstep(.40,.43,e)*(1.-smoothstep(.46,.49,e))*.6);}
  float locked=step(.1,z.a)*step(z.a,.2); float lk=z.a<.05?1.:0.;
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.62,.68,.74),lk*(.28+.3*uGrid));
  float gl=smoothstep(.5-fw.x*1.4,.5,f.x)+smoothstep(.5-fw.y*1.4,.5,f.y); c=mix(c,c*1.6+.1,clamp(gl,0.,1.)*uGrid*.3*(1.-clamp(fw.x*5.,0.,1.))*(1.-lk));
  // border of districts you own
  vec2 a=t/32.; vec2 fa=abs(fract(a+.5)-.5)*32.; float own=1.-lk; 
  vec2 nb=vec2(fract(a.x)>.5?1.:-1.,fract(a.y)>.5?1.:-1.);
  float ox=texture2D(uZoneTex,(t+vec2(nb.x,0.))/uMap).a, oy=texture2D(uZoneTex,(t+vec2(0.,nb.y))/uMap).a;
  float b=(fa.x<.5&&((ox<.05)!=(lk>.5))?smoothstep(.2,.08,fa.x):0.)+(fa.y<.5&&((oy<.05)!=(lk>.5))?smoothstep(.2,.08,fa.y):0.);
  c=mix(c,vec3(1.),clamp(b,0.,1.)*own*(.16+.6*uGrid));
  c=overlay(c,w,.85);
}
c*=1.-.32*cloudSh(w)*(1.-uNight);
diffuseColor.rgb=c;`
    ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=1.-uWet*.35;");
  };
  return m;
}

function roadMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = (s) => {
    uni(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=transformed; vWn=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;" + common).replace(
      "#include <color_fragment>",
      /*glsl*/
      `
#include <color_fragment>
float n=texture2D(uNoise,vWp.xz*.9).b, n2=texture2D(uNoise,vWp.xz*.13).g; vec3 c=diffuseColor.rgb*(.82+.24*n+.2*(n2-.5))*(.8+.4*texture2D(uNoise,vWp.xz*7.).b);

#ifndef USE_MAP
if(vWn.y>.5){vec2 q=vWp.xz*14.; vec2 fq=abs(fract(q)-.5), wq=fwidth(q); vec2 l=smoothstep(vec2(.465)-wq,vec2(.49),fq); c*=1.-.35*max(l.x,l.y)*(1.-clamp(max(wq.x,wq.y)*2.5,0.,1.)); c*=.93+.14*h21(floor(q));}
#endif
c=mix(c,vec3(.84,.87,.92),uSnow*smoothstep(.45,.7,n2+.12)*.55*step(.5,vWn.y)); c*=1.-.3*cloudSh(vWp.xz)*(1.-uNight); c*=1.-uWet*.35;
diffuseColor.rgb=overlay(c,vWp.xz,1.);`
    ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.93,.3,uWet*smoothstep(.35,.6,texture2D(uNoise,vWp.xz*.16).r));");
  };
  return m;
}

function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    uni(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aCol; attribute float aSway; varying vec3 vC; varying vec3 vWp; varying vec3 vWn; uniform float uTime;").replace("#include <begin_vertex>", `vec3 transformed=position; vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); float hs=fract(sin(dot(ip.xz,vec2(12.98,78.23)))*43758.5);
transformed.xz+=aSway*vec2(sin(uTime*1.3+ip.x*.6+position.y*3.),cos(uTime*1.1+ip.z*.6))*.012; vC=aCol*mix(vec3(.75,.88,.7),vec3(1.25,1.12,1.),hs);`).replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(instanceMatrix*vec4(transformed,1.)).xyz; vWn=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vC; varying vec3 vWp; varying vec3 vWn;" + common).replace(
      "#include <color_fragment>",
      /*glsl*/
      `
float n=texture2D(uNoise,(vWp.xz+vWp.y)*1.3).b; vec3 c=vC*(.7+.55*n)*(.55+.9*texture2D(uNoise,vec2(vWp.x+vWp.z*.6,vWp.y*1.3+vWp.z*.5)*9.).b); c=mix(c,vec3(.86,.9,.95),uSnow*smoothstep(.1,.7,normalize(vWn).y+n*.4)); c*=1.-.3*cloudSh(vWp.xz)*(1.-uNight);
diffuseColor.rgb=overlay(c,vWp.xz,.5);`
    );
  };
  return m;
}

function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.09, metalness: 0, transparent: true });
  m.onBeforeCompile = (s) => {
    uni(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; uniform sampler2D uDepth; uniform vec3 uSky,uHor; float foam;" + common + `
vec2 wv(vec2 p){ vec2 a=texture2D(uNoise,p*.06+uTime*vec2(.006,.004)).ra-.5, b=texture2D(uNoise,p*.17-uTime*vec2(.009,-.006)).ga-.5, c=texture2D(uNoise,p*.6+uTime*vec2(.02,.013)).bg-.5; return a*.14+b*.34+c*.5; }`).replace(
      "#include <color_fragment>",
      /*glsl*/
      `
vec2 uvd=(vWp.xz+uMap*.5+64.)/(uMap+128.); float hgt=(uvd.x>0.&&uvd.y>0.&&uvd.x<1.&&uvd.y<1.)?texture2D(uDepth,uvd).r:-3.; float dp=clamp(-hgt,0.,3.);
if(hgt>.04)discard;
vec3 c=mix(vec3(.10,.34,.33),vec3(.02,.12,.15),smoothstep(.0,1.5,dp));
float fn=texture2D(uNoise,vWp.xz*.35+uTime*.012).b; float edge=1.-smoothstep(.0,.2,dp); foam=clamp(edge*smoothstep(.35,.6,fn+.25*sin(dp*38.-uTime*1.6)+edge*.3),0.,1.)*.75;
c=mix(c,vec3(.85,.92,.93),foam); c*=1.-.25*cloudSh(vWp.xz)*(1.-uNight);
diffuseColor.rgb=overlay(c,vWp.xz,.6); diffuseColor.a=mix(.62,.97,smoothstep(.0,.8,dp));`
    ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.08,.8,foam);").replace("#include <emissivemap_fragment>", "float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); vec3 rd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); totalEmissiveRadiance+=mix(uHor,uSky,smoothstep(0.,.5,rd.y))*(fr*.62+.035)*(1.-foam)*(1.-uOv*.7);").replace("#include <normal_fragment_maps>", "vec2 wn=wv(vWp.xz)*mix(.45,.022,smoothstep(4.,60.,vFogDepth)); normal=normalize((viewMatrix*vec4(normalize(vec3(wn.x,1.,wn.y)),0.)).xyz);");
  };
  return m;
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: U,
    vertexShader: "varying vec3 vd; void main(){vd=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}",
    fragmentShader: `varying vec3 vd; uniform vec3 uSky,uHor,uSun,uSunCol; uniform sampler2D uNoise; uniform float uNight,uTime,uCloud;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(vd); float y=max(d.y,0.); vec3 c=mix(uHor,uSky,pow(smoothstep(0.,.75,y),.55)); float s=max(dot(d,uSun),0.);
c+=uSunCol*(pow(s,900.)*14.+pow(s,24.)*.22+pow(s,4.)*.08)*(1.-uNight*.9);
if(d.y>.02){vec2 p=d.xz/(d.y+.18); float n=texture2D(uNoise,p*.11+uTime*.0012).r*.6+texture2D(uNoise,p*.33+uTime*.002).g*.4; float cl=smoothstep(.62-uCloud*.32,.86-uCloud*.2,n)*smoothstep(.02,.25,d.y); c=mix(c,mix(uHor*1.05+uSunCol*.22,vec3(.05,.06,.09),uNight*.85),cl*.8);
 vec3 q=d*130.,fq=fract(q)-.5; float st=step(.985,h(floor(q)))*smoothstep(.24,.05,length(fq))*smoothstep(.6,1.,uNight)*(1.-cl); c+=st*.7;}
vec3 mo=normalize(vec3(-.4,.55,-.6)); float mm=dot(d,mo); c+=uNight*(smoothstep(.9993,.9995,mm)*vec3(1.,.98,.9)+pow(max(mm,0.),300.)*.15);
if(d.y<0.)c=mix(c,uHor*.6,smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  });
}

export { U, cityMaterial, groundMaterial, roadMaterial, skyMaterial, treeMaterial, waterMaterial };
