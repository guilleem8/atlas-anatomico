// Programas GLSL del visor. El cuerpo se pinta como una lámina: cada material pasa de la tinta a la luz por
// cuatro pigmentos, con grano de pincel, luz desde arriba a la izquierda y contorno de tinta (FS_FINAL).
export const TRAZOS = 32; // los que caben a la vez en un mapa de dolor
export const DANOS = 8; // los que caben a la vez en una capa y un lado del cuerpo

// Daños que se dibujan sobre las piezas (ponDano, en motor.js). De cada uno: uDq: pieza, qué le pasa, segmento al que sigue lo
// que queda al otro lado de una fractura (-1: ninguno) y si ese trozo se mueve · uDa: sitio en reposo y radio · uDb: hacia dónde
// y medio ancho del hueco, o cuánto abulta · uDc y uDd: giro y desplazamiento del trozo que se
// mueve, o la altura de la vértebra.
// Qué le pasa: 0, zona enrojecida · 1, rotura, con las fibras deshilachadas · 2, bulto · 3, fractura · 4, aplastamiento en cuña ·
// 6, fuera de su sitio, sin romperse. Los impares dejan un hueco
const DANO = `
#ifdef DANO
uniform int uDn; uniform ivec4 uDq[${DANOS}]; uniform vec4 uDa[${DANOS}], uDb[${DANOS}], uDc[${DANOS}], uDd[${DANOS}];
#endif
`;
const HUECO = `
#ifdef DANO
in vec3 vR;
float hD(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float rD(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hD(i),hD(i+vec3(1,0,0)),f.x),mix(hD(i+vec3(0,1,0)),hD(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hD(i+vec3(0,0,1)),hD(i+vec3(1,0,1)),f.x),mix(hD(i+vec3(0,1,1)),hD(i+vec3(1,1,1)),f.x),f.y),f.z); }
// lo que falta para caer en el hueco de una rotura (cm): negativo, dentro; 1e3 si la pieza no está rota
float hueco(){ float m=1e3;
  for(int i=0;i<uDn;i++) if(uDq[i].x==vParte&&(uDq[i].y&1)==1){ vec3 q=vR-uDa[i].xyz, n=uDb[i].xyz; float s=dot(q,n), w=uDb[i].w; q-=n*s;
    float f=uDq[i].y==1?(rD(q*6.5+3.)-.5)*w*1.5+(rD(q*17.+9.)-.5)*w*1.3:(rD(vR*2.6+5.)-.5)*.42+(rD(vR*8.)-.5)*.16; // cada fibra se rompe a su altura
    m=min(m,max(abs(s+f)-w,length(q)-uDa[i].w+(rD(vR*5.)-.5)*.3*min(1.,uDa[i].w))); }
  return m; }
#endif
`;

export const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec4 aPos;   // x, y, z (rejilla de 0,005 cm), pieza
layout(location=1) in vec4 aNrm;   // normal octaédrica, oclusión, material
layout(location=2) in vec4 aSeg;
layout(location=3) in vec4 aPeso;
layout(location=4) in vec2 aMus;   // tendón, recorrido origen→inserción
layout(location=5) in vec2 aFib;   // sección transversal de la fibra (cm)
layout(location=6) in vec4 aRel;   // hueso: oclusión de la pieza sola, relieve, rugosidad, poros
layout(location=7) in vec2 aFlu;   // hueso: dirección del grano, octaédrica
uniform mat4 uVP; uniform float uLado; uniform ivec2 uNM; uniform float uT;
uniform sampler2D uHuesos, uEstado, uPal, uCentro;
uniform vec4 uAire;                // respiración: amplitud, –, –, –
uniform vec3 uQuita;               // hacia dónde sale lo que se quita con el bisturí (cm)
uniform vec3 uOjo; uniform float uDelante; // cm que se adelanta en profundidad, sin moverse: la piel tapa lo que roza
${DANO}
#ifdef DANO
out vec3 vR; // sitio en reposo
#endif
out vec3 vN, vP; flat out vec4 vA; flat out vec4 vB; flat out int vParte;
#ifdef COLOR
out vec4 vCol, vSom, vTin, vLuz; out vec4 vQ;
#ifdef MUSCULO
out vec4 vFib; flat out float vLar;
#endif
#ifdef HUESO
out vec4 vRel; out vec3 vFlu;
#endif
#endif
vec3 octa(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
// inspiración: costillas arriba y afuera, cúpula del diafragma abajo
vec3 respira(vec3 p,float k){
  float caja=ss(104.,116.,p.y)*(1.-ss(138.,147.,p.y))*(1.-ss(13.5,19.,abs(p.x)));
  float cupula=(1.-ss(121.,131.,p.y))*ss(96.,117.,p.y)*(1.-ss(.55,1.,length(vec2(p.x/14.5,(p.z-1.)/11.))));
  vec3 d=vec3(p.x*.055*(1.-ss(130.,143.,p.y)), .55+.045*max(p.z+3.,0.)*ss(100.,116.,p.y), .055*max(p.z+4.,0.));
  vec3 vientre=vec3(p.x*.012,0.,max(p.z,0.)*.07)*ss(86.,98.,p.y)*(1.-ss(108.,118.,p.y));
  float dentro=cupula; return p+k*(d*caja*(1.-dentro)+vec3(0.,-2.4,0.)*dentro+vientre*(1.-ss(16.,19.,abs(p.x))));
}
void main(){
  int parte=int(aPos.w+.5), f=uLado>.5?2:0;
  vA=texelFetch(uEstado,ivec2(parte,f),0); vB=texelFetch(uEstado,ivec2(parte,f+1),0); vParte=parte;
  vec3 p=aPos.xyz*.005-vec3(40.,1.,20.), n=octa(aNrm.xy/127.);
#ifdef COLOR
  vQ=vec4(p-texelFetch(uCentro,ivec2(parte,0),0).xyz,aNrm.z/63.);
#endif
  int sigue=-1;
#ifdef DANO
  vR=p;
  for(int i=0;i<uDn;i++) if(uDq[i].x==parte){ vec3 q=p-uDa[i].xyz, b=uDb[i].xyz; float h=length(q);
    if(uDq[i].y==2){ float t=min(h/uDa[i].w,1.), k=uDb[i].w; if(dot(b,b)<.1) b=n;
      n+=k*6.*t*(1.-t)/uDa[i].w*max(dot(b,n),0.)*(q/max(h,1e-4)-n*dot(n,q)/max(h,1e-4)); p+=b*k*(1.-t*t*(3.-2.*t)); }
    else if(uDq[i].y==4){ float t=clamp(dot(q,b)/uDa[i].w,0.,1.), k=max(q.y,0.)*uDb[i].w*(1.-smoothstep(uDd[i].x,uDd[i].x+.9,q.y)); // cuanto más lejos de p, más baja lo de arriba
      if(q.y>0.){ p.y-=k*t; if(t>0.&&t<1.) n+=b*n.y*k/uDa[i].w; } }
    else if(dot(q,b)>0.){ if(uDq[i].z>=0) sigue=uDq[i].z;
      if(uDq[i].w>0&&h<uDa[i].w){ vec4 g=uDc[i]; p+=2.*cross(g.xyz,cross(g.xyz,p)+g.w*p)+uDd[i].xyz; n+=2.*cross(g.xyz,cross(g.xyz,n)+g.w*n); } } }
#endif
  if(uAire.x!=0.) p=respira(p,uAire.x);
  if(uLado>.5){ p.x=-p.x; n.x=-n.x; }
#ifdef MUSCULO
  float act=vB.x*vB.w, v=aMus.y; // contracción: el vientre se ensancha
  p+=n*act*texelFetch(uEstado,ivec2(parte,4),0).x*2.*pow(max(sin(3.14159*clamp(v,0.,1.)),0.),1.3)*(1.-aMus.x*.8);
#endif
  vec4 r=vec4(0.), d=vec4(0.);
  if(sigue>=0){ r=texelFetch(uHuesos,ivec2(0,sigue),0); d=texelFetch(uHuesos,ivec2(1,sigue),0); }
  else for(int i=0;i<4;i++){ float w=aPeso[i]; if(w>0.){ int s=int(aSeg[i]+.5); if(uLado>.5&&s>=uNM.x&&s<uNM.x+uNM.y) s+=uNM.y; r+=w*texelFetch(uHuesos,ivec2(0,s),0); d+=w*texelFetch(uHuesos,ivec2(1,s),0); } }
  float l=1./length(r); r*=l; d*=l;
#ifdef MUSCULO
  // músculos que cruzan un hueco (dorsal, pectoral…): parte del recorrido sigue la cuerda y no el arco
  float cu=texelFetch(uEstado,ivec2(parte,4),0).z; vec3 pl=vec3(0.);
  if(cu>0.) for(int i=0;i<4;i++){ float w=aPeso[i]; if(w>0.){ int s=int(aSeg[i]+.5); if(uLado>.5&&s>=uNM.x&&s<uNM.x+uNM.y) s+=uNM.y; vec4 a=texelFetch(uHuesos,ivec2(0,s),0), b=texelFetch(uHuesos,ivec2(1,s),0); pl+=w*(p+2.*cross(a.xyz,cross(a.xyz,p)+a.w*p)+2.*(a.w*b.xyz-b.w*a.xyz+cross(a.xyz,b.xyz))); } }
#endif
  p+=2.*cross(r.xyz,cross(r.xyz,p)+r.w*p)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));
  n+=2.*cross(r.xyz,cross(r.xyz,n)+r.w*n);
#ifdef MUSCULO
  if(cu>0.) p=mix(p,pl,cu);
#endif
  if(vB.w==0.) p+=uQuita*vB.x;   // sin peso, la acción es lo que lleva salido
  vN=n; vP=p; gl_Position=uVP*vec4(p,1.);
  if(uDelante>0.){ vec4 q=uVP*vec4(p+normalize(uOjo-p)*uDelante,1.); gl_Position.z=q.z/q.w*gl_Position.w; }
#ifdef COLOR
  int m=int(aNrm.w+.5); vCol=texelFetch(uPal,ivec2(m,0),0); vSom=texelFetch(uPal,ivec2(m,1),0); vTin=texelFetch(uPal,ivec2(m,2),0); vLuz=texelFetch(uPal,ivec2(m,3),0);
#ifdef MUSCULO
  vFib=vec4(aFib*.0068,aMus); vLar=clamp(texelFetch(uEstado,ivec2(parte,4),0).w*3.19,.05,2.5); // largo de la pieza, en unidades de 20 cm
#endif
#ifdef HUESO
  vRel=aRel; vFlu=octa(aFlu/8.);
#endif
#endif
}`;

export const FS_OPACO = `#version 300 es
precision highp float; precision highp int;
in vec3 vN, vP; flat in vec4 vA; flat in vec4 vB; flat in int vParte;
in vec4 vCol, vSom, vTin, vLuz; // color + rugosidad · sombra + brillo · tinta + envoltura · luz + tipo
in vec4 vQ;                     // punto en reposo respecto al centro de la pieza, oclusión
#ifdef MUSCULO
in vec4 vFib; flat in float vLar; uniform vec3 uCarne[4], uTendon[4]; uniform float uPxM; // cm por píxel a 1 cm del ojo
#endif
#ifdef HUESO
in vec4 vRel; in vec3 vFlu;
#endif
uniform vec3 uOjo, uL1, uL2, uCielo; uniform float uT, uSolo; out vec4 o;
${DANO}${HUECO}
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float ruido(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 relieve(vec3 n,float h){ // inclina la normal según la pendiente de h (cm)
  vec3 dx=dFdx(vP), dy=dFdy(vP), r1=cross(dy,n), r2=cross(n,dx); float det=dot(dx,r1); vec2 dh=vec2(dFdx(h),dFdy(h));
  return normalize(abs(det)*n-sign(det)*(dh.x*r1+dh.y*r2)); }
void main(){
#ifdef DANO
  float hu=hueco(); if(hu<0.) discard;
  if(!gl_FrontFacing&&hu<999.){ // por dentro: la carne o el hueso que deja a la vista la rotura
    float g=rD(vR*9.)*.6+rD(vR*23.)*.4, l=.62-.38*dot(normalize(vN),normalize(uOjo-vP));
#ifdef HUESO
    vec3 a=vec3(.40,.10,.08), b=vec3(.86,.60,.44);
#else
    vec3 a=vec3(.36,.03,.04), b=vec3(.80,.24,.18);
#endif
    o=vec4(mix(a,b,g*g*.9+.08)*l,1.); return; }
#endif
  vec3 N=normalize(gl_FrontFacing?vN:-vN), V=normalize(uOjo-vP), ti=vTin.rgb, so=vSom.rgb, ba=vCol.rgb, lu=vLuz.rgb, q0=vQ.xyz;
  float ao=vQ.w, esp=vSom.a, env=vTin.a, rug=vCol.a, ten=0., banda=0., dt=0., alto=1., px=length(fwidth(q0))*.7, mancha=0.;
#define CERCA(f) smoothstep(.62,.16,px*(f))
#if defined(MUSCULO)
  if(vLuz.a>.5){
    // haces: rayas que siguen la fibra y mantienen en pantalla un grosor parecido, como los trazos de un dibujo
    vec2 q=vFib.xy; float v=vFib.w, L=clamp(log2(.12/(length(uOjo-vP)*uPxM)),.3,7.), la=.16*vLar, k=floor(L), m=L-k, f=exp2(k);
    float na=ruido(vec3(q*f+k*7.3,v*(1.1+f*la))), nb=ruido(vec3(q*f*2.+(k+1.)*7.3,v*(1.1+f*2.*la))), nc=ruido(vec3(q*f*.5+(k-1.)*7.3,v*(1.1+f*.5*la)));
    float n=mix(na,nb,m), an=mix(nc,na,m), z=vFib.z;
    ten=smoothstep(.40,.60,z+((n-.5)*.9+(an-.5)*.9)*min(1.,4.*z*(1.-z)));
    vec2 gn=vec2(dFdx(n),dFdy(n)), qx=dFdx(q), qy=dFdy(q); float lg=length(gn); vec2 gu=gn/max(lg,1e-6);
    float al=length(-qx*gu.y+qy*gu.x), tr=length(qx*gu.x+qy*gu.y);                       // cuánto cambia de fibra la línea al avanzar y al cruzarla
    float sigue=smoothstep(.42,.12,al/(al+tr+1e-9))*smoothstep(.07,.20,(al+tr)/(length(uOjo-vP)*uPxM)); // solo se dibuja la que va a lo largo de los haces
    float raya=(1.-smoothstep(.3,2.5,abs(n-.5)/max(lg*1.25,.006)))*smoothstep(.32,.66,an)*sigue, brillo=smoothstep(.56,.80,n); // línea fina, de grosor constante
    ti=mix(uCarne[0],uTendon[0],ten); so=mix(uCarne[1],uTendon[1],ten); ba=mix(uCarne[2],uTendon[2],ten); lu=mix(uCarne[3],uTendon[3],ten);
    float w=mix(-.05,.05,vB.z)*(1.-ten); so*=1.+w; ba*=1.+w;
    dt=mix((an-.5)*.20+(n-.5)*.17-raya*.13+brillo*.12,(an-.5)*.10+(n-.5)*.12-raya*.16,ten); mancha=brillo*mix(.55,.35,ten); alto=mix(.82,1.,ten);
    N=relieve(N,(n*.14+an*.18)*exp2(-L)*mix(1.,.6,ten)); esp=mix(.34,.55,ten); env=mix(.22,.32,ten);
    if(vB.x>0. && uT>=0.) banda=pow(.5+.5*cos(6.2832*(v*2.2+uT*.55)),7.)*vB.x*vB.w*(1.-ten*.6);
  }
#elif defined(HUESO)
  ao=mix(ao,vRel.x,uSolo);
  vec3 F=normalize(vFlu+vec3(1e-4)); float s=dot(q0,F); vec3 q=q0-F*s;
  float g1=(ruido(q*2.1+F*s*.22+7.)-.5)*CERCA(2.1), g2=(ruido(q*6.5+F*s*.55+3.)-.5)*CERCA(6.5), g3=(ruido(q*17.+F*s*1.7)-.5)*CERCA(17.);
  float r1=(ruido(q0*5.5+11.)-.5)*CERCA(5.5), r2=(ruido(q0*13.+5.)-.5)*CERCA(13.);
  float pr=vRel.w*smoothstep(.70,.86,ruido(q*9.+F*s*5.+21.))*CERCA(9.);                 // agujeritos junto a las articulaciones
  dt=g1*.05+g2*.07+g3*.07+(vRel.y-.5)*.50-pr*.13+vRel.z*(r1*.12+r2*.12-.02);
  mancha=max(g2+g3*.7,0.);
  float cal=vRel.z*.40+vRel.w*.22; ba=mix(ba,ba*vec3(1.,.955,.86),cal); so=mix(so,so*vec3(1.02,.95,.86),cal); // tono más cálido donde tiran los tendones
  N=relieve(N,(g2*.006+g3*.0035)*.8+vRel.z*(r1*.014+r2*.008)-pr*.011);
#else
  float g1=(ruido(q0*1.6+7.)-.5)*CERCA(1.6), g2=(ruido(q0*5.+3.)-.5)*CERCA(5.); dt=g1*.06+g2*.06; mancha=max(g2,0.)*.6;
#endif
  if(vA.a>0.){ float k=vA.a*(1.-ten*.62*(1.-smoothstep(.85,1.,vA.a))); vec3 h=vA.rgb; // tinte: el mismo modelado con otro pigmento
    ti=mix(ti,h*.30,k); so=mix(so,h*.68,k); ba=mix(ba,h,k); lu=mix(lu,mix(h,vec3(1.),.62),k); }
#ifdef DANO
  { float k=.62*smoothstep(.30,0.,hu), g=ruido(vR*4.)*.6+ruido(vR*11.)*.4; // borde de la rotura y zonas enrojecidas
    for(int i=0;i<uDn;i++) if(uDq[i].x==vParte&&uDq[i].y==0){ float e=length(vR-uDa[i].xyz)/uDa[i].w+(g-.5)*.55; k=max(k,uDb[i].w*smoothstep(1.,.30,e)); }
    vec3 h=mix(vec3(.93,.13,.10),vec3(.66,.02,.05),smoothstep(.35,.7,g));
    ti=mix(ti,h*.30,k); so=mix(so,h*.68,k); ba=mix(ba,h,k); lu=mix(lu,mix(h,vec3(1.),.42),k); }
#endif
  // modelado: medios tonos amplios, sombra propia, luz rebotada en el borde y oscuros solo en los huecos
  float nv=max(dot(N,V),0.), nl=dot(N,uL1), d=clamp((nl+env)/(1.+env),0.,1.), oc=mix(.36,1.,ao), reb=smoothstep(-.10,-.85,nl)*(1.-nv*.6);
  float t=.30+(alto-.38)*pow(d,.92)*mix(.80,1.,oc)-.05*exp(-pow((nl+env)/.24,2.))+.10*reb+.04*dot(N,uCielo);
  t=t*oc+dt*mix(.55,1.,oc)-.15*pow(1.-nv,3.);
  vec3 c=mix(ti,so,clamp(t/.31,0.,1.)); c=mix(c,ba,clamp((t-.29)/.31,0.,1.)); c=mix(c,lu,clamp((t-.58)/.42,0.,1.));
  c=mix(c,c*vec3(.93,.98,1.05)+.02,reb*.55);
  // toques de luz, como de témpera blanca
  vec3 H=normalize(uL1+V); float nh=max(dot(N,H),0.), e=mix(90.,16.,rug), g=pow(nh,e)*(.75+mancha*3.2);
  c=mix(c,mix(lu,vec3(1.),.6),clamp(g*esp*1.25,0.,.85)*mix(.5,1.,oc)*smoothstep(-.1,.3,nl));
  c+=vA.rgb*banda*.38;
  c=mix(c,lu,vB.y*.30);           // señalada con el cursor
  o=vec4(clamp(c,0.,1.),1.);
}`;

// Lo que no es del cuerpo: las manos de quien explora, sus flechas y la camilla (manos.js). Ya viene en su sitio.
export const VS_OBJETO = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; // color y oclusión
uniform mat4 uVP; out vec3 vN, vP; out vec4 vC;
void main(){ vN=aN; vP=aP; vC=aC; gl_Position=uVP*vec4(aP,1.); }`;
export const FS_OBJETO = `#version 300 es
precision highp float;
in vec3 vN, vP; in vec4 vC; uniform vec3 uOjo, uL1, uCielo; out vec4 o;
void main(){ // el mismo modelado que el cuerpo, en liso
  vec3 N=normalize(vN), V=normalize(uOjo-vP), h=vC.rgb; if(dot(N,V)<0.) N=-N;
  float nv=dot(N,V), nl=dot(N,uL1), env=.3, d=clamp((nl+env)/(1.+env),0.,1.), oc=mix(.4,1.,vC.a), reb=smoothstep(-.10,-.85,nl)*(1.-nv*.6);
  float t=(.30+.60*pow(d,.92)-.05*exp(-pow((nl+env)/.24,2.))+.10*reb+.04*dot(N,uCielo))*oc-.15*pow(1.-nv,3.);
  vec3 c=mix(h*.30,h*.68,clamp(t/.31,0.,1.)); c=mix(c,h,clamp((t-.29)/.31,0.,1.)); c=mix(c,mix(h,vec3(1.),.62),clamp((t-.58)/.42,0.,1.));
  o=vec4(clamp(c,0.,1.),1.);
}`;

export const FS_RAYOSX = `#version 300 es
precision highp float; precision highp int;
in vec3 vN, vP; flat in vec4 vA; flat in vec4 vB; flat in int vParte; in vec4 vCol, vSom, vTin, vLuz, vQ;
uniform vec3 uOjo; uniform float uVelo, uClaro, uCuerpo; out vec4 o;
#ifdef DOLOR
// mapa de dolor: trazos gruesos sobre la piel, primero los de las zonas principales y luego los de las posibles
uniform vec4 uZa[${TRAZOS}], uOnda; // un extremo y el radio · de dónde sale el dolor y hasta dónde ha llegado (cm)
uniform vec3 uZb[${TRAZOS}], uZd[${TRAZOS}], uRojo; // el otro extremo · hacia dónde mira ahí la piel
uniform ivec2 uZn; uniform float uGrano, uDetras; // cuántos de las principales y en total · separación del punteado (cm) · 1: lo que queda tapado
vec3 azar(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float nube(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float s=0.;
  for(int k=0;k<8;k++){ vec3 e=vec3(k&1,(k>>1)&1,k>>2), w=mix(1.-f,f,e); s+=w.x*w.y*w.z*azar(i+e).x; } return s; }
// lo dentro que está de la mancha: 0 en el borde, 1 en el eje del trazo, negativo por fuera
float mancha(int i,int n,vec3 N){ float d=9., g=1.;
  for(;i<n;i++){ vec3 a=uZa[i].xyz, ab=uZb[i]-a, q=vP-a; float r=uZa[i].w, k=.55*r;
    float e=length(q-ab*clamp(dot(q,ab)/max(dot(ab,ab),1e-5),0.,1.))-r; e+=clamp(-1.1-4.*dot(N,uZd[i]),0.,1.)*2.5*r; // no pasa a la otra cara
    float w=clamp(.5+.5*(d-e)/k,0.,1.); d=mix(d,e,w)-k*w*(1.-w); g=mix(g,r,w); }
  d=-d/g; return d>-.5&&d<.8?d+(nube(vP*2.1/g)-.5)*.34:d; }
// punteado como a mano: bolitas repartidas por el espacio, que se ven donde las corta la piel
float puntos(vec3 N,float c,float px,float grueso){ vec3 q=vP/c, b=floor(q-.5); float m=-1.;
  for(int i=0;i<8;i++){ vec3 g=b+vec3(i&1,(i>>1)&1,i>>2), v=g+.5+(azar(g)-.5)*.5-q; float h=dot(v,N); m=max(m,.36*grueso*(1.-smoothstep(.25,.62,abs(h)))-length(v-h*N)); }
  return clamp(m*c/px+.5,0.,1.); }
#endif
void main(){ vec3 N=normalize(vN), V=normalize(uOjo-vP); float f=pow(1.-abs(dot(N,V)),1.7);
  if(vB.w==0.&&vB.x>0.){ o=vec4(mix(mix(vSom.rgb,vCol.rgb,abs(dot(N,V))),vA.rgb,vA.a)*(.62+.5*abs(dot(N,V))),.94*(1.-vB.x)); return; } // sale: aún con cuerpo
  vec3 b=mix(vCol.rgb,vec3(dot(vCol.rgb,vec3(.33))),.45); b=mix(mix(b,vec3(.72,.80,.88),.45),mix(b,vSom.rgb*.92,.72),uClaro);
  float t=vA.a>0.?1.:0.; if(t>0.) b=mix(b,vA.rgb,vA.a);
  b*=(1.-min(uCuerpo*2.2,.62)*f)*mix(1.,.80+.24*max(dot(N,V),0.),min(uCuerpo*2.,1.)); // con más cuerpo, el borde se oscurece como un trazo
  o=vec4(b,clamp((mix(.05,.13,t)+mix(.62,.80,t)*f+uClaro*(.03+.26*f)+uCuerpo*(1.+f))*uVelo+vB.y*.15,0.,.96));
#ifdef DOLOR
  float px=max(length(fwidth(vP))*.7,1e-4), llega=smoothstep(0.,5.,uOnda.w-distance(vP,uOnda.xyz)), k=0.;
  if(llega>0.&&(gl_FrontFacing||uDetras>.5)){
    float d=mancha(0,uZn.x,N), liso=smoothstep(-.10,.16,d)*(.80+.20*smoothstep(.1,.7,d)), claro=0.;
    if(uZn.y>uZn.x&&liso<.8){ d=mancha(uZn.x,uZn.y,N); if(d>-.2){ float L=log2(uGrano), c=exp2(floor(L)), m=smoothstep(.4,.6,fract(L)), g=mix(.5,1.,smoothstep(-.15,.45,d));
      claro=.16*smoothstep(-.10,.16,d)+.84*step(-.12,d)*mix(m<1.?puntos(N,c,px,g):0.,m>0.?puntos(N,c*2.,px,g):0.,m); } }
    k=max(liso,claro)*llega*mix(.86,.17,uDetras); }
  if(uDetras>.5) o=vec4(uRojo,k);
  else { float a=1.-(1.-o.a)*(1.-k); o=vec4((uRojo*(.72+.34*max(dot(N,V),0.))*k+o.rgb*o.a*(1.-k))/max(a,1e-3),a); }
#endif
}`;

export const FS_NADA = `#version 300 es
precision highp float; precision highp int; out vec4 o;
#ifdef DANO
flat in int vParte;
#endif
${DANO}${HUECO}
void main(){
#ifdef DANO
  if(hueco()<0.) discard;
#endif
  o=vec4(1.); }`;

// las manos y la camilla, al buscar qué pieza se ve: tapan, pero no son ninguna
export const FS_HUECO = `#version 300 es
precision mediump float; layout(location=0) out vec4 o; layout(location=1) out vec4 z; void main(){ o=z=vec4(0.); }`;

export const FS_ID = `#version 300 es
precision highp float; precision highp int;
in vec3 vN, vP; flat in vec4 vA; flat in vec4 vB; flat in int vParte; uniform float uCapa;
layout(location=0) out vec4 o; layout(location=1) out vec4 z;
${DANO}${HUECO}
void main(){
#ifdef DANO
  if(hueco()<0.) discard;
#endif
  o=vec4(uCapa,float(vParte>>8),float(vParte&255),255.)/255.;
  float d=gl_FragCoord.z; vec3 e=fract(d*vec3(1.,255.,65025.)); e-=e.yzz*vec3(1./255.,1./255.,0.); z=vec4(e,1.); }`;

export const VS_PLANO = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

export const FS_AO = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; uniform sampler2D uZ; uniform vec4 uProy; uniform vec2 uCP; uniform vec2 uTam; uniform float uRad; out vec4 o;
float lz(vec2 t){ float d=texture(uZ,t).r*2.-1.; return uCP.y/(d+uCP.x); }
vec3 pos(vec2 t){ float z=lz(t); return vec3((t*2.-1.+uProy.zw)*uProy.xy*z,z); }
void main(){ float d=texture(uZ,uv).r; if(d>=1.){ o=vec4(1.); return; }
  vec2 e=1./uTam; vec3 P=pos(uv), l=P-pos(uv-vec2(e.x,0.)), r=pos(uv+vec2(e.x,0.))-P, b=P-pos(uv-vec2(0.,e.y)), t=pos(uv+vec2(0.,e.y))-P;
  vec3 dx=abs(l.z)<abs(r.z)?l:r, dy=abs(b.z)<abs(t.z)?b:t; if(min(abs(l.z),abs(r.z))>uRad*.6||min(abs(b.z),abs(t.z))>uRad*.6){ o=vec4(1.); return; } vec3 n=normalize(cross(dx,dy)); if(n.z>0.) n=-n;
  float rs=uRad/(P.z*uProy.y*2.); rs=clamp(rs,3./uTam.y,.09);
  ivec2 px=ivec2(gl_FragCoord.xy)&3; float an=float((px.x*5+px.y*11+px.x*px.y*3)&15)/16.*6.2832, s=0.;
  for(int i=0;i<14;i++){ float a=(float(i)+.5)/14., th=an+a*6.2832*5.; vec2 q=uv+vec2(cos(th)*uTam.y/uTam.x,sin(th))*a*rs; vec3 v=pos(q)-P; float vv=dot(v,v), vn=dot(v,n);
    float f=max(uRad*uRad-vv,0.); s+=f*f*f*max((vn-.045*uRad-.0002*P.z)/(vv+.02*uRad*uRad),0.); }
  float R6=pow(uRad,6.); s=max(0.,1.-s*5./(R6*14.)*uRad*.62); o=vec4(s,s,s,1.); }`;

export const FS_FINAL = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; uniform sampler2D uC, uA, uM, uZ, uZF; uniform vec2 uPx, uPxA, uCP; uniform float uHayAO, uHayM, uGrosor, uFina, uTrazo;
uniform vec3 uF1, uF2, uBorde, uTinta, uSombra; uniform vec3 uLejos; out vec4 o;
float lz(vec2 t){ float d=texture(uZ,t).r*2.-1.; return uCP.y/(d+uCP.x); }
float lf(vec2 t){ float d=texture(uZF,t).r*2.-1.; return uCP.y/(d+uCP.x); }
// contorno: la línea cae por fuera de lo que está delante, y es más gruesa abajo a la derecha, en el lado de la sombra
// y más tenue en lo muy delgado (nervios y vasos vistos de lejos), para que no se coma el color
vec4 raya(vec2 c,float k){ float L=0., z0=lf(c), zb=0.; vec2 b=vec2(0.);
  for(int i=0;i<8;i++){ float a=float(i)*.7854+.2; vec2 d=vec2(cos(a),sin(a)); d*=uGrosor*k*mix(.62,1.5,.5+.5*dot(d,vec2(-.6,.8))); d*=uPx;
    float z1=lf(c+d), zm=lf(c-d), u=.0034*z1+.03, l=smoothstep(u,u*2.4,(z0-z1)-max(zm-z0,0.)*1.05); if(l>L){ L=l; b=d; zb=z1; } }
  if(L<.01) return vec4(0.);
  vec2 g=uPx*uGrosor*normalize(b/uPx); L*=1.-.34*step(zb+.25,lf(c+g*3.2))-.36*step(zb+.25,lf(c+g*5.));
  vec4 q=texture(uC,c+b*1.6); vec3 t=q.rgb/max(q.a,.05); t=pow(t/max(dot(t,vec3(.3,.59,.11)),.05),vec3(1.4)); // la tinta se tiñe del color de lo que perfila
  return vec4(mix(uTinta,t*dot(uTinta,vec3(.36)),.7)*L,L); }
void main(){ vec4 c=texture(uC,uv); vec2 g=uv-vec2(.5,.56); g.x*=uPx.y/uPx.x*.8; vec3 fondo=mix(uF1,uF2,smoothstep(.05,.85,length(g)));
  vec4 L=vec4(0.);
  if(uFina>1.5){ for(int i=0;i<4;i++) L+=raya(uv+(vec2(i&1,i>>1)-.5)*.5*uPx,.92); L*=.25; } // en reposo: cuatro muestras por píxel
  else { L=raya(uv,1.); if(uFina>.5) L=L*.42+.58*raya(uv,.5); }
  // una rendija de un píxel entre dos piezas no es un contorno: se rellena con lo que la rodea
  if(L.a>.2){ float n=0., zf=lf(uv); vec4 s=vec4(0.); for(int i=0;i<8;i++){ float t=float(i)*.7854; vec2 d=vec2(cos(t),sin(t))*1.3*max(1.,uGrosor)*uPx; float z1=lf(uv+d); if(zf-z1>.0034*z1+.03){ n+=1.; s+=texture(uC,uv+d); } }
    if(n>5.5){ c=s/n; L=vec4(0.); } }
  float a=1., z0=lz(uv);
  if(uHayAO>.5&&c.a>.01){ float s=0., w=0.; for(int i=-1;i<=2;i++) for(int j=-1;j<=2;j++){ vec2 t=(floor(uv/uPxA-.5)+.5+vec2(i,j))*uPxA; float k=exp(-abs(lz(t)-z0)*2.2); s+=texture(uA,t).r*k; w+=k; } a=w>.001?s/w:1.; }
  vec3 r=c.rgb*mix(uSombra,vec3(1.),a);
  r=mix(r,fondo*c.a,uLejos.z*smoothstep(0.,1.,(z0-uLejos.x)*uLejos.y)*c.a);   // lo del fondo se aclara, como en una lámina
  r+=fondo*(1.-c.a);
  L*=.88*uTrazo; r=r*(1.-L.a)+L.rgb;
  if(uHayM>.5){ float m=texture(uM,uv).r, e=0.; for(int i=0;i<12;i++){ float t=float(i)*.5236; e=max(e,texture(uM,uv+vec2(cos(t),sin(t))*uPx*uGrosor*1.9).r); } float b=clamp(e-m,0.,1.); r=mix(r,uBorde,b*.72); }
  o=vec4(r+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.); }`;
