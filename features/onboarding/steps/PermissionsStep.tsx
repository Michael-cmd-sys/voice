import React, { useState } from 'react';
import { View, Text, Pressable, Linking } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { AudioModule } from 'expo-audio';

type PermState = 'idle' | 'granted' | 'denied';

interface Props {
  onNext: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  surface: string;
  border: string;
}

export function PermissionsStep({ onNext, primary, textColor, textDim, muted, surface, border }: Props) {
  const [state, setState] = useState<PermState>('idle');

  const requestPermission = async () => {
    const { granted } = await AudioModule.requestRecordingPermissionsAsync();
    setState(granted ? 'granted' : 'denied');
  };

  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 60, justifyContent: 'space-between' }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 32 }}>
        {/* Mic icon */}
        <Animated.View
          entering={FadeInDown.delay(0).springify()}
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: state === 'granted' ? `${primary}22` : `${primary}11`,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: state === 'granted' ? primary : border,
          }}
        >
          <Text style={{ fontSize: 36 }}>{state === 'granted' ? '✓' : '🎙'}</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).springify()} style={{ alignItems: 'center', gap: 12 }}>
          <Text
            style={{
              fontFamily: 'SpaceGrotesk-SemiBold',
              fontSize: 28,
              color: textColor,
              letterSpacing: -0.5,
              textAlign: 'center',
            }}
          >
            {state === 'granted' ? 'Microphone ready' : 'voice needs your microphone'}
          </Text>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 13,
              color: textDim,
              textAlign: 'center',
              lineHeight: 20,
              maxWidth: 280,
            }}
          >
            {state === 'denied'
              ? 'Microphone access was denied. Enable it in Settings to record notes.'
              : 'Used only to record your voice notes. Recording never leaves your device.'}
          </Text>
        </Animated.View>

        {state === 'denied' && (
          <Animated.View entering={FadeInUp.springify()}>
            <Pressable onPress={() => Linking.openSettings()}>
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 12,
                  color: primary,
                  letterSpacing: 1.5,
                  textDecorationLine: 'underline',
                }}
              >
                OPEN SETTINGS
              </Text>
            </Pressable>
          </Animated.View>
        )}
      </View>

      <Animated.View entering={FadeInDown.delay(200).springify()} style={{ gap: 12 }}>
        {state !== 'granted' && (
          <Pressable
            onPress={requestPermission}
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
              GRANT ACCESS
            </Text>
          </Pressable>
        )}
        {state === 'granted' && (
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
        )}
      </Animated.View>
    </View>
  );
}
