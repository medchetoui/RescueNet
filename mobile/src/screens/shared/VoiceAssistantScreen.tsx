import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmergencyCallBar,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import {
  DangerLevelValue,
  IncidentCategoryCode,
  InjuriesValue,
  LocalIncidentDraft,
  LocationSource,
  ReportingCapacity,
} from '../../models/types';
import { RootStackParamList } from '../../navigation/types';
import { extractApiErrorMessage } from '../../services/api';
import {
  askVoiceAssistant,
  AssistantStep,
  transcribeAudio,
} from '../../services/incidentsService';
import { colors, radii, spacing, typography } from '../../theme';

const RNMaps =
  Platform.OS === 'web'
    ? null
    : (require('react-native-maps') as typeof import('react-native-maps'));

const DEFAULT_REGION = {
  latitude: 33.589886,
  longitude: -7.603869,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

type Props = NativeStackScreenProps<RootStackParamList, 'VoiceAssistant'>;

interface ChatEntry {
  role: 'user' | 'ai';
  text: string;
}

const STEP_LABELS: Record<AssistantStep, string> = {
  situation: '1. Situation',
  details: '2. Blessés & Danger',
  location: '3. Localisation / Carte',
  review: '4. Envoi direct',
};

const QUICK_BY_STEP: Record<AssistantStep, string[]> = {
  situation: [
    'Je suis témoin d’une collision entre deux voitures près du pont.',
    'Je suis victime, début de fumée épaisse dans un local au rez-de-chaussée.',
    'Je signale pour un tiers : personne prise d’un malaise soudain sur le trottoir.',
    'Montée d’eau rapide dans une trémie routière, véhicule bloqué.',
  ],
  details: [
    'Il y a des blessés, danger élevé, 2 personnes concernées.',
    'Je ne vois pas les occupants, blessés inconnus, danger modéré.',
    'Aucun blessé, danger faible, 1 personne concernée.',
  ],
  location: [
    'Boulevard d’Anfa, près du pont.',
    'Station tramway Maârif, face à la pharmacie.',
  ],
  review: [],
};

export function VoiceAssistantScreen({ navigation }: Props) {
  const { createNewDraft, saveDraft, transmitDraft } = useDrafts();
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [step, setStep] = useState<AssistantStep>('situation');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Données structurées collectées au fil de la conversation
  const [capacity, setCapacity] = useState<ReportingCapacity>('temoin');
  const [category, setCategory] = useState<IncidentCategoryCode>('circulation');
  const [description, setDescription] = useState('');
  const [injuries, setInjuries] = useState<InjuriesValue>('inconnu');
  const [dangerLevel, setDangerLevel] = useState<DangerLevelValue>('inconnu');
  const [peopleCount, setPeopleCount] = useState<number | null>(null);

  // Localisation (GPS / Carte / Repère)
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locSource, setLocSource] = useState<LocationSource>('text_only');
  const [landmark, setLandmark] = useState('');
  const [submittedDraft, setSubmittedDraft] = useState<LocalIncidentDraft | null>(null);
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

  // Enregistrement audio
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const audioPlayer = useAudioPlayer(recordedUri);

  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: 'ai',
      text: 'Bonjour, je suis l’assistant vocal RescueNet. Je vais vous guider étape par étape : décrivez d’abord l’incident et précisez si vous êtes victime, témoin ou tiers.',
    },
  ]);

  const speakText = (text: string) => {
    if (!speechEnabled) return;
    try {
      Speech.stop();
      Speech.speak(text, { language: 'fr-FR', rate: 0.98 });
    } catch {
      // Silencieux si indisponible
    }
  };

  useEffect(() => {
    speakText(messages[0].text);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        Speech.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleRecording = async () => {
    setError(null);
    if (recorderState.isRecording) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        setRecordedUri(uri);
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        if (uri) {
          setTranscribing(true);
          try {
            const stt = await transcribeAudio(uri);
            if (stt.text) {
              setInputText((prev) => (prev ? `${prev} ${stt.text}` : stt.text));
            } else {
              setError('Aucune parole détectée. Vous pouvez réessayer ou saisir le texte.');
            }
          } catch (sttErr) {
            setError(
              extractApiErrorMessage(
                sttErr,
                'Transcription audio indisponible. Saisissez votre message manuellement.'
              )
            );
          } finally {
            setTranscribing(false);
          }
        }
      } catch {
        setError('Impossible d’arrêter l’enregistrement audio.');
      }
      return;
    }

    try {
      Speech.stop();
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Microphone refusé',
          'Vous pouvez utiliser la saisie texte ou les réponses rapides.'
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordedUri(null);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      setError('Enregistrement microphone indisponible sur cet appareil.');
    }
  };

  const handleSend = async (customText?: string) => {
    const typed = (customText ?? inputText).trim();
    if (!typed) {
      setError('Enregistrez une note vocale, choisissez une option ou écrivez votre réponse.');
      return;
    }

    const currentHistory = messages.map((m) => ({ role: m.role, text: m.text }));
    setError(null);
    setInputText('');
    setRecordedUri(null);
    setMessages((prev) => [...prev, { role: 'user', text: typed }]);
    setLoading(true);
    try {
      const res = await askVoiceAssistant(typed, currentHistory, step, {
        reporting_capacity: capacity,
        incident_type: category,
        description,
        injuries,
        danger_level: dangerLevel,
        people_count: peopleCount,
        landmark,
      });
      setCapacity(res.suggested_reporting_capacity);
      setCategory(res.suggested_category);
      setInjuries(res.suggested_injuries);
      setDangerLevel(res.suggested_danger);
      setPeopleCount(res.suggested_people_count);
      if (res.extracted_description) setDescription(res.extracted_description);
      if (res.suggested_landmark) setLandmark(res.suggested_landmark);
      setStep(res.next_step);
      setMessages((prev) => [...prev, { role: 'ai', text: res.reply }]);
      speakText(res.reply);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Assistant IA indisponible pour le moment.'));
    } finally {
      setLoading(false);
    }
  };

  const handleUseGPS = () => {
    Alert.alert(
      'Localisation GPS',
      'Votre position sert à proposer le lieu de l’incident. Vous pourrez le modifier.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Autoriser',
          onPress: async () => {
            try {
              const { status } = await Location.requestForegroundPermissionsAsync();
              if (status !== 'granted') {
                setError('Permission GPS refusée. Sélectionnez sur la carte ou saisissez un repère.');
                return;
              }
              const pos = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              });
              setLatitude(pos.coords.latitude);
              setLongitude(pos.coords.longitude);
              setLocSource('gps');
              zoomToCoord(pos.coords.latitude, pos.coords.longitude);
              const msg =
                'Position GPS récupérée. Vous pouvez ajuster le marqueur sur la carte ou passer à l’envoi.';
              setMessages((prev) => [...prev, { role: 'ai', text: msg }]);
              speakText(msg);
            } catch {
              setError('GPS indisponible. Saisissez un repère écrit ci-dessous.');
            }
          },
        },
      ]
    );
  };

  const handleConfirmLocationStep = () => {
    if (latitude === null && !landmark.trim()) {
      setError('Sélectionnez un point sur la carte, utilisez le GPS ou écrivez un repère.');
      return;
    }
    setError(null);
    setStep('review');
    const msg =
      'Localisation confirmée. Vérifiez le récapitulatif ci-dessous et appuyez sur Envoyer le signalement maintenant.';
    setMessages((prev) => [...prev, { role: 'ai', text: msg }]);
    speakText(msg);
  };

  const handleDirectSubmit = async () => {
    if (latitude === null && !landmark.trim()) {
      setError('Veuillez d’abord confirmer une localisation (GPS, carte ou repère).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const draft = await createNewDraft(capacity, category);
      const readyDraft: LocalIncidentDraft = {
        ...draft,
        description,
        injuries,
        dangerLevel,
        peopleCount,
        location: {
          latitude,
          longitude,
          source: latitude !== null ? locSource : 'text_only',
          accuracyMeters: null,
          landmark: landmark.trim(),
          zoneId: null,
          isConfirmed: true,
        },
      };
      await saveDraft(readyDraft);
      const result = await transmitDraft(readyDraft);
      setSubmittedDraft(result);
      if (result.transmissionStatus === 'received') {
        const msg = `Signalement reçu par RescueNet sous la référence ${result.serverReference}.`;
        setMessages((prev) => [...prev, { role: 'ai', text: msg }]);
        speakText(msg);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Erreur lors de la transmission.'));
    } finally {
      setSubmitting(false);
    }
  };

  const stepOrder: AssistantStep[] = ['situation', 'details', 'location', 'review'];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar
        highlightUrgent={injuries === 'oui' || dangerLevel === 'eleve'}
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <View style={styles.callHeader}>
        <View style={styles.callBadge}>
          <Ionicons name="call-outline" size={20} color={colors.textOnDark} />
          <Text style={styles.callTitle}>Assistant vocal guidé RescueNet</Text>
        </View>
        <View style={styles.voiceRow}>
          <Text style={styles.voiceLabel}>Voix IA (Synthèse FR)</Text>
          <Switch
            value={speechEnabled}
            onValueChange={(v) => {
              setSpeechEnabled(v);
              if (!v) Speech.stop();
            }}
          />
        </View>
        <View style={styles.stepsBar}>
          {stepOrder.map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setStep(s)}
              style={[styles.stepPill, step === s && styles.stepPillActive]}
            >
              <Text style={[styles.stepPillText, step === s && styles.stepPillTextActive]}>
                {STEP_LABELS[s]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {error ? <ErrorState message={error} /> : null}

      {submittedDraft?.transmissionStatus === 'received' ? (
        <View style={styles.successCard}>
          <Text style={styles.successTitle}>Reçu par RescueNet</Text>
          <Text style={styles.successRef}>{submittedDraft.serverReference}</Text>
          {submittedDraft.trackingSecret ? (
            <Text style={styles.secretText} selectable>
              Preuve invité : {submittedDraft.trackingSecret}
            </Text>
          ) : null}
          <PrimaryButton
            title="Retour à l’accueil"
            onPress={() => navigation.navigate('PublicHome')}
            style={{ marginTop: spacing.md }}
          />
        </View>
      ) : null}

      <View style={styles.chatBox}>
        {messages.map((m, i) => (
          <View
            key={i}
            style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}
          >
            <Text style={styles.bubbleAuthor}>
              {m.role === 'user' ? 'Vous' : 'Assistant IA RescueNet'}
            </Text>
            <Text style={styles.bubbleText}>{m.text}</Text>
          </View>
        ))}
      </View>

      {/* Carte & GPS intégrés à l'étape Localisation */}
      {step === 'location' && !submittedDraft ? (
        <View style={styles.locCard}>
          <Text style={styles.locTitle}>Sélectionnez le lieu de l’incident</Text>
          <SecondaryButton title="Proposer ma position GPS" onPress={handleUseGPS} />

          {RNMaps ? (
            <RNMaps.default
              ref={mapRef as never}
              style={styles.map}
              initialRegion={{
                latitude: latitude ?? DEFAULT_REGION.latitude,
                longitude: longitude ?? DEFAULT_REGION.longitude,
                latitudeDelta: 0.025,
                longitudeDelta: 0.025,
              }}
              onPress={(e) => {
                const { latitude: lat, longitude: lon } = e.nativeEvent.coordinate;
                setLatitude(lat);
                setLongitude(lon);
                setLocSource('map_manual');
                zoomToCoord(lat, lon);
              }}
            >
              {latitude !== null && longitude !== null ? (
                <RNMaps.Marker
                  coordinate={{ latitude, longitude }}
                  draggable
                  onDragEnd={(e) => {
                    const { latitude: lat, longitude: lon } = e.nativeEvent.coordinate;
                    setLatitude(lat);
                    setLongitude(lon);
                    setLocSource('map_manual');
                    zoomToCoord(lat, lon);
                  }}
                />
              ) : null}
            </RNMaps.default>
          ) : null}

          {latitude !== null && longitude !== null ? (
            <Text style={styles.coordInfo}>
              Point sélectionné : {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </Text>
          ) : null}

          <InputField
            label="Repère textuel / rue (ou parlez au micro)"
            value={landmark}
            onChangeText={setLandmark}
            placeholder="Ex. Boulevard d'Anfa, près du pont..."
          />
          <PrimaryButton
            title="Confirmer ce lieu et passer au récapitulatif"
            onPress={handleConfirmLocationStep}
          />
        </View>
      ) : null}

      {/* Récapitulatif et envoi direct à l'étape Review */}
      {step === 'review' && !submittedDraft ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Récapitulatif prêt à l’envoi</Text>
          <Text style={styles.summaryLine}>
            Qualité : {capacity} • Catégorie : {category}
          </Text>
          <Text style={styles.summaryLine}>
            Blessés : {injuries} • Danger : {dangerLevel} • Personnes :{' '}
            {peopleCount !== null ? peopleCount : 'Inconnu'}
          </Text>
          <Text style={styles.summaryLine}>
            Lieu : {landmark || 'Repère carte'}{' '}
            {latitude !== null && longitude !== null
              ? `(${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
              : ''}
          </Text>
          <Text style={styles.summaryLine}>Récit : {description || '—'}</Text>
          <PrimaryButton
            title="Envoyer le signalement maintenant"
            variant="success"
            onPress={handleDirectSubmit}
            loading={submitting}
            style={{ marginTop: spacing.md }}
          />
        </View>
      ) : null}

      {/* Micro Whisper + saisie + réponses rapides */}
      {!submittedDraft ? (
        <>
          <View style={styles.audioCard}>
            <Text style={styles.audioTitle}>Parler au microphone (Whisper STT)</Text>
            <TouchableOpacity
              onPress={toggleRecording}
              style={[
                styles.micBtn,
                recorderState.isRecording ? styles.micBtnRecording : styles.micBtnIdle,
              ]}
            >
              <Ionicons
                name={recorderState.isRecording ? 'stop-circle-outline' : 'mic-outline'}
                size={22}
                color={colors.textOnDark}
              />
              <Text style={styles.micBtnText}>
                {recorderState.isRecording
                  ? `Arrêter et transcrire (${recordSeconds}s)`
                  : 'Parler (enregistrer un message vocal)'}
              </Text>
            </TouchableOpacity>

            {transcribing ? (
              <Text style={styles.transcribingText}>
                Transcription audio → texte en cours...
              </Text>
            ) : null}

            {recordedUri ? (
              <View style={styles.playbackRow}>
                <SecondaryButton
                  title="Écouter"
                  onPress={() => {
                    audioPlayer.seekTo(0);
                    audioPlayer.play();
                  }}
                  style={{ flex: 1 }}
                />
                <SecondaryButton
                  title="Effacer"
                  tone="danger"
                  onPress={() => setRecordedUri(null)}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </View>

          {QUICK_BY_STEP[step].length > 0 ? (
            <>
              <Text style={styles.quickTitle}>Réponses rapides pour cette étape :</Text>
              <View style={styles.quickCol}>
                {QUICK_BY_STEP[step].map((p, idx) => (
                  <SecondaryButton
                    key={idx}
                    title={p}
                    onPress={() => handleSend(p)}
                    disabled={loading}
                  />
                ))}
              </View>
            </>
          ) : null}

          <View style={styles.inputCard}>
            <InputField
              label="Votre réponse (dictée ou écrite)"
              value={inputText}
              onChangeText={setInputText}
              multiline
              placeholder="Répondez à l’assistant..."
            />
            <PrimaryButton
              title="Envoyer à l’assistant IA"
              onPress={() => handleSend()}
              loading={loading}
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  callHeader: {
    backgroundColor: colors.navy,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  callBadge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  callTitle: { color: colors.textOnDark, fontSize: 16, fontWeight: '700' },
  voiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  voiceLabel: { color: colors.textOnDark, fontSize: 13 },
  stepsBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  stepPill: {
    backgroundColor: colors.navyLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  stepPillActive: { backgroundColor: colors.danger },
  stepPillText: { color: colors.textOnDark, fontSize: 11, fontWeight: '600' },
  stepPillTextActive: { fontWeight: '800' },
  chatBox: { gap: spacing.sm, marginBottom: spacing.md },
  bubble: { borderRadius: radii.md, padding: spacing.md, maxWidth: '92%' },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.navySoft,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  bubbleAuthor: { fontSize: 11, fontWeight: '700', color: colors.navy, marginBottom: 2 },
  bubbleText: { ...typography.body, fontSize: 14 },
  locCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.navy,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  locTitle: { ...typography.subtitle, color: colors.navy },
  map: { width: '100%', height: 200, borderRadius: radii.sm },
  coordInfo: { fontSize: 12, fontWeight: '700', color: colors.navy },
  audioCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  audioTitle: { ...typography.label },
  micBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  micBtnIdle: { backgroundColor: colors.navy },
  micBtnRecording: { backgroundColor: colors.danger },
  micBtnText: { color: colors.textOnDark, fontWeight: '700', fontSize: 15 },
  transcribingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    textAlign: 'center',
  },
  playbackRow: { flexDirection: 'row', gap: spacing.sm },
  quickTitle: { ...typography.label, marginBottom: spacing.xs },
  quickCol: { gap: spacing.xs, marginBottom: spacing.md },
  inputCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.success,
    marginBottom: spacing.md,
  },
  summaryTitle: { fontWeight: '700', color: colors.success, fontSize: 15, marginBottom: 4 },
  summaryLine: { fontSize: 13, color: colors.textPrimary, marginTop: 2 },
  successCard: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.success,
    marginBottom: spacing.md,
  },
  successTitle: { fontSize: 16, fontWeight: '700', color: colors.success },
  successRef: { fontSize: 20, fontWeight: '800', color: colors.navy, marginTop: 4 },
  secretText: { fontSize: 13, fontWeight: '700', color: colors.danger, marginTop: 4 },
});
