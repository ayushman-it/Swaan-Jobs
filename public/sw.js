// Only the public reconnect page and its icon belong in Cache Storage.
const cacheName='swaan-offline-v1';
const offline='/pwa/offline.html';
const icon='/pwa/swaan-192.png';
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([offline,icon])).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('swaan-offline-')&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  const url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(url.pathname===icon){
    event.respondWith(fetch(req).catch(()=>caches.match(icon,{cacheName})));
  }else if(req.mode==='navigate'&&['/','/index.html','/explore','/explore/'].includes(url.pathname)){
    event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>caches.match(offline,{cacheName})));
  }
});

self.addEventListener('push',event=>{
  let data;
  try{data=event.data.json().data;}catch{return;}
  if(!data||!/^\d+$/.test(data.event))return;
  const route=typeof data.route==='string'&&data.route.startsWith('/')&&!data.route.startsWith('//')?data.route:'/?screen=alerts';
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const page of windows)page.postMessage({type:'swaan-activity',action:data.action||'',body:data.body||'',route,event:data.event});
    if(windows.some(page=>page.visibilityState==='visible'))return;
    await self.registration.showNotification('Swaan Jobs',{
      body:data.body||'You have a new notification.',tag:'swaan-'+data.event,icon,badge:icon,data:{route}
    });
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const raw=event.notification.data?.route;
  const route=typeof raw==='string'&&raw.startsWith('/')&&!raw.startsWith('//')?raw:'/?screen=alerts';
  event.waitUntil(self.clients.openWindow(new URL(route,self.location.origin).href));
});
