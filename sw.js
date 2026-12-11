const C='karman-v4';const F=['./','index.html','favicon.svg','favicon-32.png','manifest.json','icon-192.png','icon-512.png',
 'img/svc-bw.jpg','img/svc-pw.jpg','img/svc-bd.jpg','img/svc-pd.jpg','img/svc-cc.jpg','img/svc-ppf.jpg','img/svc-pj.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
// Network first (so updates arrive), cached copy when offline. Google sync calls are never cached.
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.location.origin))return;
 e.respondWith(fetch(r).then(n=>{const c=n.clone();caches.open(C).then(x=>x.put(r,c));return n}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))))});
