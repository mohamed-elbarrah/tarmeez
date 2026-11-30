import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AdsAnalyticsQueryDto } from './dto/ads-analytics-query.dto.js';

describe('AdsAnalyticsQueryDto', () => {
  it('accepts a valid inclusive period and defaults platform and goal to ALL', async () => {
    const query = plainToInstance(AdsAnalyticsQueryDto, {
      from: '2026-11-23',
      to: '2026-11-29',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query.platform).toBe('ALL');
    expect(query.goal).toBe('ALL');
  });

  it.each(['ENGAGEMENT', 'APP_PROMOTION'])(
    'accepts the %s Meta goal filter',
    async (goal) => {
      const query = plainToInstance(AdsAnalyticsQueryDto, {
        from: '2026-11-23',
        to: '2026-11-29',
        goal,
      });
      expect(await validate(query)).toHaveLength(0);
    },
  );

  it.each([
    { from: 'bad', to: '2026-11-29' },
    { from: '2026-11-30', to: '2026-11-29' },
    { from: '2026-08-01', to: '2026-11-29' },
    { from: '2026-11-23', to: '2026-11-29', platform: 'LINKEDIN' },
    { from: '2026-11-23', to: '2026-11-29', goal: 'PURCHASES' },
  ])('rejects invalid query: %o', async (input) => {
    const query = plainToInstance(AdsAnalyticsQueryDto, input);
    expect(await validate(query)).not.toHaveLength(0);
  });
});
