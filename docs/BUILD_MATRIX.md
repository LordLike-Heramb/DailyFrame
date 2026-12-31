# Build matrix

Fill this file with verified values when the scaffold is created. Do not guess versions.

| Component | Verified version | Notes |
|---|---|---|
| Node.js | 22.x (CI) / 20.20.2 (local) | Expo SDK 58 / RN 0.88.2 engines declare `>=22.13.0`; CI uses Node 22 |
| Package manager | npm 11.16.0 | Lockfile `package-lock.json` committed |
| Expo SDK | ~58.1.5 | Latest stable verified via npm |
| Expo Router | ~58.1.2 | Configured in `src/app/` with `typedRoutes: true` |
| React | 19.3.0 | Expo-managed version |
| React Native | 0.88.2 | Expo-managed version |
| TypeScript | ~6.0.3 | Strict mode + `noUncheckedIndexedAccess` |
| Android Gradle Plugin | TBD | Requires `npx expo prebuild --platform android` |
| Gradle | TBD | Requires `npx expo prebuild --platform android` |
| Kotlin | TBD | Native module compatibility |
| Java | 1.8.0_111 (local) | Local JDK 8 is insufficient for modern Android builds; JDK 17+ required |
| Android min SDK | TBD | Must satisfy selected native libraries |
| Android target SDK | TBD | Follow current Play policy |
| Xcode | TBD | iOS build environment (macOS required) |
| iOS deployment target | TBD | Must satisfy selected native libraries |
| CocoaPods | TBD | Lock/record CI version |
| VisionCamera | ^5.2.5 | VisionCamera V5 (Nitro-based); `android.permission.CAMERA` & `NSCameraUsageDescription` configured in `app.json`; requires dev build (not Expo Go) |
| Skia | Not installed | Deferred per foundation constraints |

Update this file after every native toolchain change. CI should use these versions.
