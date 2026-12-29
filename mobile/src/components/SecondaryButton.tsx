import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { radii, spacing } from '../theme';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'navy' | 'danger';
  style?: ViewStyle;
  testID?: string;
}

export function SecondaryButton({
  title,
  onPress,
  disabled = false,
  tone = 'navy',
  style,
  testID,
}: Props) {
  const { colors, reducedMotion } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const borderColor = tone === 'danger' ? colors.danger : colors.border;
  const textColor = tone === 'danger' ? colors.dangerDark : colors.textPrimary;

  const pressIn = () => {
    if (reducedMotion || disabled) return;
    Animated.spring(scale, {
      toValue: 0.97,
      damping: 16,
      stiffness: 300,
      useNativeDriver: true,
    }).start();
  };

  const pressOut = () => {
    if (reducedMotion) return;
    Animated.spring(scale, {
      toValue: 1,
      damping: 15,
      stiffness: 260,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled}
        style={[
          styles.btn,
          {
            backgroundColor: colors.surface,
            borderColor,
            opacity: disabled ? 0.5 : 1,
          },
          style,
        ]}
      >
        <Text style={[styles.text, { color: textColor }]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 46,
    borderRadius: radii.md,
    borderWidth: 1.25,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 14.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
