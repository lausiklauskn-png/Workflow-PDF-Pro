#!/usr/bin/env bash
# Messung auf Zuruf (NativeTasteBeimDrehenTest): Taste der angeschlossenen Tastatur genau beim Drehen, Quote in Protokoll und Zusammenfassung.
# Aufruf auf laufendem Emulator: run-taste-drehen.sh <Minuten je Ort> <Millisekunden nach dem Umbau, 0 = beim Umbau> <Name des Laufs>
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
min="$1"; nach="$2"; lauf="$3"; app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk; rot=0
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
sleep 20; adb logcat -G 16M; adb shell settings put secure show_ime_with_hard_keyboard 1
echo "Tastatur: $(adb shell settings get secure default_input_method)"
for ort in formular copilot; do
  adb logcat -c; aus=$(mktemp); prot=$(mktemp)
  timeout $((min * 60 + 300)) adb shell am instrument -w -r -e ort $ort -e min "$min" -e nach "$nach" -e class de.familyprojekt.workflowpdf.pro.NativeTasteBeimDrehenTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$aus" 2>&1
  timeout 30 adb logcat -d -v raw WPP-Drehen:I '*:S' > "$prot"
  grep -E '^FEHLT' "$prot" | head -60
  satz=$(grep -E '^ERGEBNIS' "$prot" | tail -1)
  if ! grep -q '^OK (' "$aus" || [ -z "$satz" ]; then rot=1; satz="$ort: nicht gemessen. ${satz:-}"; sed -n '/^There w/,$p' "$aus" | head -20; tail -5 "$aus"; fi
  echo "::notice title=Taste beim Drehen ($lauf)::$satz"
  [ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- $lauf: $satz" >> "$GITHUB_STEP_SUMMARY"
done
exit $rot
