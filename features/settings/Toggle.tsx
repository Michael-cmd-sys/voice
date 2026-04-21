import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { useToggleThumb } from '@/hooks/use-press-animation';
import { useCSSVariable } from 'uniwind';

interface Props {
  label: string;
  sub?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}

export function Toggle({ label, sub, value, onChange, last = false }: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';

  const { thumbStyle, moveTo } = useToggleThumb(value ? 22 : 2);

  const handleToggle = () => {
    const next = !value;
    moveTo(next ? 22 : 2);
    onChange(next);
  };

  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 14, gap: 16,
      borderBottomWidth: last ? 0 : 1, borderBottomColor: borderDim,
    }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 15, color: textColor }}>{label}</Text>
        {sub && <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, marginTop: 2, letterSpacing: 0.5 }}>{sub}</Text>}
      </View>
      <Pressable
        onPress={handleToggle}
        style={{
          width: 44, height: 24,
          borderWidth: 1, borderColor: border,
          backgroundColor: value ? primary : surface,
          position: 'relative',
        }}
      >
        <Animated.View style={[{
          position: 'absolute', top: 2,
          width: 18, height: 18,
          backgroundColor: value ? '#000' : textDim,
        }, thumbStyle]} />
      </Pressable>
    </View>
  );
}
