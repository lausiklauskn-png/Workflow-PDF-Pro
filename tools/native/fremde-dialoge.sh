#!/usr/bin/env bash
# Fehlerdialoge fremder Apps („Pixel Launcher isn't responding“) liegen über unserer App und fangen jeden Tipp ab (Läufe 51252694605, 51299730331).
# Ab jetzt nicht mehr zeigen; steht schon einer da, die betroffene App beenden, dann nimmt Android ihn weg. Unsere eigene App wird hier nie beendet:
# hängt sie, bleibt ihr Dialog stehen und die Probe rot; ohne Dialog beendet Android sie, und die Probe ist ebenso rot.
adb="${ADB:-adb}"
timeout 10 "$adb" shell settings put global hide_error_dialogs 1 >/dev/null 2>&1 || true
fenster="$(timeout 20 "$adb" shell dumpsys window windows 2>/dev/null | tr -d '\r')" || true
grep -oE 'Application (Not Responding|Error): [A-Za-z0-9_.]+' <<<"$fenster" | sort -u | while read -r z; do
  p="${z##* }"; case "$p" in de.familyprojekt.*) echo "Fehlerdialog der eigenen App bleibt stehen: $z"; continue;; esac
  echo "Fremder Fehlerdialog, App beendet: $z"; timeout 20 "$adb" shell am force-stop "$p" </dev/null || true
done
exit 0
