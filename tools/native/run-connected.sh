#!/usr/bin/env bash
# Preserve the actual test status and publish bounded runtime diagnostics when
# hosted Actions log downloads are unavailable to a later coding environment.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
# Every ordinary native suite executes NativeAppSwitchTest. Its real recipient
# must be installed here too, not only in the production-acceptance wrapper.
bash tools/native/install-family-share-probe.sh || exit 1
cd android || exit 1
# Laufendes Mitschreiben (21.12.2026): stürzt der Emulator ab, ist danach kein „adb logcat -d“ mehr möglich
# (API 31, „device emulator-5554 not found“). Darum während der Tests nur Fehler, Abstürze und Speicherdruck
# in eine Datei schreiben und bei rotem Lauf die letzten Zeilen ins Job-Log geben.
native_crash_log="${RUNNER_TEMP:-/tmp}/workflow-native-crash.txt"
# Fehlerdialoge anderer Apps (z. B. „Startbildschirm reagiert nicht“) legen sich über unsere App und schlucken Berührungen (Lauf 51252694605).
bash ../tools/native/fremde-dialoge.sh
timeout 10 adb shell logcat -c >/dev/null 2>&1 || true
adb logcat -v time '*:E' ActivityManager:I lowmemorykiller:I libprocessgroup:I chromium:W cr_*:W WFP-Geraete:I WFP-Hauptfaden:I InputDispatcher:I WindowManager:I > "$native_crash_log" 2>&1 &
native_logcat_pid=$!
./gradlew --no-daemon --max-workers=2 :app:connectedDebugAndroidTest ${NUR_KLASSEN:+"-Pandroid.testInstrumentationRunnerArguments.class=$NUR_KLASSEN"}
native_test_status=$?
kill "$native_logcat_pid" 2>/dev/null || true
bash ../tools/native/bekannte-grenze.sh "$native_crash_log" "Android-Produktprobe"
mkdir -p ../work/acceptance/appwechsel
for file in chooser.xml chooser.png; do
  timeout 10 adb exec-out run-as de.familyprojekt.workflowpdf.pro.debug cat "files/$file" > "../work/acceptance/appwechsel/$file" || rm -f "../work/acceptance/appwechsel/$file"
done
# Bild der Unterleiste „Ausfüllen“ über den Handy-Tasten (NativeHandyleisteTest)
timeout 10 adb exec-out run-as de.familyprojekt.workflowpdf.pro.debug cat files/handyleiste.png > ../work/acceptance/handyleiste.png || rm -f ../work/acceptance/handyleiste.png
if (( native_test_status != 0 )); then
  bash ../tools/native/anr-grund.sh "$native_crash_log"
  native_runtime_log="${RUNNER_TEMP:-/tmp}/workflow-native-runtime-errors.txt"
  # Begrenzt: Ist der Emulator abgestürzt, wartet „adb logcat“ sonst unbegrenzt
  # auf das Gerät, und der Job hängt bis zur Zeitgrenze (API 31, 01.12. und 09.12.2026).
  timeout 20 adb logcat -d -s AndroidRuntime:E Capacitor/Console:E > "$native_runtime_log" 2>&1 || true
  python3 - "$native_crash_log" <<'PY'
import re, sys
from pathlib import Path
lines = Path(sys.argv[1]).read_text(errors='replace').splitlines()
wichtig = re.compile(r'FATAL|Fatal signal|has died|Process .* died|lowmemorykiller|Kill .*reason|ANR in|crash|Crash|SIGSEGV|SIGABRT|Out of memory|OutOfMemory|renderer|Renderer|tombstone|backtrace', re.I)
treffer = [l for l in lines if wichtig.search(l)][-80:]
text = '\n'.join(treffer)[-12000:] or '(keine Absturzzeilen im laufenden Mitschnitt; Zeilen gesamt: %d)' % len(lines)
for offset in range(0, len(text), 3000):
    piece = text[offset:offset + 3000].replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
    print('::notice title=Native Absturzspuren::' + piece)
PY
  mkdir -p ../work/acceptance && cp "$native_crash_log" ../work/acceptance/logcat-fehler.txt 2>/dev/null || true
  python3 - "$native_runtime_log" <<'PY'
import sys
from pathlib import Path
text = Path(sys.argv[1]).read_text(errors='replace')[-12000:]
for offset in range(0, len(text), 3000):
    piece = text[offset:offset + 3000].replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
    print('::notice title=Native Laufzeitfehler::' + piece)
PY
fi
exit "$native_test_status"
