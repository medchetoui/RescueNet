import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  EmergencyCallBar,
  PrimaryButton,
  SecondaryButton,
  StaggeredView,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useDrafts } from '../../contexts/DraftsContext';
import { useTheme } from '../../contexts/ThemeContext';
import { radii, spacing, typography } from '../../theme';
import { formatCasablancaDate, PROTOTYPE_DISCLAIMER } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'PublicHome'>;

export function HomeScreen({ navigation }: Props) {
  const { user, isAuthenticated } = useAuth();
  const { drafts, guestProofs, storageWarning } = useDrafts();
  const { colors } = useTheme();

  const pendingDrafts = drafts.filter((d) => d.transmissionStatus !== 'received');

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
    >
      <StaggeredView delay={0}>
        <View style={styles.brandHeader}>
          <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>RescueNet</Text>
          <Text style={[styles.brandSub, { color: colors.textSecondary }]}>
            {isAuthenticated
              ? `Connecté : ${user?.display_name || user?.email}`
              : 'Mode invité (aucun compte requis)'}
          </Text>
        </View>
      </StaggeredView>

      <StaggeredView delay={60}>
        <EmergencyCallBar
          onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
        />
      </StaggeredView>

      <StaggeredView delay={120}>
        <Card elevated style={styles.heroCard}>
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            Signaler un événement
          </Text>
          <Text style={[styles.heroText, { color: colors.textSecondary }]}>
            Indiquez uniquement les faits que vous connaissez. Aucune photo ni position GPS
            exacte n’est obligatoire.
          </Text>
          <PrimaryButton
            testID="start-report-button"
            title={isAuthenticated ? 'Signaler un incident' : 'Signaler sans compte'}
            variant="danger"
            icon={<Ionicons name="alert-circle-outline" size={19} color="#FFFFFF" />}
            onPress={() => navigation.navigate('ReportStep1')}
          />
          <SecondaryButton
            title="Assistant vocal IA guidé (Démo Qwen)"
            onPress={() => navigation.navigate('VoiceAssistant')}
            style={{ marginTop: spacing.sm }}
          />
        </Card>
      </StaggeredView>

      {storageWarning ? (
        <StaggeredView delay={160}>
          <View style={[styles.warnBox, { backgroundColor: colors.warningSoft }]}>
            <Text style={styles.warnText}>{storageWarning}</Text>
          </View>
        </StaggeredView>
      ) : null}

      {pendingDrafts.length > 0 ? (
        <StaggeredView delay={180}>
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.warning,
              },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Envois en attente / non confirmés ({pendingDrafts.length})
            </Text>
            <Text style={[styles.sectionCaption, { color: colors.textSecondary }]}>
              Par sécurité, aucun ancien brouillon n’est renvoyé automatiquement. Appuyez pour
              relire et reprendre l’envoi.
            </Text>
            {pendingDrafts.map((d) => (
              <TouchableOpacity
                key={d.localId}
                style={[styles.draftRow, { borderTopColor: colors.borderLight }]}
                onPress={() => navigation.navigate('ReportStep4', { draftId: d.localId })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.draftTitle, { color: colors.textPrimary }]}>
                    {d.serverReference
                      ? `${d.serverReference} (photo en attente)`
                      : `Brouillon • ${d.incidentType}`}
                  </Text>
                  <Text style={[styles.draftStatus, { color: colors.warning }]}>
                    État :{' '}
                    {d.transmissionStatus === 'unconfirmed'
                      ? 'Réception non confirmée'
                      : d.transmissionStatus === 'media_failed'
                      ? 'Dossier reçu — photo à réessayer'
                      : 'Non transmis'}
                  </Text>
                  <Text style={[styles.draftDate, { color: colors.textMuted }]}>
                    Créé le {formatCasablancaDate(d.createdAt)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            ))}
          </View>
        </StaggeredView>
      ) : null}

      <StaggeredView delay={220}>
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
      </StaggeredView>

      <StaggeredView delay={260}>
        <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
          {PROTOTYPE_DISCLAIMER}
        </Text>
      </StaggeredView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, flexGrow: 1 },
  brandHeader: { marginBottom: spacing.md },
  brandTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  brandSub: { ...typography.caption, marginTop: 2 },
  heroCard: {
    marginBottom: spacing.md,
  },
  heroTitle: { ...typography.title, marginBottom: spacing.xs },
  heroText: { ...typography.body, marginBottom: spacing.md },
  warnBox: {
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warnText: { color: '#92400E', fontSize: 13, fontWeight: '600' },
  sectionCard: {
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionCaption: { ...typography.caption, marginTop: 2, marginBottom: spacing.sm },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  draftTitle: { fontWeight: '700', fontSize: 14 },
  draftStatus: { fontSize: 12, fontWeight: '600' },
  draftDate: { fontSize: 11 },
  grid: { gap: spacing.sm, marginBottom: spacing.lg },
  disclaimer: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
