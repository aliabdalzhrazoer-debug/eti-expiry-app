"use strict";
const PREFIX="eti-expiry-shell-";
const CACHE=PREFIX+"shortages-v16-push";
const BASE=self.registration.scope;
const SDK_BASE="https://www.gstatic.com/firebasejs/13.5.1/";
const SDK_CACHE="eti-expiry-firebase-sdk-v13.5.1";
const SDK_FILES=["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(x=>SDK_BASE+x);
const INDEX=new URL("index.html",BASE).href;
const SHELL=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","shortage-template.jpg","shortage-font.ttf","shortage-kufi.ttf"].map(x=>new URL(x,BASE).href);
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([INDEX].map(url=>new Request(url,{cache:"reload"})));await Promise.allSettled(SHELL.filter(url=>url!==INDEX).map(url=>cache.add(new Request(url,{cache:"reload"}))));await self.skipWaiting();const sdk=await caches.open(SDK_CACHE);await Promise.allSettled(SDK_FILES.map(async url=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);let res;try{res=await fetch(url,{mode:"cors",signal:controller.signal})}finally{clearTimeout(timer)};if(res.ok)await sdk.put(url,res)}))})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key)}await self.clients.claim()})());
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET")return;
 if(url.href.startsWith(SDK_BASE)&&url.pathname.endsWith(".js")){
  event.respondWith((async()=>{const cache=await caches.open(SDK_CACHE);const found=await cache.match(req);if(found)return found;const res=await fetch(req);if(res.ok)await cache.put(req,res.clone());return res})());return;
 }
 if(url.origin!==self.location.origin||!url.href.startsWith(BASE))return;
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

// Notification clicks open the expiry view without bypassing authentication.
self.addEventListener("notificationclick",event=>{
 if(!event.notification.tag.startsWith("eti-expiry-"))return;
 event.notification.close();
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const client=windows.find(c=>c.url.startsWith(BASE));if(client){await client.focus();client.postMessage({type:"ETI_OPEN_EXPIRY"});return}await self.clients.openWindow(new URL("?view=expiry",BASE).href)})());
});


// FCM data-only messages: authorize display against the current local account.
try {
 importScripts(SDK_BASE+"firebase-app-compat.js",SDK_BASE+"firebase-messaging-compat.js");
 firebase.initializeApp({
  apiKey:"AIzaSyBo0tzlmXcmHHDhXqT7ZrcAN3vggyTbVAE",
  authDomain:"eti-expiry.firebaseapp.com",projectId:"eti-expiry",
  storageBucket:"eti-expiry.firebasestorage.app",messagingSenderId:"28674480832",
  appId:"1:28674480832:web:88c8dd69d2da7c30e8ab25"
 });
 firebase.messaging().onBackgroundMessage(async ({data:d})=>{
  if(!d)return;
  const cache=await caches.open("eti-expiry-push-gate-v1");
  const entry=await cache.match(new URL("__eti_push_gate__",BASE));
  if(!entry)return;
  const gate=await entry.json();
  if(gate.uid!==d.uid||gate.deviceId!==d.deviceId||(gate.branch!=="all"&&d.branch!=="all"&&gate.branch!==d.branch))return;
  await self.registration.showNotification(d.title||"ETi-Expiry",{
   body:d.body||"",tag:d.tag||"eti-expiry-reminder",icon:new URL("icon-192.png",BASE).href,data:{view:"expiry"}
  });
 });
} catch(error) { console.warn("FCM initialization unavailable",error?.name); }
