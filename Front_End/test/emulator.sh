#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-35;google_apis;x86_64'
timeout 240 sdkmanager --install 'emulator' "$image" >/dev/null
export ANDROID_AVD_HOME="$RUNNER_TEMP/iga-avd"
mkdir -p "$ANDROID_AVD_HOME"
avdmanager create avd --path "$ANDROID_AVD_HOME/LiaTest.avd" -f -n LiaTest -k "$image" --device pixel_6 <<<no
printf '\ndisk.dataPartition.size=2048M\nhw.lcd.width=1080\nhw.lcd.height=2340\nhw.lcd.density=420\n' >> "$ANDROID_AVD_HOME/LiaTest.avd/config.ini"
df -h "$HOME"
emulator -list-avds
emulator -accel-check
adb start-server
function stop_emulator() {
  tail -35 /tmp/lia-emulator.log || true
  timeout 10 adb logcat -d -s ReactNativeJS:E AndroidRuntime:E chromium:E | tail -60 || true
  kill "$pid" || true
}
emulator -avd LiaTest -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader -camera-back none -memory 3072 -cores 2 >/tmp/lia-emulator.log 2>&1 &
pid=$!
trap stop_emulator EXIT
for attempt in {1..100}; do
  kill -0 "$pid" || exit 1
  if timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | grep -q 1; then break; fi
  sleep 2
done
timeout 10 adb shell getprop sys.boot_completed | grep -q 1
timeout 10 adb shell input keyevent 82
# Aguarde a tela inicial e o término da configuração inicial do sistema.
timeout 30 adb shell am wait-for-broadcast-idle || true
sleep 6
timeout 90 adb install android/app/build/outputs/apk/release/app-release.apk
timeout 15 adb shell svc wifi disable
timeout 15 adb shell svc data disable
timeout 380 python3 test/lia_android.py
