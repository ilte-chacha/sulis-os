const key='sulis-v1-'+self.registration.scope
const files=['./','index.html','app.js','sun.png','small.png','app.webmanifest'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)))
self.onfetch=e=>{if(files.includes(e.request.url))e.respondWith(caches.open(key).then(async c=>await c.match(e.request)||fetch(e.request)))}
