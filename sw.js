const CACHE='huyang-shell-f349f3957c28d448';
const FILES=['./','required-filter-0.4.64.js','index.html','forest-theme.css','ranked-markers-1d7493f446.css','detail-cards-71e1e035f3.css','forest-shell.mjs','forest-state.mjs','forest-discovery.mjs','forest-national-index.mjs','forest-photos.mjs','forest-categories.mjs','forest-rooms.mjs','forest-stays.mjs','forest-data.mjs','forest-map.mjs','forest-picker.mjs','marker-ranks-0f26dc532e.mjs','marker-picker-d0ece59a72.mjs','forest-map-geometry.mjs','forest-preview-map.mjs','forest-config.mjs','manifest.webmanifest','icon.svg','discovery-84b3e380a9.mjs','discovery-84b3e380a9.css','result-tools-8c7e70aade.css','result-tools-8c7e70aade.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('huyang-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const file=FILES.find(p=>new URL(p,self.registration.scope).pathname===u.pathname);
  if(!file)return;
  // An activated revision consistently serves its own shell; new releases install atomically.
  // Dataset caches are independently populated only after checksum validation in forest-data.mjs.
  // External tile requests and API responses are never intercepted.
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(new URL(file,self.registration.scope).href))||fetch(e.request)));
});

// Older tabs can still send the manual update message.
self.addEventListener('message',event=>{
  if(event.data?.type==='HN_ACTIVATE_UPDATE'&&event.source?.url&&new URL(event.source.url).origin===self.location.origin)
    event.waitUntil(self.skipWaiting());
});
