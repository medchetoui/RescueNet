import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AIAnalysisCard,
  ErrorState,
  IncidentTimeline,
  InputField,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  StatusBadge,
} from '../../components';
import {
  AIAnalysisItem,
  IncidentCategoryCode,
  IncidentDetail,
  IncidentSummary,
  RescueTeam,
} from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import {
  correctIncident,
  fetchIncidentDetail,
  fetchIncidents,
  reprocessIncidentAI,
  submitAIHumanDecision,
  transitionIncident,
} from '../../services/incidentsService';
import { assignMission, fetchTeams } from '../../services/missionsService';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate, INCIDENT_CATEGORIES } from '../../utils/constants';
import { RootStackParamList } from '../../navigation/types';
import { InsuranceTransferCard } from '../insurance/InsuranceTransferCard';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'CoordinatorIncidentDetail' | 'IncidentDetail'
>;

export function CoordinatorIncidentDetailScreen({ route }: Props) {
  const { incidentId } = route.params;
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [teams, setTeams] = useState<RescueTeam[]>([]);
  const [candidates, setCandidates] = useState<IncidentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modales métier
  const [reasonModal, setReasonModal] = useState<{
    mode: 'reject' | 'rectify' | 'intervention' | 'close';
    title: string;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');

  const [dupModalVisible, setDupModalVisible] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [dupReason, setDupReason] = useState('');

  const [correctModalVisible, setCorrectModalVisible] = useState(false);
  const [corrCategory, setCorrCategory] = useState<IncidentCategoryCode>('circulation');
  const [corrLandmark, setCorrLandmark] = useState('');
  const [corrReason, setCorrReason] = useState('');

  const [aiModifyTarget, setAiModifyTarget] = useState<AIAnalysisItem | null>(null);
  const [aiNote, setAiNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, teamList] = await Promise.all([
        fetchIncidentDetail(incidentId),
        fetchTeams('available').catch(() => []),
      ]);
      setIncident(detail);
      setTeams(teamList);
      setCorrCategory(detail.effective_type_code);
      setCorrLandmark(detail.location?.landmark || '');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger le dossier.'));
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTransition = async (
    targetStatus: IncidentDetail['status'],
    opts?: { reason?: string; parent_incident_id?: string; mission_instructions?: string }
  ) => {
    if (!incident) return;
    setBusy(true);
    try {
      const updated = await transitionIncident(incident.id, {
        target_status: targetStatus,
        version: incident.version,
        reason: opts?.reason,
        parent_incident_id: opts?.parent_incident_id,
        mission_instructions: opts?.mission_instructions,
      });
      setIncident(updated);
    } catch (err) {
      Alert.alert(
        'Action impossible',
        extractApiErrorMessage(err, 'Conflit ou transition refusée.')
      );
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleAssignTeam = async (missionId: string, missionVersion: number, teamId: string) => {
    setBusy(true);
    try {
      await assignMission(missionId, teamId, missionVersion);
      Alert.alert('Équipe affectée', 'La mission a été attribuée.');
      await load();
    } catch (err) {
      // Conflit 409 géré proprement + relecture
      Alert.alert(
        'Conflit ou erreur d’affectation',
        extractApiErrorMessage(err, 'Veuillez actualiser et vérifier la disponibilité.')
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const openDuplicateComparison = async () => {
    setDupModalVisible(true);
    try {
      const res = await fetchIncidents({});
      setCandidates(res.results.filter((i) => i.id !== incidentId && i.status !== 'doublon'));
    } catch {
      setCandidates([]);
    }
  };

  const latestAnalysis = incident?.ai_analyses?.[0];
  const activeMission = incident?.interventions?.find((m) =>
    ['requested', 'assigned', 'in_progress'].includes(m.status)
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      {loading && !incident ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {incident ? (
        <>
          {/* RÉCIT ORIGINAL (toujours séparé de l'avis IA) */}
          <View style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.ref}>{incident.reference}</Text>
              <StatusBadge status={incident.status} label={incident.status_label} />
            </View>
            <Text style={styles.cat}>{incident.effective_type_label}</Text>
            <Text style={styles.meta}>
              Qualité : {incident.reporting_capacity} • Reçu le{' '}
              {formatCasablancaDate(incident.received_at)} • v{incident.version}
            </Text>

            <View style={styles.splitSection}>
              <Text style={styles.sectionHeader}>RÉCIT ORIGINAL DU DÉCLARANT</Text>
              <Text style={styles.desc}>
                {incident.description || 'Aucun texte saisi.'}
              </Text>
              {incident.additional_info ? (
                <Text style={styles.meta}>Précisions : {incident.additional_info}</Text>
              ) : null}
              <Text style={styles.meta}>
                Blessés : {incident.injuries_label} | Danger : {incident.danger_level_label} |
                Effectif : {incident.people_count !== null ? incident.people_count : 'Inconnu'}
              </Text>
              <Text style={styles.meta}>
                Lieu : {incident.location?.landmark || 'Sans repère'}
                {incident.location?.zone_name ? ` (${incident.location.zone_name})` : ''}
              </Text>
            </View>

            {incident.parent_reference ? (
              <Text style={styles.dupNotice}>
                Rattaché comme doublon de : {incident.parent_reference}
              </Text>
            ) : null}

            <SecondaryButton
              title="Corriger les informations du dossier (avec motif)"
              onPress={() => setCorrectModalVisible(true)}
              style={{ marginTop: spacing.md }}
            />
          </View>

          {/* AVIS IA (OLLAMA / QWEN) CÔTE À CÔTE / SÉPARÉ */}
          <AIAnalysisCard
            analysis={latestAnalysis}
            busy={busy}
            onAccept={async (a) => {
              setBusy(true);
              try {
                await submitAIHumanDecision(a.id, { decision: 'accepted', note: 'Avis validé.' });
                await load();
              } finally {
                setBusy(false);
              }
            }}
            onModify={(a) => {
              setAiModifyTarget(a);
              setAiNote(a.human_decision_note || '');
            }}
            onReject={async (a) => {
              setBusy(true);
              try {
                await submitAIHumanDecision(a.id, {
                  decision: 'rejected',
                  note: 'Écarté après vérification humaine.',
                });
                await load();
              } finally {
                setBusy(false);
              }
            }}
            onReprocess={async () => {
              setBusy(true);
              try {
                await reprocessIncidentAI(incident.id);
                await load();
              } catch (err) {
                Alert.alert('Ollama', extractApiErrorMessage(err, 'Relance impossible.'));
              } finally {
                setBusy(false);
              }
            }}
          />

          {/* ACTIONS DE COORDINATION SELON L'ÉTAT */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Décisions de coordination</Text>

            {incident.status === 'nouveau' ? (
              <PrimaryButton
                title="Ouvrir la vérification"
                onPress={() => handleTransition('en_verification')}
                loading={busy}
              />
            ) : null}

            {incident.status === 'en_verification' ? (
              <View style={styles.btnCol}>
                <PrimaryButton
                  title="Valider et demander une intervention"
                  variant="success"
                  onPress={() => {
                    setReasonInput('');
                    setReasonModal({
                      mode: 'intervention',
                      title: 'Consigne pour l’intervention',
                    });
                  }}
                />
                <SecondaryButton
                  title="Comparer et lier comme doublon"
                  onPress={openDuplicateComparison}
                />
                <SecondaryButton
                  title="Rejeter le signalement (avec motif)"
                  tone="danger"
                  onPress={() => {
                    setReasonInput('');
                    setReasonModal({ mode: 'reject', title: 'Motif du rejet' });
                  }}
                />
              </View>
            ) : null}

            {incident.status === 'intervention_demandee' && activeMission ? (
              <View style={styles.btnCol}>
                <Text style={styles.subLabel}>
                  Affecter une équipe disponible (Mission v{activeMission.version}) :
                </Text>
                {teams.length === 0 ? (
                  <Text style={styles.meta}>Aucune équipe disponible actuellement.</Text>
                ) : (
                  teams.map((t) => (
                    <PrimaryButton
                      key={t.id}
                      title={`Affecter : ${t.name}`}
                      onPress={() =>
                        handleAssignTeam(activeMission.id, activeMission.version, t.id)
                      }
                      loading={busy}
                    />
                  ))
                )}
              </View>
            ) : null}

            {incident.status === 'intervention_terminee' ? (
              <PrimaryButton
                title="Contrôler le compte rendu et clôturer"
                variant="success"
                onPress={() => {
                  setReasonInput('');
                  setReasonModal({
                    mode: 'close',
                    title: 'Confirmation de clôture',
                  });
                }}
                loading={busy}
              />
            ) : null}

            {incident.status === 'rejete' || incident.status === 'doublon' ? (
              <SecondaryButton
                title="Rectifier le classement (retour en vérification)"
                tone="danger"
                onPress={() => {
                  setReasonInput('');
                  setReasonModal({
                    mode: 'rectify',
                    title: 'Motif de rectification exceptionnelle',
                  });
                }}
              />
            ) : null}
          </View>

          {/* ASSURANCE (accidents de circulation uniquement) */}
          {incident.effective_type_code === 'circulation' ? (
            <InsuranceTransferCard incident={incident} />
          ) : null}

          {/* CHRONOLOGIE */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Chronologie complète</Text>
            <IncidentTimeline events={incident.history_events} />
          </View>
        </>
      ) : null}

      {/* Modale motif générique */}
      <Modal visible={Boolean(reasonModal)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>{reasonModal?.title}</Text>
            <InputField
              label={
                reasonModal?.mode === 'intervention'
                  ? 'Consigne opérationnelle (facultatif)'
                  : 'Motif obligatoire'
              }
              value={reasonInput}
              onChangeText={setReasonInput}
              multiline
            />
            <View style={styles.modalBtns}>
              <SecondaryButton
                title="Annuler"
                onPress={() => setReasonModal(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Confirmer"
                onPress={async () => {
                  const m = reasonModal;
                  setReasonModal(null);
                  if (!m) return;
                  if (m.mode === 'intervention') {
                    await handleTransition('intervention_demandee', {
                      mission_instructions: reasonInput,
                    });
                  } else if (m.mode === 'reject') {
                    await handleTransition('rejete', { reason: reasonInput });
                  } else if (m.mode === 'close') {
                    await handleTransition('cloture', {
                      reason: reasonInput || 'Compte rendu validé.',
                    });
                  } else if (m.mode === 'rectify') {
                    await handleTransition('en_verification', { reason: reasonInput });
                  }
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modale comparaison doublons */}
      <Modal visible={dupModalVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.cardTitle}>Comparer et lier un doublon</Text>
            <Text style={styles.meta}>
              Sélectionnez le dossier principal conservé actif. Les deux historiques
              resteront intacts.
            </Text>
            {candidates.slice(0, 8).map((c) => (
              <SecondaryButton
                key={c.id}
                title={`${c.reference} — ${c.effective_type_label} (${c.location?.landmark || 'Sans repère'})`}
                onPress={() => setSelectedParentId(c.id)}
                style={[
                  { marginTop: spacing.xs },
                  selectedParentId === c.id ? { backgroundColor: colors.navySoft } : undefined,
                ] as never}
              />
            ))}
            <InputField
              label="Justification du rapprochement *"
              value={dupReason}
              onChangeText={setDupReason}
              multiline
              containerStyle={{ marginTop: spacing.md }}
            />
            <View style={styles.modalBtns}>
              <SecondaryButton
                title="Garder séparés"
                onPress={() => setDupModalVisible(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Rattacher comme doublon"
                variant="danger"
                onPress={async () => {
                  if (!selectedParentId || !dupReason.trim()) {
                    Alert.alert('Champs requis', 'Choisissez un dossier principal et un motif.');
                    return;
                  }
                  setDupModalVisible(false);
                  await handleTransition('doublon', {
                    parent_incident_id: selectedParentId,
                    reason: dupReason,
                  });
                }}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modale correction dossier */}
      <Modal visible={correctModalVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.cardTitle}>Corriger le dossier (tracé)</Text>
            <SelectField
              label="Catégorie validée"
              options={INCIDENT_CATEGORIES.map((c) => ({ value: c.code, label: c.label }))}
              value={corrCategory}
              onChange={setCorrCategory}
              horizontal
            />
            <InputField
              label="Repère / adresse"
              value={corrLandmark}
              onChangeText={setCorrLandmark}
            />
            <InputField
              label="Motif de la correction *"
              value={corrReason}
              onChangeText={setCorrReason}
              multiline
            />
            <View style={styles.modalBtns}>
              <SecondaryButton
                title="Annuler"
                onPress={() => setCorrectModalVisible(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Enregistrer"
                onPress={async () => {
                  if (!incident || !corrReason.trim()) {
                    Alert.alert('Motif obligatoire', 'Précisez le motif de correction.');
                    return;
                  }
                  setCorrectModalVisible(false);
                  setBusy(true);
                  try {
                    const updated = await correctIncident(incident.id, {
                      version: incident.version,
                      reason: corrReason,
                      validated_incident_type: corrCategory,
                      location: { landmark: corrLandmark },
                    });
                    setIncident(updated);
                  } catch (err) {
                    Alert.alert('Erreur', extractApiErrorMessage(err));
                  } finally {
                    setBusy(false);
                  }
                }}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modale modification avis IA */}
      <Modal visible={Boolean(aiModifyTarget)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Rectifier la proposition IA</Text>
            <InputField
              label="Note de rectification humaine *"
              value={aiNote}
              onChangeText={setAiNote}
              multiline
            />
            <View style={styles.modalBtns}>
              <SecondaryButton
                title="Annuler"
                onPress={() => setAiModifyTarget(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Enregistrer"
                onPress={async () => {
                  if (!aiModifyTarget) return;
                  const target = aiModifyTarget;
                  setAiModifyTarget(null);
                  setBusy(true);
                  try {
                    await submitAIHumanDecision(target.id, {
                      decision: 'modified',
                      note: aiNote || 'Ajusté par le coordinateur.',
                    });
                    await load();
                  } finally {
                    setBusy(false);
                  }
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { fontSize: 16, fontWeight: '800', color: colors.navy },
  cat: { ...typography.title, marginTop: spacing.xs },
  meta: { ...typography.caption, marginTop: 2 },
  splitSection: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.navy,
  },
  sectionHeader: { fontSize: 12, fontWeight: '800', color: colors.navy, marginBottom: 4 },
  desc: { ...typography.body, marginBottom: spacing.xs },
  dupNotice: { marginTop: spacing.sm, color: colors.danger, fontWeight: '700' },
  cardTitle: { ...typography.subtitle, marginBottom: spacing.sm },
  btnCol: { gap: spacing.sm },
  subLabel: { ...typography.label },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  modalBtns: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
