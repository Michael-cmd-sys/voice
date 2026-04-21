import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

interface Props {
  bars: number[];
  active: boolean;
  playing: boolean;
  progress: number;
}

export function ActiveFingerprint({ bars, active, playing, progress }: Props) {
  const [phase, setPhase] = useState(0);
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setPhase(p => p + 1), 120);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5, height: 24 }}>
      {bars.map((h, i) => {
        const barPct = i / bars.length;
        const played = active && barPct < progress;
        const wobble = playing ? 0.6 + 0.4 * Math.sin((phase + i * 1.2) * 0.6) : 1;
        const isCurrent = active && Math.abs(barPct - progress) < 1 / bars.length;
        const color = isCurrent ? primary : played ? textDim : border;
        return (
          <View
            key={`fp-${i}`}
            style={{
              width: 2,
              height: Math.max(2, (h * 0.9 * wobble / 100) * 24),
              backgroundColor: color,
              borderRadius: 2,
              boxShadow: isCurrent ? `0 0 4px ${primary}cc` : undefined,
            }}
          />
        );
      })}
    </View>
  );
}
