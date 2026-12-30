import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  StaggeredView,
  EmergencyCallBar,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SelectField,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import { DangerLevelValue, InjuriesValue, LocalPhotoPending } from '../../models/types';
import { generateRandomSecret } from '../../storage/secureStorage';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../../theme';
import { DANGER_OPTIONS, INJURIES_OPTIONS } from '../../utils/constants';
import { incidentDescriptionSchema } from '../../utils/validation';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportStep2'>;
const MAX_PHOTOS = 3;
const MAX_BYTES = 5 * 1024 * 1024;

export function ReportStep2DetailsScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { draftId } = route.params;
  const { drafts, saveDraft } = useDrafts();
  const draft = drafts.find((d) => d.localId === draftId);

  const [description, setDescription] = useState(draft?.description || '');
  const [additionalInfo, setAdditionalInfo] = useState(draft?.additionalInfo || '');
  const [peopleCountText, setPeopleCountText] = useState(
    draft?.peopleCount !== null && draft?.peopleCount !== undefined
      ? String(draft.peopleCount)
      : ''
  );
  const [injuries, setInjuries] = useState<InjuriesValue>(draft?.injuries || 'inconnu');
  const [dangerLevel, setDangerLevel] = useState<DangerLevelValue>(
    draft?.dangerLevel || 'inconnu'
  );
  const [photos, setPhotos] = useState<LocalPhotoPending[]>(draft?.photos || []);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsInsurance, setNeedsInsurance] = useState(draft?.needsInsurance ?? false);
  const [insuranceCompany, setInsuranceCompany] = useState(draft?.insuranceCompany ?? '');

  if (!draft) {
    return (
      <View style={styles.container}>
        <ErrorState message="Signalement déjà transmis ou brouillon expiré." />
        <PrimaryButton
          title="Retour à l’accueil"
          onPress={() => navigation.navigate('PublicHome')}
        />
      </View>
    );
  }

  const urgentHighlight = injuries === 'oui' || dangerLevel === 'eleve';

  const handlePickPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert('Limite atteinte', 'Maximum 3 photographies par signalement.');
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      // ENF-06 : le refus de permission laisse le parcours minimal disponible
      Alert.alert(
        'Permission refusée',
        'Vous pouvez continuer et envoyer votre signalement sans photographie.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];

    try {
      // Optimiser l'image avant l'envoi (max 1600px de large, JPEG 80%)
      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: Math.min(asset.width || 1600, 1600) } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );
      const sizeEst = asset.fileSize || 500_000;
      if (sizeEst > MAX_BYTES * 2) {
        Alert.alert('Image trop volumineuse', 'Choisissez une image plus légère (max 5 Mo).');
        return;
      }
      const uploadKey = await generateRandomSecret(12);
      setPhotos((prev) => [
        ...prev,
        {
          uploadKey,
          uri: manipulated.uri,
          mimeType: 'image/jpeg',
          sizeBytes: sizeEst,
          uploaded: false,
        },
      ]);
    } catch {
      Alert.alert('Erreur photo', 'Impossible de préparer cette image.');
    }
  };

  const handleRemovePhoto = (uploadKey: string) => {
    setPhotos((prev) => prev.filter((p) => p.uploadKey !== uploadKey));
  };

  const handleNext = async () => {
    setErrorMsg(null);
    const parsed = incidentDescriptionSchema.safeParse({
      description,
      additionalInfo,
      peopleCountText,
      injuries,
      dangerLevel,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Vérifiez les champs saisis.');
      return;
    }

    const updated = {
      ...draft,
      description: parsed.data.description,
      additionalInfo: parsed.data.additionalInfo,
      // Jamais convertir un champ vide en 0 (section 3.4)
      peopleCount:
        parsed.data.peopleCountText === '' ? null : Number(parsed.data.peopleCountText),
      injuries: parsed.data.injuries,
      dangerLevel: parsed.data.dangerLevel,
      photos,
      needsInsurance: draft.incidentType === 'circulation' && needsInsurance,
      insuranceCompany: needsInsurance ? insuranceCompany.trim() : '',
    };
    await saveDraft(updated);
    navigation.navigate('ReportStep3', { draftId: draft.localId });
  };

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
    >
      <EmergencyCallBar
        highlightUrgent={urgentHighlight}
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <StaggeredView delay={60}>
        <Text style={styles.stepLabel}>Étape 2 / 4 — Description et gravité observée</Text>
      </StaggeredView>

      <Card>
        {errorMsg ? <ErrorState message={errorMsg} /> : null}

        <InputField
          label="Faits observés"
          helperText={`Facultatif · ${description.length}/2000`}
          value={description}
          onChangeText={(t) => setDescription(t.slice(0, 2000))}
          multiline
          placeholder="Décrivez les faits."
        />

        <InputField
          label="Précisions"
          helperText={`Facultatif · ${additionalInfo.length}/500`}
          value={additionalInfo}
          onChangeText={(t) => setAdditionalInfo(t.slice(0, 500))}
          multiline
          placeholder="Accès, véhicule, direction…"
        />

        <InputField
          label="Personnes"
          value={peopleCountText}
          onChangeText={setPeopleCountText}
          keyboardType="number-pad"
          placeholder="Inconnu"
          helperText="Laissez vide si le nombre est inconnu."
        />

        <SelectField
          label="Y a-t-il des blessés ?"
          options={INJURIES_OPTIONS}
          value={injuries}
          onChange={setInjuries}
          horizontal
        />

        <SelectField
          label="Niveau de danger perçu"
          options={DANGER_OPTIONS}
          value={dangerLevel}
          onChange={setDangerLevel}
          horizontal
        />

        {draft.incidentType === 'circulation' ? (
          <View style={styles.photoSection}>
            <TouchableOpacity
              onPress={() => setNeedsInsurance((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: needsInsurance }}
              style={styles.checkRow}
            >
              <Ionicons
                name={needsInsurance ? 'checkbox' : 'square-outline'}
                size={24}
                color={colors.navy}
              />
              <Text style={styles.photoTitle}>Besoin d’un constatateur / assurance ?</Text>
            </TouchableOpacity>
            {needsInsurance ? (
              <InputField
                label="Compagnie d’assurance"
                value={insuranceCompany}
                onChangeText={(t) => setInsuranceCompany(t.slice(0, 120))}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.photoSection}>
          <Text style={styles.photoTitle}>
            Photos facultatives ({photos.length}/{MAX_PHOTOS})
          </Text>
          <Text style={styles.photoHint}>
            Restez à distance du danger.
          </Text>

          <View style={styles.photoGrid}>
            {photos.map((p) => (
              <View key={p.uploadKey} style={styles.thumbWrap}>
                <Image source={{ uri: p.uri }} style={styles.thumb} />
                <TouchableOpacity
                  onPress={() => handleRemovePhoto(p.uploadKey)}
                  style={styles.removeBadge}
                >
                  <Ionicons name="close" size={14} color={colors.textOnAction} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {photos.length < MAX_PHOTOS ? (
            <SecondaryButton
              title="Ajouter une photo (5 Mo max.)"
              onPress={handlePickPhoto}
            />
          ) : null}
        </View>

        <PrimaryButton
          title="Continuer vers la localisation"
          onPress={handleNext}
          style={styles.nextBtn}
        />
      </Card>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  stepLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm },
  photoSection: { marginTop: spacing.sm, marginBottom: spacing.md },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  photoTitle: { ...typography.label },
  photoHint: { ...typography.caption, color: colors.textSecondary, marginTop: 2, marginBottom: spacing.sm },
  photoGrid: { flexWrap: 'wrap', flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  thumbWrap: { position: 'relative' },
  thumb: { width: 84, height: 84, borderRadius: radii.sm, backgroundColor: colors.borderLight },
  removeBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: colors.danger,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: { marginTop: spacing.sm },
});
