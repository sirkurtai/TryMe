#!/bin/bash
# Drives the real app with the remote's keys and checks its log and its pictures.
mkdir -p shots; P=com.reelstv.app; FAIL=0; A=app/build/outputs/apk/debug/app-debug.apk
bash test/media.sh > shots/media.txt 2>&1; 
adb shell wm size 1080x1920; adb shell wm density 320; sleep 6; adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1; adb shell settings put global policy_control immersive.full=*; adb shell settings put secure immersive_mode_confirmations confirmed
adb shell settings put secure show_ime_with_hard_keyboard 0
adb install -r $A || exit 1
adb shell run-as $P mkdir -p files; for f in phone wide once black; do adb push /tmp/site/$f.h264 /data/local/tmp/ >/dev/null; adb shell run-as $P cp /data/local/tmp/$f.h264 files/; done
adb logcat -c; adb logcat -v time ReelsTV:I AndroidRuntime:E AirPlayService:I NsdServiceManager:I VideoRenderer:I VideoPipeline:V '*:S' > shots/log.txt & LOG=$!
shot() { adb exec-out screencap -p > shots/$1.png; }
key() { adb shell input keyevent "$@"; sleep 1; }
start() { adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 5; }
mark() { MARK=$(wc -l < shots/log.txt); echo "--- $1"; }
want() { for i in $(seq $2); do tail -n +$((MARK+1)) shots/log.txt | grep -qE "$1" && { echo "OK   $1"; return; }; sleep 1; done; echo "FAIL $1"; FAIL=1; }
look() { shot $1; python3 test/look.py shots/$1.png "${@:2}" || FAIL=1; }
fake() { adb shell am broadcast -a com.reelstv.FAKE -n $P/.FakePhone --ez on $1 --es file ${4:-phone.h264} --ei w ${2:-498} --ei h ${3:-1080} $5 $6 $7 >/dev/null; }
(cd /tmp/site && python3 -m http.server 8000 >/dev/null 2>&1) & WEB=$!
mark start; start; shot 01-home; want 'MIRROR-SERVER RUNNING' 10; want '_airplay._tcp registered: Reels TV' 15
adb forward tcp:7000 tcp:7000; python3 test/ask.py || FAIL=1
key 19; key 19; mark home-turned; key 22; want 'TURN 90' 3; sleep 3; shot 02-home-90; key 22; sleep 3; shot 03-home-270; key 22; sleep 1
mark mirror; fake true; want 'MIRROR on' 5; want 'Video codec started' 10; sleep 9; look 04-wide green 0 498x1080
mark turn; key 22; sleep 6; look 05-turned green 90 885x1920; grep -c 'Video codec started' shots/log.txt | grep -qx 1 && echo "OK   kept playing while turning" || { echo "FAIL restarted"; FAIL=1; }
mark fill; key 23; want 'FILL true' 3; sleep 5; shot 06-filled; key 23; sleep 4
key 22; sleep 6; look 07-other-way green 270 885x1920
mark phone-ends; fake false; want 'MIRROR off' 5; sleep 2; shot 08-after
mark away; key 3; want 'Server stopped' 20; sleep 2
mark again; start; want 'MIRROR-SERVER RUNNING' 8; python3 test/ask.py || FAIL=1; fake true; want 'MIRROR on' 5; sleep 9; look 09-again green 270 885x1920
mark back; key 4; want 'MIRROR off' 5; fake false; want 'Server started' 8; python3 test/ask.py || FAIL=1; sleep 2; shot 10-back; key 22; sleep 3
mark lying-phone; fake true 1080 498 wide.h264; want 'MIRROR on' 5; sleep 9; look 11-lying-phone orange 0 1920x885; fake false; sleep 3
mark still; fake true 498 1080 once.h264 --ez once true; want 'picture seen' 8; sleep 7; look 20-still green 0 498x1080; key 21; sleep 2; shot 21-info; key 21; fake false; want 'MIRROR off' 5; sleep 2
tail -n +$((MARK+1)) shots/log.txt | grep -qE 'software decoder|WARN' && { echo "FAIL needless change"; FAIL=1; }
mark black; fake true 498 1080 black.h264; want 'using the software decoder: empty' 12; want 'WARN Telefon bo' 12; sleep 1; shot 22-black; fake false; want 'MIRROR off' 5; sleep 2; adb shell am force-stop $P; start
mark broken; fake true 498 1080 once.h264 --ez broken true; want 'using the software decoder: empty' 12; want 'c2.android.avc|OMX.google' 6; want 'picture seen' 6; want 'SOFTWARE kept' 3; sleep 6; look 23-broken green 0 498x1080
fake false; sleep 3; adb shell am force-stop $P; start; mark remembered; fake true; want 'Video codec started.*(c2.android|OMX.google)' 8; want 'picture seen' 6; sleep 6; look 24-remembered green 0 498x1080; fake false; sleep 2
mark update; cp update.apk /tmp/site/update.apk; python3 -c "import json,hashlib,os;f='/tmp/site/update.apk';json.dump(dict(versionCode=99999,versionName='1.0.99999',url='http://10.0.2.2:8000/update.apk',sha256=hashlib.sha256(open(f,'rb').read()).hexdigest(),size=os.path.getsize(f)),open('/tmp/site/version.json','w'))"
adb shell appops set $P REQUEST_INSTALL_PACKAGES allow; adb shell am force-stop $P; start; sleep 6; key 19; key 20; shot 12-offer; key 20; key 23; sleep 12; shot 13-confirm
for i in 1 2 3; do adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml > shots/ui.xml
XY=$(python3 -c "import re;s=open('shots/ui.xml').read();m=re.search(r'text=\"(?i:update|install)\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')")
[ -n "$XY" ] && adb shell input tap $XY; sleep 8; done; V=$(adb shell dumpsys package $P | grep -m1 versionCode); echo "$V" | grep -q 99999 && echo "OK   updated" || { echo "FAIL update $V"; FAIL=1; }
start; shot 14-updated; kill $WEB
grep -q 'dropping frame\|stopped taking' shots/log.txt && { echo "FAIL frames lost"; FAIL=1; } || echo "OK   no frame lost"
grep -c "Process: $P" shots/log.txt | grep -qx 0 || { echo "FAIL crash"; FAIL=1; }
adb shell dumpsys meminfo $P | grep -E "TOTAL( PSS)?:" | head -1
grep -v chromium shots/log.txt | cut -c1-190 | tail -150
kill $LOG; exit $FAIL
