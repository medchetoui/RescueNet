export type UserRole = 'citizen' | 'coordinator' | 'team' | 'admin' | 'insurer';

export type ReportingCapacity = 'victime' | 'temoin' | 'tiers';

export type IncidentCategoryCode =
  | 'circulation'
  | 'incendie'
  | 'inondation'
  | 'accident_domestique'
  | 'urgence_medicale'
  | 'autre_danger';

export type InjuriesValue = 'oui' | 'non' | 'inconnu';
export type DangerLevelValue = 'faible' | 'modere' | 'eleve' | 'inconnu';

export type IncidentStatus =
  | 'nouveau'
  | 'en_verification'
  | 'intervention_demandee'
  | 'equipe_affectee'
  | 'intervention_en_cours'
  | 'intervention_terminee'
  | 'cloture'
  | 'rejete'
  | 'doublon';

export type LocationSource = 'gps' | 'map_manual' | 'text_only' | 'coordinator_corrected';

export type RescueTeamType = 'ambulance' | 'fire' | 'rescue';

export type DraftTransmissionStatus =
  | 'local_draft'
  | 'pending_submission'
  | 'sending'
  | 'unconfirmed'
  | 'received'
  | 'media_failed';

export interface Zone {
  id: number;
  code: string;
  name: string;
  city: string;
}

export interface TeamBrief {
  id: string;
  code: string;
  name: string;
  internal_status: 'available' | 'busy' | 'unavailable';
  team_type?: RescueTeamType;
}

export interface RescueTeam extends TeamBrief {
  team_type: RescueTeamType;
  zone_id: number | null;
  zone_name: string | null;
  status_label: string;
  is_active: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  role_label: string;
  zone: Zone | null;
  team: TeamBrief | null;
  created_at: string;
}

export interface IncidentLocation {
  latitude: string | number | null;
  longitude: string | number | null;
  source: LocationSource;
  accuracy_meters: number | null;
  landmark: string;
  zone_id: number | null;
  zone_name?: string | null;
  is_confirmed: boolean;
  has_coordinates?: boolean;
  initial_snapshot?: Record<string, unknown> | null;
}

export interface IncidentMediaItem {
  id: string;
  image_format: 'JPEG' | 'PNG';
  size_bytes: number;
  uploaded_at: string;
}

export interface IncidentHistoryItem {
  id: number;
  action: string;
  actor_label?: string;
  previous_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
  reason?: string;
  server_timestamp: string;
}

export interface AIAnalysisItem {
  id: string;
  model_name: string;
  source_description_version: number;
  status: 'pending' | 'completed' | 'unavailable' | 'not_applicable' | 'obsolete';
  is_outdated: boolean;
  suggested_category: string;
  known_facts: string[];
  unknown_information: string[];
  indicative_priority: 'elevee' | 'ordinaire' | 'indeterminee' | '';
  justification: string;
  summary: string;
  suggested_service_categories: string[];
  warnings: string[];
  error_reason: string;
  attempt_count: number;
  human_decision: 'pending' | 'accepted' | 'modified' | 'rejected';
  human_decision_note: string;
  human_modified_payload: Record<string, unknown> | null;
  human_decided_at: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface MissionEventItem {
  id: number;
  event_type: string;
  note: string;
  source: 'team' | 'coordinator' | 'system';
  author_label: string;
  server_timestamp: string;
}

export interface Mission {
  id: string;
  incident_id: string;
  incident_reference?: string;
  incident_status?: IncidentStatus;
  incident_type_code?: IncidentCategoryCode;
  incident_type_label?: string;
  danger_level?: DangerLevelValue;
  danger_level_label?: string;
  injuries?: InjuriesValue;
  injuries_label?: string;
  people_count?: number | null;
  location_summary?: {
    latitude: string | number | null;
    longitude: string | number | null;
    landmark: string;
    zone_name: string | null;
    has_coordinates: boolean;
  } | null;
  team_id: string | null;
  team_name: string | null;
  team_code: string | null;
  status:
    | 'requested'
    | 'assigned'
    | 'accepted'
    | 'en_route'
    | 'on_scene'
    | 'transporting'
    | 'in_progress'
    | 'completed'
    | 'cancelled';
  status_label?: string;
  instructions: string;
  final_observations: string;
  requested_at: string;
  assigned_at: string | null;
  accepted_at: string | null;
  completed_at: string | null;
  version: number;
  events: MissionEventItem[];
}

export interface IncidentSummary {
  id: string;
  reference: string;
  reporting_capacity: ReportingCapacity;
  incident_type_code: IncidentCategoryCode;
  incident_type_label: string;
  effective_type_code: IncidentCategoryCode;
  effective_type_label: string;
  status: IncidentStatus;
  status_label: string;
  injuries: InjuriesValue;
  injuries_label: string;
  danger_level: DangerLevelValue;
  danger_level_label: string;
  people_count: number | null;
  version: number;
  received_at: string;
  updated_at: string;
  closed_at: string | null;
  location: IncidentLocation;
  media_count: number;
  parent_incident_id: string | null;
}

export interface IncidentDetail extends IncidentSummary {
  needs_insurance?: boolean;
  insurance_company?: string;
  author_email?: string | null;
  author_name?: string | null;
  description: string;
  additional_info: string;
  description_version?: number;
  client_created_at: string | null;
  intervention_requested_at: string | null;
  team_assigned_at: string | null;
  mission_accepted_at: string | null;
  intervention_completed_at: string | null;
  parent_reference?: string | null;
  duplicate_children_refs?: Array<{ id: string; reference: string; received_at: string }>;
  media_items: IncidentMediaItem[];
  history_events: IncidentHistoryItem[];
  ai_analyses?: AIAnalysisItem[];
  interventions?: Mission[];
}

export interface GuestTrackingResult {
  reference: string;
  incident_type: IncidentCategoryCode;
  incident_type_label: string;
  status: IncidentStatus;
  status_label: string;
  received_at: string;
  updated_at: string;
  closed_at: string | null;
  public_timeline: Array<{
    action: string;
    status?: string;
    server_timestamp: string;
  }>;
}

export interface ServiceProvider {
  id: string;
  service_category: string;
  category_label: string;
  zone_id: number | null;
  zone_name: string | null;
  display_name: string;
  verified_phone_number: string | null;
  display_contact: string;
  verification_source: string;
  last_verified_at: string | null;
  verification_status: 'verified' | 'unverified';
  notes: string;
}

export interface NotificationItem {
  id: string;
  incident_id: string | null;
  incident_reference: string | null;
  event_type: string;
  title: string;
  message: string;
  channel: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface StatsDashboard {
  timezone: string;
  evaluated_at: string;
  filters: Record<string, string | null>;
  signals_received: number;
  total_primary_incidents: number;
  excluded_rejected_count: number;
  excluded_duplicate_count: number;
  active_incidents: number;
  closed_incidents: number;
  by_category: Array<{ code: string; label: string; count: number }>;
  by_zone: Array<{ zone_id: number | null; zone_name: string; count: number }>;
  teams: { available: number; busy: number; unavailable: number };
  assigned_missions: number;
  activity_by_team: Array<{ team_id: string; team_name: string; accepted_missions_count: number }>;
  pickup_delay: { usable_count: number; average_minutes: number | null };
  intervention_duration: {
    usable_count: number;
    total_minutes: number;
    average_minutes: number | null;
    anomalies_count: number;
  };
}

export interface LocalPhotoPending {
  uploadKey: string;
  uri: string;
  mimeType: 'image/jpeg' | 'image/png';
  sizeBytes: number;
  uploaded: boolean;
  error?: string;
}

export interface LocalIncidentDraft {
  needsInsurance?: boolean;
  insuranceCompany?: string;
  localId: string;
  ownerKey: string; // 'guest' ou user.id pour cloisonnement strict sur téléphone partagé
  idempotencyKey: string;
  trackingSecret?: string;
  reportingCapacity: ReportingCapacity;
  incidentType: IncidentCategoryCode;
  description: string;
  additionalInfo: string;
  peopleCount: number | null;
  injuries: InjuriesValue;
  dangerLevel: DangerLevelValue;
  location: {
    latitude: number | null;
    longitude: number | null;
    source: LocationSource;
    accuracyMeters: number | null;
    landmark: string;
    zoneId: number | null;
    isConfirmed: boolean;
  };
  photos: LocalPhotoPending[];
  transmissionStatus: DraftTransmissionStatus;
  serverIncidentId?: string;
  serverReference?: string;
  serverReceivedAt?: string;
  lastAttemptAt?: string;
  lastErrorMessage?: string;
  createdAt: string;
  expiresAt: string;
}
