// Feinschliff: verschiebt/dreht die Pose minimal, bis nichts mehr in der Stange steckt und die Kontaktpunkte anliegen
import {loese,pruefe} from "./loeser.mjs"; import {POSE} from "./posen.mjs"; import fs from "fs"; import * as T from "three";
const v3=a=>new T.Vector3(...a).normalize();
const kipp=(a,x,y)=>{const d=v3(a),h=Math.abs(d.y)<.8?new T.Vector3(0,1,0):new T.Vector3(0,0,1);const e=d.clone().cross(h).normalize(),f=d.clone().cross(e);return d.addScaledVector(e,x).addScaledVector(f,y).normalize().toArray()};
export function wende(P,x){const p=structuredClone(P);let i=0;const n=()=>x[i++]||0;
  const a=n(),b=n(),c=n();if(p.an){p.an.x=(p.an.x||0)+a*.03;p.an.z=(p.an.z||0)+b*.03;p.an.h+=c*.02}else{p.pos[0]+=a*.03;p.pos[2]+=b*.03;p.pos[1]+=c*.02}
  p.up=kipp(p.up,n()*.12,n()*.12);p.vor=kipp(p.vor,n()*.12,0);
  for(const s of["bL","bR"]){const l=p[s];if(l?.o){l.o=kipp(l.o,n()*.12,n()*.12);if(l.u){l.u=kipp(l.u,n()*.12,n()*.12)}}else if(l?.an){l.an=[l.an[0]+n()*.03,l.an[1]+n()*.02,l.an[2]+n()*.03];n()}else{n();n();n();n()}}
  for(const s of["aL","aR"]){const l=p[s];if(l?.o){const q=[n()*.15,n()*.15];l.o=kipp(l.o,...q);if(l.u)l.u=kipp(l.u,...q)}else{n();n()}}
  return p}
const kontakt=(P,c)=>(P.kon||"").split(" ").filter(Boolean).map(g=>Math.min(...g.split("|").map(n=>c.nah[n]??1)));
export function kosten(P,x){const p=wende(P,x);const z=loese(p);const c=pruefe(z);let k=0;for(const[n,t]of Object.entries(c.tief)){if(/^(hand|finger)/.test(n))continue;const e=Math.max(0,t-4)/4;k+=e*e*(/head|spine|neck/.test(n)?1.5:1)}
  k+=c.summe*150;for(const d of kontakt(P,c)){const e=Math.max(0,d*1000-1)/6;k+=Math.min(e*e,400)}for(const[a,g]of Object.entries(z.pins))if(g.fehl)k+=(g.fehl*1000/6)**2;
  for(const a of x)k+=a*a*.12;return{k,c,z}}
export function optimiere(P){let x=new Array(18).fill(0),b=kosten(P,x).k,s=x.map(()=>.6);const b0=b;for(let r=0;r<(+process.env.RUNDEN||14);r++){for(let i=0;i<x.length;i++){for(const d of[s[i],-s[i]]){const y=x.slice();y[i]+=d;const k=kosten(P,y).k;if(k<b-1e-4){b=k;x=y;s[i]*=1.4;break}else if(d<0)s[i]*=.55}}if(b<.6)break}return{P:wende(P,x),b0,b,x}}
if(process.argv[1].endsWith("opt.mjs")){const f="fein.json";const F=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{};const w=process.argv[2]?.split(",").filter(Boolean);
  const {Worker,isMainThread,workerData,parentPort}=await import("worker_threads");
  const ns=(w?.length?w:Object.keys(POSE));const W=4;await Promise.all([...Array(W)].map((_,i)=>new Promise((r,j)=>{const wk=new Worker(new URL("./optw.mjs",import.meta.url),{workerData:ns.filter((_,k)=>k%W==i)});wk.on("message",([n,o])=>{F[n]=o.P;console.log(n.padEnd(14),o.b0.toFixed(1),"->",o.b.toFixed(2))});wk.on("error",j);wk.on("exit",r)})));
  fs.writeFileSync(f,JSON.stringify(F))}
