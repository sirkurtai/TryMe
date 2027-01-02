# Ortak Tarayıcı

Sunucuda çalışan tek bir Chromium. Telefondan Chrome ile görülür ve kullanılır; Claude ile ChatGPT aynı sekmelere MCP üzerinden bağlanır.

[![Codespaces'te aç](https://github.com/codespaces/badge.svg)](https://codespaces.new/sirkurtai/TryMe?devcontainer_path=.devcontainer%2Ftarayici%2Fdevcontainer.json&quickstart=1)

1. Düğmeye bas, Codespace'i oluştur. İlk kurulum birkaç dakika sürer.
2. Alttaki terminalde **HAZIR** yazınca çıkan bağlantıyı aç, ana ekrana ekle.
3. Sayfada Menü > **Yapay zekâyı bağla** ile Claude ve ChatGPT bağlantılarını kopyala.

Codespace kullanılmayınca uyur. Aynı düğmeyle uyandırılır; adres ve anahtar aynı kalır. Kapı herkese açılamazsa geçici bir Cloudflare adresi kullanılır; o adres her açılışta değişir.

## Dosyalar

| Dosya | İş |
|---|---|
| `sunucu.js` | Sayfa, canlı görüntü (WebSocket), dosya alma ve verme, anahtar denetimi |
| `tarayici.js` | Chromium: sekmeler, dokunma, yazma, uyarılar |
| `mcp.js` | Yapay zekâ araçları (`/mcp/claude/…`, `/mcp/chatgpt/…`) |
| `ag.js` | Sitelerin sunucunun iç ağına ulaşmasını engelleyen vekil |
| `sayfa/` | Telefon sayfası |
| `kur.sh`, `baslat.sh`, `baglan.sh` | Codespaces kurulumu ve açılışı |

## Güvenlik

- Anahtar ilk açılışta `veri/` içinde üretilir; `veri/` depoya girmez. Çerezler ve oturumlar da oradadır.
- Yapay zekâ ayrı bir anahtar kullanır. Telefondaki **Duraklat** düğmesini kaldıramaz.
- Yapay zekâ şifre, kart ve tek kullanımlık kod kutularına yazamaz; şifre kutusunun içeriği ona gitmez. Giriş yapılmış hesapları ise görür ve kullanabilir.

## Deneme

`npm ci && npx playwright-core install chromium && npm test`

Yaklaşık 900 MB bellek ister; 512 MB'lık ücretsiz sunuculara sığmaz.
