/* PolePlaner – 3D-Spieler: zeigt die Bewegung einer Figur an der Stange.
   Nutzung: const s = await zeige(element, "gemini", {dunkel, ruhig}); … s.ende(); */
import { THREE, leseKoerper, baueFigur, baueBuehne, baueRenderer, ladeTexturen } from "./figur3d.js";

const BASIS = new URL("./", import.meta.url).href;
const PHASEN = { E: "Einstieg", P: "Position", A: "Ausstieg" };
const RAD = Math.PI / 180;
let daten = null, welt = null, aktiv = null;

async function hole(datei){
  const r = await fetch(BASIS + datei); if (!r.ok) throw new Error(datei + " " + r.status);
  return r.arrayBuffer();
}
function laden(){
  return daten || (daten = Promise.all([hole("koerper.bin"), hole("bewegung.bin"), ladeTexturen(BASIS)]).then(([k, b, tex]) => {
    const n = new DataView(b).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    return { koerper: leseKoerper(k), kopf, buf: b, start: 4 + n, tex };
  }).catch(e => { daten = null; throw e; }));
}

/* Finger und Pferdeschwanz werden erst hier berechnet, das spart Daten */
function haende(fig, knochen){
  const nr = Object.fromEntries(knochen.map((b, i) => [b.n, i])), v = a => new THREE.Vector3(...a);
  const kopf = n => v(knochen[nr[n]].h), ende = n => v(knochen[nr[n]].t);
  const Q = (a, w) => new THREE.Quaternion().setFromAxisAngle(a, w * RAD);
  return Object.fromEntries(["L", "R"].map(s => {
    const S = "." + s, F = kopf("finger3-1" + S).sub(kopf("wrist" + S)).normalize();
    let T = kopf("finger2-1" + S).sub(kopf("finger5-1" + S)); T.addScaledVector(F, -T.dot(F)).normalize();
    const N = F.clone().cross(T).normalize(); if (ende("finger3-3" + S).sub(kopf("finger3-1" + S)).dot(N) < 0) N.negate();
    const chir = Math.sign(T.clone().cross(N).dot(F)), ax = F.clone().cross(N).normalize();
    const d = ende("finger1-3" + S).sub(kopf("finger1-2" + S)).normalize(), ax2 = d.cross(N.clone().multiplyScalar(.6).addScaledVector(T, -.8)).normalize();
    return [s, k => {
      for (let i = 2; i <= 5; i++) for (let j = 1; j <= 3; j++)
        fig.B(`finger${i}-${j}${S}`).quaternion.copy(Q(ax, k <= .2 ? [10, 14, 8][j - 1] * k / .12 + (i - 2) * 2 * k / .12 : [62, 66, 42][j - 1] * k + (j === 1 ? (3 - i) * 2 : 0)));
      fig.B("finger1-1" + S).quaternion.copy(Q(F, chir * k * -38)).multiply(Q(ax, k * 12));
      fig.B("finger1-2" + S).quaternion.copy(Q(ax2, k * 30)); fig.B("finger1-3" + S).quaternion.copy(Q(ax2, k * 38));
    }];
  }));
}
const RUHE = new THREE.Vector3(0, -1, -.06).normalize(), _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function zopf(w, dt){
  w.fig.B("head").getWorldQuaternion(_q).invert();
  const ziel = _v.set(0, -1, 0).applyQuaternion(_q).multiplyScalar(.9).addScaledVector(RUHE, .35);
  ziel.z = Math.min(ziel.z, -.3); ziel.normalize();
  if (!w.zopf || dt == null) w.zopf = ziel.clone(); else w.zopf.lerp(ziel, 1 - Math.exp(-dt * 6)).normalize();
  const voll = new THREE.Quaternion().setFromUnitVectors(RUHE, w.zopf), eins = new THREE.Quaternion();
  // gleichmäßig auf alle Glieder verteilt, damit der Zopf kopfüber einen Bogen macht statt zu knicken
  voll.slerp(eins, .16); const teil = eins.clone().slerp(voll, .25); for (let i = 1; i <= 4; i++) w.fig.B("zopf" + i).quaternion.copy(teil);
}

function baueWelt(d, dunkel){
  if (welt && welt.dunkel === dunkel) return welt;
  if (welt){ welt.r.dispose(); welt.c.remove(); }
  const c = document.createElement("canvas"); c.className = "f3-bild"; c.setAttribute("role", "img");
  const r = baueRenderer(c), s = baueBuehne(r, dunkel), fig = baueFigur(d.koerper, d.tex); s.add(fig.gruppe);
  welt = { c, r, s, fig, dunkel, haende: haende(fig, d.koerper.knochen), knochen: d.kopf.knochen.map(n => fig.B(n)), kam: new THREE.PerspectiveCamera(30, .8, .1, 30) };
  c.addEventListener("webglcontextlost", e => { e.preventDefault(); welt = null; if (aktiv) aktiv.fehler(); });
  return welt;
}

/* Pose zur Zeit t (Sekunden) einstellen */
const A = new THREE.Quaternion(), B = new THREE.Quaternion();
function stelle(w, d, f, t, dt){
  const n = 5 + w.knochen.length * 3, a = d.bild, x = Math.min(f.n - 1.001, Math.max(0, t * d.kopf.fps)), i = Math.floor(x), u = x - i, p = i * n, q = Math.min(i + 1, f.n - 1) * n;
  const m = k => a[p + k] + (a[q + k] - a[p + k]) * u;
  w.fig.bones[0].position.set(m(0) / 8000, m(1) / 8000, m(2) / 8000); w.fig.gruppe.rotation.y = m(3) / 1000;
  const lies = (o, z) => { const e = a[o] / 32767, g = a[o + 1] / 32767, h = a[o + 2] / 32767; z.set(e, g, h, Math.sqrt(Math.max(0, 1 - e * e - g * g - h * h))); };
  w.knochen.forEach((b, k) => { lies(p + 5 + k * 3, A); lies(q + 5 + k * 3, B); b.quaternion.copy(A).slerp(B, u); });
  const g = k => k === 0 ? Math.floor(a[p + 4] / 256) : ((a[p + 4] % 256) + 256) % 256, g2 = k => k === 0 ? Math.floor(a[q + 4] / 256) : ((a[q + 4] % 256) + 256) % 256;
  ["L", "R"].forEach((s, k) => w.haende[s]((g(k) + (g2(k) - g(k)) * u) / 100));
  w.fig.gruppe.updateMatrixWorld(true); zopf(w, dt);
}
/* Bildausschnitt: ruhig mitwandernde Mitte, fester Abstand */
const PUNKTE = ["head", "foot.L", "foot.R", "toes.L", "toes.R", "wrist.L", "wrist.R", "root", "lowerleg01.L", "lowerleg01.R"];
function ausschnitt(w, d, f){
  const S = [], sch = 1 / 5;
  for (let t = 0; t <= f.d; t += sch){ stelle(w, d, f, t); const b = new THREE.Box3(); PUNKTE.forEach(n => b.expandByPoint(w.fig.B(n).getWorldPosition(_v))); b.min.x = Math.min(b.min.x, 0); b.max.x = Math.max(b.max.x, 0); b.min.z = Math.min(b.min.z, 0); b.max.z = Math.max(b.max.z, 0); S.push(b); }
  const mitte = S.map(b => b.getCenter(new THREE.Vector3())); if (f.s) mitte.forEach(m => { m.x = m.z = 0; });
  const glatt = mitte.map((_, i) => { const m = new THREE.Vector3(); let g = 0; for (let k = -8; k <= 8; k++){ const x = Math.exp(-k * k / 30); g += x; m.addScaledVector(mitte[Math.min(mitte.length - 1, Math.max(0, i + k))], x); } return m.divideScalar(g); });
  let hoch = 0, breit = 0; S.forEach((b, i) => { const m = glatt[i]; hoch = Math.max(hoch, b.max.y - m.y + .16, m.y - b.min.y + .1); for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) breit = Math.max(breit, Math.abs((x - m.x) * Math.cos(f.az * RAD) - (z - m.z) * Math.sin(f.az * RAD)) + .12); });
  return { hoch, breit, bei: t => { const x = Math.min(glatt.length - 1.001, Math.max(0, t / sch)), i = Math.floor(x); return glatt[i].clone().lerp(glatt[Math.min(i + 1, glatt.length - 1)], x - i); } };
}

const svg = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`;
const SPIEL = svg('<path d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10-6.8c.6-.4.6-1.2 0-1.6l-10-6.8c-.7-.5-1.6 0-1.6.8Z"/>'), PAUSE = svg('<rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/>');

export function kann(){ try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch(e){ return false; } }
export async function liste(){ return Object.keys((await laden()).kopf.figuren); }

export async function zeige(el, name, o = {}){
  if (aktiv) aktiv.ende();
  const ich = aktiv = { ende(){ ich.weg = true; }, fehler(){ ich.ende(); o.fehler && o.fehler(); }, weg: false };
  const d = await laden(); const f = d.kopf.figuren[name]; if (!f) throw new Error("Keine Bewegung für " + name);
  if (ich.weg) return ich;
  d.bild = new Int16Array(d.buf, d.start + f.o, f.n * (5 + d.kopf.knochen.length * 3));
  const w = baueWelt(d, !!o.dunkel), rahmen = ausschnitt(w, d, f);
  let t = o.ruhig ? f.h : 0, laeuft = !o.ruhig, tempo = 1, az = f.az, hoehe = 5, zoom = 1, alt = 0, raf = 0, neu = true, schritt = -1;

  el.innerHTML = `<div class="f3-buehne"></div><div class="f3-leiste">
    <button type="button" class="f3-knopf f3-play" aria-label="Abspielen"></button>
    <div class="f3-zeit"><div class="f3-phasen" aria-hidden="true"></div><input type="range" class="f3-regler" min="0" max="${f.d}" step="0.02" aria-label="Stelle in der Bewegung"></div>
    <button type="button" class="f3-knopf f3-tempo" aria-pressed="false" aria-label="Zeitlupe">½×</button></div>
    <p class="f3-jetzt" aria-live="off"></p>
    <details class="f3-alle"><summary>Alle Schritte</summary><ol class="f3-schritte"></ol></details>`;
  const $ = s => el.querySelector(s), buehne = $(".f3-buehne"); buehne.append(w.c); w.c.setAttribute("aria-label", "3D-Animation, zum Drehen wischen");
  // Phasen als farbige Abschnitte, Schritte als antippbare Liste
  const ph = []; f.m.forEach(([z, p]) => { if (!ph.length || ph.at(-1)[1] !== p) ph.push([z, p]); });
  ph.forEach(([z, p], i) => { const s = document.createElement("span"); s.className = "f3-ph f3-" + p; s.style.flexGrow = (i + 1 < ph.length ? ph[i + 1][0] : f.d) - z; s.textContent = PHASEN[p]; $(".f3-phasen").append(s); });
  f.m.forEach(([z, p, txt], i) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.dataset.p = p; b.addEventListener("click", () => { t = Math.min(f.d, i + 1 < f.m.length ? Math.max(z, f.m[i + 1][0] - .15) : f.d); laeuft = false; knopf(); neu = true; el.scrollIntoView({ block: "start", behavior: o.ruhig ? "auto" : "smooth" }); }); li.append(b); $(".f3-schritte").append(li); });
  const play = $(".f3-play"), regler = $(".f3-regler");
  const knopf = () => { play.innerHTML = laeuft ? PAUSE : SPIEL; play.setAttribute("aria-label", laeuft ? "Pause" : "Abspielen"); };
  play.onclick = () => { laeuft = !laeuft; if (laeuft && t >= f.d - .05) t = 0; knopf(); }; knopf();
  $(".f3-tempo").onclick = e => { tempo = tempo === 1 ? .5 : 1; e.currentTarget.setAttribute("aria-pressed", String(tempo !== 1)); };
  regler.oninput = () => { t = +regler.value; laeuft = false; knopf(); neu = true; };

  // Drehen mit einem Finger, Zoomen mit zwei
  const z = new Map(); let ab = 0;
  const ptr = {
    pointerdown(e){ z.set(e.pointerId, [e.clientX, e.clientY]); try { w.c.setPointerCapture(e.pointerId); } catch(x){} ab = 0; },
    pointermove(e){ const v = z.get(e.pointerId); if (!v) return; const dx = e.clientX - v[0], dy = e.clientY - v[1]; z.set(e.pointerId, [e.clientX, e.clientY]);
      if (z.size === 1){ az -= dx * .5; if (e.pointerType === "mouse") hoehe = Math.max(-8, Math.min(50, hoehe + dy * .3)); }
      else { const [a, b] = [...z.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ab) zoom = Math.max(.7, Math.min(2.6, zoom * n / ab)); ab = n; hoehe = Math.max(-8, Math.min(50, hoehe + dy * .15)); }
      neu = true; },
    pointerup(e){ z.delete(e.pointerId); ab = 0; }, pointercancel(e){ z.delete(e.pointerId); ab = 0; },
    wheel(e){ if (!e.ctrlKey) return; e.preventDefault(); zoom = Math.max(.7, Math.min(2.6, zoom * Math.exp(-e.deltaY * .01))); neu = true; }
  };
  for (const k in ptr) w.c.addEventListener(k, ptr[k], { passive: false });
  const groesse = () => { const b = buehne.clientWidth, h = buehne.clientHeight; if (!b || !h) return; w.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); w.r.setSize(b, h, false); w.kam.aspect = b / h; w.kam.updateProjectionMatrix(); neu = true; };
  const ro = new ResizeObserver(groesse); ro.observe(buehne); groesse();

  const zeichne = dt => {
    stelle(w, d, f, t, dt); const tan = Math.tan(w.kam.fov * RAD / 2), D = Math.max(rahmen.hoch / tan, rahmen.breit / (tan * w.kam.aspect)) / zoom + .25, m = rahmen.bei(t), a = az * RAD, e = hoehe * RAD;
    w.kam.position.set(m.x + Math.sin(a) * Math.cos(e) * D, Math.max(.06, m.y + Math.sin(e) * D), m.z + Math.cos(a) * Math.cos(e) * D); w.kam.lookAt(m); w.s.userData.licht.rotation.y = a; w.r.render(w.s, w.kam);
    regler.value = t; let s = 0; f.m.forEach((x, i) => { if (t >= x[0] - .01) s = i; });
    if (s !== schritt){ schritt = s; $(".f3-jetzt").textContent = f.m[s][2]; el.querySelectorAll(".f3-schritte li").forEach((li, i) => li.classList.toggle("an", i === s)); }
  };
  const lauf = jetzt => {
    if (ich.weg) return; raf = requestAnimationFrame(lauf); const dt = Math.min(.1, (jetzt - (alt || jetzt)) / 1000); alt = jetzt;
    if (laeuft){ t += dt * tempo; if (t >= f.d){ t = 0; w.zopf = null; } } else if (!neu) return;
    neu = false; zeichne(laeuft ? dt : null);
  };
  /* Standbild für die Vorschaubilder: Blick von vorn, eng um die Pose herum */
  ich.standbild = () => { t = f.h; stelle(w, d, f, t); az = f.az + w.fig.gruppe.rotation.y / RAD; const b = new THREE.Box3(); PUNKTE.forEach(n => b.expandByPoint(w.fig.B(n).getWorldPosition(_v)));
    b.expandByPoint(_v.set(0, (b.min.y + b.max.y) / 2, 0)); const m = b.getCenter(new THREE.Vector3()); let breit = 0; for (const n of PUNKTE){ w.fig.B(n).getWorldPosition(_v).sub(m); breit = Math.max(breit, Math.abs(_v.x * Math.cos(az * RAD) - _v.z * Math.sin(az * RAD)) + .13); }
    Object.assign(rahmen, { hoch: Math.max(.72, (b.max.y - b.min.y) / 2 + .2), breit, bei: () => m }); zeichne(null); };
  ich.canvas = w.c;
  ich.ende = () => { if (ich.weg && !raf) return; ich.weg = true; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); for (const k in ptr) w.c.removeEventListener(k, ptr[k]); w.c.remove(); if (aktiv === ich) aktiv = null; };
  zeichne(null); if (!o.standbild) raf = requestAnimationFrame(lauf);
  return ich;
}
