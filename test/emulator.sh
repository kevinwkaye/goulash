mkdir -p shots
adb install goulash.apk
adb shell cmd package resolve-activity --brief -c android.intent.category.LEANBACK_LAUNCHER uk.goulash.tv > shots/log.txt
adb logcat -c
adb shell am start -n uk.goulash.tv/.MainActivity
sleep 40
adb exec-out screencap -p > shots/1.png
adb shell input keyevent KEYCODE_BACK
sleep 1
adb exec-out screencap -p > shots/2.png
adb shell dumpsys package com.google.android.webview | grep versionName >> shots/log.txt
adb logcat -d | grep -iE "chromium|goulash|AndroidRuntime" | tail -60 >> shots/log.txt
