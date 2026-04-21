import { useCallback, useEffect } from 'react';
import {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withRepeat, cancelAnimation,
  Easing,
} from 'react-native-reanimated';

export function usePressAnimation(pressScale = 0.95, damping = 15, stiffness = 400) {
  const scaleValue = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scaleValue.value }] }));
  const onPressIn = useCallback(() => {
    scaleValue.value = withSpring(pressScale, { damping, stiffness });
  }, [scaleValue, pressScale, damping, stiffness]);
  const onPressOut = useCallback(() => {
    scaleValue.value = withSpring(1, { damping: damping - 3, stiffness: stiffness - 100 });
  }, [scaleValue, damping, stiffness]);
  return { animatedStyle, onPressIn, onPressOut };
}

export function useFadeAnimation(initial = 1) {
  const opacity = useSharedValue(initial);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const fadeTo = useCallback((target: number, duration = 200) => {
    opacity.value = withTiming(target, { duration });
  }, [opacity]);
  return { animatedStyle, fadeTo };
}

export function useGlowPulse() {
  const glow = useSharedValue(0.4);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  useEffect(() => {
    glow.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [glow]);
  return glowStyle;
}

export function useEntryScale(target = 1, config = { damping: 12, stiffness: 180 }) {
  const scale = useSharedValue(0);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useEffect(() => {
    scale.value = withSpring(target, config);
  }, [scale, target]);
  return checkStyle;
}

export function useNetworkPulse() {
  const pulse = useSharedValue(0.3);
  const ringScale = useSharedValue(0.85);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: ringScale.value }] }));
  const startPulse = useCallback(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);
  const stopPulse = useCallback(() => {
    pulse.value = withTiming(1, { duration: 200 });
    ringScale.value = withSpring(1, { damping: 10, stiffness: 160 });
  }, [pulse, ringScale]);
  return { pulseStyle, ringStyle, startPulse, stopPulse };
}

export function useProgressBar() {
  const progressWidth = useSharedValue(0);
  const barStyle = useAnimatedStyle(() => ({ width: `${progressWidth.value * 100}%` as any }));
  const resetBar = useCallback(() => { progressWidth.value = 0; }, [progressWidth]);
  const tickBar = useCallback((fraction: number) => {
    progressWidth.value = withTiming(fraction, { duration: 300 });
  }, [progressWidth]);
  const completeBar = useCallback(() => {
    progressWidth.value = withTiming(1, { duration: 400 });
  }, [progressWidth]);
  return { barStyle, resetBar, tickBar, completeBar };
}

export function useRecordingPulse() {
  const pulseOpacity = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulseOpacity.value }));
  const startPulse = useCallback(() => {
    pulseOpacity.value = withRepeat(withTiming(0.3, { duration: 800 }), -1, true);
  }, [pulseOpacity]);
  const stopPulse = useCallback(() => {
    cancelAnimation(pulseOpacity);
    pulseOpacity.value = withTiming(0.4, { duration: 150 });
  }, [pulseOpacity]);
  return { pulseStyle, startPulse, stopPulse };
}

export function useToggleThumb(initial: number) {
  const thumbX = useSharedValue(initial);
  const thumbStyle = useAnimatedStyle(() => ({ left: thumbX.value }));
  const moveTo = useCallback((x: number) => {
    thumbX.value = withTiming(x, { duration: 150 });
  }, [thumbX]);
  return { thumbStyle, moveTo };
}
