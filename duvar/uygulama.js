(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const oku = (a, y) => { try { return JSON.parse(localStorage.getItem('duvar.' + a)) ?? y; } catch { return y; } };
  const yaz = (a, v) => { try { localStorage.setItem('duvar.' + a, JSON.stringify(v)); } catch { /* yer yoksa yalnız bu oturumda kalır */ } };
  const video = $('#video'), tuval = $('#cizim'), cx = tuval.getContext('2d'), mercek = $('#mercek'), mx = mercek.getContext('2d');

  // Paylaşılan durum: silüet (zs) ve yerleşim (zk) ayrı ayrı tarihlenir, yeni olan kazanır.
  const S = Object.assign({ zs: 0, boy: 500, ...Siluet.agac(), zk: 0, k: null, kilit: false, va: 0 }, oku('siluet', {}), oku('yer', {}));
  const G = Object.assign({ stil: 'ikisi', renk: '#ff1f6b', kalin: 2.5, saydam: 35, izgara: true }, oku('gorunum', {}));
  let rol = null, bag = null, akis = null, gizli = false, onceki = null, kirli = true, uyanik = null;
  let bak = { s: 1, x: 0, y: 0 }, kutu = { x: 0, y: 0, w: 1, h: 1 };

  // ---- Yerleşim hesabı ----
  const vo = () => video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 0;
  function ilkYer() { const a = vo() || 9 / 16; let h = .8, w = h * S.oran / a; if (w > .85) { w = .85; h = w * a / S.oran; } const x = (1 - w) / 2, y = (1 - h) / 2; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  const ekrana = ([x, y]) => [bak.x + bak.s * (kutu.x + x * kutu.w), bak.y + bak.s * (kutu.y + y * kutu.h)];
  const videoya = (X, Y) => [((X - bak.x) / bak.s - kutu.x) / kutu.w, ((Y - bak.y) / bak.s - kutu.y) / kutu.h];
  function olc() {
    const W = innerWidth, H = innerHeight, d = Math.min(3, devicePixelRatio || 1), a = vo() || 9 / 16;
    if (tuval.width !== Math.round(W * d) || tuval.height !== Math.round(H * d)) { tuval.width = Math.round(W * d); tuval.height = Math.round(H * d); }
    let w = W, h = W / a; if (h > H) { h = H; w = H * a; }
    kutu = { x: (W - w) / 2, y: (H - h) / 2, w, h }; sinirla();
  }
  function sinirla() {
    bak.s = Math.max(1, Math.min(12, bak.s)); if (bak.s < 1.01) bak = { s: 1, x: 0, y: 0 };
    const e = (o, b, n, E) => { const u = bak.s * n, bas = bak.s * b; return u <= E ? (E - u) / 2 - bas : Math.min(-bas, Math.max(E - u - bas, o)); };
    bak.x = e(bak.x, kutu.x, kutu.w, innerWidth); bak.y = e(bak.y, kutu.y, kutu.h, innerHeight);
    video.style.width = kutu.w + 'px'; video.style.height = kutu.h + 'px';
    video.style.transform = `translate(${bak.x + bak.s * kutu.x}px,${bak.y + bak.s * kutu.y}px) scale(${bak.s})`;
    $('#bTumu').hidden = bak.s === 1; kirli = true;
  }

  // ---- Çizim ----
  const adim = () => S.boy >= 300 ? 100 : S.boy >= 150 ? 50 : S.boy >= 60 ? 20 : 10;
  function yolCiz(c, yol, f) { c.beginPath(); for (const p of yol) { for (let i = 0; i < p.length; i += 2) { const q = f(p[i], p[i + 1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); } }
  function ciz() {
    const d = tuval.width / innerWidth; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight);
    if (!S.k || !vo()) return;
    const kose = S.k.map(ekrana), f = Siluet.perspektif(kose);
    if (!gizli) {
      yolCiz(cx, S.yol, f); cx.lineJoin = 'round';
      if (G.stil !== 'hat') { cx.globalAlpha = G.saydam / 100; cx.fillStyle = G.renk; cx.fill('evenodd'); cx.globalAlpha = 1; }
      if (G.stil !== 'dolu') { cx.lineWidth = G.kalin + 2; cx.strokeStyle = G.renk === '#ffffff' ? '#0009' : '#fff9'; cx.stroke(); cx.lineWidth = G.kalin; cx.strokeStyle = G.renk; cx.stroke(); }
      if (G.izgara) artilar(f);
    }
    const r = S.kilit ? 9 : 24;
    kose.forEach(([x, y], i) => {
      for (const [w, c] of [[4, '#000a'], [2, '#ffb627']]) {
        cx.lineWidth = w; cx.strokeStyle = c; cx.beginPath(); if (!S.kilit) cx.arc(x, y, r, 0, 7);
        cx.moveTo(x - r, y); cx.lineTo(x - 3, y); cx.moveTo(x + 3, y); cx.lineTo(x + r, y); cx.moveTo(x, y - r); cx.lineTo(x, y - 3); cx.moveTo(x, y + 3); cx.lineTo(x, y + r); cx.stroke();
      }
    });
  }
  function artilar(f) {
    const a = adim(), en = S.boy * S.oran, n = Math.floor(en / a + .001), m = Math.floor(S.boy / a + .001);
    cx.font = '700 12px -apple-system,sans-serif'; cx.textBaseline = 'top'; cx.lineJoin = 'round';
    const p0 = f(0, 1), p1 = f(Math.min(1, a / en), 1), yaziVar = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 34, u = .06 * a;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const U = i * a / en, V = 1 - j * a / S.boy, q = [f(U - u / en, V), f(U + u / en, V), f(U, V - u / S.boy), f(U, V + u / S.boy)], o = f(U, V);
      if (o[0] < -40 || o[1] < -40 || o[0] > innerWidth + 40 || o[1] > innerHeight + 40) continue;
      for (const [w, c] of [[4, '#fffc'], [2, '#0a7d33']]) { cx.lineWidth = w; cx.strokeStyle = c; cx.beginPath(); cx.moveTo(...q[0]); cx.lineTo(...q[1]); cx.moveTo(...q[2]); cx.lineTo(...q[3]); cx.stroke(); }
      if (yaziVar) { const s = String.fromCharCode(65 + i % 26) + j; cx.lineWidth = 3; cx.strokeStyle = '#fffc'; cx.strokeText(s, o[0] + 4, o[1] + 3); cx.fillStyle = '#0a7d33'; cx.fillText(s, o[0] + 4, o[1] + 3); }
    }
  }
  (function don() { if (kirli && rol) { kirli = false; ciz(); if (tut && tut.t === 'kose') buyutec(); } requestAnimationFrame(don); })();

  function buyutec() { // köşe taşırken altındaki bandı büyütür
    const [x, y] = S.k[tut.i], [X, Y] = ekrana(S.k[tut.i]), vw = video.videoWidth, vh = video.videoHeight, n = 340 / 5 / Math.max(1, bak.s) * (vw / kutu.w);
    mx.fillStyle = '#000'; mx.fillRect(0, 0, 340, 340); try { mx.drawImage(video, x * vw - n / 2, y * vh - n / 2, n, n, 0, 0, 340, 340); } catch { /* kare henüz yok */ }
    for (const [w, c] of [[5, '#000a'], [2, '#ffb627']]) { mx.lineWidth = w; mx.strokeStyle = c; mx.beginPath(); mx.moveTo(0, 170); mx.lineTo(155, 170); mx.moveTo(185, 170); mx.lineTo(340, 170); mx.moveTo(170, 0); mx.lineTo(170, 155); mx.moveTo(170, 185); mx.lineTo(170, 340); mx.stroke(); }
    mercek.hidden = false; const sag = X < innerWidth / 2, ust = Y > innerHeight / 2;
    mercek.style.left = (sag ? innerWidth - 182 : 12) + 'px'; mercek.style.top = (ust ? 76 : innerHeight - 270) + 'px';
  }

  // ---- Dokunma: iki parmak görüntüyü büyütür, tek parmak köşeyi/silüeti taşır ----
  const parmak = new Map(); let tut = null, cim = null;
  const icinde = (x, y) => { const k = S.k.map(ekrana); return k.every((a, i) => { const b = k[(i + 1) % 4]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0; }); };
  tuval.addEventListener('pointerdown', e => {
    e.preventDefault(); try { tuval.setPointerCapture(e.pointerId); } catch { /* yok say */ }
    parmak.set(e.pointerId, [e.clientX, e.clientY]); paneller();
    if (parmak.size === 2) { birak(); const [a, b] = [...parmak.values()]; cim = { u: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b: { ...bak } }; return; }
    if (parmak.size > 2) return;
    const x = e.clientX, y = e.clientY; tut = { t: 'kaydir', x, y, b: { ...bak } };
    if (!S.kilit && S.k) {
      const u = S.k.map(ekrana).map(p => Math.hypot(p[0] - x, p[1] - y)), i = u.indexOf(Math.min(...u));
      if (u[i] < 46) tut = { t: 'kose', i, x, y, k: S.k.map(p => [...p]) }; else if (icinde(x, y)) tut = { t: 'hepsi', x, y, k: S.k.map(p => [...p]) };
      if (tut.k) onceki = tut.k; kirli = true;
    }
  });
  tuval.addEventListener('pointermove', e => {
    if (!parmak.has(e.pointerId)) return; parmak.set(e.pointerId, [e.clientX, e.clientY]);
    if (cim && parmak.size >= 2) { const [a, b] = [...parmak.values()], u = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = Math.max(1, Math.min(12, cim.b.s * u / cim.u)), o = s / cim.b.s; bak = { s, x: m[0] - (cim.m[0] - cim.b.x) * o, y: m[1] - (cim.m[1] - cim.b.y) * o }; sinirla(); return; }
    if (!tut) return; const dx = e.clientX - tut.x, dy = e.clientY - tut.y;
    if (tut.t === 'kaydir') { bak = { s: tut.b.s, x: tut.b.x + dx, y: tut.b.y + dy }; sinirla(); return; }
    if (S.kilit) return birak();
    const vx = dx / bak.s / kutu.w, vy = dy / bak.s / kutu.h, k = tut.k.map((p, i) => tut.t === 'hepsi' || i === tut.i ? [p[0] + vx, p[1] + vy] : p);
    yerDegis(k);
  });
  function birak() { if (tut && tut.k) yerYolla(true); tut = null; mercek.hidden = true; kirli = true; }
  for (const o of ['pointerup', 'pointercancel']) tuval.addEventListener(o, e => { parmak.delete(e.pointerId); if (parmak.size < 2) cim = null; birak(); });
  for (const o of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(o, e => e.preventDefault());

  function yerDegis(k) { if (!Siluet.gecerli(k)) return; if (k.some(p => p[0] < -1 || p[0] > 2 || p[1] < -1 || p[1] > 2)) return; S.k = k; S.va = vo(); S.zk = Date.now(); kirli = true; yerYolla(); }
  let sonYol = 0, yolZil = 0;
  const yerPaket = () => ({ t: 'yer', zk: S.zk, k: S.k, kilit: S.kilit, va: S.va }), siluetPaket = () => ({ t: 'siluet', zs: S.zs, boy: S.boy, oran: S.oran, yol: S.yol });
  function yerYolla(hemen) { clearTimeout(yolZil); const f = Date.now() - sonYol; if (!hemen && f < 40) { yolZil = setTimeout(() => yerYolla(true), 40 - f); return; } sonYol = Date.now(); if (bag) bag.yolla(yerPaket()); if (hemen) yaz('yer', { zk: S.zk, k: S.k, kilit: S.kilit, va: S.va }); }
  const siluetSakla = () => yaz('siluet', { zs: S.zs, boy: S.boy, oran: S.oran, yol: S.yol });
  function olcekle(o) { if (!S.k || S.kilit) return; onceki = S.k; const m = Siluet.perspektif(S.k)(.5, .5); yerDegis(S.k.map(p => [m[0] + (p[0] - m[0]) * o, m[1] + (p[1] - m[1]) * o])); yerYolla(true); }

  const sayi = v => typeof v === 'number' && isFinite(v);
  function mesaj(m, kimden) {
    if (m.t === 'yer' && m.zk > S.zk && Array.isArray(m.k) && m.k.length === 4 && m.k.every(p => p.length === 2 && p.every(sayi)) && Siluet.gecerli(m.k)) { S.k = m.k; S.zk = m.zk; S.kilit = !!m.kilit; S.va = m.va; yaz('yer', { zk: S.zk, k: S.k, kilit: S.kilit, va: S.va }); if (rol === 'kamera') bag.yolla(yerPaket(), kimden); }
    else if (m.t === 'siluet' && m.zs > S.zs && Array.isArray(m.yol) && sayi(m.oran) && sayi(m.boy)) { Object.assign(S, { zs: m.zs, boy: m.boy, oran: m.oran, yol: m.yol }); siluetSakla(); if (rol === 'kamera') bag.yolla(siluetPaket(), kimden); }
    else return;
    arayuz(); kirli = true;
  }
  const tanis = yolla => { if (S.zs) yolla(siluetPaket()); if (S.k && S.zk) yolla(yerPaket()); };

  // ---- Arayüz ----
  function arayuz() { $$('#alt [data-m]').forEach(b => b.hidden = b.dataset.m !== (S.kilit ? 'ciz' : 'ayar')); $('#bGizle').setAttribute('aria-pressed', gizli); $('#bGizle').textContent = gizli ? 'Göster' : 'Gizle'; }
  const paneller = ac => { $$('.panel').forEach(p => p.hidden = p.id !== ac); $('#alt').style.visibility = ac ? 'hidden' : ''; };
  function durum(m, c) { const d = $('#durum'); d.className = c || ''; d.lastElementChild.textContent = m; }
  let bilZil; function bildir(m, sure = 7000) { const b = $('#bildiri'); clearTimeout(bilZil); b.hidden = !m; b.textContent = m || ''; if (m && sure) bilZil = setTimeout(() => b.hidden = true, sure); }
  $$('[data-kapat]').forEach(b => b.onclick = () => paneller());
  $('#bKucult').onclick = () => olcekle(1 / 1.02); $('#bBuyut').onclick = () => olcekle(1.02);
  $('#bGeri').onclick = () => { if (!onceki) return bildir('Geri alınacak bir hareket yok.', 2500); const e = S.k; yerDegis(onceki); onceki = e; yerYolla(true); };
  const kilit = v => { if (v) { if (!S.k) return; } else onceki = S.k; S.kilit = v; S.zk = Date.now(); yerYolla(true); arayuz(); kirli = true; };
  $('#bKilitle').onclick = () => kilit(true); $('#bAc').onclick = () => kilit(false);
  $('#bGizle').onclick = () => { gizli = !gizli; arayuz(); kirli = true; };
  $('#bTumu').onclick = () => { bak = { s: 1, x: 0, y: 0 }; sinirla(); };
  $('#bGorunum').onclick = () => { gorunum(); paneller('pGorunum'); };

  const RENK = { '#ff1f6b': 'Pembe', '#00c2ff': 'Mavi', '#39e639': 'Yeşil', '#ffe100': 'Sarı', '#ffffff': 'Beyaz', '#000000': 'Siyah' };
  $('#renk').innerHTML = Object.entries(RENK).map(([c, a]) => `<button class="renk" data-v="${c}" aria-label="${a}" style="background:${c}"></button>`).join('');
  function gorunum() { yaz('gorunum', G); $$('#stil button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === G.stil)); $$('#renk button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === G.renk)); $('#izgara').setAttribute('aria-pressed', G.izgara); $('#izgara').textContent = `Ölçü işaretleri (${adim()} cm arayla)`; $('#kalin').value = G.kalin; $('#saydam').value = G.saydam; kirli = true; }
  $$('#stil button').forEach(b => b.onclick = () => { G.stil = b.dataset.v; gorunum(); }); $$('#renk button').forEach(b => b.onclick = () => { G.renk = b.dataset.v; gorunum(); });
  $('#izgara').onclick = () => { G.izgara = !G.izgara; gorunum(); }; $('#kalin').oninput = e => { G.kalin = +e.target.value; gorunum(); }; $('#saydam').oninput = e => { G.saydam = +e.target.value; gorunum(); };

  // ---- Silüet seçimi ----
  let ham = null, taslak = null, ters = false;
  const metre = v => (v / 100).toFixed(2).replace('.', ',') + ' m';
  function onizle() {
    const c = $('#onizleme'), x = c.getContext('2d'), h = c.height - 40, o = taslak ? Math.min(h, (c.width - 40) / taslak.oran) : 0; x.clearRect(0, 0, c.width, c.height);
    const boy = +$('#boy').value; $('#siluetTamam').disabled = !taslak || !(boy >= 20 && boy <= 3000);
    if (!taslak) { $('#olcu').textContent = 'Bu ayarda şekil bulunamadı. Koyuluk sınırını değiştir.'; return; }
    const w = o * taslak.oran, X = (c.width - w) / 2, Y = (c.height - o) / 2; yolCiz(x, taslak.yol, (u, v) => [X + u * w, Y + v * o]); x.fillStyle = '#14181b'; x.fill('evenodd');
    const en = boy * taslak.oran; $('#olcu').innerHTML = boy >= 20 ? `Bant dikdörtgeni: <b>${metre(en)} en × ${metre(boy)} boy</b><br>Çapraz kontrol: <b>${metre(Math.hypot(en, boy))}</b> (iki çapraz eşitse köşeler diktir)` : 'Yüksekliği cm olarak yaz.';
  }
  const hesapla = () => { if (ham) taslak = Siluet.yollar(ham, +$('#esik').value, ters); onizle(); };
  $('#bSiluet').onclick = () => { ham = null; ters = false; $('#ters').setAttribute('aria-pressed', false); $('#ters').disabled = true; $('#esikAlani').hidden = true; taslak = { oran: S.oran, yol: S.yol }; $('#boy').value = S.boy; paneller('pSiluet'); onizle(); };
  $('#resimSec').onclick = () => $('#dosya').click();
  $('#dosya').onchange = e => {
    const d = e.target.files[0]; e.target.value = ''; if (!d) return; const u = URL.createObjectURL(d), r = new Image();
    r.onload = () => { ham = Siluet.gri(r, r.naturalWidth, r.naturalHeight); URL.revokeObjectURL(u); $('#esik').value = Siluet.esikBul(ham); $('#esikAlani').hidden = false; $('#ters').disabled = false; hesapla(); };
    r.onerror = () => { URL.revokeObjectURL(u); bildir('Bu dosya resim olarak açılamadı. PNG veya JPG dene.'); }; r.src = u;
  };
  let esZil; $('#esik').oninput = () => { clearTimeout(esZil); esZil = setTimeout(hesapla, 60); };
  $('#ters').onclick = () => { ters = !ters; $('#ters').setAttribute('aria-pressed', ters); hesapla(); }; $('#boy').oninput = onizle;
  $('#siluetTamam').onclick = () => {
    const eski = S.oran; Object.assign(S, { oran: taslak.oran, yol: taslak.yol, boy: +$('#boy').value, zs: Date.now() }); siluetSakla(); if (bag) bag.yolla(siluetPaket());
    if (Math.abs(eski / S.oran - 1) > .01) { onceki = null; yerDegis(ilkYer()); yerYolla(true); } paneller(); kirli = true;
  };

  // ---- Görüntü ----
  function videoHazir() {
    if (!vo()) return; olc(); if (!S.k) { S.k = ilkYer(); S.va = vo(); }
    else if (S.va && Math.abs(vo() / S.va - 1) > .05) bildir('Görüntünün yönü yerleştirdiğin zamankinden farklı. iPad’i aynı yönde (dik/yatık) koy ya da silüeti yeniden oturt.', 0);
    else bildir(); kirli = true;
  }
  video.addEventListener('loadedmetadata', videoHazir); video.addEventListener('resize', videoHazir);
  addEventListener('resize', () => { olc(); kirli = true; });
  const oynat = a => { video.srcObject = a; video.play().catch(() => bildir('Görüntüyü başlatmak için ekrana dokun.', 0)); };
  $('#sahne').addEventListener('pointerup', () => { if (video.srcObject && video.paused) video.play().then(() => bildir()).catch(() => {}); });
  async function uyanikTut() { try { if (navigator.wakeLock && document.visibilityState === 'visible') uyanik = await navigator.wakeLock.request('screen'); } catch { /* desteklenmiyor */ } }
  const birakUyku = () => { try { uyanik && uyanik.release(); } catch { /* yok say */ } uyanik = null; };

  const kameraAc = () => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 24, max: 30 } } });
  function izle(a) { a.getVideoTracks()[0].addEventListener('ended', kameraTazele); try { a.getVideoTracks()[0].contentHint = 'detail'; } catch { /* desteklenmiyor */ } }
  let taze = false;
  async function kameraTazele() { if (rol !== 'kamera' || taze || document.visibilityState !== 'visible') return; const t = akis && akis.getVideoTracks()[0]; if (t && t.readyState === 'live' && !t.muted) return; taze = true; try { const y = await kameraAc(); akis && akis.getTracks().forEach(t => t.stop()); akis = y; izle(akis); oynat(akis); bag && bag.izDegis(akis); } catch { bildir('Kamera durdu. Sayfayı yenile.', 0); } taze = false; }
  document.addEventListener('visibilitychange', () => { if (!rol || document.visibilityState !== 'visible') return; uyanikTut(); if (video.srcObject) video.play().catch(() => {}); setTimeout(kameraTazele, 700); });

  function sahne(r) { rol = r; $('#giris').hidden = true; $('#sahne').hidden = false; $('#qrAc').hidden = r !== 'kamera'; arayuz(); paneller(); olc(); uyanikTut(); }

  async function kameraOl() {
    if (rol) return;
    if (!navigator.mediaDevices) return alert('Bu tarayıcı kamerayı açamıyor. Sayfayı Safari ile aç.');
    try { akis = await kameraAc(); } catch (h) { return alert(h.name === 'NotAllowedError' ? 'Kamera izni verilmedi. Sayfayı yenileyip “İzin Ver” seç.' : 'Kamera açılamadı: ' + h.message); }
    sahne('kamera'); izle(akis); oynat(akis); yayin(oku('kod', null) || Baglanti.yeniKod()); paneller('pQr');
  }
  let onceSay = 0;
  async function yayin(kod) {
    yaz('kod', kod); $('#kodyazi').textContent = kod.slice(0, 4) + ' ' + kod.slice(4);
    const q = qrcode(0, 'M'); q.addData(`${location.origin}${location.pathname}#oda=${kod}`); q.make();
    const c = $('#qr'), x = c.getContext('2d'), n = q.getModuleCount(), b = Math.floor(c.width / n), p = (c.width - b * n) / 2; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(p + j * b, p + i * b, b, b);
    bag && bag.kapat(); bag = null; durum('Hazırlanıyor', 'bekle');
    bag = await Baglanti.kamera(kod, akis, { mesaj, yeni: tanis, durum: (n, var_) => { n ? durum(n === 1 ? 'Ekran bağlı' : n + ' ekran bağlı', 'iyi') : durum(var_ ? 'Ekran bekleniyor' : 'İnternete bağlanıyor', 'bekle'); if (n > onceSay && !$('#pQr').hidden) paneller(); onceSay = n; } });
  }
  $('#qrAc').onclick = () => paneller('pQr'); $('#yeniKod').onclick = () => yayin(Baglanti.yeniKod());

  async function ekranOl(kod) {
    if (rol) return; yaz('sonKod', kod); sahne('ekran'); let bas = Date.now(), olmadi = 0;
    const D = {
      sunucu: ['İnternete bağlanıyor', 'bekle'], araniyor: ['iPad aranıyor', 'bekle'], baglaniyor: ['Bağlanıyor', 'bekle'], bagli: ['Canlı', 'iyi'], koptu: ['Koptu, yeniden bağlanıyor', ''], olmadi: ['Yeniden deniyor', '']
    };
    bag = await Baglanti.ekran(kod, {
      akis: oynat, mesaj, yeni: tanis, durum(a) {
        durum(...D[a]); if (a === 'bagli') { bas = 0; olmadi = 0; return bildir(); } if (a === 'koptu') bas = Date.now();
        if (a === 'olmadi') { olmadi++; bildir('Cihazlar birbirini buldu ama görüntü geçmedi. iPhone’da Kişisel Erişim Noktası’nı aç, iPad’i ona bağla.', 0); }
        else if (!olmadi && bas && Date.now() - bas > 12000) bildir(a === 'sunucu' ? 'İnternete ulaşılamıyor. İlk bağlantı için internet gerekli.' : 'iPad bulunamadı. iPad’de kamera sayfası açık mı, kod aynı mı?', 0);
      }
    });
  }
  $('#rolKamera').onclick = kameraOl;
  $('#rolEkran').onclick = () => { $('#kodAlani').hidden = false; $('#kodGir').value = oku('sonKod', ''); $('#kodGir').focus(); };
  const kodla = () => { const k = Baglanti.kodDuzelt($('#kodGir').value); k.length === 8 ? ekranOl(k) : alert('Kod 8 haneli olmalı.'); };
  $('#baglan').onclick = kodla; $('#kodGir').onkeydown = e => e.key === 'Enter' && kodla();
  $('#cik').onclick = () => { bag && bag.kapat(); akis && akis.getTracks().forEach(t => t.stop()); birakUyku(); setTimeout(() => { history.replaceState(null, '', location.pathname + location.search); location.reload(); }, 250); };

  $('#surumYazi').textContent = window.SURUM; arayuz();
  const linkle = () => { const k = Baglanti.kodDuzelt((/oda=([^&]+)/.exec(location.hash) || [])[1]); if (k.length === 8) rol ? location.reload() : ekranOl(k); };
  addEventListener('hashchange', linkle); linkle();
  window.DUVAR = { S, G, ekrana, get bak() { return bak; } };
})();
