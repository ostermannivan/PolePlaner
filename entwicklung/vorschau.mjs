// Vorschaubilder: node vorschau.mjs  → figuren3d/bilder/*.webp
import {createRequire} from "module";import http from "http";import fs from "fs";import path from "path";
const {chromium}=createRequire(process.env.PLAYWRIGHT_ORT||"/opt/node-tools/node_modules/")("playwright");
const Z=path.resolve(process.argv[2]);const nur=process.argv[3]?.split(",");
const s=http.createServer((q,r)=>{if(q.url=="/"){r.setHeader("content-type","text/html");return r.end("<style>body{margin:0}.f3-buehne{width:480px;height:600px}canvas{width:100%;height:100%}</style><div id=b></div>")}fs.readFile(Z+q.url,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader("content-type",q.url.endsWith("js")?"text/javascript":q.url.endsWith("webp")?"image/webp":"application/octet-stream");r.end(d)})}).listen(0);
const b=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});const p=await b.newPage({viewport:{width:480,height:800}});p.on("pageerror",e=>console.log(e.message));await p.goto("http://localhost:"+s.address().port+"/");
const namen=nur||await p.evaluate(async()=>{window.m=await import("/figur3d.js");return m.liste()});
for(const n of namen){const d=await p.evaluate(async n=>{window.m??=await import("/figur3d.js");const s=await m.zeige(document.getElementById("b"),n,{ruhig:true,standbild:true});s.standbild();const u=s.canvas.toDataURL("image/webp",.86);return u},n);fs.writeFileSync(`${Z}/bilder/${n}.webp`,Buffer.from(d.split(",")[1],"base64"))}
await b.close();s.close();console.log(namen.length);
