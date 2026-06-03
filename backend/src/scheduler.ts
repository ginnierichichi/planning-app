import cron from 'node-cron';
import { getApplications, upsertApplication } from './storage';
import {
  scrapeApplicationDetails,
  scrapeApplicationDocuments,
  scrapeHeatherParishApplications,
  hashApplicationData,
  detectChanges,
} from './scraper';
import { notifyAndRecord } from './notifications';
import { PlanningApplication } from './types';

// Polling intervals in hours. Decided apps get their own slower schedule.
const INTERVALS = {
  parishListHours: 9,       // Heather parish list re-scan
  activeDetailsHours: 6,    // Details + timeline for in-progress applications
  activeDocumentsHours: 12, // Documents tab for in-progress applications
  decidedDetailsHours: 24,  // Wind-down: still check once a day after decision
  // Decided apps: skip documents polling entirely — nothing changes post-decision
};

const DECIDED_PATTERN = /approved|refused|granted|withdrawn|dismissed|appeal allowed|appeal dismissed|no objection|permitted/i;

export function isDecided(status: string): boolean {
  return DECIDED_PATTERN.test(status);
}

function isDue(lastChecked: string | undefined, intervalHours: number): boolean {
  if (!lastChecked || lastChecked === new Date(0).toISOString()) return true;
  const elapsed = Date.now() - new Date(lastChecked).getTime();
  return elapsed >= intervalHours * 60 * 60 * 1000;
}

let isRunning = false;

// Main dispatcher — runs every 30 minutes and decides per-app what needs polling.
export async function runDispatcher(): Promise<void> {
  if (isRunning) {
    console.log('Dispatcher already running, skipping tick');
    return;
  }
  isRunning = true;
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Dispatcher tick`);

  try {
    const apps = getApplications();

    for (const app of apps) {
      const decided = isDecided(app.status);

      const detailsDue = decided
        ? isDue(app.lastChecked, INTERVALS.decidedDetailsHours)
        : isDue(app.lastChecked, INTERVALS.activeDetailsHours);

      const documentsDue = !decided &&
        isDue(app.lastCheckedDocuments, INTERVALS.activeDocumentsHours);

      if (detailsDue) {
        await pollDetails(app);
        await delay(2000);
      }

      if (documentsDue) {
        // Re-fetch app from storage in case pollDetails just updated it
        const current = getApplications().find((a) => a.id === app.id) ?? app;
        await pollDocuments(current);
        await delay(2000);
      }

      if (!detailsDue && !documentsDue) {
        console.log(`[${app.reference}] Not due — skipping`);
      }
    }
  } catch (err) {
    console.error('Dispatcher error:', err instanceof Error ? err.message : err);
  } finally {
    isRunning = false;
  }
}

async function pollDetails(app: PlanningApplication): Promise<void> {
  console.log(`[${app.reference}] Polling details (${isDecided(app.status) ? 'decided — 24 h interval' : 'active — 2 h interval'})`);
  try {
    const scraped = await scrapeApplicationDetails(app.url);
    if (!scraped) {
      console.warn(`[${app.reference}] Details scrape returned nothing`);
      return;
    }

    const now = new Date().toISOString();
    // Build a ScrapedData-compatible object using existing documents so the hash is stable
    const asScrapedData = { ...scraped, documents: app.documents };
    const newHash = hashApplicationData(asScrapedData);

    if (newHash !== app.snapshotHash) {
      const { changes } = detectChanges(app, asScrapedData);
      const updated: PlanningApplication = {
        ...app,
        status: scraped.status || app.status,
        description: scraped.description || app.description,
        address: scraped.address || app.address,
        applicationType: scraped.applicationType || app.applicationType,
        caseOfficer: scraped.caseOfficer || app.caseOfficer,
        parish: scraped.parish || app.parish,
        ward: scraped.ward || app.ward,
        applicant: scraped.applicant || app.applicant,
        agent: scraped.agent,
        dateReceived: scraped.dateReceived || app.dateReceived,
        dateValid: scraped.dateValid,
        targetDate: scraped.targetDate,
        timeline: scraped.timeline.length > 0 ? scraped.timeline : app.timeline,
        snapshotHash: newHash,
        lastChecked: now,
        lastChanged: now,
      };
      upsertApplication(updated);
      console.log(`[${app.reference}] Details changed:`, changes.map((c) => c.field).join(', '));
      for (const change of changes) {
        await notifyAndRecord(app.id, app.reference, change.notificationType, change.notificationTitle, change.notificationBody);
      }
    } else {
      upsertApplication({ ...app, lastChecked: now });
      console.log(`[${app.reference}] Details unchanged`);
    }
  } catch (err) {
    console.error(`[${app.reference}] Details poll error:`, err instanceof Error ? err.message : err);
  }
}

async function pollDocuments(app: PlanningApplication): Promise<void> {
  console.log(`[${app.reference}] Polling documents (4 h interval)`);
  try {
    const freshDocs = await scrapeApplicationDocuments(app.url);
    if (!freshDocs) {
      console.warn(`[${app.reference}] Documents scrape returned nothing`);
      return;
    }

    const now = new Date().toISOString();
    const existingNames = new Set(app.documents.map((d) => d.name));
    const newDocs = freshDocs.filter((d) => !existingNames.has(d.name));

    if (newDocs.length > 0) {
      const asScrapedData = { ...app, documents: freshDocs };
      const newHash = hashApplicationData(asScrapedData);
      upsertApplication({ ...app, documents: freshDocs, snapshotHash: newHash, lastCheckedDocuments: now, lastChanged: now });
      console.log(`[${app.reference}] ${newDocs.length} new document(s)`);
      const title = `New Document: ${app.reference}`;
      const body = newDocs.length === 1
        ? `New document uploaded: "${newDocs[0].name}"`
        : `${newDocs.length} new documents uploaded`;
      await notifyAndRecord(app.id, app.reference, 'new_document', title, body);
    } else {
      upsertApplication({ ...app, lastCheckedDocuments: now });
      console.log(`[${app.reference}] Documents unchanged`);
    }
  } catch (err) {
    console.error(`[${app.reference}] Documents poll error:`, err instanceof Error ? err.message : err);
  }
}

async function refreshParishList(): Promise<void> {
  console.log('Refreshing Heather parish list...');
  try {
    const listed = await scrapeHeatherParishApplications();
    const existing = getApplications();
    const existingRefs = new Set(existing.map((a) => a.reference));
    const newlyFound = listed.filter((l) => l.reference && !existingRefs.has(l.reference));
    if (newlyFound.length > 0) {
      console.log(`Parish list: ${newlyFound.length} new application(s) found:`, newlyFound.map((a) => a.reference).join(', '));
      // We log them but don't auto-track — user explicitly adds applications they care about
    } else {
      console.log('Parish list: no new applications');
    }
  } catch (err) {
    console.error('Parish list refresh error:', err instanceof Error ? err.message : err);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Exposed for the manual /api/poll endpoint
export async function pollAllApplications(): Promise<void> {
  await runDispatcher();
}

export function startScheduler(): void {
  console.log('Scheduler starting with intervals:', INTERVALS);

  // Run an initial dispatch 5 s after startup to populate data quickly
  setTimeout(() => runDispatcher().catch(console.error), 5000);

  // Main dispatcher: every 30 minutes — checks isDue() per app per type
  cron.schedule('*/30 * * * *', () => runDispatcher().catch(console.error));

  // Parish list: every 9 hours
  cron.schedule('0 */9 * * *', () => refreshParishList().catch(console.error));
}
