export type InquiryFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  postalCode: string;
  preferredContact: 'Phone' | 'Text' | 'Email';
  preferredTime?: 'Morning' | 'Afternoon' | 'Evening' | "I'm Flexible";
  preferredDays?: 'Monday-Friday' | 'Saturday-Sunday' | "I'm Flexible";
  acceptTerms: boolean;
  smsOptIn?: boolean;
};

export const validInquiry: InquiryFormData = {
  firstName: 'QA',
  lastName: 'Traveler',
  email: 'qa.test@example.com',
  phone: '+18445412714',
  postalCode: '80202',
  preferredContact: 'Email',
  acceptTerms: true,
  smsOptIn: false,
};

export const internationalInquiry: InquiryFormData = {
  ...validInquiry,
  firstName: 'Intl',
  lastName: 'Traveler',
  phone: '+442071838750',
  postalCode: 'SW1A 1AA',
};

export const maxLengthNameInquiry: InquiryFormData = {
  ...validInquiry,
  firstName: 'A'.repeat(50),
  lastName: 'B'.repeat(50),
};

export const overLengthNameInquiry: InquiryFormData = {
  ...validInquiry,
  firstName: 'A'.repeat(51),
};

export const overLengthPostalInquiry: InquiryFormData = {
  ...validInquiry,
  postalCode: '1234567890123456',
};
