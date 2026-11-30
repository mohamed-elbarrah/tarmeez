import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { UserRole } from '../../generated/prisma/client.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { ROLES_METADATA_KEY } from '../../common/decorators/roles.decorator.js';
import { AnalyticsController } from './analytics.controller.js';

describe('AnalyticsController', () => {
  it('exposes GET /analytics/ads behind merchant authentication and forwards user and filters', async () => {
    const query = {
      from: '2026-11-23',
      to: '2026-11-29',
      platform: 'META',
      goal: 'SALES',
    } as never;
    const report = { totals: { spend: null } };
    const analytics = { getAdsAnalytics: vi.fn().mockResolvedValue(report) };
    const controller = new AnalyticsController(analytics as never);

    await expect(
      controller.ads({ id: 'user-1' } as never, query),
    ).resolves.toBe(report);
    expect(analytics.getAdsAnalytics).toHaveBeenCalledWith('user-1', query);
    expect(Reflect.getMetadata(PATH_METADATA, AnalyticsController)).toBe(
      'analytics',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, AnalyticsController)).toEqual([
      JwtAuthGuard,
      RolesGuard,
    ]);
    expect(
      Reflect.getMetadata(ROLES_METADATA_KEY, AnalyticsController),
    ).toEqual([UserRole.MERCHANT]);
  });
});
