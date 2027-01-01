#!/bin/bash
# Builds "Dr. Von" on your own Mac and puts it in your Applications folder (the one in your home).
# 1. downloads Electron from its official GitHub page and checks its fingerprint   2. puts Dr. Von inside
# 3. signs it on this Mac (no Apple account needed)   4. opens it.   It never asks for your password.
set -euo pipefail
VER=45.8.3 ID=app.drvon.mac NAME="Dr. Von"
HERE="$(cd "$(dirname "$0")" && pwd)"; FILES="$HERE/files"; OUT="$HOME/Applications"; APP="$OUT/$NAME.app"
say() { printf '\n%s\n' "$1"; }; stop() { printf '\nStopped: %s\n' "$1" >&2; exit 1; }
[ "$(uname -s)" = Darwin ] || stop "this is only for a Mac."
[ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] || stop "Dr. Von needs macOS 13 or newer."
[ -d "$FILES/app" ] || stop "the 'files' folder is missing. Unzip the download again and run this from there."
CHIP="$(uname -m)"; [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ] && CHIP=arm64
case "$CHIP" in
  arm64) A=arm64; SUM=84f1ec67f762bcdefc201c230cbbf289259e9e095ff7327094f6a3c9776a9cb2;;
  x86_64) A=x64; SUM=f95e531c5e2c6ecc4f867b9b8f3e5d636115e4f4cd55b34acc74ff43e6119a5b;;
  *) stop "I do not know this chip: $CHIP";;
esac
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
say "1 of 4  Downloading Electron $VER (about 120 MB)…"
curl -fL --retry 3 --progress-bar -o "$TMP/electron.zip" "https://github.com/electron/electron/releases/download/v$VER/electron-v$VER-darwin-$A.zip" || stop "the download failed. Check your internet and run this again."
[ "$(shasum -a 256 "$TMP/electron.zip" | cut -d' ' -f1)" = "$SUM" ] || stop "the download is damaged or not the real one. Nothing was installed. Run this again."
say "2 of 4  Putting Dr. Von together…"
mkdir "$TMP/e"; unzip -q "$TMP/electron.zip" -d "$TMP/e"
NEW="$TMP/$NAME.app"; mv "$TMP/e/Electron.app" "$NEW"; C="$NEW/Contents"
mv "$C/MacOS/Electron" "$C/MacOS/$NAME"; cp "$FILES/mac/Info.plist" "$C/Info.plist"
for K in "" " (GPU)" " (Plugin)" " (Renderer)"; do
  H="$C/Frameworks/$NAME Helper$K.app"; mv "$C/Frameworks/Electron Helper$K.app" "$H"
  mv "$H/Contents/MacOS/Electron Helper$K" "$H/Contents/MacOS/$NAME Helper$K"; cp "$FILES/mac/Helper$K.plist" "$H/Contents/Info.plist"
done
cp "$FILES/mac/icon.icns" "$C/Resources/electron.icns"; rm -f "$C/Resources/default_app.asar"
mkdir "$C/Resources/app"; cp -R "$FILES/app" "$FILES/licenses" "$FILES/node_modules" "$FILES/package.json" "$C/Resources/app/"
say "3 of 4  Signing it on this Mac…"
xattr -cr "$NEW" # signing refuses files that still carry "downloaded" labels
find "$C/Resources/app/node_modules" -name '*.node' -exec codesign --force --sign - {} \; 2>/dev/null
codesign --force --deep --sign - "$NEW" 2>/dev/null || stop "the Mac could not sign the app."
codesign --verify --deep --strict "$NEW" || stop "the signature check failed."
pkill -x "$NAME" 2>/dev/null && sleep 1 || true
mkdir -p "$OUT"
if [ -e "$APP" ]; then # an update is a new app for the Mac, so old permissions would look on but not work
  rm -rf "$APP"; for P in Microphone ScreenCapture Accessibility; do tccutil reset "$P" "$ID" >/dev/null 2>&1 || true; done
  say "Updated. Your key and progress are kept. Press the microphone on Dr. Von: turn him on for screen recording once, then press the microphone again."
fi
mv "$NEW" "$APP"
say "4 of 4  Done. Dr. Von is in $OUT. Opening him now."
open "$APP"
