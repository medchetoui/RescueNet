import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing, typography } from '../theme';
import { SecondaryButton } from './SecondaryButton';

interface Props {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: Props) {
  return (
    <View style={styles.card}>
      <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
      <Text style={styles.text}>{message}</Text>
      {onRetry ? (
        <SecondaryButton
          title="Réessayer"
          onPress={onRetry}
          tone="danger"
          style={styles.btn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.lg,
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  text: {
    ...typography.body,
    color: colors.dangerDark,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  btn: {
    marginTop: spacing.md,
  },
});
