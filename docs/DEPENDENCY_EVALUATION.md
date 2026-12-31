# Dependency evaluation and repository shortlist

**Review date:** 2026-12-30. Repository state and compatibility change; re-check before installation.

## Recommended decisions

| Capability | Selected direction | Confidence | Decision |
|---|---|---:|---|
| Camera | VisionCamera V5 | High | Use after native build spike |
| GPU drawing/compositing | React Native Skia | High | Use for graphics and collage |
| Face landmarks | MediaPipe | Medium | Prototype only; native platform work required |
| Video rendering | Media3 + AVFoundation | High | Preferred long-term native renderers |
| Video engine wrapper | Project Yoked | Low/medium | Benchmark candidate only |
| Collage component | Qeepsake | Medium | Reference/prototype, not architectural dependency |
| Photo/video editor | Dahab media editor | Medium/low | Optional spike; verify current release and license |
| Slideshow algorithm ideas | feliperun/slideshow | Medium | Study concepts, not mobile runtime |

## 1. VisionCamera

Repository: https://github.com/margelo/react-native-vision-camera

Use V5, not V4. V5 is a major API rewrite using Nitro Modules and output-based camera configuration. Install only after checking the exact Expo/RN compatibility and peer dependencies. Do not retain old V4 config-plugin instructions or copy V4 frame-processor examples.

Official docs: https://visioncamera.margelo.com/

## 2. React Native Skia

Repository: https://github.com/Shopify/react-native-skia

Use for GPU-backed rendering, image compositing, clipping, masks, overlays, and custom collage canvas. It is not a face detector or a complete camera AR framework. Expo's current SDK documentation lists an Expo-compatible install path; always use the version matched to the app SDK.

Docs: https://shopify.github.io/react-native-skia/

## 3. MediaPipe

Repository: https://github.com/google-ai-edge/mediapipe  
Samples: https://github.com/google-ai-edge/mediapipe-samples

Useful for on-device face landmarks and related vision tasks. The sample code is not a turnkey cross-platform Expo plugin. Plan native Android and iOS integrations separately, validate model licenses and sizes, and keep base capture independent of tracking.

## 4. Project Yoked Expo Media Engine

Repository: https://github.com/SirStig/projectyoked-expo-media-engine

Potential Expo native media composition candidate. Treat as unverified until the team checks current maintenance, supported Expo/RN versions, Android/iOS behavior, license, export correctness, 365+ photo performance, cancellation, low-storage recovery, and memory. Build an adapter so it can be replaced.

## 5. Qeepsake collage

Repository: https://github.com/Qeepsake/react-native-images-collage

MIT license is indicated by its repository. It is a useful interactive collage reference. Do not assume its current dependencies fit the chosen Expo SDK. Use it for a disposable spike; keep the persisted collage schema and renderer interface app-owned.

## 6. Dahab media editor

Repository: https://github.com/Dahab-Tech/react-native-media-editor

Repository describes an MIT-licensed Expo-oriented native editor. Requires development builds and native dependencies; Android minimum SDK and peer dependencies must be verified. Evaluate actual export quality, accessibility, API stability, maintenance, transitive licenses, and incremental app size before adoption.

## 7. Slideshow reference

Repository: https://github.com/feliperun/slideshow

Study deterministic timelines, duration budgeting, photo framing, chaptering, and motion. It is not a drop-in React Native library. Do not embed a desktop Remotion/FFmpeg workflow into the mobile app without proving feasibility.

## Rejected / deferred

- DeepAR and Banuba: commercial licensing conflicts with the zero-paid-dependency baseline.
- FFmpegKit: retired; do not rely on old React Native wrappers.
- Old VisionCamera V4 plugins: incompatible by default with V5.
- Large bundled models and asset packs: defer until measured product value justifies binary-size and thermal costs.

## Required proof-of-concept gates

For each candidate, create a separate branch or spike app and record:
- exact versions and build matrix;
- build success on clean checkout;
- Android physical device and iOS test;
- memory/CPU/battery/thermal measurements;
- file output correctness and metadata;
- offline behavior and network calls;
- license and asset provenance;
- APK/AAB/IPA size delta;
- fallback behavior and removal cost.

Do not merge a dependency based only on a README demo.
