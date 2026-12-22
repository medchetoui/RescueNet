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
            Signalement
          </Text>
          <Text style={[styles.heroText, { color: colors.textSecondary }]}>
            Décrivez les faits. Photo et GPS facultatifs.
          </Text>
          <PrimaryButton
            testID="start-report-button"
            title={isAuthenticated ? 'Signaler un incident' : 'Signaler sans compte'}
            variant="danger"
            icon={<Ionicons name="alert-circle-outline" size={19} color={colors.textOnAction} />}
            onPress={() => navigation.navigate('ReportStep1')}
          />
          <SecondaryButton
            title="Assistant vocal"
            onPress={() => navigation.navigate('VoiceAssistant')}
            style={{ marginTop: spacing.sm }}
          />
        </Card>
      </StaggeredView>

      {storageWarning ? (
        <StaggeredView delay={160}>
          <View style={[styles.warnBox, { backgroundColor: colors.warningSoft }]}>
            <Text style={[styles.warnText, { color: colors.textPrimary }]}>{storageWarning}</Text>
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
              Relisez avant de renvoyer. Aucun renvoi automatique.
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
                  <Text style={[styles.draftStatus, { color: colors.textSecondary }]}>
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

      {!isAuthenticated && (
        <StaggeredView delay={180}>
          <View style={styles.grid}>
            {[
              ['GuestTracking', 'Suivi invité' + (guestProofs.length ? ' (' + guestProofs.length + ')' : '')],
              ['Login', 'Connexion'],
              ['Profile', 'Paramètres'],
            ].map(([route, label]) => (
              <TouchableOpacity key={route} accessibilityRole="link" onPress={() => navigation.navigate(route)}>
                <Text style={[styles.link, { color: colors.textPrimary }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </StaggeredView>
      )}

      <StaggeredView delay={260}>
        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => navigation.navigate('HelpFaq')}
          style={styles.help}
        >
          <Ionicons name="help-circle-outline" size={20} color={colors.textPrimary} />
          <Text style={[styles.link, { color: colors.textPrimary }]}>Aide et FAQ</Text>
        </TouchableOpacity>
        <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>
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
  warnText: { fontSize: 13, fontWeight: '600' },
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
    minHeight: 44,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  draftTitle: { fontWeight: '700', fontSize: 14 },
  draftStatus: { fontSize: 12, fontWeight: '600' },
  draftDate: { fontSize: 11 },
  link: { paddingVertical: 12, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', gap: spacing.sm, marginBottom: spacing.lg },
  help: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  disclaimer: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
