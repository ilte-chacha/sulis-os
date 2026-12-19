const key='sulis-v135-'+self.registration.scope
const files=['./','index.html','app.js?v=135','app.js','sun.png','small.png','app.webmanifest'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(f=>new Request(f,{cache:"reload"})))))
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.delete("sulis-v134-"+self.registration.scope))
self.onfetch=e=>{if(e.request.mode==="navigate"&&e.request.url.startsWith(self.registration.scope)&&["","index.html"].includes(e.request.url.slice(self.registration.scope.length).split("?")[0]))return e.respondWith(fetch(e.request,{cache:"no-store"}).catch(()=>caches.match(files[1])));if(files.includes(e.request.url))e.respondWith(caches.open(key).then(async c=>await c.match(e.request)||fetch(e.request)))}