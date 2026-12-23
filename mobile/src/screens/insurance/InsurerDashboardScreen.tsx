import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  EmptyState,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SkeletonCard,
} from '../../components';
import { useTheme } from '../../contexts/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { extractApiErrorMessage } from '../../services/api';
import {
  ClaimStatus,
  fetchClaims,
  InsuranceClaim,
  updateClaim,
} from '../../services/insuranceService';
import { spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'InsurerDashboard'>;

// Étape suivante autorisée et libellé du bouton (mêmes règles que le backend)
const NEXT: Record<ClaimStatus, { status: ClaimStatus; label: string } | null> = {
  pending: { status: 'dispatched', label: 'Envoyer le constatateur' },
  dispatched: { status: 'constat_done', label: 'Constat effectué' },
  constat_done: { status: 'closed', label: 'Clôturer le dossier' },
  closed: null,
};

function ClaimCard({ claim, onSaved }: { claim: InsuranceClaim; onSaved: (c: InsuranceClaim) => void }) {
  const { colors } = useTheme();
  const [name, setName] = useState(claim.constatateur_name);
  const [notes, setNotes] = useState(claim.notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = NEXT[claim.status];
  const meta = [styles.meta, { color: colors.textSecondary }];

  const save = async (status?: ClaimStatus) => {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await updateClaim(claim.id, {
          constatateur_name: name.trim(),
          notes,
          ...(status ? { status } : {}),
        })
      );
    } catch (err) {
      setError(
        status === 'dispatched' && !name.trim()
          ? 'Indiquez le nom du constatateur.'
          : extractApiErrorMessage(err, 'Enregistrement impossible.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {claim.incident_reference} — {claim.company_name}
      </Text>
      <Text style={meta}>Statut : {claim.status_label}</Text>
      {error ? <ErrorState message={error} /> : null}

      {next ? (
        <>
          <InputField label="Nom du constatateur" value={name} onChangeText={setName} />
          <InputField label="Notes / référence du constat" value={notes} onChangeText={setNotes} multiline />
          <PrimaryButton title={next.label} onPress={() => save(next.status)} loading={busy} />
          <SecondaryButton title="Enregistrer les notes" onPress={() => save()} style={styles.gap} />
        </>
      ) : (
        <>
          <Text style={meta}>Constatateur : {claim.constatateur_name}</Text>
          {claim.notes ? <Text style={meta}>{claim.notes}</Text> : null}
        </>
      )}
    </Card>
  );
}

export function InsurerDashboardScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [claims, setClaims] = useState<InsuranceClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClaims(await fetchClaims());
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger les dossiers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <SecondaryButton title="Mon profil" onPress={() => navigation.navigate('Profile')} style={styles.card} />
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {loading && claims.length === 0 ? <SkeletonCard /> : null}
      {!loading && !error && claims.length === 0 ? (
        <EmptyState title="Aucun dossier reçu" subtitle="Tirez vers le bas pour actualiser." />
      ) : null}
      {claims.map((c) => (
        <ClaimCard
          key={c.id}
          claim={c}
          onSaved={(updated) => setClaims((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, flexGrow: 1 },
  card: { marginBottom: spacing.md },
  title: { ...typography.subtitle, marginBottom: spacing.xs },
  meta: { ...typography.caption, marginBottom: spacing.sm },
  gap: { marginTop: spacing.sm },
});
