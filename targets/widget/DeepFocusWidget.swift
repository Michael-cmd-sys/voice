import WidgetKit
import SwiftUI
import AppIntents

// MARK: - Shared data read from App Group UserDefaults

struct LatestNote {
    let title: String
    let duration: String // e.g. "12:34"
    let dateLabel: String
}

func readLatestNote() -> LatestNote? {
    let defaults = UserDefaults(suiteName: "group.com.deepfocus.voice")
    guard
        let title = defaults?.string(forKey: "latestNoteTitle"),
        !title.isEmpty
    else { return nil }
    let duration = defaults?.string(forKey: "latestNoteDuration") ?? ""
    let dateLabel = defaults?.string(forKey: "latestNoteDateLabel") ?? ""
    return LatestNote(title: title, duration: duration, dateLabel: dateLabel)
}

// MARK: - Timeline Entry

struct DeepFocusEntry: TimelineEntry {
    let date: Date
    let latestNote: LatestNote?
}

// MARK: - Provider

struct DeepFocusProvider: TimelineProvider {
    func placeholder(in context: Context) -> DeepFocusEntry {
        DeepFocusEntry(date: .now, latestNote: LatestNote(title: "Morning thoughts", duration: "08:42", dateLabel: "Today"))
    }

    func getSnapshot(in context: Context, completion: @escaping (DeepFocusEntry) -> Void) {
        completion(DeepFocusEntry(date: .now, latestNote: readLatestNote()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DeepFocusEntry>) -> Void) {
        let entry = DeepFocusEntry(date: .now, latestNote: readLatestNote())
        // Refresh when the app writes new data (every 15 min as fallback)
        let next = Calendar.current.date(byAdding: .minute, value: 15, to: .now)!
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

// MARK: - Small Widget View

struct SmallWidgetView: View {
    let entry: DeepFocusEntry

    var body: some View {
        ZStack {
            Color("background")
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Circle()
                        .fill(Color("primary"))
                        .frame(width: 6, height: 6)
                    Text("DEEP FOCUS")
                        .font(.system(.caption2, design: .monospaced).weight(.medium))
                        .foregroundStyle(Color("muted"))
                        .kerning(2)
                }
                Spacer()
                // Record button
                Link(destination: URL(string: "voice://capture")!) {
                    HStack(spacing: 8) {
                        Image(systemName: "mic.fill")
                            .font(.system(size: 18, weight: .light))
                            .foregroundStyle(Color("background"))
                        Text("RECORD")
                            .font(.system(.caption, design: .monospaced).weight(.medium))
                            .foregroundStyle(Color("background"))
                            .kerning(2)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(Color("primary"))
                }
                if let note = entry.latestNote {
                    Text(note.title)
                        .font(.system(.caption2, design: .monospaced))
                        .foregroundStyle(Color("text"))
                        .lineLimit(1)
                    Text(note.duration)
                        .font(.system(.caption2, design: .monospaced))
                        .foregroundStyle(Color("muted"))
                        .kerning(1)
                }
            }
            .padding(14)
        }
    }
}

// MARK: - Medium Widget View

struct MediumWidgetView: View {
    let entry: DeepFocusEntry

    var body: some View {
        ZStack {
            Color("background")
            HStack(spacing: 0) {
                // Left: record action
                Link(destination: URL(string: "voice://capture")!) {
                    VStack(spacing: 10) {
                        ZStack {
                            Circle()
                                .stroke(Color("primary").opacity(0.3), lineWidth: 1)
                                .frame(width: 52, height: 52)
                            Image(systemName: "mic.fill")
                                .font(.system(size: 22, weight: .light))
                                .foregroundStyle(Color("primary"))
                        }
                        Text("NEW NOTE")
                            .font(.system(.caption2, design: .monospaced).weight(.medium))
                            .foregroundStyle(Color("muted"))
                            .kerning(2.5)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color("surface"))
                }
                // Divider
                Rectangle()
                    .fill(Color("muted").opacity(0.2))
                    .frame(width: 1)
                // Right: latest note
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 5) {
                        Circle()
                            .fill(Color("primary"))
                            .frame(width: 5, height: 5)
                        Text("LATEST")
                            .font(.system(.caption2, design: .monospaced))
                            .foregroundStyle(Color("muted"))
                            .kerning(2)
                    }
                    if let note = entry.latestNote {
                        Text(note.title)
                            .font(.system(size: 14, design: .monospaced).weight(.medium))
                            .foregroundStyle(Color("text"))
                            .lineLimit(2)
                        HStack(spacing: 8) {
                            Text(note.duration)
                                .font(.system(.caption2, design: .monospaced))
                                .foregroundStyle(Color("primary"))
                                .kerning(1)
                            Text(note.dateLabel.uppercased())
                                .font(.system(.caption2, design: .monospaced))
                                .foregroundStyle(Color("muted"))
                                .kerning(1)
                        }
                        Link(destination: URL(string: "voice://")!) {
                            Text("OPEN ›")
                                .font(.system(.caption2, design: .monospaced))
                                .foregroundStyle(Color("primary"))
                                .kerning(2)
                                .padding(.top, 4)
                        }
                    } else {
                        Text("No notes yet")
                            .font(.system(.caption2, design: .monospaced))
                            .foregroundStyle(Color("muted"))
                    }
                    Spacer()
                }
                .padding(14)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
        }
    }
}

// MARK: - Widget Configuration

@main
struct DeepFocusWidget: Widget {
    let kind = "DeepFocusWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: DeepFocusProvider()) { entry in
            DeepFocusWidgetEntryView(entry: entry)
                .containerBackground(Color("background"), for: .widget)
        }
        .configurationDisplayName("voice")
        .description("Quick-record a voice note or resume your latest.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct DeepFocusWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    let entry: DeepFocusEntry

    var body: some View {
        switch family {
        case .systemMedium: MediumWidgetView(entry: entry)
        default: SmallWidgetView(entry: entry)
        }
    }
}

// MARK: - Preview

#Preview(as: .systemSmall) {
    DeepFocusWidget()
} timeline: {
    DeepFocusEntry(date: .now, latestNote: LatestNote(title: "Morning standup", duration: "04:12", dateLabel: "Today"))
}

#Preview(as: .systemMedium) {
    DeepFocusWidget()
} timeline: {
    DeepFocusEntry(date: .now, latestNote: LatestNote(title: "Product review — Q3 launch scope and timeline", duration: "22:08", dateLabel: "Today"))
}
