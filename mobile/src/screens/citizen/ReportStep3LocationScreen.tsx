import React, { useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';

const RNMaps =
  Platform.OS === 'web'
    ? null
    : (require('react-native-maps') as typeof import('react-native-maps'));
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmergencyCallBar,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useDrafts } from '../../contexts/DraftsContext';
import { LocationSource } from '../../models/types';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportStep3'>;

// Centre par défaut : Casablanca (uniquement pour cadrage initial de carte)
const DEFAULT_REGION = {
  latitude: 33.589886,
  longitude: -7.603869,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

export function ReportStep3LocationScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { draftId } = route.params;
  const { drafts, saveDraft } = useDrafts();
  const { zones } = useAuth();
  const draft = drafts.find((d) => d.localId === draftId);

  const [latitude, setLatitude] = useState<number | null>(
    draft?.location.latitude ?? null
  );
  const [longitude, setLongitude] = useState<number | null>(
    draft?.location.longitude ?? null
  );
  const [source, setSource] = useState<LocationSource>(
    draft?.location.source || 'text_only'
  );
  const [accuracy, setAccuracy] = useState<number | null>(
    draft?.location.accuracyMeters ?? null
  );
  const [landmark, setLandmark] = useState(draft?.location.landmark || '');
  const [zoneId, setZoneId] = useState<number | null>(draft?.location.zoneId ?? null);
  const [isConfirmed, setIsConfirmed] = useState<boolean>(
    draft?.location.isConfirmed || false
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const mapRef = useRef<{ animateToRegion: (r: typeof DEFAULT_REGION, d?: number) => void } | null>(null);

  const zoomToCoord = (lat: number, lon: number) => {
    mapRef.current?.animateToRegion(
      {
        latitude: lat,
        longitude: lon,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      },
      600
    );
  };

  if (!draft) {
    return (
      <View style={styles.container}>
        <ErrorState message="Ce signalement a déjà été transmis ou le brouillon a expiré." />
        <PrimaryButton
          title="Retour à l’accueil"
          onPress={() => navigation.navigate('PublicHome')}
        />
      </View>
    );
  }

  const isThirdParty = draft.reportingCapacity === 'tiers';

  const requestGpsSuggestion = async () => {
    setErrorMsg(null);
    // EF-09 : explication obligatoire avant de demander la permission GPS
    Alert.alert(
      'Localisation GPS',
      'Votre position sert à proposer le lieu de l’incident. Vous pourrez le modifier.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Autoriser pendant l’utilisation',
          onPress: async () => {
            try {
              const { status } = await Location.requestForegroundPermissionsAsync();
              if (status !== 'granted') {
                setGpsStatus(
                  'Permission GPS refusée. Saisissez un repère textuel ou placez un point sur la carte.'
                );
                return;
              }
              setGpsStatus('Recherche de la position...');
              const pos = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              });
              // Règle EF-09 : une mise à jour GPS tardive ne doit jamais écraser un point confirmé manuellement
              if (isConfirmed && source === 'map_manual') {
                setGpsStatus('Point manuel déjà confirmé : non écrasé par le GPS.');
                return;
              }
              setLatitude(pos.coords.latitude);
              setLongitude(pos.coords.longitude);
              setAccuracy(
                pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null
              );
              setSource('gps');
              setIsConfirmed(false);
              zoomToCoord(pos.coords.latitude, pos.coords.longitude);
              setGpsStatus(
                `Position proposée (précision ± ${
                  pos.coords.accuracy ? Math.round(pos.coords.accuracy) : '?'
                } m).`
              );
            } catch {
              setGpsStatus(
                'GPS indisponible. Saisissez un repère écrit ci-dessous.'
              );
            }
          },
        },
      ]
    );
  };

  const handleMapSelect = (coord: { latitude: number; longitude: number }) => {
    setLatitude(coord.latitude);
    setLongitude(coord.longitude);
    setSource('map_manual');
    setAccuracy(null);
    setIsConfirmed(true);
    zoomToCoord(coord.latitude, coord.longitude);
    setGpsStatus('Point manuel sélectionné et verrouillé.');
  };

  const handleValidate = async () => {
    setErrorMsg(null);
    if (latitude === null && !landmark.trim()) {
      setErrorMsg(
        'Veuillez soit placer/valider un point sur la carte, soit saisir un repère écrit (quartier, rue, point remarquable).'
      );
      return;
    }

    const updated = {
      ...draft,
      location: {
        latitude,
        longitude,
        source: latitude !== null ? source : ('text_only' as LocationSource),
        accuracyMeters: accuracy,
        landmark: landmark.trim(),
        zoneId,
        isConfirmed: true,
      },
    };
    await saveDraft(updated);
    navigation.navigate('ReportStep4', { draftId: draft.localId });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar
        highlightUrgent={draft.injuries === 'oui' || draft.dangerLevel === 'eleve'}
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <Text style={styles.stepLabel}>Étape 3 / 4 — Lieu de l’incident</Text>

      {isThirdParty ? (
        <View style={styles.tiersAlert}>
          <Text style={styles.tiersTitle}>Signalement en tant que tiers</Text>
          <Text style={styles.tiersText}>
            Confirmez bien le lieu réel de l’incident (et non la position actuelle de votre
            téléphone si vous êtes à distance).
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        {errorMsg ? <ErrorState message={errorMsg} /> : null}

        <SecondaryButton
          title="Proposer ma position GPS"
          onPress={requestGpsSuggestion}
        />

        {gpsStatus ? <Text style={styles.gpsInfo}>{gpsStatus}</Text> : null}

        {!mapUnavailable && RNMaps ? (
          <View style={styles.mapWrap}>
            <RNMaps.default
              ref={mapRef as never}
              style={styles.map}
              initialRegion={{
                latitude: latitude ?? DEFAULT_REGION.latitude,
                longitude: longitude ?? DEFAULT_REGION.longitude,
                latitudeDelta: 0.025,
                longitudeDelta: 0.025,
              }}
              onPress={(e) => handleMapSelect(e.nativeEvent.coordinate)}
            >
              {latitude !== null && longitude !== null ? (
                <RNMaps.Marker
                  coordinate={{ latitude, longitude }}
                  draggable
                  onDragEnd={(e) => handleMapSelect(e.nativeEvent.coordinate)}
                  title="Lieu de l'incident"
                  description="Maintenez et déplacez pour ajuster"
                />
              ) : null}
            </RNMaps.default>
            <Text style={styles.mapHint}>
              Appuyez sur la carte ou déplacez le marqueur pour corriger le point exact.
            </Text>
          </View>
        ) : (
          <View style={styles.mapFallback}>
            <Text style={styles.mapHint}>
              Carte indisponible : utilisez la saisie manuelle ci-dessous.
            </Text>
          </View>
        )}

        <SecondaryButton
          title={mapUnavailable ? 'Réafficher la carte' : 'La carte ne charge pas ? Saisir sans carte'}
          onPress={() => setMapUnavailable((v) => !v)}
          style={styles.toggleMapBtn}
        />

        {latitude !== null && longitude !== null ? (
          <View style={styles.coordBox}>
            <Text style={styles.coordText}>
              Coordonnées : {latitude.toFixed(5)}, {longitude.toFixed(5)} (
              {source === 'gps' ? 'GPS' : 'Manuel'})
            </Text>
            <SecondaryButton
              title="Retirer le point GPS"
              tone="danger"
              onPress={() => {
                setLatitude(null);
                setLongitude(null);
                setAccuracy(null);
                setSource('text_only');
                setIsConfirmed(false);
              }}
              style={{ marginTop: spacing.xs }}
            />
          </View>
        ) : null}

        <InputField
          label="Repère textuel / adresse (quartier, rue, carrefour)"
          value={landmark}
          onChangeText={setLandmark}
          placeholder="Ex. Boulevard d'Anfa, près du pont ou face à la station..."
          helperText="Indispensable si vous n’utilisez pas de point GPS."
        />

        {zones.length > 0 ? (
          <View style={styles.zoneWrap}>
            <Text style={styles.zoneLabel}>Zone (facultatif)</Text>
            <View style={styles.zoneRow}>
              {zones.map((z) => {
                const active = z.id === zoneId;
                return (
                  <SecondaryButton
                    key={z.id}
                    title={z.name}
                    onPress={() => setZoneId(active ? null : z.id)}
                    style={[
                      styles.zoneChip,
                      active ? { backgroundColor: colors.navySoft } : undefined,
                    ] as never}
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        <PrimaryButton
          title="Confirmer le lieu et relire"
          onPress={handleValidate}
          style={styles.nextBtn}
        />
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  stepLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm },
  tiersAlert: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  tiersTitle: { fontWeight: '700', color: colors.textPrimary, fontSize: 14 },
  tiersText: { fontSize: 13, color: colors.textPrimary, marginTop: 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  gpsInfo: { fontSize: 13, color: colors.navy, fontWeight: '600', marginTop: spacing.xs },
  mapWrap: { marginTop: spacing.md },
  map: { width: '100%', height: 220, borderRadius: radii.md },
  mapHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  mapFallback: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
  },
  toggleMapBtn: { marginTop: spacing.sm, marginBottom: spacing.md },
  coordBox: {
    backgroundColor: colors.navySoft,
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  coordText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  zoneWrap: { marginBottom: spacing.md },
  zoneLabel: { ...typography.label, color: colors.textPrimary, marginBottom: spacing.xs },
  zoneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  zoneChip: { minHeight: 38, paddingHorizontal: spacing.md },
  nextBtn: { marginTop: spacing.sm },
});
