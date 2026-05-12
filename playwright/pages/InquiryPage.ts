import { expect, type Locator, type Page, type Route } from '@playwright/test';
import type { InquiryFormData } from '../fixtures/inquiry.fixtures';

type CapturedSubmission = {
  raw: string;
  values: Record<string, string>;
};

export class InquiryPage {
  readonly page: Page;
  readonly inquiryForm: Locator;
  readonly heading: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly email: Locator;
  readonly postalCode: Locator;
  readonly phone: Locator;
  readonly submit: Locator;
  readonly termsAgreement: Locator;
  readonly smsOptIn: Locator;
  readonly inlineSuccessHeading: Locator;
  readonly skipOptionalDetails: Locator;

  private readonly capturedSubmissions: CapturedSubmission[] = [];

  constructor(page: Page) {
    this.page = page;
    this.inquiryForm = page.locator('#pardot-short-form');
    this.heading = page.getByRole('heading', {
      name: /most coveted membership in luxury travel/i,
    });
    this.firstName = this.inquiryForm.getByPlaceholder('First');
    this.lastName = this.inquiryForm.getByPlaceholder('Last');
    this.email = this.inquiryForm.getByRole('textbox', { name: /^Email\*?$/i });
    this.postalCode = this.inquiryForm.getByRole('textbox', { name: /^Postal Code\*?$/i });
    this.phone = this.inquiryForm.getByRole('textbox', { name: /enter a phone number/i });
    // After a successful first-step submit, the optional follow-up form has its own Submit button.
    // Keeping this scoped to the visible button avoids strict-mode collisions between both forms.
    this.submit = this.inquiryForm.getByRole('button', { name: /^submit$/i }).first();
    this.termsAgreement = this.inquiryForm.getByLabel(/I expressly consent to receive emails/i);
    this.smsOptIn = this.inquiryForm.getByLabel(/Sign up to get texts from Exclusive Resorts/i);
    this.inlineSuccessHeading = page.getByRole('heading', {
      name: /we appreciate your interest/i,
    });
    this.skipOptionalDetails = page.getByRole('link', { name: /skip for now/i });
  }

  async open() {
    const response = await this.page.goto('/inquire/', { waitUntil: 'domcontentloaded' });

    expect(response?.ok()).toBeTruthy();
    await this.page.waitForLoadState('load');
    await expect(this.heading).toBeVisible();
    await expect(this.firstName).toBeVisible();
    await expect(this.lastName).toBeVisible();
    await expect(this.submit).toBeEnabled();
  }

  async protectProductionApis() {
    // The site is live, so the safest default is: GETs may load the real page, POSTs never leave
    // the browser. The lead POST is captured for assertions; everything else gets a harmless stub.
    await this.page.route('**/*', async (route) => {
      const request = route.request();

      if (request.method() !== 'POST') {
        await route.continue();
        return;
      }

      // This is the CRM/Pardot-style lead submit. We keep the real payload, then answer locally
      // with the shape the app expects so the UI can continue to the next step.
      if (request.url().includes('/submit-form/')) {
        await this.captureAndFulfill(route);
        return;
      }

      // The form validates email through a POST before it submits. If this returns an empty 204,
      // the app treats the validation as unresolved and never reaches the lead submit.
      if (request.url().includes('/validate-email/')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ valid: true, stubbed: true }),
        });
        return;
      }

      await route.fulfill({
        status: request.url().includes('/fb-events') ? 200 : 204,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, stubbed: true }),
      });
    });
  }

  submissions() {
    return this.capturedSubmissions;
  }

  latestSubmission() {
    return this.capturedSubmissions.at(-1);
  }

  async expectRequiredFieldsVisible() {
    await expect(this.firstName).toBeVisible();
    await expect(this.lastName).toBeVisible();
    await expect(this.email).toBeVisible();
    await expect(this.postalCode).toBeVisible();
    await expect(this.phone).toBeVisible();
    await expect(this.preferredContactRadio('Phone')).toBeVisible();
    await expect(this.preferredContactRadio('Text')).toBeVisible();
    await expect(this.preferredContactRadio('Email')).toBeVisible();
    await expect(this.termsAgreement).toBeVisible();
    await expect(this.submit).toBeVisible();
  }

  async fillFormWithData(data: InquiryFormData) {
    await this.firstName.fill(data.firstName);
    await this.lastName.fill(data.lastName);
    await this.email.fill(data.email);
    await this.postalCode.fill(data.postalCode);
    await this.phone.fill(data.phone);
    // The phone widget formats and validates on blur, so we nudge it the same way a user tabbing
    // out of the field would. Without this, valid numbers can still look "pending" to the form.
    await this.phone.blur();
    await this.selectPreferredContact(data.preferredContact);

    if (data.preferredContact === 'Phone') {
      if (data.preferredTime) {
        await this.selectCustomOption('preferredTime', data.preferredTime);
      }
      if (data.preferredDays) {
        await this.selectCustomOption('preferredDays', data.preferredDays);
      }
    }

    await this.setCheckbox(this.termsAgreement, data.acceptTerms);
    await this.setCheckbox(this.smsOptIn, !!data.smsOptIn);
    // FormKit updates its internal model asynchronously after the custom radio/checkbox events.
    // This short pause gives the model time to catch up before Submit is clicked.
    await this.page.waitForTimeout(500);
  }

  async submitForm() {
    await this.submit.click();
  }

  async doubleSubmit() {
    await Promise.all([
      this.submit.click(),
      this.submit.click({ trial: false }).catch(() => undefined),
    ]);
  }

  async expectValidationMessage(message: RegExp | string) {
    await expect(this.page.getByText(message).first()).toBeVisible();
  }

  async expectNoLeadSubmission() {
    await expect.poll(() => this.capturedSubmissions.length).toBe(0);
  }

  async expectSuccessfulRedirect() {
    await expect(this.page).toHaveURL(/\/submission-success\/\?success/);
  }

  async expectInlineConfirmation() {
    await expect(this.inlineSuccessHeading).toBeVisible();
    await expect(this.page.getByText(/A Membership Director will connect with you shortly/i)).toBeVisible();
  }

  async skipOptionalDetailsAndExpectRedirect() {
    await this.skipOptionalDetails.click();
    await this.expectSuccessfulRedirect();
  }

  private async captureAndFulfill(route: Route) {
    const raw = route.request().postData() ?? '';
    this.capturedSubmissions.push({
      raw,
      values: parseSubmitPayload(raw),
    });

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { id: 'playwright-stubbed-lead' } }),
    });
  }

  private async selectCustomOption(fieldId: 'preferredTime' | 'preferredDays', option: string) {
    // These are custom div-based controls, not native <select> elements.
    const wrapper = this.inquiryForm.locator(`label[for="${fieldId}"]`).locator('..');
    await wrapper.locator('.custom-select').click();
    await wrapper.locator('.items div').getByText(option, { exact: true }).click();
  }

  private async selectPreferredContact(option: InquiryFormData['preferredContact']) {
    const radio = this.preferredContactRadio(option);
    await radio.dispatchEvent('click');
    await expect(radio).toBeChecked();
  }

  private async setCheckbox(locator: Locator, checked: boolean) {
    if ((await locator.isChecked()) !== checked) {
      await locator.dispatchEvent('click');
    }
    await expect(locator).toBeChecked({ checked });
  }

  private preferredContactRadio(option: InquiryFormData['preferredContact']) {
    return this.inquiryForm.getByRole('radio', { name: option });
  }
}

function parseSubmitPayload(raw: string): Record<string, string> {
  // The app wraps URLSearchParams inside a JSON body. Tests want normal key/value assertions, so
  // unwrap that nested payload once here instead of repeating parsing logic in every spec.
  const parsed = JSON.parse(raw) as { values?: string };
  return Object.fromEntries(new URLSearchParams(parsed.values ?? ''));
}
