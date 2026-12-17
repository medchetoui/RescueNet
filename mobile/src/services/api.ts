import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  saveAuthTokens,
} from '../storage/secureStorage';

const API_URL_OVERRIDE_KEY = 'rescuenet_api_base_url_override';

export const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Platform.OS === 'web'
    ? 'http://localhost:8000/api/v1'
    : 'http://10.0.2.2:8000/api/v1');

let currentBaseUrl = DEFAULT_API_BASE_URL;
let sessionExpiredListener: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setSessionExpiredListener(cb: (() => void) | null) {
  sessionExpiredListener = cb;
}

export async function initApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_URL_OVERRIDE_KEY);
  if (saved && saved.trim()) {
    currentBaseUrl = saved.trim().replace(/\/+$/, '');
    apiClient.defaults.baseURL = currentBaseUrl;
  }
  return currentBaseUrl;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '') || DEFAULT_API_BASE_URL;
  currentBaseUrl = cleaned;
  apiClient.defaults.baseURL = cleaned;
  await AsyncStorage.setItem(API_URL_OVERRIDE_KEY, cleaned);
  return cleaned;
}

export function getApiBaseUrl(): string {
  return currentBaseUrl;
}

export const apiClient = axios.create({
  baseURL: currentBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

async function refreshAccessToken(): Promise<string | null> {
  const refresh = await getRefreshToken();
  if (!refresh) return null;
  try {
    const resp = await axios.post<{ access: string; refresh?: string }>(
      `${currentBaseUrl}/sessions/refresh/`,
      { refresh },
      { timeout: 10000 }
    );
    const newAccess = resp.data.access;
    const newRefresh = resp.data.refresh || refresh;
    await saveAuthTokens(newAccess, newRefresh);
    return newAccess;
  } catch {
    await clearAuthTokens();
    if (sessionExpiredListener) {
      sessionExpiredListener();
    }
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/sessions/')
    ) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newAccess = await refreshPromise;
      if (newAccess && original.headers) {
        original.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(original);
      }
    }
    return Promise.reject(error);
  }
);

export function isNetworkOrTimeoutError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  return !error.response || error.code === 'ECONNABORTED' || error.message === 'Network Error';
}

export function extractApiErrorMessage(error: unknown, fallback = 'Une erreur est survenue.'): string {
  if (!axios.isAxiosError(error)) return fallback;
  if (!error.response) {
    return 'Connexion au serveur impossible. Vérifiez votre réseau.';
  }
  const data = error.response.data as {
    error?: { message?: string; fields?: Record<string, string[] | string> };
    detail?: string;
  };
  if (data?.error?.fields) {
    const firstKey = Object.keys(data.error.fields)[0];
    if (firstKey) {
      const val = data.error.fields[firstKey];
      const msg = Array.isArray(val) ? val[0] : val;
      if (msg) return String(msg);
    }
  }
  if (data?.error?.message) return data.error.message;
  if (data?.detail) return data.detail;
  return fallback;
}
