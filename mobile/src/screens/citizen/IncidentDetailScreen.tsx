import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  StaggeredView,
  EmergencyCallBar,
  ErrorState,
  IncidentTimeline,
  SkeletonCard,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../../components';
import { IncidentDetail } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchIncidentDetail } from '../../services/incidentsService';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'IncidentDetail'>;

export function IncidentDetailScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { incidentId } = route.params;
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIncidentDetail(incidentId);
      setIncident(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger ce dossier.'));
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <EmergencyCallBar
        highlightUrgent={
          incident?.injuries === 'oui' || incident?.danger_level === 'eleve'
        }
        onOpenDirectory={() =>
          navigation.navigate('ContactsDirectory', { incidentId })
        }
      />

      {loading && !incident ? <SkeletonCard /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {incident ? (
        <StaggeredView delay={60}>
          <Card>
            <View style={styles.topRow}>
              <Text style={styles.ref}>{incident.reference}</Text>
              <StatusBadge status={incident.status} label={incident.status_label} />
            </View>

            <Text style={styles.cat}>{incident.effective_type_label}</Text>
            <Text style={styles.meta}>
              Reçu le {formatCasablancaDate(incident.received_at)}
            </Text>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>Lieu</Text>
              <Text style={styles.blockVal}>
                {incident.location?.landmark ||
                  incident.location?.zone_name ||
                  'Sans repère textuel'}
              </Text>
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>Faits déclarés</Text>
              <Text style={styles.blockVal}>
                {incident.description || 'Aucun récit saisi.'}
              </Text>
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>Évaluation déclarée</Text>
              <Text style={styles.blockVal}>
                Blessés : {incident.injuries_label} • Danger : {incident.danger_level_label} •
                Personnes :{' '}
                {incident.people_count !== null ? incident.people_count : 'Inconnu'}
              </Text>
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>Chronologie</Text>
              <IncidentTimeline events={incident.history_events} />
            </View>

            <View style={styles.actions}>
              <PrimaryButton
                title="Préparer un partage manuel"
                onPress={() => navigation.navigate('ManualShare', { incident })}
              />
              <SecondaryButton
                title="Consulter les contacts adaptés"
                onPress={() =>
                  navigation.navigate('ContactsDirectory', { incidentId: incident.id })
                }
              />
            </View>
          </Card>
        </StaggeredView>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  topRow: { flexWrap: 'wrap', gap: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  cat: { ...typography.title, color: colors.textPrimary, marginTop: spacing.xs },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  block: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  blockLabel: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  blockVal: { ...typography.body, color: colors.textPrimary, marginTop: 4 },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
});
