import React from 'react';
import { StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';
import { colors, radii, spacing } from '../theme';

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
  const borderColor = tone === 'danger' ? colors.danger : colors.navy;
  const textColor = tone === 'danger' ? colors.danger : colors.navy;

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      activeOpacity={0.75}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.btn,
        { borderColor, opacity: disabled ? 0.5 : 1 },
        style,
      ]}
    >
      <Text style={[styles.text, { color: textColor }]}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 46,
    borderRadius: radii.md,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
