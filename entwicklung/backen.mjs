// Rechnet die Abläufe in Einzelbilder um (Weltkontakte bleiben fest) und schreibt bewegung.bin
import * as T from "three"; import fs from "fs"; import {Zustand,loese,griff,fussIK,pruefe,K,NR,REST,finger,weltpunkt} from "./loeser.mjs"; import {FIGUR,P} from "./ablauf.mjs";
const Q=()=>new T.Quaternion(),Y=new T.Vector3(0,1,0),rad=Math.PI/180; export const FPS=15;
const ry=a=>Q().setFromAxisAngle(Y,a);
export function spiegel(p){const m=v=>Array.isArray(v)?[-v[0],...v.slice(1)]:v;const s=structuredClone(p),o={...s};if(s.up)o.up=m(s.up);if(s.vor)o.vor=m(s.vor);if(s.pos)o.pos=m(s.pos);
  const b=l=>{if(!l)return l;const r={...l};for(const k of["o","u","k","an","knie","e","zu","richt","fuss"])if(r[k])r[k]=m(r[k]);if(r.hint)r.hint=m(r.hint);if(r.phi!=null)r.phi=Math.PI-r.phi;return r};
  for(const[x,y]of[["bL","bR"],["aL","aR"]]){o[x]=b(s[y]);o[y]=b(s[x])}if(s.an){o.an={...s.an};if(o.an.s)o.an.s=s.an.s=="L"?"R":"L";if(o.an.x)o.an.x=-o.an.x}
  if(s.sp)o.sp=[s.sp[0],-s.sp[1],-s.sp[2]];if(s.kopf)o.kopf=[s.kopf[0],-s.kopf[1],-s.kopf[2]];return o}
const cache=new Map();
function key(k){const o=k[4]||{};const pose=typeof k[0]=="string"?P(k[0]):k[0];const id=pose;let c=cache.get(id);if(!c)cache.set(id,c={});const m=o.m?1:0;if(!c[m])c[m]=loese(m?spiegel(pose):pose);
  const z=c[m].kopie();z.P=c[m].P;z.pins=structuredClone(c[m].pins);z.dy=o.dy||0;z.p.y+=z.dy;for(const s of["aL","aR"])if(z.pins[s])z.pins[s].g+=z.dy;z.yaw=(o.yaw||0)*rad;z.an=z.P.an?{...z.P.an,h:z.P.an.h+z.dy,x:z.P.an.x||0,z:z.P.an.z||0}:null;return z}
/* Pose um die Stange drehen (a im Bogenmaß) */
function drehe(z,a){const q=ry(a);z.q[0].premultiply(q);z.p.applyQuaternion(q);for(const s of["aL","aR"])if(z.pins[s])z.pins[s].phi-=a;for(const s of["bL","bR"]){const b=z.pins[s];if(!b)continue;for(const k of["fuss","richt","an","knie"])if(b[k]){const f=b[k].length==2;const v=new T.Vector3(b[k][0],f?0:b[k][1],f?b[k][1]:b[k][2]).applyQuaternion(q);b[k]=f?[v.x,v.z]:[v.x,v.y,v.z]}}
  if(z.an){const v=new T.Vector3(z.an.x,0,z.an.z).applyQuaternion(q);z.an.x=v.x;z.an.z=v.z}return z}
const winkel=a=>{a%=2*Math.PI;return a>Math.PI?a-2*Math.PI:a<-Math.PI?a+2*Math.PI:a};
const gl=(a,b,u)=>a+(b-a)*u;
export function backe(name){const F=FIGUR[name];const Z=F.k.map(key);
  // Position der Hauptpose bleibt; andere Schlüsselposen passend um die Stange drehen
  let h=F.k.findIndex(k=>(k[4]||{}).phase=="P"&&k[2]>=1.2);if(h<0)h=F.k.findIndex(k=>(k[4]||{}).phase=="P");
  if(F.h!=null)h=F.h;const spin=F.k.some(k=>(k[4]||{}).yaw);
  if(!spin){const passe=(i,j)=>{let b=null;for(let a=-180;a<180;a+=4){const q=ry(a*rad).multiply(Z[i].q[0]);const p=Z[i].p.clone().applyQuaternion(ry(a*rad));const c=q.angleTo(Z[j].q[0])+p.distanceTo(Z[j].p)*1.6;if(!b||c<b.c)b={c,a:a*rad}}drehe(Z[i],b.a)};for(let i=h-1;i>=0;i--)passe(i,i+1);for(let i=h+1;i<Z.length;i++)passe(i,i-1)}
  // Zeitachse
  const t=[];let c=0;const marken=[];F.k.forEach((k,i)=>{const start=c;c+=i?k[1]:0;t.push([c,c+k[2]]);const ph=(k[4]||{}).phase||"E";const vor=marken.at(-1);if(!(vor&&vor[2]==k[3]&&vor[1]==ph))marken.push([+start.toFixed(2),ph,k[3]]);c+=k[2]});
  const N=Math.ceil(c*FPS)+1;const roh=[];
  for(let f=0;f<N;f++){const s=Math.min(f/FPS,c-1e-6);let i=0;while(i<Z.length-1&&s>=t[i+1][0])i++;let u=0,j=i;if(s>t[i][1]&&i<Z.length-1){j=i+1;u=(s-t[i][1])/(t[j][0]-t[i][1])}
    const a=Z[i],b=Z[j];const e0=F.k[i][2]>0||i==0,e1=F.k[j][2]>0||j==Z.length-1;let e=u;const sm=u*u*(3-2*u);if(e0&&e1)e=gl(u,sm,.85);else if(e0)e=gl(u,u*u*(2-u),.8);else if(e1)e=gl(u,u*(1+u-u*u),.8);
    roh.push(misch(a,b,e,i,j))}
  glatt(roh);const aus=ausweichen(roh);
  return{name,N,dauer:c,marken,az:F.az,frames:aus,halt:t[h][0]+Math.min(.5,F.k[h][2]*.4),spin,Z}}
function misch(a,b,e){const z=new Zustand();for(let i=0;i<a.q.length;i++)z.q[i]=a.q[i].clone().slerp(b.q[i],e);
  // Wurzel zylindrisch
  const ra=Math.hypot(a.p.x,a.p.z),rb=Math.hypot(b.p.x,b.p.z);if(ra>.1&&rb>.1){const wa=Math.atan2(a.p.z,a.p.x),d=winkel(Math.atan2(b.p.z,b.p.x)-wa);if(Math.abs(d)<2.4){const w=wa+d*e,r=gl(ra,rb,e);z.p.set(r*Math.cos(w),0,r*Math.sin(w))}else z.p.lerpVectors(a.p,b.p,e)}else z.p.lerpVectors(a.p,b.p,e);z.p.y=gl(a.p.y,b.p.y,e);
  z.yaw=gl(a.yaw,b.yaw,e);z.pins={};
  for(const s of["aL","aR"]){const x=a.pins[s],y=b.pins[s];const S=s[1];if(x&&y&&(a==b||Math.abs((x.g-a.dy)-(y.g-b.dy))<.03&&(x.t??1)==(y.t??1))){z.pins[s]={g:gl(x.g,y.g,e),t:x.t??1,phi:x.phi+winkel(y.phi-x.phi)*e,tau:gl(x.tau,y.tau,e),hint:x.hint.map((v,i)=>gl(v,y.hint[i],e)),w:1};z["f"+S]=1}
    else{const fa=x?1:.12,fb=y?1:.12;z["f"+S]=x&&y?1-Math.sin(Math.PI*e)*.75:gl(fa,fb,e<.5?2*e*e:1-2*(1-e)*(1-e));
      // Hand weicht beim Umgreifen etwas aus
      if(x&&y)z["los"+S]=Math.sin(Math.PI*e)}}
  for(const s of["bL","bR"]){const x=a.pins[s],y=b.pins[s];if(!x?.fuss&&!y?.fuss)continue;const w=(p,z0)=>{const v=new T.Vector3(p.fuss[0],0,p.fuss[1]).applyQuaternion(ry(z0.yaw));return v};
    if(x?.fuss&&y?.fuss){const A=w(x,a),B=w(y,b);const d=A.distanceTo(B);const r=(p,z0)=>{const v=p.richt||[...new T.Vector3(0,0,1).applyQuaternion(z0.q[0]).toArray()];return new T.Vector3(...v).applyQuaternion(ry(z0.yaw)).setY(0).normalize()};const ri=r(x,a).lerp(r(y,b),e).normalize();
      z.pins[s]={welt:A.clone().lerp(B,e),heb:gl(x.heb||0,y.heb||0,e)+(d>.04?Math.sin(Math.PI*e)*22:0),hoch:d>.04?Math.sin(Math.PI*e)*Math.min(.09,.03+d*.12):0,richt:ri,w:1}}}
  const A=a.an,B=b.an;if(A&&B&&A.typ==B.typ&&A.s==B.s)z.an={...A,h:gl(A.h,B.h,e),x:gl(A.x,B.x,e),z:gl(A.z,B.z,e),t:gl(A.t??.45,B.t??.45,e)};
  return z}
function glatt(r){const sig=.085*FPS,R=Math.ceil(sig*2.5);const w=[...Array(2*R+1)].map((_,i)=>Math.exp(-((i-R)**2)/(2*sig*sig)));const alt=r.map(z=>z.q.map(q=>q.clone())),ap=r.map(z=>z.p.clone()),ay=r.map(z=>z.yaw);
  r.forEach((z,f)=>{let s=0,y=0;const p=new T.Vector3();for(let k=-R;k<=R;k++){const g=Math.min(r.length-1,Math.max(0,f+k)),x=w[k+R];s+=x;y+=ay[g]*x;p.addScaledVector(ap[g],x)}z.p.copy(p.divideScalar(s));z.yaw=y/s;
    for(let i=0;i<z.q.length;i++){let a=0,b=0,c=0,d=0;const q0=alt[f][i];for(let k=-R;k<=R;k++){const q=alt[Math.min(r.length-1,Math.max(0,f+k))][i],x=w[k+R]*(q.dot(q0)<0?-1:1);a+=q.x*x;b+=q.y*x;c+=q.z*x;d+=q.w*x}z.q[i].set(a,b,c,d).normalize()}})}
import {anker} from "./loeser.mjs";
function fest(z){if(z.an){const p=anker(z);z.p.x+=z.an.x-p.x;z.p.y+=z.an.h-p.y;z.p.z+=z.an.z-p.z}
  const m=ry(z.yaw),mi=m.clone().invert();
  for(const s of["bL","bR"]){const p=z.pins[s];if(!p)continue;const v=p.welt.clone().applyQuaternion(mi),ri=p.richt.clone().applyQuaternion(mi);const heb=p.heb*rad;fussIK(z,s[1],[v.x,.075+Math.sin(heb)*.13+p.hoch,v.z],{boden:1,heb:p.heb,richt:ri.toArray()})}
  for(const s of["aL","aR"]){const p=z.pins[s];if(p)griff(z,s[1],p);else finger(z,s[1],z["f"+s[1]]??.12)}
  return z}
/* Zwischenbilder: Hüfte und freie Gliedmaßen weichen der Stange aus */
const NP=10,GEW=[1,1,1,1,1,1,.5,.5,.5,.5];
function mitP(z,p){const k=kopieR(z);k.p.x+=p[0]*.03;k.p.z+=p[1]*.03;if(k.an){k.an.x+=p[0]*.03;k.an.z+=p[1]*.03}
  const w=k.welt().wq;const rot=(n,a,b)=>{if(!a&&!b)return;const i=NR[n],P0=w[i].clone().multiply(k.q[i].clone().invert());const D=Q().setFromEuler(new T.Euler(a*.12,0,b*.12));k.q[i]=P0.clone().invert().multiply(D).multiply(P0).multiply(k.q[i])};
  if(!k.pins.bL)rot("upperleg01.L",p[2],p[3]);if(!k.pins.bR)rot("upperleg01.R",p[4],p[5]);if(!k.pins.aL)rot("upperarm01.L",p[6],p[7]);if(!k.pins.aR)rot("upperarm01.R",p[8],p[9]);return fest(k)}
function kopieR(z){const k=z.kopie();k.yaw=z.yaw;k.an=z.an?{...z.an}:null;k.pins={...z.pins};for(const s of["fL","fR"])k[s]=z[s];return k}
const wert=(z,p,v)=>{const k=mitP(z,p),c=pruefe(k);let s=c.summe*220;for(const[n,t]of Object.entries(c.tief)){if(/^hand/.test(n))continue;const e=Math.max(0,t-8)/6;s+=Math.min(e*e,9)}for(let i=0;i<NP;i++)s+=p[i]*p[i]*.1*GEW[i]+(p[i]-v[i])**2*.35*GEW[i];return s};
function ausweichen(roh){const S=3,n=roh.length,par=[];let p=new Array(NP).fill(0);
  for(let f=0;f<n+S-1;f+=S){const z=roh[Math.min(f,n-1)],v=p.slice();const null0=new Array(NP).fill(0);let b=wert(z,p,v);const a=wert(z,null0,v);if(a<=b){b=a;p=null0}
    if(b>.4){const s=p.map(()=>.7);for(let r=0;r<5;r++){const b0=b;for(let i=0;i<NP;i++){if(i>1&&z.pins[["bL","bR","aL","aR"][(i-2)>>1]])continue;for(const d of[s[i],-s[i]]){const y=p.slice();y[i]+=d;const k=wert(z,y,v);if(k<b-1e-3){b=k;p=y;s[i]*=1.5;break}else if(d<0)s[i]*=.5}}if(b0-b<.05&&r>1)break}}
    par.push(p.slice())}
  const an=f=>{const u=f/S,i=Math.floor(u),t=u-i,A=par[Math.min(i,par.length-1)],B=par[Math.min(i+1,par.length-1)];return A.map((x,k)=>x+(B[k]-x)*t)};const L=roh.map((_,f)=>an(f));const sg=1.6,R=4;
  const gut=roh.map((z,f)=>{const q=new Array(NP).fill(0);let sw=0;for(let k=-R;k<=R;k++){const w=Math.exp(-k*k/(2*sg*sg));sw+=w;const l=L[Math.min(n-1,Math.max(0,f+k))];for(let i=0;i<NP;i++)q[i]+=l[i]*w}return q.map(x=>x/sw)});let fertig=roh.map((z,f)=>mitP(z,gut[f]));
  // nie durch den Boden
  for(let g=0;g<2;g++){const tief=fertig.map(z=>Math.max(0,-pruefe(z).boden/1000-.006));if(Math.max(...tief)<.004)break;const W=5,mx=tief.map((_,f)=>Math.max(...tief.slice(Math.max(0,f-W),f+W+1)));fertig=roh.map((z,f)=>{let a=0,b=0;for(let k=-W;k<=W;k++){const w=Math.exp(-k*k/12);a+=w*mx[Math.min(n-1,Math.max(0,f+k))];b+=w}z.p.y+=a/b;if(z.an)z.an.h+=a/b;return mitP(z,gut[f])})}
  return fertig}
if(process.argv[1].endsWith("backen.mjs")){
  const {Worker,isMainThread,parentPort,workerData}=await import("worker_threads");
  const namen=Object.keys(FIGUR);const erg={};
  await Promise.all([0,1,2,3].map(i=>new Promise((ok,no)=>{const w=new Worker(new URL("./backw.mjs",import.meta.url),{workerData:namen.filter((_,k)=>k%4==i)});w.on("message",r=>{erg[r.name]=r});w.on("error",no);w.on("exit",ok)})));
  const kn=K.knochen.map((b,i)=>i).filter(i=>!/finger|zopf/.test(K.knochen[i].n));const blob=[];let off=0;const inh={};
  for(const n of namen){const r=erg[n];const a=new Int16Array(r.N*(5+kn.length*3));let k=0;for(const f of r.frames){a[k++]=f.p[0]*8000;a[k++]=f.p[1]*8000;a[k++]=f.p[2]*8000;a[k++]=Math.round(f.yaw*1000);a[k++]=Math.round(f.fL*100)*256+Math.round(f.fR*100);for(const i of kn){let q=f.q[i];if(q[3]<0)q=q.map(x=>-x);a[k++]=Math.round(q[0]*32767);a[k++]=Math.round(q[1]*32767);a[k++]=Math.round(q[2]*32767)}}
    inh[n]={o:off,n:r.N,d:+r.dauer.toFixed(2),az:r.az,h:+r.halt.toFixed(2),m:r.marken,s:r.spin?1:0};blob.push(Buffer.from(a.buffer));off+=a.byteLength;if(r.tief)console.log(n.padEnd(20),r.dauer.toFixed(1)+"s",r.tief)}
  let kopf=Buffer.from(JSON.stringify({fps:FPS,knochen:kn.map(i=>K.knochen[i].n),figuren:inh}));kopf=Buffer.concat([kopf,Buffer.alloc((4-kopf.length%4)%4,32)]);const l=Buffer.alloc(4);l.writeUInt32LE(kopf.length);fs.writeFileSync("modell/aus/bewegung.bin",Buffer.concat([l,kopf,...blob]));console.log("Größe",off);
}
