#!/usr/bin/env bash
# Drei-Tasten-Leiste (NativeTastenleisteTest) auf dem laufenden Emulator, mit der mitgelieferten WebView (ab 120) und danach mit der
# neueren aus work/webview-runtime (Fassungen ab 140 verhalten sich beim Rand anders). Bilder kommen als base64 ins Protokoll, weil die
# Lauf-Anhänge nicht von jeder Umgebung aus zu laden sind: tools/native/bilder-aus-protokoll.py. Aufruf: run-tastenleiste.sh <Name>
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
lauf="$1"; app=de.familyprojekt.workflowpdf.pro.debug; raus="work/tasten/$lauf"; mkdir -p "$raus"; rot=0
einbauen(){ local v; for v in 1 2 3 4; do timeout 90 adb install -r -t -d "$1" && return 0; sleep 12; done; return 1; }
einbauen "$(ls android/app/build/outputs/apk/debug/*.apk | head -1)" || exit 1
einbauen "$(ls android/app/build/outputs/apk/androidTest/debug/*.apk | head -1)" || exit 1
fahren(){
  adb logcat -c; adb shell run-as "$app" rm -rf files/tasten
  timeout 1100 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeTastenleisteTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/$1.txt" 2>&1
  timeout 30 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p' > "$raus/$1-werte.txt"; echo "== Werte $1"; cat "$raus/$1-werte.txt"
  grep -q '^OK (' "$raus/$1.txt" || { rot=1; echo "== rot $1"; sed -n '/^There w/,$p' "$raus/$1.txt" | head -40; }
  mkdir -p "$raus/$1"; for b in $(adb shell run-as "$app" ls files/tasten 2>/dev/null | tr -d '\r'); do adb exec-out run-as "$app" cat "files/tasten/$b" > "$raus/$1/$b"; convert "$raus/$1/$b" -quality 60 "$raus/$1/${b%.png}.jpg" 2>/dev/null || cp "$raus/$1/$b" "$raus/$1/${b%.png}.jpg"
    echo "BILD-ANFANG $lauf-${b%.png}.jpg"; base64 -w 900 "$raus/$1/${b%.png}.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; done
}
if [ -z "${NUR_START:-}" ]; then
haupt="$(adb shell dumpsys webviewupdate | sed -nE 's/.*Current WebView package.*, ([0-9]+)\..*/\1/p' | head -1)"; echo "Mitgelieferte WebView: $haupt"
[ "${haupt:-0}" -ge 120 ] && fahren mitgeliefert
neu="$(python3 -c "import json;print(json.load(open('work/webview-runtime/manifest.json'))['provider']['version'].split('.')[0])")"
if [ "$neu" != "$haupt" ]; then if python3 tools/native/webview-runtime.py install work/webview-runtime; then fahren neu; else rot=1; fi; fi
# B1s Probe mit der neuesten WebView: neuer Stand grün, 1.0.31 ohne die Korrektur rot (nur auf API 36 gefragt, billig genug für alle)
handy(){ timeout 300 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeHandyleisteTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/handy-$1.txt" 2>&1
  mkdir -p "$raus/bilder"; adb exec-out run-as "$app" cat files/handyleiste.png > "$raus/bilder/h.png" 2>/dev/null; convert "$raus/bilder/h.png" -resize 40% -quality 70 "$raus/bilder/h.jpg" 2>/dev/null || cp "$raus/bilder/h.png" "$raus/bilder/h.jpg"
  [ -s "$raus/bilder/h.jpg" ] && { echo "BILD-ANFANG $lauf-handyleiste-$1.jpg"; base64 -w 900 "$raus/bilder/h.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; }
  grep -E 'Seite liegt unter|Unterleiste ganz|Timed out|^OK' "$raus/handy-$1.txt" | head -3; grep -q '^OK (' "$raus/handy-$1.txt"; }
adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton; sleep 3
echo "== NativeHandyleisteTest neuer Stand"; if handy neu; then echo "HANDY neu gruen"; else echo "HANDY neu ROT"; rot=1; fi
fi
python3 tools/native/webview-runtime.py install work/webview-runtime >/dev/null || rot=1
# Start Bild für Bild: 1.0.32 (Gegenprobe, dort ist der alte Kopf zu sehen) gegen den neuen Stand
# Je Start vorher die App-Daten leeren: nur beim allerersten Öffnen (nichts im Zwischenspeicher) stand der alte Kopf auf den Bildern.
startbild(){ local n gut=0; for n in 1; do startbild1 "$1" "$n" && gut=$((gut+1)); done; echo "STARTBILD $1: $gut von 1 Durchgang (je 6 Starts) ohne alten Kopf"; [ $gut = 1 ]; }
startbild1(){ adb shell pm clear "$app" >/dev/null; adb logcat -c
  timeout 200 adb shell am instrument -w -r -e stand "$1$2" -e runden 1 -e class de.familyprojekt.workflowpdf.pro.NativeStartBildTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/start-$1$2.txt" 2>&1
  timeout 30 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p'
  mkdir -p "$raus/start"; for b in $(adb shell run-as "$app" ls files/tasten 2>/dev/null | tr -d '\r' | head -4); do adb exec-out run-as "$app" cat "files/tasten/$b" > "$raus/start/$b"; convert "$raus/start/$b" -quality 60 "$raus/start/${b%.png}.jpg" 2>/dev/null || cp "$raus/start/$b" "$raus/start/${b%.png}.jpg"
    echo "BILD-ANFANG $lauf-${b%.png}.jpg"; base64 -w 900 "$raus/start/${b%.png}.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; done
  if grep -q '^OK (' "$raus/start-$1$2.txt"; then echo "STARTBILD $1$2 gruen"; else echo "STARTBILD $1$2 ROT"; sed -n '/^There w/,$p' "$raus/start-$1$2.txt" | head -6 | cut -c1-900; return 1; fi; }
einbauen android/app/build/outputs/apk/alt/app-alt.apk && { startbild alt && echo "Gegenprobe Start entgangen"; }
einbauen android/app/build/outputs/apk/debug/app-debug.apk && { startbild neu || rot=1; }
farbe(){ adb shell run-as "$app" rm -rf files/tasten; adb logcat -c
  timeout 300 adb shell am instrument -w -r -e stand "$1" -e class de.familyprojekt.workflowpdf.pro.NativeTastenFarbeTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/farbe.txt" 2>&1
  timeout 30 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE "s/.*WFP-Geraete *\\( *[0-9]+\\): /$1 /p"
  local b; mkdir -p "$raus/farbe"; for b in $(adb shell run-as "$app" ls files/tasten 2>/dev/null | tr -d '\r'); do adb exec-out run-as "$app" cat "files/tasten/$b" > "$raus/farbe/$b"; convert "$raus/farbe/$b" -quality 60 "$raus/farbe/${b%.png}.jpg" 2>/dev/null || cp "$raus/farbe/$b" "$raus/farbe/${b%.png}.jpg"
    echo "BILD-ANFANG $lauf-$1-${b%.png}.jpg"; base64 -w 900 "$raus/farbe/${b%.png}.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; done
  if grep -q '^OK (' "$raus/farbe.txt"; then echo "TASTENFARBE $1 gruen"; else echo "TASTENFARBE $1 ROT"; sed -n '/^There w/,$p' "$raus/farbe.txt" | head -5 | cut -c1-600; return 1; fi; }
farbe neu || rot=1
einbauen android/app/build/outputs/apk/alt/app-alt.apk && farbe alt
exit $rot
