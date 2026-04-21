import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { usePressAnimation } from '@/hooks/use-press-animation';
import { useCSSVariable } from 'uniwind';
import { ClockIcon } from '@/components/icons';
import { ActiveFingerprint } from './ActiveFingerprint';
import { InlineScrub } from './InlineScrub';
import { formatDuration } from '@/lib/data';
import type { Note } from '@/lib/data';

interface Props {
  note: Note;
  active: boolean;
  playing: boolean;
  expanded: boolean;
  posMs: number;
  index?: number;
  onPress: () => void;
  onOpen: () => void;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
}

export function FingerprintRow({ note, active, playing, expanded, posMs, index = 0, onPress, onOpen, onTogglePlay, onSeek }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const progress = note.durationMs > 0 ? posMs / note.durationMs : 0;

  const { animatedStyle: rowStyle, onPressIn, onPressOut } = usePressAnimation(0.985, 20, 400);

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).springify()}
      style={[{
        backgroundColor: active ? surface : 'transparent',
        borderBottomWidth: 1, borderBottomColor: borderDim,
        borderLeftWidth: 2, borderLeftColor: active ? primary : 'transparent',
      }, rowStyle]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => ({
          paddingHorizontal: 20, paddingVertical: 16,
          flexDirection: 'row', alignItems: 'center', gap: 16,
          backgroundColor: pressed && !active ? surface : 'transparent',
        })}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Text
            numberOfLines={1}
            style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 15, lineHeight: 20, color: textColor }}
          >
            {note.title}
          </Text>
          <ActiveFingerprint bars={note.fingerprint} active={active} playing={playing} progress={progress} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {active ? (
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: primary, letterSpacing: 2 }}>
                  {playing ? '▶ NOW PLAYING' : '■ PAUSED'}
                </Text>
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
              <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted }}>{note.time}</Text>
            </View>
          </View>
        </View>
      </Pressable>
      {expanded && (
        <InlineScrub
          note={note} playing={playing} posMs={posMs}
          onTogglePlay={onTogglePlay} onSeek={onSeek} onOpen={onOpen}
        />
      )}
    </Animated.View>
  );
}
