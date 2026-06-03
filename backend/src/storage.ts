import fs from 'fs';
import path from 'path';
import { AppData, PlanningApplication, AppNotification, DeviceSubscription } from './types';

const DATA_FILE = process.env.DATA_FILE_PATH || './data/app-data.json';

const DEFAULT_DATA: AppData = {
  applications: [
    {
      id: 'T9BBUELR0SF00',
      reference: '26/000075/PIP',
      url: 'https://plans.nwleics.gov.uk/public-access/applicationDetails.do?activeTab=details&keyVal=T9BBUELR0SF00',
      description: 'Permission in Principle for the erection of 1 self-build dwelling with garage and associated works',
      address: 'Corner Farm, 2 Main Street, Heather, Coalville, Leicestershire, LE67 2QP',
      status: 'Received',
      applicationType: 'Permission in Principle',
      caseOfficer: 'Dee Wood',
      parish: 'Heather',
      ward: 'Sence Valley',
      applicant: 'Mrs S Richichi',
      dateReceived: '23 Jan 2026',
      lastChecked: new Date(0).toISOString(),
      lastCheckedDocuments: new Date(0).toISOString(),
      lastChanged: new Date().toISOString(),
      timeline: [
        { date: '23 Jan 2026', title: 'Application Received', description: 'Application validated and added to the system', isCompleted: true },
        { date: '24 Jan 2026', title: 'Under Validation', description: 'Application is being checked and validated', isCompleted: true },
        { date: '20 Feb 2026', title: 'Validated', description: 'Application has been validated and is now being processed', isCompleted: true },
        { date: '', title: 'Decision Pending', description: 'Awaiting decision from planning authority', isCompleted: false },
        { date: '', title: 'Decision Issued', description: 'Final decision will be issued and published', isCompleted: false },
      ],
      documents: [],
      snapshotHash: '',
      source: 'nwleics',
    },
  ],
  subscriptions: [],
  notifications: [],
};

function ensureDataDir(): void {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadData(): AppData {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    saveData(DEFAULT_DATA);
    return DEFAULT_DATA;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AppData;
    // Migrate legacy data that still has pushTokens instead of subscriptions
    if (!parsed.subscriptions) {
      parsed.subscriptions = [];
    }
    return parsed;
  } catch {
    console.error('Failed to load data, using defaults');
    return DEFAULT_DATA;
  }
}

export function saveData(data: AppData): void {
  ensureDataDir();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ── Applications ────────────────────────────────────────────────────────────

export function getApplications(): PlanningApplication[] {
  return loadData().applications;
}

export function getApplication(id: string): PlanningApplication | undefined {
  return loadData().applications.find((a) => a.id === id);
}

export function upsertApplication(app: PlanningApplication): void {
  const data = loadData();
  const idx = data.applications.findIndex((a) => a.id === app.id);
  if (idx >= 0) {
    data.applications[idx] = app;
  } else {
    data.applications.push(app);
  }
  saveData(data);
}

export function deleteApplication(id: string): void {
  const data = loadData();
  data.applications = data.applications.filter((a) => a.id !== id);
  // Clean up any subscriptions that referenced this app
  data.subscriptions.forEach((s) => {
    s.subscribedAppIds = s.subscribedAppIds.filter((aid) => aid !== id);
  });
  saveData(data);
}

// ── Per-device subscriptions ────────────────────────────────────────────────

export function upsertDeviceToken(deviceId: string, token: string): void {
  const data = loadData();
  const existing = data.subscriptions.find((s) => s.deviceId === deviceId);
  if (existing) {
    existing.token = token;
  } else {
    data.subscriptions.push({ deviceId, token, subscribedAppIds: [], registeredAt: new Date().toISOString() });
  }
  saveData(data);
}

export function subscribeDeviceToApp(deviceId: string, appId: string): void {
  const data = loadData();
  let device = data.subscriptions.find((s) => s.deviceId === deviceId);
  if (!device) {
    device = { deviceId, token: '', subscribedAppIds: [], registeredAt: new Date().toISOString() };
    data.subscriptions.push(device);
  }
  if (!device.subscribedAppIds.includes(appId)) {
    device.subscribedAppIds.push(appId);
    saveData(data);
  }
}

export function unsubscribeDeviceFromApp(deviceId: string, appId: string): void {
  const data = loadData();
  const device = data.subscriptions.find((s) => s.deviceId === deviceId);
  if (!device) return;
  device.subscribedAppIds = device.subscribedAppIds.filter((id) => id !== appId);
  saveData(data);
}

export function getSubscribedTokensForApp(appId: string): string[] {
  return loadData()
    .subscriptions.filter((s) => s.subscribedAppIds.includes(appId) && s.token)
    .map((s) => s.token);
}

export function getDeviceSubscribedAppIds(deviceId: string): string[] {
  return loadData().subscriptions.find((s) => s.deviceId === deviceId)?.subscribedAppIds ?? [];
}

// ── Notifications ───────────────────────────────────────────────────────────

export function addNotification(notification: AppNotification): void {
  const data = loadData();
  data.notifications.unshift(notification);
  if (data.notifications.length > 200) {
    data.notifications = data.notifications.slice(0, 200);
  }
  saveData(data);
}

export function getNotifications(): AppNotification[] {
  return loadData().notifications;
}

export function markNotificationRead(id: string): void {
  const data = loadData();
  const n = data.notifications.find((n) => n.id === id);
  if (n) {
    n.isRead = true;
    saveData(data);
  }
}
