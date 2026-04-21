import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { ClockIcon } from '@/components/icons';
import { InlineScrub } from './InlineScrub';
import { PlayIcon, PauseIcon } from '@/components/icons';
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

function SpeakerBars({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1.5, alignItems: 'center', height: 10 }}>
      {[0, 1, 2].map(i => (
        <View key={`bar-${i}`} style={{ width: 2, height: '100%', backgroundColor: color, borderRadius: 1 }} />
      ))}
    </View>
  );
}

export function PlainRow({ note, active, playing, expanded, posMs, onPress, onOpen, onTogglePlay, onSeek }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';

  return (
    <View style={{
      backgroundColor: active ? surface : 'transparent',
      borderBottomWidth: 1, borderBottomColor: borderDim,
      borderLeftWidth: 2, borderLeftColor: active ? primary : 'transparent',
    }}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          paddingHorizontal: 20, paddingVertical: 18,
          backgroundColor: pressed && !active ? surface : 'transparent',
        })}
      >
        <Text style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 16, lineHeight: 23, color: textColor, marginBottom: 6 }}>
          {note.title}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {active ? (
              <>
                {playing ? <SpeakerBars color={primary} /> : <View style={{ width: 6, height: 6, backgroundColor: primary }} />}
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: primary, letterSpacing: 2 }}>
                  {playing ? 'NOW PLAYING' : 'PAUSED'}
                </Text>
              </>
            ) : (
              <>
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: border, letterSpacing: 1.5 }}>LEN</Text>
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textColor, fontWeight: '500' }}>
                  {formatDuration(note.durationSec)}
                </Text>
              </>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <ClockIcon size={9} color={muted} />
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: muted }}>{note.time}</Text>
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
