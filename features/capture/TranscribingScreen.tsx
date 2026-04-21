import React, { useEffect, useReducer } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

interface Props {
  onDone: () => void;
}

type TxState = { dots: number; progress: number };
type TxAction = { type: 'tick_dots' } | { type: 'tick_progress' };

function txReducer(s: TxState, a: TxAction): TxState {
  if (a.type === 'tick_dots') return { ...s, dots: (s.dots + 1) % 4 };
  return { ...s, progress: Math.min(1, s.progress + 0.03) };
}

export function TranscribingScreen({ onDone }: Props) {
  const [{ dots, progress }, dispatch] = useReducer(txReducer, { dots: 0, progress: 0 });
  const lineHeight = useSharedValue(140);

  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';

  const lineStyle = useAnimatedStyle(() => ({
    height: lineHeight.value,
  }));

  useEffect(() => {
    const t1 = setTimeout(() => {
      lineHeight.value = withTiming(40, { duration: 700, easing: Easing.bezier(0.2, 0.9, 0.3, 1) });
    }, 200);
    const t2 = setTimeout(() => {
      lineHeight.value = withTiming(4, { duration: 700, easing: Easing.bezier(0.2, 0.9, 0.3, 1) });
    }, 1000);
    const t3 = setTimeout(() => onDone(), 2800);
    const dotsId = setInterval(() => dispatch({ type: 'tick_dots' }), 400);
    const progressId = setInterval(() => dispatch({ type: 'tick_progress' }), 60);
    return () => {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      clearInterval(dotsId); clearInterval(progressId);
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <Animated.View
        style={[{
          width: 2,
          backgroundColor: primary,
          marginBottom: 48,
          boxShadow: `0 0 24px ${primary}e6`,
        }, lineStyle]}
      />
      <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, letterSpacing: 4, marginBottom: 12 }}>
        TRANSCRIBING{'.'.repeat(dots)}
      </Text>
      <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2.5 }}>
        WHISPER BASE · ON-DEVICE
      </Text>
      <View style={{ marginTop: 40, width: 180, height: 1, backgroundColor: border }}>
        <View style={{
          position: 'absolute', left: 0, top: 0, bottom: 0,
          width: `${progress * 100}%`,
          backgroundColor: primary,
          boxShadow: `0 0 8px ${primary}b3`,
        }} />
      </View>
    </View>
  );
}
