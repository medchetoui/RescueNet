import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { radii, shadows, spacing } from '../theme';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'navy' | 'danger' | 'success' | 'warning';
  icon?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'navy',
  icon,
  style,
  testID,
}: Props) {
  const { colors, reducedMotion } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const bg =
    variant === 'danger'
      ? colors.danger
      : variant === 'success'
      ? colors.success
      : variant === 'warning'
      ? colors.warning
      : colors.navy;

  const pressIn = () => {
    if (reducedMotion || disabled || loading) return;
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
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled || loading}
        style={[
          styles.btn,
          shadows.buttonGlow,
          {
            backgroundColor: bg,
            shadowColor: bg,
            opacity: disabled || loading ? 0.58 : 1,
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={colors.textOnAction} />
        ) : (
          <View style={styles.content}>
            {icon}
            <Text style={[styles.text, { color: colors.textOnAction }]}>{title}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 50,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  text: {
    flexShrink: 1,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.1,
    textAlign: 'center',
  },
});
