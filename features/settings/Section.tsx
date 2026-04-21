import React from 'react';
import { View, Text } from 'react-native';
import { useCSSVariable } from 'uniwind';

interface Props {
  label: string;
  children: React.ReactNode;
}

export function Section({ label, children }: Props) {
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';

  return (
    <View style={{ marginTop: 28 }}>
      <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 3, paddingHorizontal: 20, paddingBottom: 10, textTransform: 'uppercase' }}>
        {label}
      </Text>
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: border }}>
        {children}
      </View>
    </View>
  );
}
