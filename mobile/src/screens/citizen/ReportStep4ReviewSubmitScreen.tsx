import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmergencyCallBar,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import { LocalIncidentDraft } from '../../models/types';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate, INCIDENT_CATEGORIES } from '../../utils/constants';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportStep4'>;

export function ReportStep4ReviewSubmitScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { draftId } = route.params;
  const { drafts, transmitDraft, retryPhotoUpload, deleteDraft } = useDrafts();
  const initialDraft = drafts.find((d) => d.localId === draftId);

  const [submittedResult, setSubmittedResult] = useState<LocalIncidentDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const draft = submittedResult || initialDraft;
  const isReceived = draft?.transmissionStatus === 'received';

  useEffect(() => {
    if (isReceived) {
      navigation.setOptions({
        headerBackVisible: false,
        gestureEnabled: false,
      });
    }
  }, [isReceived, navigation]);

  if (!draft) {
    return (
      <View style={styles.container}>
        <ErrorState message="Dossier introuvable." />
        <SecondaryButton
          title="Retour à l’accueil"
          onPress={() => navigation.navigate('PublicHome')}
        />
      </View>
    );
  }

  const catLabel =
    INCIDENT_CATEGORIES.find((c) => c.code === draft.incidentType)?.label ||
    draft.incidentType;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const result = await transmitDraft(draft);
      setSubmittedResult(result);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryPhoto = async (uploadKey: string) => {
    setSubmitting(true);
    try {
      const updated = await retryPhotoUpload(draft.localId, uploadKey);
      if (updated) setSubmittedResult(updated);
    } finally {
      setSubmitting(false);
    }
  };

  const isMediaFailed = draft.transmissionStatus === 'media_failed';
  const isUnconfirmed = draft.transmissionStatus === 'unconfirmed';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar
        highlightUrgent={draft.injuries === 'oui' || draft.dangerLevel === 'eleve'}
        onOpenDirectory={() =>
          navigation.navigate('ContactsDirectory', {
            incidentId: draft.serverIncidentId,
            trackingSecret: draft.trackingSecret,
          })
        }
      />

      <Text style={styles.stepLabel}>Étape 4 / 4 — Relecture et envoi</Text>

      {/* État de transmission (Section 5.4 / EF-07) */}
      {submitting ? (
        <View style={[styles.statusBox, styles.statusSending]}>
          <Text style={styles.statusTitle}>Envoi en cours...</Text>
          <Text style={styles.statusSub}>
            Clé d’idempotence conservée localement pour éviter tout doublon.
          </Text>
        </View>
      ) : isReceived ? (
        <View style={[styles.statusBox, styles.statusOk]}>
          <Text style={styles.statusTitle}>Reçu par RescueNet</Text>
          <Text style={styles.refText}>Référence : {draft.serverReference}</Text>
          <Text style={styles.statusSub}>
            Reçu le {formatCasablancaDate(draft.serverReceivedAt)}. Cet accusé confirme la
            réception par le prototype, mais ne constitue pas un contact avec les secours
            officiels.
          </Text>
          {draft.trackingSecret ? (
            <View style={styles.secretBox}>
              <Text style={styles.secretTitle}>Preuve secrète de suivi invité</Text>
              <Text style={styles.secretVal} selectable>
                {draft.trackingSecret}
              </Text>
              <Text style={styles.secretHint}>
                Conservée localement dans votre espace sécurisé. Sans cette preuve, la
                consultation publique du dossier est impossible.
              </Text>
            </View>
          ) : null}
        </View>
      ) : isMediaFailed ? (
        <View style={[styles.statusBox, styles.statusWarn]}>
          <Text style={styles.statusTitle}>
            Dossier reçu ({draft.serverReference}) — Photo(s) en attente
          </Text>
          <Text style={styles.statusSub}>
            Votre signalement est bien enregistré sur le serveur. Seules les photos en échec
            doivent être réessayées ci-dessous.
          </Text>
        </View>
      ) : isUnconfirmed ? (
        <View style={[styles.statusBox, styles.statusWarn]}>
          <Text style={styles.statusTitle}>Réception non confirmée</Text>
          <Text style={styles.statusSub}>
            {draft.lastErrorMessage ||
              'Le serveur n’a pas confirmé la réception. Vérifiez votre connexion puis réessayez.'}
          </Text>
        </View>
      ) : null}

      {draft.lastErrorMessage && draft.transmissionStatus === 'pending_submission' ? (
        <ErrorState message={draft.lastErrorMessage} />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Récapitulatif</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Qualité / Catégorie</Text>
          <Text style={styles.val}>
            {draft.reportingCapacity} • {catLabel}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Récit</Text>
          <Text style={styles.val}>{draft.description || 'Aucun récit saisi'}</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Blessés / Danger / Effectif</Text>
          <Text style={styles.val}>
            Blessés : {draft.injuries} • Danger : {draft.dangerLevel} • Personnes :{' '}
            {draft.peopleCount !== null ? draft.peopleCount : 'Inconnu'}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Localisation</Text>
          <Text style={styles.val}>
            {draft.location.landmark || 'Sans repère texte'}
            {draft.location.latitude !== null && draft.location.longitude !== null
              ? ` (${draft.location.latitude.toFixed(4)}, ${draft.location.longitude.toFixed(4)})`
              : ''}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Photographies</Text>
          <Text style={styles.val}>
            {draft.photos.length === 0
              ? 'Aucune photo jointe'
              : `${draft.photos.length} photo(s)`}
          </Text>
          {draft.photos.map((p, idx) => (
            <View key={p.uploadKey} style={styles.photoStatusRow}>
              <Text style={styles.photoLine}>
                Photo {idx + 1} : {p.uploaded ? 'Transmise' : p.error || 'En attente'}
              </Text>
              {isMediaFailed && !p.uploaded ? (
                <SecondaryButton
                  title="Réessayer cette photo"
                  onPress={() => handleRetryPhoto(p.uploadKey)}
                  style={{ marginTop: spacing.xs }}
                />
              ) : null}
            </View>
          ))}
        </View>

        {!isReceived && !isMediaFailed ? (
          <View style={styles.editRow}>
            <SecondaryButton
              title="Modifier détails"
              onPress={() => navigation.navigate('ReportStep2', { draftId: draft.localId })}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title="Modifier lieu"
              onPress={() => navigation.navigate('ReportStep3', { draftId: draft.localId })}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}

        {!isReceived && !isMediaFailed ? (
          <PrimaryButton
            testID="submit-incident-button"
            title={
              isUnconfirmed
                ? 'Réessayer l’envoi (même dossier)'
                : 'Transmettre le signalement'
            }
            variant="danger"
            onPress={handleSubmit}
            loading={submitting}
            style={styles.submitBtn}
          />
        ) : null}

        {isReceived && draft.serverIncidentId ? (
          <View style={styles.postActions}>
            <PrimaryButton
              title="Voir les contacts utiles"
              onPress={() =>
                navigation.navigate('ContactsDirectory', {
                  incidentId: draft.serverIncidentId,
                  trackingSecret: draft.trackingSecret,
                })
              }
            />
            <SecondaryButton
              title="Retour à l’accueil"
              onPress={() => navigation.navigate('PublicHome')}
            />
          </View>
        ) : null}

        {!isReceived ? (
          <SecondaryButton
            title="Supprimer ce brouillon local"
            tone="danger"
            onPress={() => {
              Alert.alert(
                'Supprimer le brouillon',
                'Les informations locales non transmises seront effacées.',
                [
                  { text: 'Annuler', style: 'cancel' },
                  {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: async () => {
                      await deleteDraft(draft.localId);
                      navigation.navigate('PublicHome');
                    },
                  },
                ]
              );
            }}
            style={styles.delBtn}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  stepLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm },
  statusBox: { borderRadius: radii.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1 },
  statusSending: { backgroundColor: colors.infoSoft, borderColor: colors.info },
  statusOk: { backgroundColor: colors.successSoft, borderColor: colors.success },
  statusWarn: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
  statusTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  refText: { fontSize: 18, fontWeight: '800', color: colors.textPrimary, marginTop: 4 },
  statusSub: { fontSize: 13, color: colors.textPrimary, marginTop: 4 },
  secretBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radii.sm,
  },
  secretTitle: { fontSize: 12, fontWeight: '700', color: colors.navy },
  secretVal: { fontSize: 13, fontWeight: '700', color: colors.danger, marginVertical: 2 },
  secretHint: { fontSize: 11, color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  sectionTitle: { ...typography.subtitle, color: colors.textPrimary, marginBottom: spacing.sm },
  row: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  label: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  val: { ...typography.body, color: colors.textPrimary, marginTop: 2 },
  photoStatusRow: { marginTop: 4 },
  photoLine: { fontSize: 13, color: colors.textSecondary },
  editRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  submitBtn: { marginTop: spacing.md },
  postActions: { gap: spacing.sm, marginTop: spacing.md },
  delBtn: { marginTop: spacing.md },
});
