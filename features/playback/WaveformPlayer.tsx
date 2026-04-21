import React, { useMemo, useRef, useState } from 'react';
import { View, Text, GestureResponderEvent } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { msToTs } from '@/lib/data';
import type { Note } from '@/lib/data';

interface Props {
  note: Note;
  posMs: number;
  durationMs: number;
  onSeek: (ms: number) => void;
}

const BAR_COUNT = 120;
const HEIGHT = 200;

export function WaveformPlayer({ note, posMs, durationMs, onSeek }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';

  const [trackWidth, setTrackWidth] = useState(0);
  const pct = durationMs > 0 ? posMs / durationMs : 0;

  const bars = useMemo(() => {
    const fp = note.fingerprint;
    return Array.from({ length: BAR_COUNT }, (_, i) => {
      const srcIdx = Math.floor((i / BAR_COUNT) * fp.length);
      const jitter = ((i * 37) % 13) - 6;
      return Math.max(8, Math.min(100, fp[srcIdx] + jitter));
    });
  }, [note.fingerprint]);

  const handleSeek = (e: GestureResponderEvent) => {
    if (!trackWidth) return;
    const x = e.nativeEvent.locationX;
    const p = Math.max(0, Math.min(1, x / trackWidth));
    onSeek(p * durationMs);
  };

  return (
    <View style={{ height: HEIGHT, backgroundColor: surface, borderBottomWidth: 1, borderBottomColor: border, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 10, left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 5 }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 1.5 }}>IN</Text>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: textDim, fontVariant: ['tabular-nums'] }}>00:00</Text>
      </View>
      <View style={{ position: 'absolute', top: 10, right: 14, flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 5 }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 1.5 }}>OUT</Text>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: textDim, fontVariant: ['tabular-nums'] }}>{msToTs(durationMs)}</Text>
      </View>

      <View
        onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={handleSeek}
        onResponderMove={handleSeek}
        style={{ position: 'absolute', top: 30, bottom: 30, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 2 }}
      >
        {bars.map((h, i) => {
          const bPct = i / bars.length;
          const played = bPct < pct;
          const isCurrent = Math.abs(bPct - pct) < (1 / bars.length) / 2;
          const color = isCurrent ? primary : played ? textDim : border;
          return (
            <View
              key={`wfp-${i}`}
              style={{
                flex: 1, height: `${h}%`,
                backgroundColor: color,
                borderRadius: 2,
                boxShadow: isCurrent ? `0 0 6px ${primary}cc` : undefined,
              }}
            />
          );
        })}
      </View>

      {/* Playhead */}
      <View style={{
        position: 'absolute', top: 24, bottom: 10,
        left: `${pct * 100}%`, width: 2, marginLeft: -1,
        backgroundColor: primary,
        boxShadow: `0 0 10px ${primary}e6`,
        zIndex: 4,
        pointerEvents: 'none',
      }} />

      {/* Playhead label */}
      <View style={{
        position: 'absolute', bottom: 10, left: `${pct * 100}%`,
        transform: [{ translateX: -20 }], zIndex: 5,
      }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: primary, letterSpacing: 1, paddingHorizontal: 5, paddingVertical: 1 }}>
          {msToTs(posMs)}
        </Text>
      </View>
    </View>
  );
}
