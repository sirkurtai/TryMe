'use strict';
const $ = id => document.getElementById(id);
const sahne = $('sahne'), tuval = $('tuval'), ciz = tuval.getContext('2d');
let ws, D = { sekmeler: [] }, zekaAnahtari = '', durak = false, gunluk = [], odak = null, deneme = 0, yukKimlik = null, secilenDosya = null;
const sakla = { al: k => { try { return localStorage.getItem(k); } catch { return null; } }, koy: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

// Anahtar bağlantının # bölümündedir; sunucu kayıtlarına düşmez. Adreste kalır ki sayfa ana ekrana
// eklenince ya da başka tarayıcıya kopyalanınca yeniden sorulmasın (her tarayıcının hafızası ayrıdır).
const tamAdres = () => `${location.origin}/#a=${encodeURIComponent(anahtar)}`;
function anahtarKoy(a) { anahtar = a; sakla.koy('anahtar', a); history.replaceState(null, '', a ? tamAdres() : '/'); }
let anahtar = new URLSearchParams(location.hash.slice(1)).get('a') || sakla.al('anahtar');
if (anahtar) anahtarKoy(anahtar);

const el = (tag, o = {}, ...c) => { const e = Object.assign(document.createElement(tag), o); e.append(...c); return e; };
const yolla = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
function bildir(m, ms = 4500) { const d = el('div', { textContent: m }); $('bildirim').append(d); setTimeout(() => d.remove(), ms); while ($('bildirim').children.length > 3) $('bildirim').firstChild.remove(); }

/* ---------- bağlantı ---------- */
function baglan() {
  if (!anahtar) return kapi('Anahtar, GitHub sayfasında HAZIR yazısının altındaki “Anahtar sorarsa” satırında.');
  if (ws && ws.readyState < 2) return;
  const w = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/canli');
  w.binaryType = 'blob';
  w.onopen = () => yolla({ t: 'gir', a: anahtar });
  w.onmessage = e => { if (w !== ws) return; if (typeof e.data !== 'string') return kare(e.data); gelen(JSON.parse(e.data)); };
  w.onclose = e => {
    if (w !== ws) return;
    if (e.code === 4003) { anahtarKoy(null); return kapi('Anahtar yanlış. Yeniden gir.'); }
    zekaYaz('Bağlantı koptu, yeniden bağlanıyor…');
    setTimeout(baglan, Math.min(8000, 700 * 2 ** deneme++));
  };
}
function kapi(m) { $('kapi').hidden = false; $('kapiYazi').textContent = m; }
$('kapiForm').onsubmit = e => { e.preventDefault(); const a = $('kapiGir').value.trim(); if (!a) return; anahtarKoy(a); $('kapi').hidden = true; $('kapiGir').value = ''; baglan(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { deneme = 0; if (!ws || ws.readyState > 1) baglan(); else boyut(true); } });

function gelen(m) {
  if (m.t === 'hosgeldin') { deneme = 0; zekaAnahtari = m.zeka; gunluk = m.gunluk; durak = m.durak; zekaCiz(); boyut(true); }
  else if (m.t === 'durum') { const once = D.aktif; D = m; if (once !== m.aktif) yakin(1, 0, 0); cubukCiz(); }
  else if (m.t === 'zeka') { gunluk.push(m); if (gunluk.length > 60) gunluk.shift(); zekaCiz(); }
  else if (m.t === 'durak') { durak = m.durak; zekaCiz(); }
  else if (m.t === 'olcu') { if (!document.hidden) boyut(true); }
  else if (m.t === 'bilgi') bildir(m.m);
  else if (m.t === 'odak') odakla(m.o);
  else if (m.t === 'imlec') imlec(m.x, m.y);
  else if (m.t === 'diyalog') diyalog(m);
  else if (m.t === 'diyalogBitti') { if (panelTuru === 'diyalog') kapat(); }
  else if (m.t === 'dosya') dosyaGeldi(m);
  else if (m.t === 'secici') dosyaIste(m);
  else if (m.t === 'yukle') { yukKimlik = m.id; dosyaGonder(); }
}

/* ---------- görüntü ---------- */
async function kare(b) {
  try {
    const r = await createImageBitmap(b);
    if (tuval.width !== r.width || tuval.height !== r.height) { tuval.width = r.width; tuval.height = r.height; }
    ciz.drawImage(r, 0, 0); r.close();
  } catch {}
  yolla({ t: 'al' });
}
let ayarli = '';
function boyut(zorla) {
  if (!$('yaziForm').hidden || !$('adresForm').hidden || !$('panel').hidden) return; // klavye açıkken sayfa küçülmesin
  const w = sahne.clientWidth, h = sahne.clientHeight, k = w + 'x' + h;
  if (!w || !h || (!zorla && k === ayarli)) return;
  ayarli = k; yolla({ t: 'gorunum', w, h, kalite: sakla.al('kalite') || 'normal', saat: Intl.DateTimeFormat().resolvedOptions().timeZone });
}
let bz; addEventListener('resize', () => { clearTimeout(bz); bz = setTimeout(boyut, 300); });
let Z = 1, X = 0, Y = 0;
function yakin(z, x, y) {
  const w = sahne.clientWidth, h = sahne.clientHeight;
  Z = Math.min(5, Math.max(1, z)); X = Math.min(0, Math.max(w - w * Z, x)); Y = Math.min(0, Math.max(h - h * Z, y));
  tuval.style.transform = `translate(${X}px,${Y}px) scale(${Z})`;
}
const cevir = (x, y) => ({ x: (x - X) / Z * (D.gw || 1) / sahne.clientWidth, y: (y - Y) / Z * (D.gh || 1) / sahne.clientHeight });
function imlec(x, y) {
  const i = $('imlec');
  i.style.left = x * sahne.clientWidth / (D.gw || 1) * Z + X + 'px'; i.style.top = y * sahne.clientHeight / (D.gh || 1) * Z + Y + 'px';
  i.classList.remove('vur'); void i.offsetWidth; i.classList.add('vur');
}

/* ---------- dokunma: dokun, kaydır, iki parmakla yakınlaştır, basılı tutup sürükle ---------- */
const P = new Map(); let g = null, atalet = 0, birikim = null;
const konum = e => { const r = sahne.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function kaydir(p, dx, dy) {
  if (birikim) { birikim.dx += dx; birikim.dy += dy; return; }
  birikim = { ...cevir(p.x, p.y), dx, dy };
  setTimeout(() => { const o = (D.gw || 1) / sahne.clientWidth / Z, b = birikim; birikim = null; if (Math.abs(b.dx) + Math.abs(b.dy) > .5) yolla({ t: 'kaydir', x: b.x, y: b.y, dx: b.dx * o, dy: b.dy * o }); }, 50);
}
sahne.addEventListener('pointerdown', e => {
  if (!e.isPrimary && P.size === 0) return;
  try { sahne.setPointerCapture(e.pointerId); } catch {}
  cancelAnimationFrame(atalet);
  // Başka bir cihaz ekranı kendi ölçüsüne almışsa ilk dokunuş ölçüyü geri alır.
  if (P.size === 0 && !D.masaustu && $('panel').hidden && Math.abs(D.gw - sahne.clientWidth) > 1) return boyut(true);
  const k = konum(e); P.set(e.pointerId, k);
  if (P.size === 1) {
    g = { tur: 'bekle', bas: k, son: k, z: performance.now(), vx: 0, vy: 0 };
    g.uzun = setTimeout(() => { if (g?.tur === 'bekle') { g.tur = 'surukle'; navigator.vibrate?.(15); yolla({ t: 'bas', ...cevir(k.x, k.y) }); imlecYerel(k); } }, 550);
  } else if (P.size === 2 && g) {
    clearTimeout(g.uzun); if (g.tur === 'surukle') yolla({ t: 'birak', ...cevir(g.son.x, g.son.y) });
    const [a, b] = [...P.values()]; g = { tur: 'yakin', u: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: Z, ix: ((a.x + b.x) / 2 - X) / Z, iy: ((a.y + b.y) / 2 - Y) / Z };
  }
});
function imlecYerel(k) { const c = cevir(k.x, k.y); imlec(c.x, c.y); }
sahne.addEventListener('pointermove', e => {
  if (!P.has(e.pointerId) || !g) return;
  const k = konum(e); P.set(e.pointerId, k);
  if (g.tur === 'yakin') {
    if (P.size < 2) return;
    const [a, b] = [...P.values()], z = Math.min(5, Math.max(1, g.z0 * Math.hypot(a.x - b.x, a.y - b.y) / g.u));
    return yakin(z, (a.x + b.x) / 2 - g.ix * z, (a.y + b.y) / 2 - g.iy * z);
  }
  if (g.tur === 'bekle') { if (Math.hypot(k.x - g.bas.x, k.y - g.bas.y) < 9) return; clearTimeout(g.uzun); g.tur = 'kaydir'; g.son = k; g.t = performance.now(); return; }
  const dx = g.son.x - k.x, dy = g.son.y - k.y; g.son = k;
  if (g.tur === 'surukle') { const n = performance.now(); if (n - (g.yol || 0) > 40) { g.yol = n; yolla({ t: 'tasi', ...cevir(k.x, k.y) }); } return; }
  const n = performance.now(), dt = Math.max(8, n - g.t); g.t = n; g.vx = .6 * g.vx + .4 * dx / dt; g.vy = .6 * g.vy + .4 * dy / dt;
  tasi(k, dx, dy);
});
// Yakınken önce görüntü kayar, kenara gelince sayfa kayar.
function tasi(k, dx, dy) { const x = X, y = Y; if (Z > 1) yakin(Z, X - dx, Y - dy); kaydir(k, dx - (x - X), dy - (y - Y)); }
function bitir(e) {
  if (!P.delete(e.pointerId) || !g) return;
  clearTimeout(g.uzun); const s = g;
  if (s.tur === 'yakin') { if (P.size === 0) g = null; return; }
  g = null;
  if (s.tur === 'surukle') return yolla({ t: 'birak', ...cevir(s.son.x, s.son.y) });
  if (e.type === 'pointercancel') return;
  if (s.tur === 'bekle') { const c = cevir(s.bas.x, s.bas.y); imlec(c.x, c.y); return yolla({ t: 'dokun', ...c }); }
  let { vx, vy } = s, t = performance.now(); if (t - s.t > 90 || Math.hypot(vx, vy) < .25) return;
  const don = n => { const dt = Math.min(40, n - t); t = n; const f = Math.exp(-dt / 320); tasi(s.son, vx * dt, vy * dt); vx *= f; vy *= f; if (Math.hypot(vx, vy) > .05) atalet = requestAnimationFrame(don); };
  atalet = requestAnimationFrame(don);
}
sahne.addEventListener('pointerup', bitir); sahne.addEventListener('pointercancel', bitir);
sahne.addEventListener('wheel', e => { e.preventDefault(); const k = konum(e); kaydir(k, e.deltaX, e.deltaY); }, { passive: false });
for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());

/* ---------- çubuk ---------- */
const aktif = () => D.sekmeler.find(s => s.id === D.aktif);
const kisa = u => { try { const x = new URL(u); return x.protocol === 'about:' ? '' : x.hostname.replace(/^www\./, ''); } catch { return ''; } };
function cubukCiz() {
  const a = aktif();
  $('adresYazi').textContent = kisa(a?.url) || 'Ara veya adres yaz'; $('sekmeSay').textContent = D.sekmeler.length;
  $('yuk').classList.toggle('acik', !!a?.yukleniyor); $('bos').hidden = !(a && a.url === 'about:blank' && !a.yukleniyor);
  if (panelTuru === 'sekme') sekmeler();
}
function zekaYaz(m) { $('zekaYazi').textContent = m; }
function zekaCiz() {
  const s = gunluk[gunluk.length - 1];
  zekaYaz(durak ? 'Yapay zekâ duraklatıldı' : s && Date.now() - s.z < 90000 ? `${s.kim} ${s.ne}` : 'Yapay zekâ bekliyor');
  $('durakBtn').textContent = durak ? 'Devam ettir' : 'Duraklat'; $('zeka').classList.toggle('durak', durak);
}
setInterval(() => { if (ws?.readyState === 1) zekaCiz(); }, 15000);
$('durakBtn').onclick = () => yolla({ t: 'durak', d: !durak });
$('zekaYazi').onclick = () => panel('gunluk', el('h2', { textContent: 'Yapay zekâ ne yaptı' }),
  ...(gunluk.length ? gunluk.slice().reverse().map(k => el('p', { textContent: `${new Date(k.z).toLocaleTimeString('tr-TR')}  ${k.kim} ${k.ne}` })) : [el('p', { textContent: 'Henüz bir şey yapmadı.' })]));
$('geri').onclick = () => yolla({ t: 'geri' });
$('adres').onclick = () => { const a = aktif(); yaziKapat(); $('adresForm').hidden = false; $('ortu').hidden = false; const i = $('adresGir'); i.value = a && a.url !== 'about:blank' ? a.url : ''; i.focus(); i.select(); };
$('adresForm').onsubmit = e => { e.preventDefault(); const u = $('adresGir').value.trim(); kapat(); if (u) yolla({ t: 'git', u }); };

/* ---------- yazı kutusu ---------- */
let yg = null;
function odakla(o) {
  odak = o; $('klavye').classList.toggle('acik', o?.tur === 'yazi');
  if (o?.tur === 'liste') return listeAc(o);
  if (o?.tur === 'yazi') { if ($('yaziForm').hidden || yg?.dataset.ad !== o.ad + o.tip) yaziAc(o); } else if (!o && !$('yaziForm').hidden) yaziKapat();
}
function yaziAc(o) {
  yg = o?.cok ? el('textarea', { rows: 3 }) : el('input', { type: o?.gizli ? 'password' : 'text' });
  yg.id = 'yaziGir'; yg.dataset.ad = (o?.ad || '') + (o?.tip || ''); yg.value = o?.deger || ''; yg.autocapitalize = 'off'; yg.spellcheck = false;
  yg.autocomplete = 'off'; yg.placeholder = 'Buraya dokunup yaz';
  if (/^(email|tel|url|number)$/.test(o?.tip)) yg.inputMode = { email: 'email', tel: 'tel', url: 'url', number: 'decimal' }[o.tip];
  $('yaziYer').replaceChildren(yg); $('yaziAd').textContent = o?.ad || 'Seçili kutuya yaz'; $('yaziForm').hidden = false;
}
function yaziKapat() { $('yaziForm').hidden = true; yg?.blur(); }
$('klavye').onclick = () => { if ($('yaziForm').hidden) { yaziAc(odak?.tur === 'yazi' ? odak : null); yg.focus(); } else yaziKapat(); };
$('yaziKapat').onclick = yaziKapat; $('yaziSil').onclick = () => { yg.value = ''; yg.focus(); };
$('yaziKoy').onclick = () => { yolla({ t: 'yaz', m: yg.value }); yaziKapat(); };
$('yaziForm').onsubmit = e => { e.preventDefault(); yolla({ t: 'yaz', m: yg.value, gir: true }); yaziKapat(); };
const vv = window.visualViewport;
const klavyeYeri = () => { const k = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--klavye', k + 'px'); if (k > 60) document.documentElement.style.setProperty('--alt', '0px'); else document.documentElement.style.removeProperty('--alt'); };
if (vv) { vv.addEventListener('resize', klavyeYeri); vv.addEventListener('scroll', klavyeYeri); }

/* ---------- paneller ---------- */
let panelTuru = null;
function panel(tur, ...c) { yaziKapat(); $('adresForm').hidden = true; panelTuru = tur; $('panel').replaceChildren(...c); $('panel').scrollTop = 0; $('panel').hidden = false; $('ortu').hidden = false; }
function kapat() { panelTuru = null; $('panel').hidden = true; $('ortu').hidden = true; $('adresForm').hidden = true; $('adresGir').blur(); setTimeout(boyut, 400); }
$('ortu').onclick = () => { if (panelTuru === 'diyalog') return; if (panelTuru === 'secici') secilenDosya = null; kapat(); };
const dugme = (y, is, sinif = 'ikinci') => el('button', { textContent: y, className: sinif, onclick: is });
const oge = (y, alt, is, secili) => { const b = el('button', { className: 'oge' + (secili ? ' secili' : ''), onclick: is }, y); if (alt) b.append(el('small', { textContent: alt })); return b; };

function sekmeler() {
  const l = D.sekmeler.map(s => { const d = el('div', { className: 'sira' + (s.id === D.aktif ? ' secili' : '') },
    el('button', { onclick: () => { yolla({ t: 'sec', id: s.id }); kapat(); } }, el('span', { textContent: s.baslik || kisa(s.url) || 'Yeni sekme' }), el('small', { textContent: kisa(s.url) })),
    el('button', { className: 'x', textContent: '×', onclick: () => yolla({ t: 'kapat', id: s.id }) })); d.lastChild.setAttribute('aria-label', 'Sekmeyi kapat'); return d; });
  panel('sekme', el('h2', { textContent: 'Sekmeler' }), ...l, el('div', { className: 'dugmeler' }, dugme('Yeni sekme', () => { yolla({ t: 'yeni' }); kapat(); }, 'ana')));
}
$('sekmeBtn').onclick = sekmeler;
$('menuBtn').onclick = function menu() {
  const k = sakla.al('kalite') || 'normal';
  const kal = el('div', { className: 'uclu' }, ...[['az', 'Az veri'], ['normal', 'Normal'], ['net', 'Net']].map(([a, y]) =>
    el('button', { textContent: y, className: a === k ? 'secili' : '', onclick: () => { sakla.koy('kalite', a); yolla({ t: 'gorunum', kalite: a }); menu(); } })));
  panel('menu', oge('Yapay zekâyı bağla', 'Claude ve ChatGPT için bağlantılar', bagla),
    oge('Başka tarayıcıda aç', 'Chrome, Safari ya da iPad için bağlantıyı kopyalar', async () => { try { await navigator.clipboard.writeText(tamAdres()); bildir('Kopyalandı. Diğer tarayıcının adres çubuğuna yapıştır.'); kapat(); } catch { bildir('Kopyalanamadı.'); } }),
    oge('Yenile', '', () => { yolla({ t: 'yenile' }); kapat(); }), oge('İleri', '', () => { yolla({ t: 'ileri' }); kapat(); }),
    oge(D.masaustu ? 'Telefon görünümüne geç' : 'Masaüstü görünümüne geç', '', () => { yakin(1, 0, 0); yolla({ t: 'gorunum', masaustu: !D.masaustu }); kapat(); }),
    el('h3', { textContent: 'Görüntü' }), el('p', { textContent: 'İnternet yavaşsa “Az veri” seç.' }), kal);
};
function bagla() {
  const kutu = kim => { const u = `${location.origin}/mcp/${kim}/${zekaAnahtari}`, b = dugme('Kopyala', async () => { try { await navigator.clipboard.writeText(u); b.textContent = 'Kopyalandı'; } catch { bildir('Kopyalanamadı. Bağlantıya basılı tutup seç.'); } }, 'ana');
    return [el('div', { className: 'link', textContent: u }), el('div', { className: 'dugmeler' }, b)]; };
  const ac = (href, y) => el('a', { href, target: '_blank', rel: 'noopener', textContent: y });
  const liste = (...a) => el('ol', {}, ...a.map(x => el('li', {}, x)));
  panel('bagla', el('h2', { textContent: 'Yapay zekâyı bağla' }), el('p', { textContent: 'Bu bağlantıları kimseye verme; bilen kişi bu tarayıcıyı kullanabilir.' }),
    el('h3', { textContent: 'Claude' }), liste('Aşağıdaki bağlantıyı kopyala.', ac('https://claude.ai/customize/connectors', 'Bağlayıcılar sayfasını aç'), 'Ekle (Add) > Özel bağlayıcı (Custom connector) seç, yapıştır, ekle.'), ...kutu('claude'),
    el('h3', { textContent: 'ChatGPT' }), liste('Aşağıdaki bağlantıyı kopyala.', ac('https://chatgpt.com/plugins', 'ChatGPT eklentiler sayfasını aç'), 'Add > Create custom MCP server seç, yapıştır, Authentication için No authentication seç.'), ...kutu('chatgpt'));
}
function listeAc(o) { panel('liste', el('h2', { textContent: o.ad || 'Seç' }), ...o.secenek.map((s, i) => { const b = oge(s.t || '—', '', () => { yolla({ t: 'liste', i }); kapat(); }, i === o.secili); b.disabled = s.k; return b; })); }
function diyalog(m) {
  const i = m.tur === 'prompt' ? el('input', { value: m.deger || '' }) : null, cev = evet => () => { yolla({ t: 'diyalog', evet, metin: i?.value }); kapat(); };
  panel('diyalog', el('h2', { textContent: 'Sayfa soruyor' }), el('p', { textContent: m.mesaj }), ...(i ? [i] : []), el('div', { className: 'dugmeler' }, ...(m.tur === 'alert' ? [] : [dugme('Vazgeç', cev(false))]), dugme('Tamam', cev(true), 'ana')));
}
function dosyaGeldi(m) {
  const mb = m.boyut / 1048576, a = el('a', { href: '/inen/' + m.id, download: m.ad }, dugme('Telefona indir', null, 'ana')); a.querySelector('button').style.width = '100%';
  a.onclick = () => setTimeout(kapat, 300);
  panel('dosya', el('h2', { textContent: 'Dosya hazır' }), el('p', { textContent: `${m.ad} (${mb < 1 ? Math.ceil(m.boyut / 1024) + ' KB' : mb.toFixed(1) + ' MB'})` }), el('div', { className: 'dugmeler' }, dugme('Kapat', kapat), a));
}
function dosyaIste() {
  const i = el('input', { type: 'file', onchange: () => { secilenDosya = i.files[0]; if (secilenDosya) { yolla({ t: 'yukle' }); kapat(); } } });
  panel('secici', el('h2', { textContent: 'Site dosya istiyor' }), el('p', { textContent: 'Telefonundan bir dosya seç (en çok 50 MB).' }), i, el('div', { className: 'dugmeler' }, dugme('Vazgeç', kapat)));
}
async function dosyaGonder() {
  const f = secilenDosya, id = yukKimlik; secilenDosya = yukKimlik = null; if (!f) return;
  bildir('Dosya gönderiliyor…');
  try { const r = await fetch(`/yukle/${id}?ad=${encodeURIComponent(f.name)}`, { method: 'POST', body: f }); bildir(r.ok ? 'Dosya siteye verildi.' : 'Dosya gönderilemedi.'); } catch { bildir('Dosya gönderilemedi.'); }
}
baglan();
