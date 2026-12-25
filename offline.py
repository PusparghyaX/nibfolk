from pathlib import Path
import json
# Keep the offline cache and downloadable extension in sync.
paths=sorted(str(p) for d in ('web','modules','core','vendor','extension','notices') for p in Path(d).rglob('*') if p.is_file())
assets=['index.html','manifest.json','trust.html','LICENSE','README.md','.pushcheckignore','sample.stackstrip.json',*paths]
Path('web/assets.json').write_text(json.dumps(sorted(set(assets+['web/assets.json'])),indent=2)+'\n')
files=['./', *sorted(set(assets+['web/assets.json']))]
Path('sw.js').write_text("const files="+json.dumps(files)+"""
const cache='nibfolk-0.9.2-'+new URL(self.registration.scope).pathname
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{const scope=new URL(self.registration.scope).pathname;
 for(const key of await caches.keys()){
   if(key!==cache && key.startsWith('nibfolk-') && key.slice(key.indexOf('/'))===scope)await caches.delete(key)
 }
 await self.clients.claim()})())
self.onfetch=e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cache).then(async c=>await c.match(e.request)||fetch(e.request)))
}
""")
