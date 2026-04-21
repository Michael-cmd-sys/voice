import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { ChevronIcon } from '@/components/icons';

interface Props {
  label: string;
  detail?: React.ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  last?: boolean;
}

export function Row({ label, detail, onPress, chevron = true, last = false }: Props) {
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';

  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 }}>
      <Text style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 15, color: textColor }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {typeof detail === 'string'
          ? <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim }}>{detail}</Text>
          : detail
        }
        {chevron && onPress && <ChevronIcon size={12} color={muted} />}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          borderBottomWidth: last ? 0 : 1, borderBottomColor: borderDim,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={{ borderBottomWidth: last ? 0 : 1, borderBottomColor: borderDim }}>{content}</View>;
}
