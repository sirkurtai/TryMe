// İki cihazı buluşturur: kısa mesajlar şifreli olarak herkese açık MQTT sunucularından geçer,
// görüntü WebRTC ile cihazlar arasında doğrudan gider.
(() => {
  const SUNUCULAR = window.DUVAR_SUNUCU || ['wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const BUZ = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  const YZ = new TextEncoder(), OK = new TextDecoder();
  const rasgele = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

  // ---- Küçük MQTT istemcisi (yalnız QoS 0) ----
  function mqtt(adres, konu, gelen, durum) {
    let ws, zil, kapali = false, acik = false, bek = 1000, tampon = new Uint8Array(0);
    const metin = s => { const b = YZ.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const paket = (tur, govde) => { const u = []; let n = govde.length; do { let b = n % 128; n = n >> 7; if (n) b |= 128; u.push(b); } while (n); const p = new Uint8Array(1 + u.length + govde.length); p[0] = tur; p.set(u, 1); p.set(govde, 1 + u.length); return p; };
    function isle(d) {
      const y = new Uint8Array(tampon.length + d.length); y.set(tampon); y.set(d, tampon.length); tampon = y;
      for (;;) {
        let n = 0, k = 1, c = 1, b; if (tampon.length < 2) return;
        do { if (c >= tampon.length) return; b = tampon[c++]; n += (b & 127) * k; k *= 128; } while (b & 128);
        if (tampon.length < c + n) return;
        const tur = tampon[0] >> 4, g = tampon.slice(c, c + n); tampon = tampon.slice(c + n);
        if (tur === 2) { if (g[1]) return ws.close(); ws.send(paket(0x82, [0, 1, ...metin(konu), 0])); }
        else if (tur === 9) { acik = true; bek = 1000; durum(); }
        else if (tur === 3) { const kl = g[0] << 8 | g[1]; gelen(OK.decode(g.slice(2 + kl))); }
      }
    }
    function ac() {
      if (kapali) return; tampon = new Uint8Array(0);
      try { ws = new WebSocket(adres, 'mqtt'); } catch { return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => { ws.send(paket(0x10, [...metin('MQTT'), 4, 2, 0, 60, ...metin('dv' + rasgele(8))])); clearInterval(zil); zil = setInterval(() => ws.readyState === 1 && ws.send(paket(0xC0, [])), 25000); };
      ws.onmessage = e => isle(new Uint8Array(e.data));
      ws.onclose = () => { clearInterval(zil); acik = false; durum(); if (!kapali) setTimeout(ac, bek = Math.min(15000, bek * 1.6)); };
    }
    ac();
    return { get acik() { return acik; }, yolla(s) { if (acik && ws.readyState === 1) ws.send(paket(0x30, [...metin(konu), ...YZ.encode(s)])); }, kapat() { kapali = true; clearInterval(zil); ws && ws.close(); } };
  }

  // ---- Şifreli oda ----
  async function oda(kod, gelen, durum) {
    const ham = await crypto.subtle.importKey('raw', YZ.encode(kod), 'PBKDF2', false, ['deriveBits']);
    const bit = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: YZ.encode('duvar-1'), iterations: 200000 }, ham, 384));
    const anahtar = await crypto.subtle.importKey('raw', bit.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const konu = 'duvar1/' + [...bit.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('');
    const ben = rasgele(6), gorulen = new Set(); let kapali = false;
    const al = async s => {
      try {
        const y = Uint8Array.from(atob(s), c => c.charCodeAt(0));
        const o = JSON.parse(OK.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: y.slice(0, 12) }, anahtar, y.slice(12))));
        if (kapali || o.kim === ben || (o.kime && o.kime !== ben) || gorulen.has(o.no)) return;
        gorulen.add(o.no); if (gorulen.size > 2000) gorulen.clear(); gelen(o);
      } catch { /* başkasının ya da bozuk mesaj */ }
    };
    const hatlar = SUNUCULAR.map(a => mqtt(a, konu, al, () => durum && durum()));
    return {
      ben, get acik() { return hatlar.some(h => h.acik); },
      async yolla(o) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, YZ.encode(JSON.stringify({ ...o, kim: ben, no: rasgele(6) }))));
        const y = new Uint8Array(12 + c.length); y.set(iv); y.set(c, 12); let s = ''; for (const b of y) s += String.fromCharCode(b);
        s = btoa(s); hatlar.forEach(h => h.yolla(s));
      },
      kapat() { kapali = true; hatlar.forEach(h => h.kapat()); }
    };
  }

  // Büyük mesajları parçalayan veri kanalı.
  function kanal(dc, gelen) {
    const parca = new Map();
    dc.onmessage = e => { try { const p = JSON.parse(e.data); if (p.n === 1) return gelen(JSON.parse(p.s)); const d = parca.get(p.id) || parca.set(p.id, []).get(p.id); d[p.i] = p.s; if (d.filter(x => x !== undefined).length === p.n) { parca.delete(p.id); gelen(JSON.parse(d.join(''))); } } catch (h) { console.warn(h); } };
    return o => { if (dc.readyState !== 'open') return; const s = JSON.stringify(o), B = 12000, n = Math.ceil(s.length / B), id = rasgele(4); for (let i = 0; i < n; i++) dc.send(JSON.stringify({ id, i, n, s: s.slice(i * B, (i + 1) * B) })); };
  }

  // Uzak adresler (ICE), karşı tarafın tarifi gelmeden önce ulaşırsa bekletilir.
  function buzKutusu(pc) {
    const bek = []; let hazir = false;
    return { ekle(c) { hazir ? pc.addIceCandidate(c).catch(() => {}) : bek.push(c); }, ac() { hazir = true; bek.splice(0).forEach(c => pc.addIceCandidate(c).catch(() => {})); } };
  }

  // ---- Kamera tarafı ----
  // olay: { durum(baglıSayısı, sunucuVar), mesaj(o, yollayan), yeni(yolla) }
  async function kamera(kod, akis, olay) {
    const uc = new Map(); let iz = akis.getVideoTracks()[0], bitti = false;
    const say = () => [...uc.values()].filter(u => u.bagli).length, bildir = () => olay.durum(say(), o.acik);
    const sil = id => { const u = uc.get(id); if (!u) return; uc.delete(id); clearTimeout(u.sure); u.pc.close(); bildir(); };
    async function ekle(id) {
      if (uc.has(id)) return; if (uc.size >= 4) { const eski = [...uc].find(([, u]) => !u.bagli); if (!eski) return; sil(eski[0]); }
      const pc = new RTCPeerConnection(BUZ), u = { pc, bagli: false, buz: buzKutusu(pc) }; uc.set(id, u);
      u.sure = setTimeout(() => !u.bagli && sil(id), 25000);
      pc.onicecandidate = e => e.candidate && o.yolla({ t: 'buz', kime: id, c: e.candidate.toJSON() });
      pc.onconnectionstatechange = () => { if (uc.get(id) !== u) return; const s = pc.connectionState; if (s === 'connected') { u.bagli = true; clearTimeout(u.sure); bildir(); } else if (s === 'failed' || s === 'closed') sil(id); else if (s === 'disconnected') setTimeout(() => pc.connectionState === 'disconnected' && sil(id), 8000); };
      const dc = pc.createDataChannel('duvar'); u.yolla = kanal(dc, m => m.t === 'hosca' ? sil(id) : olay.mesaj(m, id)); dc.onopen = () => olay.yeni(u.yolla);
      const v = pc.addTransceiver(iz, { direction: 'sendonly', streams: [akis] }); u.v = v.sender;
      await pc.setLocalDescription(await pc.createOffer());
      try { const p = v.sender.getParameters(); if (p.encodings && p.encodings.length) { p.encodings[0].maxBitrate = 9e6; p.encodings[0].maxFramerate = 24; } p.degradationPreference = 'maintain-resolution'; await v.sender.setParameters(p); } catch { /* bazı tarayıcılar desteklemez */ }
      o.yolla({ t: 'teklif', kime: id, sdp: pc.localDescription.sdp });
    }
    const o = await oda(kod, async m => {
      if (bitti) return; const u = uc.get(m.kim);
      try {
        if (m.t === 'merhaba') { if (!u) await ekle(m.kim); else if (!u.bagli && u.pc.signalingState === 'have-local-offer') o.yolla({ t: 'teklif', kime: m.kim, sdp: u.pc.localDescription.sdp }); }
        else if (m.t === 'cevap' && u && u.pc.signalingState === 'have-local-offer') { await u.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); u.buz.ac(); }
        else if (m.t === 'buz' && u) u.buz.ekle(m.c);
      } catch (h) { console.warn(h); sil(m.kim); }
    }, () => o && bildir());
    bildir();
    return {
      yolla(m, haric) { uc.forEach((u, id) => id !== haric && u.yolla(m)); },
      izDegis(yeni) { akis = yeni; iz = yeni.getVideoTracks()[0]; uc.forEach(u => u.v && u.v.replaceTrack(iz).catch(() => {})); },
      kapat() { bitti = true; uc.forEach(u => u.pc.close()); uc.clear(); o.kapat(); }
    };
  }

  // ---- Ekran tarafı ----
  // olay: { akis(stream), durum(ad), mesaj(o), yeni(yolla) }   ad: sunucu | araniyor | baglaniyor | bagli | koptu | olmadi
  async function ekran(kod, olay) {
    let pc, buz, yolla, zil, bitti = false, bagli = false, o, teklifte = 0, deneme = 0;
    const birak = () => { if (pc) { const p = pc; pc = null; p.onconnectionstatechange = null; p.close(); } bagli = false; yolla = null; };
    const basa = ad => { if (bitti) return; birak(); o && o.kapat(); olay.durum(ad); clearInterval(zil); setTimeout(baslat, 800); };
    async function baslat() {
      if (bitti) return;
      o = await oda(kod, async m => {
        if (bitti) return;
        try {
          if (m.t === 'teklif') {
            if (pc) return; teklifte = Date.now(); olay.durum('baglaniyor');
            const p = pc = new RTCPeerConnection(BUZ), id = m.kim, bu = o; buz = buzKutusu(p);
            p.ontrack = e => olay.akis(e.streams[0] || new MediaStream([e.track]));
            p.ondatachannel = e => { const dc = e.channel; yolla = kanal(dc, olay.mesaj); const ac = () => olay.yeni(yolla); dc.readyState === 'open' ? ac() : dc.onopen = ac; };
            p.onicecandidate = e => e.candidate && bu.yolla({ t: 'buz', kime: id, c: e.candidate.toJSON() });
            p.onconnectionstatechange = () => { if (p !== pc) return; const s = p.connectionState; if (s === 'connected') { bagli = true; deneme = 0; olay.durum('bagli'); } else if (s === 'failed') { deneme++; basa(bagli ? 'koptu' : 'olmadi'); } else if (s === 'disconnected') setTimeout(() => p === pc && p.connectionState === 'disconnected' && basa('koptu'), 5000); };
            await p.setRemoteDescription({ type: 'offer', sdp: m.sdp }); buz.ac();
            await p.setLocalDescription(await p.createAnswer()); bu.yolla({ t: 'cevap', kime: id, sdp: p.localDescription.sdp });
          } else if (m.t === 'buz' && pc) buz.ekle(m.c);
        } catch (h) { console.warn(h); basa('olmadi'); }
      });
      if (bitti) return o.kapat();
      const sor = () => { if (bagli) return; if (pc) { if (Date.now() - teklifte > 20000) { deneme++; basa('olmadi'); } return; } olay.durum(o.acik ? 'araniyor' : 'sunucu', deneme); o.yolla({ t: 'merhaba' }); };
      sor(); zil = setInterval(sor, 1500);
    }
    baslat();
    return { yolla(m) { yolla && yolla(m); }, kapat() { bitti = true; yolla && yolla({ t: 'hosca' }); clearInterval(zil); setTimeout(() => { birak(); o && o.kapat(); }, 150); } };
  }

  const HARF = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const yeniKod = () => { let s = ''; while (s.length < 8) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += HARF[b % 31]; } return s; };
  const kodDuzelt = s => (s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[Iİ1L]/g, 'J').replace(/[O0]/g, 'Q').slice(0, 8);
  window.Baglanti = { kamera, ekran, yeniKod, kodDuzelt };
})();
