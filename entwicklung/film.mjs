// node film.mjs name[,name] anzahl spalten ausgabe [az]
import {labor} from "./labor.mjs";import {backe,FPS} from "./backen.mjs";import {K} from "./loeser.mjs";import {execFileSync} from "child_process";import fs from "fs";
const [,,ns,anz,sp,out,az]=process.argv;const l=await labor(280,300);const L=[];
for(const n of ns.split(",")){const r=backe(n);for(let i=0;i<+anz;i++){const f=Math.round(i/(+anz-1)*(r.N-1));const z=r.frames[f];const q=Object.fromEntries(K.knochen.map((b,i)=>[b.n,z.q[i].toArray()]));const g=`bild/_${process.pid}_${L.length}.jpg`;await l.bild({q,p:z.p.toArray(),yaw:z.yaw,az:az?+az:r.az,el:5,d:5.2,z:[0,1.1,0],fov:30},g);L.push(g)}}
await l.zu();fs.writeFileSync(`bild/_l${process.pid}.txt`,L.map(f=>`file '${process.cwd()}/${f}'`).join("\n"));
execFileSync("ffmpeg",["-loglevel","error","-y","-f","concat","-safe","0","-i",`bild/_l${process.pid}.txt`,"-vf",`tile=${sp}x${Math.ceil(L.length/sp)}`,"-frames:v","1",out]);
