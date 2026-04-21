import React, { useRef, useState } from 'react';
import { View, Text, Pressable, GestureResponderEvent } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { PlayIcon, PauseIcon } from '@/components/icons';
import { msToTs } from '@/lib/data';
import type { Note } from '@/lib/data';

interface Props {
  note: Note;
  playing: boolean;
  posMs: number;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
  onOpen: () => void;
}

export function InlineScrub({ note, playing, posMs, onTogglePlay, onSeek, onOpen }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';

  const trackRef = useRef<View>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const pct = note.durationMs > 0 ? posMs / note.durationMs : 0;

  const handleSeek = (e: GestureResponderEvent) => {
    if (!trackWidth) return;
    const x = e.nativeEvent.locationX;
    const p = Math.max(0, Math.min(1, x / trackWidth));
    onSeek(p * note.durationMs);
  };

  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 14, gap: 10 }}>
      <View
        ref={trackRef}
        onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={handleSeek}
        onResponderMove={handleSeek}
        style={{ height: 22, justifyContent: 'center' }}
      >
        <View style={{ height: 2, backgroundColor: border }} />
        <View style={{
          position: 'absolute', left: 0, top: '50%', height: 2,
          width: `${pct * 100}%`, backgroundColor: primary,
          marginTop: -1,
        }} />
        <View style={{
          position: 'absolute', left: `${pct * 100}%`, top: '50%',
          width: 3, height: 16, backgroundColor: primary,
          marginLeft: -1.5, marginTop: -8,
        }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: textDim, letterSpacing: 0.5 }}>
          {msToTs(posMs)} / {msToTs(note.durationMs)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Pressable
            onPress={onTogglePlay}
            style={{
              width: 36, height: 36,
              borderWidth: 1, borderColor: border,
              backgroundColor: playing ? primary : bg,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {playing
              ? <PauseIcon size={14} color="#000" />
              : <PlayIcon size={14} color={primary} />
            }
          </Pressable>
          <Pressable
            onPress={onOpen}
            style={{
              borderWidth: 1, borderColor: border,
              paddingHorizontal: 12, paddingVertical: 8,
            }}
          >
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2 }}>OPEN</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
