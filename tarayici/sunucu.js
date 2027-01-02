import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { vekilBaslat } from './ag.js';
import { Tarayici } from './tarayici.js';
import { mcpKur } from './mcp.js';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const VERI = process.env.VERI || path.join(KOK, 'veri');
const PORT = +process.env.PORT || 8080;
fs.mkdirSync(path.join(VERI, 'inen'), { recursive: true, mode: 0o700 });

// Anahtar depoya girmez: ilk açılışta burada üretilir (veri/ klasörü .gitignore içindedir).
const af = path.join(VERI, 'anahtar');
let anahtar = process.env.ANAHTAR;
if (!anahtar) {
  if (!fs.existsSync(af)) fs.writeFileSync(af, crypto.randomBytes(18).toString('base64url'), { mode: 0o600 });
  anahtar = fs.readFileSync(af, 'utf8').trim();
}
if (anahtar.length < 12) { console.error('ANAHTAR en az 12 karakter olmalı.'); process.exit(1); }
// Yapay zekâya ayrı anahtar gider; onunla kişinin sayfası açılamaz ve duraklatma kaldırılamaz.
const zekaAnahtari = crypto.createHmac('sha256', anahtar).update('zeka').digest('base64url').slice(0, 24);
const ayni = (a, b) => { const o = x => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(o(a), o(b)); };

const T = new Tarayici({ veri: VERI, vekil: await vekilBaslat({ izinliYerel: process.env.TEST_YEREL, ust: process.env.UST_VEKIL }) });
let durak = false; const gunluk = [];
const kisiler = new Set();
const yolla = (w, o) => { if (w.readyState === 1) w.send(JSON.stringify(o)); };
const herkese = o => { for (const w of kisiler) yolla(w, o); };
const kayit = (kim, ne) => {
  const k = { z: Date.now(), kim, ne };
  gunluk.push(k); if (gunluk.length > 60) gunluk.shift();
  herkese({ t: 'zeka', ...k });
  console.log(`${new Date().toISOString().slice(11, 19)} ${kim}: ${ne}`);
};
const zeka = mcpKur(T, { kayit, duraklatildi: () => durak });

const yukle = new Map();
const kilit = new Map(); // yanlış anahtar denemesi sınırı
const engelli = ip => { const k = kilit.get(ip); return k && k.n >= 20 && Date.now() - k.z < 600000; };
const yanlis = ip => { const k = kilit.get(ip); kilit.set(ip, k && Date.now() - k.z < 600000 ? { n: k.n + 1, z: k.z } : { n: 1, z: Date.now() }); if (kilit.size > 5000) kilit.clear(); };
const ipsi = ist => String(ist.headers['x-forwarded-for'] || ist.socket.remoteAddress).split(',')[0].trim();
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const sunucu = http.createServer(async (ist, yan) => {
  const u = new URL(ist.url, 'http://x');
  yan.setHeader('Cache-Control', 'no-store'); yan.setHeader('X-Content-Type-Options', 'nosniff'); yan.setHeader('Referrer-Policy', 'no-referrer');
  const json = (k, o) => { yan.writeHead(k, { 'Content-Type': 'application/json' }); yan.end(JSON.stringify(o)); };
  try {
    if (u.pathname === '/saglik') return json(200, { ad: 'ortak-tarayici', hazir: !!T.aktif });

    const m = /^\/mcp\/(claude|chatgpt)\/([\w-]+)$/.exec(u.pathname);
    if (m) {
      const ip = ipsi(ist);
      if (engelli(ip) || !ayni(m[2], zekaAnahtari)) { if (!engelli(ip)) yanlis(ip); return json(404, { error: 'not found' }); }
      if (ist.method !== 'POST') { yan.setHeader('Allow', 'POST'); return json(405, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Method not allowed' } }); }
      const p = []; let n = 0;
      for await (const d of ist) { n += d.length; if (n > 1e6) return json(413, { error: 'too large' }); p.push(d); }
      let g; try { g = JSON.parse(Buffer.concat(p)); } catch { return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
      return await zeka(m[1] === 'claude' ? 'Claude' : 'ChatGPT', ist, yan, g);
    }

    const i = /^\/inen\/([0-9a-f]{32})$/.exec(u.pathname);
    if (i && T.dosyalar.has(i[1])) {
      const d = T.dosyalar.get(i[1]);
      yan.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': fs.statSync(d.yol).size, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.ad)}` });
      return fs.createReadStream(d.yol).pipe(yan);
    }
    const y = /^\/yukle\/([0-9a-f]{32})$/.exec(u.pathname);
    if (y && ist.method === 'POST' && yukle.delete(y[1])) {
      const p = []; let n = 0;
      for await (const d of ist) { n += d.length; if (n > 50e6) return json(413, {}); p.push(d); }
      await T.dosyaVer([{ name: path.basename(u.searchParams.get('ad') || 'dosya'), mimeType: ist.headers['content-type'] || 'application/octet-stream', buffer: Buffer.concat(p) }]);
      return json(200, {});
    }

    const ad = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
    if (ist.method === 'GET' && /^[\w-]+\.\w+$/.test(ad) && fs.existsSync(path.join(KOK, 'sayfa', ad))) {
      yan.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'");
      yan.writeHead(200, { 'Content-Type': TUR[path.extname(ad)] || 'application/octet-stream' });
      return fs.createReadStream(path.join(KOK, 'sayfa', ad)).pipe(yan);
    }
    json(404, { error: 'not found' });
  } catch (e) { console.error(e); if (!yan.headersSent) json(500, { error: 'server error' }); else yan.end(); }
});

const ws = new WebSocketServer({ server: sunucu, path: '/canli', maxPayload: 200000 });
ws.on('connection', (w, ist) => {
  const ip = ipsi(ist);
  w.canli = true; w.on('pong', () => { w.canli = true; }); w.on('error', () => {});
  const sure = setTimeout(() => w.close(4001), 8000);
  let sira = Promise.resolve(), odakZ = [];
  const odakBak = () => { odakZ.forEach(clearTimeout); odakZ = [150, 700].map(ms => setTimeout(async () => yolla(w, { t: 'odak', o: await T.odak().catch(() => null) }), ms)); };

  w.on('message', (v, ikili) => {
    if (ikili) return;
    let m; try { m = JSON.parse(v); } catch { return; }
    if (!w.girdi) {
      if (m.t !== 'gir' || engelli(ip) || !ayni(m.a || '', anahtar)) { if (!engelli(ip)) yanlis(ip); return w.close(4003); }
      clearTimeout(sure); w.girdi = true; w.bos = true; kisiler.add(w);
      yolla(w, { t: 'hosgeldin', zeka: zekaAnahtari, durak, gunluk });
      yolla(w, { t: 'durum', ...T.durum() });
      if (T.diyalog) yolla(w, { t: 'diyalog', tur: T.diyalog.d.type(), mesaj: T.diyalog.d.message(), deger: T.diyalog.d.defaultValue() });
      if (T.sonKare) kareYolla(w, T.sonKare);
      T.izle(kisiler.size);
      return;
    }
    if (m.t === 'al') { w.bos = true; if (w.bekleyen) { const k = w.bekleyen; w.bekleyen = null; kareYolla(w, k); } return; }
    if (m.t === 'diyalog') return void T.diyalogCevap(m.evet, m.metin); // sırada beklemez
    sonKullanim();
    sira = sira.then(() => islem(m)).catch(e => yolla(w, { t: 'bilgi', m: String(e.message).split('\n')[0].slice(0, 200) }));
  });
  w.on('close', () => { clearTimeout(sure); odakZ.forEach(clearTimeout); if (kisiler.delete(w)) { T.izle(kisiler.size).catch(() => {}); herkese({ t: 'olcu' }); } });

  async function islem(m) {
    const s = x => Number.isFinite(+x) ? +x : 0;
    switch (m.t) {
      case 'gorunum': return T.gorunum(m);
      case 'git': T.git(m.u).catch(e => yolla(w, { t: 'bilgi', m: e.message })); return; // yüklenirken dokunulabilsin
      case 'geri': return T.geri(); case 'ileri': return T.ileri(); case 'yenile': return T.yenile(); case 'dur': return T.dur();
      case 'dokun': await T.dokun(s(m.x), s(m.y)); return odakBak();
      case 'kaydir': return T.kaydir(s(m.x), s(m.y), s(m.dx), s(m.dy));
      case 'bas': return T.fareBas(s(m.x), s(m.y)); case 'tasi': return T.fareTasi(s(m.x), s(m.y)); case 'birak': return T.fareBirak(s(m.x), s(m.y));
      case 'yaz': await T.yaz(String(m.m ?? '').slice(0, 20000)); if (m.gir) await T.tus('Enter'); return odakBak();
      case 'tus': if (/^(Enter|Escape|Tab|Backspace|Arrow(Up|Down|Left|Right)|Page(Up|Down)|Home|End|Space)$/.test(m.k)) { await T.tus(m.k); odakBak(); } return;
      case 'liste': return T.listeSec(s(m.i));
      case 'yeni': return T.yeniSekme(); case 'sec': return T.sec(m.id); case 'kapat': return T.kapat(m.id);
      case 'yukle': { const id = crypto.randomBytes(16).toString('hex'); yukle.set(id, 1); return yolla(w, { t: 'yukle', id }); }
      case 'durak': durak = !!m.d; herkese({ t: 'durak', durak }); return;
    }
  }
});
// Yavaş internette kare birikmez: telefon bir kareyi almadan yenisi gitmez, arada kalan eski kareler atlanır.
function kareYolla(w, k) { if (!w.bos) { w.bekleyen = k; return; } w.bos = false; w.send(k, { binary: true }); }
let sk = 0; const sonKullanim = () => { if (Date.now() - sk > 60000) { sk = Date.now(); console.log(`${new Date().toISOString().slice(11, 19)} telefon: kullanılıyor`); } };
setInterval(() => { for (const w of ws.clients) { if (!w.canli) { w.terminate(); continue; } w.canli = false; w.ping(); } }, 25000);

T.on('kare', k => { for (const w of kisiler) kareYolla(w, k); });
T.on('durum', d => herkese({ t: 'durum', ...d }));
T.on('bilgi', m => herkese({ t: 'bilgi', m }));
T.on('imlec', k => herkese({ t: 'imlec', ...k }));
T.on('diyalog', d => herkese({ t: 'diyalog', ...d })); T.on('diyalogBitti', () => herkese({ t: 'diyalogBitti' }));
T.on('dosya', d => herkese({ t: 'dosya', ...d })); T.on('secici', d => herkese({ t: 'secici', ...d }));
T.on('kapandi', () => { console.error('Tarayıcı kapandı, yeniden başlatılıyor.'); process.exit(1); });
process.on('unhandledRejection', e => console.error('hata:', String(e?.message || e).split('\n')[0]));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { T.removeAllListeners('kapandi'); await T.ctx?.close().catch(() => {}); process.exit(0); });

await T.baslat();
sunucu.listen(PORT, '0.0.0.0', () => console.log(`Ortak Tarayıcı hazır, kapı ${PORT}`));
