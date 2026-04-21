import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { ClockIcon } from '@/components/icons';
import { InlineScrub } from './InlineScrub';
import { formatDuration } from '@/lib/data';
import type { Note } from '@/lib/data';

interface Props {
  note: Note;
  active: boolean;
  playing: boolean;
  expanded: boolean;
  posMs: number;
  onPress: () => void;
  onOpen: () => void;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
}

const MAX_DURATION = 300;

export function GroupedRow({ note, active, playing, expanded, posMs, onPress, onOpen, onTogglePlay, onSeek }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';

  const pct = Math.min(1, note.durationSec / MAX_DURATION);
  const playedPct = active ? (posMs / note.durationMs) * pct : 0;

  return (
    <View style={{
      backgroundColor: active ? surface : 'transparent',
      borderBottomWidth: 1, borderBottomColor: borderDim,
      borderLeftWidth: 2, borderLeftColor: active ? primary : 'transparent',
    }}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          paddingHorizontal: 20, paddingVertical: 12,
          flexDirection: 'row', alignItems: 'center', gap: 16,
          backgroundColor: pressed && !active ? surface : 'transparent',
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, width: 60 }}>
          <ClockIcon size={9} color={textDim} />
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, letterSpacing: 0.5 }}>
            {note.time}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Text
            numberOfLines={1}
            style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 15, lineHeight: 21, color: textColor }}
          >
            {note.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, height: 2, backgroundColor: borderDim }}>
              <View style={{
                position: 'absolute', left: 0, top: 0, bottom: 0,
                width: `${pct * 100}%`,
                backgroundColor: active ? border : textDim,
              }} />
              {active && (
                <View style={{
                  position: 'absolute', left: 0, top: 0, bottom: 0,
                  width: `${playedPct * 100}%`,
                  backgroundColor: primary,
                }} />
              )}
            </View>
            {active ? (
              <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: primary, letterSpacing: 2 }}>
                {playing ? '▶ PLAYING' : '■ PAUSED'}
              </Text>
            ) : (
              <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textColor, fontWeight: '500' }}>
                {formatDuration(note.durationSec)}
              </Text>
            )}
          </View>
        </View>
      </Pressable>
      {expanded && (
        <InlineScrub
          note={note} playing={playing} posMs={posMs}
          onTogglePlay={onTogglePlay} onSeek={onSeek} onOpen={onOpen}
        />
      )}
    </View>
  );
}
