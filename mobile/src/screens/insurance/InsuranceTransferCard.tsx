import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Card, ErrorState, InputField, PrimaryButton } from '../../components';
import { useTheme } from '../../contexts/ThemeContext';
import { IncidentDetail } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { createClaim, fetchClaims, InsuranceClaim } from '../../services/insuranceService';
import { spacing, typography } from '../../theme';

// Compte fictif créé par seed_demo
const DEMO_INSURER = 'assurance1@rescuenet.demo';

export function InsuranceTransferCard({ incident }: { incident: IncidentDetail }) {
  const { colors } = useTheme();
  const [claims, setClaims] = useState<InsuranceClaim[]>([]);
  const [company, setCompany] = useState(incident.insurance_company || '');
  const [email, setEmail] = useState(DEMO_INSURER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setClaims(await fetchClaims(incident.id));
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de lire le dossier d’assurance.'));
    }
  }, [incident.id]);

  useEffect(() => {
    load();
  }, [load]);

  const transfer = async () => {
    if (!company.trim() || !email.trim()) {
      setError('Indiquez la compagnie et le courriel de l’assurance.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createClaim({
        incident: incident.id,
        company_name: company.trim(),
        insurer_email: email.trim(),
      });
      await load();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Transfert impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const hasOpenClaim = claims.some((c) => c.status !== 'closed');
  const meta = [styles.meta, { color: colors.textSecondary }];

  return (
    <Card style={styles.card}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Assurance (simulation)</Text>
      {incident.needs_insurance ? (
        <Text style={meta}>Le déclarant demande un constatateur.</Text>
      ) : null}
      {error ? <ErrorState message={error} /> : null}

      {claims.map((c) => (
        <Text key={c.id} style={meta}>
          {c.company_name} : {c.status_label}
          {c.constatateur_name ? ` (${c.constatateur_name})` : ''}
        </Text>
      ))}

      {!hasOpenClaim ? (
        <>
          <InputField label="Compagnie d’assurance" value={company} onChangeText={setCompany} />
          <InputField
            label="Courriel du compte assurance"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <PrimaryButton title="Transférer à une assurance" onPress={transfer} loading={busy} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  title: { ...typography.subtitle, marginBottom: spacing.sm },
  meta: { ...typography.caption, marginBottom: spacing.sm },
});
