// İnternetsiz çalışma: bütün dosyalar telefona iner, uygulama hep oradan açılır.
// Herhangi bir dosya değişince SURUM artırılır (kurulum.js içindekiyle aynı olmalı).
const SURUM=1,DEPO='safak-'+SURUM;
const Y=['barlow-latin-400','barlow-latin-ext-400','barlow-latin-500','barlow-latin-ext-500','barlow-latin-600','barlow-latin-ext-600','barlow-condensed-latin-600','barlow-condensed-latin-ext-600','barlow-condensed-latin-700','barlow-condensed-latin-ext-700'];
const DOSYA=['./','index.html','iller.js','film.js','bayrak.js','kurulum.js','batak.html','satranc.html','okey101.html','manifest.webmanifest','ikon-180.png','ikon-192.png','ikon-512.png',...Y.map(x=>`yazi/${x}-normal.woff2`)];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(DEPO).then(c=>c.addAll(DOSYA.map(x=>new Request(x,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('safak-')&&k!==DEPO)await caches.delete(k);await clients.claim()})()));
addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(DEPO).then(c=>c.match(e.request,{ignoreSearch:true})).then(y=>y||fetch(e.request)));
});
