import { useLocalSearchParams } from 'expo-router';
import { PlaybackScreen } from '@/features/playback/PlaybackScreen';
import { NOTES } from '@/lib/data';
import { View, Text } from 'react-native';

export default function PlaybackRoute() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const note = NOTES.find(n => n.id === noteId);
  if (!note) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <Text className="text-muted font-mono text-sm tracking-widest">NOTE NOT FOUND</Text>
      </View>
    );
  }
  return <PlaybackScreen note={note} />;
}
