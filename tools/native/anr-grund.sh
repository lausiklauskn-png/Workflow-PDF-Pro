#!/usr/bin/env bash
# Warum hat Android die Probe beendet? Nimmt ein Fenster 5 s lang nichts an, beendet Android eine laufende Probe sofort und meldet nur
# „keyDispatchingTimedOut“, ohne „ANR in …“ und ohne eigenen Bericht (gemessen API 31 und 35, 28.12.2026). Der Grund steht dann nur bei
# InputDispatcher/WindowManager, in „dumpsys window lastanr“ und bei unserem HauptfadenWaechter.
# Erste Zeile = die Sorte. Begrenzt und auch nach einem Emulator-Absturz rasch fertig. Aufruf: anr-grund.sh <Mitschnitt> [Name des Laufs]
mitschnitt="$1"; lauf="${2:-Android-Produktprobe}"; app=de.familyprojekt.workflowpdf.pro; adb="${ADB:-adb}"
raus="$(mktemp)"; trap 'rm -f "$raus"' EXIT
frag(){ timeout 8 "$adb" shell "$@" 2>/dev/null </dev/null | tr -d '\r'; }
hier=nein; [ "$(timeout 8 "$adb" get-state 2>/dev/null </dev/null | tr -d '\r')" = device ] && hier=ja
zeilen="$(grep -aE 'not responding|focused window|dispatching timed out|Waited [0-9]+ ?ms' "$mitschnitt" 2>/dev/null | grep -aF "$app")"
# Der letzte Stapel des Haupt-Fadens: ab der letzten Zeile „ANTWORTET NICHT“, ohne spätere andere Meldungen des Wächters
stapel="$(grep -aE 'WFP-Hauptfaden' "$mitschnitt" 2>/dev/null | sed -E 's/^.*WFP-Hauptfaden *\([ 0-9]*\): ?//' | awk '/^ANTWORTET NICHT/{s=$0;an=1;next} an&&/^  /{s=s"\n"$0;next} {an=0} END{print s}' | head -24 | cut -c1-200)"
{
  if grep -qE 'does not have a focused window|no focused window' <<<"$zeilen"; then echo "SORTE: Taste ohne Fenster mit Fokus (Probe oder Emulator), kein Hänger der App"
  elif [ -n "$zeilen" ]; then
    if grep -q HardwareRenderer <<<"$stapel"; then echo "SORTE: Haupt-Faden der App hing und wartete auf Androids Zeichnen"
    elif [ -n "$stapel" ]; then echo "SORTE: Haupt-Faden der App hing, siehe Stapel"
    else echo "SORTE: Fenster der App nahm nichts an; der Haupt-Faden wurde dabei nicht hängend gesehen"; fi
  else echo "SORTE: keine Zeitüberschreitung im Mitschnitt, die Probe ist aus anderem Grund rot"; fi
  echo "== Mitschnitt"; [ -z "$zeilen" ] || tail -4 <<<"$zeilen" | cut -c1-420
  grep -aE 'WFP-Hauptfaden.*(ANTWORTET NICHT|wieder da)' "$mitschnitt" 2>/dev/null | tail -14 | cut -c1-200
  echo "== Haupt-Faden, letzter Hänger"; echo "${stapel:-(keiner über 1,5 s)}"
  if [ $hier = ja ]; then
    echo "== dumpsys window lastanr"; frag dumpsys window lastanr | grep -E 'ANR time|no ANR|Reason|mCurrentFocus|mFocusedApp' | head -8 | cut -c1-300
    echo "== Last und Speicher"; frag cat /proc/loadavg; frag dumpsys cpuinfo | head -9 | cut -c1-160; frag cat /proc/meminfo | grep -E '^(MemTotal|MemAvailable|SwapFree)'
  else echo "== Emulator nicht mehr erreichbar"; fi
} > "$raus"
cat "$raus"
python3 - "$raus" "$lauf" <<'PY'
import sys
from pathlib import Path
text = Path(sys.argv[1]).read_text(errors='replace')[:9000]
for o in range(0, len(text), 3000):
    print('::notice title=Warum beendet (' + sys.argv[2] + ')::' + text[o:o + 3000].replace('%', '%25').replace('\n', '%0A'))
PY
exit 0
