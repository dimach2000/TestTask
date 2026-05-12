import type { Page } from '@playwright/test';
import { delayIfNeeded, logResponse, parseJson } from './submit-form.helpers';

export type ApiSettings = {
  requestDelayMs: number;
  debugLog: boolean;
};

export type ApiResponse = {
  status: number;
  responseTime: number;
  contentType: string;
  text: string;
  json: unknown;
};

export async function postSubmitForm(
  page: Page,
  settings: ApiSettings,
  changes: Record<string, string> = {},
  omit: string[] = [],
) {
  const payload = {
    values: buildValues(page.url(), changes, omit),
    form: 'SHORT_FORM',
  };

  return sendFromBrowser(page, settings, 'POST', JSON.stringify(payload));
}

export async function getSubmitForm(page: Page, settings: ApiSettings) {
  return sendFromBrowser(page, settings, 'GET');
}

async function sendFromBrowser(page: Page, settings: ApiSettings, method: 'GET' | 'POST', body?: string) {
  await delayIfNeeded(settings.requestDelayMs);

  const browserResponse = await page.evaluate(
    async ({ method, body }) => {
      const startedAt = performance.now();
      const response = await fetch('/submit-form/', {
        method,
        headers: {
          accept: '*/*',
          ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
        },
        credentials: 'same-origin',
        body,
      });
      const text = await response.text();

      return {
        status: response.status,
        responseTime: performance.now() - startedAt,
        contentType: response.headers.get('content-type') ?? '',
        text,
      };
    },
    { method, body },
  );
  const response: ApiResponse = {
    ...browserResponse,
    json: parseJson(browserResponse.text),
  };

  logResponse(method, response, settings.debugLog);

  return response;
}

function buildValues(pageUrl: string, changes: Record<string, string>, omit: string[]) {
  const fields = {
    Email: `qa.candidate+api-${Date.now()}@example.com`,
    Phone: '+15551234567',
    FirstName: 'QA Candidate',
    LastName: 'Playwright',
    ZIP: '12345',
    termsAgreement: 'true',
    FBID: '00000000-0000-0000-0000-000000000000',
    GCLID: '',
    msclkid: '',
    C_SFDCLastCampaignID: '',
    C_Page_URL: pageUrl,
    smsOptIn: '',
    preferredTime: 'Morning',
    preferredDays: 'Monday-Friday',
    preferredContactType: 'Phone',
    Braze_Campaign_ID: '',
    Referrer_URL: '',
    ...changes,
  };

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(fields)) {
    if (!omit.includes(key)) {
      params.set(key, value);
    }
  }

  return params.toString();
}
