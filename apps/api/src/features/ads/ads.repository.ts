import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { MetaCampaign, MetaCampaignInsight } from './meta.provider.js';
import { normalizeMetaInsight } from './meta-metric-normalizer.js';
import { generateTestCampaignInsights, metaTestCampaigns } from './meta-test-account.simulator.js';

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
  }, options: { random?: () => number; now?: Date } = {}) {
    const externalAccountId = `test-meta-${input.merchantId}`;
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
      const campaignIds = new Map<string, string>();
      for (const campaignSpec of metaTestCampaigns) {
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
          select: { id: true },
        });
        campaignIds.set(campaignSpec.id, campaign.id);
      }
      const existingMetrics = await tx.adCampaignDailyMetric.findMany({
        where: { campaign: { accountConnectionId: account.id } },
        select: { metaRaw: true },
      });
      const hasLegacyMetrics = existingMetrics.some(({ metaRaw }) => {
        const rawAccountId =
          typeof metaRaw === 'object' && metaRaw !== null && !Array.isArray(metaRaw)
            ? (metaRaw as Record<string, unknown>).account_id
            : undefined;
        return rawAccountId !== account.externalAccountId;
      });
      if (hasLegacyMetrics) {
        await tx.adCampaignDailyMetric.deleteMany({
          where: { campaign: { accountConnectionId: account.id } },
        });
      }
      if (existingMetrics.length === 0 || hasLegacyMetrics) {
        const random = options.random ?? Math.random;
        const today = localDateOnly(
          options.now ?? new Date(),
          account.reportingTimeZone,
        ).toISOString().slice(0, 10);
        for (let dayOffset = 29; dayOffset >= 0; dayOffset -= 1) {
          const date = addDateDays(today, -dayOffset);
          const insights = generateTestCampaignInsights(
            date,
            account.externalAccountId,
            random,
          );
          for (const insight of insights) {
            const campaignId = campaignIds.get(insight.campaign_id);
            if (!campaignId) throw new Error('Test insight references an unknown campaign');
            const data = metricData(campaignId, 'MAD', insight);
            await tx.adCampaignDailyMetric.upsert({
              where: {
                campaignId_reportDate: {
                  campaignId,
                  reportDate: data.reportDate,
                },
              },
              create: data,
              update: data,
            });
          }
        }
      }
      return account;
    });
  }

  async syncMetaTestAccountDay(
    account: { id: string; externalAccountId: string; currency: string | null },
    date: string,
    random: () => number = Math.random,
  ) {
    const insights = generateTestCampaignInsights(date, account.externalAccountId, random);
    return this.prisma.$transaction(async (tx) => {
      const campaigns = await tx.adCampaign.findMany({
        where: { accountConnectionId: account.id },
        select: { id: true, externalCampaignId: true },
      });
      const campaignByExternalId = new Map(
        campaigns.map((campaign) => [campaign.externalCampaignId, campaign.id]),
      );
      const activeCampaignIds = new Set(insights.map((insight) => insight.campaign_id));
      const omittedCampaignIds = campaigns
        .filter((campaign) => !activeCampaignIds.has(campaign.externalCampaignId))
        .map((campaign) => campaign.id);
      const reportDate = new Date(`${date}T00:00:00.000Z`);

      if (omittedCampaignIds.length > 0) {
        await tx.adCampaignDailyMetric.deleteMany({
          where: { campaignId: { in: omittedCampaignIds }, reportDate },
        });
      }
      for (const insight of insights) {
        const campaignId = campaignByExternalId.get(insight.campaign_id);
        if (!campaignId) throw new Error('Test insight references an unknown campaign');
        const data = metricData(campaignId, account.currency, insight);
        await tx.adCampaignDailyMetric.upsert({
          where: { campaignId_reportDate: { campaignId, reportDate: data.reportDate } },
          create: data,
          update: data,
        });
      }
      return { campaigns: activeCampaignIds.size, metrics: insights.length };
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

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function localDateOnly(now: Date, timeZone?: string | null): Date {
  const zone = timeZone ?? 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
}

function addDateDays(date: string, offset: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + offset);
  return shifted.toISOString().slice(0, 10);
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
