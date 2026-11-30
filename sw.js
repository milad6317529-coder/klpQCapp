/* KLP QC v38: app shell only. No API or user-data interception. */
const RELEASE = 'observer2-64c1517238e4';
const BASE = self.registration.scope;
const PREFIX = 'klp-observer-shell:' + BASE + ':';
const CACHE = PREFIX + RELEASE;
const CORE = ['index.html','pwa.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png','icons/maskable-512.png'].map(p=>new URL(p,BASE).href);
const PAGE = CORE[0];
const CDN = [];
function timedFetch(req,ms=3500){const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),ms);return fetch(req,{signal:ac.signal}).finally(()=>clearTimeout(timer));}
async function warm(cache,url){try{const r=await timedFetch(new Request(url,{mode:'cors',credentials:'omit',cache:'reload'}));if(r.ok)await cache.put(url,r);}catch(e){/* Optional dependency; app shell still installs. */}}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Do not activate a partially downloaded app shell or a hosting error page.
  const responses=await Promise.all(CORE.map(async url=>{
    const r=await fetch(new Request(url,{cache:'reload'}));
    if(!r.ok)throw new Error('Core asset unavailable: '+url);
    if(url===PAGE && !(await r.clone().text()).includes('id="klpPwaPanel"'))throw new Error('Wrong app page');
    return [url,r];
  }));
  await Promise.all(responses.map(([url,r])=>cache.put(url,r)));
  await Promise.allSettled(CDN.map(url=>warm(cache,url)));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='KLP_ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const req=event.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  // Only this app's launch URLs are cache-first. A 404 or disconnected host does not stop launch.
  if(req.mode==='navigate'&&(u.origin===new URL(BASE).origin)&&(u.pathname===new URL(BASE).pathname||u.pathname===new URL(PAGE).pathname)){
    event.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(PAGE))||fetch(req);})());return;
  }
  if(CORE.includes(u.href)){
    event.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(u.href))||fetch(req);})());return;
  }
  const startup=CDN.includes(u.href)||(u.origin==='https://cdn.jsdelivr.net'&&u.pathname.startsWith('/gh/rastikerdar/vazirmatn@v33.003/')&&req.destination==='font');
  if(startup){
    // Keep existing CDN URLs; use cached copies to avoid stalling the initial screen.
    const job=(async()=>{const c=await caches.open(CACHE);const hit=await c.match(u.href);const fresh=(async()=>{try{const r=await timedFetch(req);if(r.ok){try{await c.put(u.href,r.clone());}catch(e){}}return r;}catch(e){return Response.error();}})();return {hit,fresh};})();
    event.respondWith(job.then(({hit,fresh})=>hit||fresh));
    event.waitUntil(job.then(({fresh})=>fresh).then(()=>undefined));
  }
  // OSRM, other requests, blob URLs and all application operations use the original network behavior.
});
