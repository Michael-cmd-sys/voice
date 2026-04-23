# Import, Share & Transcription Resilience — Design Spec

Date: 2026-04-23
Status: Approved for implementation

---

## Overview

Three tightly-related features shipped together:

1. **File import** — users pick any audio file from their device and have it transcribed using the existing Whisper pipeline
2. **Share** — share transcript text or audio file from the Playback screen
3. **Transcription resilience** — pending-queue approach so backgrounding or crashing never loses a recording

ANC real-time noise suppression is out of scope for this iteration.

---

## 1. File Import

### Entry point

The Capture screen gains a **RECORD / IMPORT FILE** segmented toggle at the top. Tapping IMPORT FILE switches the screen body to the import mode. The existing recording UI (waveform, timer, controls) is replaced with a dashed pick-zone.

**IMPORT FILE mode body:**
- Large dashed-border tap target labelled "PICK AUDIO FILE"
- Supported format hint below: `m4a · mp3 · wav · aac · ogg`
- Tapping opens the native OS file picker via `expo-document-picker` (`getDocumentAsync` with `type: audio/*`)
- After selection, immediately transition to the naming + transcribing phase (see §1.1)

No drag-and-drop — mobile file picker is the correct primitive.

### 1.1 Note naming (Option B — bottom sheet while transcribing)

After file is selected (or after user taps STOP on a recording), transcription starts immediately. A bottom sheet slides up over the TranscribingScreen while the model runs — no waiting.

Bottom sheet contains:
- Label: `NAME YOUR NOTE`
- Pre-filled text input defaulting to:
  - **Imported file**: filename with extension stripped and underscores/hyphens replaced by spaces (e.g. `team_standup_april.mp3` → `Team standup april`)
  - **Recording**: existing auto-generated `Voice note HH:MM AM`
- `SKIP` button — dismisses sheet, keeps default name
- `SAVE` button — commits the custom name

The name is passed into `createRecordedNote` / the import pipeline and stored as `note.title`. Users can still rename in Playback after the fact (existing behaviour).

### 1.2 Import pipeline

Imported files flow through the same two-phase pipeline as recordings:

```
Phase 1 (fast, ~1–3 s):
  pick file → copy to notes/<id>/audio.<ext>
            → processAudioForWhisper(audioUri, processed.wav)
            → save note to MMKV with transcriptStatus: 'pending'
            → show TranscribingScreen + NamingSheet

Phase 2 (slow, can be interrupted):
  transcribeAudio(processed.wav) → whisper.rn
  → update note in MMKV: transcriptStatus: 'ready', words: [...]
```

**Title timing**: the naming sheet writes the title to MMKV immediately when the user taps SAVE or SKIP — independent of Phase 2. A title update at any point simply patches `note.title` in `recordedNotesAtom`. Transcription completing later does not overwrite the title.

---

## 2. Transcription Resilience (Pending Queue)

### Problem

whisper.rn inference cannot be paused or resumed. If the user backgrounds the app mid-transcription, the OS suspends the JS thread and inference is abandoned.

### Design

**During processing (recording or import):**

1. Audio preprocessing runs first (`processAudioForWhisper`). This is fast (~1–3 s) and completes before the user can realistically background the app.
2. Once `processed.wav` exists on disk, the note is written immediately with `transcriptStatus: 'pending'` and `processedAudioUri` set.
3. Whisper inference begins. If the user backgrounds before it completes, the in-flight promise is abandoned — the note is already safely on disk.

**On foreground return:**

A `usePendingTranscription` hook runs in `LibraryScreen`. On mount (and on `AppState` change to `active`), it:

1. Queries `recordedNotesAtom` for any note with `transcriptStatus: 'pending'` and a valid `processedAudioUri`
2. Picks the oldest pending note and runs transcription
3. On success: updates the note in `recordedNotesAtom` with `transcriptStatus: 'ready'` and the new `words`
4. On failure: marks `transcriptStatus: 'failed'` with an error message
5. Repeats until no pending notes remain

Only one transcription runs at a time to avoid saturating the device.

**No `expo-task-manager` needed** — this is foreground-only retry triggered by `AppState`. Background task registration is not required because the audio is already safe on disk; we only need to transcribe when the app is active.

### Persistence

`recordedNotesAtom` is MMKV-backed, so pending notes survive app restarts and crashes. The processed WAV at `notes/<id>/processed.wav` persists in `FileSystem.documentDirectory`.

---

## 3. Share

### Entry point

A share icon (⬆) is added to the top-right of the Playback screen header, beside the back button. Tapping it opens a two-option action sheet:

| Option | Action |
|---|---|
| **Share Transcript** | Formats `note.words` as text and passes to `Share.share()` |
| **Share Audio** | Passes `note.audioUri` to `expo-sharing` (`shareAsync`) |

"Share Transcript" is listed first (primary action).

### Transcript formatting

Words are formatted by `formatTranscriptForShare(words, includeTimestamps)`:

- Iterates `WordToken[]`
- `kind: 'word'` → append word text
- `kind: 'space'` → append space
- `kind: 'break'` → append newline
- If `includeTimestamps: true` — prefix each `break`-separated paragraph with `[MM:SS]` derived from the first word's `t` value

**With timestamps (default):**
```
[00:00] so this morning I was thinking about the architecture
[00:12] and how we might approach the new import pipeline
```

**Clean prose:**
```
so this morning I was thinking about the architecture
and how we might approach the new import pipeline
```

Notes with `transcriptStatus !== 'ready'` show a disabled share icon (or omit the Transcript option from the sheet).

### Settings toggle

A new row is added to SettingsScreen under a "Sharing" section:

- Label: `TRANSCRIPT FORMAT`
- Sub-label: `Include timestamps when sharing`
- Toggle: `TIMESTAMPS` (default) / `CLEAN`
- Backed by `shareTimestampsAtom` — `atomWithMMKV<boolean>('shareTimestamps', true)`

---

## 4. New Atoms

| Atom | Key | Type | Default |
|---|---|---|---|
| `shareTimestampsAtom` | `shareTimestamps` | `boolean` | `true` |

---

## 5. New Dependencies

| Package | Purpose |
|---|---|
| `expo-document-picker` | Native file picker for audio import |

`expo-sharing` is already available via Expo SDK. React Native's `Share` API is available without additional packages.

---

## 6. Files to Create or Modify

| File | Change |
|---|---|
| `features/capture/CaptureScreen.tsx` | Add RECORD/IMPORT toggle, import mode UI, naming bottom sheet |
| `features/capture/ImportScreen.tsx` | New — import mode body component |
| `features/capture/NamingSheet.tsx` | New — naming bottom sheet (shared by record + import flows) |
| `lib/notes.ts` | Split into `prepareNote` (Phase 1 → saves pending note) and `transcribeNote` (Phase 2 → updates to ready); accept optional `title` param |
| `lib/atoms.ts` | Add `shareTimestampsAtom` |
| `lib/share.ts` | New — `formatTranscriptForShare()` utility |
| `hooks/usePendingTranscription.ts` | New — AppState listener + retry queue |
| `features/library/LibraryScreen.tsx` | Mount `usePendingTranscription` hook |
| `features/playback/PlaybackScreen.tsx` | Add share icon + action sheet |
| `features/settings/SettingsScreen.tsx` | Add Sharing section with transcript format toggle |

---

## 7. Out of Scope

- Summarisation (deferred, no backend decision made)
- ANC real-time noise suppression (next iteration)
- Background task transcription via `expo-task-manager` (foreground retry is sufficient)
- Drag-and-drop (mobile file picker covers the use case)
