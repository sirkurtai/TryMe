// Tarayıcının bütün trafiği bu küçük vekilden geçer. Amaç: açılan sitelerin (ya da yapay zekânın)
// sunucunun kendi iç ağına, yani localhost ve özel adreslere ulaşmasını engellemek.
import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';

const kapali = new net.BlockList();
for (const [a, b] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
  ['168.63.129.16', 32]]) kapali.addSubnet(a, b, 'ipv4');
for (const [a, b] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96], ['2002::', 16]])
  kapali.addSubnet(a, b, 'ipv6');

export function ozelMi(ip) {
  const esle = /^::ffff:/i.test(ip);
  if (esle) return true; // IPv4 gömülü IPv6 adresine gerek yok
  return kapali.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
}

export async function vekilBaslat({ izinliYerel = '', ust = '' } = {}) {
  const ustUrl = ust ? new URL(ust) : null;

  async function coz(host, port) {
    host = host.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
    if (izinliYerel && `${host}:${port}` === izinliYerel) return { host, yerel: true };
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) throw new Error('kapali');
    if (net.isIP(host)) { if (ozelMi(host)) throw new Error('kapali'); return { host }; }
    if (ustUrl) return { host };
    const liste = await dns.lookup(host, { all: true });
    if (!liste.length || liste.some(k => ozelMi(k.address))) throw new Error('kapali');
    // Çözülen adrese bağlanılır; ad ikinci kez çözülüp başka yere yönlendirilemez.
    return { host: (liste.find(k => k.family === 4) || liste[0]).address };
  }

  function baglan(hedef, port) {
    return new Promise((tamam, hata) => {
      if (ustUrl && !hedef.yerel) {
        const s = net.connect(+ustUrl.port || 80, ustUrl.hostname, () =>
          s.write(`CONNECT ${hedef.host}:${port} HTTP/1.1\r\nHost: ${hedef.host}:${port}\r\n\r\n`));
        let bas = Buffer.alloc(0);
        const oku = d => {
          bas = Buffer.concat([bas, d]);
          const i = bas.indexOf('\r\n\r\n');
          if (i < 0) return;
          s.off('data', oku); s.pause();
          if (!/^HTTP\/1\.\d 200/.test(bas.toString('latin1', 0, 20))) { s.destroy(); return hata(new Error('ust')); }
          if (bas.length > i + 4) s.unshift(bas.subarray(i + 4));
          tamam(s);
        };
        s.on('data', oku); s.once('error', hata);
      } else {
        const s = net.connect(port, hedef.host, () => tamam(s));
        s.once('error', hata);
        s.setTimeout(20000, () => { if (s.connecting) s.destroy(new Error('zaman')); });
      }
    });
  }

  const sunucu = http.createServer(async (ist, yan) => {
    try {
      const u = new URL(ist.url);
      if (u.protocol !== 'http:') throw new Error('kapali');
      const port = +u.port || 80;
      const s = await baglan(await coz(u.hostname, port), port);
      const bas = { ...ist.headers, host: u.host };
      delete bas['proxy-connection'];
      const c = http.request({ createConnection: () => s, method: ist.method, path: u.pathname + u.search, headers: bas },
        r => { yan.writeHead(r.statusCode, r.headers); r.pipe(yan); });
      c.on('error', () => yan.destroy());
      yan.on('close', () => s.destroy());
      ist.pipe(c);
    } catch (e) { yan.writeHead(e.message === 'kapali' ? 403 : 502).end(); }
  });
  sunucu.on('connect', async (ist, istemci, kalan) => {
    istemci.on('error', () => {});
    try {
      const m = /^(.*):(\d+)$/.exec(ist.url);
      const port = +m[2];
      const s = await baglan(await coz(m[1], port), port);
      s.on('error', () => istemci.destroy());
      s.on('close', () => istemci.destroy());
      istemci.on('close', () => s.destroy());
      istemci.write('HTTP/1.1 200 OK\r\n\r\n');
      if (kalan.length) s.write(kalan);
      s.pipe(istemci); istemci.pipe(s);
    } catch (e) { istemci.end(`HTTP/1.1 ${e.message === 'kapali' ? '403 Forbidden' : '502 Bad Gateway'}\r\n\r\n`); }
  });
  await new Promise(r => sunucu.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${sunucu.address().port}`;
}
