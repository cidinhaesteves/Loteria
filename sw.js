const CACHE_NAME="confere-loterias-v4";
const FILES=[
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/jsQR.js",
  "./assets/megasena-conferidor.js",
  "./data/megasena/manifest.json",
  "./data/megasena/parts/parte-001.txt",
  "./data/megasena/parts/parte-002.txt",
  "./data/megasena/parts/parte-003.txt",
  "./data/megasena/parts/parte-004.txt",
  "./data/megasena/parts/parte-005.txt",
  "./data/megasena/parts/parte-006.txt",
  "./data/megasena/parts/parte-007.txt",
  "./data/megasena/parts/parte-008.txt",
  "./data/megasena/parts/parte-009.txt",
  "./data/megasena/parts/parte-010.txt",
  "./data/megasena/parts/parte-011.txt",
  "./data/megasena/parts/parte-012.txt",
  "./data/megasena/parts/parte-013.txt",
  "./data/megasena/parts/parte-014.txt",
  "./data/megasena/parts/parte-015.txt",
  "./data/megasena/parts/parte-016.txt",
  "./data/megasena/parts/parte-017.txt",
  "./data/megasena/parts/parte-018.txt",
  "./data/megasena/parts/parte-019.txt",
  "./data/megasena/parts/parte-020.txt",
  "./data/megasena/parts/parte-021.txt",
  "./data/megasena/parts/parte-022.txt",
  "./data/megasena/parts/parte-023.txt",
  "./data/megasena/parts/parte-024.txt",
  "./data/megasena/parts/parte-025.txt",
  "./data/megasena/parts/parte-026.txt",
  "./data/megasena/parts/parte-027.txt",
  "./data/megasena/parts/parte-028.txt",
  "./data/megasena/parts/parte-029.txt",
  "./data/megasena/parts/parte-030.txt",
  "./data/megasena/parts/parte-031.txt",
  "./data/megasena/parts/parte-032.txt",
  "./data/megasena/parts/parte-033.txt",
  "./data/megasena/parts/parte-034.txt",
  "./data/megasena/parts/parte-035.txt",
  "./data/megasena/parts/parte-036.txt",
  "./data/megasena/parts/parte-037.txt",
  "./data/megasena/parts/parte-038.txt",
  "./data/megasena/parts/parte-039.txt",
  "./data/megasena/parts/parte-040.txt",
  "./data/megasena/parts/parte-041.txt"
];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const requestUrl=new URL(event.request.url);
  if(requestUrl.origin!==self.location.origin)return;
  event.respondWith(caches.match(event.request).then(cached=>{
    if(cached)return cached;
    return fetch(event.request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));}
      return response;
    });
  }));
});
