import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  clearAuthTokens,
  getAccessToken,
  loadDraftsForOwner,
  saveAuthTokens,
  saveDraftsForOwner,
} from '../src/storage/secureStorage';
import { LocalIncidentDraft } from '../src/models/types';
import {
  guestTrackingSchema,
  incidentDescriptionSchema,
  registerSchema,
} from '../src/utils/validation';

describe('Validation Zod et persistance chiffrée locale', () => {
  beforeEach(() => {
    (SecureStore as unknown as { __clear: () => void }).__clear();
    (AsyncStorage as unknown as { __clear: () => void }).__clear();
  });

  it('valide l’inscription citoyenne et refuse des mots de passe différents', () => {
    const bad = registerSchema.safeParse({
      email: 'citoyen@test.ma',
      password: 'Password123',
      password_confirm: 'Different123',
    });
    expect(bad.success).toBe(false);

    const ok = registerSchema.safeParse({
      email: 'citoyen@test.ma',
      password: 'Password123',
      password_confirm: 'Password123',
      display_name: 'Salma',
    });
    expect(ok.success).toBe(true);
  });

  it('laisse le nombre de personnes vide sans le convertir en zéro', () => {
    const res = incidentDescriptionSchema.safeParse({
      description: 'Collision près du pont',
      additionalInfo: '',
      peopleCountText: '',
      injuries: 'inconnu',
      dangerLevel: 'inconnu',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.peopleCountText).toBe('');
      expect(res.data.injuries).toBe('inconnu');
    }
  });

  it('exige référence et preuve pour le suivi invité', () => {
    expect(
      guestTrackingSchema.safeParse({ reference: 'INC', trackingSecret: '123' }).success
    ).toBe(false);
    expect(
      guestTrackingSchema.safeParse({
        reference: 'INC-2026-0001',
        trackingSecret: 'secret-valide-1234',
      }).success
    ).toBe(true);
  });

  it('chiffre les brouillons, isole entre utilisateurs et purge après 7 jours', async () => {
    const now = Date.now();
    const validDraft: LocalIncidentDraft = {
      localId: 'd1',
      ownerKey: 'user-A',
      idempotencyKey: 'idem-A-1',
      reportingCapacity: 'temoin',
      incidentType: 'circulation',
      description: 'Texte confidentiel A',
      additionalInfo: '',
      peopleCount: null,
      injuries: 'inconnu',
      dangerLevel: 'inconnu',
      location: {
        latitude: null,
        longitude: null,
        source: 'text_only',
        accuracyMeters: null,
        landmark: 'Pont A',
        zoneId: null,
        isConfirmed: true,
      },
      photos: [],
      transmissionStatus: 'unconfirmed',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 86400_000).toISOString(),
    };

    const expiredDraft: LocalIncidentDraft = {
      ...validDraft,
      localId: 'd-expired',
      expiresAt: new Date(now - 1000).toISOString(),
    };

    await saveDraftsForOwner('user-A', [validDraft, expiredDraft]);

    // Vérifier que le texte brut n'apparaît pas en clair dans AsyncStorage
    const rawStored = await AsyncStorage.getItem('rescuenet_encrypted_drafts_v1_user-A');
    expect(rawStored).toBeTruthy();
    expect(rawStored).not.toContain('Texte confidentiel A');

    // Utilisateur A retrouve son brouillon valide, l'expiré est purgé
    const loadedA = await loadDraftsForOwner('user-A');
    expect(loadedA).toHaveLength(1);
    expect(loadedA[0].localId).toBe('d1');

    // Utilisateur B sur le même téléphone ne voit aucun brouillon de A
    const loadedB = await loadDraftsForOwner('user-B');
    expect(loadedB).toHaveLength(0);
  });

  it('stocke et purge les jetons JWT dans SecureStore', async () => {
    await saveAuthTokens('acc-1', 'ref-1');
    expect(await getAccessToken()).toBe('acc-1');
    await clearAuthTokens();
    expect(await getAccessToken()).toBeNull();
  });
});
