import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MissionCard,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { Mission } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchMissions } from '../../services/missionsService';
import { colors, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'TeamDashboard'>;

export function TeamDashboardScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchMissions();
      setMissions(data);
      setLastRefreshedAt(new Date().toISOString());
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger vos missions.'));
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
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Mes missions</Text>
          <Text style={styles.sub}>
            {user?.team ? user.team.name : 'Équipe d’intervention'}
          </Text>
          <Text style={styles.refreshTime}>
            Dernière actualisation :{' '}
            {lastRefreshedAt ? formatCasablancaDate(lastRefreshedAt) : '—'}
          </Text>
        </View>
        <SecondaryButton title="Actualiser" onPress={() => load(true)} />
      </View>

      {loading && missions.length === 0 ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}
      {!loading && !error && missions.length === 0 ? (
        <EmptyState
          title="Aucune mission attribuée"
          subtitle="Tirez vers le bas ou appuyez sur Actualiser pour vérifier les nouvelles affectations."
          icon="shield-checkmark-outline"
        />
      ) : null}

      {missions.map((m) => (
        <MissionCard
          key={m.id}
          mission={m}
          onPress={() => navigation.navigate('TeamMissionDetail', { missionId: m.id })}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  title: { ...typography.title, color: colors.navy },
  sub: { ...typography.caption, fontWeight: '600' },
  refreshTime: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
