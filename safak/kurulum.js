// Ana ekrana ekleme, internetsiz çalışma ve kendiliğinden güncelleme
{
const SURUM=1,$=i=>document.getElementById(i);
$('surum').textContent='Sürüm '+SURUM;
const al=k=>{try{return localStorage.getItem(k)}catch{return null}},ver=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const simge=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const st=document.createElement('style');
st.textContent=`#kur{position:fixed;z-index:4;left:12px;right:12px;bottom:calc(68px + env(safe-area-inset-bottom,0px));max-width:480px;margin:0 auto;padding:14px 52px 14px 16px;border-radius:16px;background:#fff3ec;color:#24122e;font-size:16px;line-height:1.4;box-shadow:0 10px 34px #000a}
#kur b{display:block}#kur .x{position:absolute;top:2px;right:2px;width:46px;height:46px;border:0;background:none;font-size:26px;cursor:pointer}
#kur .ekle{display:block;margin-top:10px;min-height:46px;padding:0 20px;border:0;border-radius:12px;background:#24122e;color:#fff;font-weight:600;cursor:pointer}`;
document.head.append(st);
function kart(baslik,yazi,kapaninca,sure){
  $('kur')?.remove();const k=document.createElement('div'),b=document.createElement('b'),y=document.createElement('span'),x=document.createElement('button');
  k.id='kur';k.setAttribute('role','status');b.textContent=baslik;y.textContent=yazi;x.className='x';x.textContent='×';x.setAttribute('aria-label','Kapat');
  x.onclick=()=>{k.remove();kapaninca?.()};k.append(b,y,x);document.body.append(k);if(sure)setTimeout(()=>k.remove(),sure);return k}
// Tarayıcıda açana nasıl ekleneceği bir kez anlatılır
if(!simge&&!al('safak-kur')){
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),tamam=()=>ver('safak-kur','1');
  if(ios)kart('Ana ekrana ekle','Paylaş düğmesine bas, “Ana Ekrana Ekle”yi seç. Sonra internet varken simgeden bir kez aç.',tamam);
  else if(/Android/.test(navigator.userAgent)){
    const k=kart('Ana ekrana ekle','Tarayıcının ⋮ menüsünden “Ana ekrana ekle”yi seç. Sonra internet varken simgeden bir kez aç.',tamam);
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(!k.isConnected||k.querySelector('.ekle'))return;k.querySelector('span').textContent='Uygulama gibi açılır, internetsiz de çalışır.';
      const d=document.createElement('button');d.className='ekle';d.textContent='Ekle';d.onclick=()=>{k.remove();tamam();e.prompt()};k.append(d)})}
}
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator){
  const vardi=!!navigator.serviceWorker.controller;let yeni=false;
  // Yeni sürüm inince sayfa yenilenir; oyun, yazı veya bilgi girişi bölünmez
  const yenile=()=>{if(yeni&&!document.querySelector('#cerceve iframe,#film,#konfeti')&&!$('harita').hidden)location.reload()};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(vardi){yeni=true;yenile()}});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){yenile();r.update().catch(()=>{})}});
    return navigator.serviceWorker.ready}).then(()=>{
      if(simge&&!al('safak-hazir')){ver('safak-hazir','1');kart('Hazır','Artık internet olmadan da açılır.',null,7000)}}).catch(()=>{});
}
}
