// Tek bir Chromium: telefondaki kişi ve yapay zekâlar aynı sekmeleri görür.
import { chromium } from 'playwright-core';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const bekle = ms => new Promise(r => setTimeout(r, ms));
const KALITE = { az: { q: 32, dsf: 1 }, normal: { q: 50, dsf: 1.5 }, net: { q: 72, dsf: 2 } };

export class Tarayici extends EventEmitter {
  constructor({ veri, vekil }) {
    super();
    this.veri = veri; this.vekil = vekil;
    this.sekmeler = new Map(); this.aktif = null; this.sayac = 0;
    this.boyut = { w: 390, h: 700 }; this.masaustu = false; this.kalite = 'normal';
    this.diyalog = null; this.secici = null; this.dosyalar = new Map();
    this.izleyici = 0; this.sonKare = null;
  }

  async baslat() {
    const profil = path.join(this.veri, 'profil');
    fs.mkdirSync(profil, { recursive: true });
    for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) fs.rmSync(path.join(profil, f), { force: true });
    const ayar = sandbox => ({
      headless: true, viewport: null, chromiumSandbox: sandbox, acceptDownloads: true,
      executablePath: process.env.CHROMIUM || undefined,
      channel: process.env.CHROMIUM ? undefined : 'chromium',
      locale: process.env.DIL || 'tr-TR',
      proxy: { server: this.vekil, bypass: '<-loopback>' },
      args: ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--disable-dev-shm-usage', '--mute-audio'],
    });
    try { this.ctx = await chromium.launchPersistentContext(profil, ayar(true)); }
    catch (e) {
      if (!/sandbox/i.test(e.message)) throw e;
      console.log('Not: bu makinede Chromium korumalı alanı açılamadı, onsuz başlatılıyor.');
      this.ctx = await chromium.launchPersistentContext(profil, ayar(false));
    }
    this.surum = this.ctx.browser()?.version() || '140.0.0.0';
    this.ctx.on('close', () => this.emit('kapandi'));
    const ilk = this.ctx.pages();
    this.ctx.on('page', p => this.#ekle(p).catch(() => {}));
    let eski = [];
    try { eski = JSON.parse(fs.readFileSync(path.join(this.veri, 'sekmeler.json'), 'utf8')); } catch {}
    for (const p of ilk) await this.#ekle(p);
    if (!this.aktif) await this.yeniSekme();
    const ana = this.aktif;
    for (const [i, u] of eski.slice(0, 5).entries()) {
      if (!/^https?:/.test(u)) continue;
      if (i === 0) this.git(u).catch(() => {}); else this.ctx.newPage().then(p => p.goto(u)).catch(() => {});
    }
    if (ana) setTimeout(() => this.sec(ana.id).catch(() => {}), 1500);
  }

  async #ekle(p) {
    if ([...this.sekmeler.values()].some(s => s.p === p)) return;
    const s = { id: ++this.sayac, p, baslik: '', yukleniyor: false };
    this.sekmeler.set(s.id, s);
    p.on('close', () => this.#cikar(s));
    p.on('crash', () => { this.emit('bilgi', 'Sayfa çöktü, sekme kapatıldı.'); p.close().catch(() => this.#cikar(s)); });
    p.on('dialog', d => this.#diyalogGeldi(d));
    p.on('filechooser', f => { this.secici = f; this.emit('secici', { coklu: f.isMultiple() }); });
    p.on('download', d => this.#indir(d).catch(e => this.emit('bilgi', 'Dosya indirilemedi: ' + e.message.split('\n')[0])));
    p.on('request', r => { if (r.isNavigationRequest() && r.frame() === p.mainFrame()) { s.yukleniyor = true; this.#durum(); } });
    const bitti = async () => { s.yukleniyor = false; s.baslik = await p.title().catch(() => ''); this.#durum(); this.#kaydet(); };
    p.on('domcontentloaded', bitti); p.on('load', bitti);
    p.on('requestfailed', r => { if (r.isNavigationRequest() && r.frame() === p.mainFrame()) bitti(); });
    p.on('framenavigated', f => { if (f === p.mainFrame()) { this.#durum(); this.#kaydet(); } });
    s.cdp = await this.ctx.newCDPSession(p);
    s.cdp.on('Page.screencastFrame', k => {
      s.cdp.send('Page.screencastFrameAck', { sessionId: k.sessionId }).catch(() => {});
      if (this.aktif !== s) return;
      this.sonKare = Buffer.from(k.data, 'base64');
      this.emit('kare', this.sonKare);
    });
    await this.#giydir(s);
    await this.sec(s.id);
  }

  #cikar(s) {
    if (!this.sekmeler.delete(s.id)) return;
    if (this.diyalog?.p === s.p) this.#diyalogBitti();
    if (this.aktif === s) {
      this.aktif = null;
      const son = [...this.sekmeler.keys()].pop();
      (son ? this.sec(son) : this.yeniSekme()).catch(() => {});
    }
    this.#durum(); this.#kaydet();
  }

  async #giydir(s) {
    const { w, h } = this.boyut, k = KALITE[this.kalite], m = this.masaustu;
    const gw = m ? 1280 : w, gh = m ? Math.round(1280 * h / w) : h;
    await s.cdp.send('Emulation.setDeviceMetricsOverride', { width: gw, height: gh, deviceScaleFactor: m ? 1 : k.dsf, mobile: !m });
    await s.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: !m, maxTouchPoints: m ? 1 : 5 });
    // Telefon görünümünde siteler mobil sayfalarını versin diye mobil kimlik; masaüstünde tarayıcının kendi kimliği.
    await s.cdp.send('Emulation.setUserAgentOverride', { userAgent: m ? '' :
      `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${this.surum.split('.')[0]}.0.0.0 Mobile Safari/537.36`,
      acceptLanguage: 'tr-TR,tr;q=0.9,en;q=0.7' });
    s.gw = gw; s.gh = gh;
    await this.#saatKur(s);
  }
  // Siteler telefonun saat dilimini görsün.
  async #saatKur(s) { if (this.saat) await s.cdp.send('Emulation.setTimezoneOverride', { timezoneId: this.saat }).catch(() => {}); }

  async #yayin(s, ac) {
    await s.cdp.send('Page.stopScreencast').catch(() => {});
    if (!ac) return;
    const k = KALITE[this.kalite], carp = this.masaustu ? 1 : k.dsf;
    await s.cdp.send('Page.startScreencast', { format: 'jpeg', quality: k.q,
      maxWidth: Math.round(s.gw * carp), maxHeight: Math.round(s.gh * carp), everyNthFrame: 1 }).catch(() => {});
  }

  async izle(n) { const once = this.izleyici; this.izleyici = n; if (this.aktif && !!once !== !!n) await this.#yayin(this.aktif, n > 0); }

  async gorunum({ w, h, masaustu, kalite, saat }) {
    if (/^[A-Za-z]+(\/[\w+-]+){0,2}$/.test(saat || '') && saat !== this.saat) {
      this.saat = saat;
      for (const s of this.sekmeler.values()) await this.#saatKur(s);
    }
    const once = JSON.stringify([this.boyut, this.masaustu, this.kalite]);
    if (w && h) this.boyut = { w: Math.min(1400, Math.max(280, Math.round(w))), h: Math.min(1600, Math.max(280, Math.round(h))) };
    if (typeof masaustu === 'boolean') this.masaustu = masaustu;
    if (KALITE[kalite]) this.kalite = kalite;
    if (once === JSON.stringify([this.boyut, this.masaustu, this.kalite])) return;
    for (const s of this.sekmeler.values()) await this.#giydir(s).catch(() => {});
    if (this.aktif) await this.#yayin(this.aktif, this.izleyici > 0);
    this.#durum();
  }

  durum() {
    return { aktif: this.aktif?.id, masaustu: this.masaustu, kalite: this.kalite, gw: this.aktif?.gw, gh: this.aktif?.gh,
      sekmeler: [...this.sekmeler.values()].map(s => ({ id: s.id, url: s.p.url(), baslik: s.baslik, yukleniyor: s.yukleniyor })) };
  }
  #durum() { clearTimeout(this.dz); this.dz = setTimeout(() => this.emit('durum', this.durum()), 40); }
  #kaydet() {
    clearTimeout(this.kz);
    this.kz = setTimeout(() => {
      const l = [this.aktif, ...[...this.sekmeler.values()].filter(s => s !== this.aktif)].filter(Boolean).map(s => s.p.url());
      fs.writeFile(path.join(this.veri, 'sekmeler.json'), JSON.stringify(l), () => {});
    }, 800);
  }

  get p() { if (!this.aktif) throw new Error('Açık sekme yok'); return this.aktif.p; }

  async sec(id) {
    const s = this.sekmeler.get(+id);
    if (!s) throw new Error('Böyle bir sekme yok: ' + id);
    if (this.aktif && this.aktif !== s) await this.#yayin(this.aktif, false);
    this.aktif = s;
    if (!this.diyalog) await s.p.bringToFront().catch(() => {});
    await this.#yayin(s, this.izleyici > 0);
    this.#durum();
  }
  async yeniSekme(url) { const p = await this.ctx.newPage(); await this.#ekle(p); if (url) await this.git(url); return this.aktif?.id; }
  async kapat(id) { const s = this.sekmeler.get(+id); if (!s) throw new Error('Böyle bir sekme yok: ' + id); await s.p.close(); }

  adres(g) {
    g = String(g).trim();
    if (/^about:blank$/i.test(g)) return 'about:blank';
    if (/^https?:\/\//i.test(g)) return g;
    if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(g)) throw new Error('Yalnızca http ve https adresleri açılabilir.');
    if (!/\s/.test(g) && /^(localhost|[^\s/]+\.[^\s/.]{2,}|\d+\.\d+\.\d+\.\d+)(:\d+)?([/?#].*)?$/i.test(g)) return 'https://' + g;
    return 'https://duckduckgo.com/?q=' + encodeURIComponent(g);
  }
  // Uyarı penceresi açılırsa işlem onu beklerken takılıp kalmaz.
  async #yaris(is) {
    if (this.diyalog) throw new Error(`Sayfada bir uyarı penceresi açık: "${this.diyalog.d.message()}". Önce onu kapat.`);
    let dinle; const d = new Promise(r => { dinle = () => r('diyalog'); this.once('diyalog', dinle); });
    is = is(); is.catch(() => {});
    try { return await Promise.race([is, d]); } finally { this.off('diyalog', dinle); }
  }
  async git(g) {
    const u = this.adres(g), s = this.aktif;
    try { await this.#yaris(() => s.p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 })); }
    catch (e) {
      s.yukleniyor = false; this.#durum();
      const m = e.message.split('\n')[0];
      if (/ERR_ABORTED|interrupted by another/.test(m)) return;
      if (/ERR_TUNNEL_CONNECTION_FAILED/.test(m)) throw new Error('Siteye bağlanılamadı (adres yanlış, site kapalı ya da iç ağ adresi).');
      if (/Timeout/.test(m)) throw new Error('Site 45 saniyede açılmadı.');
      throw new Error(m.replace(/^page\.goto: /, ''));
    }
  }
  async geri() { await this.#yaris(() => this.p.goBack({ waitUntil: 'commit', timeout: 15000 })); }
  async ileri() { await this.#yaris(() => this.p.goForward({ waitUntil: 'commit', timeout: 15000 })); }
  async yenile() { await this.#yaris(() => this.p.reload({ waitUntil: 'commit', timeout: 30000 })); }
  dur() { return this.aktif.cdp.send('Page.stopLoading'); }

  /* --- ekrandan dokunma --- */
  #fare(type, x, y, ek = {}) { return this.aktif.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...ek }); }
  // Mobil uyumlu olmayan sayfalar küçültülerek gösterilir; Chromium o zaman küçültülmemiş koordinat bekler.
  async #nokta(x, y) {
    const a = this.aktif;
    const m = await a.cdp.send('Page.getLayoutMetrics').catch(() => null), o = (m?.cssVisualViewport?.clientWidth || a.gw) / a.gw;
    a.oran = Math.abs(o - 1) < 0.06 ? 1 : o; // küçük fark kaydırma çubuğundandır
    return [x * a.oran, y * a.oran];
  }
  async dokun(x, y, kez = 1) {
    await this.#yaris(async () => {
      [x, y] = await this.#nokta(x, y);
      await this.#fare('mouseMoved', x, y, { button: 'none', clickCount: 0 });
      for (let i = 1; i <= kez; i++) { await this.#fare('mousePressed', x, y, { clickCount: i, buttons: 1 }); await this.#fare('mouseReleased', x, y, { clickCount: i }); }
    });
  }
  async fareBas(x, y) { return this.#fare('mousePressed', ...await this.#nokta(x, y), { buttons: 1 }); }
  async fareTasi(x, y) { return this.#fare('mouseMoved', ...await this.#nokta(x, y), { buttons: 1 }); }
  async fareBirak(x, y) { return this.#fare('mouseReleased', ...await this.#nokta(x, y)); }
  kaydir(x, y, dx, dy) {
    return this.#yaris(async () => {
      [x, y] = await this.#nokta(x, y);
      const o = this.aktif.oran;
      await this.aktif.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx * o, deltaY: dy * o });
    });
  }
  tus(k) { return this.#yaris(() => this.p.keyboard.press(k)); }
  async yaz(metin) {
    await this.#yaris(async () => {
      await this.p.keyboard.press('ControlOrMeta+a');
      if (metin) await this.p.keyboard.insertText(metin); else await this.p.keyboard.press('Delete');
    });
  }

  // İmleç bir yazı kutusunda ya da açılır listede mi?
  async odak() {
    if (!this.aktif || this.diyalog) return null;
    for (const f of this.p.frames()) {
      const r = await Promise.race([f.evaluate(() => {
        if (!document.hasFocus()) return null;
        let e = document.activeElement;
        while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
        if (!e || e.tagName === 'IFRAME') return null;
        const ad = e.getAttribute('aria-label') || e.labels?.[0]?.innerText || e.placeholder || e.name || '';
        if (e.tagName === 'SELECT') return { tur: 'liste', ad: ad.trim().slice(0, 60), secili: e.selectedIndex,
          secenek: [...e.options].slice(0, 400).map(o => ({ t: o.text, k: o.disabled })) };
        const yazi = e.tagName === 'TEXTAREA' || e.isContentEditable ||
          (e.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/.test(e.type));
        if (!yazi || e.readOnly || e.disabled) return null;
        const gizli = e.type === 'password';
        return { tur: 'yazi', ad: ad.trim().slice(0, 60), gizli, tip: e.type || 'text', cok: e.tagName !== 'INPUT',
          deger: gizli ? '' : (e.isContentEditable ? e.innerText : e.value).slice(0, 5000) };
      }).catch(() => null), bekle(700).then(() => null)]);
      if (r) return r;
    }
    return null;
  }
  async listeSec(i) {
    for (const f of this.p.frames()) {
      const ok = await f.evaluate(i => {
        const e = document.activeElement;
        if (!document.hasFocus() || e?.tagName !== 'SELECT') return false;
        e.selectedIndex = i; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }, i).catch(() => false);
      if (ok) return;
    }
  }

  /* --- uyarı pencereleri ve dosyalar --- */
  #diyalogGeldi(d) {
    if (d.type() === 'beforeunload') return void d.accept().catch(() => {});
    this.diyalog = { d, p: d.page() };
    this.emit('diyalog', { tur: d.type(), mesaj: d.message(), deger: d.defaultValue() });
  }
  #diyalogBitti() { this.diyalog = null; this.emit('diyalogBitti'); }
  async diyalogCevap(evet, metin) {
    const d = this.diyalog?.d; if (!d) return;
    this.#diyalogBitti();
    await (evet ? d.accept(d.type() === 'prompt' ? (metin ?? '') : undefined) : d.dismiss()).catch(() => {});
  }
  async #indir(d) {
    const id = crypto.randomBytes(16).toString('hex'), yol = path.join(this.veri, 'inen', id);
    this.emit('bilgi', 'İndiriliyor: ' + d.suggestedFilename());
    await d.saveAs(yol);
    this.dosyalar.set(id, { yol, ad: d.suggestedFilename() });
    if (this.dosyalar.size > 10) { const [e, v] = this.dosyalar.entries().next().value; this.dosyalar.delete(e); fs.rm(v.yol, () => {}); }
    this.emit('dosya', { id, ad: d.suggestedFilename(), boyut: fs.statSync(yol).size });
  }
  async dosyaVer(liste) { const f = this.secici; this.secici = null; if (f) await f.setFiles(liste); }

  /* --- yapay zekâ için --- */
  async anlik() {
    const s = this.aktif;
    if (this.diyalog) return `[Open ${this.diyalog.d.type()} dialog: "${this.diyalog.d.message()}"] Use browser_dialog first.`;
    let m = await this.#yaris(() => s.p.ariaSnapshot({ mode: 'ai', timeout: 15000 }));
    if (m === 'diyalog') return this.anlik();
    s.baslik = await s.p.title().catch(() => s.baslik);
    // Şifre kutularının içeriği yapay zekâya gitmez.
    for (const f of s.p.frames()) {
      const g = await f.evaluate(() => [...document.querySelectorAll('input[type=password]')].map(e => e.value).filter(Boolean)).catch(() => []);
      for (const v of g) m = m.split(v).join('••••');
    }
    return m;
  }
  yer(ref) {
    if (!/^(f\d+)?e\d+$/.test(ref)) throw new Error('ref must look like e12, taken from the latest snapshot');
    return this.p.locator('aria-ref=' + ref);
  }
  async hassasMi(l) {
    return l.evaluate(e => e.type === 'password' || /(^|\s)(cc-(number|csc|exp)|one-time-code|current-password|new-password)/.test(e.autocomplete || ''),
      null, { timeout: 5000 });
  }
  yap(is) { return this.#yaris(is); }
  // Tıklamadan sonra sayfanın toparlanmasını kısaca bekle.
  async otur() {
    await bekle(250);
    if (!this.diyalog) await Promise.race([this.p.waitForLoadState('domcontentloaded').catch(() => {}), bekle(8000)]);
    await bekle(250);
  }
  // Playwright'ın kendi ekran görüntüsü telefon ölçüsünü bozduğu için doğrudan Chromium'dan alınır.
  async goruntu() {
    const r = await this.#yaris(() => this.aktif.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 65, optimizeForSpeed: true }));
    return r.data;
  }
  get carpan() { return this.masaustu ? 1 : KALITE[this.kalite].dsf; } // görüntü pikseli / sayfa noktası
  async isaretle(l) {
    const k = await l.boundingBox({ timeout: 5000 }).catch(() => null); if (!k) return;
    const o = this.aktif.gw / (await this.p.evaluate(() => innerWidth).catch(() => this.aktif.gw));
    this.emit('imlec', { x: (k.x + k.width / 2) * o, y: (k.y + k.height / 2) * o });
  }
}
