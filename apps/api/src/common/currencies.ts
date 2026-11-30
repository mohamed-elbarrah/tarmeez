export const supportedCurrencies = [
  'USD', 'SAR', 'AED', 'KWD', 'BHD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'INR', 'EGP', 'TRY',
] as const;

export type SupportedCurrency = (typeof supportedCurrencies)[number];
