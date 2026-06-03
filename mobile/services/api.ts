import Constants from 'expo-constants';
import { PlanningApplication, AppNotification } from '../types';

const extraApiUrl =
  (Constants.expoConfig?.extra?.apiUrl as string) ||
  (Constants.manifest as any)?.extra?.apiUrl as string;

let BASE_URL: string = extraApiUrl || 'http://localhost:3001';

export function setApiUrl(url: string): void {
  BASE_URL = url.replace(/\/$/, '');
}

export function getApiUrl(): string {
  return BASE_URL;
}

// ── Core fetch wrapper ────────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({})) as Record<string, string>;
      throw new Error(payload['error'] || `HTTP ${res.status}`);
    }

    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timer);
  }
}

const get  = <T>(path: string)                    => request<T>('GET',    path);
const post = <T>(path: string, body?: unknown)    => request<T>('POST',   path, body);
const del  = <T>(path: string, body?: unknown)    => request<T>('DELETE', path, body);
const patch = <T>(path: string, body?: unknown)   => request<T>('PATCH',  path, body);

// ── Applications ──────────────────────────────────────────────────────────────

export const fetchApplications  = () => get<PlanningApplication[]>('/api/applications');
export const fetchApplication   = (id: string) => get<PlanningApplication>(`/api/applications/${id}`);
export const addApplication     = (body: { url?: string; reference?: string }) => post<PlanningApplication>('/api/applications', body);
export const deleteApplication  = (id: string) => del<{ success: boolean }>(`/api/applications/${id}`);
export const refreshApplication = (id: string) => post<PlanningApplication>(`/api/applications/${id}/refresh`);

// ── Per-device subscriptions ──────────────────────────────────────────────────

export const registerDeviceToken  = (deviceId: string, token: string) =>
  post<{ success: boolean }>(`/api/devices/${encodeURIComponent(deviceId)}/token`, { token });

export const subscribeToApp = (deviceId: string, appId: string, token?: string) =>
  post<{ success: boolean }>(`/api/devices/${encodeURIComponent(deviceId)}/subscriptions/${appId}`, { token });

export const unsubscribeFromApp = (deviceId: string, appId: string) =>
  del<{ success: boolean }>(`/api/devices/${encodeURIComponent(deviceId)}/subscriptions/${appId}`);

export const fetchSubscribedAppIds = (deviceId: string) =>
  get<string[]>(`/api/devices/${encodeURIComponent(deviceId)}/subscriptions`);

// ── Notifications ─────────────────────────────────────────────────────────────

export const fetchNotifications      = () => get<AppNotification[]>('/api/notifications');
export const markNotificationRead    = (id: string) => patch<{ success: boolean }>(`/api/notifications/${id}/read`);
export const markAllNotificationsRead = () => post<{ success: boolean }>('/api/notifications/read-all');
export const triggerPoll             = () => post<{ message: string }>('/api/poll');

export async function checkHealth(): Promise<boolean> {
  try {
    await request('GET', '/health', undefined, 5000);
    return true;
  } catch {
    return false;
  }
}
