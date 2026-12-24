import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IncidentHistoryItem } from '../models/types';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeColors, spacing, typography } from '../theme';
import { formatCasablancaDate, HISTORY_ACTION_LABELS } from '../utils/constants';

export function IncidentTimeline({ events }: { events: IncidentHistoryItem[] }) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  if (!events.length) {
    return <Text style={styles.empty}>Aucun événement enregistré.</Text>;
  }

  return (
    <View style={styles.list}>
      {events.map((ev, index) => {
        const label = HISTORY_ACTION_LABELS[ev.action] || ev.action;
        const isLast = index === events.length - 1;
        return (
          <View key={ev.id} style={styles.row}>
            <View style={styles.rail}>
              <View style={styles.dot} />
              {!isLast ? <View style={styles.line} /> : null}
            </View>
            <View style={styles.content}>
              <Text style={styles.title}>{label}</Text>
              <Text style={styles.meta}>
                {formatCasablancaDate(ev.server_timestamp)}
                {ev.actor_label ? ` • ${ev.actor_label}` : ''}
              </Text>
              {ev.reason ? <Text style={styles.reason}>Motif : {ev.reason}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  list: {
    marginTop: spacing.xs,
  },
  empty: {
    ...typography.caption, color: colors.textSecondary,
  },
  row: {
    flexDirection: 'row',
    minHeight: 48,
  },
  rail: {
    width: 24,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.navy,
    marginTop: 5,
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  reason: {
    fontSize: 13,
    color: colors.textPrimary,
    marginTop: 4,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.xs,
    borderRadius: 6,
  },
});
