import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IncidentStatus } from '../models/types';
import { useTheme } from '../contexts/ThemeContext';
import { radii, spacing } from '../theme';
import { STATUS_LABELS } from '../utils/constants';

interface Props {
  status: IncidentStatus | string;
  label?: string;
}

export function StatusBadge({ status, label }: Props) {
  const { colors } = useTheme();
  const display = label || STATUS_LABELS[status as IncidentStatus] || status;

  let bg: string = colors.navySoft;
  let fg: string = colors.navy;

  if (status === 'nouveau' || status === 'en_verification') {
    bg = colors.warningSoft;
    fg = colors.textPrimary;
  } else if (
    status === 'intervention_demandee' ||
    status === 'equipe_affectee' ||
    status === 'intervention_en_cours'
  ) {
    bg = colors.infoSoft;
    fg = colors.info;
  } else if (status === 'intervention_terminee' || status === 'cloture') {
    bg = colors.successSoft;
    fg = colors.textPrimary;
  } else if (status === 'rejete' || status === 'doublon') {
    bg = colors.dangerSoft;
    fg = colors.dangerDark;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{display}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    maxWidth: '100%',
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
