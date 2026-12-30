import {
  AIAnalysisItem,
  GuestTrackingResult,
  IncidentDetail,
  IncidentMediaItem,
  IncidentStatus,
  IncidentSummary,
  LocalIncidentDraft,
  LocalPhotoPending,
} from '../models/types';
import { apiClient } from './api';

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface IncidentCreateResponse {
  id: string;
  reference: string;
  status: IncidentStatus;
  status_label: string;
  version: number;
  received_at: string;
  injuries: string;
  danger_level: string;
  people_count: number | null;
  created: boolean;
  tracking_secret?: string;
}

export async function submitIncidentDraft(
  draft: LocalIncidentDraft
): Promise<IncidentCreateResponse> {
  const payload: Record<string, unknown> = {
    reporting_capacity: draft.reportingCapacity,
    incident_type: draft.incidentType,
    description: draft.description,
    additional_info: draft.additionalInfo,
    people_count: draft.peopleCount,
    injuries: draft.injuries,
    danger_level: draft.dangerLevel,
    needs_insurance: draft.needsInsurance ?? false,
    insurance_company: draft.insuranceCompany ?? '',
    client_created_at: draft.createdAt,
    location: {
      latitude:
        draft.location.latitude !== null ? draft.location.latitude.toFixed(6) : null,
      longitude:
        draft.location.longitude !== null ? draft.location.longitude.toFixed(6) : null,
      source: draft.location.source,
      accuracy_meters: draft.location.accuracyMeters,
      landmark: draft.location.landmark,
      zone_id: draft.location.zoneId,
      is_confirmed: draft.location.isConfirmed,
    },
  };

  if (draft.trackingSecret) {
    payload.tracking_secret = draft.trackingSecret;
  }

  const resp = await apiClient.post<IncidentCreateResponse>('/incidents/', payload, {
    headers: {
      'Idempotency-Key': draft.idempotencyKey,
    },
  });
  return resp.data;
}

export async function uploadIncidentPhoto(
  incidentId: string,
  photo: LocalPhotoPending,
  trackingSecret?: string
): Promise<IncidentMediaItem> {
  const form = new FormData();
  const ext = photo.mimeType === 'image/png' ? 'png' : 'jpg';
  form.append('file', {
    uri: photo.uri,
    name: `photo_${photo.uploadKey}.${ext}`,
    type: photo.mimeType,
  } as unknown as Blob);

  if (trackingSecret) {
    form.append('tracking_secret', trackingSecret);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'multipart/form-data',
    'Upload-Idempotency-Key': photo.uploadKey,
  };
  if (trackingSecret) {
    headers['X-Tracking-Secret'] = trackingSecret;
  }

  const resp = await apiClient.post<IncidentMediaItem>(
    `/incidents/${incidentId}/media/`,
    form,
    { headers, timeout: 30000 }
  );
  return resp.data;
}

export async function fetchIncidents(params?: {
  page?: number;
  status?: string;
  incident_type?: string;
  zone?: string;
  unlocated?: boolean;
  search?: string;
}): Promise<PaginatedResponse<IncidentSummary>> {
  const resp = await apiClient.get<PaginatedResponse<IncidentSummary>>('/incidents/', {
    params: {
      ...params,
      unlocated: params?.unlocated ? 'true' : undefined,
    },
  });
  return resp.data;
}

export async function fetchIncidentDetail(incidentId: string): Promise<IncidentDetail> {
  const resp = await apiClient.get<IncidentDetail>(`/incidents/${incidentId}/`);
  return resp.data;
}

export async function trackGuestIncident(
  reference: string,
  trackingSecret: string
): Promise<GuestTrackingResult> {
  const resp = await apiClient.post<GuestTrackingResult>('/tracking/', {
    reference: reference.trim().toUpperCase(),
    tracking_secret: trackingSecret.trim(),
  });
  return resp.data;
}

export async function transitionIncident(
  incidentId: string,
  payload: {
    target_status: IncidentStatus;
    version: number;
    reason?: string;
    parent_incident_id?: string | null;
    mission_instructions?: string;
  }
): Promise<IncidentDetail> {
  const resp = await apiClient.post<IncidentDetail>(
    `/incidents/${incidentId}/transitions/`,
    payload
  );
  return resp.data;
}

export async function correctIncident(
  incidentId: string,
  payload: {
    version: number;
    reason: string;
    validated_incident_type?: string;
    description?: string;
    additional_info?: string;
    people_count?: number | null;
    injuries?: string;
    danger_level?: string;
    location?: {
      latitude?: string | number | null;
      longitude?: string | number | null;
      landmark?: string;
      zone_id?: number | null;
    };
  }
): Promise<IncidentDetail> {
  const resp = await apiClient.patch<IncidentDetail>(
    `/incidents/${incidentId}/correct/`,
    payload
  );
  return resp.data;
}

export async function reprocessIncidentAI(incidentId: string): Promise<AIAnalysisItem> {
  const resp = await apiClient.post<AIAnalysisItem>(
    `/incidents/${incidentId}/ai-reprocess/`,
    { sync: true },
    { timeout: 35000 }
  );
  return resp.data;
}

export async function submitAIHumanDecision(
  analysisId: string,
  payload: {
    decision: 'accepted' | 'modified' | 'rejected';
    note?: string;
    modified_payload?: Record<string, unknown> | null;
  }
): Promise<AIAnalysisItem> {
  const resp = await apiClient.post<AIAnalysisItem>(
    `/ai-analyses/${analysisId}/decision/`,
    payload
  );
  return resp.data;
}

export async function fetchAIHealth(): Promise<{
  is_reachable: boolean;
  configured_model: string;
  model_available: boolean;
  timeout_seconds: number;
}> {
  const resp = await apiClient.get('/ai/status/');
  return resp.data;
}

export type AssistantStep = 'situation' | 'details' | 'location' | 'review';

export interface VoiceAssistantReply {
  reply: string;
  next_step: AssistantStep;
  suggested_reporting_capacity: 'victime' | 'temoin' | 'tiers';
  suggested_category:
    | 'circulation'
    | 'incendie'
    | 'inondation'
    | 'accident_domestique'
    | 'urgence_medicale'
    | 'autre_danger';
  suggested_injuries: 'oui' | 'non' | 'inconnu';
  suggested_danger: 'faible' | 'modere' | 'eleve' | 'inconnu';
  suggested_people_count: number | null;
  suggested_landmark: string;
  extracted_description: string;
  ready_to_submit: boolean;
  ollama_used: boolean;
  model_name: string;
}

export async function askVoiceAssistant(
  message: string,
  history: Array<{ role: 'user' | 'ai'; text: string }> = [],
  current_step: AssistantStep = 'situation',
  collected: Record<string, unknown> = {}
): Promise<VoiceAssistantReply> {
  const resp = await apiClient.post<VoiceAssistantReply>(
    '/ai/assistant/',
    { message, history, current_step, collected },
    { timeout: 35000 }
  );
  return resp.data;
}

export async function transcribeAudio(
  uri: string
): Promise<{ text: string; language: string }> {
  const form = new FormData();
  const ext = uri.split('.').pop()?.toLowerCase() || 'm4a';
  const mime = ext === 'wav' ? 'audio/wav' : ext === 'mp3' ? 'audio/mpeg' : 'audio/m4a';
  form.append('file', {
    uri,
    name: `voice_${Date.now()}.${ext}`,
    type: mime,
  } as unknown as Blob);

  const resp = await apiClient.post<{ text: string; language: string }>(
    '/ai/transcribe/',
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }
  );
  return resp.data;
}
