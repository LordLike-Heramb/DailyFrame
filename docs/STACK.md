# Technology stack and dependency policy

## Baseline decisions

| Area | Preferred choice | Status |
|---|---|---|
| App runtime | React Native + Expo + TypeScript | Approved direction |
| Navigation | Expo Router | Approved direction |
| Database | SQLite through Expo-compatible SQLite adapter | Select exact API/version during scaffold |
| File storage | Expo FileSystem or a verified native storage adapter | Validate API and migration risk |
| Camera | VisionCamera V5 | Approved candidate; native spike required |
| Graphics | React Native Skia | Approved candidate |
| Gestures/animation | Gesture Handler + Reanimated | Add only where required |
| Notifications | Expo Notifications initially | Validate exact platform behavior |
| Gallery import | Expo ImagePicker / platform picker | Approved baseline |
| Sharing | Expo Sharing / native share sheet | Validate file URI handling |
| Android video | Media3 Transformer | Preferred native renderer |
| iOS video | AVFoundation | Preferred native renderer |
| Face tracking | MediaPipe native integration | Experimental |
| Collage editor | Skia-first custom editor; Qeepsake repo as reference | Prototype only |
| State | Local component state + a small app state solution if justified | Avoid global-state sprawl |
| Validation | TypeScript + schema validation library | Select one |
| Tests | Jest or Vitest-compatible RN setup, React Native Testing Library, Maestro | Validate Expo compatibility |
| CI | GitHub Actions | Approved |
| Backend | None | Explicitly excluded for core product |

## Version policy

- Generate package versions using the chosen Expo SDK's compatibility matrix and `npx expo install`.
- Commit the lockfile.
- Do not use `latest` in production dependency declarations.
- Pin native modules to tested versions.
- Run `npx expo-doctor` after dependency changes.
- Record React Native, Expo SDK, Node, Java, Kotlin, Gradle, Xcode, CocoaPods and deployment target versions in `docs/BUILD_MATRIX.md`.
- Do not upgrade Expo SDK and multiple high-risk native libraries in the same change.

## Curated repositories

### Adopt as primary candidates

1. [VisionCamera](https://github.com/margelo/react-native-vision-camera) — camera core. Use V5 API only. MIT license shown by package metadata. Requires native build; V4 is no longer maintained.
2. [React Native Skia](https://github.com/Shopify/react-native-skia) — GPU graphics, compositing, masks, shaders, and collage rendering. Expo documents installation support; exact version still follows Expo SDK compatibility.
3. [Android Media3](https://developer.android.com/media/media3/transformer) — Android native video transform/export.
4. [Apple AVFoundation](https://developer.apple.com/documentation/avfoundation) — iOS native media composition/export.

### Prototype/reference only

5. [Project Yoked Expo Media Engine](https://github.com/SirStig/projectyoked-expo-media-engine) — run a time-boxed proof of concept; verify maintenance, license, Expo/RN compatibility, photo-heavy timeline behavior, memory, and export reliability. Do not couple domain code to it.
6. [Qeepsake React Native Images Collage](https://github.com/Qeepsake/react-native-images-collage) — study interaction/layout model; confirm dependency compatibility and current maintenance before adopting.
7. [Dahab React Native Media Editor](https://github.com/Dahab-Tech/react-native-media-editor) — candidate editor SDK with native media features. Despite its stated MIT license, validate its current code, release cadence, native build behavior, transitive dependencies, and minimum Android SDK before adoption.
8. [feliperun/slideshow](https://github.com/feliperun/slideshow) — study timeline planning, deterministic motion, framing and chaptering; not a React Native mobile runtime dependency.
9. [Google MediaPipe samples](https://github.com/google-ai-edge/mediapipe-samples) — native face-landmark research/sample code; not a complete cross-platform Expo plugin.

### Do not adopt by default

- DeepAR and Banuba: commercial SDK/licensing conflicts with free-for-users/no-paid-dependency requirement unless a verified production license is obtained and explicitly approved.
- FFmpegKit: retired; do not add old `ffmpeg-kit-react-native` packages as a shortcut. Evaluate FFmpeg itself only with build, codec, patent, and license review.
- Large face/vision models bundled in the base APK/IPA.
- Cloud media processing or storage services.
- Unmaintained VisionCamera V4 plugins as if they were V5-compatible.

## Dependency approval checklist

Before adding a library, document:
- Why platform APIs/existing dependencies are insufficient.
- Exact package and version.
- License of code, models, assets, and transitive dependencies.
- Maintenance/release activity and open critical issues.
- Expo SDK / React Native / native build compatibility.
- Android min SDK, iOS deployment target, architecture requirements.
- Incremental binary size and runtime memory.
- Offline behavior and privacy/network behavior.
- Exit strategy / adapter boundary.
- Tests performed on physical devices.

## No Python runtime in the mobile app

`requirements.txt` is intentionally a placeholder for optional offline tooling only. The production app is TypeScript/React Native and must not acquire a Python runtime just to satisfy a filename convention.
