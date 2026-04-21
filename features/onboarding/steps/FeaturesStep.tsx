import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

const FEATURES = [
  {
    icon: '⏺',
    title: 'Record anywhere',
    sub: 'Background recording. Screen off, app in pocket.',
  },
  {
    icon: '⬛',
    title: 'Fully private',
    sub: 'Whisper runs 100% on-device. Nothing leaves your phone.',
  },
  {
    icon: '✏️',
    title: 'Edit transcripts',
    sub: 'Tap any word to correct it. Low-confidence words highlighted.',
  },
];

interface Props {
  onNext: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  surface: string;
  border: string;
  borderDim: string;
}

export function FeaturesStep({ onNext, primary, textColor, textDim, muted, surface, border, borderDim }: Props) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 60, justifyContent: 'space-between' }}>
      <View style={{ gap: 40 }}>
        <Animated.Text
          entering={FadeInDown.delay(0).springify()}
          style={{
            fontFamily: 'SpaceGrotesk-SemiBold',
            fontSize: 32,
            color: textColor,
            letterSpacing: -0.8,
          }}
        >
          What voice does
        </Animated.Text>

        <View style={{ gap: 2 }}>
          {FEATURES.map((f, i) => (
            <Animated.View
              key={f.title}
              entering={FadeInDown.delay(i * 100 + 80).springify()}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 16,
                paddingVertical: 20,
                paddingHorizontal: 20,
                backgroundColor: surface,
                borderBottomWidth: 1,
                borderBottomColor: borderDim,
              }}
            >
              <Text style={{ fontSize: 20, marginTop: 1 }}>{f.icon}</Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    fontFamily: 'IBMPlexMono-Regular',
                    fontSize: 15,
                    color: textColor,
                  }}
                >
                  {f.title}
                </Text>
                <Text
                  style={{
                    fontFamily: 'JetBrainsMono-Regular',
                    fontSize: 12,
                    color: textDim,
                    lineHeight: 18,
                  }}
                >
                  {f.sub}
                </Text>
              </View>
            </Animated.View>
          ))}
        </View>
      </View>

      <Animated.View entering={FadeInDown.delay(420).springify()}>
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
            CONTINUE →
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
