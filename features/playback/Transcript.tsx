import React, { useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { InlineWordEditor } from './InlineWordEditor';
import type { WordToken } from '@/lib/data';

type HighlightStyle = 'color' | 'underline' | 'box';
type EditMode = 'auto' | 'all';

interface Props {
  words: WordToken[];
  currentIdx: number;
  onWordTap: (i: number) => void;
  onWordEdit: (i: number) => void;
  editingWordIdx: number | null;
  onWordCommit: (i: number, text: string) => void;
  editedWords: Record<number, string>;
  deletedWords: Record<number, boolean>;
  editMode: EditMode;
  highlightStyle: HighlightStyle;
}

function splitIntoParagraphs(words: WordToken[]): WordToken[][] {
  const paras: WordToken[][] = [[]];
  for (const w of words) {
    if (w.kind === 'break') {
      paras.push([]);
    } else {
      paras[paras.length - 1].push(w);
    }
  }
  return paras.filter(p => p.length > 0);
}

interface WordProps {
  word: Extract<WordToken, { kind: 'word' }>;
  idx: number;
  isCurrent: boolean;
  isEditing: boolean;
  isEdited: boolean;
  isDeleted: boolean;
  canEdit: boolean;
  displayText: string;
  highlightStyle: HighlightStyle;
  primaryColor: string;
  mutedColor: string;
  textColor: string;
  onTap: () => void;
  onEdit: () => void;
  onCommit: (v: string) => void;
}

function WordSpan({
  word, isEditing, isEdited, isDeleted, isCurrent, canEdit, displayText,
  highlightStyle, primaryColor, mutedColor, textColor,
  onTap, onEdit, onCommit,
}: WordProps) {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressed = useRef(false);

  if (isDeleted) {
    return (
      <Text style={{ color: mutedColor, textDecorationLine: 'line-through' }}>
        {displayText}
      </Text>
    );
  }

  if (isEditing) {
    return <InlineWordEditor initial={displayText} onCommit={onCommit} />;
  }

  const isLow = word.confidence < 0.9;
  let color = textColor;
  let textDecoration: 'none' | 'underline' | undefined;
  let textDecorationColor: string | undefined;
  let textDecorationStyle: 'solid' | 'dashed' | undefined;
  let bg: string | undefined;

  if (isLow && !isEdited) {
    textDecoration = 'underline';
    textDecorationColor = mutedColor;
    textDecorationStyle = 'dashed';
  }

  if (isCurrent) {
    if (highlightStyle === 'underline') {
      textDecoration = 'underline';
      textDecorationColor = primaryColor;
    } else if (highlightStyle === 'box') {
      bg = `${primaryColor}1f`;
    } else {
      color = primaryColor;
    }
  }

  const handlePressIn = () => {
    pressed.current = false;
    pressTimer.current = setTimeout(() => {
      pressed.current = true;
      onEdit();
    }, 450);
  };

  const handlePressOut = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    if (!pressed.current) {
      if (canEdit) onEdit();
      else onTap();
    }
  };

  return (
    <Text
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={{
        color,
        backgroundColor: bg,
        textDecorationLine: textDecoration,
        textDecorationColor,
        textDecorationStyle,
      }}
    >
      {displayText}
      {isEdited && (
        <Text style={{ color: primaryColor, fontSize: 11 }}>{'\u2022'}</Text>
      )}
    </Text>
  );
}

export function Transcript({
  words, currentIdx, onWordTap, onWordEdit, editingWordIdx,
  onWordCommit, editedWords, deletedWords, editMode, highlightStyle,
}: Props) {
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const muted = (useCSSVariable('--color-muted') as string) ?? '#666666';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';

  const paragraphs = splitIntoParagraphs(words);
  let wordOffset = 0;

  return (
    <View style={{ gap: 14 }}>
      {paragraphs.map((para, pi) => {
        const paraWords = para.map((w, localIdx) => {
          const globalIdx = wordOffset + localIdx;
          return { w, globalIdx };
        });
        wordOffset += para.length;

        return (
          <Text
            key={pi}
            style={{ fontFamily: 'IBMPlexMono-Regular', fontSize: 17, lineHeight: 28, color: textColor, letterSpacing: -0.1 }}
          >
            {paraWords.map(({ w, globalIdx }) => {
              if (w.kind === 'space') return <Text key={globalIdx}> </Text>;
              if (w.kind !== 'word') return null;
              const isLow = w.confidence < 0.9;
              const canEdit = editMode === 'all' || isLow;
              const displayText = editedWords[globalIdx] != null ? editedWords[globalIdx] : w.text;
              return (
                <WordSpan
                  key={globalIdx}
                  word={w}
                  idx={globalIdx}
                  isCurrent={globalIdx === currentIdx}
                  isEditing={editingWordIdx === globalIdx}
                  isEdited={editedWords[globalIdx] != null}
                  isDeleted={!!deletedWords[globalIdx]}
                  canEdit={canEdit}
                  displayText={displayText}
                  highlightStyle={highlightStyle}
                  primaryColor={primary}
                  mutedColor={muted}
                  textColor={textColor}
                  onTap={() => onWordTap(globalIdx)}
                  onEdit={() => onWordEdit(globalIdx)}
                  onCommit={v => onWordCommit(globalIdx, v)}
                />
              );
            })}
          </Text>
        );
      })}
    </View>
  );
}
