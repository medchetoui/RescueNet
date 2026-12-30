import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IncidentSummary, RescueTeamType } from '../models/types';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeColors, radii, shadows, spacing, typography } from '../theme';
import { formatCasablancaDate } from '../utils/constants';
import { StatusBadge } from './StatusBadge';
import { TeamTypeBadge } from './TeamTypeBadge';

interface Props {
  incident: IncidentSummary;
  onPress: () => void;
  teamType?: RescueTeamType;
}

export function IncidentCard({ incident, onPress, teamType }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const locText =
    incident.location?.landmark ||
    incident.location?.zone_name ||
    (incident.location?.has_coordinates ? 'Point GPS confirmé' : 'À localiser');

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, shadows.card]}
    >
      <View style={styles.topRow}>
        <Text style={styles.ref}>{incident.reference}</Text>
        <StatusBadge status={incident.status} label={incident.status_label} />
      </View>

      <Text style={styles.category}>{incident.effective_type_label}</Text>
      {teamType ? (
        <View style={styles.teamTypeRow}>
          <Text style={styles.teamTypeLabel}>Équipe affectée</Text>
          <TeamTypeBadge teamType={teamType} />
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
        <Text style={styles.metaText}>
          {locText}
        </Text>
      </View>

      <View style={styles.bottomRow}>
        <Text style={styles.date}>{formatCasablancaDate(incident.received_at)}</Text>
        <View style={styles.badges}>
          {incident.injuries === 'oui' ? (
            <Text style={styles.urgentTag}>Blessés signalés</Text>
          ) : null}
          {incident.media_count > 0 ? (
            <Text style={styles.mediaTag}>{incident.media_count} photo(s)</Text>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  topRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ref: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  category: {
    ...typography.subtitle, color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  teamTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  teamTypeLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  metaText: {
    ...typography.caption, color: colors.textSecondary,
    flex: 1,
  },
  bottomRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  date: {
    fontSize: 12,
    color: colors.textMuted,
  },
  badges: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  urgentTag: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mediaTag: {
    fontSize: 11,
    color: colors.textSecondary,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
});
