// BYE LİBYA'dan sonra uzaya doğru kayan yazı. Metin kullanıcınındır; değiştirmeden önce sor.
{
const METIN=`BİR GÖREVİN ARDINDAN…

{{gorev_baslangic_tarihi}} tarihinde, Türkiye’nin farklı köşelerinde aynı yolculuk başladı…

Evlerde valizler hazırlandı. Çocuklara sıkıca sarılındı. Eşlerin gözlerine bakılarak, “Çabuk geçer,” denildi. Söylenemeyen sözler, kapı önündeki son vedaya bırakıldı.

Ve Akdeniz’in öteki kıyısında yeni bir hayat başladı.

Libya…
Çölün denize kavuştuğu, geçmişin izlerini taşıyan topraklar. Türkiye için haritada uzak görünen, fakat ortak tarihin yakın tuttuğu bir coğrafya.

1911’de Mustafa Kemal’in Tobruk ve Derne’de mücadele ettiği bu topraklarda, bugün onun kurduğu Cumhuriyet’in askerleri görev başındaydı.

Bizim hikâyemiz de burada yazıldı.

İlk günlerde yabancı gelen yollar zamanla tanıdık oldu. İsimler yüzlere, yüzler dostlara dönüştü. Aynı sofrada buluşan insanlar, gün geçtikçe birbirlerinin sevincini de sıkıntısını da anlamayı öğrendi.

Kolay günler de oldu, zor günler de…

Sıcak, toz, yorgunluk… Uykunun yetmediği geceler, imkânların daraldığı günler yaşandı. Bazen küçük bir aksaklığı çözmek saatler aldı. Bazen memleketten gelen birkaç kelime, bütün günün yorgunluğunu hafifletti.

Takvim ilerlerken evlerde de hayat devam ediyordu.

Çocuklar büyüdü. Doğum günleri ekranlardan kutlandı. Kimi akşam bir telefonun başında uzun uzun konuşuldu; kimi akşam yalnızca, “İyiyiz, merak etmeyin,” denilebildi.

Burada görev yapanların arkasında, Türkiye’de sabırla bekleyen aileleri vardı. Özlemi taşıyan, evin yükünü omuzlayan, her görüşmenin sonunda dönüş gününü biraz daha yaklaştıran aileleri…

Günler haftalara, haftalar aylara dönüştü.

Verilen sorumluluklar yerine getirildi. Karşılaşılan güçlükler birlikte aşıldı. Herkes kendi emeğiyle, bilgisiyle ve sabrıyla bu görevin tamamlanmasına katkı sundu.

Ve beklenen gün geldi.

Bir zamanlar dolu görünen takvimde sayılacak gün kalmadı. İlk gün açılan valizler yeniden hazırlandı. Bu kez içlerine eşyaların yanında dostluklar, hatıralar ve birlikte geçirilen bir dönemin izleri de konuldu.

{{gorev_bitis_tarihi}} tarihinde, Libya’daki görevimiz başarıyla tamamlandı. Başlangıçta uzak görünen o gün, sonunda dönüşün ve kavuşmanın tarihi oldu.

Şimdi bir çocuğun kapıya koşacağı, bir eşin bekleyişinin biteceği, bir anneyle babanın evladına yeniden sarılacağı an yaklaşıyor.

Geride emeklerimiz ve hatıralarımız kaldı.
Önümüzde memleket, kapımızda sevdiklerimiz var.

Görev tamam.
Şafak sıfır.
İstikamet: Yuva.`;
const SURE=100; // saniye: başlıktan son satırlara kadar
const CSS=`#film{position:fixed;inset:0;z-index:8;color:#ffd84a;font-family:Barlow,system-ui,sans-serif;background:#000;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;opacity:0;transition:opacity 1.2s}
#film canvas{position:absolute;inset:0;width:100%;height:100%}
#sahne{position:absolute;inset:0;overflow:hidden;perspective:var(--p);perspective-origin:50% 30%;-webkit-mask-image:linear-gradient(transparent 9%,#000 38%);mask-image:linear-gradient(transparent 9%,#000 38%)}
#duzlem{position:absolute;bottom:0;left:50%;width:var(--w);height:0;margin-left:calc(var(--w)/-2);transform-style:preserve-3d;transform-origin:50% 100%;transform:rotateX(26deg)}
/* Her paragraf ayrı katman: uzun metin telefonun belleğini zorlamasın */
#duzlem p{position:absolute;top:0;left:0;width:100%;margin:0;white-space:pre-line;font-weight:600;font-size:var(--f);line-height:1.38;text-align:center;text-wrap:pretty;will-change:transform;backface-visibility:hidden;transition:opacity 1.5s}
#duzlem .bas{font:700 calc(var(--f)*1.75)/1.12 'Barlow Condensed','Avenir Next Condensed','Arial Narrow',sans-serif}
#duzlem .son{font:700 calc(var(--f)*1.6)/1.35 'Barlow Condensed','Avenir Next Condensed','Arial Narrow',sans-serif}
#gec{min-height:44px;padding:0 20px;border-radius:22px;border:1.5px solid #ffd84a88;background:#000a;color:#ffd84a;font:600 16px Barlow,system-ui,sans-serif;cursor:pointer;position:absolute;right:14px;top:14px}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
window.film=function(alan,bitince){
  const $=i=>document.getElementById(i);if($('film'))return;
  const W=innerWidth,H=innerHeight,kok=document.createElement('div');kok.id='film';
  kok.innerHTML='<canvas></canvas><div id="sahne"><div id="duzlem"></div></div><button id="gec">Geç</button>';
  kok.style.setProperty('--w',Math.min(W*.9,H*.95,760)+'px');kok.style.setProperty('--f',Math.min(W*.058,H*.05,40)+'px');kok.style.setProperty('--p',Math.max(H*.62,300)+'px');
  document.body.append(kok);
  const c=kok.querySelector('canvas'),o=Math.min(2,devicePixelRatio||1),x=c.getContext('2d');c.width=W*o;c.height=H*o;
  for(let i=0;i<W*H/1500;i++){x.globalAlpha=.25+Math.random()*.75;x.fillStyle=['#fff','#cfe0ff','#fff2cf'][Math.random()*3|0];x.beginPath();x.arc(Math.random()*W*o,Math.random()*H*o,(Math.random()**3*1.3+.4)*o,0,7);x.fill()}
  const P=METIN.replace(/\{\{(\w+)\}\}/g,(m,k)=>alan[k]??m).split(/\n\s*\n/).map((t,i,a)=>{const p=document.createElement('p');p.textContent=t;if(!i)p.className='bas';if(i===a.length-1)p.className='son';$('duzlem').append(p);return p});
  const f=parseFloat(getComputedStyle(P[1]).fontSize);let y=0;
  const yer=P.map((p,i)=>{const e={p,y,h:p.offsetHeight,son:i===P.length-1};y+=e.h+f*(i?1.25:2.2);return e});
  const sonY=yer.at(-1),dur=sonY.y+sonY.h/2+H*.62,hiz=dur/SURE; // son satırlar ekranın ortasında durur
  let kapali=false,t0=null,sonT=null,yol=0,kilit=null;
  navigator.wakeLock?.request('screen').then(k=>{kilit=k;if(kapali)k.release()}).catch(()=>{});try{window.Kabuk?.ekranAcik(true)}catch{} // ekran kararmasın
  const kapat=()=>{if(kapali)return;kapali=true;kilit?.release();try{window.Kabuk?.ekranAcik(false)}catch{}kok.style.opacity=0;setTimeout(()=>{kok.remove();bitince()},1200)};
  $('gec').onclick=kapat;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!kapali)kok.style.opacity=1}));
  const kare=t=>{if(kapali)return;const dt=sonT===null?0:Math.min(.1,(t-sonT)/1000);sonT=t;yol=Math.min(dur,yol+dt*hiz);
    for(const e of yer){const u=e.y-yol,g=u<H*.15&&u+e.h>-H*4;if(e.g!==g){e.g=g;e.p.style.visibility=g?'':'hidden'}if(g)e.p.style.transform=`translate3d(0,${u.toFixed(2)}px,0)`}
    if(yol>=dur){if(t0===null){t0=t;for(const e of yer)if(!e.son)e.p.style.opacity=0}if(t-t0>6000)return kapat()}
    requestAnimationFrame(kare)};
  requestAnimationFrame(kare);
};
}
