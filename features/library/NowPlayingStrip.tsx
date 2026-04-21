import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { PlayIcon, PauseIcon, CloseIcon } from '@/components/icons';
import { MiniAnimatedWave } from './MiniAnimatedWave';
import type { Note } from '@/lib/data';

interface Props {
  note: Note;
  playing: boolean;
  posMs: number;
  onToggle: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export function NowPlayingStrip({ note, playing, posMs, onToggle, onExpand, onClose }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';
  const pct = note.durationMs > 0 ? posMs / note.durationMs : 0;

  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      style={{
        marginHorizontal: 12,
        backgroundColor: surface,
        borderWidth: 1, borderColor: border,
        borderLeftWidth: 2, borderLeftColor: primary,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 14 }}>
        <View style={{ width: 56, height: 22 }}>
          <MiniAnimatedWave bars={note.fingerprint.slice(0, 28)} height={22} playing={playing} color={primary} />
        </View>
        <Pressable style={{ flex: 1, minWidth: 0 }} onPress={onExpand}>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: primary, letterSpacing: 3, marginBottom: 2 }}>
            {playing ? 'NOW PLAYING' : 'PAUSED'}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 13, color: textColor, lineHeight: 16 }}
          >
            {note.title}
          </Text>
        </Pressable>
        <Pressable
          onPress={onToggle}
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
        <Pressable onPress={onClose} style={{ padding: 6 }}>
          <CloseIcon size={14} color={muted} />
        </Pressable>
      </View>
      <View style={{ height: 1, backgroundColor: border }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct * 100}%`, backgroundColor: primary }} />
      </View>
    </Animated.View>
  );
}
