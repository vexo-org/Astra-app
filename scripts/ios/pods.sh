#!/usr/bin/env bash
# Link the AetherEngine-backed iOS playback bridge into the generated Xcode
# project after CocoaPods has installed the VedaIOS pod. Run this after:
#   npx expo prebuild --platform ios --clean
# before `npx expo run:ios` / an Xcode build.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [[ ! -f ios/Podfile ]]; then
  echo "Missing ios/Podfile. Run: npx expo prebuild --platform ios --clean" >&2
  exit 1
fi

python3 scripts/ios/prepare-native-build.py
(cd ios && pod install)
ruby scripts/ios/link-playback.rb
echo "Veda iOS playback bridge linked (AetherEngine 7.77.0)."