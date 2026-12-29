#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-36;google_apis;x86_64'
sdkmanager --install 'emulator' "$image" >/dev/null
avdmanager create avd -n LiaTest -k "$image" --device pixel_6 <<<no
emulator -avd LiaTest -no-window -no-snapshot -noaudio -no-boot-anim -gpu swiftshader_indirect -memory 4096 >/tmp/lia-emulator.log 2>&1 &
pid=$!
trap 'adb logcat -d -s ReactNativeJS:E AndroidRuntime:E chromium:E | tail -60 || true; tail -12 /tmp/lia-emulator.log; kill "$pid" || true' EXIT
timeout 150 adb wait-for-device
timeout 240 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 3; done'
adb shell input keyevent 82
adb install android/app/build/outputs/apk/release/app-release.apk
adb shell svc wifi disable
adb shell svc data disable
python3 test/lia_android.py
