import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RescueTeamType } from '../models/types';
import { colors, radii, spacing } from '../theme';

type TeamTypeIconName = 'medical' | 'flame' | 'shield-checkmark';

export const TEAM_TYPE_PRESENTATION: Record<
  RescueTeamType,
  { label: string; icon: TeamTypeIconName; color: string; backgroundColor: string }
> = {
  ambulance: {
    label: 'Ambulance',
    icon: 'medical',
    color: colors.info,
    backgroundColor: colors.infoSoft,
  },
  fire: {
    label: 'Incendie',
    icon: 'flame',
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  rescue: {
    label: 'Secours',
    icon: 'shield-checkmark',
    color: colors.success,
    backgroundColor: colors.successSoft,
  },
};

interface Props {
  teamType: RescueTeamType;
}

export function TeamTypeBadge({ teamType }: Props) {
  const appearance = TEAM_TYPE_PRESENTATION[teamType];

  return (
    <View
      style={[styles.badge, { backgroundColor: appearance.backgroundColor }]}
      accessibilityLabel={`Équipe ${appearance.label.toLowerCase()}`}
    >
      <Ionicons name={appearance.icon} size={15} color={appearance.color} />
      <Text style={[styles.label, { color: appearance.color }]}>{appearance.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});
