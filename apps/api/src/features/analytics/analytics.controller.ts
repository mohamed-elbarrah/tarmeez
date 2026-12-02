import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { AuthUser } from '../../common/types/auth-user.types.js';
import { AnalyticsService } from './analytics.service.js';
import { AdsAnalyticsQueryDto } from './dto/ads-analytics-query.dto.js';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MERCHANT)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('ads')
  ads(@CurrentUser() user: AuthUser, @Query() query: AdsAnalyticsQueryDto) {
    return this.analytics.getAdsAnalytics(user.id, query);
  }
}
