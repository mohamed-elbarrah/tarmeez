import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { normalizeAdsGoal } from './ads-goal.js';
import type {
  AdsAnalyticsDailyRecord,
  AdsPlatform,
} from './ads-analytics.types.js';

@Injectable()
export class AnalyticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMembership(userId: string) {
    return this.prisma.merchantMembership
      .findUnique({
        where: { userId },
        select: {
          merchantId: true,
          merchant: { select: { status: true, reportingCurrency: true } },
        },
      })
      .then((membership) =>
        membership
          ? {
              merchantId: membership.merchantId,
              merchantStatus: membership.merchant.status,
              reportingCurrency: membership.merchant.reportingCurrency,
            }
          : null,
      );
  }

  async loadReport(
    merchantId: string,
    from: string,
    to: string,
    accountId?: string,
  ) {
    const accounts = await this.prisma.adAccountConnection.findMany({
      where: {
        merchantId,
        status: { not: 'DISCONNECTED' },
        ...(accountId ? { id: accountId } : {}),
      },
      select: {
        id: true,
        provider: true,
        name: true,
        currency: true,
        status: true,
        lastMetricsSyncAt: true,
      },
    });
    const campaigns = await this.prisma.adCampaign.findMany({
      where: {
        merchantId,
        accountConnection: {
          status: { not: 'DISCONNECTED' },
          ...(accountId ? { id: accountId } : {}),
        },
        dailyMetrics: {
          some: { reportDate: { gte: asDate(from), lte: asDate(to) } },
        },
      },
      select: {
        id: true,
        name: true,
        objective: true,
        accountConnection: {
          select: { id: true, name: true, provider: true, currency: true },
        },
        dailyMetrics: {
          where: { reportDate: { gte: asDate(from), lte: asDate(to) } },
          orderBy: { reportDate: 'asc' },
        },
      },
    });
    const records: AdsAnalyticsDailyRecord[] = campaigns.flatMap((campaign) =>
      campaign.dailyMetrics.map((metric) => {
        const goal = normalizeAdsGoal(campaign.objective);
        const useOutboundClicks =
          goal === 'TRAFFIC' && metric.outboundClicks !== null;
        return {
          platform: campaign.accountConnection.provider as AdsPlatform,
          accountId: campaign.accountConnection.id,
          accountName: campaign.accountConnection.name,
          campaignId: campaign.id,
          campaignName: campaign.name,
          goal,
          date: metric.reportDate.toISOString().slice(0, 10),
          dataSource: 'LIVE',
          currency: metric.currency ?? campaign.accountConnection.currency,
          spend: metric.spend?.toString() ?? null,
          impressions: metric.impressions?.toString() ?? null,
          reach: metric.reach?.toString() ?? null,
          frequency: metric.frequency?.toString() ?? null,
          clicks:
            (useOutboundClicks
              ? metric.outboundClicks
              : goal === 'TRAFFIC' && metric.inlineLinkClicks !== null
                ? metric.inlineLinkClicks
                : metric.clicks
            )?.toString() ?? null,
          clickDefinition: (useOutboundClicks
            ? 'META_OUTBOUND_CLICKS'
            : goal === 'TRAFFIC' && metric.inlineLinkClicks !== null
              ? 'META_INLINE_LINK_CLICKS'
              : metric.clickDefinition) as AdsAnalyticsDailyRecord['clickDefinition'],
          reportedPurchases: metric.reportedPurchases?.toString() ?? null,
          reportedPurchaseValue:
            metric.reportedPurchaseValue?.toString() ?? null,
          reportedLeads: metric.reportedLeads?.toString() ?? null,
          reportedAppInstalls: metric.reportedAppInstalls?.toString() ?? null,
          providerReportedPurchaseRoas:
            metric.providerReportedPurchaseRoas?.toString() ?? null,
          retrievedAt: metric.retrievedAt,
        };
      }),
    );
    return { records, accounts };
  }
}

function asDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export type AnalyticsMembership = NonNullable<
  Awaited<ReturnType<AnalyticsRepository['findMembership']>>
>;
export type AnalyticsLoadReport = Awaited<
  ReturnType<AnalyticsRepository['loadReport']>
>;
