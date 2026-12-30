// Resmi çizgi yollarına (vektör) çevirir ve dört köşeye perspektifle oturtur.
(() => {
  const EN_BUYUK = 1100;

  // Resim -> gri tonlar (saydam yerler beyaz), kenarında 2 piksel beyaz pay.
  function gri(kaynak, en, boy) {
    const k = Math.min(1, EN_BUYUK / Math.max(en, boy)), w = Math.max(8, Math.round(en * k)), h = Math.max(8, Math.round(boy * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(kaynak, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114;
    return { g, w, h };
  }

  // Koyu/açık ayrımı için kendiliğinden sınır (Otsu).
  function esikBul({ g }) {
    const s = new Array(256).fill(0); for (const v of g) s[Math.min(255, v | 0)]++;
    let top = 0; s.forEach((n, i) => top += n * i);
    let ab = 0, ag = 0, en = -1, bas = 128, son = 128;
    for (let i = 0; i < 256; i++) {
      ab += s[i]; if (!ab) continue; const f = g.length - ab; if (!f) break;
      ag += i * s[i]; const m = ag / ab - (top - ag) / f, v = ab * f * m * m;
      if (v > en * 1.000001) { en = v; bas = son = i; } else if (v >= en * .999999) son = i;
    }
    return Math.max(10, Math.min(245, Math.round((bas + son) / 2) + 1));
  }

  // 3x3 yumuşatma: tırtıksız kenar.
  function yumusat(a, w, h) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let t = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { const k = (2 - Math.abs(i)) * (2 - Math.abs(j)); t += a[Y * w + X] * k; n += k; } }
      b[y * w + x] = t / n;
    }
    return b;
  }

  function sadelestir(p, tol) { // Douglas-Peucker (kapalı yol)
    if (p.length < 5) return p;
    const tut = new Uint8Array(p.length), yig = [];
    let uz = 0, ud = -1; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > ud) { ud = d; uz = i; } }
    tut[0] = tut[uz] = 1; yig.push([0, uz], [uz, p.length]);
    while (yig.length) {
      const [a, b] = yig.pop(), A = p[a], B = p[b % p.length], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
      let en = 0, k = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - A[0]) * dy - (p[i][1] - A[1]) * dx) / L; if (d > en) { en = d; k = i; } }
      if (en > tol) { tut[k] = 1; yig.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => tut[i]);
  }

  // Gri -> kapalı yollar. Döner: { oran: en/boy, yol: [[x,y,x,y,...], ...] } (0..1 arası) ya da null.
  function yollar({ g, w, h }, esik, ters) {
    const W = w + 4, H = h + 4; let m = new Float32Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = Math.max(0, Math.min(1, (esik - g[y * w + x]) / 70 + .5)); m[(y + 2) * W + x + 2] = ters ? 1 - t : t; }
    m = yumusat(m, W, H);
    const bag = new Map(), nk = new Map(), es = .5;
    const yat = (x, y) => { const k = (y * W + x) * 2; if (!nk.has(k)) { const a = m[y * W + x], b = m[y * W + x + 1]; nk.set(k, [x + (es - a) / (b - a), y]); } return k; };
    const dik = (x, y) => { const k = (y * W + x) * 2 + 1; if (!nk.has(k)) { const a = m[y * W + x], b = m[(y + 1) * W + x]; nk.set(k, [x, y + (es - a) / (b - a)]); } return k; };
    const ekle = (a, b) => { (bag.get(a) || bag.set(a, []).get(a)).push(b); (bag.get(b) || bag.set(b, []).get(b)).push(a); };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = m[i] > es, b = m[i + 1] > es, c = m[i + W + 1] > es, d = m[i + W] > es, n = a | b << 1 | c << 2 | d << 3;
      if (!n || n === 15) continue;
      const U = () => yat(x, y), R = () => dik(x + 1, y), D = () => yat(x, y + 1), L = () => dik(x, y);
      switch (n) {
        case 1: case 14: ekle(L(), U()); break;
        case 2: case 13: ekle(U(), R()); break;
        case 4: case 11: ekle(R(), D()); break;
        case 8: case 7: ekle(D(), L()); break;
        case 3: case 12: ekle(L(), R()); break;
        case 6: case 9: ekle(U(), D()); break;
        case 5: ekle(L(), U()); ekle(R(), D()); break;
        case 10: ekle(U(), R()); ekle(D(), L()); break;
      }
    }
    const gez = new Set(), ham = [];
    for (const bas of bag.keys()) {
      if (gez.has(bas)) continue;
      const p = []; let k = bas, on = -1;
      while (k !== undefined && !gez.has(k)) { gez.add(k); p.push(nk.get(k)); const s = bag.get(k).find(q => q !== on && !gez.has(q)); on = k; k = s; }
      let al = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; al += p[i][0] * q[1] - q[0] * p[i][1]; }
      if (Math.abs(al / 2) > Math.max(12, w * h * .00002)) ham.push(p);
    }
    if (!ham.length) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of ham) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const en = x1 - x0, by = y1 - y0; if (en < 3 || by < 3) return null;
    return { oran: en / by, yol: ham.map(p => sadelestir(p, .45).flatMap(([x, y]) => [+((x - x0) / en).toFixed(5), +((y - y0) / by).toFixed(5)])) };
  }

  // Deneme şekli: resim seçilene kadar.
  function agac() {
    const p = [[800, 0], [1220, 700], [1007, 700], [1400, 1150], [1116, 1150], [1600, 1600], [880, 1600], [880, 2000], [720, 2000], [720, 1600], [0, 1600], [484, 1150], [200, 1150], [593, 700], [380, 700]];
    return { oran: .8, yol: [p.flatMap(([x, y]) => [x / 1600, y / 2000])] };
  }

  // Birim kareyi (0,0)(1,0)(1,1)(0,1) dört köşeye taşıyan perspektif.
  function perspektif([a, b, c, d]) {
    const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
    const t = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / t, h = (dx1 * sy - sx * dy1) / t;
    const A = b[0] - a[0] + g * b[0], B = d[0] - a[0] + h * d[0], D = b[1] - a[1] + g * b[1], E = d[1] - a[1] + h * d[1];
    return (u, v) => { const w = g * u + h * v + 1; return [(A * u + B * v + a[0]) / w, (D * u + E * v + a[1]) / w]; };
  }

  // Köşeler dışbükey bir dörtgen mi? (Ters dönmüş ya da çökmüş yerleşimi engeller.)
  function gecerli(k) {
    for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4], c = k[(i + 2) % 4]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < 1e-5) return false; }
    return true;
  }

  window.Siluet = { gri, esikBul, yollar, agac, perspektif, gecerli };
})();
