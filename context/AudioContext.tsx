import React, { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { useAtom } from 'jotai';
import { audioAtom, savedPositionsAtom } from '@/lib/atoms';
import { NOTES, Note } from '@/lib/data';

interface AudioActions {
  load: (id: string) => void;
  loadAndPlay: (id: string) => void;
  toggle: () => void;
  seek: (ms: number) => void;
  stop: () => void;
}

const ActionsContext = createContext<AudioActions>({
  load: () => {},
  loadAndPlay: () => {},
  toggle: () => {},
  seek: () => {},
  stop: () => {},
});

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useAtom(audioAtom);
  const [savedPositions, setSavedPositions] = useAtom(savedPositionsAtom);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateRef = useRef(state);
  useLayoutEffect(() => { stateRef.current = state; });

  const clearTick = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const startTick = (note: Note, startPos: number) => {
    clearTick();
    let pos = startPos;
    intervalRef.current = setInterval(() => {
      pos += 100;
      if (pos >= note.durationMs) {
        pos = note.durationMs;
        clearTick();
        setState(s => ({ ...s, posMs: pos, playing: false }));
        return;
      }
      setState(s => ({ ...s, posMs: pos }));
    }, 100);
  };

  const actions: AudioActions = {
    load: (id) => {
      clearTick();
      const note = NOTES.find(n => n.id === id) ?? null;
      const posMs = stateRef.current.noteId === id
        ? stateRef.current.posMs
        : (savedPositions[id] ?? 0);
      setState({ noteId: id, note, posMs, playing: false });
    },
    loadAndPlay: (id) => {
      clearTick();
      const note = NOTES.find(n => n.id === id) ?? null;
      const posMs = stateRef.current.noteId === id
        ? stateRef.current.posMs
        : (savedPositions[id] ?? 0);
      setState({ noteId: id, note, posMs, playing: true });
      if (note) startTick(note, posMs);
    },
    toggle: () => {
      const s = stateRef.current;
      if (!s.note) return;
      if (s.playing) {
        clearTick();
        setState(prev => ({ ...prev, playing: false }));
      } else {
        const startPos = s.posMs >= s.note.durationMs ? 0 : s.posMs;
        startTick(s.note, startPos);
        setState(prev => ({ ...prev, posMs: startPos, playing: true }));
      }
    },
    seek: (ms) => {
      const s = stateRef.current;
      if (!s.note) return;
      const clamped = Math.max(0, Math.min(ms, s.note.durationMs));
      if (s.playing) startTick(s.note, clamped);
      setState(prev => ({ ...prev, posMs: clamped }));
    },
    stop: () => {
      const s = stateRef.current;
      if (s.noteId && s.posMs > 0) {
        setSavedPositions(prev => ({ ...prev, [s.noteId!]: s.posMs }));
      }
      clearTick();
      setState({ noteId: null, note: null, posMs: 0, playing: false });
    },
  };

  return (
    <ActionsContext value={actions}>
      {children}
    </ActionsContext>
  );
}

export function useAudio() {
  const [state] = useAtom(audioAtom);
  const actions = useContext(ActionsContext);
  return { ...state, ...actions };
}
