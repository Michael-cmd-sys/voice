import { createMMKV } from "react-native-mmkv";
import { reloadWidget } from "@/modules/widget-reload";

// Shared MMKV storage visible to the iOS widget via App Group
// On Android, MMKV stores in the app's private storage; widget reads
// from SharedPreferences with the same key names via the provider class.
const widgetStorage = createMMKV({ id: "widget-data" });

export function updateWidgetLatestNote(note: {
  title: string;
  duration: string;
  dateLabel: string;
}) {
  try {
    widgetStorage.set("latestNoteTitle", note.title);
    widgetStorage.set("latestNoteDuration", note.duration);
    widgetStorage.set("latestNoteDateLabel", note.dateLabel);
    // Trigger WidgetKit reload (iOS) or broadcast UPDATE (Android)
    reloadWidget();
  } catch {}
}
