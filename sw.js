// Primero la red, para ver siempre lo último; sin conexión, lo guardado.
const CACHE='luces';
const FILES=['./','manifest.webmanifest','iconos/icono-192.png','iconos/icono-512.png','oreja.js','lib/peerjs.min.js','lib/qrcode.js',...['audiowide-latin-400','bowlby-one-latin-400','familjen-grotesk-latin-wght','monoton-latin-400','rubik-glitch-latin-400','shrikhand-latin-400','syne-latin-800'].map(f=>`fuentes/${f}-normal.woff2`)];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,k)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))))});
