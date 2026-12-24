import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  CountUpText,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
  SkeletonCard,
  StaggeredView,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { StatsDashboard } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchAIHealth } from '../../services/incidentsService';
import { fetchStatsDashboard } from '../../services/missionsService';
import { radii, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'CoordinatorDashboard'>;

export function CoordinatorDashboardScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { colors } = useTheme();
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
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <StaggeredView delay={0}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Coordination RescueNet
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          {user?.zone ? `Zone autorisée : ${user.zone.name}` : 'Toutes zones (démo)'}
        </Text>
      </StaggeredView>

      <StaggeredView delay={60}>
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
      </StaggeredView>

      {aiStatus ? (
        <StaggeredView delay={100}>
          <View
            style={[
              styles.aiBar,
              {
                backgroundColor: aiStatus.is_reachable
                  ? colors.successSoft
                  : colors.warningSoft,
                borderColor: aiStatus.is_reachable ? colors.success : colors.warning,
              },
            ]}
          >
            <Text style={[styles.aiTitle, { color: colors.textPrimary }]}>
              Ollama ({aiStatus.configured_model}) :{' '}
              {aiStatus.is_reachable
                ? aiStatus.model_available
                  ? 'Connecté'
                  : 'Connecté (modèle à vérifier)'
                : 'Hors ligne — file opérationnelle'}
            </Text>
          </View>
        </StaggeredView>
      ) : null}

      {loading && !stats ? (
        <View style={styles.skeletonGroup}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}

      {stats ? (
        <>
          <Text style={[styles.metaDate, { color: colors.textMuted }]}>
            Évalué le {formatCasablancaDate(stats.evaluated_at)} ({stats.timezone})
          </Text>

          <StaggeredView delay={140}>
            <View style={styles.kpiGrid}>
              <Card style={styles.kpiCard}>
                <CountUpText
                  value={stats.signals_received}
                  style={[styles.kpiVal, { color: colors.textPrimary }]}
                />
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  Signalements reçus
                </Text>
              </Card>
              <Card style={styles.kpiCard}>
                <CountUpText
                  value={stats.total_primary_incidents}
                  style={[styles.kpiVal, { color: colors.textPrimary }]}
                />
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  Incidents principaux
                </Text>
              </Card>
              <Card style={styles.kpiCard}>
                <CountUpText
                  value={stats.active_incidents}
                  style={[styles.kpiVal, { color: colors.warning }]}
                />
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  En cours (actifs)
                </Text>
              </Card>
              <Card style={styles.kpiCard}>
                <CountUpText
                  value={stats.closed_incidents}
                  style={[styles.kpiVal, { color: colors.success }]}
                />
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  Clôturés
                </Text>
              </Card>
            </View>
          </StaggeredView>

          <StaggeredView delay={190}>
            <Card style={styles.card}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Exclusions & Équipes
              </Text>
              <Text style={[styles.line, { color: colors.textPrimary }]}>
                Rejetés : {stats.excluded_rejected_count} • Doublons rattachés :{' '}
                {stats.excluded_duplicate_count}
              </Text>
              <Text style={[styles.line, { color: colors.textPrimary }]}>
                Équipes disponibles : {stats.teams.available} • En mission :{' '}
                {stats.teams.busy} • Indisponibles : {stats.teams.unavailable}
              </Text>
              <Text style={[styles.line, { color: colors.textPrimary }]}>
                Délai moyen prise en charge :{' '}
                {stats.pickup_delay.average_minutes !== null
                  ? `${stats.pickup_delay.average_minutes} min (${stats.pickup_delay.usable_count} cas)`
                  : 'Aucune donnée exploitable'}
              </Text>
              <Text style={[styles.line, { color: colors.textPrimary }]}>
                Durée moyenne d’intervention :{' '}
                {stats.intervention_duration.average_minutes !== null
                  ? `${stats.intervention_duration.average_minutes} min (${stats.intervention_duration.usable_count} cas)`
                  : 'Aucune donnée exploitable'}
              </Text>
            </Card>
          </StaggeredView>

          <StaggeredView delay={230}>
            <Card style={styles.card}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Par catégorie
              </Text>
              {stats.by_category.map((c) => (
                <View
                  key={c.code}
                  style={[styles.rowItem, { borderBottomColor: colors.borderLight }]}
                >
                  <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                    {c.label}
                  </Text>
                  <Text style={[styles.rowVal, { color: colors.navy }]}>{c.count}</Text>
                </View>
              ))}
            </Card>
          </StaggeredView>

          <StaggeredView delay={270}>
            <Card style={styles.card}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Par zone</Text>
              {stats.by_zone.map((z, idx) => (
                <View
                  key={idx}
                  style={[styles.rowItem, { borderBottomColor: colors.borderLight }]}
                >
                  <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                    {z.zone_name}
                  </Text>
                  <Text style={[styles.rowVal, { color: colors.navy }]}>{z.count}</Text>
                </View>
              ))}
            </Card>
          </StaggeredView>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, flexGrow: 1 },
  title: { ...typography.title },
  sub: { ...typography.caption, marginBottom: spacing.md },
  quickActions: { gap: spacing.sm, marginBottom: spacing.md },
  aiBar: {
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
  },
  aiTitle: { fontSize: 13, fontWeight: '700' },
  skeletonGroup: { gap: spacing.sm, marginBottom: spacing.md },
  metaDate: { fontSize: 12, marginBottom: spacing.sm },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  kpiCard: {
    width: '48%',
    padding: spacing.md,
  },
  kpiVal: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  kpiLabel: { fontSize: 12, marginTop: 2 },
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardTitle: { ...typography.subtitle, marginBottom: spacing.xs },
  line: { fontSize: 13, marginBottom: 4 },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  rowLabel: { fontSize: 14 },
  rowVal: { fontSize: 14, fontWeight: '700' },
});
