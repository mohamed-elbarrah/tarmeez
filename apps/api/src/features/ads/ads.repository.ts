import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { MetaCampaign, MetaCampaignInsight } from './meta.provider.js';
import { normalizeMetaInsight } from './meta-metric-normalizer.js';

@Injectable()
export class AdsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMembership(userId: string) {
    return this.prisma.merchantMembership.findUnique({
      where: { userId },
      select: {
        merchantId: true,
        role: true,
        merchant: { select: { status: true } },
      },
    });
  }

  createIntent(input: Prisma.AdConnectionIntentCreateInput) {
    return this.prisma.adConnectionIntent.create({ data: input });
  }

  findIntentForUser(userId: string, id: string) {
    return this.prisma.adConnectionIntent.findFirst({
      where: { id, initiatedByUserId: userId },
      include: { authorization: true },
    });
  }

  findIntentByState(stateHash: string) {
    return this.prisma.adConnectionIntent.findUnique({ where: { stateHash } });
  }

  failIntent(id: string) {
    return this.prisma.adConnectionIntent.updateMany({
      where: { id, status: 'INITIATED' },
      data: { status: 'FAILED' },
    });
  }

  async authorizeIntent(id: string, input: { authorizationId: string }) {
    return this.prisma.adConnectionIntent.updateMany({
      where: { id, status: 'INITIATED', expiresAt: { gt: new Date() } },
      data: { status: 'AUTHORIZED', authorizationId: input.authorizationId },
    });
  }

  createAuthorization(input: Prisma.AdAuthorizationCreateInput) {
    return this.prisma.adAuthorization.create({ data: input });
  }

  async completeAccounts(
    intentId: string,
    userId: string,
    accountIds: string[],
    accounts: Array<{
      id: string;
      name: string;
      currency?: string;
      timezone_name?: string;
    }>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const intent = await tx.adConnectionIntent.findFirst({
        where: {
          id: intentId,
          initiatedByUserId: userId,
          status: 'AUTHORIZED',
          expiresAt: { gt: new Date() },
        },
        include: { authorization: true },
      });
      if (!intent?.authorization) return null;
      const selected = accounts.filter((account) =>
        accountIds.includes(account.id),
      );
      if (selected.length !== accountIds.length) return null;
      for (const account of selected) {
        const existing = await tx.adAccountConnection.findUnique({
          where: {
            provider_externalAccountId: {
              provider: 'META',
              externalAccountId: account.id,
            },
          },
          select: { merchantId: true, ownerUserId: true },
        });
        if (
          existing &&
          (existing.merchantId !== intent.merchantId ||
            existing.ownerUserId !== userId)
        )
          return null;
        await tx.adAccountConnection.upsert({
          where: {
            provider_externalAccountId: {
              provider: 'META',
              externalAccountId: account.id,
            },
          },
          create: {
            merchantId: intent.merchantId,
            ownerUserId: userId,
            authorizationId: intent.authorization.id,
            provider: 'META',
            externalAccountId: account.id,
            name: account.name,
            currency: account.currency,
            reportingTimeZone: account.timezone_name,
          },
          update: {
            merchantId: intent.merchantId,
            ownerUserId: userId,
            authorizationId: intent.authorization.id,
            name: account.name,
            currency: account.currency,
            reportingTimeZone: account.timezone_name,
            status: 'CONNECTED',
          },
        });
      }
      await tx.adConnectionIntent.update({
        where: { id: intentId },
        data: { status: 'COMPLETED' },
      });
      return selected;
    });
  }

  listAccounts(merchantId: string) {
    return this.prisma.adAccountConnection.findMany({
      where: { merchantId },
      select: {
        id: true,
        ownerUserId: true,
        provider: true,
        externalAccountId: true,
        name: true,
        currency: true,
        reportingTimeZone: true,
        status: true,
        isTestAccount: true,
        lastCampaignSyncAt: true,
        lastMetricsSyncAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async generateMetaTestAccount(input: {
    merchantId: string;
    ownerUserId: string;
  }) {
    const externalAccountId = `test-meta-${input.merchantId}`;
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - 29);
    const dates: string[] = [];
    for (let day = 0; day < 30; day += 1) {
      const date = new Date(
        Date.UTC(
          from.getUTCFullYear(),
          from.getUTCMonth(),
          from.getUTCDate() + day,
        ),
      );
      dates.push(date.toISOString().slice(0, 10));
    }
    const campaigns = testCampaigns;
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.adAccountConnection.findUnique({
        where: {
          provider_externalAccountId: { provider: 'META', externalAccountId },
        },
        select: { authorizationId: true },
      });
      const authorizationId =
        prior?.authorizationId ??
        (
          await tx.adAuthorization.create({
            data: {
              merchantId: input.merchantId,
              ownerUserId: input.ownerUserId,
              provider: 'META',
              accessTokenEncrypted: 'TEST_FIXTURE_NO_TOKEN',
              grantedPermissions: ['ads_read'],
              status: 'CONNECTED',
            },
          })
        ).id;
      const account = await tx.adAccountConnection.upsert({
        where: {
          provider_externalAccountId: { provider: 'META', externalAccountId },
        },
        create: {
          merchantId: input.merchantId,
          ownerUserId: input.ownerUserId,
          authorizationId,
          provider: 'META',
          externalAccountId,
          name: 'Meta test account · Morocco',
          currency: 'MAD',
          reportingTimeZone: 'Africa/Casablanca',
          status: 'CONNECTED',
          isTestAccount: true,
          lastCampaignSyncAt: new Date(),
          lastMetricsSyncAt: new Date(),
        },
        update: {
          authorizationId,
          name: 'Meta test account · Morocco',
          currency: 'MAD',
          reportingTimeZone: 'Africa/Casablanca',
          status: 'CONNECTED',
          isTestAccount: true,
          lastCampaignSyncAt: new Date(),
          lastMetricsSyncAt: new Date(),
        },
      });
      for (const campaignSpec of campaigns) {
        const campaign = await tx.adCampaign.upsert({
          where: {
            accountConnectionId_externalCampaignId: {
              accountConnectionId: account.id,
              externalCampaignId: campaignSpec.id,
            },
          },
          create: {
            merchantId: input.merchantId,
            accountConnectionId: account.id,
            externalCampaignId: campaignSpec.id,
            name: campaignSpec.name,
            objective: campaignSpec.objective,
            configuredStatus: 'ACTIVE',
          },
          update: {
            name: campaignSpec.name,
            objective: campaignSpec.objective,
            configuredStatus: 'ACTIVE',
          },
        });
        for (let index = 0; index < dates.length; index += 1) {
          const row = testInsight(campaignSpec, dates[index], index);
          const data = metricData(campaign.id, 'MAD', {
            campaign_id: campaignSpec.id,
            date_start: dates[index],
            date_stop: dates[index],
            raw: row,
          });
          await tx.adCampaignDailyMetric.upsert({
            where: {
              campaignId_reportDate: {
                campaignId: campaign.id,
                reportDate: new Date(`${dates[index]}T00:00:00.000Z`),
              },
            },
            create: data,
            update: data,
          });
        }
      }
      return account;
    });
  }

  findAccountForRead(merchantId: string, id: string) {
    return this.prisma.adAccountConnection.findFirst({
      where: { id, merchantId },
      include: { authorization: true },
    });
  }

  findAccountForOwner(merchantId: string, ownerUserId: string, id: string) {
    return this.prisma.adAccountConnection.findFirst({
      where: { id, merchantId, ownerUserId },
      include: { authorization: true },
    });
  }

  findAccountByExternalForOwner(
    merchantId: string,
    ownerUserId: string,
    externalAccountId: string,
  ) {
    return this.prisma.adAccountConnection.findFirst({
      where: { merchantId, ownerUserId, provider: 'META', externalAccountId },
      include: { authorization: true },
    });
  }

  findAccountForSync(id: string) {
    return this.prisma.adAccountConnection.findUnique({
      where: { id },
      include: { authorization: true },
    });
  }

  listConnectedAccountsForSync() {
    return this.prisma.adAccountConnection.findMany({
      where: {
        status: 'CONNECTED',
        isTestAccount: false,
        authorization: {
          status: 'CONNECTED',
          OR: [
            { tokenExpiresAt: null },
            { tokenExpiresAt: { gt: new Date() } },
          ],
        },
        merchant: { status: 'ACTIVE' },
      },
      select: { id: true, merchantId: true, reportingTimeZone: true },
    });
  }

  createSyncRun(input: Prisma.AdSyncRunCreateInput) {
    return this.prisma.adSyncRun.create({ data: input });
  }

  getOrCreateScheduledSyncRun(input: {
    accountId: string;
    merchantId: string;
    scheduleSlot: number;
    reportDate: Date;
  }) {
    return this.prisma.adSyncRun.upsert({
      where: {
        accountConnectionId_scheduleSlot: {
          accountConnectionId: input.accountId,
          scheduleSlot: input.scheduleSlot,
        },
      },
      create: {
        merchant: { connect: { id: input.merchantId } },
        accountConnection: { connect: { id: input.accountId } },
        trigger: 'SCHEDULED',
        rangeFrom: input.reportDate,
        rangeTo: input.reportDate,
        scheduleSlot: input.scheduleSlot,
      },
      update: {},
    });
  }

  async startSyncRun(id: string) {
    const claimed = await this.prisma.adSyncRun.updateMany({
      where: { id, status: { in: ['QUEUED', 'FAILED'] } },
      data: {
        status: 'RUNNING',
        failureCode: null,
        startedAt: new Date(),
        finishedAt: null,
      },
    });
    return claimed.count
      ? this.prisma.adSyncRun.findUnique({ where: { id } })
      : null;
  }

  finishSyncRun(
    id: string,
    status: 'SUCCEEDED' | 'FAILED' | 'PARTIAL',
    failureCode?: string,
    counts?: { campaigns: number; metrics: number },
  ) {
    return this.prisma.adSyncRun.update({
      where: { id },
      data: {
        status,
        failureCode,
        ...(counts
          ? {
              campaignsProcessed: counts.campaigns,
              metricsProcessed: counts.metrics,
            }
          : {}),
        finishedAt: new Date(),
      },
    });
  }

  async upsertAccountCampaignInsights(
    account: { id: string; merchantId: string; currency: string | null },
    campaigns: MetaCampaign[],
    insights: MetaCampaignInsight[],
  ) {
    const campaignById = new Map(
      campaigns.map((campaign) => [campaign.id, campaign]),
    );
    await this.prisma.$transaction(async (tx) => {
      const savedCampaigns = new Map<string, string>();
      for (const insight of insights) {
        if (savedCampaigns.has(insight.campaign_id)) continue;
        const campaign: MetaCampaign = campaignById.get(
          insight.campaign_id,
        ) ?? {
          id: insight.campaign_id,
          name:
            optionalString(insight.raw.campaign_name) ?? insight.campaign_id,
          objective: optionalString(insight.raw.objective),
        };
        const saved = await tx.adCampaign.upsert({
          where: {
            accountConnectionId_externalCampaignId: {
              accountConnectionId: account.id,
              externalCampaignId: campaign.id,
            },
          },
          create: {
            merchantId: account.merchantId,
            accountConnectionId: account.id,
            externalCampaignId: campaign.id,
            name: campaign.name ?? campaign.id,
            objective: campaign.objective,
            configuredStatus: campaign.configured_status ?? campaign.status,
            effectiveStatus: campaign.effective_status,
            sourceUpdatedAt: parseDate(campaign.updated_time),
            statusObservedAt:
              campaign.configured_status ||
              campaign.status ||
              campaign.effective_status
                ? new Date()
                : undefined,
          },
          update: {
            ...(campaign.name ? { name: campaign.name } : {}),
            ...(campaign.objective ? { objective: campaign.objective } : {}),
            ...(campaign.configured_status || campaign.status
              ? {
                  configuredStatus:
                    campaign.configured_status ?? campaign.status,
                }
              : {}),
            ...(campaign.effective_status
              ? { effectiveStatus: campaign.effective_status }
              : {}),
            sourceUpdatedAt: parseDate(campaign.updated_time),
            ...(campaign.configured_status ||
            campaign.status ||
            campaign.effective_status
              ? { statusObservedAt: new Date() }
              : {}),
          },
          select: { id: true },
        });
        savedCampaigns.set(insight.campaign_id, saved.id);
      }
      for (const insight of insights) {
        const campaignId = savedCampaigns.get(insight.campaign_id);
        if (!campaignId) throw new Error('Meta insight has no stored campaign');
        const data = metricData(campaignId, account.currency, insight);
        await tx.adCampaignDailyMetric.upsert({
          where: {
            campaignId_reportDate: {
              campaignId,
              reportDate: new Date(`${insight.date_start}T00:00:00.000Z`),
            },
          },
          create: data,
          update: {
            currency: data.currency,
            spend: data.spend,
            cpc: data.cpc,
            cpm: data.cpm,
            ctr: data.ctr,
            impressions: data.impressions,
            reach: data.reach,
            frequency: data.frequency,
            clicks: data.clicks,
            inlineLinkClicks: data.inlineLinkClicks,
            outboundClicks: data.outboundClicks,
            reportedPurchases: data.reportedPurchases,
            reportedPurchaseValue: data.reportedPurchaseValue,
            reportedLeads: data.reportedLeads,
            reportedAppInstalls: data.reportedAppInstalls,
            providerReportedPurchaseRoas: data.providerReportedPurchaseRoas,
            clickDefinition: data.clickDefinition,
            actionCounts: data.actionCounts,
            actionValues: data.actionValues,
            actionCosts: data.actionCosts,
            attributionSetting: data.attributionSetting,
            metaRaw: data.metaRaw,
            metricVersion: 'meta-insights-v2',
            retrievedAt: data.retrievedAt,
          },
        });
      }
    });
  }

  markAccountSynced(id: string, campaignsSynced: boolean) {
    return this.prisma.adAccountConnection.update({
      where: { id },
      data: {
        ...(campaignsSynced ? { lastCampaignSyncAt: new Date() } : {}),
        lastMetricsSyncAt: new Date(),
      },
    });
  }

  async markAuthorizationReauthRequired(accountId: string) {
    const account = await this.prisma.adAccountConnection.findUnique({
      where: { id: accountId },
      select: { authorizationId: true },
    });
    if (!account) return;
    await this.prisma.$transaction([
      this.prisma.adAuthorization.update({
        where: { id: account.authorizationId },
        data: { status: 'REAUTH_REQUIRED' },
      }),
      this.prisma.adAccountConnection.updateMany({
        where: { authorizationId: account.authorizationId },
        data: { status: 'REAUTH_REQUIRED' },
      }),
    ]);
  }

  disconnectAccount(merchantId: string, ownerUserId: string, id: string) {
    return this.prisma.adAccountConnection.updateMany({
      where: { id, merchantId, ownerUserId, status: { not: 'DISCONNECTED' } },
      data: { status: 'DISCONNECTED' },
    });
  }

  listCampaigns(
    merchantId: string,
    accountId: string,
    page: number,
    perPage: number,
    configuredStatus?: string,
  ) {
    const where: Prisma.AdCampaignWhereInput = {
      merchantId,
      accountConnectionId: accountId,
      ...(configuredStatus ? { configuredStatus } : {}),
    };
    return Promise.all([
      this.prisma.adCampaign.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { updatedAt: 'desc' },
        include: {
          accountConnection: { include: { authorization: true } },
          dailyMetrics: { orderBy: { reportDate: 'desc' }, take: 1 },
        },
      }),
      this.prisma.adCampaign.count({ where }),
    ]);
  }

  findCampaignForRead(merchantId: string, id: string) {
    return this.prisma.adCampaign.findFirst({
      where: { id, merchantId },
      include: {
        accountConnection: { include: { authorization: true } },
        dailyMetrics: { orderBy: { reportDate: 'desc' }, take: 90 },
      },
    });
  }

  findAction(campaignId: string, key: string) {
    return this.prisma.adCampaignStatusAction.findUnique({
      where: { campaignId_idempotencyKey: { campaignId, idempotencyKey: key } },
    });
  }

  findActionForRead(merchantId: string, campaignId: string, id: string) {
    return this.prisma.adCampaignStatusAction.findFirst({
      where: { id, campaignId, merchantId },
    });
  }

  findActionForProcessing(id: string) {
    return this.prisma.adCampaignStatusAction.findFirst({
      where: { id, state: 'QUEUED' },
      include: {
        campaign: {
          include: { accountConnection: { include: { authorization: true } } },
        },
      },
    });
  }

  async createStatusAction(input: Prisma.AdCampaignStatusActionCreateInput) {
    return this.prisma.adCampaignStatusAction.create({ data: input });
  }

  updateCampaignStatus(
    id: string,
    input: {
      configuredStatus: string;
      effectiveStatus?: string;
      sourceUpdatedAt?: Date;
      statusObservedAt: Date;
    },
  ) {
    return this.prisma.adCampaign.update({ where: { id }, data: input });
  }

  updateAction(
    id: string,
    state: 'PROCESSING' | 'CONFIRMED' | 'REJECTED' | 'NOT_CONFIRMED',
    failureCode?: string,
  ) {
    return this.prisma.adCampaignStatusAction.update({
      where: { id },
      data: {
        state,
        failureCode,
        ...(state !== 'PROCESSING' ? { completedAt: new Date() } : {}),
      },
    });
  }
}

const testCampaigns = [
  {
    id: '120210000001',
    name: 'حملة مبيعات - متجر إلكتروني',
    objective: 'OUTCOME_SALES',
    kind: 'sales',
  },
  {
    id: '120210000002',
    name: 'حملة عقارات - عملاء محتملين',
    objective: 'OUTCOME_LEADS',
    kind: 'leads',
  },
  {
    id: '120210000003',
    name: 'حملة زيارات المدونة',
    objective: 'OUTCOME_TRAFFIC',
    kind: 'traffic',
  },
  {
    id: '120210000004',
    name: 'حملة تفاعل مع الريلز',
    objective: 'OUTCOME_ENGAGEMENT',
    kind: 'engagement',
  },
  {
    id: '120210000005',
    name: 'حملة وعي بالعلامة التجارية',
    objective: 'OUTCOME_AWARENESS',
    kind: 'awareness',
  },
  {
    id: '120210000006',
    name: 'حملة تثبيت التطبيق - أندرويد',
    objective: 'OUTCOME_APP_PROMOTION',
    kind: 'app',
  },
] as const;

function testInsight(
  campaign: (typeof testCampaigns)[number],
  date: string,
  index: number,
): Record<string, unknown> {
  const seed = (index * 97 + Number(campaign.id.slice(-2)) * 17) % 300;
  const spend =
    campaign.kind === 'sales'
      ? 422.63 + seed
      : campaign.kind === 'leads'
        ? 179.17 + seed / 2
        : campaign.kind === 'traffic'
          ? 87.24 + seed / 3
          : campaign.kind === 'app'
            ? 231.1 + seed / 2
            : 83.44 + seed / 4;
  const impressions = Math.round(spend * (campaign.kind === 'sales' ? 34 : 45));
  const clicks = Math.round(impressions * 0.038);
  const linkClicks = Math.round(clicks * 0.7);
  const resultType =
    campaign.kind === 'sales'
      ? 'omni_purchase'
      : campaign.kind === 'leads'
        ? 'lead'
        : campaign.kind === 'app'
          ? 'mobile_app_install'
          : null;
  const result = resultType
    ? Math.max(
        1,
        Math.round(
          spend /
            (campaign.kind === 'sales'
              ? 35
              : campaign.kind === 'leads'
                ? 14
                : 5),
        ),
      )
    : null;
  const actions: Array<{ action_type: string; value: string }> = [
    { action_type: 'page_engagement', value: String(Math.round(clicks * 1.2)) },
    { action_type: 'link_click', value: String(linkClicks) },
  ];
  if (campaign.kind === 'sales' && result !== null) {
    actions.push(
      { action_type: 'purchase', value: String(result) },
      { action_type: 'omni_purchase', value: String(result) },
    );
  } else if (resultType && result !== null)
    actions.push({ action_type: resultType, value: String(result) });
  const revenue =
    campaign.kind === 'sales' && result !== null ? result * 220 : null;
  return {
    date_start: date,
    date_stop: date,
    account_id: '2284881682425408',
    account_currency: 'MAD',
    campaign_id: campaign.id,
    campaign_name: campaign.name,
    objective: campaign.objective,
    spend: spend.toFixed(2),
    impressions: String(impressions),
    reach: String(Math.round(impressions * 0.82)),
    frequency: '1.225550',
    clicks: String(clicks),
    inline_link_clicks: String(linkClicks),
    cpc: (spend / clicks).toFixed(6),
    cpm: ((spend * 1000) / impressions).toFixed(6),
    ctr: ((clicks * 100) / impressions).toFixed(6),
    actions,
    cost_per_action_type:
      resultType && result !== null
        ? [{ action_type: resultType, value: (spend / result).toFixed(6) }]
        : [],
    ...(revenue !== null
      ? {
          action_values: [
            { action_type: 'purchase', value: String(revenue) },
            { action_type: 'omni_purchase', value: String(revenue) },
          ],
          purchase_roas: [
            {
              action_type: 'omni_purchase',
              value: (revenue / spend).toFixed(6),
            },
          ],
        }
      : {}),
  };
}

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
function metricData(
  campaignId: string,
  currency: string | null,
  insight: MetaCampaignInsight,
): Prisma.AdCampaignDailyMetricUncheckedCreateInput {
  const normalized = normalizeMetaInsight(
    insight.raw,
    insight.campaign_id,
    insight.date_start,
    currency,
  );
  return {
    campaignId,
    reportDate: new Date(`${insight.date_start}T00:00:00.000Z`),
    currency: normalized.currency,
    spend: normalized.spend,
    cpc: normalized.cpc,
    cpm: normalized.cpm,
    ctr: normalized.ctr,
    impressions:
      normalized.impressions === null ? null : BigInt(normalized.impressions),
    reach: normalized.reach === null ? null : BigInt(normalized.reach),
    frequency: normalized.frequency,
    clicks: normalized.clicks === null ? null : BigInt(normalized.clicks),
    inlineLinkClicks:
      normalized.inlineLinkClicks === null
        ? null
        : BigInt(normalized.inlineLinkClicks),
    outboundClicks:
      normalized.outboundClicks === null
        ? null
        : BigInt(normalized.outboundClicks),
    reportedPurchases:
      normalized.reportedPurchases === null
        ? null
        : BigInt(normalized.reportedPurchases),
    reportedPurchaseValue: normalized.reportedPurchaseValue,
    reportedLeads:
      normalized.reportedLeads === null
        ? null
        : BigInt(normalized.reportedLeads),
    reportedAppInstalls:
      normalized.reportedAppInstalls === null
        ? null
        : BigInt(normalized.reportedAppInstalls),
    providerReportedPurchaseRoas: normalized.providerReportedPurchaseRoas,
    clickDefinition: normalized.clickDefinition,
    actionCounts: normalized.actionCounts as Prisma.InputJsonValue,
    actionValues: normalized.actionValues as Prisma.InputJsonValue,
    actionCosts: normalized.actionCosts as Prisma.InputJsonValue,
    attributionSetting: normalized.attributionSetting,
    metaRaw: insight.raw as Prisma.InputJsonValue,
    metricVersion: 'meta-insights-v2',
    retrievedAt: new Date(),
  };
}
function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}
