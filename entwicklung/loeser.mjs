// Rechnet aus einer Posenbeschreibung (Richtungen, Griffe, Kontaktpunkte) die Knochendrehungen aus
import * as T from "three"; import fs from "fs"; import {leseKoerper} from "./src/lesen.mjs";
const V=(a,b,c)=>a&&a.isVector3?a.clone():Array.isArray(a)?new T.Vector3(...a):new T.Vector3(a,b,c); const Q=()=>new T.Quaternion();
const buf=fs.readFileSync(new URL("./modell/aus/koerper.bin",import.meta.url)); export const K=leseKoerper(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length));
export const NR=Object.fromEntries(K.knochen.map((b,i)=>[b.n,i])); const PAR=K.knochen.map(b=>b.p?NR[b.p]:-1); const H=K.knochen.map(b=>V(b.h)), TL=K.knochen.map(b=>V(b.t));
const h=n=>H[NR[n]]; export const R=.0225;
const basis=(d,f)=>{const y=d.clone().normalize(),z=f.clone().addScaledVector(y,-f.dot(y)).normalize(),x=y.clone().cross(z);return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))};
const dreh=(d0,f0,d,f)=>basis(d,f).multiply(basis(d0,f0).invert());
const perp=(v,d)=>v.clone().addScaledVector(d,-v.dot(d)).normalize();
const st=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const REST={};
for(const s of ["L","R"]){const S="."+s;
  const hip=h("upperleg01"+S),kn=h("lowerleg01"+S),an=h("foot"+S),to=h("toes"+S);
  const d=kn.clone().sub(hip).normalize(),sd=an.clone().sub(kn).normalize();
  const sh=h("upperarm01"+S),el=h("lowerarm01"+S),wr=h("wrist"+S);const u=el.clone().sub(sh).normalize(),w=wr.clone().sub(el).normalize();
  const F=h("finger3-1"+S).clone().sub(wr).normalize(),Tq=perp(h("finger2-1"+S).clone().sub(h("finger5-1"+S)),F);let N=F.clone().cross(Tq).normalize();const curl=TL[NR["finger3-3"+S]].clone().sub(h("finger3-1"+S));if(curl.dot(N)<0)N.negate();
  let bi=w.clone().addScaledVector(u,-w.dot(u));const bend=Math.asin(bi.length())*57.3;bi.normalize();
  REST[s]={hip,kn,an,to,d,sd,Lt:kn.distanceTo(hip),Ls:an.distanceTo(kn),fd:perp(V(0,0,1),d),fs:perp(V(0,0,1),sd),sh,el,wr,u,w,Lu:el.distanceTo(sh),Lf:wr.distanceTo(el),F,T:Tq,N,chir:Math.sign(Tq.clone().cross(N).dot(F)),bu:bi.clone(),bw:perp(bi,w),bend,foot:to.clone().sub(an).normalize()};
}
export {REST};
const SPV=[["spine05",.12],["spine04",.2],["spine03",.26],["spine02",.27],["spine01",.15]],HAL=[["neck01",.25],["neck02",.2],["neck03",.2],["head",.35]];
const eul=(f,s,t)=>Q().setFromEuler(new T.Euler(f*Math.PI/180,t*Math.PI/180,-s*Math.PI/180,"YXZ")); // f vor, s zur linken Seite(+x), t dreht nach links
const swingTwist=(q,ax)=>{const p=ax.clone().multiplyScalar(V(q.x,q.y,q.z).dot(ax));const t=new T.Quaternion(p.x,p.y,p.z,q.w).normalize();if(!isFinite(t.w)||t.length()<.5)return[q.clone(),Q()];return[q.clone().multiply(t.clone().invert()),t]};
const pt=(q,k)=>Q().slerp(q,k);

/* Zustand: loc[] lokale Quaternionen, root Position. welt() liefert Weltdrehung/-position */
export class Zustand{
  constructor(){this.q=K.knochen.map(()=>Q());this.p=H[0].clone()}
  kopie(){const z=new Zustand();z.q=this.q.map(q=>q.clone());z.p=this.p.clone();return z}
  welt(){const wq=[],wp=[];for(let i=0;i<PAR.length;i++){const p=PAR[i];if(p<0){wq.push(this.q[i].clone());wp.push(this.p.clone())}else{wq.push(wq[p].clone().multiply(this.q[i]));wp.push(H[i].clone().sub(H[p]).applyQuaternion(wq[p]).add(wp[p]))}}return{wq,wp}}
  set(n,q){this.q[NR[n]].copy(q)}
}
const wOf=(z,n)=>{let i=NR[n],c=[];while(i>=0){c.unshift(i);i=PAR[i]}let q=Q(),p=null;c.forEach((k,j)=>{p=j?H[k].clone().sub(H[c[j-1]]).applyQuaternion(q).add(p):z.p.clone();q=q.clone().multiply(z.q[k])});return{q,p}};

/* Bein: Oberschenkel- und Unterschenkelrichtung in Weltkoordinaten */
export function bein(z,s,d,sd,o={}){
  const r=REST[s],S="."+s;d=V(d).normalize();sd=V(sd||d).normalize();const pe=wOf(z,"root");
  const down=V(0,-1,0).applyQuaternion(pe.q),fr=V(0,0,1).applyQuaternion(pe.q);
  const cos=Math.min(1,Math.max(-1,d.dot(sd))),sin=Math.sqrt(1-cos*cos);
  let hint=o.k?V(o.k):(()=>{const q=Q().setFromUnitVectors(down,d);let f=fr.clone().applyQuaternion(q);const out=(s=="L"?1:-1)*(o.aus??18)*Math.PI/180;return f.applyAxisAngle(d.clone().negate(),out)})();
  hint=perp(hint,d);let f=hint;if(sin>.04){const g=d.clone().multiplyScalar(cos).sub(sd).normalize();f=perp(hint.clone().lerp(g,st(.06,.3,sin)),d)}
  const Wt=dreh(r.d,r.fd,d,f);const fs=perp(f.clone().multiplyScalar(cos).addScaledVector(d,sin),sd);const Ws=dreh(r.sd,r.fs,sd,fs);
  const loc=pe.q.clone().invert().multiply(Wt);const [sw,tw]=swingTwist(loc,r.d);
  const pv=pt(sw,.12);z.set("pelvis"+S,pv);const base=pe.q.clone().multiply(pv);
  const w1=pe.q.clone().multiply(sw).multiply(pt(tw,.45));z.set("upperleg01"+S,base.clone().invert().multiply(w1));z.set("upperleg02"+S,w1.clone().invert().multiply(Wt));
  z.set("lowerleg01"+S,Wt.clone().invert().multiply(Ws));z.set("lowerleg02"+S,Q());
  const sp=o.sp??1;const ax=V(1,0,0);z.set("foot"+S,Q().setFromAxisAngle(ax,(sp*52)*Math.PI/180).multiply(Q().setFromAxisAngle(V(0,1,0),(o.fd||0)*Math.PI/180)));z.set("toes"+S,Q().setFromAxisAngle(ax,(o.zeh??sp*16)*Math.PI/180));
}
/* Bein mit Fuß an festem Punkt (Knöchel) */
export function fussIK(z,s,a,o={}){
  const r=REST[s];for(let i=0;i<2;i++){const hp=wOf(z,"upperleg01."+s).p,pe=wOf(z,"root").q;const k=o.knie?V(o.knie):V((s=="L"?.25:-.25),0,1).applyQuaternion(pe);
  const {d1,d2}=zwei(hp,V(a),r.Lt,r.Ls,k);bein(z,s,d1,d2,o)}
  if(o.boden){const w=wOf(z,"lowerleg02."+s).q;const v=perp(o.richt?V(o.richt):V(0,0,1).applyQuaternion(wOf(z,"root").q),V(0,1,0));const yaw=Math.atan2(v.x,v.z);const heb=(o.heb||0)*Math.PI/180;
    const f=Q().setFromAxisAngle(V(0,1,0),yaw).multiply(Q().setFromAxisAngle(V(1,0,0),heb));z.set("foot."+s,w.invert().multiply(f));z.set("toes."+s,Q().setFromAxisAngle(V(1,0,0),-heb*.95))}
}
export function zwei(a,t,l1,l2,hint){const v=t.clone().sub(a);let L=v.length();const u=v.clone().normalize();L=Math.min(L,(l1+l2)*.9995);L=Math.max(L,Math.abs(l1-l2)*1.02+.01);const c=(l1*l1+L*L-l2*l2)/(2*l1*L);const s=Math.sqrt(Math.max(0,1-c*c));const k=perp(hint,u);
  const d1=u.clone().multiplyScalar(c).addScaledVector(k,s);const e=a.clone().addScaledVector(d1,l1);return{d1,d2:a.clone().addScaledVector(u,L).sub(e).normalize(),fehl:Math.max(0,v.length()-(l1+l2))}}
/* Schultergürtel folgt dem Arm */
function schulter(z,s,u){const S="."+s;const c=wOf(z,"spine01").q;const l=u.clone().applyQuaternion(c.clone().invert());const q=Q().setFromUnitVectors(REST[s].u,l);const k=st(-.35,.95,l.y);z.set("clavicle"+S,pt(q,.04+.15*k));z.set("shoulder01"+S,pt(q,.12+.16*k))}
export function arm(z,s,u,w,o={}){
  const r=REST[s],S="."+s;u=V(u).normalize();w=V(w||u).normalize();schulter(z,s,u);const c=wOf(z,"shoulder01"+S).q,ch=wOf(z,"spine01").q;
  const cos=Math.min(1,Math.max(-1,u.dot(w))),sin=Math.sqrt(1-cos*cos);
  let hint=o.k?V(o.k):r.bu.clone().applyQuaternion(ch.clone().multiply(Q().setFromUnitVectors(r.u,u.clone().applyQuaternion(ch.clone().invert()))));hint=perp(hint,u);let b=hint;
  if(sin>.05){const g=w.clone().addScaledVector(u,-cos).normalize();b=perp(hint.clone().lerp(g,st(.08,.35,sin)),u)}
  const bw=perp(b.clone().multiplyScalar(cos).addScaledVector(u,-sin),w);
  const Wu=dreh(r.u,r.bu,u,b),Wf=dreh(r.w,r.bw,w,bw);
  const [sw,tw]=swingTwist(c.clone().invert().multiply(Wu),r.u);const w1=c.clone().multiply(sw).multiply(pt(tw,.4));
  z.set("upperarm01"+S,sw.clone().multiply(pt(tw,.4)));z.set("upperarm02"+S,w1.clone().invert().multiply(Wu));
  // Hand
  let Wh=o.hand?o.hand.clone():Wf.clone();const lh=Wf.clone().invert().multiply(Wh);const [hs,ht]=swingTwist(lh,r.w);
  z.set("lowerarm01"+S,Wu.clone().invert().multiply(Wf).multiply(pt(ht,.3)));z.set("lowerarm02"+S,pt(ht,.45));z.set("wrist"+S,Wf.clone().multiply(pt(ht,.75)).invert().multiply(Wh));
  if(!o.hand)z.set("wrist"+S,Q().setFromAxisAngle(r.T,(s=="L"?-1:1)*0));
  finger(z,s,o.faust??.12);
  return hs;
}
export function finger(z,s,k){const r=REST[s],S="."+s;const ax=r.F.clone().cross(r.N).normalize(); // Beugeachse: F -> N
  const g=[[62,66,42]];for(let i=2;i<=5;i++)for(let j=1;j<=3;j++){const a=(k<=.2?[10,14,8][j-1]*(k/.12)+(i-2)*2*(k/.12):g[0][j-1]*k+(j==1?(3-i)*2:0));z.set(`finger${i}-${j}${S}`,Q().setFromAxisAngle(ax,a*Math.PI/180))}
  // Daumen: gegenüber
  const a1=r.F.clone();z.set("finger1-1"+S,Q().setFromAxisAngle(a1,(r.chir)*k*-38*Math.PI/180).multiply(Q().setFromAxisAngle(ax,k*12*Math.PI/180)));
  const d=TL[NR["finger1-3"+S]].clone().sub(h("finger1-2"+S)).normalize();const ax2=d.clone().cross(r.N.clone().multiplyScalar(.6).addScaledVector(r.T,-.8)).normalize();
  z.set("finger1-2"+S,Q().setFromAxisAngle(ax2,k*30*Math.PI/180));z.set("finger1-3"+S,Q().setFromAxisAngle(ax2,k*38*Math.PI/180));
}
/* Griff an der Stange: Höhe g, Daumen t(+1 oben), Winkel phi um die Stange, Schräge tau */
export function handZiel(s,g){const n=V(Math.cos(g.phi),0,Math.sin(g.phi));const N=n.clone().negate();let Tt=V(0,g.t,0);Tt.applyAxisAngle(N,g.tau);const F=Tt.clone().cross(N).multiplyScalar(REST[s].chir).normalize();
  const r=REST[s];const hand=dreh(r.F,r.N,F,N);const mitte=V(0,g.g,0);const wr=mitte.clone().addScaledVector(n,R+.016).addScaledVector(F,-.082);return{wr,hand,F,N}}
export function griff(z,s,g,o={}){
  const r=REST[s];let best=null;const ch=wOf(z,"spine01").q;
  const mitte=[["spine03",.125,.02],["spine02",.125,.03],["spine01",.125,.0],["neck03",.075,0],["head",.105,.03]].map(([n,r,v])=>{const w=wOf(z,n);return[w.p.clone().add(V(0,.05,v).applyQuaternion(w.q)),r]});
  // Ellbogenlage: möglichst außen/unten, aber nie durch den Oberkörper
  const ellbogen=(sh,wr)=>{if(g.e)return V(g.e);const u=wr.clone().sub(sh).normalize();const wunsch=V(s=="L"?.8:-.8,-.5,.12).applyQuaternion(ch);let best=null;const p0=perp(wunsch,u);
    for(let i=-7;i<=8;i++){const h2=p0.clone().applyAxisAngle(u,i*Math.PI/8);const {d1,d2}=zwei(sh,wr,r.Lu,r.Lf,h2);const e=sh.clone().addScaledVector(d1,r.Lu);let c=(1-h2.dot(p0))*.6;
      for(const q of[sh.clone().lerp(e,.7),e,e.clone().addScaledVector(d2,r.Lf*.35),e.clone().addScaledVector(d2,r.Lf*.7)])for(const[m,rr]of mitte){const x=rr+.047-q.distanceTo(m);if(x>0)c+=x*x*1500}
      const el=d1.dot(V(0,0,-1).applyQuaternion(ch));if(el>.55)c+=(el-.55)*3;
      if(!best||c<best.c)best={c,h2}}return best.h2};
  let hint=g.hint?V(...g.hint).applyQuaternion(wOf(z,"root").q):null;
  const fertig=(phi,tau,z)=>{const gg={g:g.g,t:g.t??1,phi,tau};const Z=handZiel(s,gg);for(let i=0;i<4;i++){const sh=wOf(z,"upperarm01."+s).p;if(!hint)hint=ellbogen(sh,Z.wr);const {d1,d2,fehl}=zwei(sh,Z.wr,r.Lu,r.Lf,hint);arm(z,s,d1,d2,{hand:Z.hand,faust:g.auf?.45:1});Z.fehl=fehl}return Z};
  if(g.phi==null){const sh0=wOf(z,"upperarm01."+s).p;const dir=V(0,g.g,0).sub(sh0).normalize();const zz=z;const sq=["clavicle","shoulder01"].map(n=>zz.q[NR[n+"."+s]].clone());schulter(zz,s,dir);const sh=wOf(zz,"upperarm01."+s).p;hint=ellbogen(sh,V(0,g.g,0));
    for(let a=0;a<360;a+=6)for(let ta=-50;ta<=50;ta+=10){const Z=handZiel(s,{g:g.g,t:g.t??1,phi:a*Math.PI/180,tau:ta*Math.PI/180});const {d2,fehl}=zwei(sh,Z.wr,r.Lu,r.Lf,hint);const wa=Math.acos(Math.max(-1,Math.min(1,d2.dot(Z.F))));
      const el=sh.clone();const c=wa*wa*2.2+.25*(ta*Math.PI/180)**2+fehl*60+(g.phi0!=null?.8*(1-Math.cos(a*Math.PI/180-g.phi0)):0);if(!best||c<best.c)best={c,phi:a*Math.PI/180,tau:ta*Math.PI/180}}
    g={...g,phi:best.phi,tau:best.tau}}
  const Z=fertig(g.phi,g.tau??0,z);return{...g,hint:hint.clone().applyQuaternion(wOf(z,"root").q.invert()).toArray(),fehl:Z.fehl}
}
const AN={knie(z,s,o){const w=z.welt();const k=w.wp[NR["lowerleg01."+s]],hp=w.wp[NR["upperleg01."+s]],f=w.wp[NR["foot."+s]];const c=hp.clone().sub(k).normalize().add(f.clone().sub(k).normalize());const cl=c.length();c.normalize();return k.addScaledVector(c,(o.tief??.062)+R)},
  schenkel(z,s,o){const w=z.welt();const m=(q)=>w.wp[NR["upperleg01."+q]].clone().lerp(w.wp[NR["lowerleg01."+q]],o.t??.45);return m("L").lerp(m("R"),o.m??.5)},
  punkt(z,s,o){const w=wOf(z,o.b);return V(o.off||[0,0,0]).sub(H[NR[o.b]]).applyQuaternion(w.q).add(w.p)}};
/* ganze Pose lösen */
export function loese(P){
  const z=new Zustand();const up=V(P.up||[0,1,0]).normalize(),vor=perp(V(P.vor||[0,0,1]),up);
  z.q[0]=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(up.clone().cross(vor),up,vor));z.p.set(0,0,0);
  const sp=P.sp||[0,0,0],ko=P.kopf||[0,0,0];SPV.forEach(([n,k])=>z.set(n,eul(sp[0]*k,sp[1]*k,sp[2]*k)));HAL.forEach(([n,k])=>z.set(n,eul(ko[0]*k,ko[1]*k,ko[2]*k)));
  const beine=()=>{for(const s of["L","R"]){const b=P["b"+s]||{};if(b.fuss){const heb=(b.heb||0)*Math.PI/180;const a=[b.fuss[0],.075+Math.sin(heb)*.13,b.fuss[1]];fussIK(z,s,a,{boden:1,...b})}else if(b.an)fussIK(z,s,b.an,b);else bein(z,s,b.o||[0,-1,0],b.u,b)}};
  if(P.pos)z.p.set(...P.pos);beine();
  if(P.an){for(let i=0;i<2;i++){const a=P.an;const p=AN[a.typ](z,a.s,a);z.p.x+=(a.x||0)-p.x;z.p.z+=(a.z||0)-p.z;z.p.y+=a.h-p.y;beine()}}
  const pins={};for(const s of["L","R"]){const a=P["a"+s]||{};if(a.g!=null)pins["a"+s]=griff(z,s,a);else{let hand;if(a.hand){const r=REST[s];hand=dreh(r.F,r.N,V(a.hand[0]),V(a.hand[1]))}
    if(a.zu){for(let i=0;i<3;i++){const sh=wOf(z,"upperarm01."+s).p;const t=typeof a.zu=="function"?a.zu(z):V(a.zu);const {d1,d2}=zwei(sh,t,REST[s].Lu,REST[s].Lf,V(a.e||[0,-1,-.3]));arm(z,s,d1,d2,{...a,hand})}}
    else arm(z,s,a.o||[(s=="L"?.35:-.35),-1,.05],a.u,{...a,hand})}
    const b=P["b"+s];if(b&&(b.fuss||b.an))pins["b"+s]=b}
  z.pins=pins;z.P=P;return z;
}
export const weltpunkt=(z,b,off)=>AN.punkt(z,"",{b,off});
/* Haut für Prüfung */
const pb=fs.readFileSync(new URL("./modell/pruef/koerper.bin",import.meta.url));const HAUT=leseKoerper(pb.buffer.slice(pb.byteOffset,pb.byteOffset+pb.length)).netze.filter(m=>["Koerper","Shorts","Top"].includes(m.name));
const NAME=K.knochen.map(b=>b.n.replace(/finger.*\./,"hand.").replace("wrist","hand"));const NV=HAUT.reduce((a,m)=>a+m.n,0),XX=new Float32Array(NV),YY=new Float32Array(NV),ZZ=new Float32Array(NV),BB=new Uint8Array(NV);
/* Eindringtiefe: Hautpunkte in der Stange, dazu Abschnitte, in denen die Stangenachse im Körper verläuft (bis zur nächsten Außenseite) */
export function pruefe(z){const {wq,wp}=z.welt();const M=wq.map((q,i)=>new T.Matrix4().makeRotationFromQuaternion(q).setPosition(wp[i].clone().sub(H[i].clone().applyQuaternion(q))).elements);
  const tief={},nah={};let boden=0,o=0;const schnitt=[];
  for(const m of HAUT){for(let i=0;i<m.n;i++){let x=0,y=0,zz=0;const a=m.P[i*3],b=m.P[i*3+1],c=m.P[i*3+2];let bi=0,bw=0;for(let k=0;k<4;k++){const w=m.W[i*4+k]/255;if(!w)continue;const j=m.J[i*4+k],e=M[j];if(w>bw){bw=w;bi=j}x+=w*(e[0]*a+e[4]*b+e[8]*c+e[12]);y+=w*(e[1]*a+e[5]*b+e[9]*c+e[13]);zz+=w*(e[2]*a+e[6]*b+e[10]*c+e[14])}
      const v=o+i;XX[v]=x;YY[v]=y;ZZ[v]=zz;BB[v]=bi;const r2=x*x+zz*zz;if(y<boden)boden=y;if(r2<.02){const d=Math.sqrt(r2)-R,n=NAME[bi];if(!(nah[n]<d))nah[n]=d;if(d<-.004)tief[n]=Math.max(tief[n]||0,-d)}}
    const I=m.name=="Koerper"?m.I:[];for(let t=0;t<I.length;t+=3){const a=o+I[t],b=o+I[t+1],c=o+I[t+2];const ax=XX[a],bx=XX[b],cx=XX[c];if((ax>0&&bx>0&&cx>0)||(ax<0&&bx<0&&cx<0))continue;const az=ZZ[a],bz=ZZ[b],cz=ZZ[c];if((az>0&&bz>0&&cz>0)||(az<0&&bz<0&&cz<0))continue;
      const u=bx*cz-cx*bz,v=cx*az-ax*cz,w=ax*bz-bx*az,s=u+v+w;if(Math.abs(s)<1e-12)continue;if(s>0?(u<0||v<0||w<0):(u>0||v>0||w>0))continue;schnitt.push([(u*YY[a]+v*YY[b]+w*YY[c])/s,s>0?1:-1])}
    o+=m.n}
  let summe=0;const abschnitt=[];if(schnitt.length>1){schnitt.sort((a,b)=>a[0]-b[0]);
    // s>0: Fläche zeigt nach unten (Eintritt von unten)
    let w=0,y0=0;const auf=schnitt[0][1];for(const[y,s]of schnitt){const v=w;w+=s*auf;if(v<=0&&w>0)y0=y;if(v>0&&w<=0&&y-y0>.004)abschnitt.push([y0,y])}
    for(const[a,b]of abschnitt){const n=Math.max(1,Math.round((b-a)/.025));for(let k=0;k<n;k++){const y=a+(b-a)*(k+.5)/n;let d=1,bi=0;for(let v=0;v<NV;v++){if(Math.abs(YY[v]-y)>.014)continue;const r=XX[v]*XX[v]+ZZ[v]*ZZ[v];if(r<d){d=r;bi=BB[v]}}d=Math.min(Math.sqrt(d),(b-y),(y-a)+0)+R;const na=NAME[bi];tief[na]=Math.max(tief[na]||0,d);if(!/hand/.test(na))summe+=d}}}
  return{tief:Object.fromEntries(Object.entries(tief).map(([k,v])=>[k,+(v*1000).toFixed(1)]).sort((a,b)=>b[1]-a[1])),nah,summe,abschnitt,boden:+(boden*1000).toFixed(0)}}
export const anker=z=>AN[z.an.typ](z,z.an.s,z.an);
