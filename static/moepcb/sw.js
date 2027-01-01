
const prefix='moepcb:'+registration.scope+':', version=prefix+'31b0ef2e3470e54ceb4025a7a233357801286f680f476b94db1cfd738d38fc66'
const files=["Cirno.glb","Cirno.webp","Reimu.glb","Reimu.webp","app.webmanifest","assets/index-BS3VbATK.js","assets/index-C1HQQA47.css","assets/model-Cy_ULnyw.js","ice-192.png","ice-512.png","ice.svg","index.html","slots/effects.wasm","slots/reimu.wasm"]
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
// The host theme is built independently of the app bundle.
self.onmessage=e=>{
if(e.data?.type!=='blog-shell'||!e.source.url.startsWith(registration.scope))return
const assets=e.data.assets.filter(path=>new URL(path).origin===location.origin)
e.waitUntil(caches.open(version).then(c=>c.addAll(assets)))
}
self.onfetch=e=>{
const url=new URL(e.request.url)
if(url.origin!==location.origin||e.request.method!=='GET')return
if(!url.href.startsWith(registration.scope)){
if(['style','script','image'].includes(e.request.destination))
e.respondWith(fetch(e.request).catch(()=>caches.open(version).then(c=>c.match(e.request))))
return
}
const file=url.pathname.slice(new URL(registration.scope).pathname.length)||'index.html'
if(file==='index.html'){
e.respondWith(caches.open(version).then(async c=>{
try{
const response=await fetch(e.request)
if(response.ok)await c.put(file,response.clone())
return response
}catch{return c.match(file)}
}))
return
}
if(files.includes(file))e.respondWith(caches.open(version).then(c=>c.match(file)).then(r=>r||fetch(e.request)))
}
