from pathlib import Path
import json
files=['./','index.html','trust.html','extension/guard.js']+[str(p) for d in ('web','modules','core','vendor') for p in Path(d).rglob('*') if p.is_file()]
Path('sw.js').write_text("const files="+json.dumps(files)+"""
const cache='nibfolk-0.5.0-'+new URL(self.registration.scope).pathname
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{await caches.delete('nibfolk-0.4.2-'+new URL(self.registration.scope).pathname);await self.clients.claim()})())
self.onfetch=e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cache).then(async c=>await c.match(e.request)||fetch(e.request)))
}
""")
