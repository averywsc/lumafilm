const files=['./','./index.html','./style.css','./main.js','./film.js','./scope.js','./coast.png','./manifest.webmanifest','./icon.png','./small.png','./library.css','./library.js','./stocks.js','./meadow.png']
const cacheName='lumafilm-v2-'+self.registration.scope
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
    e.respondWith(caches.open(cacheName).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
})
