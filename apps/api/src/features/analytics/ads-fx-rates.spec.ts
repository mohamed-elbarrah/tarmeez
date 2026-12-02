import {
  convertFixtureAmount,
  getFixtureFxRate,
  supportedReportingCurrencies,
} from './ads-fx-rates.js';

describe('test FX fixture rates', () => {
  it('converts supported currencies to USD and identifies rates as test fixtures', () => {
    expect(getFixtureFxRate('SAR', 'USD', '2026-11-29')).toMatchObject({
      rate: '0.266667',
      source: 'TEST_FIXTURE',
    });
    expect(getFixtureFxRate('EUR', 'USD', '2026-11-29')?.rate).toBe('1.08');
    expect(getFixtureFxRate('USD', 'USD', '2026-11-29')?.rate).toBe('1');
    expect(getFixtureFxRate('MAD', 'USD', '2026-11-29')).toMatchObject({
      source: 'TEST_FIXTURE',
    });
    expect(supportedReportingCurrencies).toHaveLength(14);
  });

  it('converts amount while preserving native currency and returns null for unsupported rates', () => {
    expect(
      convertFixtureAmount('100', 'SAR', 'USD', '2026-11-29'),
    ).toMatchObject({
      amount: '26.6667',
      nativeAmount: '100',
      nativeCurrency: 'SAR',
      currency: 'USD',
      source: 'TEST_FIXTURE',
    });
    expect(getFixtureFxRate('XYZ', 'USD', '2026-11-29')).toBeNull();
    expect(getFixtureFxRate('SAR', 'USD', '2026-02-30')).toBeNull();
    expect(
      convertFixtureAmount('not-money', 'SAR', 'USD', '2026-11-29'),
    ).toBeNull();
  });
});
