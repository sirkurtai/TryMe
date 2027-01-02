# TryMe
Yeni çalışmalar burada şekillenir; %80 civarına gelince kendi deposuna taşınır.

| Klasör | Ne | Durum |
|---|---|---|
| `duvar/` | Sabit iPad'in kamerasını iPhone'a yansıtıp silüeti duvarın üstünde gösterir | Sürüm 2, gerçek cihazda denenecek |
| `reels-tv/` | TV kutusu için telefon ekranı yansıtma, yatay/dikey (GPLv3). APK `reels-apk` dalında | Sürüm 1.0.5, gerçek iPhone ile denenecek |
| `tarayici/` | Ortak Tarayıcı: telefondan açılan, Claude ve ChatGPT'nin de kullandığı uzak tarayıcı. Codespaces'te çalışır | Sürüm 1, Codespaces'te denenecek |
| `safak/` | Şafak sayacı: harita, harcırah, batak, satranç, 101; ana ekrana eklenir, internetsiz çalışır | Sürüm 1 |

Depo herkese açıktır: anahtar, şifre veya kişisel bilgi konmaz. Kullanılan hazır kütüphaneler dosya olarak depoda durur (`duvar/lib/qrcode.js`, MIT).

Yeni sürümde `duvar/surum.json`, `duvar/index.html` içindeki `SURUM` ve `?v=` sayıları birlikte artırılır.

`safak/` içinde herhangi bir dosya değişince `sw.js` ve `kurulum.js` içindeki `SURUM` birlikte artırılır; yoksa telefonlar yeni sürümü almaz. Yeni dosya `sw.js` listesine eklenir. Yazı tipi Barlow (OFL, `safak/yazi/OFL.txt`).
