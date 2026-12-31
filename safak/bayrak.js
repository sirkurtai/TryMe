// Türkiye (solda, önde) ve Libya (sağda, arkada) bayrakları: kumaş kıvrımı, ışık ve gölge ekran kartında hesaplanır.
// Ay, yıldız ve şeritler kumaşın kendi noktalarına bağlıdır; kumaş nereye giderse onlar da gider.
{
const V='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const F=`precision highp float;uniform vec2 R;uniform float t;
float ds(vec2 p,float r){ // beş köşeli yıldız, bir ucu sola bakar
  p=vec2(p.y,-p.x);const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-.809016994,-.587785252);
  p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;
  vec2 ba=.381966*vec2(.587785252,.809016994)-vec2(0.,1.);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
float ay(vec2 p,float r,float q,float o){return max(length(p)-r,q-length(p-vec2(o,0.)));}
float kiv(float x){return sin(x+.45*sin(x));} // tepesi keskin, dibi geniş kıvrım
float K(vec2 p,float f){ // kumaşın yüksekliği
  float a=mix(.45,1.,smoothstep(-.1,1.1,p.x));
  float w=.35*sin(p.y*2.6+t*.7+f)+.25*sin(p.x*1.7-t*.5+f*2.);
  float h=.056*kiv(p.x*5.6+p.y*1.9-t*3.3+f+w)+.026*kiv(p.x*9.7-p.y*3.4-t*4.9+f*1.7+w*1.6)+.012*sin(p.x*4.+p.y*9.-t*3.7+f*3.);
  return h*a;}
vec3 isik(vec3 c,vec2 p,float f,float beyaz){
  float e=.006,h=K(p,f);vec2 g=vec2(K(p+vec2(e,0.),f)-h,K(p+vec2(0.,e),f)-h)/e;
  vec3 n=normalize(vec3(-g*1.55,1.)),L=normalize(vec3(-.62,-.5,.72));
  float d=max(dot(n,L),0.),s=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),15.);
  float cukur=smoothstep(-.085,.05,h);
  float I=(.2+1.12*d)*mix(.62,1.06,cukur);

  return c*I+vec3(1.,.96,.92)*s*(.1+.05*beyaz);}
vec2 yer(vec2 p,float f){float h=K(p,f),i=K(p+vec2(.13,.05),f);return p+vec2(h*.5+(i-h)*.22,h*.85);}
float dikis(vec2 u){return u.x-(1.37-.5*u.y+.05*sin(u.y*5.+.6));} // Türk bayrağının uç kenarı
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.y;p.x*=2.24*R.y/R.x;float px=1.15/R.y;
  vec2 u=yer(p,0.);float kn=dikis(u)*.9;
  // Libya
  vec2 v=yer(p,2.4);vec3 c=vec3(.012,.012,.014);
  c=mix(vec3(.80,.0,.055),c,smoothstep(-px,px,v.y-.25));c=mix(c,vec3(.03,.47,.17),smoothstep(-px,px,v.y-.75));
  vec2 m=v-vec2(1.69,.5);float b=1.-smoothstep(-px,px,min(ay(m,.15,.124,.036),ds(m-vec2(.172,0.),.074)));
  c=mix(c,vec3(.93),b);
  // siyah kumaşta kıvrım görünsün diye hafif parlaklık
  float siyah=(1.-b)*smoothstep(.25-px,.25+px,v.y)*(1.-smoothstep(.75-px,.75+px,v.y));
  vec3 A=isik(c+siyah*.055,v,2.4,b);
  A*=1.-.72*exp(-max(kn,0.)*8.5)*step(0.,kn); // öndeki bayrağın gölgesi
  // Türkiye
  vec3 T=vec3(.86,.025,.065);vec2 q=u-vec2(.47,.5);
  float y=1.-smoothstep(-px,px,min(ay(q,.25,.2,.0625),ds(q-vec2(.3208,0.),.125)));
  T=mix(T,vec3(.95),y);
  float ke=smoothstep(-.03,-.026,kn);T*=1.-.16*ke-.25*(1.-smoothstep(0.,.003,abs(kn+.028))); // kenar dikişi
  vec3 B=isik(T,u,0.,y);
  vec3 o=mix(B,A,smoothstep(-px,px,kn));
  gl_FragColor=vec4(pow(clamp(o,0.,1.),vec3(.9)),1.);}`;
window.bayrakKur=tuval=>{
  let gl=null,uR,uT,calisir=false,kare=0,olcek=1,once=0,yavas=0;
  const kur=()=>{gl=tuval.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});if(!gl)return;
    const P=gl.createProgram();for(const[t,k]of[[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,k);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())console.error(gl.getShaderInfoLog(h));gl.attachShader(P,h)}
    gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(P,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);uR=gl.getUniformLocation(P,'R');uT=gl.getUniformLocation(P,'t')};
  const ciz=ms=>{const o=Math.min(3,devicePixelRatio||1)*olcek,w=Math.round(tuval.clientWidth*o),h=Math.round(tuval.clientHeight*o);if(!w||!h||!gl||gl.isContextLost())return;
    if(tuval.width!==w||tuval.height!==h){tuval.width=w;tuval.height=h}gl.viewport(0,0,w,h);gl.uniform2f(uR,w,h);gl.uniform1f(uT,20+ms/1000%3600);gl.drawArrays(gl.TRIANGLES,0,3)};
  // Ekran kartı zayıf cihazda çizim inceliği kendiliğinden düşer, dalga akıcı kalır
  const don=t=>{if(!calisir)return;const f=t-once;once=t;yavas=f>34&&f<1000?yavas+1:Math.max(0,yavas-.5);if(yavas>12&&olcek>.3){olcek*=.7;yavas=0}kare=requestAnimationFrame(don);ciz(t)};
  tuval.addEventListener('webglcontextlost',e=>e.preventDefault());tuval.addEventListener('webglcontextrestored',kur);
  return{oynat(v){if(v===calisir)return;calisir=v;if(v&&!gl)kur();cancelAnimationFrame(kare);if(v)kare=requestAnimationFrame(don)}}};
}
