import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import {
  getApplications,
  getApplication,
  upsertApplication,
  deleteApplication,
  upsertDeviceToken,
  subscribeDeviceToApp,
  unsubscribeDeviceFromApp,
  getDeviceSubscribedAppIds,
  getNotifications,
  markNotificationRead,
} from './storage';
import { scrapeNwLeicsApplication, resolveToKeyValUrl, hashApplicationData } from './scraper';
import { startScheduler, pollAllApplications } from './scheduler';
import { PlanningApplication } from './types';

const app = express();
const PORT = parseInt(process.env.PORT || '3001', 10);

app.use(cors());
app.use(express.json());

function id(req: Request): string {
  return (req.params as Record<string, string>)['id'] ?? '';
}

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ── Applications ─────────────────────────────────────────────────────────────

app.get('/api/applications', (_req: Request, res: Response) => {
  res.json(getApplications());
});

app.get('/api/applications/:id', (req: Request, res: Response) => {
  const found = getApplication(id(req));
  if (!found) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(found);
});

app.post('/api/applications', async (req: Request, res: Response) => {
  const { url, reference } = req.body as { url?: string; reference?: string };

  const rawInput = url || reference;
  if (!rawInput) { res.status(400).json({ error: 'url or reference required' }); return; }

  try {
    // Resolve to a canonical keyVal URL first so scraping always has a proper URL
    const resolvedUrl = await resolveToKeyValUrl(rawInput);
    if (!resolvedUrl) {
      res.status(422).json({ error: `Could not find application "${rawInput}" on the NW Leicestershire planning portal. Check the reference number is correct (e.g. 26/000075/PIP).` });
      return;
    }

    const scraped = await scrapeNwLeicsApplication(resolvedUrl);
    if (!scraped) { res.status(422).json({ error: 'Could not scrape application data from URL' }); return; }

    const keyValMatch = resolvedUrl.match(/keyVal=([^&]+)/);
    const appId = keyValMatch ? keyValMatch[1] : Date.now().toString();
    const now = new Date().toISOString();

    const newApp: PlanningApplication = {
      id: appId,
      reference: scraped.reference || reference || appId,
      url: resolvedUrl,
      description: scraped.description,
      address: scraped.address,
      status: scraped.status,
      applicationType: scraped.applicationType,
      caseOfficer: scraped.caseOfficer,
      parish: scraped.parish,
      ward: scraped.ward,
      applicant: scraped.applicant,
      agent: scraped.agent,
      dateReceived: scraped.dateReceived,
      dateValid: scraped.dateValid,
      targetDate: scraped.targetDate,
      timeline: scraped.timeline,
      documents: scraped.documents,
      snapshotHash: hashApplicationData(scraped),
      lastChecked: now,
      lastCheckedDocuments: now,
      lastChanged: now,
      source: 'nwleics',
    };

    upsertApplication(newApp);
    res.status(201).json(newApp);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Server error' });
  }
});

app.delete('/api/applications/:id', (req: Request, res: Response) => {
  deleteApplication(id(req));
  res.json({ success: true });
});

app.post('/api/applications/:id/refresh', async (req: Request, res: Response) => {
  const appId = id(req);
  if (!getApplication(appId)) { res.status(404).json({ error: 'Not found' }); return; }
  try {
    await pollAllApplications();
    res.json(getApplication(appId));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Refresh failed' });
  }
});

// ── Per-device subscriptions ─────────────────────────────────────────────────

// Register / update the push token for this device.
app.post('/api/devices/:deviceId/token', (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  if (!token) { res.status(400).json({ error: 'token required' }); return; }
  upsertDeviceToken(id(req), token);
  res.json({ success: true });
});

// Get which application IDs this device is subscribed to.
app.get('/api/devices/:deviceId/subscriptions', (req: Request, res: Response) => {
  res.json(getDeviceSubscribedAppIds(id(req)));
});

// Subscribe this device to a specific application.
app.post('/api/devices/:deviceId/subscriptions/:appId', (req: Request, res: Response) => {
  const { token } = req.body as { token?: string };
  const deviceId = id(req);
  const appId = (req.params as Record<string, string>)['appId'] ?? '';
  if (!getApplication(appId)) { res.status(404).json({ error: 'Application not found' }); return; }
  // Ensure device record exists (token optional here — may have been registered separately)
  if (token) upsertDeviceToken(deviceId, token);
  subscribeDeviceToApp(deviceId, appId);
  res.json({ success: true });
});

// Unsubscribe this device from a specific application.
app.delete('/api/devices/:deviceId/subscriptions/:appId', (req: Request, res: Response) => {
  const deviceId = id(req);
  const appId = (req.params as Record<string, string>)['appId'] ?? '';
  unsubscribeDeviceFromApp(deviceId, appId);
  res.json({ success: true });
});

// ── Notifications ─────────────────────────────────────────────────────────────

app.get('/api/notifications', (_req: Request, res: Response) => {
  res.json(getNotifications());
});

app.patch('/api/notifications/:id/read', (req: Request, res: Response) => {
  markNotificationRead(id(req));
  res.json({ success: true });
});

app.post('/api/notifications/read-all', (_req: Request, res: Response) => {
  getNotifications().forEach((n) => markNotificationRead(n.id));
  res.json({ success: true });
});

// ── Misc ──────────────────────────────────────────────────────────────────────

app.post('/api/poll', (_req: Request, res: Response) => {
  pollAllApplications().catch(console.error);
  res.json({ message: 'Poll triggered' });
});

app.listen(PORT, () => {
  console.log(`Planning Tracker backend running on port ${PORT}`);
  startScheduler();
});
