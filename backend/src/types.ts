export interface PlanningApplication {
  id: string;
  reference: string;
  url: string;
  description: string;
  address: string;
  status: string;
  applicationType: string;
  caseOfficer: string;
  parish: string;
  ward: string;
  applicant: string;
  agent?: string;
  dateReceived: string;
  dateValid?: string;
  targetDate?: string;
  lastChecked: string;
  lastCheckedDocuments: string;
  lastChanged: string;
  timeline: TimelineEvent[];
  documents: DocumentItem[];
  snapshotHash: string;
  source: 'nwleics' | 'heather-parish' | 'manual';
}

export interface TimelineEvent {
  date: string;
  title: string;
  description: string;
  isCompleted: boolean;
}

export interface DocumentItem {
  name: string;
  type: string;
  date: string;
  url?: string;
}

// One record per device. A device is subscribed to zero or more application IDs.
export interface DeviceSubscription {
  deviceId: string;
  token: string;
  subscribedAppIds: string[];
  registeredAt: string;
}

export interface AppNotification {
  id: string;
  applicationId: string;
  applicationRef: string;
  type: 'status_update' | 'new_document' | 'new_comment' | 'decision' | 'general';
  title: string;
  body: string;
  timestamp: string;
  isRead: boolean;
}

export interface AppData {
  applications: PlanningApplication[];
  subscriptions: DeviceSubscription[];
  notifications: AppNotification[];
}

export interface ScrapedData {
  reference: string;
  description: string;
  address: string;
  status: string;
  applicationType: string;
  caseOfficer: string;
  parish: string;
  ward: string;
  applicant: string;
  agent?: string;
  dateReceived: string;
  dateValid?: string;
  targetDate?: string;
  timeline: TimelineEvent[];
  documents: DocumentItem[];
}

export interface ChangeResult {
  hasChanged: boolean;
  changes: ChangeDetail[];
}

export interface ChangeDetail {
  field: string;
  oldValue: string;
  newValue: string;
  notificationType: AppNotification['type'];
  notificationTitle: string;
  notificationBody: string;
}
