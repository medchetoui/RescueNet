import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  IncidentCategoryCode,
  LocalIncidentDraft,
  ReportingCapacity,
} from '../models/types';
import { extractApiErrorMessage, isNetworkOrTimeoutError } from '../services/api';
import { submitIncidentDraft, uploadIncidentPhoto } from '../services/incidentsService';
import {
  generateRandomSecret,
  GuestStoredProof,
  loadDraftsForOwner,
  loadGuestProofs,
  removeGuestProof,
  saveDraftsForOwner,
  saveGuestProof,
} from '../storage/secureStorage';
import { INCIDENT_CATEGORIES } from '../utils/constants';
import { useAuth } from './AuthContext';

interface DraftsContextValue {
  drafts: LocalIncidentDraft[];
  pendingDraftsCount: number;
  guestProofs: GuestStoredProof[];
  storageWarning: string | null;
  createNewDraft: (
    capacity: ReportingCapacity,
    category: IncidentCategoryCode
  ) => Promise<LocalIncidentDraft>;
  saveDraft: (draft: LocalIncidentDraft) => Promise<boolean>;
  deleteDraft: (localId: string) => Promise<void>;
  transmitDraft: (draft: LocalIncidentDraft) => Promise<LocalIncidentDraft>;
  retryPhotoUpload: (localId: string, uploadKey: string) => Promise<LocalIncidentDraft | null>;
  deleteGuestProof: (reference: string) => Promise<void>;
  reloadLocalData: () => Promise<void>;
}

const DraftsContext = createContext<DraftsContextValue | undefined>(undefined);

export function DraftsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const ownerKey = user ? user.id : 'guest';

  const [drafts, setDrafts] = useState<LocalIncidentDraft[]>([]);
  const [guestProofs, setGuestProofs] = useState<GuestStoredProof[]>([]);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const reloadLocalData = useCallback(async () => {
    const [loadedDrafts, loadedProofs] = await Promise.all([
      loadDraftsForOwner(ownerKey),
      ownerKey === 'guest' ? loadGuestProofs() : Promise.resolve([]),
    ]);
    setDrafts(loadedDrafts);
    setGuestProofs(loadedProofs);
  }, [ownerKey]);

  useEffect(() => {
    reloadLocalData();
  }, [reloadLocalData]);

  const persistDrafts = useCallback(
    async (next: LocalIncidentDraft[]) => {
      setDrafts(next);
      const ok = await saveDraftsForOwner(ownerKey, next);
      if (!ok) {
        setStorageWarning(
          'Attention : le brouillon n’a pas pu être chiffré localement. Envoyez dès que possible sans fermer l’application.'
        );
      } else {
        setStorageWarning(null);
      }
      return ok;
    },
    [ownerKey]
  );

  const createNewDraft = useCallback(
    async (
      reportingCapacity: ReportingCapacity,
      incidentType: IncidentCategoryCode
    ): Promise<LocalIncidentDraft> => {
      const now = new Date();
      const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const [localId, idempotencyKey, trackingSecret] = await Promise.all([
        generateRandomSecret(12),
        generateRandomSecret(16),
        ownerKey === 'guest' ? generateRandomSecret(20) : Promise.resolve(undefined),
      ]);

      const draft: LocalIncidentDraft = {
        localId,
        ownerKey,
        idempotencyKey,
        trackingSecret,
        reportingCapacity,
        incidentType,
        description: '',
        additionalInfo: '',
        peopleCount: null,
        injuries: 'inconnu',
        dangerLevel: 'inconnu',
        location: {
          latitude: null,
          longitude: null,
          source: 'text_only',
          accuracyMeters: null,
          landmark: '',
          zoneId: null,
          isConfirmed: false,
        },
        photos: [],
        transmissionStatus: 'local_draft',
        createdAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      };

      const next = [draft, ...drafts];
      await persistDrafts(next);
      return draft;
    },
    [drafts, ownerKey, persistDrafts]
  );

  const saveDraft = useCallback(
    async (draft: LocalIncidentDraft): Promise<boolean> => {
      const exists = drafts.some((d) => d.localId === draft.localId);
      const next = exists
        ? drafts.map((d) => (d.localId === draft.localId ? draft : d))
        : [draft, ...drafts];
      return persistDrafts(next);
    },
    [drafts, persistDrafts]
  );

  const deleteDraft = useCallback(
    async (localId: string) => {
      const next = drafts.filter((d) => d.localId !== localId);
      await persistDrafts(next);
    },
    [drafts, persistDrafts]
  );

  const transmitDraft = useCallback(
    async (inputDraft: LocalIncidentDraft): Promise<LocalIncidentDraft> => {
      // Section 5.4 : enregistrer localement avec clé stable AVANT toute tentative
      let working: LocalIncidentDraft = {
        ...inputDraft,
        transmissionStatus: 'sending',
        lastAttemptAt: new Date().toISOString(),
        lastErrorMessage: undefined,
      };
      await saveDraft(working);

      try {
        // 1. Si pas encore d'identifiant serveur, envoyer le dossier JSON
        if (!working.serverIncidentId) {
          const ack = await submitIncidentDraft(working);
          working = {
            ...working,
            serverIncidentId: ack.id,
            serverReference: ack.reference,
            serverReceivedAt: ack.received_at,
            trackingSecret: ack.tracking_secret || working.trackingSecret,
          };

          // Sauvegarder la preuve invité dans le coffre local (section 3.2)
          if (ownerKey === 'guest' && working.trackingSecret) {
            const catLabel =
              INCIDENT_CATEGORIES.find((c) => c.code === working.incidentType)?.label ||
              working.incidentType;
            await saveGuestProof({
              reference: ack.reference,
              trackingSecret: working.trackingSecret,
              incidentTypeLabel: catLabel,
              receivedAt: ack.received_at,
            });
            setGuestProofs(await loadGuestProofs());
          }
        }

        // 2. Déposer chaque photo séparément avec sa propre clé (EF-08)
        let anyPhotoFailed = false;
        const updatedPhotos = [...working.photos];
        for (let i = 0; i < updatedPhotos.length; i += 1) {
          const p = updatedPhotos[i];
          if (p.uploaded) continue;
          try {
            await uploadIncidentPhoto(working.serverIncidentId!, p, working.trackingSecret);
            updatedPhotos[i] = { ...p, uploaded: true, error: undefined };
          } catch (photoErr) {
            anyPhotoFailed = true;
            updatedPhotos[i] = {
              ...p,
              uploaded: false,
              error: extractApiErrorMessage(photoErr, 'Échec du dépôt de cette photo.'),
            };
          }
        }

        working = {
          ...working,
          photos: updatedPhotos,
          transmissionStatus: anyPhotoFailed ? 'media_failed' : 'received',
        };

        if (!anyPhotoFailed) {
          // Section 5.2 : supprimer les données locales sensibles après accusé complet
          const remaining = drafts.filter((d) => d.localId !== working.localId);
          await persistDrafts(remaining);
        } else {
          await saveDraft(working);
        }
        return working;
      } catch (err) {
        const isNet = isNetworkOrTimeoutError(err);
        working = {
          ...working,
          transmissionStatus: isNet ? 'unconfirmed' : 'pending_submission',
          lastErrorMessage: isNet
            ? 'Réception non confirmée (connexion interrompue ou délai dépassé). Vous pouvez réessayer avec la même référence technique.'
            : extractApiErrorMessage(err, 'Erreur de validation lors de l’envoi.'),
        };
        await saveDraft(working);
        return working;
      }
    },
    [drafts, ownerKey, persistDrafts, saveDraft]
  );

  const retryPhotoUpload = useCallback(
    async (localId: string, uploadKey: string): Promise<LocalIncidentDraft | null> => {
      const target = drafts.find((d) => d.localId === localId);
      if (!target || !target.serverIncidentId) return null;
      return transmitDraft(target);
    },
    [drafts, transmitDraft]
  );

  const deleteGuestProofHandler = useCallback(async (reference: string) => {
    await removeGuestProof(reference);
    setGuestProofs(await loadGuestProofs());
  }, []);

  const pendingDraftsCount = useMemo(
    () => drafts.filter((d) => d.transmissionStatus !== 'received').length,
    [drafts]
  );

  return (
    <DraftsContext.Provider
      value={{
        drafts,
        pendingDraftsCount,
        guestProofs,
        storageWarning,
        createNewDraft,
        saveDraft,
        deleteDraft,
        transmitDraft,
        retryPhotoUpload,
        deleteGuestProof: deleteGuestProofHandler,
        reloadLocalData,
      }}
    >
      {children}
    </DraftsContext.Provider>
  );
}

export function useDrafts(): DraftsContextValue {
  const ctx = useContext(DraftsContext);
  if (!ctx) throw new Error('useDrafts must be used within DraftsProvider');
  return ctx;
}
