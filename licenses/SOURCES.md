# Third-party native components and corresponding source

## iOS playback components

Veda's iOS playback (`native-src/playback-ios/VedaNativeVideo.swift`) uses
AetherEngine by Vincent Herbst under LGPL-3.0 with the App Store/DRM exception.
The engine is unmodified. Exact integration version:
https://github.com/superuser404notfound/AetherEngine/tree/7.77.0

FFmpegBuild's shared libraries and source/build scripts (LGPL and notices included):
https://github.com/superuser404notfound/FFmpegBuild/tree/3.19.3

libdovi by quietvoid and contributors (MIT), packaged by LibDovi:
https://github.com/superuser404notfound/LibDovi/tree/2.2.0
https://github.com/quietvoid/dovi_tool

Anime4K by bloc97 (MIT), compiled into AetherEngine; no upscaler enabled by Veda:
https://github.com/superuser404notfound/AetherEngine/blob/7.77.0/Sources/AetherEngine/Video/Metal/LineArtShaderSource.swift

The native iOS build retains SwiftPM's resolved graph alongside its IPA.
Dependencies are subject to their own licenses. The FFmpeg frameworks must
remain dynamically embedded and replaceable.

## Android bundled native binaries

Veda bundles the following prebuilt native binaries under
`native-src/android/jniLibs/` (copied into `android/app/src/main/jniLibs/`):

- **ByeDPI (`libciadpi.so`)** by hufrea — MIT License (`licenses/ByeDPI-MIT.txt`)
  https://github.com/hufrea/byedpi
- **usque (`libusque.so`)** by Diniboy1123 — MIT License (`licenses/usque-MIT.txt`)
  https://github.com/Diniboy1123/usque

## Anime episode mappings

Veda includes an offline AniBridge v3 mapping index under `mappings/`:

- **AniBridge v3** — MIT License (`mappings/LICENSE-AniBridge`)
  https://github.com/anibridge/anibridge-mappings/releases/tag/v3

## Application source

Veda's application source is at:
https://github.com/vexo-org/Astra-app
