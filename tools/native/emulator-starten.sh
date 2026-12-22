#!/usr/bin/env bash
# Startet einen Emulator ohne Zusatz-Action: API und Bauart frei wählbar, auch Unterfassungen (37.0) und Klappgeräte.
# Aufruf: emulator-starten.sh <api, z. B. 36 | 37.0> <bauart: klapp | handy | tablet> [abbild, Vorgabe google_apis]
# klapp = Maße nach dem Galaxy Z Fold8 (innen 2448×1848, außen halbe Breite 1224×1848, 420 dpi, senkrechter Falz in der Mitte).
# Übertragbar auf jede andere App: hier steht nichts App-Eigenes.
set -euo pipefail
api="$1"; bauart="$2"; abbild="${3:-google_apis}"
werkzeug="$ANDROID_HOME/cmdline-tools/latest/bin"; paket="system-images;android-$api;$abbild;x86_64"
{ yes || true; } | "$werkzeug/sdkmanager" --licenses >/dev/null 2>&1 || true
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
  if [ $SECONDS -ge $ende ]; then echo "Emulator startet nicht (API $api, $bauart)"; tail -40 "$protokoll"; exit 1; fi; sleep 3
done
for w in window_animation_scale transition_animation_scale animator_duration_scale; do "$adb" shell settings put global $w 0; done
"$adb" shell input keyevent 82 || true
echo "Emulator bereit: API $("$adb" shell getprop ro.build.version.sdk | tr -d '\r'), $bauart, $("$adb" shell wm size | tr -d '\r'), nach $SECONDS s"
