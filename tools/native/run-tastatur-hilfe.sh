#!/usr/bin/env bash
# Tastatur-Hilfe am nachgestellten Fehler (NativeTastaturHilfeTest, Starter KrankRunner) auf dem laufenden Emulator. Vorher bauen:
# (cd android && ./gradlew :app:assembleDebug :app:assembleDebugAndroidTest -PpruefStarter=de.familyprojekt.workflowpdf.pro.KrankRunner)
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk; aus=$(mktemp)
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
adb logcat -c || true
timeout 600 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeTastaturHilfeTest "$app.test/de.familyprojekt.workflowpdf.pro.KrankRunner" > "$aus" 2>&1
timeout 30 adb logcat -d -v raw WFP-Geraete:I WPP-Tastatur:I '*:S' | grep -E '^FALL|^nach ' || true
grep -q '^OK (2 tests)' "$aus" && { echo "Tastatur-Hilfe bestanden"; exit 0; }
sed -n '/^There w/,$p' "$aus" | head -40; tail -5 "$aus"; exit 1
