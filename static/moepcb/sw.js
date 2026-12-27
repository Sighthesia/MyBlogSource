
const prefix='moepcb:'+registration.scope+':', version=prefix+'28e503a100c9193040ebcee9ae7d2c54cc3f68e1524c8f7f5ef97ff54ddfd1d9'
const files=["Cirno.glb","Cirno.webp","Reimu.glb","Reimu.webp","app.webmanifest","assets/index-AGmJZp7B.js","assets/index-Cna7tZMD.css","assets/model-Cy_ULnyw.js","effects.wasm","ice-192.png","ice-512.png","ice.svg","index.html","reimu.wasm"]
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
const url=new URL(e.request.url)
if(!url.href.startsWith(registration.scope)||e.request.method!=='GET')return
const file=url.pathname.slice(new URL(registration.scope).pathname.length)||'index.html'
if(files.includes(file))e.respondWith(caches.open(version).then(c=>c.match(file)).then(r=>r||fetch(e.request)))
}
