import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrimaryButton, SecondaryButton } from '../../components';
import { IncidentDetail } from '../../models/types';
import { logIncidentContact } from '../../services/contactsService';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ManualShare'>;

export function ManualShareScreen({ route }: Props) {
  const incident: IncidentDetail = route.params.incident;
  const [includeCoordinates, setIncludeCoordinates] = useState(false);
  const [includeDescription, setIncludeDescription] = useState(true);
  const [shareLaunched, setShareLaunched] = useState(false);
  const [contactConfirmed, setContactConfirmed] = useState(false);

  // EF-12 : par défaut, masquer identité, photos et coordonnées précises
  const summaryText = useMemo(() => {
    const lines = [
      `Résumé d'incident RescueNet (${incident.reference})`,
      `Catégorie : ${incident.effective_type_label}`,
      `Date serveur : ${formatCasablancaDate(incident.received_at)}`,
      `Blessés : ${incident.injuries_label} | Danger : ${incident.danger_level_label}`,
      `Repère : ${incident.location?.landmark || incident.location?.zone_name || 'Non précisé'}`,
    ];
    if (includeCoordinates && incident.location?.latitude && incident.location?.longitude) {
      lines.push(`Coordonnées : ${incident.location.latitude}, ${incident.location.longitude}`);
    }
    if (includeDescription && incident.description) {
      lines.push(`Faits : ${incident.description}`);
    }
    lines.push('Note : Ceci est un résumé manuel préparé par l’utilisateur, sans prise en charge officielle automatique.');
    return lines.join('\n');
  }, [incident, includeCoordinates, includeDescription]);

  const handleLaunchShare = async () => {
    try {
      const result = await Share.share({ message: summaryText });
      if (result.action !== Share.dismissedAction) {
        setShareLaunched(true);
        await logIncidentContact(incident.id, {
          channel: 'share',
          action_status: 'partage_lance',
          note: 'Partage manuel lancé depuis le récapitulatif.',
        });
      }
    } catch {
      Alert.alert('Partage annulé', 'Le dossier reste intact.');
    }
  };

  const handleConfirmContact = async () => {
    try {
      await logIncidentContact(incident.id, {
        channel: 'share',
        action_status: 'contact_confirme',
        note: 'Contact confirmé manuellement par l’utilisateur.',
      });
      setContactConfirmed(true);
      Alert.alert('Trace enregistrée', 'Contact confirmé par vos soins.');
    } catch {
      Alert.alert('Erreur', 'Impossible d’enregistrer la trace pour le moment.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Prévisualisation avant partage</Text>
        <Text style={styles.caption}>
          Par défaut, votre identité, vos photos et vos coordonnées GPS exactes sont masquées.
        </Text>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Inclure le récit des faits</Text>
          <Switch value={includeDescription} onValueChange={setIncludeDescription} />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Inclure les coordonnées GPS exactes</Text>
          <Switch value={includeCoordinates} onValueChange={setIncludeCoordinates} />
        </View>

        <View style={styles.previewBox}>
          <Text style={styles.previewText}>{summaryText}</Text>
        </View>

        <PrimaryButton title="Partager manuellement" onPress={handleLaunchShare} />

        {shareLaunched && !contactConfirmed ? (
          <SecondaryButton
            title="Confirmer que le destinataire a bien été contacté"
            onPress={handleConfirmContact}
            style={styles.confirmBtn}
          />
        ) : null}

        {contactConfirmed ? (
          <Text style={styles.confirmedText}>
            Statut enregistré : Contact confirmé par l’utilisateur (ne prouve pas une intervention officielle).
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  title: { ...typography.title, color: colors.navy },
  caption: { ...typography.caption, marginTop: spacing.xs, marginBottom: spacing.md },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  switchLabel: { ...typography.body, flex: 1 },
  previewBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginVertical: spacing.md,
  },
  previewText: { fontSize: 13, color: colors.textPrimary, lineHeight: 20 },
  confirmBtn: { marginTop: spacing.md },
  confirmedText: {
    marginTop: spacing.md,
    color: colors.success,
    fontWeight: '600',
    fontSize: 13,
  },
});
