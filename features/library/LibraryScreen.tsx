import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, TextInput } from 'react-native';
import Animated, { FadeInDown, FadeInUp, SlideInRight } from 'react-native-reanimated';
import { usePressAnimation } from '@/hooks/use-press-animation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCSSVariable } from 'uniwind';
import { useAtom, useAtomValue } from 'jotai';
import { MicIcon, PlayIcon, PauseIcon, SettingsIcon, SearchIcon, CloseIcon } from '@/components/icons';
import { IconButton } from '@/components/icon-button';
import { NowPlayingStrip } from './NowPlayingStrip';
import { PlainRow } from './PlainRow';
import { FingerprintRow } from './FingerprintRow';
import { GroupedRow } from './GroupedRow';
import { useAudio } from '@/context/AudioContext';
import { NOTES, totalDurationLabel, storageMbLabel, formatDuration, CATEGORY_LABELS } from '@/lib/data';
import type { Note, Category } from '@/lib/data';
import { customCategoriesAtom, noteCategoryOverridesAtom } from '@/lib/atoms';
import { updateWidgetLatestNote } from '@/lib/widget-bridge';

type RowStyle = 'plain' | 'fingerprint' | 'grouped';

interface GroupedSection {
  label: string;
  date: string;
  items: Note[];
}

export function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const audio = useAudio();
  const [rowStyle] = useState<RowStyle>('fingerprint');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [customCategories, setCustomCategories] = useAtom(customCategoriesAtom);
  const noteCategoryOverrides = useAtomValue(noteCategoryOverridesAtom);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const { animatedStyle: fabStyle, onPressIn: onFabPressIn, onPressOut: onFabPressOut } = usePressAnimation(0.93, 15, 400);

  // Keep widget data fresh whenever library screen is visible
  useEffect(() => {
    const latest = NOTES[0];
    if (latest) {
      updateWidgetLatestNote({
        title: latest.title,
        duration: formatDuration(latest.durationSec),
        dateLabel: latest.dateLabel,
      });
    }
  }, []);

  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const border = (useCSSVariable('--color-border') as string) ?? '#2A2A2A';
  const borderDim = (useCSSVariable('--color-border-dim') as string) ?? '#1A1A1A';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textDim = (useCSSVariable('--color-text-dim') as string) ?? '#9A9A9A';
  const bg = (useCSSVariable('--color-background') as string) ?? '#000000';

  const effectiveCategory = (n: Note) => noteCategoryOverrides[n.id] ?? n.category;

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NOTES.filter(n => {
      if (activeCategory !== 'all' && effectiveCategory(n) !== activeCategory) return false;
      if (!q) return true;
      const words = n.words
        .filter(w => w.kind === 'word')
        .map(w => (w as Extract<typeof w, { kind: 'word' }>).text)
        .join(' ')
        .toLowerCase();
      return n.title.toLowerCase().includes(q) || words.includes(q);
    });
  }, [searchQuery, activeCategory, noteCategoryOverrides]);

  const presentCategories = useMemo(() => {
    const seen = new Set(NOTES.map(n => effectiveCategory(n)));
    const builtin = (Object.keys(CATEGORY_LABELS) as Category[]).filter(c => seen.has(c));
    const custom = customCategories.filter(c => seen.has(c.key)).map(c => c.key);
    return [...builtin, ...custom];
  }, [customCategories, noteCategoryOverrides]);

  const handleAddCategory = () => {
    const label = newCategoryName.trim();
    if (!label) { setAddingCategory(false); setNewCategoryName(''); return; }
    const key = label.toLowerCase().replace(/\s+/g, '-');
    if (!customCategories.find(c => c.key === key)) {
      setCustomCategories(prev => [...prev, { key, label }]);
    }
    setAddingCategory(false);
    setNewCategoryName('');
  };

  const groups = useMemo<GroupedSection[]>(() => {
    const map = new Map<string, GroupedSection>();
    filteredNotes.forEach(n => {
      if (!map.has(n.dateLabel)) {
        map.set(n.dateLabel, { label: n.dateLabel, date: n.date, items: [] });
      }
      map.get(n.dateLabel)!.items.push(n);
    });
    return Array.from(map.values());
  }, [filteredNotes]);

  const isActive = (id: string) => audio.noteId === id;
  const hasActive = !!audio.note;

  const handleRowPress = (n: Note) => {
    if (isActive(n.id)) {
      setExpandedId(e => e === n.id ? null : n.id);
    } else {
      router.push({ pathname: '/playback', params: { noteId: n.id } });
    }
  };

  const rowProps = (n: Note, index = 0) => ({
    note: n,
    index,
    active: isActive(n.id),
    playing: audio.playing && isActive(n.id),
    expanded: expandedId === n.id,
    posMs: isActive(n.id) ? audio.posMs : 0,
    onPress: () => handleRowPress(n),
    onOpen: () => router.push({ pathname: '/playback', params: { noteId: n.id } }),
    onTogglePlay: () => {
      if (!isActive(n.id)) { audio.loadAndPlay(n.id); }
      else { audio.toggle(); }
    },
    onSeek: (ms: number) => audio.seek(ms),
  });

  const renderRow = (n: Note, index = 0) => {
    const p = rowProps(n, index);
    if (rowStyle === 'plain') return <PlainRow key={n.id} {...p} />;
    if (rowStyle === 'grouped') return <GroupedRow key={n.id} {...p} />;
    return <FingerprintRow key={n.id} {...p} />;
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {/* Header */}
      <Animated.View entering={FadeInDown.delay(60).springify()} style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Animated.Text entering={FadeInUp.delay(80).duration(300)} style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2.5, textTransform: 'uppercase' }}>
            Deep Focus · {filteredNotes.length.toString().padStart(2, '0')} Notes
          </Animated.Text>
          <IconButton onPress={() => router.push('/settings')} size={32}>
            <SettingsIcon size={18} color={muted} />
          </IconButton>
        </View>
        <Animated.Text entering={FadeInDown.delay(120).springify()} style={{ fontFamily: 'SpaceGrotesk-SemiBold', fontSize: 40, color: textColor, letterSpacing: -1.2, lineHeight: 44 }}>
          Notes
        </Animated.Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, letterSpacing: 0.5 }}>
            {totalDurationLabel(NOTES)}
          </Text>
          <Text style={{ color: border }}>·</Text>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, letterSpacing: 0.5 }}>
            {storageMbLabel(NOTES)}
          </Text>
          <Text style={{ color: border }}>·</Text>
          <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: textDim, letterSpacing: 0.5 }}>
            OFFLINE
          </Text>
        </View>
      </Animated.View>

      {/* Search bar */}
      <Animated.View entering={FadeInDown.delay(160).springify()} style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 10,
          borderWidth: 1, borderColor: border,
          paddingHorizontal: 12, paddingVertical: 10,
        }}>
          <SearchIcon size={14} color={muted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search notes..."
            placeholderTextColor={muted}
            style={{
              flex: 1,
              fontFamily: 'JetBrainsMono-Regular',
              fontSize: 13,
              color: textColor,
              padding: 0,
            }}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <CloseIcon size={14} color={muted} />
            </Pressable>
          )}
        </View>
      </Animated.View>

      {/* Category pills */}
      <Animated.View entering={FadeInDown.delay(200).springify()}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 14, gap: 8, flexDirection: 'row', alignItems: 'center' }}
        >
          {(['all', ...presentCategories]).map(cat => {
            const active = activeCategory === cat;
            const label = cat === 'all'
              ? 'All'
              : (CATEGORY_LABELS as Record<string, string>)[cat]
                ?? customCategories.find(c => c.key === cat)?.label
                ?? cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setActiveCategory(cat)}
                style={{
                  paddingHorizontal: 12, paddingVertical: 5,
                  borderWidth: 1,
                  borderColor: active ? primary : border,
                  backgroundColor: active ? primary + '18' : 'transparent',
                }}
              >
                <Text style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 11,
                  letterSpacing: 1.8,
                  textTransform: 'uppercase',
                  color: active ? primary : muted,
                }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}

          {addingCategory ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: primary, paddingHorizontal: 10, paddingVertical: 5 }}>
              <TextInput
                autoFocus
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                onSubmitEditing={handleAddCategory}
                onBlur={() => { setAddingCategory(false); setNewCategoryName(''); }}
                placeholder="NAME"
                placeholderTextColor={muted}
                returnKeyType="done"
                style={{
                  fontFamily: 'JetBrainsMono-Regular',
                  fontSize: 11,
                  letterSpacing: 1.8,
                  color: primary,
                  padding: 0,
                  minWidth: 60,
                }}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => setAddingCategory(true)}
              style={{ paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: borderDim }}
            >
              <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, letterSpacing: 1.8, color: muted }}>
                + NEW
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </Animated.View>

      {/* Divider */}
      <View style={{ height: 1, backgroundColor: border }} />

      {/* List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {rowStyle === 'grouped' && groups.length === 0 ? (
          <View style={{ paddingTop: 60, alignItems: 'center' }}>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: muted, letterSpacing: 1.5 }}>
              NO RESULTS
            </Text>
          </View>
        ) : rowStyle === 'grouped' ? (
          groups.map(g => (
            <View key={g.label}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 }}>
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: muted, letterSpacing: 2.2, textTransform: 'uppercase' }}>
                  {g.label}
                </Text>
                <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 11, color: border, letterSpacing: 1 }}>
                  {g.date}
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: borderDim }} />
              </View>
              {g.items.map((n, i) => renderRow(n, i))}
            </View>
          ))
        ) : filteredNotes.length === 0 ? (
          <View style={{ paddingTop: 60, alignItems: 'center' }}>
            <Text style={{ fontFamily: 'JetBrainsMono-Regular', fontSize: 12, color: muted, letterSpacing: 1.5 }}>
              NO RESULTS
            </Text>
          </View>
        ) : (
          filteredNotes.map((n, i) => renderRow(n, i))
        )}
      </ScrollView>

      {/* Footer */}
      <View style={{ paddingBottom: insets.bottom }}>
        {hasActive && audio.note && (
          <NowPlayingStrip
            note={audio.note}
            playing={audio.playing}
            posMs={audio.posMs}
            onToggle={() => audio.toggle()}
            onExpand={() => router.push({ pathname: '/playback', params: { noteId: audio.noteId! } })}
            onClose={() => audio.stop()}
          />
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 10 }}>
          {hasActive && (
            <Pressable
              onPress={() => router.push('/capture')}
              style={{
                width: 52, height: 52,
                backgroundColor: bg,
                borderWidth: 1, borderColor: border,
                alignItems: 'center', justifyContent: 'center',
              }}
            >
              <MicIcon size={20} color={textDim} />
            </Pressable>
          )}
          <Animated.View entering={FadeInDown.delay(300).springify()} style={fabStyle}>
            <Pressable
              onPress={hasActive ? () => audio.toggle() : () => router.push('/capture')}
              onPressIn={onFabPressIn}
              onPressOut={onFabPressOut}
              style={{
                width: 64, height: 64,
                backgroundColor: primary,
                alignItems: 'center', justifyContent: 'center',
                boxShadow: `0 0 24px ${primary}80`,
              }}
            >
              {hasActive
                ? audio.playing
                  ? <PauseIcon size={24} color="#000" />
                  : <PlayIcon size={24} color="#000" />
                : <MicIcon size={24} color="#000" />
              }
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
