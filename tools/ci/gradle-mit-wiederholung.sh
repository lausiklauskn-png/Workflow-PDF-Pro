#!/usr/bin/env bash
# Gradle mit Wiederholung NUR bei Drosselung durch Maven Central (HTTP 429 „Too Many Requests“, 09.12.2026 in drei Repos).
# Jeder andere Fehler schlägt sofort und unverändert durch. Aufruf im Ordner android/: bash ../tools/ci/gradle-mit-wiederholung.sh <gradle-Argumente>
# Pause zwischen den Versuchen: WIEDERHOLUNG_PAUSE Sekunden × Versuch (Vorgabe 90).
set -uo pipefail
pause="${WIEDERHOLUNG_PAUSE:-90}"
log="$(mktemp)"
s=1
for versuch in 1 2 3; do
  ./gradlew "$@" 2>&1 | tee "$log"; s=${PIPESTATUS[0]}
  [ "$s" -eq 0 ] && exit 0
  grep -q "status code 429" "$log" || exit "$s"
  [ "$versuch" -lt 3 ] || break
  echo "::warning::Maven Central drosselt (HTTP 429) – Versuch $versuch von 3, neuer Versuch in $((pause * versuch)) s"
  sleep $((pause * versuch))
done
echo "::error::Maven Central drosselt weiter (HTTP 429) – nach 3 Versuchen aufgegeben"
exit "$s"
