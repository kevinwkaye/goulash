#!/usr/bin/env bash
# Builds goulash.apk (signed, installable) with the plain Android tools, no Gradle.
set -euo pipefail
cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[3-6]* | sort -V | tail -1); PF=$(ls -d "$ANDROID_HOME"/platforms/android-3[3-6] | sort -V | tail -1)/android.jar
rm -rf out && mkdir -p out/classes
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link out/res.zip -I "$PF" --manifest AndroidManifest.xml --min-sdk-version 22 --target-sdk-version 33 --version-code "${BUILD:-1}" --version-name "1.${BUILD:-1}" -o out/a.apk
javac -source 8 -target 8 -bootclasspath "$PF" -d out/classes $(find src -name '*.java')
"$BT/d8" --release --min-api 22 --lib "$PF" --output out $(find out/classes -name '*.class')
(cd out && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 out/a.apk out/b.apk
keytool -genkeypair -keystore out/k.jks -storepass goulash -keypass goulash -alias g -keyalg RSA -keysize 2048 -validity 10000 -dname CN=Goulash
"$BT/apksigner" sign --ks out/k.jks --ks-pass pass:goulash --min-sdk-version 22 --out ../goulash.apk out/b.apk
"$BT/apksigner" verify --verbose --min-sdk-version 22 ../goulash.apk | head -4
"$BT/aapt2" dump badging ../goulash.apk | grep -E "package|leanback|launchable"
