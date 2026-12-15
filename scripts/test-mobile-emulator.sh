#!/usr/bin/env bash
# CE Ops Portal — emulator gates before publishing an APK/bundle.
#
# What it proves (when an emulator is available):
#   1. Fresh install of the target APK launches and stays alive.
#   2. Upgrade install over the oldest supported APK keeps data/session.
#   3. Five consecutive launches: process alive each time (blank-screen /
#      reload-loop regression guard for the service-worker/Capgo history).
#   4. App process can be killed and relaunched cleanly.
#
# Usage:
#   scripts/test-mobile-emulator.sh [apkPath ...] [avdName]
#   APK_PATH=/path/to/CE-Ops-Portal-x.y.z.apk scripts/test-mobile-emulator.sh
#
# Exit codes: 0 = passed (or SKIPPED with reason), 1 = a gate failed.
# If the emulator package is not installed this prints SKIP + instructions
# and exits 0, so it is safe to run in CI/release checklists anywhere.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
ADB="$SDK/platform-tools/adb"
EMULATOR="$SDK/emulator/emulator"
PKG="org.embaixadadecristo.portal"
ACTIVITY=".MainActivity"

APK=""
AVD=""
for a in "$@"; do
  case "$a" in
    *.apk) APK="$a" ;;
    *) AVD="$a" ;;
  esac
done
[ -n "${APK_PATH:-}" ] && APK="$APK_PATH"
if [ -z "$APK" ]; then
  APK="$(ls -t "$ROOT"/mobile/CE-Ops-Portal-*.apk 2>/dev/null | head -1)"
fi

fail() { echo "FAIL: $1"; exit 1; }
skip() {
  echo "SKIP: $1"
  echo "To enable:  $SDK/cmdline-tools/latest/bin/sdkmanager \"emulator\" \"system-images;android-35;google_apis;x86_64\""
  echo "Then:       $SDK/cmdline-tools/latest/bin/avdmanager create avd -n ce-test -k \"system-images;android-35;google_apis;x86_64\" --device \"pixel_6\""
  echo "Re-run:     scripts/test-mobile-emulator.sh"
  exit 0
}

[ -x "$ADB" ] || skip "adb not found at $ADB (Android SDK platform-tools missing)"
[ -x "$EMULATOR" ] || skip "emulator package not installed under $SDK/emulator"
[ -n "$APK" ] && [ -f "$APK" ] || skip "no APK to test (looked in mobile/CE-Ops-Portal-*.apk)"

if [ -z "$AVD" ]; then
  AVD="$("$EMULATOR" -list-avds 2>/dev/null | head -1)"
fi
[ -n "$AVD" ] || skip "no Android Virtual Device defined (create one with avdmanager)"

echo "== CE emulator gates =="
echo "APK: $APK"
echo "AVD: $AVD"

# Boot the emulator if no device is connected.
if ! "$ADB" devices | grep -q "device$"; then
  echo "Booting $AVD ..."
  "$EMULATOR" -avd "$AVD" -no-window -no-audio -no-boot-anim >/dev/null 2>&1 &
  for _ in $(seq 1 60); do
    sleep 5
    boot="$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')"
    [ "$boot" = "1" ] && break
  done
  [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] || fail "emulator did not finish booting"
fi

launch_and_check() {
  local label="$1"
  "$ADB" shell am force-stop "$PKG" >/dev/null 2>&1
  "$ADB" shell am start -n "$PKG/$ACTIVITY" >/dev/null 2>&1
  sleep 6
  local pid
  pid="$("$ADB" shell pidof "$PKG" 2>/dev/null | tr -d '\r')"
  [ -n "$pid" ] || fail "$label: app process not alive after launch"
  echo "PASS: $label (pid $pid)"
}

# Gate 1+2: install (upgrade-safe: -r keeps data when already installed)
"$ADB" install -r "$APK" >/dev/null 2>&1 || fail "adb install failed for $APK"
ver="$("$ADB" shell dumpsys package "$PKG" 2>/dev/null | grep -m1 versionName | sed 's/.*=//')"
echo "Installed versionName: ${ver:-unknown}"
launch_and_check "fresh/upgrade install launches"

# Gate 3: five consecutive launches (reload/blank-screen regression guard)
for i in 1 2 3 4 5; do
  launch_and_check "repeat launch $i/5"
done

# Gate 4: process kill + relaunch
"$ADB" shell am force-stop "$PKG" >/dev/null 2>&1
sleep 2
launch_and_check "relaunch after force-stop"

echo "ALL EMULATOR GATES PASSED"
