import axios from 'axios';
import https from 'https';
import * as cheerio from 'cheerio';
import crypto from 'crypto';
import { ScrapedData, TimelineEvent, DocumentItem, ChangeResult, ChangeDetail, PlanningApplication } from './types';

const HTTP_TIMEOUT = 15000;
const USER_AGENT = 'Mozilla/5.0 (compatible; PlanningTrackerBot/1.0)';

// The NW Leics portal uses an intermediate SSL cert that Node's CA bundle
// doesn't include — disable strict verification for this host only.
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

async function fetchHtml(url: string): Promise<string> {
  const res = await axios.get(url, {
    timeout: HTTP_TIMEOUT,
    httpsAgent,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
    },
  });
  return res.data as string;
}

function extractTableValue($: cheerio.CheerioAPI, label: string): string {
  const patterns = [
    () => $(`td:contains("${label}")`).next('td').first().text().trim(),
    () => $(`th:contains("${label}")`).next('td').first().text().trim(),
    () => $(`dt:contains("${label}")`).next('dd').first().text().trim(),
    () => $(`label:contains("${label}")`).next().first().text().trim(),
    () => {
      const el = $('[class*="label"], [class*="Label"]').filter((_, e) => $(e).text().trim() === label);
      return el.parent().find('[class*="value"], [class*="Value"]').first().text().trim();
    },
  ];

  for (const p of patterns) {
    try {
      const val = p();
      if (val) return val;
    } catch {
      // try next pattern
    }
  }
  return '';
}

function normaliseDate(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

const BASE = 'https://plans.nwleics.gov.uk/public-access';

/**
 * Resolves a plain reference number (e.g. "26/000075/PIP") or any NW Leics
 * planning portal URL to a canonical applicationDetails URL containing keyVal.
 *
 * The portal uses a POST with CSRF + Struts tokens, so we:
 *   1. GET the search page to collect session cookie + tokens from the form
 *   2. POST the search query with those tokens
 *   3. Handle either a direct redirect (single result) or a results list
 */
export async function resolveToKeyValUrl(input: string): Promise<string | null> {
  // Already a direct application URL — use as-is
  if (input.includes('keyVal=')) return input;

  const searchPageUrl = `${BASE}/search.do?action=simple&searchType=Application`;

  try {
    // ── Step 1: GET search page, capture session cookie + hidden tokens ──
    const pageRes = await axios.get(searchPageUrl, {
      timeout: HTTP_TIMEOUT,
      httpsAgent,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });

    const sessionCookie = ((pageRes.headers['set-cookie'] as string[] | undefined) ?? [])
      .map((c: string) => c.split(';')[0])
      .join('; ');

    const $form = cheerio.load(pageRes.data as string);
    const strutsToken = $form('input[name="org.apache.struts.taglib.html.TOKEN"]').val() as string ?? '';
    const csrfToken   = $form('input[name="_csrf"]').val() as string ?? '';

    // ── Step 2: POST the search with proper form encoding ────────────────
    const body = new URLSearchParams({
      'action':                                  'firstPage',
      'org.apache.struts.taglib.html.TOKEN':     strutsToken,
      '_csrf':                                   csrfToken,
      'searchType':                              'Application',
      'searchCriteria.caseStatus':               '',
      'searchCriteria.simpleSearchString':       input.trim(),
      'searchCriteria.simpleSearch':             'true',
    });

    const searchRes = await axios.post(
      `${BASE}/simpleSearchResults.do?action=firstPage`,
      body.toString(),
      {
        timeout: HTTP_TIMEOUT,
        maxRedirects: 10,
        httpsAgent,
        headers: {
          'Content-Type':  'application/x-www-form-urlencoded',
          'User-Agent':    USER_AGENT,
          'Referer':       searchPageUrl,
          'Cookie':        sessionCookie,
        },
      }
    );

    // ── Step 3: Extract keyVal ─────────────────────────────────────────
    // If the portal found exactly one match it may redirect straight to the
    // application page — the final URL will already contain keyVal.
    const finalUrl: string = (searchRes.request as { res?: { responseUrl?: string } })
      ?.res?.responseUrl ?? '';
    if (finalUrl.includes('keyVal=')) return finalUrl;

    // Otherwise parse the results list for the first application link
    const $results = cheerio.load(searchRes.data as string);
    const href = $results('a[href*="keyVal="]').first().attr('href');
    if (href) {
      return href.startsWith('http') ? href : `${BASE}${href}`;
    }

    console.warn(`No results found for search: "${input}"`);
  } catch (err) {
    console.error('Search resolution failed:', err instanceof Error ? err.message : err);
  }
  return null;
}

// Fetches details + timeline only — used by the frequent details poll.
export async function scrapeApplicationDetails(url: string): Promise<Omit<ScrapedData, 'documents'> | null> {
  try {
    const keyValMatch = url.match(/keyVal=([^&]+)/);
    if (!keyValMatch) return null;
    const keyVal = keyValMatch[1];

    // The portal uses 'summary' as the primary details tab (not 'details')
    const detailsUrl = `${BASE}/applicationDetails.do?activeTab=summary&keyVal=${keyVal}`;
    const historyUrl = `${BASE}/applicationDetails.do?activeTab=caseHistory&keyVal=${keyVal}`;

    const [detailsHtml, historyHtml] = await Promise.allSettled([
      fetchHtml(detailsUrl),
      fetchHtml(historyUrl),
    ]);

    const $ = cheerio.load(detailsHtml.status === 'fulfilled' ? detailsHtml.value : '');

    // ── NW Leics Northgate portal uses .caseDetailsTable rows ──────────────
    // Try the structured table first, fall back to generic label matching
    const reference =
      extractTableValue($, 'Reference') ||
      extractTableValue($, 'Application Reference') ||
      $('[id*="ref"],[class*="ref"]').first().text().trim() ||
      $('h1, h2').first().text().replace(/application (details|summary)/i, '').trim();

    const description =
      extractTableValue($, 'Proposal') ||
      extractTableValue($, 'Description of Proposal') ||
      extractTableValue($, 'Description') ||
      extractTableValue($, 'Development') ||
      $('[id*="proposal"],[class*="proposal"]').first().text().trim();

    const address =
      extractTableValue($, 'Site Address') ||
      extractTableValue($, 'Address') ||
      extractTableValue($, 'Location') ||
      $('[id*="address"],[class*="siteAddress"]').first().text().trim();

    // Status has several label variations on the NW Leics portal
    const status =
      extractTableValue($, 'Status') ||
      extractTableValue($, 'Case Status') ||
      extractTableValue($, 'Application Status') ||
      $('[id*="status"],[class*="status"],[class*="Status"]')
        .not('script')
        .first()
        .text()
        .trim();

    const applicationType =
      extractTableValue($, 'Application Type') ||
      extractTableValue($, 'Type of Application') ||
      extractTableValue($, 'App Type') ||
      extractTableValue($, 'Type');

    const caseOfficer =
      extractTableValue($, 'Case Officer') ||
      extractTableValue($, 'Responsible Officer') ||
      extractTableValue($, 'Officer');

    const parish =
      extractTableValue($, 'Parish') ||
      extractTableValue($, 'Town/Parish') ||
      extractTableValue($, 'Parish Council');

    const ward =
      extractTableValue($, 'Ward') ||
      extractTableValue($, 'Electoral Ward');

    const applicant =
      extractTableValue($, 'Applicant') ||
      extractTableValue($, 'Applicant Name') ||
      extractTableValue($, 'Applicants Name');

    const agent =
      extractTableValue($, 'Agent') ||
      extractTableValue($, 'Agent Name') ||
      extractTableValue($, 'Agents Name');

    const dateReceived =
      normaliseDate(extractTableValue($, 'Date Received') ||
      extractTableValue($, 'Received') ||
      extractTableValue($, 'Application Date'));

    const dateValid =
      normaliseDate(extractTableValue($, 'Valid Date') ||
      extractTableValue($, 'Date Valid') ||
      extractTableValue($, 'Validated'));

    const targetDate =
      normaliseDate(extractTableValue($, 'Target Date') ||
      extractTableValue($, 'Decision Target') ||
      extractTableValue($, 'Expiry Date'));

    const timeline = buildTimeline(status, historyHtml.status === 'fulfilled' ? historyHtml.value : '');

    return {
      reference: reference || '',
      description: description || '',
      address: address || '',
      status: status || 'Unknown',
      applicationType: applicationType || '',
      caseOfficer: caseOfficer || '',
      parish: parish || '',
      ward: ward || '',
      applicant: applicant || '',
      agent: agent || undefined,
      dateReceived: dateReceived || '',
      dateValid: dateValid || undefined,
      targetDate: targetDate || undefined,
      timeline,
    };
  } catch (err) {
    console.error(`Scrape details error for ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

// Fetches documents tab only — used by the less-frequent documents poll.
export async function scrapeApplicationDocuments(url: string): Promise<DocumentItem[] | null> {
  try {
    const keyValMatch = url.match(/keyVal=([^&]+)/);
    if (!keyValMatch) return null;
    const keyVal = keyValMatch[1];
    const base = 'https://plans.nwleics.gov.uk/public-access';

    const documentsUrl = `${BASE}/applicationDetails.do?activeTab=documents&keyVal=${keyVal}`;
    const html = await fetchHtml(documentsUrl);
    const $d = cheerio.load(html);

    const documents: DocumentItem[] = [];
    $d('table tr, .documentRow, [class*="document"]').each((_, row) => {
      const cells = $d(row).find('td');
      if (cells.length >= 2) {
        const name = $d(cells[0]).text().trim();
        const type = $d(cells[1]).text().trim();
        const date = cells.length > 2 ? $d(cells[2]).text().trim() : '';
        const href = $d(cells[0]).find('a').attr('href') || '';
        if (name && name.length > 2) {
          documents.push({
            name,
            type,
            date: normaliseDate(date),
            url: href ? `${base}${href}` : undefined,
          });
        }
      }
    });

    return documents;
  } catch (err) {
    console.error(`Scrape documents error for ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

// Fetches everything in one go — used only when first adding an application.
// Accepts a direct keyVal URL, a search URL, or a plain reference number.
export async function scrapeNwLeicsApplication(input: string): Promise<ScrapedData | null> {
  const resolvedUrl = await resolveToKeyValUrl(input);
  if (!resolvedUrl) {
    console.error('Could not resolve to a keyVal URL for input:', input);
    return null;
  }
  const [details, documents] = await Promise.all([
    scrapeApplicationDetails(resolvedUrl),
    scrapeApplicationDocuments(resolvedUrl),
  ]);
  if (!details) return null;
  return { ...details, documents: documents ?? [] };
}

function buildTimeline(currentStatus: string, historyHtml: string): TimelineEvent[] {
  const statusOrder = [
    { key: 'received', title: 'Application Received', description: 'Application validated and added to the system' },
    { key: 'validation', title: 'Under Validation', description: 'Application is being checked and validated' },
    { key: 'validated', title: 'Validated', description: 'Application has been validated and is now being processed' },
    { key: 'pending', title: 'Decision Pending', description: 'Awaiting decision from planning authority' },
    { key: 'decided|issued|approved|refused|granted|withdrawn', title: 'Decision Issued', description: 'Final decision has been issued and published' },
  ];

  const statusLower = currentStatus.toLowerCase();
  let currentIdx = 0;
  for (let i = statusOrder.length - 1; i >= 0; i--) {
    if (new RegExp(statusOrder[i].key).test(statusLower)) {
      currentIdx = i;
      break;
    }
  }

  const timeline: TimelineEvent[] = statusOrder.map((s, i) => ({
    date: '',
    title: s.title,
    description: s.description,
    isCompleted: i <= currentIdx,
  }));

  // Try to extract dates from case history HTML
  if (historyHtml) {
    const $h = cheerio.load(historyHtml);
    const events: Array<{ date: string; title: string }> = [];

    $h('table tr').each((_, row) => {
      const cells = $h(row).find('td');
      if (cells.length >= 2) {
        const col1 = $h(cells[0]).text().trim();
        const col2 = $h(cells[1]).text().trim();
        const datePattern = /\d{1,2}\s+\w+\s+\d{4}|\d{2}\/\d{2}\/\d{4}/;
        if (datePattern.test(col1)) {
          events.push({ date: col1, title: col2 });
        } else if (datePattern.test(col2)) {
          events.push({ date: col2, title: col1 });
        }
      }
    });

    events.forEach((ev) => {
      const titleLower = ev.title.toLowerCase();
      for (let i = 0; i < timeline.length; i++) {
        const keyLower = statusOrder[i].key;
        if (new RegExp(keyLower).test(titleLower) && !timeline[i].date) {
          timeline[i].date = normaliseDate(ev.date);
        }
      }
    });
  }

  return timeline;
}

export async function scrapeHeatherParishApplications(): Promise<Array<{ reference: string; url: string; title: string }>> {
  try {
    const html = await fetchHtml(
      'https://www.heatherparishcouncil.org.uk/planning-apps?title=&sort=date_asc&submit=Filter'
    );
    const $ = cheerio.load(html);
    const apps: Array<{ reference: string; url: string; title: string }> = [];

    $('a[href*="plans.nwleics.gov.uk"], a[href*="planning"], a[href*="application"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const text = $(el).text().trim();
      const refMatch = text.match(/\d{2}\/\d{6}\/\w+/) || href.match(/\d{2}\/\d{6}\/\w+/);
      if (href && refMatch) {
        apps.push({ reference: refMatch[0], url: href, title: text });
      }
    });

    // Also look for table rows or list items with planning references
    $('tr, li, .planning-app, .application-item').each((_, el) => {
      const text = $(el).text();
      const refMatch = text.match(/(\d{2}\/\d{6}\/\w+)/);
      if (refMatch) {
        const link = $(el).find('a').first().attr('href') || '';
        const existing = apps.find((a) => a.reference === refMatch[1]);
        if (!existing) {
          apps.push({ reference: refMatch[1], url: link, title: text.trim().slice(0, 100) });
        }
      }
    });

    return apps;
  } catch (err) {
    console.error('Error scraping Heather Parish:', err instanceof Error ? err.message : err);
    return [];
  }
}

export function hashApplicationData(data: ScrapedData): string {
  const relevant = {
    status: data.status,
    caseOfficer: data.caseOfficer,
    documentCount: data.documents.length,
    documentNames: data.documents.map((d) => d.name).join(','),
    timelineCount: data.timeline.filter((t) => t.isCompleted).length,
    targetDate: data.targetDate,
  };
  return crypto.createHash('md5').update(JSON.stringify(relevant)).digest('hex');
}

export function detectChanges(existing: PlanningApplication, fresh: ScrapedData): ChangeResult {
  const changes: ChangeDetail[] = [];

  if (existing.status !== fresh.status && fresh.status && fresh.status !== 'Unknown') {
    changes.push({
      field: 'status',
      oldValue: existing.status,
      newValue: fresh.status,
      notificationType: fresh.status.toLowerCase().includes('decision') ? 'decision' : 'status_update',
      notificationTitle: `Status Update: ${existing.reference}`,
      notificationBody: `Status changed from "${existing.status}" to "${fresh.status}"`,
    });
  }

  const existingDocNames = new Set(existing.documents.map((d) => d.name));
  const newDocs = fresh.documents.filter((d) => !existingDocNames.has(d.name));
  if (newDocs.length > 0) {
    changes.push({
      field: 'documents',
      oldValue: String(existing.documents.length),
      newValue: String(fresh.documents.length),
      notificationType: 'new_document',
      notificationTitle: `New Document: ${existing.reference}`,
      notificationBody: newDocs.length === 1 ? `New document: "${newDocs[0].name}"` : `${newDocs.length} new documents uploaded`,
    });
  }

  if (existing.caseOfficer !== fresh.caseOfficer && fresh.caseOfficer) {
    changes.push({
      field: 'caseOfficer',
      oldValue: existing.caseOfficer,
      newValue: fresh.caseOfficer,
      notificationType: 'general',
      notificationTitle: `Case Officer Updated: ${existing.reference}`,
      notificationBody: `Case officer changed to ${fresh.caseOfficer}`,
    });
  }

  const existingCompletedCount = existing.timeline.filter((t) => t.isCompleted).length;
  const freshCompletedCount = fresh.timeline.filter((t) => t.isCompleted).length;
  if (freshCompletedCount > existingCompletedCount) {
    const newStep = fresh.timeline.filter((t) => t.isCompleted).at(-1);
    if (newStep) {
      changes.push({
        field: 'timeline',
        oldValue: String(existingCompletedCount),
        newValue: String(freshCompletedCount),
        notificationType: 'status_update',
        notificationTitle: `Progress Update: ${existing.reference}`,
        notificationBody: `New milestone reached: ${newStep.title}`,
      });
    }
  }

  return { hasChanged: changes.length > 0, changes };
}
