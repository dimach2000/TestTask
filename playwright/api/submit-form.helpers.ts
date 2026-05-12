import { expect } from '@playwright/test';
import type { ApiResponse } from './submit-form.requests';

export function parseJson(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function delayIfNeeded(delayMs: number) {
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}

export function logResponse(method: string, response: ApiResponse, debugLog: boolean) {
  if (!debugLog) {
    return;
  }

  const bodyPreview = response.text.replace(/\s+/g, ' ').slice(0, 250);
  console.info(
    `[submit-form-api] ${method} /submit-form/ -> ${response.status} in ${Math.round(response.responseTime)}ms; ` +
      `body="${bodyPreview}"`,
  );
}

export function expectSuccessJson(response: ApiResponse) {
  expect(response.contentType).toContain('application/json');
  expect(response.json).toEqual(
    expect.objectContaining({
      data: expect.objectContaining({
        id: expect.anything(),
      }),
    }),
  );
}

export function expectValidationJson(response: ApiResponse, expectedText: RegExp) {
  expect(response.contentType).toContain('application/json');

  const body = JSON.stringify(response.json ?? response.text).toLowerCase();
  expect(body).toMatch(expectedText);
  expect(body).toMatch(/error|invalid|required|validation/);
}

export function p95(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}
