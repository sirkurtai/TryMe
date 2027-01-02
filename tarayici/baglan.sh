#!/usr/bin/env bash
# Codespace açılınca bağlantıyı gösterir, sonra olan biteni yazar (bu yazılar Codespace'i uyanık tutar).
cd "$(dirname "$0")"
echo; echo "  Ortak Tarayıcı hazırlanıyor, 1-2 dakika sürebilir…"
for _ in $(seq 90); do [ -s veri/adres ] && break; sleep 2; done
if [ ! -s veri/adres ]; then
  echo; echo "  Açılamadı. Aşağıdaki satırları Claude'a gönder:"; tail -n 15 veri/gunluk.txt veri/kapi.txt veri/tunel.txt 2>/dev/null; exit 1
fi
a=$(cat veri/adres); k=$(cat veri/anahtar)
echo; echo "  HAZIR. Bu bağlantıyı aç ve ana ekranına ekle:"; echo; echo "  $a/#a=$k"; echo
echo "  Anahtar sorarsa: $k"; echo "  Bu bağlantı ve anahtar sana özel, kimseyle paylaşma."; echo
[ -n "$BROWSER" ] && "$BROWSER" "$a/#a=$k" >/dev/null 2>&1
tail -n 0 -F veri/gunluk.txt
