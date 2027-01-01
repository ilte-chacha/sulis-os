const key='sulis-v144-'+self.registration.scope
const files=['./','index.html','app.js?v=144','app.js','sun.png','small.png','notebook.png','book192.png','app.webmanifest'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(key)
 await cache.addAll(files.map(f=>new Request(f,{cache:'reload'})))
 const html=await (await cache.match(files[1])).text()
 if(!html.includes('app.js?v=144'))throw Error('Version mismatch')
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
 await caches.delete('sulis-v143-'+self.registration.scope)
 await self.clients.claim()
})())
self.onmessage=e=>{if(e.data==='sulis-build')e.source?.postMessage({sulisBuild:'144'})}
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET')return
 const u=new URL(r.url)
 const home=r.mode==='navigate'&&[files[0],files[1]].includes(u.origin+u.pathname)
 if(!home&&!files.includes(r.url))return
 e.respondWith((async()=>{
 const cache=await caches.open(key)
 const hit=await cache.match(home?files[1]:r)
 if(home){
 try{const newer=await fetch(r,{cache:'no-store',signal:AbortSignal.timeout(4000)});if(newer.ok&&(await newer.clone().text()).includes('app.js?v=144'))return newer}catch{}
 }
 return hit||fetch(r)
 })().catch(()=>fetch(r)))
}