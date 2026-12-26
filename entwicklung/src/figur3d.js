/* PolePlaner – 3D-Figur: lädt das Modell, zeigt Posen und spielt Bewegungen ab */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export { THREE };
export const R_STANGE = 0.0225;

export { leseKoerper } from "./lesen.mjs";
/* Skelett: Ruhehaltung ohne Drehung, dadurch sind Knochendrehungen direkt Abweichungen von der Ruhehaltung */
export function baueFigur(k, tex){
  const bones = k.knochen.map(b => { const x = new THREE.Bone(); x.name = b.n; return x; });
  const nr = Object.fromEntries(k.knochen.map((b, i) => [b.n, i]));
  k.knochen.forEach((b, i) => { const p = b.p ? k.knochen[nr[b.p]] : null; const h = p ? p.h : [0, 0, 0];
    bones[i].position.set(b.h[0] - h[0], b.h[1] - h[1], b.h[2] - h[2]); if (p) bones[nr[b.p]].add(bones[i]); });
  const inv = k.knochen.map(b => new THREE.Matrix4().makeTranslation(-b.h[0], -b.h[1], -b.h[2]));
  const sk = new THREE.Skeleton(bones, inv);
  const g = new THREE.Group(); g.add(bones[0]);
  const M = {
    Koerper: new THREE.MeshPhysicalMaterial({map: tex.haut, roughness: .52, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(0xffb59a), clearcoat: .06, clearcoatRoughness: .5}),
    Top: new THREE.MeshPhysicalMaterial({color: 0xcf6f7c, roughness: .68, sheen: .6, sheenColor: new THREE.Color(0xffc9cf), side: THREE.DoubleSide}),
    Shorts: new THREE.MeshPhysicalMaterial({color: 0x2b292d, roughness: .62, sheen: .4, sheenColor: new THREE.Color(0x8a8590), side: THREE.DoubleSide}),
    Augen: new THREE.MeshStandardMaterial({map: tex.auge, roughness: .15}),
    Brauen: new THREE.MeshStandardMaterial({map: tex.braue, transparent: true, alphaTest: .15, side: THREE.DoubleSide, roughness: .9, depthWrite: false}),
    Wimpern: new THREE.MeshStandardMaterial({map: tex.wimper, transparent: true, alphaTest: .15, side: THREE.DoubleSide, roughness: .9, depthWrite: false}),
    Haare: new THREE.MeshPhysicalMaterial({map: tex.haar, alphaTest: .42, side: THREE.DoubleSide, roughness: .5, sheen: .5, sheenColor: new THREE.Color(0xc79a78)})
  };
  for (const m of k.netze){
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.BufferAttribute(m.P, 3)); q.setAttribute("normal", new THREE.BufferAttribute(m.N, 3, true));
    q.setAttribute("uv", new THREE.BufferAttribute(m.U, 2, true)); q.setAttribute("skinIndex", new THREE.BufferAttribute(m.J, 4));
    q.setAttribute("skinWeight", new THREE.BufferAttribute(m.W, 4, true)); q.setIndex(new THREE.BufferAttribute(m.I, 1));
    const s = new THREE.SkinnedMesh(q, M[m.name]); s.name = m.name; s.frustumCulled = false; s.bind(sk, new THREE.Matrix4());
    s.castShadow = m.name !== "Brauen" && m.name !== "Wimpern"; s.receiveShadow = true; g.add(s);
  }
  return {gruppe: g, bones, nr, skelett: sk, B: n => bones[nr[n]]};
}

/* Bühne: Chromstange, Boden, Licht */
export function baueBuehne(renderer, dunkel){
  const s = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); s.environmentIntensity = .55;
  const st = new THREE.Mesh(new THREE.CylinderGeometry(R_STANGE, R_STANGE, 4, 40), new THREE.MeshStandardMaterial({color: 0xe4e7ec, metalness: 1, roughness: .16, envMapIntensity: 1.8}));
  st.position.y = 2; st.castShadow = st.receiveShadow = true; s.add(st);
  const fuss = new THREE.Mesh(new THREE.CylinderGeometry(.075, .082, .018, 48), new THREE.MeshStandardMaterial({color: 0xc6cad1, metalness: 1, roughness: .3})); fuss.position.y = .009; fuss.castShadow = true; s.add(fuss);
  const bc = document.createElement("canvas"); bc.width = bc.height = 512; const x = bc.getContext("2d");
  const gr = x.createRadialGradient(256, 256, 20, 256, 256, 256); const f = dunkel ? ["#5a4f53", "#3b3437", "#2a2628"] : ["#ffffff", "#f6e9eb", "#f3e4e6"];
  gr.addColorStop(0, f[0]); gr.addColorStop(.55, f[1]); gr.addColorStop(1, f[2]); x.fillStyle = gr; x.fillRect(0, 0, 512, 512);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
  const boden = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({map: bt, roughness: .6, metalness: 0})); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; s.add(boden);
  const bg = new THREE.Color(f[2]); s.background = bg; s.fog = new THREE.Fog(bg, 6, 11);
  const key = new THREE.DirectionalLight(0xfff1e6, 2.3); key.position.set(1.6, 4.2, 2.8); key.target.position.set(0, 1, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, {left: -1.7, right: 1.7, top: 2.2, bottom: -1.6, near: .5, far: 9}); key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 5;
  const rand = new THREE.DirectionalLight(0xffd3dc, 1.5); rand.position.set(-2.8, 2.6, -2.4); const fuell = new THREE.DirectionalLight(0xe6efff, .55); fuell.position.set(-3, 1.4, 2.4);
  const licht = new THREE.Group(); licht.add(key, key.target, rand, fuell); s.add(licht); s.userData.licht = licht;
  return s;
}
export function baueRenderer(canvas, o = {}){
  const r = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, preserveDrawingBuffer: !!o.bewahren, powerPreference: "high-performance"});
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; return r;
}
export async function ladeTexturen(basis){
  const L = new THREE.TextureLoader(), t = {};
  await Promise.all([["haut", "haut.webp"], ["auge", "auge.webp"], ["braue", "braue.webp"], ["wimper", "wimper.webp"], ["haar", "haar.webp"]].map(async ([k, f]) => {
    const x = await L.loadAsync(basis + f); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; t[k] = x; }));
  return t;
}
