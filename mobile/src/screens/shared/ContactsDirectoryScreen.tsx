import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmptyState,
  ErrorState,
  SkeletonCard,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { ServiceProvider } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import { fetchContacts, logIncidentContact } from '../../services/contactsService';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<any, 'ContactsDirectory'>;

export function ContactsDirectoryScreen({ route }: Props) {
  const incidentId: string | undefined = route.params?.incidentId;
  const trackingSecret: string | undefined = route.params?.trackingSecret;
  const initialCategory: string | undefined = route.params?.serviceCategory;

  const [contacts, setContacts] = useState<ServiceProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchContacts(
        initialCategory ? { service_category: initialCategory } : undefined
      );
      setContacts(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger l’annuaire.'));
    } finally {
      setLoading(false);
    }
  }, [initialCategory]);

  useEffect(() => {
    load();
  }, [load]);

  const openDialer = async (provider?: ServiceProvider) => {
    const number =
      provider?.verification_status === 'verified' && provider.verified_phone_number
        ? provider.verified_phone_number
        : '';
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      // ignore on devices without telephony
    }
    if (incidentId) {
      logIncidentContact(incidentId, {
        service_provider_id: provider?.id || null,
        channel: 'dialer',
        action_status: 'composeur_ouvert',
        tracking_secret: trackingSecret,
      }).catch(() => undefined);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Annuaire configurable (Prototype)</Text>
        <Text style={styles.noticeText}>
          Les contacts sans vérification officielle affichent « Contact non vérifié ». Aucun
          numéro officiel n’est inventé ou présumé disponible.
        </Text>
        <PrimaryButton
          title="Ouvrir le téléphone (sans numéro prérempli)"
          variant="danger"
          onPress={() => openDialer(undefined)}
          style={styles.directBtn}
        />
      </View>

      {loading ? <SkeletonCard /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && contacts.length === 0 ? (
        <EmptyState onRetry={() => load()} title="Aucun contact configuré" />
      ) : null}

      {contacts.map((c) => {
        const verified = c.verification_status === 'verified' && Boolean(c.verified_phone_number);
        return (
          <View key={c.id} style={styles.card}>
            <Text style={styles.cat}>{c.category_label}</Text>
            <Text style={styles.name}>{c.display_name}</Text>
            <Text style={[styles.contactVal, !verified && styles.unverified]}>
              {verified ? c.verified_phone_number : 'Contact non vérifié'}
            </Text>
            {c.zone_name ? <Text style={styles.meta}>Zone : {c.zone_name}</Text> : null}
            <Text style={styles.meta}>
              Source : {c.verification_source || 'Non renseignée'}
              {c.last_verified_at ? ` • Vérifié le ${c.last_verified_at}` : ''}
            </Text>
            {c.notes ? <Text style={styles.notes}>{c.notes}</Text> : null}

            <SecondaryButton
              title={verified ? `Composer ${c.verified_phone_number}` : 'Ouvrir le téléphone'}
              tone={verified ? 'navy' : 'danger'}
              onPress={() => openDialer(c)}
              style={styles.cardBtn}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  notice: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  noticeTitle: {
    fontWeight: '700',
    color: colors.dangerDark,
    fontSize: 15,
  },
  noticeText: {
    ...typography.caption,
    color: colors.textPrimary,
    marginTop: 4,
  },
  directBtn: {
    marginTop: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cat: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  name: {
    ...typography.subtitle,
    marginTop: 2,
  },
  contactVal: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.success,
    marginTop: spacing.xs,
  },
  unverified: {
    color: colors.danger,
  },
  meta: {
    ...typography.caption,
    marginTop: 2,
  },
  notes: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    fontStyle: 'italic',
  },
  cardBtn: {
    marginTop: spacing.sm,
  },
});
