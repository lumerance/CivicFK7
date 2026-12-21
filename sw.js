const prefix='civic-'+self.registration.scope,cache=prefix+'analytics-v1'
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','index.html','style.css','profile.js','model.js','analytics.js','icons.js','main.js','manifest.webmanifest','icon.png','civic.webp','tektur-cyrillic-wght-normal.woff2','tektur-latin-wght-normal.woff2','onest-cyrillic-wght-normal.woff2','onest-latin-wght-normal.woff2'].map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(cache).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))
})
