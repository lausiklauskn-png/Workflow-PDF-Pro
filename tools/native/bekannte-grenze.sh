#!/usr/bin/env bash
# Nennt in Protokoll und Zusammenfassung des Laufs, wie oft die Bildschirmtastatur erst beim zweiten Antippen aufging (NativeGeraeteTest,
# „BEKANNTE GRENZE“) – auch bei grünem Lauf und auch, wenn es 0-mal war. Aufruf: bekannte-grenze.sh <logcat-Datei> <Name des Laufs>
n=$(grep -c 'BEKANNTE GRENZE' "$1" 2>/dev/null); n=${n:-0}
satz="BEKANNTE GRENZE: ${n}-mal ging die Tastatur erst beim zweiten Antippen auf ($2)"
grep -qE 'WFP-Geraete|TASTATUR offen' "$1" 2>/dev/null || satz="BEKANNTE GRENZE: nicht ermittelt, kein Protokoll der Geräteprobe ($2)"
echo "::notice title=Bekannte Grenze::$satz"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- $satz" >> "$GITHUB_STEP_SUMMARY"
[ "$n" -eq 0 ] || grep 'BEKANNTE GRENZE' "$1" | cut -c1-240
exit 0
