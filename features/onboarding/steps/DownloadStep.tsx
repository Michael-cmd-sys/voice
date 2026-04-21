import React, { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { useProgressBar } from '@/hooks/use-press-animation';
import { useSetAtom } from 'jotai';
import { downloadModel, cancelDownload } from '@/lib/download-manager';
import { downloadedModelsAtom, downloadProgressAtom } from '@/lib/atoms';
import { ModelId, getModel } from '@/lib/models';

interface Props {
  modelId: ModelId;
  onDone: () => void;
  onCancel: () => void;
  primary: string;
  textColor: string;
  textDim: string;
  muted: string;
  border: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatEta(remainingBytes: number, speedBps: number): string {
  if (speedBps <= 0) return '---';
  const secs = remainingBytes / speedBps;
  if (secs < 60) return `~${Math.ceil(secs)}s`;
  if (secs < 3600) return `~${Math.ceil(secs / 60)} min`;
  return `~${(secs / 3600).toFixed(1)} hr`;
}

function isNetworkError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('connection') ||
    lower.includes('timeout') ||
    lower.includes('internet') ||
    lower.includes('abort')
  );
}

export function DownloadStep({ modelId, onDone, onCancel, primary, textColor, textDim, muted, border }: Props) {
  const model = getModel(modelId);
  const setDownloaded = useSetAtom(downloadedModelsAtom);
  const setProgress = useSetAtom(downloadProgressAtom);

  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(model.sizeBytes);
  const [speedBps, setSpeedBps] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState(false);

  const lastBytesRef = useRef(0);
  const lastTimeRef = useRef(0);

  const { barStyle, resetBar: resetProgressBar, tickBar: tickProgressBar, completeBar: completeProgressBar } = useProgressBar();
  const cancelled = useRef(false);

  const startDownload = useCallback(() => {
    cancelled.current = false;
    startTransition(() => {
      setError(null);
      setNetworkError(false);
      setDownloadedBytes(0);
      setSpeedBps(0);
    });
    lastBytesRef.current = 0;
    lastTimeRef.current = Date.now();
    resetProgressBar();

    downloadModel(modelId, (downloaded, total) => {
      if (cancelled.current) return;

      const now = Date.now();
      const elapsed = (now - lastTimeRef.current) / 1000;
      if (elapsed > 0.5) {
        const delta = downloaded - lastBytesRef.current;
        setSpeedBps(delta / elapsed);
        lastBytesRef.current = downloaded;
        lastTimeRef.current = now;
      }

      const fraction = total > 0 ? downloaded / total : 0;
      setDownloadedBytes(downloaded);
      setTotalBytes(total);
      setProgress((prev) => ({ ...prev, [modelId]: fraction }));
      tickProgressBar(fraction);
    })
      .then((path) => {
        if (cancelled.current) return;
        setProgress((prev) => {
          const n = { ...prev };
          delete n[modelId];
          return n;
        });
        setDownloaded((prev) => ({
          ...prev,
          [modelId]: { path, sizeBytes: totalBytes, downloadedAt: Date.now() },
        }));
        completeProgressBar();
        setTimeout(onDone, 500);
      })
      .catch((e) => {
        if (cancelled.current) return;
        const msg = String(e);
        setNetworkError(isNetworkError(msg));
        setError(msg);
      });
  }, [modelId, resetProgressBar, tickProgressBar, completeProgressBar]);

  useEffect(() => {
    startDownload();
    return () => { cancelled.current = true; };
  }, [modelId]);

  const handleCancel = async () => {
    cancelled.current = true;
    setProgress((prev) => {
      const n = { ...prev };
      delete n[modelId];
      return n;
    });
    await cancelDownload(modelId);
    onCancel();
  };

  const handleRetry = () => {
    startDownload();
  };

  const pct = totalBytes > 0 ? Math.round((downloadedBytes / totalBytes) * 100) : 0;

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
      <View style={{ flex: 1, justifyContent: 'center', gap: 40 }}>
        <Animated.View entering={FadeInDown.delay(0).springify()} style={{ gap: 8 }}>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 11,
              color: muted,
              letterSpacing: 2.5,
            }}
          >
            DOWNLOADING
          </Text>
          <Text
            style={{
              fontFamily: 'SpaceGrotesk-SemiBold',
              fontSize: 28,
              color: textColor,
              letterSpacing: -0.5,
            }}
          >
            {model.displayName}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).springify()} style={{ gap: 16 }}>
          {/* Progress bar */}
          <View style={{ height: 3, backgroundColor: border }}>
            <Animated.View
              style={[
                { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: primary },
                barStyle,
              ]}
            />
          </View>

          {/* Stats row */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text
              style={{
                fontFamily: 'JetBrainsMono-Regular',
                fontSize: 24,
                color: textColor,
                fontVariant: ['tabular-nums'],
              }}
            >
              {pct.toString().padStart(3, '\u2007')}%
            </Text>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 12,
                  color: textDim,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatBytes(downloadedBytes)} / {formatBytes(totalBytes)}
              </Text>
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 11,
                  color: muted,
                }}
              >
                {formatEta(totalBytes - downloadedBytes, speedBps)}
              </Text>
            </View>
          </View>
        </Animated.View>

        {error && (
          <Animated.View entering={FadeIn.duration(300)} style={{ gap: 16 }}>
            <View
              style={{
                padding: 16,
                borderWidth: 1,
                borderLeftWidth: 3,
                borderColor: networkError ? '#FF6B6B33' : `${border}`,
                borderLeftColor: networkError ? '#FF6B6B' : '#FF6B6B',
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 12,
                  color: '#FF6B6B',
                  letterSpacing: 1.5,
                }}
              >
                {networkError ? 'NO INTERNET CONNECTION' : 'DOWNLOAD FAILED'}
              </Text>
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 12,
                  color: muted,
                  lineHeight: 17,
                }}
              >
                {networkError
                  ? 'Check your Wi-Fi or cellular connection and try again.'
                  : error}
              </Text>
            </View>

            <Pressable
              onPress={handleRetry}
              style={{
                borderWidth: 1,
                borderColor: primary,
                paddingVertical: 14,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 13,
                  color: primary,
                  letterSpacing: 2.5,
                }}
              >
                RETRY →
              </Text>
            </Pressable>
          </Animated.View>
        )}
      </View>

      <Animated.View entering={FadeInDown.delay(200).springify()} style={{ alignItems: 'center' }}>
        <Pressable onPress={handleCancel}>
          <Text
            style={{
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 12,
              color: muted,
              letterSpacing: 1.5,
              textDecorationLine: 'underline',
            }}
          >
            CANCEL
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
