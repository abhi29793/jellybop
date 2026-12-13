# Jellybop

A hyper-casual puzzle game where the blocks are squishy jelly critters. Players travel across a map of islands, and each island adds one new rule.

| Island | Puzzle | Status |
| --- | --- | --- |
| Burrow Isle | Shadow Fill: drag critters into the burrow until it is filled exactly | Playable, 12 levels |
| Tower Isle | Stack Tower: tap to drop, overhangs get flicked off | Planned |
| Slide Isle | Slide & Snap: slide rows to line up three of a kind | Planned |
| Melt Isle | Color Melt: same-colour critters merge into one big critter | Planned |
| Tumble Isle | Gravity Flip: flip the island and every critter tumbles | Playable, 7 levels plus Endless |
| Daily Isle | Daily Mix: a fresh level each day with rules from every island | Planned |

## Layout

- `www/` is the whole game: one `index.html` with no build step, plus the bundled Fredoka font.
- `android/` is the Capacitor Android project that wraps `www/`.
- `.github/workflows/android.yml` builds a debug APK on every push to `main`.

## Play in a browser

```bash
npm run serve   # then open http://localhost:8080
```

## Get the APK

1. Open the repo's **Actions** tab and pick the latest **Build Android APK** run.
2. Download the `jellybop-apk-…` artifact and unzip it.
3. Copy the `.apk` to an Android phone and open it. You may need to allow installs from unknown sources.

Pushing a tag such as `v0.2.0` also attaches the APK to a GitHub release.

## Build locally

Requires Node 22+, JDK 21 and the Android SDK (platform 36).

```bash
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Before the Play Store

The CI build is a debug build. A store release needs a release keystore (kept out of git), signing set up in `android/app/build.gradle`, and an `.aab` from `./gradlew bundleRelease`.

The Fredoka font is under the SIL Open Font License.
