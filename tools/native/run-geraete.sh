#!/usr/bin/env bash
# Geräteprobe auf dem laufenden Emulator: Klappen, Drehen, Fenstergröße, Schrift, Anzeigegröße, Sprache, Tastatur im Betrieb.
# Die Probe selbst ist NativeGeraeteTest; hier nur Einrichten, Starten und Befunde sichern. Aufruf: run-geraete.sh <Name des Laufs> [klapp]
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
lauf="$1"; bauart="${2:-}"; app=de.familyprojekt.workflowpdf.pro.debug; raus="work/geraete/$lauf"; mkdir -p "$raus"
notiz(){ python3 -c "import sys;t=open(sys.argv[2],errors='replace').read()[-9000:]
for o in range(0,len(t),3000):print('::notice title='+sys.argv[1]+'::'+t[o:o+3000].replace('%','%25').replace('\r','').replace('\n','%0A'))" "$1" "$2"; }
# Kurz nach dem Start stürzt der Paketdienst neuer Abbilder manchmal noch einmal ab („Broken pipe“, API 37): warten und dieselbe
# geprüfte Installation wiederholen, höchstens viermal.
trap 'if [ ! -s "$raus/ergebnis.txt" ]; then timeout 20 adb logcat -b crash -d 2>/dev/null | tail -60 > "$raus/absturz.txt"; notiz "Absturz vor der Probe $lauf" "$raus/absturz.txt"; fi' EXIT
einbauen(){ local v; for v in 1 2 3 4; do timeout 90 adb install -r -t "$1" && return 0; echo "Installation $v fehlgeschlagen, neuer Versuch"; sleep 12; timeout 60 adb wait-for-device; done; return 1; }
einbauen "$(ls android/app/build/outputs/apk/debug/*.apk | head -1)" || exit 1
einbauen "$(ls android/app/build/outputs/apk/androidTest/debug/*.apk | head -1)" || exit 1
adb shell settings put secure show_ime_with_hard_keyboard 1
{ echo "Lauf $lauf"; adb shell getprop ro.build.version.release; adb shell getconf PAGE_SIZE; adb shell wm size; adb shell wm density; adb shell cmd device_state print-states; adb shell dumpsys webviewupdate | grep -m1 'Current WebView package'; } > "$raus/geraet.txt" 2>&1
if [ "$bauart" = klapp ]; then
  # Echter Klappsensor des Emulators (Winkelgeber), nicht nur eine gesetzte Fenstergröße.
  for a in fold unfold; do echo "== emu $a"; adb emu $a; sleep 4; adb shell cmd device_state print-state; adb shell dumpsys window displays | grep -m2 -E 'cur=|init='; adb shell dumpsys power | grep -m1 mWakefulness=; done >> "$raus/geraet.txt" 2>&1
fi
notiz "Gerät $lauf" "$raus/geraet.txt"
adb logcat -c || true
adb logcat -G 32M; timeout 3900 adb shell am instrument -w -r -e min 50 -e class de.familyprojekt.workflowpdf.pro.NativeGeraeteTest#falzMessen "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/ergebnis.txt" 2>&1
timeout 30 adb logcat -d -v time '*:E' WFP-Geraete:I ActivityManager:I > "$raus/logcat.txt" 2>&1 || true
timeout 30 adb exec-out run-as "$app" sh -c 'cd files && tar cf - geraete 2>/dev/null' > "$raus/bilder.tar" 2>/dev/null || true
sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p' "$raus/logcat.txt" > "$raus/schritte.txt" || true
notiz "Schritte $lauf" "$raus/schritte.txt"
echo "=== MESSUNG"; grep -E "^(LAUF|FEHLT|SPAET|ZWEITER|NEU ANG|NOCHMALS|ZWISCHEN)" "$raus/schritte.txt" | cut -c1-1200; echo "=== UM DIE FEHLER"; timeout 60 adb logcat -d -v time WFP-Geraete:I | grep -E -B45 "FEHLT Copilot|FEHLT Zyklus" | cut -c1-700 | head -500; echo "=== ANDROID DAZU"; for t in $(timeout 60 adb logcat -d -v time WFP-Geraete:I '*:S' | grep -E "FEHLT (Copilot|Zyklus)" | cut -c7-11 | sort -u | head -4); do timeout 60 adb logcat -d -v time | grep -E "^..-.. $t" | grep -iE "fold|device_?state|posture|WindowExtens|WindowLayout|feature|config" | cut -c1-300 | tail -80; done; echo "=== ERSTER GUTER"; grep -E "^(GUT|FALZ-JAVA)" "$raus/schritte.txt" | head -30 | cut -c1-700
bash tools/native/bekannte-grenze.sh "$raus/schritte.txt" "$lauf"
# „am instrument“ endet auch bei roten Proben mit 0: Ergebnis selbst lesen.
if grep -q '^OK (' "$raus/ergebnis.txt" && ! grep -qE 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' "$raus/ergebnis.txt"; then echo "Geräteprobe $lauf bestanden"; exit 0; fi
sed -n '/^There w/,$p' "$raus/ergebnis.txt" | grep -vE '^INSTRUMENTATION_STATUS: (class|current|id|numtests|test)=|^INSTRUMENTATION_STATUS_CODE' | grep -vE '^\s+at (org\.junit|androidx|java|android)' | tail -80 > "$raus/fehler.txt"
# Bricht der Lauf ab, bevor eine Probe rot melden kann (App beendet, Zeitgrenze), steht dort nichts: dann Ende des Laufs und was Android dazu sagt.
if [ ! -s "$raus/fehler.txt" ]; then { echo "Abbruch ohne rote Probe. Ende des Laufs:"; tail -12 "$raus/ergebnis.txt"; echo "Android dazu:"; grep -E 'Killing|has died|Force stopping|Process .* (exited|crash)|FATAL|ANR|lowmemory' "$raus/logcat.txt" | tail -25; } > "$raus/fehler.txt"; fi
timeout 20 adb logcat -b crash -d 2>/dev/null | grep -E 'FATAL|signal|Process:|Exception|Abort|#0[0-5]' | tail -40 > "$raus/absturz.txt"; notiz "Absturz $lauf" "$raus/absturz.txt"
notiz "Fehler $lauf" "$raus/fehler.txt"; cat "$raus/fehler.txt"; exit 1
