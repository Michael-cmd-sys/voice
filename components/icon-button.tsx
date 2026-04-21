import React from 'react';
import { Pressable } from 'react-native';

interface IconButtonProps {
  onPress?: () => void;
  size?: number;
  color?: string;
  children: React.ReactNode;
}

export function IconButton({ onPress, size = 40, color, children, ...rest }: IconButtonProps & { [key: string]: unknown }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
      {...rest}
    >
      {React.Children.map(children, child =>
        React.isValidElement(child)
          ? React.cloneElement(child as React.ReactElement<{ color?: string }>, { color: color ?? '#E3E3E3' })
          : child
      )}
    </Pressable>
  );
}
