#!/usr/bin/env bash
# Startet einen Emulator ohne Zusatz-Action: API und Bauart frei wählbar, auch Unterfassungen (37.0) und Klappgeräte.
# Aufruf: emulator-starten.sh <api, z. B. 36 | 37.0> <bauart: klapp | handy | tablet> [abbild, Vorgabe google_apis]
# klapp = Maße nach dem Galaxy Z Fold8 (innen 2448×1848, außen halbe Breite 1224×1848, 420 dpi, senkrechter Falz in der Mitte).
# Übertragbar auf jede andere App: hier steht nichts App-Eigenes.
set -euo pipefail
api="$1"; bauart="$2"; abbild="${3:-google_apis}"
werkzeug="$ANDROID_HOME/cmdline-tools/latest/bin"; paket="system-images;android-$api;$abbild;x86_64"
# Ältere SDK-Werkzeuge (cmdline-tools < 20) legen Geräte ab API 37 ohne Fehlermeldung falsch an (target=android-0); danach stürzt der
# Systemdienst dauernd ab (gemessen 22.12.2026: „DEAD_OBJECT“, „Broken pipe“). Darum zuerst die aktuellen holen.
{ yes 2>/dev/null || true; } | "$werkzeug/sdkmanager" --licenses >/dev/null 2>&1 || true
"$werkzeug/sdkmanager" --install "cmdline-tools;latest" >/dev/null
for d in "$ANDROID_HOME"/cmdline-tools/latest*; do if [ -x "$d/bin/avdmanager" ]; then echo "$(sed -n 's/^Pkg.Revision *= *//p' "$d/source.properties") $d/bin"; fi; done | sort -V > /tmp/werkzeuge.txt
werkzeug="$(tail -1 /tmp/werkzeuge.txt | cut -d' ' -f2-)"; echo "SDK-Werkzeuge: $(tail -1 /tmp/werkzeuge.txt)"
"$werkzeug/sdkmanager" --install platform-tools emulator "$paket" >/dev/null
export ANDROID_AVD_HOME="${ANDROID_AVD_HOME:-$HOME/.android/avd}"; mkdir -p "$ANDROID_AVD_HOME"
name="probe-$bauart"; echo no | "$werkzeug/avdmanager" create avd --force --name "$name" --package "$paket" --device pixel_2 >/dev/null
ini="$ANDROID_AVD_HOME/$name.avd/config.ini"
setze(){ sed -i "/^$1 *=/d" "$ini"; echo "$1=$2" >> "$ini"; }
case "$bauart" in
  klapp) breite=2448; hoehe=1848; dpi=420;;
  handy) breite=1080; hoehe=2400; dpi=420;;
  tablet) breite=2560; hoehe=1600; dpi=320;;
  *) echo "Unbekannte Bauart: $bauart" >&2; exit 2;;
esac
if grep -rqs 'target=android-0$' "$ANDROID_AVD_HOME/$name.ini"; then echo "Gerät falsch angelegt (target=android-0): SDK-Werkzeuge zu alt" >&2; exit 1; fi
sed -i '/^skin\./d;/^hw\.device\./d' "$ini"
setze hw.lcd.width $breite; setze hw.lcd.height $hoehe; setze hw.lcd.density $dpi; setze skin.name "${breite}x${hoehe}"
setze hw.ramSize 4096; setze hw.cpu.ncore 4; setze hw.keyboard yes; setze disk.dataPartition.size 6G; setze hw.camera.back emulated
if [ "$bauart" = klapp ]; then
  setze hw.sensor.hinge yes; setze hw.sensor.hinge.count 1; setze hw.sensor.hinge.type 1; setze hw.sensor.hinge.sub_type 1
  setze hw.sensor.hinge.ranges 0-180; setze hw.sensor.hinge.defaults 180; setze hw.sensor.hinge.areas "$((breite/2))-0-1-$hoehe"
  setze hw.sensor.posture_list "1, 2, 3"; setze hw.sensor.hinge_angles_posture_definitions "0-30, 30-150, 150-180"
  setze hw.sensor.hinge.fold_to_displayRegion.0.1_at_posture 1
  setze hw.displayRegion.0.1.width $((breite/2)); setze hw.displayRegion.0.1.height $hoehe
  setze hw.displayRegion.0.1.xOffset 0; setze hw.displayRegion.0.1.yOffset 0
fi
protokoll="${RUNNER_TEMP:-/tmp}/emulator-$name.log"
nohup "$ANDROID_HOME/emulator/emulator" -avd "$name" -no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim -camera-front none > "$protokoll" 2>&1 &
adb="$ANDROID_HOME/platform-tools/adb"
timeout 120 "$adb" wait-for-device || { tail -40 "$protokoll"; exit 1; }
ende=$((SECONDS+420))
until [ "$(timeout 10 "$adb" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do
  if [ $SECONDS -ge $ende ]; then echo "Emulator startet nicht (API $api, $bauart)"; tail -40 "$protokoll"; exit 1; fi
  timeout 10 "$adb" shell settings put global hide_error_dialogs 1 >/dev/null 2>&1 || true; sleep 3   # so früh wie möglich, siehe fremde-dialoge.sh
done
# „boot_completed“ heißt noch nicht ruhig: erst wenn der Systemdienst 20 s derselbe Prozess bleibt, ist das Gerät benutzbar.
vor=; ruhig=0; while [ $ruhig -lt 4 ]; do
  if [ $SECONDS -ge $ende ]; then echo "Systemdienst kommt nicht zur Ruhe (API $api, $bauart)"; timeout 20 "$adb" logcat -b crash -d | tail -60; exit 1; fi
  jetzt="$(timeout 10 "$adb" shell pidof system_server 2>/dev/null | tr -d '\r' || true)"; if [ -n "$jetzt" ] && [ "$jetzt" = "$vor" ]; then ruhig=$((ruhig+1)); else ruhig=0; fi; vor="$jetzt"; sleep 5
done
for w in window_animation_scale transition_animation_scale animator_duration_scale; do "$adb" shell settings put global $w 0; done
"$adb" shell input keyevent 82 || true
ADB="$adb" bash "$(dirname "$0")/fremde-dialoge.sh"
echo "Emulator bereit: API $("$adb" shell getprop ro.build.version.sdk | tr -d '\r'), $bauart, $("$adb" shell wm size | tr -d '\r'), nach $SECONDS s"
