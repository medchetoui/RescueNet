import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ConfirmationDialog,
  ErrorState,
  InputField,
  LoadingState,
  PrimaryButton,
} from '../../components';
import { Mission } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchMissionDetail, recordMissionEvent } from '../../services/missionsService';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TeamMissionDetail'>;

export function TeamMissionDetailScreen({ route }: Props) {
  const { missionId } = route.params;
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

  const sendEvent = async (
    eventType: 'accepted' | 'observation' | 'completed',
    note?: string
  ) => {
    if (!mission) return;
    setBusy(true);
    try {
      const updated = await recordMissionEvent(mission.id, {
        event_type: eventType,
        version: mission.version,
        note,
      });
      setMission(updated);
      if (eventType === 'observation') setObsText('');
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

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      {loading && !mission ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {mission ? (
        <>
          <View style={styles.card}>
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

            {mission.status === 'assigned' ? (
              <PrimaryButton
                title="Prendre en charge la mission"
                variant="success"
                onPress={() => sendEvent('accepted', 'Équipe en route / prise en charge.')}
                loading={busy}
                style={{ marginTop: spacing.md }}
              />
            ) : null}

            {mission.status === 'in_progress' ? (
              <PrimaryButton
                title="Terminer l’intervention"
                variant="navy"
                onPress={() => setConfirmComplete(true)}
                loading={busy}
                style={{ marginTop: spacing.md }}
              />
            ) : null}
          </View>

          {(mission.status === 'assigned' || mission.status === 'in_progress') ? (
            <View style={styles.card}>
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
                  sendEvent('observation', obsText.trim());
                }}
                loading={busy}
              />
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.subTitle}>Fil d’observations et étapes</Text>
            {mission.events.map((ev) => (
              <View key={ev.id} style={styles.evRow}>
                <Text style={styles.evMeta}>
                  {formatCasablancaDate(ev.server_timestamp)} • {ev.author_label} ({ev.source})
                </Text>
                <Text style={styles.evNote}>{ev.note || ev.event_type}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <ConfirmationDialog
        visible={confirmComplete}
        title="Confirmer la fin de l’intervention"
        message="Cette action marque l’intervention comme terminée et la transmet au coordinateur pour contrôle de clôture."
        confirmLabel="Confirmer la fin"
        onConfirm={() => {
          setConfirmComplete(false);
          sendEvent('completed', obsText.trim() || 'Intervention terminée.');
        }}
        onCancel={() => setConfirmComplete(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  ref: { fontSize: 15, fontWeight: '800', color: colors.navy },
  title: { ...typography.title, marginTop: 2 },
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
  subTitle: { ...typography.subtitle, marginBottom: spacing.sm },
  evRow: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  evMeta: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  evNote: { fontSize: 14, color: colors.textPrimary, marginTop: 2 },
});
