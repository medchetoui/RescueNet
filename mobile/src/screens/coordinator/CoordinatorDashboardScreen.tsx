import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { StatsDashboard } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchAIHealth } from '../../services/incidentsService';
import { fetchStatsDashboard } from '../../services/missionsService';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'CoordinatorDashboard'>;

export function CoordinatorDashboardScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [stats, setStats] = useState<StatsDashboard | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    is_reachable: boolean;
    configured_model: string;
    model_available: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [s, ai] = await Promise.all([
        fetchStatsDashboard(),
        fetchAIHealth().catch(() => null),
      ]);
      setStats(s);
      setAiStatus(ai);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger les indicateurs.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <Text style={styles.title}>Coordination RescueNet</Text>
      <Text style={styles.sub}>
        {user?.zone ? `Zone autorisée : ${user.zone.name}` : 'Toutes zones (démo)'}
      </Text>

      <View style={styles.quickActions}>
        <PrimaryButton
          title="Ouvrir la file et la carte"
          onPress={() => navigation.navigate('CoordinatorIncidents')}
        />
        <SecondaryButton
          title="Dossiers « À localiser » (sans GPS)"
          onPress={() =>
            navigation.navigate('CoordinatorIncidents', { initialUnlocated: true })
          }
        />
      </View>

      {aiStatus ? (
        <View
          style={[
            styles.aiBar,
            aiStatus.is_reachable ? styles.aiOk : styles.aiDown,
          ]}
        >
          <Text style={styles.aiTitle}>
            Ollama ({aiStatus.configured_model}) :{' '}
            {aiStatus.is_reachable
              ? aiStatus.model_available
                ? 'Connecté'
                : 'Connecté (modèle à vérifier)'
              : 'Hors ligne — file opérationnelle'}
          </Text>
        </View>
      ) : null}

      {loading && !stats ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}

      {stats ? (
        <>
          <Text style={styles.metaDate}>
            Évalué le {formatCasablancaDate(stats.evaluated_at)} ({stats.timezone})
          </Text>

          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, shadows.card]}>
              <Text style={styles.kpiVal}>{stats.signals_received}</Text>
              <Text style={styles.kpiLabel}>Signalements reçus</Text>
            </View>
            <View style={[styles.kpiCard, shadows.card]}>
              <Text style={styles.kpiVal}>{stats.total_primary_incidents}</Text>
              <Text style={styles.kpiLabel}>Incidents principaux</Text>
            </View>
            <View style={[styles.kpiCard, shadows.card]}>
              <Text style={[styles.kpiVal, { color: colors.warning }]}>
                {stats.active_incidents}
              </Text>
              <Text style={styles.kpiLabel}>En cours (actifs)</Text>
            </View>
            <View style={[styles.kpiCard, shadows.card]}>
              <Text style={[styles.kpiVal, { color: colors.success }]}>
                {stats.closed_incidents}
              </Text>
              <Text style={styles.kpiLabel}>Clôturés</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Exclusions & Équipes</Text>
            <Text style={styles.line}>
              Rejetés : {stats.excluded_rejected_count} • Doublons rattachés :{' '}
              {stats.excluded_duplicate_count}
            </Text>
            <Text style={styles.line}>
              Équipes disponibles : {stats.teams.available} • En mission :{' '}
              {stats.teams.busy} • Indisponibles : {stats.teams.unavailable}
            </Text>
            <Text style={styles.line}>
              Délai moyen prise en charge :{' '}
              {stats.pickup_delay.average_minutes !== null
                ? `${stats.pickup_delay.average_minutes} min (${stats.pickup_delay.usable_count} cas)`
                : 'Aucune donnée exploitable'}
            </Text>
            <Text style={styles.line}>
              Durée moyenne d’intervention :{' '}
              {stats.intervention_duration.average_minutes !== null
                ? `${stats.intervention_duration.average_minutes} min (${stats.intervention_duration.usable_count} cas)`
                : 'Aucune donnée exploitable'}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Par catégorie</Text>
            {stats.by_category.map((c) => (
              <View key={c.code} style={styles.rowItem}>
                <Text style={styles.rowLabel}>{c.label}</Text>
                <Text style={styles.rowVal}>{c.count}</Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Par zone</Text>
            {stats.by_zone.map((z, idx) => (
              <View key={idx} style={styles.rowItem}>
                <Text style={styles.rowLabel}>{z.zone_name}</Text>
                <Text style={styles.rowVal}>{z.count}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  title: { ...typography.title, color: colors.navy },
  sub: { ...typography.caption, marginBottom: spacing.md },
  quickActions: { gap: spacing.sm, marginBottom: spacing.md },
  aiBar: { padding: spacing.sm, borderRadius: radii.sm, marginBottom: spacing.md, borderWidth: 1 },
  aiOk: { backgroundColor: colors.successSoft, borderColor: colors.success },
  aiDown: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
  aiTitle: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  metaDate: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  kpiCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  kpiVal: { fontSize: 24, fontWeight: '800', color: colors.navy },
  kpiLabel: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardTitle: { ...typography.subtitle, marginBottom: spacing.xs },
  line: { fontSize: 13, color: colors.textPrimary, marginBottom: 4 },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowLabel: { fontSize: 14, color: colors.textPrimary },
  rowVal: { fontSize: 14, fontWeight: '700', color: colors.navy },
});
