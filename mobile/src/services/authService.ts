import { UserProfile, Zone } from '../models/types';
import {
  clearAuthTokens,
  consumePendingRevoke,
  getRefreshToken,
  queuePendingRevoke,
  saveAuthTokens,
} from '../storage/secureStorage';
import { apiClient, isNetworkOrTimeoutError } from './api';

export interface LoginResponse {
  access: string;
  refresh: string;
  user: UserProfile;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  // Traiter une éventuelle révocation hors-ligne en attente (EF-04)
  const pending = await consumePendingRevoke();
  if (pending) {
    apiClient.post('/sessions/refresh/', { refresh: pending }).catch(() => undefined);
  }
  const resp = await apiClient.post<LoginResponse>('/sessions/', { email, password });
  await saveAuthTokens(resp.data.access, resp.data.refresh);
  return resp.data;
}

export async function registerCitizenRequest(payload: {
  email: string;
  password: string;
  password_confirm: string;
  display_name?: string;
}): Promise<UserProfile> {
  const resp = await apiClient.post<UserProfile>('/accounts/', payload);
  return resp.data;
}

export async function logoutRequest(): Promise<void> {
  const refresh = await getRefreshToken();
  try {
    await apiClient.delete('/sessions/current/', {
      data: refresh ? { refresh } : {},
    });
  } catch (err) {
    // Hors-ligne : mettre la révocation en file et verrouiller localement (EF-04)
    if (isNetworkOrTimeoutError(err) && refresh) {
      await queuePendingRevoke(refresh);
    }
  } finally {
    await clearAuthTokens();
  }
}

export async function fetchMe(): Promise<UserProfile> {
  const resp = await apiClient.get<UserProfile>('/me/');
  return resp.data;
}

export async function updateMe(payload: {
  display_name?: string;
  email?: string;
  current_password?: string;
  new_password?: string;
  new_password_confirm?: string;
}): Promise<UserProfile> {
  const resp = await apiClient.patch<UserProfile>('/me/', payload);
  return resp.data;
}

export async function fetchZones(): Promise<Zone[]> {
  const resp = await apiClient.get<Zone[]>('/zones/');
  return resp.data;
}
