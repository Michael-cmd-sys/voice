import React, { createContext, useContext, useCallback, useRef, useState } from "react";
import { useAudioRecorder, AudioModule, RecordingPresets, useAudioRecorderState } from "expo-audio";

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  durationMs: number;
  metering: number; // dBFS, 0 = silence
  uri: string | null;
  error: string | null;
}

interface RecordingActions {
  requestPermission: () => Promise<boolean>;
  start: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<string | null>; // returns file URI
  addMarker: () => number; // returns timestamp ms
}

const RecordingContext = createContext<RecordingState & RecordingActions>({
  isRecording: false,
  isPaused: false,
  durationMs: 0,
  metering: -160,
  uri: null,
  error: null,
  requestPermission: async () => false,
  start: async () => {},
  pause: () => {},
  resume: () => {},
  stop: async () => null,
  addMarker: () => 0,
});

export function RecordingProvider({ children }: { children: React.ReactNode }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 80);
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const markersRef = useRef<number[]>([]);

  const requestPermission = useCallback(async () => {
    const { granted } = await AudioModule.requestRecordingPermissionsAsync();
    return granted;
  }, []);

  const start = useCallback(async () => {
    try {
      setError(null);
      markersRef.current = [];
      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
        // Keep audio session alive when screen locks / app backgrounds
        playsInSilentMode: true,
        shouldPlayInBackground: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      setError(String(e));
    }
  }, [recorder]);

  const pause = useCallback(() => {
    try {
      recorder.pause();
    } catch {}
  }, [recorder]);

  const resume = useCallback(() => {
    try {
      recorder.record();
    } catch {}
  }, [recorder]);

  const stop = useCallback(async (): Promise<string | null> => {
    try {
      await recorder.stop();
      const fileUri = recorder.uri ?? null;
      setUri(fileUri);
      await AudioModule.setAudioModeAsync({
        allowsRecording: false,
        shouldPlayInBackground: false,
      });
      return fileUri;
    } catch (e) {
      setError(String(e));
      return null;
    }
  }, [recorder]);

  const addMarker = useCallback(() => {
    const ms = recorderState.durationMillis ?? 0;
    markersRef.current.push(ms);
    return ms;
  }, [recorderState.durationMillis]);

  return (
    <RecordingContext
      value={{
        isRecording: recorderState.isRecording,
        isPaused: !recorderState.isRecording && uri === null && recorder.uri === null,
        durationMs: recorderState.durationMillis ?? 0,
        metering: recorderState.metering ?? -160,
        uri,
        error,
        requestPermission,
        start,
        pause,
        resume,
        stop,
        addMarker,
      }}
    >
      {children}
    </RecordingContext>
  );
}

export function useRecording() {
  return useContext(RecordingContext);
}
