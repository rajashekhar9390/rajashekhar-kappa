#!/usr/bin/env bash
set -eu
: "${TOOLS:?Set TOOLS to Android build-tools 35 folder}"
: "${PLATFORM:?Set PLATFORM to API 35 android.jar}"
: "${ECJ:?Set ECJ to Eclipse Java compiler jar}"
mkdir -p build/generated build/classes build/dex
"$TOOLS/aapt2" compile --dir res -o build/res.zip
"$TOOLS/aapt2" link -o build/base.apk -I "$PLATFORM" --manifest AndroidManifest.xml --java build/generated build/res.zip
java -jar "$ECJ" -proc:none -encoding UTF-8 -source 1.8 -target 1.8 -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d build/classes src/*.java build/generated/app/hirepilot/personal/R.java
"$TOOLS/d8" --lib "$PLATFORM" --min-api 26 --output build/dex build/classes/app/hirepilot/personal/*.class
(cd build/dex && zip -q ../base.apk classes.dex)
"$TOOLS/zipalign" -f 4 build/base.apk build/aligned.apk
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass env:PASS --out build/HirePilot.apk build/aligned.apk
"$TOOLS/apksigner" verify --verbose build/HirePilot.apk
