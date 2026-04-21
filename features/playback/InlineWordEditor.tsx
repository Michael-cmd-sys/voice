import React, { useRef } from 'react';
import { TextInput } from 'react-native';
import { useCSSVariable } from 'uniwind';

interface Props {
  initial: string;
  onCommit: (value: string) => void;
}

export function InlineWordEditor({ initial, onCommit }: Props) {
  const valueRef = useRef(initial);
  const primary = (useCSSVariable('--color-primary') as string) ?? '#5E9CFF';
  const textColor = (useCSSVariable('--color-text') as string) ?? '#E3E3E3';

  return (
    <TextInput
      defaultValue={initial}
      autoFocus
      onChangeText={v => { valueRef.current = v; }}
      onBlur={() => onCommit(valueRef.current)}
      onSubmitEditing={() => onCommit(valueRef.current)}
      style={{
        fontFamily: 'IBMPlexMono-Regular',
        fontSize: 17,
        color: textColor,
        backgroundColor: `${primary}14`,
        paddingHorizontal: 4,
        paddingVertical: 1,
        marginHorizontal: -2,
        borderRadius: 0,
        borderWidth: 1,
        borderColor: primary,
        boxShadow: `0 0 8px ${primary}66`,
        minWidth: 40,
      }}
      cursorColorClassName="accent-primary"
      selectionColorClassName="accent-primary"
      placeholderTextColorClassName="accent-muted"
    />
  );
}
