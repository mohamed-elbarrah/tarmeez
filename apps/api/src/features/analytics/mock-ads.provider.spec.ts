import { MockAdsProvider } from './mock-ads.provider.js';

describe('MockAdsProvider', () => {
  it('returns deterministic daily rows for unintegrated platforms with explicit mock provenance', () => {
    const provider = new MockAdsProvider();
    const first = provider.getRecords('2026-11-28', '2026-11-29');
    const second = provider.getRecords('2026-11-28', '2026-11-29');

    expect(first).toEqual(second);
    expect(new Set(first.map((row) => row.platform))).toEqual(
      new Set(['GOOGLE', 'TIKTOK', 'SNAPCHAT']),
    );
    expect(first.every((row) => row.dataSource === 'MOCK')).toBe(true);
    expect(first.map((row) => row.clickDefinition)).toContain(
      'SNAPCHAT_SWIPES',
    );
    expect(first.some((row) => row.currency === 'AED')).toBe(true);
    expect(new Set(first.map((row) => row.goal))).toEqual(
      new Set(['SALES', 'TRAFFIC', 'LEADS', 'AWARENESS']),
    );
  });

  it('does not generate rows outside the requested inclusive period', () => {
    const records = new MockAdsProvider().getRecords(
      '2026-11-29',
      '2026-11-29',
    );
    expect(new Set(records.map((row) => row.date))).toEqual(
      new Set(['2026-11-29']),
    );
  });
});
