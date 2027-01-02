// Uçtan uca deneme: sunucuyu açar, sahte bir siteyi gezer; telefon sayfasını ve yapay zekâ bağlantısını dener.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const VERI = fs.mkdtempSync(path.join(os.tmpdir(), 'tarayici-')), A = 'deneme-anahtari-123', RES = process.env.RESIM;
const bekle = ms => new Promise(r => setTimeout(r, ms));
let gecti = 0, kaldi = 0; const ok = (a, b, ek = '') => { b ? gecti++ : kaldi++; console.log(b ? '  geçti ' : '  KALDI ', a, b ? '' : ek); };
const H = (b, ek = '') => `<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width">${ek}<body style="font:18px sans-serif;margin:16px">${b}`;
let yuklenen = '';
const site = http.createServer((q, r) => {
  const u = q.url.split('?')[0]; r.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (u === '/dosya') { r.setHeader('Content-Disposition', 'attachment; filename="rapor.txt"'); return r.end('merhaba'); }
  if (u === '/iki') return r.end(H('<title>İkinci</title><h1>İkinci sayfa</h1>' + '<p>satır</p>'.repeat(200) + '<button onclick="this.textContent=\'dip tamam\'">dip</button>'));
  if (u === '/eski') return r.end('<!DOCTYPE html><meta charset=utf-8><body style="margin:0;width:980px"><button style="position:absolute;left:600px;top:400px;width:200px;height:80px" onclick="this.textContent=\'vurdu\'">hedef</button>');
  if (u === '/cerceve') return r.end(H('<button onclick="this.textContent=\'iç vurdu\'">iç düğme</button><input aria-label="iç kutu">'));
  r.end(H(`<title>Ana</title><h1>Ana sayfa</h1><form action="/iki"><input name=q aria-label="Arama" placeholder="ara" style="height:40px"></form>
  <p><input type=password aria-label="Parola" style="height:40px" autocomplete=current-password></p>
  <p><select aria-label="Şehir" style="height:40px"><option>Ankara<option>İzmir<option>Bursa</select> <b id=s></b><script>document.write(new Date(0).getHours()+'saat')</script></p>
  <p><button id=a onclick="document.title='Basıldı'">Bas</button> <button onclick="this.textContent=confirm('Emin misin?')?'evet':'hayır'">Sor</button> <button onclick="window.open('/iki')">Pencere</button></p>
  <p><a href="/dosya">indir</a> <a href="/iki">ikinci</a></p><input type=file onchange="this.files[0].text().then(t=>document.title='dosya:'+t)"><iframe src="/cerceve" style="width:100%;height:90px"></iframe>`,
  ''));
});
await new Promise(r => site.listen(0, '127.0.0.1', r)); const SP = site.address().port, S = `http://127.0.0.1:${SP}`, PORT = 18000 + Math.floor(Math.random() * 999);
const sun = spawn(process.execPath, ['sunucu.js'], { env: { ...process.env, VERI, ANAHTAR: A, PORT, TEST_YEREL: `127.0.0.1:${SP}` }, stdio: ['ignore', 'pipe', 'inherit'] });
let gun = ''; sun.stdout.on('data', d => { gun += d; });
for (let i = 0; i < 80; i++) { if (await fetch(`http://127.0.0.1:${PORT}/saglik`).then(r => r.ok, () => 0)) break; await bekle(250); }

const b = await chromium.launch({ executablePath: process.env.CHROMIUM, channel: process.env.CHROMIUM ? undefined : 'chromium' });
try {
  const c = await b.newContext({ viewport: { width: 402, height: 720 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Asia/Tokyo' });
  const t = await c.newPage(); const hata = []; t.on('pageerror', e => hata.push(e.message)); t.on('console', m => m.type() === 'error' && hata.push(m.text()));
  let kareler = 0, bayt = 0; t.on('websocket', w => w.on('framereceived', f => { if (typeof f.payload !== 'string') { kareler++; bayt += f.payload.length; } }));
  const res = async ad => RES && t.screenshot({ path: path.join(RES, ad + '.png') });
  await t.goto(`http://127.0.0.1:${PORT}/#a=yanlis-anahtar`); await bekle(700);
  ok('yanlış anahtar içeri alınmıyor', await t.locator('#kapi').isVisible());
  await t.fill('#kapiGir', A); await t.click('#kapiForm button'); await bekle(1200);
  ok('doğru anahtarla açılıyor', !(await t.locator('#kapi').isVisible()));
  const t2 = await (await b.newContext()).newPage(); await t2.goto(t.url()); await bekle(1000);
  ok('adres başka tarayıcıda anahtar sormadan açılıyor', !(await t2.locator('#kapi').isVisible())); await t2.close(); await bekle(900);
  ok('diğer tarayıcı kapanınca ekran ölçüsü geri geliyor', await t.evaluate(() => D.gw === sahne.clientWidth));
  const zk = await t.evaluate(() => zekaAnahtari);

  const ai = async kim => { const k = new Client({ name: 'deneme', version: '1' }); await k.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${PORT}/mcp/${kim}/${zk}`))); return k; };
  const K = await ai('claude'), G = await ai('chatgpt');
  const cagir = async (k, name, a = {}) => { const r = await k.callTool({ name, arguments: a }); return { m: r.content[0].text || '', r }; };
  const ref = (m, ad) => new RegExp(`"?${ad}"?[^\\n]*\\[ref=(\\w+)\\]`).exec(m)?.[1];
  ok('araçlar listeleniyor', (await K.listTools()).tools.length === 13);

  await t.click('#adres'); await t.fill('#adresGir', S); await t.click('#adresForm button'); await bekle(1500);
  let s = (await cagir(K, 'browser_snapshot')).m;
  ok('telefondan açılan sayfayı Claude görüyor', /Ana sayfa/.test(s), s.slice(0, 200));
  ok('saat dilimi telefondan geliyor', /9saat/.test(s), s);
  ok('canlı görüntü geliyor', kareler > 0 && bayt > 2000); await res('1-ana');

  // Ekrandaki öğenin yerini sahte siteden değil ekran görüntüsünden bilemeyiz; konumlar aynı sayfayı ayrı açarak ölçülür.
  const olc = await c.newPage(); await olc.setViewportSize({ width: await t.evaluate(() => sahne.clientWidth), height: await t.evaluate(() => sahne.clientHeight) }); await olc.goto(S);
  const kutu = async css => { const k = await olc.locator(css).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
  const dok = async css => { await t.bringToFront(); await t.touchscreen.tap(...await kutu(css)); await bekle(1100); };
  await dok('#a'); s = (await cagir(G, 'browser_snapshot')).m; ok('telefondan dokunma doğru yere gidiyor', /Basıldı/.test(s));
  await dok('input[name=q]'); ok('yazı kutusu kendiliğinden açılıyor', await t.locator('#yaziForm').isVisible()); await res('2-yazi');
  await t.fill('#yaziGir', 'şöğü 😀'); await t.click('#yaziKoy'); await bekle(900);
  s = (await cagir(K, 'browser_snapshot')).m; ok('Türkçe harf ve emoji yazılıyor', s.includes('şöğü 😀'), s);
  await t.click('#klavye').catch(() => {}); await bekle(200); if (await t.locator('#yaziForm').isVisible()) await t.click('#yaziKapat');
  await dok('input[type=password]'); ok('parola kutusu gizli açılıyor', await t.locator('#yaziGir').getAttribute('type') === 'password');
  await t.fill('#yaziGir', 'cokgizli99'); await t.click('#yaziKoy'); await bekle(900);
  s = (await cagir(K, 'browser_snapshot')).m; ok('parola yapay zekâya gitmiyor', !s.includes('cokgizli99'));
  let r = await cagir(K, 'browser_type', { ref: ref(s, 'Parola'), text: 'x' }); ok('yapay zekâ parola yazamıyor', r.r.isError && /phone/.test(r.m), r.m);
  await dok('select'); ok('açılır liste telefonda çıkıyor', await t.locator('#panel .oge').count() === 3); await res('3-liste');
  await t.locator('#panel .oge').nth(2).click(); await bekle(700);
  s = (await cagir(K, 'browser_snapshot')).m; ok('listeden seçiliyor', /Bursa"? \[selected\]/.test(s), s);
  r = await cagir(K, 'browser_select', { ref: ref(s, 'Şehir'), option: 'İzmir' }); ok('yapay zekâ listeden seçiyor', /İzmir"? \[selected\]/.test(r.m), r.m);
  r = await cagir(K, 'browser_click', { ref: ref(r.m, 'iç düğme') }); ok('çerçeve içindeki düğmeye basılıyor', /iç vurdu/.test(r.m), r.m);
  r = await cagir(K, 'browser_click', { ref: ref(r.m, 'Sor') }); ok('uyarı penceresi yapay zekâya bildiriliyor', /Emin misin/.test(r.m), r.m);
  ok('uyarı telefonda görünüyor', await t.locator('#panel').innerText().then(x => x.includes('Emin misin'))); await res('4-uyari');
  await t.click('#panel .ana'); await bekle(600); s = (await cagir(K, 'browser_snapshot')).m; ok('telefondan yanıtlanıyor', /"evet"/.test(s), s);

  await dok('a[href="/dosya"]'); await bekle(600); const ind = await t.locator('#panel a').getAttribute('href').catch(() => ''); await res('5-dosya');
  ok('inen dosya telefona verilebiliyor', ind && await fetch(`http://127.0.0.1:${PORT}${ind}`).then(x => x.text()) === 'merhaba'); await t.click('#panel .ikinci'); await bekle(500);
  await dok('input[type=file]'); await t.setInputFiles('#panel input', { name: 'n.txt', mimeType: 'text/plain', buffer: Buffer.from('selam') }); await bekle(1000);
  s = (await cagir(K, 'browser_snapshot')).m; ok('telefondan dosya yükleniyor', /dosya:selam/.test(s), s.slice(0, 200));

  r = await cagir(G, 'browser_type', { ref: ref(s, 'Arama'), text: 'deneme', submit: true }); ok('yazıp girince yeni sayfa açılıyor', /İkinci sayfa/.test(r.m), r.m.slice(0, 300));
  const ust = () => cagir(K, 'browser_screenshot').then(x => x.r.content[0].data);
  const e1 = await ust(); const cdp = await c.newCDPSession(t);
  await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 500, yDistance: -400, gestureSourceType: 'touch', speed: 1500 }); await bekle(1500);
  ok('parmakla kaydırılıyor', await ust() !== e1);
  await cagir(K, 'browser_scroll', { direction: 'bottom' }); s = (await cagir(K, 'browser_snapshot')).m; r = await cagir(K, 'browser_click', { ref: ref(s, 'dip') }); ok('sayfa dibindeki düğme', /dip tamam/.test(r.m));
  r = await cagir(K, 'browser_history', { action: 'back' }); ok('geri', /Ana sayfa/.test(r.m), r.m.slice(0, 200));
  r = await cagir(K, 'browser_click', { ref: ref(r.m, 'Pencere') }); ok('açılan pencere yeni sekme oluyor', /Tab \d+ of 2/.test(r.m) && /İkinci/.test(r.m), r.m.slice(0, 200));
  await t.click('#sekmeBtn'); await bekle(200); await res('6-sekme'); ok('sekmeler listesi', await t.locator('.sira').count() === 2); await t.locator('.sira .x').nth(1).click(); await bekle(600); ok('sekme kapanıyor', await t.locator('.sira').count() === 1);
  await t.locator('.sira button').first().click(); await bekle(300);

  r = await cagir(K, 'browser_navigate', { url: S + '/eski' });
  const gg = await t.evaluate(() => [D.gw, D.gh]);
  r = await cagir(K, 'browser_click', { ref: ref(r.m, 'hedef') }); ok('mobil uyumsuz eski sitede ref ile basma', /vurdu/.test(r.m), r.m);
  await cagir(K, 'browser_history', { action: 'reload' }); await ust(); const cp = 1.5 * gg[0] / 980;
  r = await cagir(K, 'browser_click', { x: 700 * cp, y: 440 * cp }); ok('ekran görüntüsündeki noktaya basma', /vurdu/.test(r.m), r.m);
  await cagir(K, 'browser_history', { action: 'reload' }); const g2 = Buffer.from(await ust(), 'base64'); if (RES) fs.writeFileSync(path.join(RES, 'eski.jpg'), g2);
  await t.bringToFront(); const o = gg[0] / 980; await t.touchscreen.tap(700 * o, 440 * o); await bekle(900); s = (await cagir(K, 'browser_snapshot')).m; ok('mobil uyumsuz eski sitede dokunma', /vurdu/.test(s), s); await res('7-eski');
  await t.click('#menuBtn'); await bekle(200); await res('8-menu'); await t.getByText('Masaüstü görünümüne geç').click(); await bekle(900); ok('masaüstü görünümü', await t.evaluate(() => D.gw) === 1280);
  await t.click('#menuBtn'); await t.getByText('Telefon görünümüne geç').click(); await bekle(600);
  await t.click('#menuBtn'); await t.getByText('Yapay zekâyı bağla').click(); await bekle(300); await res('9-bagla'); await t.mouse.click(200, 20); await bekle(200);

  await t.click('#durakBtn'); await bekle(300); r = await cagir(K, 'browser_navigate', { url: S }); ok('duraklatınca yapay zekâ duruyor', r.r.isError && /paused/.test(r.m)); await res('10-durak'); await t.click('#durakBtn'); await bekle(200);
  for (const u of ['http://127.0.0.1:' + PORT + '/saglik', 'http://localhost:' + PORT, 'http://169.254.169.254/', 'http://[::1]:' + PORT, 'http://[::ffff:127.0.0.1]:' + PORT, 'http://2130706433:' + PORT, 'http://0.0.0.0:' + PORT]) { r = await cagir(K, 'browser_navigate', { url: u }); ok('iç ağ kapalı: ' + u, r.r.isError || !/ortak-tarayici|Ortak Taray/.test(r.m), r.m); }
  r = await cagir(K, 'browser_navigate', { url: 'file:///etc/passwd' }); ok('dosya adresi kapalı', r.r.isError && /http/.test(r.m), r.m);
  ok('yanlış yapay zekâ anahtarı 404', (await fetch(`http://127.0.0.1:${PORT}/mcp/claude/yanlis`, { method: 'POST' })).status === 404);
  ok('kişi anahtarı yapay zekâ ucunda geçmiyor', (await fetch(`http://127.0.0.1:${PORT}/mcp/claude/${A}`, { method: 'POST' })).status === 404);
  ok('sayfada hata yok', !hata.filter(h => !/WebSocket/.test(h)).length, hata.join('|'));
  ok('günlükte anahtar yok', !gun.includes(A) && !gun.includes(zk));
  console.log(`kare ${kareler}, ortalama ${Math.round(bayt / kareler / 1024)} KB`);
} catch (e) { kaldi++; console.error(e); } finally { await b.close(); sun.kill('SIGTERM'); site.close(); await bekle(1500); sun.kill('SIGKILL'); fs.rmSync(VERI, { recursive: true, force: true }); }
console.log(`${gecti} geçti, ${kaldi} kaldı`); process.exit(kaldi ? 1 : 0);
