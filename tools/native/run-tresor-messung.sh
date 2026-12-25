#!/usr/bin/env bash
# Messung auf Zuruf (NativeTresorMessungTest.messung): Tresorordner mit vielen Dateien im echten Gerätespeicher.
# Aufruf auf laufendem Emulator: run-tresor-messung.sh <Größen, z. B. 100,600,1200> <Name> <Ordner mit app.apk und test.apk> [<Name> <Ordner> …]
set -uo pipefail
groessen="$1"; shift; app=de.familyprojekt.workflowpdf.pro.debug; rot=0
fuellen=$(mktemp); cat > "$fuellen" <<'S'
cd "$1" || exit 1
i=0
while [ $i -lt "$2" ]; do i=$((i+1)); mkdir -p "Eingang-WorkflowPDF/Uebergaben/alt$i"; echo '{}' > "Flach/d$i.json"; echo '{}' > "Tresorordner/marken/workflow-pdf-pro/eingang-workflowpdf--alt$i.json"; done
S
adb push "$fuellen" /data/local/tmp/tresor-fuellen.sh >/dev/null
while [ $# -ge 2 ]; do
  name="$1"; ordner="$2"; shift 2; aus=$(mktemp)
  adb install -r -t "$ordner/app.apk" && adb install -r -t "$ordner/test.apk" || exit 1
  timeout 1500 adb shell am instrument -w -r -e tresorMessung "$groessen" -e fassung "$name" -e class de.familyprojekt.workflowpdf.pro.NativeTresorMessungTest#messung "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$aus" 2>&1
  sed -n 's/^INSTRUMENTATION_STATUS: mess=/MESS /p' "$aus"
  grep -q '^OK (1 test)' "$aus" || { rot=1; grep -v 'mess=' "$aus" | head -60; adb exec-out uiautomator dump /dev/tty 2>/dev/null | grep -o 'text="[^"]\+"' | head -40; }
done
exit $rot
