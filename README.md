# Blocktide

A hyper-casual block puzzle game in five worlds. Every world uses the same cubes and board, and each one adds a single new rule.

| World | Puzzle | Status |
| --- | --- | --- |
| 1. Shadow Fill | Drag pieces to fill a silhouette exactly | Playable, 12 levels |
| 2. Stack Tower | Tap to drop, overhangs get sliced off | Playable, 7 levels plus Endless |
| 3. Slide & Snap | Slide rows to line up three of a kind | Playable, 6 levels |
| 4. Color Melt | Touching colours merge until they melt | Playable, 6 levels |
| 5. Gravity Flip | Flip the board and every cube falls the new way | Playable, 7 levels plus Endless |
| Bonus. Daily Mix | A fresh level each day with rules from every world | Planned |

## Layout

- `www/` is the whole game: one `index.html` with no build step, plus the bundled Outfit font.
- `android/` is the Capacitor Android project that wraps `www/` (app id `com.abhi29793.blocktide`).
- `.github/workflows/android.yml` builds a debug APK on every push to `main`.

## Play in a browser

```bash
npm run serve   # then open http://localhost:8080
```

## Get the APK

1. Open the repo's **Actions** tab and pick the latest **Build Android APK** run.
2. Download the `blocktide-apk-…` artifact and unzip it.
3. Copy the `.apk` to an Android phone and open it. You may need to allow installs from unknown sources.

Pushing a tag such as `v0.3.0` also attaches the APK to a GitHub release.

## Build locally

Requires Node 22+, JDK 21 and the Android SDK (platform 36).

```bash
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Before the Play Store

The CI build is a debug build. A store release needs a release keystore (kept out of git), signing set up in `android/app/build.gradle`, and an `.aab` from `./gradlew bundleRelease`.

The Outfit font is under the SIL Open Font License.

## QA

- `tests/qa.js` plays every level through real mouse input in headless Chromium, and checks Daily Mix, undo, restart, settings, saved progress, five screen sizes and frame rate. Serve `www/` on port 8080, then run `node tests/qa.js` (needs `playwright-core` and a Chromium).
- The `device-qc` job installs the APK on an Android emulator, walks through the screens, and pushes screenshots and logs to the `qc-device` branch.
