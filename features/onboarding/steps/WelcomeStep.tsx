import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useGlowPulse } from '@/hooks/use-press-animation';

interface Props {
  onNext: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  bg: string;
}

export function WelcomeStep({ onNext, primary, textColor, textDim, muted, bg }: Props) {
  const glowStyle = useGlowPulse();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 32, paddingTop: 80, paddingBottom: 60 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 32 }}>
        {/* Icon + glow */}
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: 180,
                height: 180,
                borderRadius: 90,
                backgroundColor: primary,
              },
              glowStyle,
            ]}
          />
          <View
            style={{
              width: 128,
              height: 128,
              borderRadius: 28,
              overflow: 'hidden',
              backgroundColor: bg,
            }}
          >
            <Image
              source={require('@/assets/images/icon.png')}
              style={{ width: 128, height: 128 }}
              resizeMode="cover"
            />
          </View>
        </View>

        <Animated.View entering={FadeInDown.delay(300).springify()} style={{ alignItems: 'center', gap: 12 }}>
          <Text
            style={{
              fontFamily: 'SpaceGrotesk-SemiBold',
              fontSize: 48,
              color: textColor,
              letterSpacing: -1.5,
            }}
          >
            voice
          </Text>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 13,
              color: muted,
              letterSpacing: 0.5,
              textAlign: 'center',
            }}
          >
            Think aloud. Everything remembered.
          </Text>
        </Animated.View>
      </View>

      <Animated.View entering={FadeInDown.delay(500).springify()} style={{ width: '100%' }}>
        <Pressable
          onPress={onNext}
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
            GET STARTED →
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
