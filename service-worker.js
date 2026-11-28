
/*
======================================================
HAVEN — SERVICE WORKER
Created by Ruquiya Arsheen
Copyright © 2026 Ruquiya Arsheen.
All rights reserved.
======================================================
*/

const CACHE_NAME = 'haven-cache-v1';

const FILES_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './icons/haven-192.svg',
  './icons/haven-512.svg'
];

// INSTALL
self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache=>cache.addAll(FILES_TO_CACHE))
      .then(()=>self.skipWaiting())
  );
});

// ACTIVATE
self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys().then(keys=>
      Promise.all(
        keys
          .filter(key=>key!==CACHE_NAME)
          .map(key=>caches.delete(key))
      )
    ).then(()=>self.clients.claim())
  );
});

// FETCH
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;

  const url=new URL(event.request.url);

  if(url.origin!==self.location.origin)return;

  event.respondWith(
    fetch(event.request)
      .then(response=>{
        if(response&&response.ok){
          const copy=response.clone();

          caches.open(CACHE_NAME).then(cache=>{
            cache.put(event.request,copy);
          });
        }

        return response;
      })
      .catch(()=>caches.match(event.request))
  );
});
