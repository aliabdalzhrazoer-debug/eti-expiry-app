"use strict";
const PREFIX="eti-expiry-shell-";
const CACHE=PREFIX+"pwa-v1";
const BASE=self.registration.scope;
const INDEX=new URL("index.html",BASE).href;
const SHELL=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"].map(x=>new URL(x,BASE).href);
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(SHELL.map(url=>new Request(url,{cache:"reload"})));await self.skipWaiting()})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key)}await self.clients.claim()})());
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(BASE))return;
 const path=new URL(url.pathname,url.origin).href;
 if(req.mode==="navigate"&&(path===BASE||path===INDEX)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try{
    const response=await fetch(req,{cache:"no-cache"});
    if(response.ok&&response.headers.get("content-type")?.includes("text/html"))await cache.put(INDEX,response.clone());
    if(response.ok)return response;
   }catch{}
   return await cache.match(INDEX)||Response.error();
  })());return;
 }
 if(SHELL.includes(path)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try{const response=await fetch(req);if(response.ok){await cache.put(path,response.clone());return response}}catch{}
   return await cache.match(path)||Response.error();
  })());
 }
});
