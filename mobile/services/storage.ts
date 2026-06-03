import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlanningApplication } from '../types';

const KEYS = {
  API_URL: 'api_url',
  DEVICE_ID: 'device_id',
  PUSH_TOKEN: 'push_token',
  PIN_PREFIX: 'pin_',
  SUB_PREFIX: 'sub_',
};

// ── Device identity ──────────────────────────────────────────────────────────

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function getDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(KEYS.DEVICE_ID);
  if (!id) {
    id = generateUUID();
    await AsyncStorage.setItem(KEYS.DEVICE_ID, id);
  }
  return id;
}

// ── API URL ───────────────────────────────────────────────────────────────────

export async function getStoredApiUrl(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.API_URL);
}

export async function setStoredApiUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.API_URL, url);
}

// ── Push token ────────────────────────────────────────────────────────────────

export async function getStoredPushToken(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.PUSH_TOKEN);
}

export async function setStoredPushToken(token: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.PUSH_TOKEN, token);
}

// ── Per-device pins (never sent to the backend) ───────────────────────────────

export async function isPinned(appId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(KEYS.PIN_PREFIX + appId)) === 'true';
}

export async function setPin(appId: string, pinned: boolean): Promise<void> {
  if (pinned) {
    await AsyncStorage.setItem(KEYS.PIN_PREFIX + appId, 'true');
  } else {
    await AsyncStorage.removeItem(KEYS.PIN_PREFIX + appId);
  }
}

// ── Per-device notification subscriptions ────────────────────────────────────

export async function isSubscribed(appId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(KEYS.SUB_PREFIX + appId)) === 'true';
}

export async function setSubscribed(appId: string, subscribed: boolean): Promise<void> {
  if (subscribed) {
    await AsyncStorage.setItem(KEYS.SUB_PREFIX + appId, 'true');
  } else {
    await AsyncStorage.removeItem(KEYS.SUB_PREFIX + appId);
  }
}

// ── Merge local preferences onto a list of backend applications ───────────────
// Call this after fetching from the API so isPinned / isTracked reflect this device.

export async function mergePreferences(apps: PlanningApplication[]): Promise<PlanningApplication[]> {
  const pairs = await Promise.all(
    apps.map(async (a) => ({
      ...a,
      isPinned: await isPinned(a.id),
      isTracked: await isSubscribed(a.id),
    }))
  );
  return pairs;
}
