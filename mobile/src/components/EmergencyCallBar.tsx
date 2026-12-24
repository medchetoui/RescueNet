import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeColors, radii, spacing } from '../theme';
import { EMERGENCY_CALL_WARNING } from '../utils/constants';

interface Props {
  highlightUrgent?: boolean;
  onDialerOpened?: () => void;
  onOpenDirectory?: () => void;
}

export function EmergencyCallBar({
  highlightUrgent = false,
  onDialerOpened,
  onOpenDirectory,
}: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const handleOpenDialer = async () => {
    try {
      await Linking.openURL('tel:');
      onDialerOpened?.();
    } catch {
      // Sur émulateur sans téléphonie, éviter un crash silencieux
      onDialerOpened?.();
    }
  };

  return (
    <View style={[styles.container, highlightUrgent && styles.containerUrgent]}>
      <View style={styles.textCol}>
        <View style={styles.titleRow}>
          <Ionicons name="call" size={16} color={colors.danger} />
          <Text style={styles.title}>
            {highlightUrgent ? 'Danger ou blessés signalés' : 'Urgence réelle ?'}
          </Text>
        </View>
        <Text style={styles.warning}>{EMERGENCY_CALL_WARNING}</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          testID="emergency-dialer-button"
          accessibilityRole="button"
          accessibilityLabel="Ouvrir le téléphone pour appeler les secours"
          onPress={handleOpenDialer}
          style={styles.callBtn}
        >
          <Ionicons name="call-outline" size={16} color={colors.textOnAction} />
          <Text style={styles.callBtnText}>Appeler</Text>
        </TouchableOpacity>
        {onOpenDirectory ? (
          <TouchableOpacity
            onPress={onOpenDirectory}
            style={styles.dirBtn}
            accessibilityRole="button"
          >
            <Text style={styles.dirBtnText}>Annuaire</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  containerUrgent: {
    borderColor: colors.danger,
    borderWidth: 2,
  },
  textCol: {
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.dangerDark,
  },
  warning: {
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 17,
  },
  actions: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
  },
  callBtnText: {
    color: colors.textOnAction,
    fontWeight: '700',
    fontSize: 14,
  },
  dirBtn: {
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    minHeight: 44,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  dirBtnText: {
    color: colors.danger,
    fontWeight: '600',
    fontSize: 13,
  },
});
