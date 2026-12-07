const V="kelime-defteri-v2";
const SHELL=["./","./index.html","./manifest.webmanifest","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png"];
const FONT_CSS="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..600&display=swap";

// Font dosyalarını kurulum sırasında indirip saklar, böylece internet yokken de aynı yazı tipi görünür
async function precacheFonts(c){
  try{
    const r=await fetch(FONT_CSS);
    if(!r.ok)return;
    await c.put(FONT_CSS,r.clone());
    const css=await r.text();
    const urls=[...css.matchAll(/url\((https:[^)]+)\)/g)].map(m=>m[1]);
    await Promise.all(urls.map(u=>fetch(u).then(x=>x.ok&&c.put(u,x)).catch(()=>{})));
  }catch(e){}
}

self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(V);
    await Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})));
    await precacheFonts(c);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))
    .then(()=>self.clients.claim()));
});

// İnternet varsa güncel dosyayı alır. Yoksa ya da çok yavaşsa (3 sn) saklanan kopyayı gösterir
function netFirst(r){
  return new Promise(resolve=>{
    let done=false;
    const opts=r.mode==="navigate"?{ignoreSearch:true}:undefined;
    const fromCache=()=>caches.match(r,opts).then(m=>m||(r.mode==="navigate"?caches.match("./index.html"):undefined));
    const t=setTimeout(()=>{fromCache().then(m=>{if(m&&!done){done=true;resolve(m)}})},3000);
    fetch(r).then(res=>{
      clearTimeout(t);
      if(res.ok||res.type==="opaque"){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}
      if(!done){done=true;resolve(res)}
    }).catch(()=>{
      clearTimeout(t);
      fromCache().then(m=>{if(!done){done=true;resolve(m||Response.error())}});
    });
  });
}

self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url);
  // Sözlük ve çeviri servisleri her zaman canlı çalışsın, saklanmasın
  if(u.hostname==="api.dictionaryapi.dev"||u.hostname==="api.mymemory.translated.net")return;
  e.respondWith(netFirst(r));
});
