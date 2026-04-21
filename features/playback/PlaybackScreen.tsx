import React, { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Modal } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { usePressAnimation, useFadeAnimation } from '@/hooks/use-press-animation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCSSVariable } from 'uniwind';
import { useAtom, useAtomValue } from 'jotai';
import { BackIcon, PauseIcon, PlayIcon } from '@/components/icons';
import { WaveformPlayer } from './WaveformPlayer';
import { Transcript } from './Transcript';
import { useAudio } from '@/context/AudioContext';
import { msToTs, CATEGORY_LABELS } from '@/lib/data';
import type { Note, Category } from '@/lib/data';
import { customCategoriesAtom, noteCategoryOverridesAtom } from '@/lib/atoms';

type EditMode = 'auto' | 'all';
type HighlightStyle = 'color' | 'underline' | 'box';

interface Props {
  note: Note;
}

function SkipIcon({ label }: { label: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: '#9A9A9A', letterSpacing: 0.5 }}>{label}</Text>
    </View>
  );
}

export function PlaybackScreen({ note }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const audio = useAudio();

  const [editedWords, setEditedWords] = useState<Record<number, string>>({});
  const [deletedWords, setDeletedWords] = useState<Record<number, boolean>>({});
  const [editingWordIdx, setEditingWordIdx] = useState<number | null>(null);
  const [editMode, setEditMode] = useState<EditMode>('auto');
  const [highlightStyle] = useState<HighlightStyle>('color');
  const [titleEditing, setTitleEditing] = useState(false);
  const [showSaving, setShowSaving] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const customCategories = useAtomValue(customCategoriesAtom);
  const [noteCategoryOverrides, setNoteCategoryOverrides] = useAtom(noteCategoryOverridesAtom);
  const effectiveCategoryKey = noteCategoryOverrides[note.id] ?? note.category;
  const effectiveCategoryLabel =
    (CATEGORY_LABELS as Record<string, string>)[effectiveCategoryKey]
    ?? customCategories.find(c => c.key === effectiveCategoryKey)?.label
    ?? effectiveCategoryKey;

  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';
  const surface = (useCSSVariable('--color-surface') as string) ?? '#0E0E0E';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';

  const { animatedStyle: saveStyle, fadeTo: fadeSave } = useFadeAnimation(0.6);
  const { animatedStyle: playStyle, onPressIn: onPlayPressIn, onPressOut: onPlayPressOut } = usePressAnimation(0.92, 15, 400);
  const showSaveIndicator = useCallback(() => fadeSave(1, 150), [fadeSave]);
  const hideSaveIndicator = useCallback(() => fadeSave(0.6, 300), [fadeSave]);

  useEffect(() => {
    if (audio.noteId !== note.id) audio.load(note.id);
  }, [note.id]);

  const playing = audio.playing && audio.noteId === note.id;
  const posMs = audio.noteId === note.id ? audio.posMs : 0;

  const currentWordIdx = useMemo(() => {
    let idx = -1;
    note.words.forEach((w, i) => {
      if (w.kind === 'word' && w.t <= posMs && posMs < w.t + w.dur + 40) idx = i;
    });
    return idx;
  }, [posMs, note.words]);

  const editCount = Object.keys(editedWords).length + Object.keys(deletedWords).length;

  useEffect(() => {
    if (!editCount && !titleEditing) return;
    startTransition(() => {
      showSaveIndicator();
      setShowSaving(true);
    });
    const hideTimer = setTimeout(() => startTransition(() => {
      setShowSaving(false);
      hideSaveIndicator();
    }), 1400);
    return () => clearTimeout(hideTimer);
  }, [editedWords, deletedWords, showSaveIndicator, hideSaveIndicator]);

  const handleWordTap = (i: number) => {
    const w = note.words[i];
    if (w.kind !== 'word') return;
    audio.seek(w.t);
  };

  const handleWordEdit = (i: number) => {
    const w = note.words[i];
    if (w.kind !== 'word') return;
    if (editMode === 'auto' && w.confidence >= 0.9) return;
    setEditingWordIdx(i);
  };

  const handleWordCommit = (i: number, text: string) => {
    if (!text) setDeletedWords(d => ({ ...d, [i]: true }));
    else setEditedWords(e => ({ ...e, [i]: text }));
    setEditingWordIdx(null);
  };

  const allCategoryOptions = [
    ...(Object.entries(CATEGORY_LABELS) as [Category, string][]).map(([key, label]) => ({ key, label })),
    ...customCategories,
  ];

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {/* Category picker modal */}
      <Modal visible={showCategoryPicker} transparent animationType="fade" onRequestClose={() => setShowCategoryPicker(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#00000088' }} onPress={() => setShowCategoryPicker(false)}>
          <View style={{
            position: 'absolute', bottom: insets.bottom + 20, left: 20, right: 20,
            backgroundColor: surface, borderWidth: 1, borderColor: border,
          }}>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 3, padding: 16, paddingBottom: 8 }}>
              ASSIGN CATEGORY
            </Text>
            {allCategoryOptions.map(opt => {
              const isActive = effectiveCategoryKey === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setNoteCategoryOverrides(prev => ({ ...prev, [note.id]: opt.key }));
                    setShowCategoryPicker(false);
                  }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 16, paddingVertical: 14,
                    borderTopWidth: 1, borderTopColor: borderDim,
                    backgroundColor: pressed ? borderDim : 'transparent',
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  })}
                >
                  <Text style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 15, color: isActive ? primary : textColor }}>
                    {opt.label}
                  </Text>
                  {isActive && <View style={{ width: 6, height: 6, backgroundColor: primary }} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* Top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: border }}>
        <Pressable onPress={() => router.back()} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <BackIcon size={18} color={textDim} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8, gap: 3 }}>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2 }}>
            {note.date} · {note.time}
          </Text>
          {titleEditing ? (
            <TextInput
              defaultValue={note.title}
              onBlur={e => setTitleEditing(false)}
              onSubmitEditing={() => setTitleEditing(false)}
              autoFocus
              style={{
                fontFamily: 'IBMPlexMono-Regular', fontSize: 13, color: textColor,
                textAlign: 'center', borderBottomWidth: 1, borderBottomColor: primary,
                paddingHorizontal: 4, maxWidth: 260,
              }}
              cursorColorClassName="accent-primary"
              selectionColorClassName="accent-primary"
            />
          ) : (
            <Pressable onPress={() => setTitleEditing(true)}>
              <Text
                numberOfLines={1}
                style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 13, color: textColor, maxWidth: 260, textAlign: 'center' }}
              >
                {note.title}
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setShowCategoryPicker(true)}
            style={{ paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: borderDim, marginTop: 2 }}
          >
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2, textTransform: 'uppercase' }}>
              {effectiveCategoryLabel}
            </Text>
          </Pressable>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Waveform */}
      <WaveformPlayer note={note} posMs={posMs} durationMs={note.durationMs} onSeek={ms => audio.seek(ms)} />

      {/* Transport */}
      <Animated.View entering={FadeInDown.delay(80).springify()} style={{ paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, fontVariant: ['tabular-nums'] }}>
          {msToTs(posMs)}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          <Pressable onPress={() => audio.seek(posMs - 15000)} style={{ alignItems: 'center', justifyContent: 'center', width: 40, height: 40 }}>
            <SkipIcon label="-15" />
          </Pressable>
          <Animated.View style={playStyle}>
            <Pressable
              onPress={() => audio.toggle()}
              onPressIn={onPlayPressIn}
              onPressOut={onPlayPressOut}
              style={{
                width: 52, height: 52,
                borderWidth: 1, borderColor: border,
                backgroundColor: playing ? primary : bg,
                alignItems: 'center', justifyContent: 'center',
                boxShadow: playing ? `0 0 20px ${primary}80` : undefined,
              }}
            >
              {playing
                ? <PauseIcon size={20} color="#000" />
                : <PlayIcon size={20} color={primary} />
              }
            </Pressable>
          </Animated.View>
          <Pressable onPress={() => audio.seek(posMs + 15000)} style={{ alignItems: 'center', justifyContent: 'center', width: 40, height: 40 }}>
            <SkipIcon label="+15" />
          </Pressable>
        </View>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: muted, fontVariant: ['tabular-nums'] }}>
          {msToTs(note.durationMs)}
        </Text>
      </Animated.View>

      {/* Edit mode bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: border, backgroundColor: surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 3 }}>EDIT</Text>
          <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: border }}>
            {(['auto', 'all'] as EditMode[]).map(m => (
              <Pressable
                key={m}
                onPress={() => setEditMode(m)}
                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: editMode === m ? textColor : 'transparent' }}
              >
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: editMode === m ? '#000' : muted, letterSpacing: 2 }}>
                  {m.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: editCount ? primary : muted, letterSpacing: 2 }}>
          {editCount > 0 ? `${editCount} EDIT${editCount > 1 ? 'S' : ''}` : 'TAP WORDS TO EDIT'}
        </Text>
      </View>

      {/* Transcript */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 24, paddingBottom: 120 }}
      >
        <Transcript
          words={note.words}
          currentIdx={currentWordIdx}
          onWordTap={handleWordTap}
          onWordEdit={handleWordEdit}
          editingWordIdx={editingWordIdx}
          onWordCommit={handleWordCommit}
          editedWords={editedWords}
          deletedWords={deletedWords}
          editMode={editMode}
          highlightStyle={highlightStyle}
        />
      </ScrollView>

      {/* Save chip */}
      <View style={{ position: 'absolute', bottom: insets.bottom + 20, right: 20 }}>
        <Animated.View
          style={[{
            flexDirection: 'row', alignItems: 'center', gap: 8,
            backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 6,
            borderWidth: 1, borderColor: border,
          }, saveStyle]}
        >
          <View style={{
            width: 6, height: 6,
            backgroundColor: showSaving ? primary : muted,
            boxShadow: showSaving ? `0 0 6px ${primary}` : undefined,
          }} />
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2 }}>
            {showSaving ? 'SAVING' : 'SAVED · LOCAL'}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
