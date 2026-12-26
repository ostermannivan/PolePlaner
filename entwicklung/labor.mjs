import {createRequire} from "module";import http from "http";import fs from "fs";import path from "path";
const require=createRequire("/opt/node-tools/node_modules/");const {chromium}=require("playwright");
const W=path.resolve(path.dirname(new URL(import.meta.url).pathname));
import esbuild from "esbuild";
export async function labor(w=420,h=560){
  await esbuild.build({entryPoints:[W+"/src/labor.js"],bundle:true,outfile:W+"/modell/labor.js",logLevel:"error"});
  const s=http.createServer((q,r)=>{const f=W+"/modell"+decodeURIComponent(q.url.split("?")[0]);if(q.url=="/"){r.setHeader("content-type","text/html");return r.end("<body style='margin:0'><script src=labor.js></script>")}
    fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader("content-type",f.endsWith(".js")?"text/javascript":f.endsWith("png")?"image/png":"application/octet-stream");r.end(d)})}).listen(0);
  const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
  const p=await b.newPage();p.on("console",m=>m.type()=="error"&&console.log(m.text()));p.on("pageerror",e=>console.log("ERR",e.message));
  await p.goto("http://localhost:"+s.address().port+"/");await p.evaluate(([w,h])=>start(w,h),[w,h]);
  return {p,bild:async(o,f)=>{const d=await p.evaluate(o=>bild(o),o);const b=Buffer.from(d.split(",")[1],"base64");if(f)fs.writeFileSync(f,b);return b},zu:async()=>{await b.close();s.close()}};
}
