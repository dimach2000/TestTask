import { expect, test } from '@playwright/test';
import {
  internationalInquiry,
  maxLengthNameInquiry,
  overLengthNameInquiry,
  overLengthPostalInquiry,
  validInquiry,
} from '../../fixtures/inquiry.fixtures';
import { InquiryPage } from '../../pages/InquiryPage';

test.describe('Exclusive Resorts membership inquiry form', () => {
  let inquiry: InquiryPage;

  test.beforeEach(async ({ page }) => {
    inquiry = new InquiryPage(page);
    await inquiry.protectProductionApis();
    await inquiry.open();
  });

  test('TC-01 @smoke loads the inquiry form with required fields visible', async () => {
    await inquiry.expectRequiredFieldsVisible();
  });

  test('TC-02 @smoke @regression submits valid data through a stubbed CRM POST', async () => {
    await inquiry.fillFormWithData(validInquiry);
    await inquiry.submitForm();

    await expect.poll(() => inquiry.submissions().length).toBe(1);
    await inquiry.expectInlineConfirmation();
    await inquiry.skipOptionalDetailsAndExpectRedirect();

    const payload = inquiry.latestSubmission()?.values;
    expect(payload).toMatchObject({
      FirstName: validInquiry.firstName,
      LastName: validInquiry.lastName,
      Email: validInquiry.email,
      ZIP: validInquiry.postalCode,
      termsAgreement: 'true',
      preferredContactType: validInquiry.preferredContact,
    });
    expect(payload?.Phone.replace(/\D/g, '')).toBe(validInquiry.phone.replace(/\D/g, ''));
  });

  test('TC-03 @negative blocks an empty required-field submission', async () => {
    await inquiry.submitForm();

    await inquiry.expectValidationMessage(/required|problem with your submission/i);
    await inquiry.expectNoLeadSubmission();
  });

  test('TC-04/TC-06 @negative @regression rejects invalid email and alphabetic phone input', async () => {
    await inquiry.fillFormWithData({
      ...validInquiry,
      email: 'foo@',
      phone: 'abcde',
    });
    await expect(inquiry.phone).toHaveValue('');
    await inquiry.submitForm();

    await inquiry.expectValidationMessage(/valid email address|This field is required|problem with your submission/i);
    await inquiry.expectNoLeadSubmission();
  });

  test('TC-07 @regression accepts international phone and postal formats', async () => {
    await inquiry.fillFormWithData(internationalInquiry);
    await inquiry.submitForm();

    await expect.poll(() => inquiry.submissions().length).toBe(1);
    const payload = inquiry.latestSubmission()?.values;
    expect(payload).toMatchObject({
      ZIP: internationalInquiry.postalCode,
    });
    expect(payload?.Phone.replace(/\D/g, '')).toBe(internationalInquiry.phone.replace(/\D/g, ''));
  });

  test('TC-08 @negative @regression enforces name field boundaries', async () => {
    await inquiry.firstName.fill(maxLengthNameInquiry.firstName);
    await expect(inquiry.firstName).toHaveValue(maxLengthNameInquiry.firstName);
    await inquiry.firstName.fill(overLengthNameInquiry.firstName);
    await inquiry.submitForm();
    await inquiry.expectValidationMessage(/between 0 and 50 characters|problem with your submission/i);
    await inquiry.expectNoLeadSubmission();
  });

  test('TC-09 @negative @regression enforces postal-code boundaries', async () => {
    await inquiry.fillFormWithData(overLengthPostalInquiry);
    await inquiry.submitForm();

    await inquiry.expectValidationMessage(/postal code must be between 1 and 15 characters|problem with your submission/i);
    await inquiry.expectNoLeadSubmission();
  });

  test('TC-12 @negative @regression requires email consent', async () => {
    await inquiry.fillFormWithData({
      ...validInquiry,
      acceptTerms: false,
      smsOptIn: false,
    });
    await inquiry.submitForm();
    await inquiry.expectNoLeadSubmission();
  });

  test('TC-13 @regression treats SMS opt-in as optional', async () => {
    await inquiry.fillFormWithData({
      ...validInquiry,
      acceptTerms: true,
      smsOptIn: false,
    });
    await inquiry.submitForm();

    await expect.poll(() => inquiry.submissions().length).toBe(1);
    expect(inquiry.latestSubmission()?.values.smsOptIn).toBe('');
  });

  test('TC-16 @regression guards against duplicate lead submits', async () => {
    await inquiry.fillFormWithData(validInquiry);
    await inquiry.doubleSubmit();

    await expect.poll(() => inquiry.submissions().length).toBe(1);
  });
});
