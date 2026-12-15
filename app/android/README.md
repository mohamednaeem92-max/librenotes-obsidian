# LibreNotes Standalone — Android APK

An Android build of LibreNotes Standalone: a Capacitor (WebView) shell over
the **same shared renderer** used by the Linux Electron app (`app/linux/`),
including the upstream core engines and the open `.librenote`/vault file
format. Standalone **without Obsidian**; notebooks are interchangeable with
the Linux app and the Obsidian plugin.

> Upstream: <https://github.com/BarisBayraktar/librenotes-obsidian> ·
> GPL-3.0-or-later · Copyright © 2026 Barış Bayraktar & LibreNotes Contributors.
> Downstream fork addition; not affiliated with Obsidian or Samsung.

## Install on a Galaxy Note 9 / tablet (sideload)

1. Download `LibreNotes-Android-<version>.apk` from this fork's
   [Releases](https://github.com/mohamednaeem92-max/librenotes-obsidian/releases)
   (tag `android-v*`) or from the CI workflow artifacts.
2. On the device, allow installs from your browser/files app
   (Android 8+: *Settings → Apps → Special access → Install unknown apps*).
3. Open the APK and install. The app is **release-signed with a persistent
   keystore**, so future versions install as updates over the old one.
   (If a fork build was debug-signed instead, uninstall the old version
   first — Android rejects signature changes.)

Requirements: Android 5.1+ (`minSdk 22`); developed/tested against
Galaxy Note 9-class hardware (Android 10, API 29) and modern tablets
(target/compile SDK 34). One universal APK for all ABIs (~5 MB) — this app
has no native libraries, only the system WebView.

## What works

- Notebook library + create notebook (template/size/orientation), paginated
  canvas, 7 brushes, precision eraser, pan/zoom/pinch, undo/redo, autosave
- S Pen input via PointerEvents: pressure (and tilt where the pen provides
  it), `getCoalescedEvents()` high-rate sampling, basic palm guard (touch is
  ignored while a pen stroke is active). Inherited upstream limitation: the
  S Pen side button becomes a WebView long-press on Android, so
  hold-to-erase starts slightly delayed — a quick swipe still erases.
- Import PDF (system file picker) with offline-rendered page backgrounds
  (bundled PDF.js)
- Export page PNG via the Android **share sheet** (fall back: app storage)

## Storage notes (MVP)

Notebooks live in **app-private storage** (`Directory.Data/LibreNotes/`) —
no storage permissions needed on any Android version, but they are removed
when the app is uninstalled and are not visible in Files. Moving notebooks
to the Linux app / Obsidian vault for now means sharing/exporting files;
a Storage Access Framework folder picker (pick an existing vault folder)
is the planned follow-up. `allowBackup=false` is set deliberately
(local-first: no cloud backup transport).

## Build from source

Requires Node.js 20+, JDK 17, and Android SDK platform 34 + build-tools 34.

```sh
# from the repo root
npm ci && npm run verify            # upstream plugin must stay green

cd app/android
npm ci
npm run apk                         # builds ../linux renderer, cap sync, Gradle release APK
# or: npm run apk:debug             # debug-signed APK
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

Signing: `android/keystore.properties` (gitignored, local only) or the
`ANDROID_KEYSTORE_PATH` / `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_ALIAS` /
`ANDROID_KEY_PASSWORD` environment variables. CI uses the
`ANDROID_KEYSTORE_*` **repository secrets**; without them CI falls back to a
debug-signed APK. ⚠️ The keystore + passwords are only in those secrets and
the local gitignored copies — back them up: without them, future APKs cannot
be installed as updates.

## CI & releases

`.github/workflows/standalone-linux.yml` covers Linux; this app uses
`.github/workflows/standalone-android.yml` (JDK 17 + Android SDK on the
runner, plugin verification, renderer build, `cap sync`, Gradle). Pushes to
`standalone-linux` touching `app/android/**` or `app/linux/**`, manual runs,
and `android-v*` tags (which publish a GitHub Release with the APK) trigger it.

## Deferred

SAF vault-folder picker + external-storage interop, audio recording,
lectures/instructor mode, editing plugin elements (read-only here too, as on
Linux), keep-awake/back-button polish, Play Store listing (needs a Play
signing policy + store metadata; sideload is the current distribution).

## License

GNU General Public License v3.0 or later (`GPL-3.0-or-later`). See `LICENSE`
at the repository root.
