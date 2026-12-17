import { NotificationItem, ServiceProvider } from '../models/types';
import { PaginatedResponse } from './incidentsService';
import { apiClient } from './api';

export async function fetchContacts(params?: {
  service_category?: string;
  zone_id?: number;
  verified_only?: boolean;
}): Promise<ServiceProvider[]> {
  const resp = await apiClient.get<ServiceProvider[]>('/contacts/', {
    params: {
      ...params,
      verified_only: params?.verified_only ? 'true' : undefined,
    },
  });
  return resp.data;
}

export async function logIncidentContact(
  incidentId: string,
  payload: {
    service_provider_id?: string | null;
    channel: 'dialer' | 'share';
    action_status: 'composeur_ouvert' | 'partage_lance' | 'contact_confirme';
    note?: string;
    tracking_secret?: string;
  }
): Promise<void> {
  await apiClient.post(`/incidents/${incidentId}/contacts/`, payload);
}

export async function fetchNotifications(): Promise<PaginatedResponse<NotificationItem>> {
  const resp = await apiClient.get<PaginatedResponse<NotificationItem>>('/notifications/');
  return resp.data;
}

export async function markNotificationRead(id: string): Promise<NotificationItem> {
  const resp = await apiClient.post<NotificationItem>(`/notifications/${id}/read/`);
  return resp.data;
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.post('/notifications/read-all/');
}
