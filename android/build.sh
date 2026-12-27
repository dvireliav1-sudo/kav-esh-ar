#!/bin/bash
# Builds and signs the Android app with the official command-line tools (no Gradle).
# Needs: ANDROID_HOME with platforms;android-35 and build-tools;35.0.0, plus
#   KEYSTORE=/path/key.p12  KEYPASS_FILE=/path/password.txt   (never commit these)
set -euo pipefail
cd "$(dirname "$0")"
VERSION_CODE=2 VERSION_NAME=1.1
BT="$ANDROID_HOME/build-tools/35.0.0" JAR="$ANDROID_HOME/platforms/android-35/android.jar" OUT=build
rm -rf "$OUT"; mkdir -p "$OUT"/{classes,assets/www}
( cd .. && cp -r index.html style.css app.js fx3d.js music.js music detector.js manifest.webmanifest icons vendor models android/"$OUT"/assets/www/ )
rm -f "$OUT"/assets/www/vendor/wasm/*nosimd*
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A "$OUT/assets" --min-sdk-version 28 --target-sdk-version 35 \
  --version-code $VERSION_CODE --version-name $VERSION_NAME -o "$OUT/base.apk" "$OUT/res.zip"
javac -Xlint:-options --release 11 -cp "$JAR" -d "$OUT/classes" $(find src -name '*.java')
"$BT/d8" --release --min-api 28 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
( cd "$OUT" && zip -q base.apk classes.dex )
"$BT/zipalign" -f -P 16 4 "$OUT/base.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-type PKCS12 --ks-pass "file:$KEYPASS_FILE" --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/kav-esh-$VERSION_NAME.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose --print-certs "$OUT/kav-esh-$VERSION_NAME.apk"
