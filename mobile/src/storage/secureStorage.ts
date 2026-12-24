import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { LocalIncidentDraft } from '../models/types';

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return AsyncStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

const ACCESS_TOKEN_KEY = 'rescuenet_access_token';
const REFRESH_TOKEN_KEY = 'rescuenet_refresh_token';
const DRAFT_ENC_KEY_NAME = 'rescuenet_draft_enc_key';
const DRAFTS_STORAGE_PREFIX = 'rescuenet_encrypted_drafts_v1_';
const GUEST_PROOFS_KEY = 'rescuenet_encrypted_guest_proofs_v1';
const PENDING_LOGOUT_REVOKE_KEY = 'rescuenet_pending_logout_revoke';

export interface GuestStoredProof {
  reference: string;
  trackingSecret: string;
  incidentTypeLabel: string;
  receivedAt: string;
}

async function getOrCreateEncryptionKey(): Promise<string> {
  let key = await secureGet(DRAFT_ENC_KEY_NAME);
  if (!key) {
    const bytes = await Crypto.getRandomBytesAsync(32);
    key = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    await secureSet(DRAFT_ENC_KEY_NAME, key);
  }
  return key;
}

export async function generateRandomSecret(byteCount = 24): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(byteCount);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function saveAuthTokens(access: string, refresh: string): Promise<void> {
  await secureSet(ACCESS_TOKEN_KEY, access);
  await secureSet(REFRESH_TOKEN_KEY, refresh);
}

export async function getAccessToken(): Promise<string | null> {
  return secureGet(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return secureGet(REFRESH_TOKEN_KEY);
}

export async function clearAuthTokens(): Promise<void> {
  await secureDelete(ACCESS_TOKEN_KEY);
  await secureDelete(REFRESH_TOKEN_KEY);
}

export async function queuePendingRevoke(refreshToken: string): Promise<void> {
  await secureSet(PENDING_LOGOUT_REVOKE_KEY, refreshToken);
}

export async function consumePendingRevoke(): Promise<string | null> {
  const token = await secureGet(PENDING_LOGOUT_REVOKE_KEY);
  if (token) {
    await secureDelete(PENDING_LOGOUT_REVOKE_KEY);
  }
  return token;
}

async function encryptJson(value: unknown): Promise<string> {
  const keyHex = await getOrCreateEncryptionKey();
  const ivBytes = await Crypto.getRandomBytesAsync(16);
  const ivHex = Array.from(ivBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const key = CryptoJS.enc.Hex.parse(keyHex);
  const iv = CryptoJS.enc.Hex.parse(ivHex);
  const encrypted = CryptoJS.AES.encrypt(JSON.stringify(value), key, { iv });
  return `${ivHex}:${encrypted.toString()}`;
}

async function decryptJson<T>(ciphertext: string | null, fallback: T): Promise<T> {
  if (!ciphertext) return fallback;
  try {
    const keyHex = await getOrCreateEncryptionKey();
    const sepIdx = ciphertext.indexOf(':');
    let decoded = '';
    if (sepIdx > 0) {
      const ivHex = ciphertext.slice(0, sepIdx);
      const body = ciphertext.slice(sepIdx + 1);
      const key = CryptoJS.enc.Hex.parse(keyHex);
      const iv = CryptoJS.enc.Hex.parse(ivHex);
      const bytes = CryptoJS.AES.decrypt(body, key, { iv });
      decoded = bytes.toString(CryptoJS.enc.Utf8);
    } else {
      const bytes = CryptoJS.AES.decrypt(ciphertext, keyHex);
      decoded = bytes.toString(CryptoJS.enc.Utf8);
    }
    if (!decoded) return fallback;
    return JSON.parse(decoded) as T;
  } catch {
    return fallback;
  }
}

export async function loadDraftsForOwner(ownerKey: string): Promise<LocalIncidentDraft[]> {
  const raw = await AsyncStorage.getItem(`${DRAFTS_STORAGE_PREFIX}${ownerKey}`);
  const drafts = await decryptJson<LocalIncidentDraft[]>(raw, []);
  const now = Date.now();
  // Purger automatiquement les brouillons au-delà de la durée de conservation de 7 jours (section 5.2)
  const valid = drafts.filter((d) => new Date(d.expiresAt).getTime() > now);
  if (valid.length !== drafts.length) {
    await saveDraftsForOwner(ownerKey, valid);
  }
  return valid;
}

export async function saveDraftsForOwner(
  ownerKey: string,
  drafts: LocalIncidentDraft[]
): Promise<boolean> {
  try {
    const encrypted = await encryptJson(drafts);
    await AsyncStorage.setItem(`${DRAFTS_STORAGE_PREFIX}${ownerKey}`, encrypted);
    return true;
  } catch {
    // Section 5.4 : ne jamais promettre une reprise si la sauvegarde échoue
    return false;
  }
}

export async function loadGuestProofs(): Promise<GuestStoredProof[]> {
  const raw = await AsyncStorage.getItem(GUEST_PROOFS_KEY);
  return decryptJson<GuestStoredProof[]>(raw, []);
}

export async function saveGuestProof(proof: GuestStoredProof): Promise<void> {
  const existing = await loadGuestProofs();
  const filtered = existing.filter((p) => p.reference !== proof.reference);
  const encrypted = await encryptJson([proof, ...filtered].slice(0, 25));
  await AsyncStorage.setItem(GUEST_PROOFS_KEY, encrypted);
}

export async function removeGuestProof(reference: string): Promise<void> {
  const existing = await loadGuestProofs();
  const filtered = existing.filter((p) => p.reference !== reference);
  const encrypted = await encryptJson(filtered);
  await AsyncStorage.setItem(GUEST_PROOFS_KEY, encrypted);
}
