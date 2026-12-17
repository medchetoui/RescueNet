import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Mission } from '../models/types';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { formatCasablancaDate } from '../utils/constants';

interface Props {
  mission: Mission;
  onPress: () => void;
}

export function MissionCard({ mission, onPress }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, shadows.card]}
    >
      <View style={styles.topRow}>
        <Text style={styles.ref}>{mission.incident_reference || 'Mission'}</Text>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{mission.status_label || mission.status}</Text>
        </View>
      </View>

      <Text style={styles.title}>
        {mission.incident_type_label || 'Intervention'}
      </Text>

      <Text style={styles.loc} numberOfLines={1}>
        {mission.location_summary?.landmark ||
          mission.location_summary?.zone_name ||
          'Localisation à confirmer'}
      </Text>

      <View style={styles.footer}>
        <Text style={styles.meta}>
          Danger : {mission.danger_level_label || 'Inconnu'} • Blessés :{' '}
          {mission.injuries_label || 'Inconnu'}
        </Text>
        <Text style={styles.date}>{formatCasablancaDate(mission.requested_at)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ref: {
    fontWeight: '700',
    fontSize: 14,
    color: colors.navy,
  },
  chip: {
    backgroundColor: colors.infoSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  chipText: {
    color: colors.info,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    ...typography.subtitle,
    marginTop: spacing.xs,
  },
  loc: {
    ...typography.caption,
    marginTop: 2,
  },
  footer: {
    marginTop: spacing.sm,
    gap: 2,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  date: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
