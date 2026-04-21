import React, { startTransition, useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { usePressAnimation, useRecordingPulse } from '@/hooks/use-press-animation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCSSVariable } from 'uniwind';
import { CloseIcon, PauseIcon, PlayIcon, MarkerIcon } from '@/components/icons';
import { TranscribingScreen } from './TranscribingScreen';
import { useRecording } from '@/context/RecordingContext';

type Phase = 'requesting' | 'recording' | 'transcribing';

// Map dBFS (-160..0) to 0-100 bar height percentage
function dbToHeight(db: number): number {
  const clamped = Math.max(-60, Math.min(0, db));
  return ((clamped + 60) / 60) * 100;
}

export function CaptureScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const rec = useRecording();

  const [phase, setPhase] = useState<Phase>('requesting');
  const [anc, setAnc] = useState(true);
  const [markerCount, setMarkerCount] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(24).fill(5));

  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';

  const { pulseStyle, startPulse, stopPulse } = useRecordingPulse();
  const { animatedStyle: stopStyle, onPressIn: stopPressIn, onPressOut: stopPressOut } = usePressAnimation(0.9, 15, 400);
  const { animatedStyle: pauseStyle, onPressIn: pausePressIn, onPressOut: pausePressOut } = usePressAnimation(0.9, 15, 400);
  const { animatedStyle: markerStyle, onPressIn: markerPressIn, onPressOut: markerPressOut } = usePressAnimation(0.9, 15, 400);

  // Request permission + start on mount
  useEffect(() => {
    (async () => {
      const granted = await rec.requestPermission();
      if (!granted) { router.back(); return; }
      await rec.start();
      startTransition(() => setPhase('recording'));
    })();
    return () => {
      // stop recording if still active when screen unmounts (e.g. back nav)
      if (rec.isRecording) rec.stop();
    };
  }, []);

  useEffect(() => {
    if (rec.isRecording && !rec.isPaused) startPulse();
    else stopPulse();
    return stopPulse;
  }, [rec.isRecording, rec.isPaused, startPulse, stopPulse]);

  // Feed metering into waveform bars (80ms matches recorder interval)
  useEffect(() => {
    if (!rec.isRecording || rec.isPaused) return;
    startTransition(() => setBars(prev => {
      const next = prev.slice(1);
      const h = dbToHeight(rec.metering);
      const jitter = (Math.random() - 0.5) * 6;
      next.push(Math.max(4, Math.min(100, h + jitter)));
      return next;
    }));
  }, [rec.metering]);

  const fmt = (ms: number) => {
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${tenths}`;
  };

  const handleStop = async () => {
    await rec.stop();
    setPhase('transcribing');
  };

  const handleTogglePause = () => {
    if (rec.isPaused) rec.resume(); else rec.pause();
  };

  const handleTranscribeDone = () => {
    router.replace({ pathname: '/playback', params: { noteId: 'n1' } });
  };

  if (phase === 'transcribing') {
    return <TranscribingScreen onDone={handleTranscribeDone} />;
  }

  if (phase === 'requesting') {
    return (
      <View style={{ flex: 1, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 3 }}>
          REQUESTING MIC…
        </Text>
      </View>
    );
  }

  const noiseFloor = anc ? -48 : -32;
  const noiseQuality = anc ? 'CLEAN' : 'ROOM';
  const paused = rec.isPaused;

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {/* Top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14 }}>
        <Pressable
          onPress={() => { rec.stop(); router.back(); }}
          style={{ width: 36, height: 36, borderWidth: 1, borderColor: border, alignItems: 'center', justifyContent: 'center' }}
        >
          <CloseIcon size={16} color={textDim} />
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Animated.View style={[{
            width: 8, height: 8,
            backgroundColor: paused ? muted : primary,
            boxShadow: paused ? undefined : `0 0 8px ${primary}`,
          }, pulseStyle]} />
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: paused ? muted : textColor, letterSpacing: 2.5 }}>
            {paused ? 'PAUSED' : 'REC'}
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Center content */}
      <Animated.View entering={FadeInDown.delay(60).springify()} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        <Text style={{
          fontFamily: 'JetBrainsMono-Regular', fontSize: 44, color: textColor,
          letterSpacing: 0.8, fontVariant: ['tabular-nums'], marginBottom: 8,
        }}>
          {fmt(rec.durationMs)}
        </Text>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 3 }}>
          ELAPSED
        </Text>

        {/* Waveform — driven by real metering */}
        <View style={{ marginTop: 56, marginBottom: 40, width: '100%', height: 140, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
          {bars.map((h, i) => (
            <View
              key={`wave-${i}`}
              style={{
                width: 4,
                height: Math.max(4, (h / 100) * 140),
                backgroundColor: paused ? muted : primary,
                borderRadius: 2,
                boxShadow: paused ? undefined : `0 0 8px ${primary}8c`,
              }}
            />
          ))}
        </View>

        {/* Noise floor readout */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 1.5 }}>NOISE FLOOR</Text>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: textDim, letterSpacing: 0.5 }}>{noiseFloor} dB</Text>
          </View>
          <Text style={{ color: border }}>·</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 1.5 }}>INPUT</Text>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: anc ? primary : textDim, letterSpacing: 0.5 }}>{noiseQuality}</Text>
          </View>
          {markerCount > 0 && (
            <>
              <Text style={{ color: border }}>·</Text>
              <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted }}>MARKERS {markerCount}</Text>
            </>
          )}
        </View>

        {/* Level meter — driven by real metering */}
        <View style={{ marginTop: 18, width: 200, height: 2, backgroundColor: borderDim }}>
          <View style={{
            position: 'absolute', left: 0, top: 0, bottom: 0,
            width: `${Math.max(2, dbToHeight(rec.metering))}%`,
            backgroundColor: rec.metering > -12 ? '#FF6B6B' : primary,
          }} />
          <View style={{ position: 'absolute', top: -3, bottom: -3, width: 1, left: '60%', backgroundColor: border }} />
        </View>
      </Animated.View>

      {/* Bottom controls */}
      <Animated.View entering={FadeInUp.delay(100).springify()} style={{ paddingHorizontal: 20, paddingBottom: 32 + insets.bottom, alignItems: 'center', gap: 24 }}>
        {/* ANC/RAW toggle */}
        <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: border, padding: 2, backgroundColor: surface }}>
          {(['ANC', 'RAW'] as const).map(mode => {
            const on = (mode === 'ANC') === anc;
            return (
              <Pressable
                key={mode}
                onPress={() => setAnc(mode === 'ANC')}
                style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: on ? textColor : 'transparent' }}
              >
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: on ? '#000' : muted, letterSpacing: 2.5 }}>
                  {mode}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Main controls */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28 }}>
          <Animated.View style={markerStyle}>
            <Pressable
              onPress={() => { rec.addMarker(); setMarkerCount(c => c + 1); }}
              onPressIn={markerPressIn}
              onPressOut={markerPressOut}
              style={{ width: 56, height: 56, borderWidth: 1, borderColor: border, alignItems: 'center', justifyContent: 'center' }}
            >
              <MarkerIcon size={18} color={textDim} />
            </Pressable>
          </Animated.View>
          <Animated.View style={stopStyle}>
            <Pressable
              onPress={handleStop}
              onPressIn={stopPressIn}
              onPressOut={stopPressOut}
              style={{ width: 80, height: 80, borderWidth: 1, borderColor: border, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 24, height: 24, backgroundColor: textColor }} />
            </Pressable>
          </Animated.View>
          <Animated.View style={pauseStyle}>
            <Pressable
              onPress={handleTogglePause}
              onPressIn={pausePressIn}
              onPressOut={pausePressOut}
              style={{ width: 56, height: 56, borderWidth: 1, borderColor: border, alignItems: 'center', justifyContent: 'center' }}
            >
              {paused ? <PlayIcon size={18} color={textDim} /> : <PauseIcon size={18} color={textDim} />}
            </Pressable>
          </Animated.View>
        </View>

        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2.5 }}>
          TAP STOP TO TRANSCRIBE
        </Text>
      </Animated.View>
    </View>
  );
}
