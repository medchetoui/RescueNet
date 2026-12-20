import React, { useCallback, useEffect, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

const RNMaps =
  Platform.OS === 'web'
    ? null
    : (require('react-native-maps') as typeof import('react-native-maps'));
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmptyState,
  ErrorState,
  IncidentCard,
  InputField,
  LoadingState,
  MapMarker,
  SecondaryButton,
} from '../../components';
import { IncidentStatus, IncidentSummary, RescueTeamType } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchIncidents } from '../../services/incidentsService';
import { fetchMissions, fetchTeams } from '../../services/missionsService';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<any, 'CoordinatorIncidents'>;

const STATUS_FILTERS: Array<{ value: '' | IncidentStatus; label: string }> = [
  { value: '', label: 'Tous' },
  { value: 'nouveau', label: 'Nouveaux' },
  { value: 'en_verification', label: 'Vérification' },
  { value: 'intervention_demandee', label: 'Demandés' },
  { value: 'equipe_affectee', label: 'Affectés' },
  { value: 'intervention_terminee', label: 'Terminés' },
  { value: 'cloture', label: 'Clôturés' },
];

export function CoordinatorIncidentsScreen({ route, navigation }: Props) {
  const initialUnlocated: boolean = Boolean(route.params?.initialUnlocated);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [statusFilter, setStatusFilter] = useState<'' | IncidentStatus>('');
  const [unlocatedOnly, setUnlocatedOnly] = useState<boolean>(initialUnlocated);
  const [search, setSearch] = useState('');
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [teamTypesByIncidentId, setTeamTypesByIncidentId] = useState<
    Record<string, RescueTeamType>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTeamTypes = useCallback(async () => {
    const [missions, teams] = await Promise.all([
      fetchMissions().catch(() => []),
      fetchTeams().catch(() => []),
    ]);
    const typeByTeamId = new Map<string, RescueTeamType>(
      teams.map((team): [string, RescueTeamType] => [team.id, team.team_type])
    );
    const nextTeamTypesByIncidentId: Record<string, RescueTeamType> = {};
    const seenIncidentIds = new Set<string>();
    missions.forEach((mission) => {
      if (seenIncidentIds.has(mission.incident_id)) return;
      seenIncidentIds.add(mission.incident_id);
      if (!mission.team_id) return;
      const teamType = typeByTeamId.get(mission.team_id);
      if (teamType) nextTeamTypesByIncidentId[mission.incident_id] = teamType;
    });
    setTeamTypesByIncidentId(nextTeamTypesByIncidentId);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTeamTypes();
    }, [loadTeamTypes])
  );

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [resp] = await Promise.all([
          fetchIncidents({
            status: statusFilter || undefined,
            unlocated: unlocatedOnly || undefined,
            search: search.trim() || undefined,
          }),
          isRefresh ? loadTeamTypes() : Promise.resolve(),
        ]);

        setIncidents(resp.results);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Impossible de charger les dossiers.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, unlocatedOnly, search, loadTeamTypes]
  );

  useEffect(() => {
    load();
  }, [load]);

  const locatedIncidents = incidents.filter(
    (i) => i.location?.latitude !== null && i.location?.longitude !== null
  );

  return (
    <View style={styles.root}>
      <View style={styles.controls}>
        <View style={styles.modeRow}>
          <SecondaryButton
            title="Vue Liste"
            onPress={() => setViewMode('list')}
            style={[
              styles.modeBtn,
              viewMode === 'list' ? { backgroundColor: colors.navySoft } : undefined,
            ] as never}
          />
          <SecondaryButton
            title="Vue Carte"
            onPress={() => setViewMode('map')}
            style={[
              styles.modeBtn,
              viewMode === 'map' ? { backgroundColor: colors.navySoft } : undefined,
            ] as never}
          />
          <SecondaryButton
            title={unlocatedOnly ? 'À localiser ✓' : 'À localiser'}
            tone={unlocatedOnly ? 'danger' : 'navy'}
            onPress={() => setUnlocatedOnly((v) => !v)}
            style={styles.modeBtn}
          />
        </View>

        <InputField
          label="Rechercher (référence ou repère)"
          value={search}
          onChangeText={setSearch}
          placeholder="INC-2026-..."
          containerStyle={{ marginBottom: spacing.xs }}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {STATUS_FILTERS.map((f) => (
            <SecondaryButton
              key={f.value || 'all'}
              title={f.label}
              onPress={() => setStatusFilter(f.value)}
              style={[
                styles.chip,
                statusFilter === f.value ? { backgroundColor: colors.navySoft } : undefined,
              ] as never}
            />
          ))}
        </ScrollView>
      </View>

      {loading && incidents.length === 0 ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}

      {viewMode === 'map' ? (
        <View style={{ flex: 1 }}>
          {locatedIncidents.length > 0 && RNMaps ? (
            <RNMaps.default
              style={{ flex: 1 }}
              initialRegion={{
                latitude: Number(locatedIncidents[0].location.latitude),
                longitude: Number(locatedIncidents[0].location.longitude),
                latitudeDelta: 0.06,
                longitudeDelta: 0.06,
              }}
            >
              {locatedIncidents.map((inc) => (
                <MapMarker
                  key={inc.id}
                  coordinate={{
                    latitude: Number(inc.location.latitude),
                    longitude: Number(inc.location.longitude),
                  }}
                  reference={inc.reference}
                  categoryLabel={inc.effective_type_label}
                  status={inc.status}
                  receivedAt={inc.received_at}
                  teamType={teamTypesByIncidentId[inc.id]}
                  onPressCallout={() =>
                    navigation.navigate('CoordinatorIncidentDetail', {
                      incidentId: inc.id,
                    })
                  }
                />
              ))}
            </RNMaps.default>
          ) : (
            <View style={{ padding: spacing.lg }}>
              <EmptyState
                title="Aucun repère géolocalisé pour ces filtres"
                subtitle="Basculez sur la vue Liste pour consulter les dossiers « À localiser »."
              />
            </View>
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        >
          {!loading && incidents.length === 0 ? (
            <EmptyState title="Aucun dossier correspondant aux filtres" />
          ) : null}
          {incidents.map((inc) => (
            <IncidentCard
              key={inc.id}
              incident={inc}
              teamType={teamTypesByIncidentId[inc.id]}
              onPress={() =>
                navigation.navigate('CoordinatorIncidentDetail', {
                  incidentId: inc.id,
                })
              }
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  controls: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  modeRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  modeBtn: { flex: 1, minHeight: 38, paddingHorizontal: spacing.xs },
  chip: { minHeight: 36, marginRight: spacing.xs, paddingHorizontal: spacing.md },
  listContent: { padding: spacing.lg },
});
