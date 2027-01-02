#!/usr/bin/env bash
# Sunucuyu arka planda açık tutar ve dışarıdan erişilen adresi hazırlar.
cd "$(dirname "$0")"
mkdir -p veri; chmod 700 veri
if [ "$1" != dongu ]; then
  rm -f veri/adres
  # Her açılışta son sürümü al.
  if [ -n "$CODESPACE_NAME" ]; then
    once=$(md5sum package-lock.json)
    timeout 40 git pull -q --ff-only 2>/dev/null
    [ "$once" = "$(md5sum package-lock.json)" ] || bash kur.sh > veri/kur.txt 2>&1
  fi
  if [ -f veri/pid ] && kill -0 "$(cat veri/pid)" 2>/dev/null && grep -q baslat.sh "/proc/$(cat veri/pid)/cmdline" 2>/dev/null; then pkill -TERM -s "$(cat veri/pid)"; sleep 2; fi
  setsid nohup bash baslat.sh dongu >/dev/null 2>&1 < /dev/null &
  sleep 1; exit 0
fi
echo $$ > veri/pid
export PORT=${PORT:-8080}
( while true; do node sunucu.js; sleep 2; done ) > veri/gunluk.txt 2>&1 &

acikMi() { curl -fsS -m 10 "$1/saglik" 2>/dev/null | grep -q ortak-tarayici; }
for _ in $(seq 60); do acikMi "http://127.0.0.1:$PORT" && break; sleep 1; done

if [ -n "$CODESPACE_NAME" ]; then
  a="https://$CODESPACE_NAME-$PORT.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  for _ in $(seq 8); do
    gh codespace ports visibility "$PORT:public" -c "$CODESPACE_NAME" > veri/kapi.txt 2>&1
    sleep 3
    if acikMi "$a"; then echo "$a" > veri/adres; break; fi
  done
fi
# Kapı açılamazsa yedek yol: Cloudflare'in hesapsız geçici tüneli (adres her açılışta değişir).
if [ ! -s veri/adres ] && [ -n "$CODESPACE_NAME$TUNEL" ]; then
  [ -x veri/cloudflared ] || { curl -fsSL -o veri/cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$(dpkg --print-architecture)" && chmod +x veri/cloudflared; }
  veri/cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" > veri/tunel.txt 2>&1 &
  for _ in $(seq 40); do
    a=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' veri/tunel.txt | head -1)
    if [ -n "$a" ] && acikMi "$a"; then echo "$a" > veri/adres; echo gecici > veri/tur; break; fi
    sleep 2
  done
fi
wait
