import React from "react";
import { View, Text, Pressable } from "react-native";
import { useCSSVariable } from "uniwind";
import { CheckIcon, DownloadIcon } from "@/components/icons";

type Status = "downloaded" | "available" | "downloading";

interface Props {
  name: string;
  size: string;
  status: Status;
  onDownload: () => void;
  progress?: number; // 0..1 for real download progress
  active?: boolean;
  last?: boolean;
}

function DownloadProgress({ progress = 0 }: { progress?: number }) {
  const primary = (useCSSVariable("--color-primary") as string) ?? "#5E9CFF";
  const border = (useCSSVariable("--color-border") as string) ?? "#2A2A2A";
  const pct = Math.round(progress * 100);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text
        style={{
          fontFamily: "JetBrainsMono-Regular",
          fontSize: 11,
          color: primary,
          letterSpacing: 1.5,
          fontVariant: ["tabular-nums"],
          minWidth: 36,
        }}
      >
        {pct.toString().padStart(2, "0")}%
      </Text>
      <View style={{ width: 60, height: 2, backgroundColor: border }}>
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: `${pct}%`,
            backgroundColor: primary,
          }}
        />
      </View>
    </View>
  );
}

export function ModelRow({
  name,
  size,
  status,
  onDownload,
  progress,
  active = false,
  last = false,
}: Props) {
  const primary = (useCSSVariable("--color-primary") as string) ?? "#5E9CFF";
  const surface = (useCSSVariable("--color-surface") as string) ?? "#0E0E0E";
  const textColor = (useCSSVariable("--color-text") as string) ?? "#E3E3E3";
  const muted = (useCSSVariable("--color-muted") as string) ?? "#666666";
  const textDim = (useCSSVariable("--color-text-dim") as string) ?? "#9A9A9A";
  const borderDim = (useCSSVariable("--color-border-dim") as string) ?? "#1A1A1A";
  const border = (useCSSVariable("--color-border") as string) ?? "#2A2A2A";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: borderDim,
        backgroundColor: active ? surface : "transparent",
      }}
    >
      <View>
        <Text style={{ fontFamily: "IBMPlexMono-Regular", fontSize: 15, color: textColor }}>
          {name}
        </Text>
        <Text
          style={{
            fontFamily: "JetBrainsMono-Regular",
            fontSize: 11,
            color: muted,
            marginTop: 3,
            letterSpacing: 1,
          }}
        >
          {size}
        </Text>
      </View>
      {status === "downloaded" && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CheckIcon size={14} color={textDim} />
          <Text
            style={{
              fontFamily: "JetBrainsMono-Regular",
              fontSize: 11,
              color: textDim,
              letterSpacing: 2,
            }}
          >
            DOWNLOADED
          </Text>
        </View>
      )}
      {status === "available" && (
        <Pressable
          onPress={onDownload}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            borderWidth: 1,
            borderColor: border,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <DownloadIcon size={12} color={primary} />
          <Text
            style={{
              fontFamily: "JetBrainsMono-Regular",
              fontSize: 11,
              color: primary,
              letterSpacing: 2,
            }}
          >
            GET
          </Text>
        </Pressable>
      )}
      {status === "downloading" && <DownloadProgress progress={progress} />}
    </View>
  );
}
