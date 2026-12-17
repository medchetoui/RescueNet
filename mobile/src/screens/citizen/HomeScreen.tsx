import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmergencyCallBar,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useDrafts } from '../../contexts/DraftsContext';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import { formatCasablancaDate, PROTOTYPE_DISCLAIMER } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'PublicHome'>;

export function HomeScreen({ navigation }: Props) {
  const { user, isAuthenticated } = useAuth();
  const { drafts, guestProofs, storageWarning } = useDrafts();

  const pendingDrafts = drafts.filter((d) => d.transmissionStatus !== 'received');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandHeader}>
        <Text style={styles.brandTitle}>RescueNet</Text>
        <Text style={styles.brandSub}>
          {isAuthenticated
            ? `Connecté : ${user?.display_name || user?.email}`
            : 'Mode invité (aucun compte requis)'}
        </Text>
      </View>

      <EmergencyCallBar
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <View style={[styles.heroCard, shadows.card]}>
        <Text style={styles.heroTitle}>Signaler un événement</Text>
        <Text style={styles.heroText}>
          Indiquez uniquement les faits que vous connaissez. Aucune photo ni position GPS
          exacte n’est obligatoire.
        </Text>
        <PrimaryButton
          testID="start-report-button"
          title={isAuthenticated ? 'Signaler un incident' : 'Signaler sans compte'}
          variant="danger"
          onPress={() => navigation.navigate('ReportStep1')}
        />
      </View>

      {storageWarning ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnText}>{storageWarning}</Text>
        </View>
      ) : null}

      {pendingDrafts.length > 0 ? (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Envois en attente / non confirmés ({pendingDrafts.length})
          </Text>
          <Text style={styles.sectionCaption}>
            Par sécurité, aucun ancien brouillon n’est renvoyé automatiquement. Appuyez pour
            relire et reprendre l’envoi.
          </Text>
          {pendingDrafts.map((d) => (
            <TouchableOpacity
              key={d.localId}
              style={styles.draftRow}
              onPress={() => navigation.navigate('ReportStep4', { draftId: d.localId })}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.draftTitle}>
                  {d.serverReference
                    ? `${d.serverReference} (photo en attente)`
                    : `Brouillon • ${d.incidentType}`}
                </Text>
                <Text style={styles.draftStatus}>
                  État :{' '}
                  {d.transmissionStatus === 'unconfirmed'
                    ? 'Réception non confirmée'
                    : d.transmissionStatus === 'media_failed'
                    ? 'Dossier reçu — photo à réessayer'
                    : 'Non transmis'}
                </Text>
                <Text style={styles.draftDate}>
                  Créé le {formatCasablancaDate(d.createdAt)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.navy} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <View style={styles.grid}>
        {isAuthenticated ? (
          <>
            <SecondaryButton
              title="Mon historique de dossiers"
              onPress={() => navigation.navigate('IncidentHistory')}
            />
            <SecondaryButton
              title="Avis internes"
              onPress={() => navigation.navigate('Notifications')}
            />
            <SecondaryButton
              title="Profil et paramètres"
              onPress={() => navigation.navigate('Profile')}
            />
          </>
        ) : (
          <>
            <SecondaryButton
              title={`Suivre un signalement invité${
                guestProofs.length > 0 ? ` (${guestProofs.length})` : ''
              }`}
              onPress={() => navigation.navigate('GuestTracking')}
            />
            <SecondaryButton
              title="Annuaire des contacts"
              onPress={() => navigation.navigate('ContactsDirectory')}
            />
            <SecondaryButton
              title="Se connecter / Créer un compte"
              onPress={() => navigation.navigate('Login')}
            />
            <SecondaryButton
              title="Paramètres serveur API"
              onPress={() => navigation.navigate('Profile')}
            />
          </>
        )}
      </View>

      <Text style={styles.disclaimer}>{PROTOTYPE_DISCLAIMER}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  brandHeader: { marginBottom: spacing.md },
  brandTitle: { fontSize: 26, fontWeight: '800', color: colors.navy },
  brandSub: { ...typography.caption, marginTop: 2 },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  heroTitle: { ...typography.title, color: colors.navy, marginBottom: spacing.xs },
  heroText: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
  warnBox: {
    backgroundColor: colors.warningSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warnText: { color: '#92400E', fontSize: 13, fontWeight: '600' },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.navy },
  sectionCaption: { ...typography.caption, marginTop: 2, marginBottom: spacing.sm },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  draftTitle: { fontWeight: '700', color: colors.textPrimary, fontSize: 14 },
  draftStatus: { fontSize: 12, color: colors.warning, fontWeight: '600' },
  draftDate: { fontSize: 11, color: colors.textMuted },
  grid: { gap: spacing.sm, marginBottom: spacing.lg },
  disclaimer: {
    ...typography.caption,
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
});
