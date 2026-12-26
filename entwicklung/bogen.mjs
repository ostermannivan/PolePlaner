import {labor} from "./labor.mjs"; import {loese,pruefe,K} from "./loeser.mjs"; import {POSE} from "./posen.mjs"; import {execFileSync} from "child_process"; import fs from "fs";
const FEIN=fs.existsSync("fein.json")?JSON.parse(fs.readFileSync("fein.json")):{};
const w=process.argv[2]?.split(",").filter(Boolean); const az=(process.argv[3]||"0,90").split(",").map(Number); const sp=+(process.argv[4]||8);
const l=await labor(330,430); const ns=(w&&w.length?w:Object.keys(POSE)); let fs2=[];
for(const n of ns){const z=loese(FEIN[n]||POSE[n]);const c=pruefe(z);const q=Object.fromEntries(K.knochen.map((b,i)=>[b.n,z.q[i].toArray()]));
 const gr=Object.entries(z.pins).map(([k,g])=>k+(g.fehl>.005?" FEHLT "+(g.fehl*100).toFixed(0)+"cm":"")).join(" ");
 const t=Object.entries(c.tief).filter(e=>!e[0].startsWith("hand")&&!e[0].startsWith("finger")&&e[1]>8).slice(0,6).map(e=>e.join(":")).join(" ");console.log(n.padEnd(14),"Boden",c.boden,"|",gr,"|",t);
 for(const a of az){const f=`bild/_${n}_${a}.jpg`;await l.bild({q,p:z.p.toArray(),az:a,el:5,d:5,z:[0,1.15,0],fov:28},f);fs2.push(f)}}
await l.zu(); fs.writeFileSync("bild/_l.txt",fs2.map(f=>`file '${process.cwd()}/${f}'`).join("\n"));
const rows=Math.ceil(fs2.length/sp);execFileSync("ffmpeg",["-loglevel","error","-y","-f","concat","-safe","0","-i","bild/_l.txt","-vf",`tile=${sp}x${rows}`,"-frames:v","1",process.argv[5]||"bild/bogen.jpg"]);
