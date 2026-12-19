const key='sulis-v122-'+self.registration.scope
const files=['./','index.html','app.js?v=122','app.js','sun.png','small.png','app.webmanifest'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(f=>new Request(f,{cache:"reload"})))))
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.delete("sulis-v121-"+self.registration.scope))
self.onfetch=e=>{if(files.includes(e.request.url))e.respondWith(caches.open(key).then(async c=>await c.match(e.request)||fetch(e.request)))}





