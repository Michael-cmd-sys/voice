import React, { useState, useEffect, useCallback } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useCSSVariable } from "uniwind";
import { Uniwind } from "uniwind";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { BackIcon, LockIcon } from "@/components/icons";
import { Section } from "./Section";
import { Row } from "./Row";
import { Toggle } from "./Toggle";
import { ModelRow } from "./ModelRow";
import {
  accentAtom,
  fontThemeAtom,
  downloadedModelsAtom,
  activeModelIdAtom,
  downloadProgressAtom,
  DownloadedModel,
} from "@/lib/atoms";
import { WHISPER_MODELS, ModelId } from "@/lib/models";
import { downloadModel, cancelDownload, deleteModel } from "@/lib/download-manager";

type AccentTheme = "blue" | "amber" | "cyan";

const ACCENT_THEMES: { key: AccentTheme; label: string; color: string }[] = [
  { key: "blue", label: "BLUE", color: "#5E9CFF" },
  { key: "amber", label: "AMBER", color: "#FFB547" },
  { key: "cyan", label: "CYAN", color: "#7EE8FA" },
];

const FONT_THEMES: { key: import("@/lib/atoms").FontTheme; label: string }[] = [
  { key: "grotesk", label: "Space Grotesk · iA Writer · JetBrains" },
  { key: "mono", label: "All JetBrains Mono — hardware" },
  { key: "serif", label: "Fraunces · iA Writer — editorial" },
];

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [downloadedModels, setDownloadedModels] = useAtom(downloadedModelsAtom);
  const [activeModelId, setActiveModelId] = useAtom(activeModelIdAtom);
  const [downloadProgress, setDownloadProgress] = useAtom(downloadProgressAtom);
  const [anc, setAnc] = useState(true);
  const [sampleRate, setSampleRate] = useState("48");
  const [language, setLanguage] = useState("English");
  const [punctuation, setPunctuation] = useState(true);
  const [speakers, setSpeakers] = useState(false);
  const [accentTheme, setAccentTheme] = useAtom(accentAtom);
  const [fontTheme, setFontTheme] = useAtom(fontThemeAtom);

  const primary = (useCSSVariable("--color-primary") as string) ?? "#5E9CFF";
  const bg = (useCSSVariable("--color-background") as string) ?? "#000000";
  const surface = (useCSSVariable("--color-surface") as string) ?? "#0E0E0E";
  const textColor = (useCSSVariable("--color-text") as string) ?? "#E3E3E3";
  const textDim = (useCSSVariable("--color-text-dim") as string) ?? "#9A9A9A";
  const muted = (useCSSVariable("--color-muted") as string) ?? "#666666";
  const border = (useCSSVariable("--color-border") as string) ?? "#2A2A2A";
  const borderDim = (useCSSVariable("--color-border-dim") as string) ?? "#1A1A1A";

  const beginDownload = useCallback((id: ModelId) => {
    setDownloadProgress((prev) => ({ ...prev, [id]: 0 }));
    downloadModel(id, (downloaded, total) => {
      setDownloadProgress((prev) => ({ ...prev, [id]: total > 0 ? downloaded / total : 0 }));
    })
      .then((path) => {
        const model = WHISPER_MODELS.find((m) => m.id === id)!;
        setDownloadedModels((prev) => ({
          ...prev,
          [id]: { path, sizeBytes: model.sizeBytes, downloadedAt: Date.now() } satisfies DownloadedModel,
        }));
        setDownloadProgress((prev) => { const n = { ...prev }; delete n[id]; return n; });
      })
      .catch(() => {
        setDownloadProgress((prev) => { const n = { ...prev }; delete n[id]; return n; });
      });
  }, []);

  // Restore Uniwind theme on mount
  useEffect(() => {
    Uniwind.setTheme(accentTheme === "blue" ? "dark" : accentTheme);
  }, []);

  const handleAccentChange = (theme: AccentTheme) => {
    setAccentTheme(theme);
    Uniwind.setTheme(theme === "blue" ? "dark" : theme);
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderBottomWidth: 1,
          borderBottomColor: border,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
        >
          <BackIcon size={18} color={textDim} />
        </Pressable>
        <Text
          style={{
            fontFamily: "SpaceGrotesk-SemiBold",
            fontSize: 22,
            color: textColor,
            letterSpacing: -0.5,
          }}
        >
          Settings
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 + insets.bottom }}
      >
        <Section label="Models">
          {WHISPER_MODELS.map((model, i) => {
            const isDownloaded = !!downloadedModels[model.id];
            const isDownloading = model.id in downloadProgress;
            const progress = downloadProgress[model.id];
            const isActive = activeModelId === model.id;
            const isLast = i === WHISPER_MODELS.length - 1;
            return (
              <ModelRow
                key={model.id}
                name={model.displayName}
                size={model.sizeLabel}
                status={isDownloaded ? "downloaded" : isDownloading ? "downloading" : "available"}
                progress={progress}
                onDownload={() => beginDownload(model.id)}
                active={isActive}
                last={isLast}
              />
            );
          })}
        </Section>

        <Section label="Transcription">
          <Row
            label="Language"
            detail={language}
            onPress={() => setLanguage((l) => (l === "English" ? "Auto-detect" : "English"))}
          />
          <Toggle
            label="Smart punctuation"
            sub="Auto-insert commas, periods, quotes"
            value={punctuation}
            onChange={setPunctuation}
          />
          <Toggle
            label="Speaker labels"
            sub="Detect and mark distinct voices"
            value={speakers}
            onChange={setSpeakers}
            last
          />
        </Section>

        <Section label="Acoustics">
          <Toggle
            label="Active noise cancellation"
            sub="Remove room hum and steady noise"
            value={anc}
            onChange={setAnc}
          />
          <Row
            label="Sample rate"
            detail={`${sampleRate} kHz`}
            onPress={() => setSampleRate((r) => (r === "48" ? "44.1" : r === "44.1" ? "96" : "48"))}
            last
          />
        </Section>

        <Section label="Storage">
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: borderDim,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "baseline",
                marginBottom: 10,
              }}
            >
              <Text style={{ fontFamily: "IBMPlexMono-Regular", fontSize: 15, color: textColor }}>
                Local cache
              </Text>
              <Text style={{ fontFamily: "JetBrainsMono-Regular", fontSize: 12, color: muted }}>
                342 MB / 4 GB
              </Text>
            </View>
            <View style={{ height: 2, backgroundColor: border }}>
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: "8.5%",
                  backgroundColor: textColor,
                }}
              />
            </View>
            <Text
              style={{
                fontFamily: "JetBrainsMono-Regular",
                fontSize: 11,
                color: muted,
                letterSpacing: 1.5,
                marginTop: 8,
              }}
            >
              29 NOTES · 68 MB AUDIO · 1 MB TRANSCRIPTS
            </Text>
          </View>
          <Row label="Clear transcript cache" onPress={() => {}} />
          <Row label="Delete all notes" onPress={() => {}} last />
        </Section>

        <Section label="Privacy">
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: borderDim,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <LockIcon size={14} color={primary} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: "IBMPlexMono-Regular",
                  fontSize: 14,
                  color: textDim,
                  lineHeight: 22,
                }}
              >
                All capture, transcription and storage runs entirely on this device. Audio never
                leaves. No account, no sync, no telemetry.
              </Text>
            </View>
          </View>
          <Row label="Diagnostic data" detail="Off" chevron={false} />
          <Row label="View audit log" last />
        </Section>

        <Section label="Appearance">
          {/* Accent color */}
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: borderDim,
            }}
          >
            <Text
              style={{
                fontFamily: "IBMPlexMono-Regular",
                fontSize: 14,
                color: textDim,
                marginBottom: 12,
              }}
            >
              Accent color
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {ACCENT_THEMES.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => handleAccentChange(t.key)}
                  style={{
                    flex: 1,
                    paddingVertical: 14,
                    paddingHorizontal: 10,
                    borderWidth: 1,
                    borderColor: accentTheme === t.key ? primary : border,
                    backgroundColor: "transparent",
                    alignItems: "center",
                    gap: 8,
                    boxShadow: accentTheme === t.key ? `0 0 10px ${primary}4d` : undefined,
                  }}
                >
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      backgroundColor: t.color,
                      boxShadow: `0 0 8px ${t.color}80`,
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: "JetBrainsMono-Regular",
                      fontSize: 11,
                      color: textDim,
                      letterSpacing: 2.5,
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Font theme */}
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: borderDim,
            }}
          >
            <Text
              style={{
                fontFamily: "IBMPlexMono-Regular",
                fontSize: 14,
                color: textDim,
                marginBottom: 12,
              }}
            >
              Typography
            </Text>
            <View style={{ gap: 6 }}>
              {FONT_THEMES.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => setFontTheme(t.key)}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderWidth: 1,
                    borderColor: fontTheme === t.key ? primary : border,
                    backgroundColor: fontTheme === t.key ? surface : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: "JetBrainsMono-Regular",
                      fontSize: 12,
                      color: textDim,
                      letterSpacing: 0.5,
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Row
            label="Theme"
            detail={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <LockIcon size={12} color={muted} />
                <Text style={{ fontFamily: "JetBrainsMono-Regular", fontSize: 12, color: muted }}>
                  Deep Focus
                </Text>
              </View>
            }
            chevron={false}
            last
          />
        </Section>

        <Section label="About">
          <Row label="Version" detail="1.0.4" chevron={false} />
          <Row label="Built" detail="2026-04-17" chevron={false} />
          <Row label="Credits" onPress={() => {}} />
          <Row label="Licenses" onPress={() => {}} last />
        </Section>

        <View style={{ paddingTop: 36, paddingBottom: 60, alignItems: "center", gap: 8 }}>
          <Text
            style={{
              fontFamily: "JetBrainsMono-Regular",
              fontSize: 11,
              color: muted,
              letterSpacing: 3.5,
            }}
          >
            VOICE
          </Text>
          <Text
            style={{
              fontFamily: "JetBrainsMono-Regular",
              fontSize: 11,
              color: border,
              letterSpacing: 3,
            }}
          >
            CRAFTED FOR CLARITY
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
