import * as F from "./figur3d.js";
const {THREE}=F;
window.THREE=THREE;
window.start=async(w,h)=>{
  const c=document.createElement("canvas");document.body.append(c);const r=F.baueRenderer(c,{bewahren:true});r.setPixelRatio(1);r.setSize(w,h,false);
  const k=F.leseKoerper(await (await fetch("aus/koerper.bin")).arrayBuffer());const t=await F.ladeTexturen("aus/tex/");
  const s=F.baueBuehne(r,false);const f=F.baueFigur(k,t);s.add(f.gruppe);
  window.L={r,s,f,k,c};
};
window.bild=(o={})=>{const{r,s,f,c}=L;const cam=new THREE.PerspectiveCamera(o.fov||28,c.width/c.height,.1,30);const a=(o.az||0)*Math.PI/180,e=(o.el||6)*Math.PI/180,d=o.d||4.6,z=o.z||[0,1,0];
  cam.position.set(z[0]+Math.sin(a)*Math.cos(e)*d,z[1]+Math.sin(e)*d,z[2]+Math.cos(a)*Math.cos(e)*d);cam.lookAt(...z);
  if(o.q){for(const b of f.bones)b.quaternion.identity();for(const[n,q]of Object.entries(o.q))f.B(n).quaternion.set(...q);f.bones[0].position.set(...o.p);}
  f.gruppe.rotation.y=(o.yaw||0);
  r.render(s,cam);return c.toDataURL("image/jpeg",.9);};
