import { apiClient } from './api';

export type ClaimStatus = 'pending' | 'dispatched' | 'constat_done' | 'closed';

export interface InsuranceClaim {
  id: string;
  incident: string;
  incident_reference: string;
  company_name: string;
  insurer_email: string | null;
  constatateur_name: string;
  status: ClaimStatus;
  status_label: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export async function fetchClaims(incidentId?: string): Promise<InsuranceClaim[]> {
  const { data } = await apiClient.get<{ results: InsuranceClaim[] }>('/insurance/claims/', {
    params: { page_size: 100, ...(incidentId ? { incident: incidentId } : {}) },
  });
  return data.results;
}

export async function createClaim(payload: {
  incident: string;
  company_name: string;
  insurer_email: string;
}): Promise<InsuranceClaim> {
  const { data } = await apiClient.post<InsuranceClaim>('/insurance/claims/', payload);
  return data;
}

export async function updateClaim(
  id: string,
  payload: Partial<Pick<InsuranceClaim, 'constatateur_name' | 'status' | 'notes'>>
): Promise<InsuranceClaim> {
  const { data } = await apiClient.patch<InsuranceClaim>(`/insurance/claims/${id}/`, payload);
  return data;
}
