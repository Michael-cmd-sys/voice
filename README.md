# voice

Offline-first mobile app for capturing voice notes, transcribing them on-device, and resurfacing recent context through playback and widgets.

## Product scope

`voice` is an Expo / React Native app with:

- guided onboarding for local Whisper model setup
- microphone capture flow with live metering
- library and playback UI for recorded notes
- inline transcript editing
- local model download management
- iOS WidgetKit target and Android home-screen widget plumbing
- custom native modules for widget reloads and audio preprocessing

Current codebase mixes production UI with some mocked data paths while the real audio/transcription pipeline is being finished.

## Stack

- Expo SDK 54
- React 19
- React Native 0.81
- Expo Router
- Jotai
- MMKV
- Uniwind + Tailwind CSS v4
- Reanimated 4
- `expo-audio`
- custom Expo modules in `modules/`
- Rust FFI for audio preprocessing in `modules/audio-processor`

## Repository layout

```text
app/                 Expo Router entrypoints
features/            Feature-owned screens and UI slices
components/          Shared presentational helpers
context/             Cross-screen audio and recording providers
lib/                 Atoms, storage, models, seeded note data, utilities
hooks/               Reusable UI/animation hooks
modules/             Local Expo native modules
plugins/             Config plugins for native project generation
targets/             Apple widget target source
android/             Generated native Android project
assets/              App icons and image assets
```

## Architecture notes

### Routing

Expo Router drives the app through these routes:

- `/` library
- `/onboarding`
- `/capture`
- `/playback`
- `/settings`

### State

- persisted app settings live in MMKV-backed Jotai atoms in `lib/atoms.ts`
- transient playback state lives in `context/AudioContext.tsx`
- live recording state comes from `context/RecordingContext.tsx`

### Native surfaces

- `modules/widget-reload` triggers widget refreshes on iOS and Android
- `modules/audio-processor` exposes Rust-backed audio preprocessing helpers
- `plugins/withAndroidWidget.js` injects Android widget resources and receiver config
- `targets/widget/` contains WidgetKit implementation for iOS

## Local development

### Prerequisites

- Bun or npm for package management
- Xcode for iOS builds
- Android Studio + Android SDK for Android builds
- Rust toolchain if working on `modules/audio-processor`
- `cargo-ndk` if building Android Rust artifacts locally
- EAS CLI if building release artifacts through Expo Application Services

### Install

```bash
bun install
```

If you prefer npm:

```bash
npm install
```

### Run

```bash
bun run start
```

Platform shortcuts:

```bash
bun run android
bun run ios
bun run web
```

### Quality checks

```bash
bun run lint
npx tsc --noEmit
```

## Native module workflow

### Widget reload module

This module is already wired into app code through `lib/widget-bridge.ts`. When note metadata changes, the app writes shared values and asks native code to refresh widget timelines.

### Audio processor module

Rust source lives in `modules/audio-processor/rust`.

Useful commands:

```bash
make -C modules/audio-processor build-ios
make -C modules/audio-processor build-android
make -C modules/audio-processor clean
```

Notes:

- Android build expects `cargo ndk`
- iOS build expects Rust target `aarch64-apple-ios`
- prebuilt Android `.so` files and Rust target artifacts may exist in-tree during development

## Widgets

### iOS

- implemented with `@bacons/apple-targets`
- source lives in `targets/widget/`
- shared app group: `group.com.deepfocus.voice`

### Android

- widget provider injected by config plugin
- deep links:
  - `voice://capture` opens record flow
  - `voice://` opens library

## Build and release

EAS profiles are defined in `eas.json`.

Common paths:

```bash
eas build --platform android --profile preview
eas build --platform android --profile production
eas build --platform ios --profile production
```

Local Android native build:

```bash
cd android
./gradlew assembleDebug
```

## Current implementation status

Working today:

- onboarding model selection and download UX
- recording UI with real microphone permission + metering
- local settings persistence
- playback and transcript editing UI
- widget bridge plumbing

Still mocked or incomplete:

- note persistence beyond seeded data in `lib/data.ts`
- real transcript generation after recording
- real audio playback of captured files
- end-to-end integration of Rust audio preprocessing into capture/transcription flow

## Troubleshooting

### Android widget not updating

- confirm widget receiver exists in generated `android/app/src/main/AndroidManifest.xml`
- confirm shared keys are written through `lib/widget-bridge.ts`
- trigger a manual app restart after native config changes

### Rust Android build failures

- verify `cargo --version`
- verify `cargo ndk --version`
- verify Android NDK is installed and available to Gradle

### iOS widget not showing shared data

- verify app group entitlement matches `group.com.deepfocus.voice`
- verify widget target and main app use same shared container keys

## Contributing

1. Keep route files in `app/` thin.
2. Put feature-specific UI and behavior in `features/`.
3. Put cross-feature state in `context/` or `lib/atoms.ts`.
4. Avoid adding new starter-style abstraction layers unless they pay for themselves.
5. Preserve existing visual language: mono-heavy, high-contrast, minimal chrome.
