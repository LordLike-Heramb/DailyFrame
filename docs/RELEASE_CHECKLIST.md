# Release checklist

1. `npm ci && npm run typecheck && npm run lint && npm test`
2. `eas build -p android --profile preview` (arm64 APK for testing)
3. On at least two phone brands and Android versions, check: install and icon; camera (front,
   back, flash, permission denied); import one and many; each collection type; calendar tiles;
   reminder after a restart and with battery saver on; local backup and restore; Drive backup
   and restore; app lock; themes and background image.
4. `eas build -p android --profile production` (AAB for the Play Store)

Notes: the preview APK does not install on 32-bit-only phones. Play App Signing uses a
different SHA-1, so add it as a second Android OAuth client or Drive sign-in will fail for
Play installs. Bump `versionCode` for every upload.
