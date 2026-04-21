import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaListener } from 'react-native-safe-area-context';
import { Uniwind } from 'uniwind';
import { Provider as JotaiProvider, useAtomValue } from 'jotai';
import { AudioProvider } from '@/context/AudioContext';
import { RecordingProvider } from '@/context/RecordingContext';
import { accentAtom } from '@/lib/atoms';

function ThemeRestorer() {
  const accent = useAtomValue(accentAtom);
  Uniwind.setTheme(accent === 'blue' ? 'dark' : accent);
  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
        <JotaiProvider>
        <ThemeRestorer />
        <AudioProvider>
        <RecordingProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#000000' },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="capture" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="playback" />
            <Stack.Screen name="settings" />
          </Stack>
          <StatusBar style="light" />
        </RecordingProvider>
        </AudioProvider>
        </JotaiProvider>
      </SafeAreaListener>
    </SafeAreaProvider>
  );
}
