import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { WHISPER_MODELS, ModelId } from '@/lib/models';
import { fetchModelSize } from '@/lib/download-manager';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

interface Props {
  selected: ModelId;
  onSelect: (id: ModelId) => void;
  onNext: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  surface: string;
  border: string;
  borderDim: string;
}

export function ModelPickStep({
  selected,
  onSelect,
  onNext,
  primary,
  textColor,
  textDim,
  muted,
  surface,
  border,
  borderDim,
}: Props) {
  const [actualSizes, setActualSizes] = useState<Partial<Record<ModelId, number>>>({});

  useEffect(() => {
    WHISPER_MODELS.forEach(async (model) => {
      try {
        const size = await fetchModelSize(model.id);
        setActualSizes((prev) => ({ ...prev, [model.id]: size }));
      } catch {}
    });
  }, []);

  return (
    <View style={{ flex: 1, paddingBottom: 60 }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 60, paddingBottom: 24, gap: 8 }}>
        <Animated.Text
          entering={FadeInDown.delay(0).springify()}
          style={{
            fontFamily: 'SpaceGrotesk-SemiBold',
            fontSize: 28,
            color: textColor,
            letterSpacing: -0.5,
          }}
        >
          Choose your model
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.delay(60).springify()}
          style={{
            fontFamily: 'JetBrainsMono-Regular',
            fontSize: 12,
            color: textDim,
          }}
        >
          Downloaded once, runs forever offline.
        </Animated.Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 24, gap: 6, paddingBottom: 24 }}
      >
        {WHISPER_MODELS.map((model, i) => {
          const isSelected = selected === model.id;
          const resolvedBytes = actualSizes[model.id] ?? model.sizeBytes;
          const sizeLabel = formatBytes(resolvedBytes);
          const sizeReady = model.id in actualSizes;

          return (
            <Animated.View key={model.id} entering={FadeInDown.delay(i * 80 + 120).springify()}>
              <Pressable
                onPress={() => onSelect(model.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  padding: 16,
                  backgroundColor: isSelected ? surface : 'transparent',
                  borderWidth: 1,
                  borderLeftWidth: isSelected ? 3 : 1,
                  borderColor: isSelected ? primary : border,
                  gap: 12,
                }}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text
                      style={{
                        fontFamily: 'IBMPlexMono-Regular',
                        fontSize: 14,
                        color: isSelected ? textColor : textDim,
                      }}
                    >
                      {model.displayName}
                    </Text>
                    {model.recommended && (
                      <View
                        style={{
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          backgroundColor: `${primary}22`,
                          borderWidth: 1,
                          borderColor: `${primary}44`,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'JetBrainsMono-Regular',
                            fontSize: 11,
                            color: primary,
                            letterSpacing: 1.5,
                          }}
                        >
                          RECOMMENDED
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={{
                      fontFamily: 'JetBrainsMono-Regular',
                      fontSize: 12,
                      color: muted,
                      lineHeight: 16,
                    }}
                  >
                    {model.description}
                  </Text>
                </View>

                {/* Size — shows fallback then snaps to real value */}
                <Animated.Text
                  key={sizeReady ? 'real' : 'fallback'}
                  entering={sizeReady ? FadeIn.duration(250) : undefined}
                  style={{
                    fontFamily: 'JetBrainsMono-Regular',
                    fontSize: 11,
                    color: sizeReady ? textDim : muted,
                    letterSpacing: 0.5,
                    marginTop: 2,
                  }}
                >
                  {sizeLabel}
                </Animated.Text>
              </Pressable>
            </Animated.View>
          );
        })}

        <Animated.Text
          entering={FadeInDown.delay(560).springify()}
          style={{
            fontFamily: 'JetBrainsMono-Regular',
            fontSize: 11,
            color: muted,
            textAlign: 'center',
            marginTop: 8,
          }}
        >
          You can add more models later in Settings.
        </Animated.Text>
      </ScrollView>

      <View style={{ paddingHorizontal: 24 }}>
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
            DOWNLOAD →
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
