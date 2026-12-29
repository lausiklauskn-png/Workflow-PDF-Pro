#!/usr/bin/env bash
# Nennt in Protokoll und Zusammenfassung des Laufs, wie oft die Bildschirmtastatur erst beim zweiten Antippen aufging (NativeGeraeteTest,
# „BEKANNTE GRENZE“) und wie oft Android sie nach einem Umbau selbst schloss – auch bei grünem Lauf und auch, wenn es 0-mal war. Aufruf: bekannte-grenze.sh <logcat-Datei> <Name des Laufs>
n=$(grep -c 'BEKANNTE GRENZE Tastatur geht erst' "$1" 2>/dev/null); n=${n:-0}
m=$(grep -c 'BEKANNTE GRENZE Android hat' "$1" 2>/dev/null); m=${m:-0}
satz="BEKANNTE GRENZE: ${n}-mal ging die Tastatur erst beim zweiten Antippen auf, ${m}-mal schloss Android sie nach einem Umbau ($2)"
grep -qE 'WFP-Geraete|TASTATUR offen' "$1" 2>/dev/null || satz="BEKANNTE GRENZE: nicht ermittelt, kein Protokoll der Geräteprobe ($2)"
echo "::notice title=Bekannte Grenze::$satz"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- $satz" >> "$GITHUB_STEP_SUMMARY"
[ "$((n + m))" -eq 0 ] || grep 'BEKANNTE GRENZE' "$1" | cut -c1-240
# Alle Mängel der Geräteprobe, einer je Zeile: der Testbericht zeigte nur den ersten („4 Mängel“, zu sehen war einer, 28.12.2026)
v=$(grep -c 'MANGEL ' "$1" 2>/dev/null); v=${v:-0}
if [ "$v" -gt 0 ]; then echo "MÄNGEL ($v, $2):"; grep 'MANGEL ' "$1" | sed 's/.*MANGEL /  - /' | cut -c1-600; fi
exit 0
