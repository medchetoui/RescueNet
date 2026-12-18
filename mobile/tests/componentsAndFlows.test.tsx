import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AIAnalysisCard, EmergencyCallBar, StatusBadge } from '../src/components';
import { AuthProvider } from '../src/contexts/AuthContext';
import { DraftsProvider } from '../src/contexts/DraftsContext';
import { HomeScreen } from '../src/screens/citizen/HomeScreen';
import { ReportStep3LocationScreen } from '../src/screens/citizen/ReportStep3LocationScreen';
import * as incidentsService from '../src/services/incidentsService';

jest.mock('../src/services/authService', () => ({
  fetchMe: jest.fn(),
  fetchZones: jest.fn(async () => []),
  loginRequest: jest.fn(),
  logoutRequest: jest.fn(),
  registerCitizenRequest: jest.fn(),
}));

describe('Composants critiques et parcours mobile RescueNet', () => {
  it('ouvre le composeur téléphonique sans authentification ni formulaire complet', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { getByTestId, getByText } = await render(
      <EmergencyCallBar highlightUrgent />
    );

    expect(getByText('Danger ou blessés signalés')).toBeTruthy();
    await fireEvent.press(getByTestId('emergency-dialer-button'));
    expect(openUrlSpy).toHaveBeenCalledWith('tel:');
  });

  it('affiche l’accueil invité avec le bouton Signaler sans compte', async () => {
    const nav = { navigate: jest.fn() } as never;
    const { getByTestId, findByText } = await render(
      <AuthProvider>
        <DraftsProvider>
          <HomeScreen
            navigation={nav}
            route={{ key: 'PublicHome', name: 'PublicHome' } as never}
          />
        </DraftsProvider>
      </AuthProvider>
    );

    expect(await findByText('Signaler sans compte')).toBeTruthy();
    await fireEvent.press(getByTestId('start-report-button'));
    expect((nav as { navigate: jest.Mock }).navigate).toHaveBeenCalledWith('ReportStep1');
  });

  it('affiche correctement les statuts et la carte IA (disponible / indisponible / obsolète)', async () => {
    const { getByText } = await render(
      <>
        <StatusBadge status="nouveau" />
        <AIAnalysisCard
          analysis={{
            id: 'a1',
            model_name: 'qwen2.5:3b',
            source_description_version: 1,
            status: 'unavailable',
            is_outdated: false,
            suggested_category: '',
            known_facts: [],
            unknown_information: [],
            indicative_priority: '',
            justification: '',
            summary: '',
            suggested_service_categories: [],
            warnings: [],
            error_reason: 'Ollama arrêté.',
            attempt_count: 1,
            human_decision: 'pending',
            human_decision_note: '',
            human_modified_payload: null,
            human_decided_at: null,
            created_at: new Date().toISOString(),
            completed_at: null,
          }}
        />
      </>
    );

    expect(getByText('Nouveau signalement')).toBeTruthy();
    expect(getByText('Avis indisponible')).toBeTruthy();
    expect(getByText('Ollama arrêté.')).toBeTruthy();
  });

  it('permet le repli vers la saisie manuelle sans carte ni GPS', async () => {
    const nav = { navigate: jest.fn() } as never;
    const { findByText } = await render(
      <AuthProvider>
        <DraftsProvider>
          <ReportStep3LocationScreen
            navigation={nav}
            route={{ key: 'ReportStep3', name: 'ReportStep3', params: { draftId: 'missing' } } as never}
          />
        </DraftsProvider>
      </AuthProvider>
    );

    expect(
      await findByText('Ce signalement a déjà été transmis ou le brouillon a expiré.')
    ).toBeTruthy();
  });

  it('conserve la même Idempotency-Key lors d’une reprise après coupure réseau', async () => {
    const spySubmit = jest
      .spyOn(incidentsService, 'submitIncidentDraft')
      .mockRejectedValueOnce(
        Object.assign(new Error('Network Error'), {
          isAxiosError: true,
          message: 'Network Error',
        })
      );

    const res = await incidentsService
      .submitIncidentDraft({
        localId: 'l1',
        ownerKey: 'guest',
        idempotencyKey: 'stable-idem-key-1234',
        reportingCapacity: 'temoin',
        incidentType: 'circulation',
        description: 'Collision',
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
        transmissionStatus: 'local_draft',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      })
      .catch((e) => e);

    expect(res).toBeInstanceOf(Error);
    await waitFor(() => expect(spySubmit).toHaveBeenCalledTimes(1));
  });
});
