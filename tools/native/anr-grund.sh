#!/usr/bin/env bash
# Warum hat Android die Probe beendet? Nimmt ein Fenster 5 s lang keine Eingabe an, beendet Android eine laufende Probe sofort und meldet nur
# „keyDispatchingTimedOut“, ohne „ANR in …“. Der Grund steht dann bei InputDispatcher/WindowManager und in „dumpsys window lastanr“.
# Zwei Sorten:  „does not have a focused window“ = eine Taste kam, als kein Fenster den Fokus hatte;
#               „is not responding. Waited …“     = ein Fenster nahm nichts an (steht zugleich WFP-Hauptfaden da, hing unser Haupt-Faden).
# Begrenzt und auch nach einem Emulator-Absturz rasch fertig. Aufruf: anr-grund.sh <Mitschnitt> [Name des Laufs]
mitschnitt="$1"; lauf="${2:-Android-Produktprobe}"; app=de.familyprojekt.workflowpdf.pro; adb="${ADB:-adb}"
raus="$(mktemp)"; frag(){ timeout 15 "$adb" shell "$@" 2>/dev/null </dev/null | tr -d '\r'; }
{
  echo "== Mitschnitt: Eingabe nicht angenommen, Haupt-Faden"
  grep -aE 'not responding|focused window|dispatching timed out|ANR in|WFP-Hauptfaden.*(ANTWORTET NICHT|wieder da)|Waited [0-9]+ ?ms' "$mitschnitt" 2>/dev/null | tail -30 | cut -c1-400
  echo "== Letzter Stand des Haupt-Fadens, falls er hing"
  grep -aE 'WFP-Hauptfaden' "$mitschnitt" 2>/dev/null | grep -vE '\): (Probe|wacht)' | tail -34 | sed -E 's/^.*WFP-Hauptfaden\([ 0-9]*\): ?//' | cut -c1-200
  echo "== dumpsys window lastanr"; frag dumpsys window lastanr | grep -E 'ANR|Reason|reason|mCurrentFocus|mFocusedApp|not respond|focused window' | head -14 | cut -c1-300
  echo "== dumpsys activity lastanr"; frag dumpsys activity lastanr | head -12 | cut -c1-300
  echo "== /data/anr"; datei="$(frag su 0 sh -c "'ls -t /data/anr/anr_* 2>/dev/null | head -1'")"
  if [ -n "$datei" ]; then echo "$datei"; frag su 0 cat "$datei" | awk -v a="$app" '/^Cmd line:/{an=index($0,a)>0} an&&/^"main"/{z=1} z&&/^$/{exit} z' | head -30 | cut -c1-200; else echo "(kein Bericht)"; fi
  echo "== Last und Speicher"; frag cat /proc/loadavg; frag dumpsys cpuinfo | head -9 | cut -c1-160; frag cat /proc/meminfo | grep -E '^(MemTotal|MemAvailable|SwapFree)'; frag cat /proc/pressure/cpu /proc/pressure/memory /proc/pressure/io
} > "$raus"
cat "$raus"
python3 - "$raus" "$lauf" <<'PY'
import sys
from pathlib import Path
text = Path(sys.argv[1]).read_text(errors='replace')[:9000]
for o in range(0, len(text), 3000):
    print('::notice title=Warum beendet (' + sys.argv[2] + ')::' + text[o:o + 3000].replace('%', '%25').replace('\n', '%0A'))
PY
rm -f "$raus"; exit 0
