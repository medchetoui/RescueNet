import { IncidentDetail } from '../models/types';

export type RootStackParamList = {
  PublicHome: undefined;
  Login: undefined;
  Register: undefined;
  Profile: undefined;
  ReportStep1: undefined;
  ReportStep2: { draftId: string };
  ReportStep3: { draftId: string };
  ReportStep4: { draftId: string };
  GuestTracking: undefined;
  IncidentHistory: undefined;
  IncidentDetail: { incidentId: string };
  ManualShare: { incident: IncidentDetail };
  ContactsDirectory: {
    incidentId?: string;
    trackingSecret?: string;
    serviceCategory?: string;
  } | undefined;
  HelpFaq: undefined;
  VoiceAssistant: undefined;
  Notifications: undefined;
  CoordinatorRoot: undefined;
  CoordinatorDashboard: undefined;
  CoordinatorIncidents: { initialUnlocated?: boolean } | undefined;
  CoordinatorIncidentDetail: { incidentId: string };
  TeamRoot: undefined;
  TeamDashboard: undefined;
  TeamMissionDetail: { missionId: string };
  CitizenRoot: undefined;
  InsurerDashboard: undefined;
};
