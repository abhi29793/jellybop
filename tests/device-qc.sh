#!/usr/bin/env bash
# Smoke test on an Android emulator: install, launch, walk through screens, capture screenshots and logs.
PKG=com.abhi29793.blocktide
mkdir -p qc
APK=$(ls blocktide-*-debug.apk | head -1)
log(){ echo "$1" | tee -a qc/summary.txt; }
shot(){ sleep "${2:-1.5}"; adb exec-out screencap -p > "qc/$1.png"; }
tap(){ # tap the first element whose label contains $1
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml qc/ui.xml >/dev/null 2>&1
  local xy; xy=$(python3 tests/tap.py qc/ui.xml "$1")
  if [ -n "$xy" ]; then adb shell input tap $xy; log "tap ok: $1 at $xy"; else log "TAP MISSING: $1"; fi
}
adb logcat -c
log "install: $(adb install -r "$APK" 2>&1 | tail -1)"
adb shell am start -W -n $PKG/.MainActivity | tee -a qc/summary.txt
shot 01-home 10
tap "Shadow Fill"; shot 02-levels
tap "First fit"; shot 03-shadow-level
tap "Hint"; shot 04-shadow-hint 0.6
tap "Back to levels"; tap "Back to worlds"
tap "Gravity Flip"; tap "First drops"; shot 05-flip-level
tap "Flip board right"; shot 06-flip-after 1.2
tap "Back to levels"; tap "Back to worlds"
tap "Stack Tower"; tap "First stack"; shot 07-tower 1
for i in 1 2 3; do tap "Drop"; sleep 0.7; done; shot 08-tower-drops 0.5
tap "Back to levels"; tap "Back to worlds"
tap "Slide"; tap "First slide"; shot 09-slide
tap "Back to levels"; tap "Back to worlds"
tap "Color Melt"; tap "First melt"; shot 10-melt
adb shell input keyevent 4; shot 11-after-back 1
adb shell input keyevent 4; shot 12-after-back2 1
tap "Settings"; shot 13-settings 1
adb shell input keyevent 4; sleep 1
adb shell input keyevent 4; sleep 1.5
log "foreground after back on home: $(adb shell dumpsys activity activities | grep -m1 -o 'mResumedActivity.*' )"
adb shell input keyevent 3; sleep 2; adb shell am start -n $PKG/.MainActivity >/dev/null; shot 14-resume 3
PID=$(adb shell pidof $PKG)
log "app running after resume: ${PID:-NO}"
adb logcat -d > qc/logcat-full.txt
grep -E "Capacitor/Console|chromium.*CONSOLE|AndroidRuntime|FATAL" qc/logcat-full.txt > qc/logcat.txt || true
log "crashes: $(grep -c 'FATAL EXCEPTION' qc/logcat-full.txt)"
log "console errors: $(grep -ciE 'Capacitor/Console.*(error|uncaught)' qc/logcat-full.txt)"
rm -f qc/ui.xml qc/logcat-full.txt
exit 0
