import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  ConfirmationDialog,
  ErrorState,
  InputField,
  LoadingState,
  PrimaryButton,
  StaggeredView,
} from '../../components';
import { useTheme } from '../../contexts/ThemeContext';
import { Mission } from '../../models/types';
import { RootStackParamList } from '../../navigation/types';
import { extractApiErrorMessage } from '../../services/api';
import {
  fetchMissionDetail,
  recordMissionEvent,
  updateMissionStatus,
} from '../../services/missionsService';
import { radii, spacing, ThemeColors, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<RootStackParamList, 'TeamMissionDetail'>;

type DispatchStatusTarget = 'accepted' | 'en_route' | 'on_scene' | 'transporting' | 'completed';

const ACTIVE_STATUSES = [
  'assigned',
  'accepted',
  'en_route',
  'on_scene',
  'transporting',
  'in_progress',
];

const NEXT_STEP_CONFIG: Record<
  string,
  {
    status: DispatchStatusTarget;
    label: string;
    note: string;
    variant: 'success' | 'navy' | 'warning' | 'danger';
    confirm?: boolean;
  }
> = {
  assigned: {
    status: 'accepted',
    label: 'Accepter la mission',
    note: 'Prise en charge acceptée par l’équipe.',
    variant: 'success',
  },
  accepted: {
    status: 'en_route',
    label: 'En route',
    note: 'Équipe / ambulance en route vers le lieu.',
    variant: 'navy',
  },
  en_route: {
    status: 'on_scene',
    label: 'Arrivé sur place',
    note: 'Équipe arrivée sur place.',
    variant: 'warning',
  },
  on_scene: {
    status: 'transporting',
    label: 'Transport vers hôpital',
    note: 'Transport en cours vers l’hôpital.',
    variant: 'danger',
  },
  transporting: {
    status: 'completed',
    label: 'Mission terminée',
    note: 'Intervention et transport terminés.',
    variant: 'success',
    confirm: true,
  },
  in_progress: {
    status: 'completed',
    label: 'Mission terminée',
    note: 'Intervention terminée.',
    variant: 'success',
    confirm: true,
  },
};

export function TeamMissionDetailScreen({ route }: Props) {
  const { missionId } = route.params;
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [mission, setMission] = useState<Mission | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [obsText, setObsText] = useState('');
  const [confirmComplete, setConfirmComplete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMissionDetail(missionId);
      setMission(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger la mission.'));
    } finally {
      setLoading(false);
    }
  }, [missionId]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (target: DispatchStatusTarget, note?: string) => {
    if (!mission) return;
    setBusy(true);
    try {
      const updated = await updateMissionStatus(mission.id, {
        status: target,
        version: mission.version,
        note: note || obsText.trim() || undefined,
      });
      setMission(updated);
      if (target === 'completed') setObsText('');
    } catch (err) {
      Alert.alert(
        'Mise à jour impossible',
        extractApiErrorMessage(err, 'Conflit de version, relecture effectuée.')
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const sendObservation = async (note: string) => {
    if (!mission) return;
    setBusy(true);
    try {
      const updated = await recordMissionEvent(mission.id, {
        event_type: 'observation',
        version: mission.version,
        note,
      });
      setMission(updated);
      setObsText('');
    } catch (err) {
      Alert.alert(
        'Mise à jour impossible',
        extractApiErrorMessage(err, 'Conflit de version, relecture effectuée.')
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const nextStep = mission ? NEXT_STEP_CONFIG[mission.status] : undefined;
  const isActive = mission ? ACTIVE_STATUSES.includes(mission.status) : false;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      {loading && !mission ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {mission ? (
        <>
          <StaggeredView delay={0}>
            <Card elevated style={styles.card}>
              <Text style={styles.ref}>{mission.incident_reference}</Text>
              <Text style={styles.title}>{mission.incident_type_label}</Text>
              <Text style={styles.status}>Statut mission : {mission.status_label}</Text>

              <View style={styles.infoBox}>
                <Text style={styles.infoLine}>
                  Repère : {mission.location_summary?.landmark || 'Non précisé'}
                </Text>
                {mission.location_summary?.has_coordinates ? (
                  <Text style={styles.infoLine}>
                    Coordonnées : {mission.location_summary.latitude},{' '}
                    {mission.location_summary.longitude}
                  </Text>
                ) : null}
                <Text style={styles.infoLine}>
                  Danger déclaré : {mission.danger_level_label} • Blessés :{' '}
                  {mission.injuries_label}
                </Text>
                {mission.instructions ? (
                  <Text style={styles.instructions}>
                    Consigne coordinateur : {mission.instructions}
                  </Text>
                ) : null}
              </View>

              {nextStep ? (
                <PrimaryButton
                  title={nextStep.label}
                  variant={nextStep.variant}
                  onPress={() => {
                    if (nextStep.confirm) {
                      setConfirmComplete(true);
                    } else {
                      changeStatus(nextStep.status, nextStep.note);
                    }
                  }}
                  loading={busy}
                  style={{ marginTop: spacing.md }}
                />
              ) : null}
            </Card>
          </StaggeredView>

          {isActive ? (
            <StaggeredView delay={60}>
              <Card style={styles.card}>
                <Text style={styles.subTitle}>Ajouter une observation terrain</Text>
                <InputField
                  label="Observation datée"
                  value={obsText}
                  onChangeText={setObsText}
                  multiline
                  placeholder="Situation constatée sur place, accès, besoins..."
                />
                <PrimaryButton
                  title="Enregistrer l’observation"
                  onPress={() => {
                    if (!obsText.trim()) {
                      Alert.alert('Champ vide', 'Saisissez une observation avant de valider.');
                      return;
                    }
                    sendObservation(obsText.trim());
                  }}
                  loading={busy}
                />
              </Card>
            </StaggeredView>
          ) : null}

          <StaggeredView delay={120}>
            <Card style={styles.card}>
              <Text style={styles.subTitle}>Fil d’observations et étapes</Text>
              {mission.events.map((ev) => (
                <View key={ev.id} style={styles.evRow}>
                  <Text style={styles.evMeta}>
                    {formatCasablancaDate(ev.server_timestamp)} • {ev.author_label} ({ev.source})
                  </Text>
                  <Text style={styles.evNote}>{ev.note || ev.event_type}</Text>
                </View>
              ))}
            </Card>
          </StaggeredView>
        </>
      ) : null}

      <ConfirmationDialog
        visible={confirmComplete}
        title="Confirmer la fin de l’intervention"
        message="Cette action marque l’intervention comme terminée et remet l’équipe disponible pour de nouvelles missions."
        confirmLabel="Confirmer la fin"
        onConfirm={() => {
          setConfirmComplete(false);
          changeStatus('completed', obsText.trim() || 'Intervention terminée.');
        }}
        onCancel={() => setConfirmComplete(false)}
      />
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
    card: {
      marginBottom: spacing.md,
    },
    ref: { fontSize: 15, fontWeight: '800', color: colors.navy },
    title: { ...typography.title, color: colors.textPrimary, marginTop: 2 },
    status: { fontSize: 14, fontWeight: '700', color: colors.info, marginTop: 4 },
    infoBox: {
      marginTop: spacing.md,
      padding: spacing.md,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radii.sm,
      gap: 4,
    },
    infoLine: { fontSize: 14, color: colors.textPrimary },
    instructions: { fontSize: 14, fontWeight: '700', color: colors.navy, marginTop: 4 },
    subTitle: { ...typography.subtitle, color: colors.textPrimary, marginBottom: spacing.sm },
    evRow: {
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    evMeta: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
    evNote: { fontSize: 14, color: colors.textPrimary, marginTop: 2 },
  });
