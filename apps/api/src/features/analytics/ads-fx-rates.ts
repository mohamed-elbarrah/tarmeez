import {
  supportedCurrencies,
  type SupportedCurrency,
} from '../../common/currencies.js';

export const supportedReportingCurrencies = supportedCurrencies;
export type SupportedReportingCurrency = SupportedCurrency;
export type FxRate = {
  rate: string;
  source: 'TEST_FIXTURE';
  effectiveDate: string;
};

// Static values are intentionally marked as test fixtures; they are not production market rates.
const usdPerUnit: Record<SupportedReportingCurrency, string> = {
  USD: '1',
  SAR: '0.266667',
  AED: '0.272294',
  KWD: '3.252032',
  BHD: '2.652520',
  EUR: '1.080000',
  GBP: '1.270000',
  JPY: '0.006667',
  CAD: '0.740000',
  AUD: '0.660000',
  INR: '0.012000',
  EGP: '0.020000',
  TRY: '0.030000',
  MAD: '0.100000',
};

export function getFixtureFxRate(
  from: string,
  to: string,
  effectiveDate: string,
): FxRate | null {
  const sourceCode = from.toUpperCase() as SupportedReportingCurrency;
  const targetCode = to.toUpperCase() as SupportedReportingCurrency;
  const sourceInUsd = usdPerUnit[sourceCode];
  const targetInUsd = usdPerUnit[targetCode];
  if (!sourceInUsd || !targetInUsd || !isValidDate(effectiveDate)) return null;
  const numerator = BigInt(decimalToScaled(sourceInUsd, 6));
  const denominator = BigInt(decimalToScaled(targetInUsd, 6));
  return {
    rate: scaledRatio(numerator, denominator, 10),
    source: 'TEST_FIXTURE',
    effectiveDate,
  };
}

export function convertFixtureAmount(
  amount: string,
  from: string,
  to: string,
  effectiveDate: string,
) {
  const fx = getFixtureFxRate(from, to, effectiveDate);
  const sourceCode = from.toUpperCase() as SupportedReportingCurrency;
  const targetCode = to.toUpperCase() as SupportedReportingCurrency;
  if (
    !fx ||
    !isValidAmount(amount) ||
    !usdPerUnit[sourceCode] ||
    !usdPerUnit[targetCode]
  )
    return null;
  const sourceUsdFactor = BigInt(decimalToScaled(usdPerUnit[sourceCode], 6));
  const targetUsdFactor = BigInt(decimalToScaled(usdPerUnit[targetCode], 6));
  const nativeAmount = BigInt(decimalToScaled(amount, 4));
  const reportingAmount = roundedDivide(
    nativeAmount * sourceUsdFactor,
    targetUsdFactor,
  );
  return {
    amount: scaledToDecimal(reportingAmount, 4),
    nativeAmount: amount,
    nativeCurrency: sourceCode,
    currency: targetCode,
    ...fx,
  };
}

export function addDecimalAmounts(amounts: string[]): string {
  return scaledToDecimal(
    amounts.reduce(
      (total, amount) => total + BigInt(decimalToScaled(amount, 4)),
      0n,
    ),
    4,
  );
}

function isValidAmount(value: string): boolean {
  return /^\d+(\.\d{1,4})?$/.test(value);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value
  );
}

function decimalToScaled(value: string, places: number): string {
  const [whole, fraction = ''] = value.split('.');
  return `${whole}${fraction.padEnd(places, '0').slice(0, places)}`;
}

function scaledToDecimal(value: bigint, places: number): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const digits = absolute.toString().padStart(places + 1, '0');
  return `${negative ? '-' : ''}${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

function roundedDivide(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / 2n) / denominator;
}

function scaledRatio(
  numerator: bigint,
  denominator: bigint,
  places: number,
): string {
  const scale = 10n ** BigInt(places);
  const scaled = roundedDivide(numerator * scale, denominator);
  return scaledToDecimal(scaled, places).replace(/0+$/, '').replace(/\.$/, '');
}
