import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleProp, Text, TextStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

interface Props {
  value: number;
  durationMs?: number;
  style?: StyleProp<TextStyle>;
  suffix?: string;
}

export function CountUpText({ value, durationMs = 650, style, suffix = '' }: Props) {
  const { reducedMotion } = useTheme();
  const [display, setDisplay] = useState(reducedMotion ? value : 0);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return;
    }
    anim.setValue(0);
    const id = anim.addListener(({ value: v }) => {
      setDisplay(Math.round(v));
    });
    Animated.timing(anim, {
      toValue: value,
      duration: durationMs,
      useNativeDriver: false,
    }).start();
    return () => {
      anim.removeListener(id);
    };
  }, [anim, durationMs, reducedMotion, value]);

  return (
    <Text style={style}>
      {display}
      {suffix}
    </Text>
  );
}
