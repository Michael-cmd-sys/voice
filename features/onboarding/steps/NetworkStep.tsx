import React, { startTransition, useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { useNetworkPulse } from '@/hooks/use-press-animation';
import { checkConnectivity } from '@/lib/download-manager';

type Status = 'checking' | 'online' | 'offline';

interface Props {
  onNext: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  surface: string;
  border: string;
}

export function NetworkStep({ onNext, primary, textColor, textDim, muted, surface, border }: Props) {
  const [status, setStatus] = useState<Status>('checking');
  const { pulseStyle, ringStyle, startPulse, stopPulse } = useNetworkPulse();
  const statusColor = status === 'online' ? '#4ADE80' : status === 'offline' ? '#FF6B6B' : primary;

  const check = useCallback(async () => {
    startTransition(() => setStatus('checking'));
    startPulse();
    const online = await checkConnectivity();
    stopPulse();
    startTransition(() => setStatus(online ? 'online' : 'offline'));
    if (online) setTimeout(onNext, 1000);
  }, [onNext, startPulse, stopPulse]);

  useEffect(() => {
    check();
  }, []);

  const SIGNAL_BARS = [
    { height: 8, delay: 0 },
    { height: 14, delay: 60 },
    { height: 20, delay: 120 },
    { height: 26, delay: 180 },
  ];

  return (
    <View
      style={{
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: 60,
        paddingBottom: 60,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flex: 1, justifyContent: 'center', gap: 48 }}>
        {/* Signal icon */}
        <Animated.View entering={FadeInDown.delay(0).springify()} style={{ alignItems: 'center' }}>
          <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
            {/* Outer pulse ring */}
            {status === 'checking' && (
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    width: 128,
                    height: 128,
                    borderRadius: 64,
                    borderWidth: 1,
                    borderColor: primary,
                  },
                  pulseStyle,
                ]}
              />
            )}
            {/* Inner ring */}
            <Animated.View
              style={[
                {
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  backgroundColor: `${statusColor}14`,
                  borderWidth: 1,
                  borderColor: `${statusColor}55`,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                ringStyle,
              ]}
            >
              {/* Signal bars */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
                {SIGNAL_BARS.map((bar, i) => {
                  const isActive =
                    status === 'online' ||
                    (status === 'checking' && true) ||
                    (status === 'offline' && i === 0);
                  return (
                    <View
                      key={`sig-${i}`}
                      style={{
                        width: 5,
                        height: bar.height,
                        borderRadius: 2,
                        backgroundColor: isActive
                          ? status === 'offline'
                            ? i === 0
                              ? '#FF6B6B'
                              : `${border}`
                            : statusColor
                          : border,
                        opacity:
                          status === 'offline' && i > 0
                            ? 0.2
                            : status === 'checking'
                            ? 0.4 + i * 0.15
                            : 1,
                      }}
                    />
                  );
                })}
              </View>
            </Animated.View>
          </View>
        </Animated.View>

        {/* Text block */}
        <Animated.View entering={FadeInDown.delay(100).springify()} style={{ gap: 12 }}>
          <Text
            style={{
              fontFamily: 'SpaceGrotesk-SemiBold',
              fontSize: 28,
              color: textColor,
              letterSpacing: -0.5,
            }}
          >
            Internet required
          </Text>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 12,
              color: textDim,
              lineHeight: 20,
            }}
          >
            Your transcription model is downloaded once over the internet. After that, voice runs completely offline — no account, no cloud, no data sharing.
          </Text>
        </Animated.View>

        {/* Status row */}
        <Animated.View entering={FadeInDown.delay(180).springify()} style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 14,
              paddingHorizontal: 16,
              backgroundColor: surface,
              borderWidth: 1,
              borderColor: `${statusColor}33`,
              borderLeftWidth: 3,
              borderLeftColor: statusColor,
            }}
          >
            {status === 'checking' ? (
              <Animated.View
                style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: statusColor }, pulseStyle]}
              />
            ) : (
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: statusColor }} />
            )}
            <Text
              style={{
                fontFamily: 'JetBrainsMono-Regular',
                fontSize: 12,
                color: statusColor,
                letterSpacing: 2,
                flex: 1,
              }}
            >
              {status === 'checking'
                ? 'CHECKING CONNECTION...'
                : status === 'online'
                ? 'CONNECTED — PROCEEDING'
                : 'NO INTERNET CONNECTION'}
            </Text>
          </View>

          {status === 'offline' && (
            <Animated.Text
              entering={FadeIn.duration(300)}
              style={{
                fontFamily: 'JetBrainsMono-Regular',
                fontSize: 12,
                color: muted,
                lineHeight: 17,
              }}
            >
              Connect to Wi-Fi or enable cellular data, then tap "Check again".
            </Animated.Text>
          )}
        </Animated.View>
      </View>

      {status === 'offline' && (
        <Animated.View entering={FadeInDown.springify()}>
          <Pressable
            onPress={check}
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
              CHECK AGAIN →
            </Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}
