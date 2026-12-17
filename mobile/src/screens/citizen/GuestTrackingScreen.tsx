import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  EmergencyCallBar,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import { GuestTrackingResult } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { trackGuestIncident } from '../../services/incidentsService';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate, HISTORY_ACTION_LABELS } from '../../utils/constants';
import { guestTrackingSchema } from '../../utils/validation';

export function GuestTrackingScreen() {
  const { guestProofs, deleteGuestProof } = useDrafts();
  const [reference, setReference] = useState(guestProofs[0]?.reference || '');
  const [secret, setSecret] = useState(guestProofs[0]?.trackingSecret || '');
  const [result, setResult] = useState<GuestTrackingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (refArg?: string, secArg?: string) => {
    const r = refArg ?? reference;
    const s = secArg ?? secret;
    const parsed = guestTrackingSchema.safeParse({ reference: r, trackingSecret: s });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Champs requis.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await trackGuestIncident(r, s);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(
        extractApiErrorMessage(err, 'Référence ou preuve secrète invalide.')
      );
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteProof = (ref: string) => {
    // Section 3.3 : prévenir l'invité avant qu'il efface sa référence locale
    Alert.alert(
      'Effacer cette référence locale ?',
      'Une preuve perdue ne donne lieu à aucune recherche publique par date ou par lieu. Vous ne pourrez plus suivre ce dossier sans recopier la preuve.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Effacer',
          style: 'destructive',
          onPress: () => deleteGuestProof(ref),
        },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar />

      <View style={styles.card}>
        <Text style={styles.title}>Suivi d’un signalement invité</Text>
        <Text style={styles.caption}>
          La référence publique seule ne suffit jamais : la preuve secrète générée lors de
          l’envoi est obligatoire.
        </Text>

        {error ? <ErrorState message={error} /> : null}

        <InputField
          label="Référence (ex. INC-2026-0001)"
          value={reference}
          onChangeText={setReference}
          autoCapitalize="characters"
        />
        <InputField
          label="Preuve secrète de suivi"
          value={secret}
          onChangeText={setSecret}
          autoCapitalize="none"
        />

        <PrimaryButton
          title="Consulter le statut public"
          onPress={() => handleTrack()}
          loading={loading}
        />
      </View>

      {result ? (
        <View style={styles.resultCard}>
          <View style={styles.topRow}>
            <Text style={styles.ref}>{result.reference}</Text>
            <StatusBadge status={result.status} label={result.status_label} />
          </View>
          <Text style={styles.cat}>{result.incident_type_label}</Text>
          <Text style={styles.meta}>
            Reçu le {formatCasablancaDate(result.received_at)}
          </Text>
          <Text style={styles.timelineHeader}>Étapes publiques :</Text>
          {result.public_timeline.map((ev, idx) => (
            <Text key={idx} style={styles.timelineLine}>
              • {formatCasablancaDate(ev.server_timestamp)} —{' '}
              {HISTORY_ACTION_LABELS[ev.action] || ev.action}
            </Text>
          ))}
        </View>
      ) : null}

      {guestProofs.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.subtitle}>Références conservées sur ce téléphone</Text>
          {guestProofs.map((p) => (
            <View key={p.reference} style={styles.proofRow}>
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => {
                  setReference(p.reference);
                  setSecret(p.trackingSecret);
                  handleTrack(p.reference, p.trackingSecret);
                }}
              >
                <Text style={styles.proofRef}>{p.reference}</Text>
                <Text style={styles.proofMeta}>
                  {p.incidentTypeLabel} • {formatCasablancaDate(p.receivedAt)}
                </Text>
              </TouchableOpacity>
              <SecondaryButton
                title="Effacer"
                tone="danger"
                onPress={() => confirmDeleteProof(p.reference)}
                style={{ minHeight: 36, paddingHorizontal: spacing.sm }}
              />
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  title: { ...typography.title, color: colors.navy },
  subtitle: { ...typography.subtitle, marginBottom: spacing.sm },
  caption: { ...typography.caption, marginTop: 4, marginBottom: spacing.md },
  resultCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.navy,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { fontSize: 16, fontWeight: '800', color: colors.navy },
  cat: { ...typography.subtitle, marginTop: spacing.xs },
  meta: { ...typography.caption, marginTop: 2 },
  timelineHeader: { fontWeight: '700', marginTop: spacing.md, marginBottom: 4 },
  timelineLine: { fontSize: 13, color: colors.textPrimary, marginBottom: 3 },
  proofRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    gap: spacing.sm,
  },
  proofRef: { fontWeight: '700', color: colors.navy },
  proofMeta: { fontSize: 12, color: colors.textSecondary },
});
