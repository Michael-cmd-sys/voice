import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

interface Props {
  bars: number[];
  height: number;
  playing: boolean;
  color?: string;
}

export function MiniAnimatedWave({ bars, height, playing, color = '#5E9CFF' }: Props) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setPhase(p => p + 1), 140);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5, height }}>
      {bars.slice(0, 28).map((h, i) => {
        const wobble = playing ? 0.55 + 0.45 * Math.sin((phase + i * 1.1) * 0.7) : 1;
        return (
          <View
            key={`mw-${i}`}
            style={{
              flex: 1,
              height: Math.max(2, (h * 0.85 * wobble / 100) * height),
              backgroundColor: color,
              borderRadius: 2,
            }}
          />
        );
      })}
    </View>
  );
}
