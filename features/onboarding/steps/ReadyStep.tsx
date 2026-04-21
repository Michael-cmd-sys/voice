import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useEntryScale } from '@/hooks/use-press-animation';
import { getModel, ModelId } from '@/lib/models';

interface Props {
  modelId: ModelId;
  onEnter: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
}

export function ReadyStep({ modelId, onEnter, primary, textColor, textDim, muted }: Props) {
  const model = getModel(modelId);
  const checkStyle = useEntryScale();

  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 60, justifyContent: 'space-between' }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 32 }}>
        <Animated.View
          style={[
            {
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: `${primary}22`,
              borderWidth: 1,
              borderColor: primary,
              alignItems: 'center',
              justifyContent: 'center',
            },
            checkStyle,
          ]}
        >
          <Text style={{ fontSize: 40, color: primary }}>✓</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()} style={{ alignItems: 'center', gap: 12 }}>
          <Text
            style={{
              fontFamily: 'SpaceGrotesk-SemiBold',
              fontSize: 32,
              color: textColor,
              letterSpacing: -0.8,
              textAlign: 'center',
            }}
          >
            You're ready to record
          </Text>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 12,
              color: textDim,
              textAlign: 'center',
              lineHeight: 18,
            }}
          >
            {model.displayName} · {model.sizeLabel}
          </Text>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 12,
              color: muted,
              textAlign: 'center',
              lineHeight: 18,
              marginTop: 4,
              maxWidth: 260,
            }}
          >
            Transcription runs entirely on this device. No account required.
          </Text>
        </Animated.View>
      </View>

      <Animated.View entering={FadeInDown.delay(350).springify()}>
        <Pressable
          onPress={onEnter}
          style={{
            backgroundColor: primary,
            paddingVertical: 16,
            alignItems: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 13,
              color: '#000000',
              letterSpacing: 2.5,
            }}
          >
            OPEN VOICE →
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
