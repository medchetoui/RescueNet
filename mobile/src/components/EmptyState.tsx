import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../theme';

import { SecondaryButton } from './SecondaryButton';

interface Props {
  title: string;
  onRetry?: () => void;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function EmptyState({
  title,
  subtitle,
  onRetry,
  icon = 'document-text-outline',
}: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={36} color={colors.textMuted} />
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {onRetry && (
        <SecondaryButton title="Réessayer" onPress={onRetry} style={{ marginTop: spacing.md }} />
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.xl,
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  title: {
    ...typography.subtitle, color: colors.textPrimary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption, color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
