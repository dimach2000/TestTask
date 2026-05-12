/* eslint-disable playwright/no-skipped-test */
import { expect, test, type TestInfo } from '@playwright/test';
import { expectSuccessJson, expectValidationJson, p95 } from '../../api/submit-form.helpers';
import { getSubmitForm, postSubmitForm, type ApiSettings } from '../../api/submit-form.requests';

type ApiConfig = ApiSettings & {
  maxResponseMs: number;
  performanceIterations: number;
};

test.describe('Exclusive Resorts submit-form API @live-api', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Live API checks run once in Chromium.');

  test.beforeEach(async ({ page }) => {
    await page.goto('/inquire/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /most coveted membership in luxury travel/i })).toBeVisible();
  });

  test('API-01 POST with all valid fields returns success payload', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api);

    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThan(300);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expectSuccessJson(response);
  });

  test('API-02 POST missing required email returns field-level error', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api, {}, ['Email']);

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expectValidationJson(response, /email/);
  });

  test('API-03 POST with malformed email returns validation error', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api, { Email: 'not-an-email' });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expectValidationJson(response, /email/);
  });

  test('API-04 POST without consent flag is rejected server-side', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api, {}, ['termsAgreement']);

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expectValidationJson(response, /terms|agreement|consent/);
  });

  test('API-05 POST with SQL-injection payload does not leak DB errors', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api, {
      FirstName: "QA'); DROP TABLE leads;--",
    });

    expect(response.status).toBeLessThan(500);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expect(response.text).not.toMatch(/sql syntax|database error|mysql|postgres|sqlite|ora-|stack trace|exception/i);
  });

  test('API-06 GET on submit endpoint returns method not allowed', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await getSubmitForm(page, api);

    expect(response.status).toBe(405);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
  });

  test('API-07 Response time p95 over 10 calls is under threshold', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const responseTimes: number[] = [];

    for (let i = 0; i < api.performanceIterations; i += 1) {
      const response = await postSubmitForm(page, api);

      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      expect(response.responseTime).toBeLessThan(api.maxResponseMs);
      responseTimes.push(response.responseTime);
    }

    expect(p95(responseTimes)).toBeLessThan(api.maxResponseMs);
  });

  test('API-08 Response shape matches success contract', async ({ page }, testInfo) => {
    const api = apiConfig(testInfo);
    const response = await postSubmitForm(page, api);

    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThan(300);
    expect(response.responseTime).toBeLessThan(api.maxResponseMs);
    expectSuccessJson(response);
  });
});

function apiConfig(testInfo: TestInfo) {
  return testInfo.project.use.api as ApiConfig;
}
