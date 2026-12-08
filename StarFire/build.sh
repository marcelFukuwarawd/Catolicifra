#!/usr/bin/env bash
# Builds dist/StarFire.apk without Gradle, using the Android SDK build-tools directly.
set -euo pipefail
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/34.0.0"
JAR="$SDK/platforms/android-34/android.jar"
cd "$(dirname "$0")"
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/res" "$OUT/classes" "$OUT/gen" dist
"$BT/aapt2" compile --dir app/res -o "$OUT/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest app/AndroidManifest.xml -A app/assets "$OUT/res.zip" \
  --java "$OUT/gen" --min-sdk-version 21 --target-sdk-version 34 -o "$OUT/unsigned.apk"
javac -source 8 -target 8 -nowarn -Xlint:-options -classpath "$JAR" -d "$OUT/classes" \
  $(find app/src "$OUT/gen" -name '*.java')
"$BT/d8" --release --min-api 21 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS=starfire.keystore
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass starfire -keypass starfire -alias starfire \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Star Fire, O=Star Fire, C=BR"
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:starfire --key-pass pass:starfire --ks-key-alias starfire \
  --out dist/StarFire.apk "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose dist/StarFire.apk | head -5
ls -la dist/StarFire.apk
