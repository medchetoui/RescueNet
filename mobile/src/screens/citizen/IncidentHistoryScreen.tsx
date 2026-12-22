import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  StaggeredView,
  EmptyState,
  ErrorState,
  IncidentCard,
  LoadingState,
  SecondaryButton,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import { IncidentStatus, IncidentSummary } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchIncidents } from '../../services/incidentsService';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'IncidentHistory'>;

const FILTER_OPTIONS: Array<{ value: '' | IncidentStatus; label: string }> = [
  { value: '', label: 'Tous' },
  { value: 'nouveau', label: 'Nouveaux' },
  { value: 'en_verification', label: 'En vérification' },
  { value: 'intervention_en_cours', label: 'En cours' },
  { value: 'cloture', label: 'Clôturés' },
];

export function IncidentHistoryScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { drafts } = useDrafts();
  const [statusFilter, setStatusFilter] = useState<'' | IncidentStatus>('');
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const resp = await fetchIncidents(
          statusFilter ? { status: statusFilter } : undefined
        );
        setIncidents(resp.results);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Impossible de charger votre historique.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    load();
  }, [load]);

  const pendingDrafts = drafts.filter((d) => d.transmissionStatus !== 'received');

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <Text style={styles.title}>Mes signalements</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>
        {FILTER_OPTIONS.map((opt) => (
          <SecondaryButton
            key={opt.value || 'all'}
            title={opt.label}
            onPress={() => setStatusFilter(opt.value)}
            style={[
              styles.chip,
              statusFilter === opt.value ? { backgroundColor: colors.navySoft } : undefined,
            ] as never}
          />
        ))}
      </ScrollView>

      {pendingDrafts.length > 0 ? (
        <StaggeredView delay={60}>
          <Card style={styles.draftsBox}>
            <Text style={styles.draftsTitle}>Non transmis ({pendingDrafts.length})</Text>
            {pendingDrafts.map((d) => (
              <TouchableOpacity
                key={d.localId}
                style={styles.draftItem}
                onPress={() => navigation.navigate('ReportStep4', { draftId: d.localId })}
              >
                <Text style={styles.draftName}>
                  {d.serverReference || d.incidentType} • {d.transmissionStatus}
                </Text>
                <Text style={styles.draftDate}>{formatCasablancaDate(d.createdAt)}</Text>
              </TouchableOpacity>
            ))}
          </Card>
        </StaggeredView>
      ) : null}

      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}
      {!loading && !error && incidents.length === 0 ? (
        <EmptyState
          title="Aucun signalement reçu"
          subtitle="Vos signalements confirmés par le serveur apparaîtront ici."
        />
      ) : null}

      {incidents.map((item) => (
        <IncidentCard
          key={item.id}
          incident={item}
          onPress={() => navigation.navigate('IncidentDetail', { incidentId: item.id })}
        />
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  title: { ...typography.title, color: colors.textPrimary, marginBottom: spacing.sm },
  filters: { flexGrow: 0, marginBottom: spacing.md },
  chip: { minHeight: 38, marginRight: spacing.xs, paddingHorizontal: spacing.md },
  draftsBox: {
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  draftsTitle: { fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.xs },
  draftItem: { paddingVertical: spacing.xs },
  draftName: { fontWeight: '600', color: colors.textPrimary, fontSize: 13 },
  draftDate: { fontSize: 11, color: colors.textSecondary },
});
