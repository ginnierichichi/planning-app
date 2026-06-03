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
  lastChanged: string;
  timeline: TimelineEvent[];
  documents: DocumentItem[];
  snapshotHash: string;
  isPinned: boolean;
  isTracked: boolean;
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

export interface FilterState {
  applicationType: string;
  status: string;
  parish: string;
  ward: string;
  dateFrom: string;
  dateTo: string;
}
