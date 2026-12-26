// Bei jedem Update die Versionsnummer erhöhen (z. B. pole-12.26.9 → pole-12.26.10)
const CACHE = "pole-12.26.9";
// 3D-Figuren liegen in einem eigenen Speicher. Nur erhöhen, wenn sich Dateien im Ordner figuren3d ändern.
const CACHE3D = "pole-3d-1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

const FIG = ["fireman-spin","chair-spin","front-hook-spin","back-hook-spin","carousel-spin","attitude-spin","corkscrew-spin","pencil-spin","cradle-spin","pirouette","walk-around","step-around","body-wave","fan-kick","knee-slide","basic-climb","pole-sit","climb-sit","crucifix","martini","layback","inside-leg-hang","basic-invert","inverted-crucifix","chopper","gemini","scorpio","gemini-scorpio","fallen-angel","superman","butterfly","extended-butterfly","ayesha","flag","brass-monkey","jade-split","shoulder-mount","handspring","cupid","spagat","chair-front-hook"];
const CORE3D = ["figur3d.js", "koerper.bin", "bewegung.bin", "haut.webp", "auge.webp", "braue.webp", "wimper.webp", "haar.webp", ...FIG.map(f => `bilder/${f}.webp`)].map(f => "./figuren3d/" + f);
// Nur nachladen, was noch fehlt
const lade3D = () => caches.open(CACHE3D).then(c => Promise.all(CORE3D.map(u => c.match(u).then(h => h || c.add(u)))));

self.addEventListener("install", e => {
  e.waitUntil(Promise.all([caches.open(CACHE).then(c => c.addAll(CORE)), lade3D()]).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("pole-") && k !== CACHE && k !== CACHE3D).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Seite selbst: erst Netz (für Updates), sonst Cache (offline)
  if (req.mode === "navigate"){
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  // 3D-Figuren ändern sich nicht: immer aus dem Speicher, sonst einmal laden
  if (url.origin === location.origin && url.pathname.includes("/figuren3d/")){
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok){ const copy = r.clone(); caches.open(CACHE3D).then(c => c.put(req, copy)); } return r; })));
    return;
  }
  // Schriften und eigene Dateien: Cache zuerst, im Hintergrund nachladen
  if (url.origin === location.origin || url.host.endsWith("fonts.googleapis.com") || url.host.endsWith("fonts.gstatic.com")){
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
