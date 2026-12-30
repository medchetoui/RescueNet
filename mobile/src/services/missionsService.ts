import { Mission, RescueTeam, StatsDashboard } from '../models/types';
import { apiClient } from './api';

export async function fetchTeams(statusFilter?: string): Promise<RescueTeam[]> {
  const resp = await apiClient.get<RescueTeam[]>('/teams/', {
    params: statusFilter ? { status: statusFilter } : undefined,
  });
  return resp.data;
}

export async function fetchMissions(statusFilter?: string): Promise<Mission[]> {
  const resp = await apiClient.get<Mission[]>('/missions/', {
    params: statusFilter ? { status: statusFilter } : undefined,
  });
  return resp.data;
}

export async function fetchMissionDetail(missionId: string): Promise<Mission> {
  const resp = await apiClient.get<Mission>(`/missions/${missionId}/`);
  return resp.data;
}

export async function assignMission(
  missionId: string,
  teamId: string,
  version: number
): Promise<Mission> {
  const resp = await apiClient.post<Mission>(`/missions/${missionId}/assign/`, {
    team_id: teamId,
    version,
  });
  return resp.data;
}

export async function recordMissionEvent(
  missionId: string,
  payload: {
    event_type: 'accepted' | 'observation' | 'completed';
    version: number;
    note?: string;
    reason?: string;
  }
): Promise<Mission> {
  const resp = await apiClient.post<Mission>(`/missions/${missionId}/events/`, payload);
  return resp.data;
}

export async function updateMissionStatus(
  missionId: string,
  payload: {
    status: 'accepted' | 'en_route' | 'on_scene' | 'transporting' | 'completed';
    version: number;
    note?: string;
    reason?: string;
  }
): Promise<Mission> {
  const resp = await apiClient.post<Mission>(`/missions/${missionId}/status/`, payload);
  return resp.data;
}

export async function fetchStatsDashboard(params?: {
  date_from?: string;
  date_to?: string;
  zone?: string;
}): Promise<StatsDashboard> {
  const resp = await apiClient.get<StatsDashboard>('/stats/', { params });
  return resp.data;
}
