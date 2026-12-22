import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AuthProvider } from '../src/contexts/AuthContext';
import { DraftsProvider } from '../src/contexts/DraftsContext';
import { HomeScreen } from '../src/screens/citizen/HomeScreen';
import { ReportStep1CapacityCategoryScreen } from '../src/screens/citizen/ReportStep1CapacityCategoryScreen';
import { ReportStep2DetailsScreen } from '../src/screens/citizen/ReportStep2DetailsScreen';
import { ReportStep3LocationScreen } from '../src/screens/citizen/ReportStep3LocationScreen';
import { ReportStep4ReviewSubmitScreen } from '../src/screens/citizen/ReportStep4ReviewSubmitScreen';
import { GuestTrackingScreen } from '../src/screens/citizen/GuestTrackingScreen';
import { HelpFaqScreen } from '../src/screens/shared/HelpFaqScreen';
import * as incidents from '../src/services/incidentsService';

jest.mock('../src/services/authService', () => ({
  fetchZones: jest.fn(async () => []),
  fetchMe: jest.fn(),
}));

afterEach(() => jest.restoreAllMocks());

it('ouvre les trois numéros marocains et affiche le numéro si le téléphone est indisponible', async () => {
  const dial = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const view = await render(<HelpFaqScreen />);
  await fireEvent.press(view.getByText('Que faire en urgence réelle ?'));
  await fireEvent.press(view.getByText(/Police .*19$/));
  await fireEvent.press(view.getByText(/Gendarmerie Royale .*177$/));
  dial.mockRejectedValueOnce(new Error('Téléphone indisponible'));
  await fireEvent.press(view.getByText('Protection civile · 15'));
  expect(dial.mock.calls).toEqual([['tel:19'], ['tel:177'], ['tel:15']]);
  expect(await view.findByText(/Composez le 15 manuellement/)).toBeTruthy();
});

it('ouvre une seule réponse à la fois et permet de la refermer', async () => {
  const view = await render(<HelpFaqScreen />);
  await fireEvent.press(view.getByText('RescueNet est-il officiel ?'));
  expect(view.getByText(/prototype universitaire/)).toBeTruthy();
  const proof = view.getByText('Comment suivre mon signalement ?');
  await fireEvent.press(proof);
  expect(view.queryByText(/prototype universitaire/)).toBeNull();
  expect(view.getByText(/Après réception/)).toBeTruthy();
  await fireEvent.press(proof);
  expect(view.queryByText(/Après réception/)).toBeNull();
});

it('conserve la preuve invitée des quatre étapes jusqu’au suivi', async () => {
  const ack = {
    id: '1', reference: 'INC-2026-0001', status: 'nouveau' as const,
    status_label: 'Reçu', received_at: '2026-01-01T12:00:00Z',
  };
  const submit = jest.spyOn(incidents, 'submitIncidentDraft').mockResolvedValue({
    ...ack, created: true, version: 1, injuries: 'inconnu', danger_level: 'inconnu', people_count: null,
  });
  const track = jest.spyOn(incidents, 'trackGuestIncident').mockResolvedValue({
    ...ack, incident_type: 'incendie', incident_type_label: 'Incendie',
    updated_at: ack.received_at, closed_at: null, public_timeline: [],
  });

  const navigate = jest.fn();
  const navigation = { navigate, setOptions: jest.fn() } as never;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AuthProvider><DraftsProvider>{children}</DraftsProvider></AuthProvider>
  );
  const home = <HomeScreen navigation={navigation} route={{ key: 'home', name: 'PublicHome' }} />;
  const view = await render(home, { wrapper });
  const press = (text: string | RegExp) => fireEvent.press(view.getByText(text));
  await press('Aide et FAQ');
  expect(navigate).toHaveBeenCalledWith('HelpFaq');
  await press('Signaler sans compte');
  expect(navigate).toHaveBeenCalledWith('ReportStep1');
  await view.rerender(<ReportStep1CapacityCategoryScreen navigation={navigation} route={{ key: '1', name: 'ReportStep1' }} />);
  await press('Incendie');
  await press('Continuer');
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('ReportStep2', expect.anything()));
  const params = navigate.mock.calls.at(-1)[1];
  await view.rerender(<ReportStep2DetailsScreen navigation={navigation} route={{ key: '2', name: 'ReportStep2', params }} />);
  await fireEvent.changeText(view.getByLabelText('Faits observés'), 'Fumée visible depuis la rue');
  await press('Continuer vers la localisation');
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('ReportStep3', params));
  await view.rerender(<ReportStep3LocationScreen navigation={navigation} route={{ key: '3', name: 'ReportStep3', params }} />);
  await fireEvent.changeText(view.getByLabelText(/Repère textuel/), 'Devant la gare');
  await press('Confirmer le lieu et relire');
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('ReportStep4', params));
  await view.rerender(<ReportStep4ReviewSubmitScreen navigation={navigation} route={{ key: '4', name: 'ReportStep4', params }} />);
  await press('Transmettre le signalement');
  await view.findByText('Preuve secrète de suivi invité');
  const draft = submit.mock.calls[0][0];
  expect(draft.incidentType).toBe('incendie');
  expect(draft.trackingSecret).toBeTruthy();
  await press('Retour à l’accueil');
  expect(navigate).toHaveBeenCalledWith('PublicHome');
  await view.rerender(home);
  await press(/Suivi invité/);
  expect(navigate).toHaveBeenCalledWith('GuestTracking');
  await view.rerender(<GuestTrackingScreen />);
  await press('Consulter le statut public');
  expect(track).toHaveBeenCalledWith(ack.reference, draft.trackingSecret);
  expect(await view.findByText('Reçu')).toBeTruthy();
});
