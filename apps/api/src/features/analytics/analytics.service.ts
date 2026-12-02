import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDecimalAmounts,
  convertFixtureAmount,
  getFixtureFxRate,
} from './ads-fx-rates.js';
import { AnalyticsRepository } from './analytics.repository.js';
import type {
  AdsAnalyticsDailyRecord,
  AdsAnalyticsPeriod,
  AdsAnalyticsResponse,
  AdsAnalyticsTotals,
  ConvertedMoney,
} from './ads-analytics.types.js';
import type { AdsAnalyticsQueryDto } from './dto/ads-analytics-query.dto.js';
import { MockAdsProvider } from './mock-ads.provider.js';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly repository: AnalyticsRepository,
    private readonly mockAds: MockAdsProvider,
  ) {}

  async getAdsAnalytics(
    userId: string,
    query: AdsAnalyticsQueryDto,
  ): Promise<AdsAnalyticsResponse> {
    const membership = await this.repository.findMembership(userId);
    if (!membership || membership.merchantStatus !== 'ACTIVE') {
      throw new AppException('errors.merchant.not_found', HttpStatus.NOT_FOUND);
    }

    const period = { from: query.from, to: query.to };
    const previousPeriod = previousPeriodFor(period);
    const allStart = previousPeriod.from;
    const loaded = await this.repository.loadReport(
      membership.merchantId,
      allStart,
      period.to,
      query.accountId,
    );
    const mockRecords = this.mockAds.getRecords(allStart, period.to);
    const availableMockAccounts = this.mockAds.getAccounts();
    const selectedMockAccount = availableMockAccounts.find(
      (account) => account.id === query.accountId,
    );
    const liveAccounts = loaded.accounts;
    const accountOptions = [
      ...liveAccounts.map((account) => ({
        id: account.id,
        platform: account.provider,
        name: account.name,
        currency: account.currency,
        dataSource: 'LIVE' as const,
      })),
      ...availableMockAccounts,
    ];
    const selectedAccountOption = accountOptions.find(
      (account) => account.id === query.accountId,
    );
    if (
      query.accountId &&
      (!selectedAccountOption ||
        (query.platform !== 'ALL' &&
          selectedAccountOption.platform !== query.platform))
    ) {
      throw new AppException(
        'errors.ads.account_not_found',
        HttpStatus.NOT_FOUND,
      );
    }

    let allRecords = [...loaded.records, ...mockRecords];
    if (query.platform !== 'ALL')
      allRecords = allRecords.filter(
        (record) => record.platform === query.platform,
      );
    if (query.accountId)
      allRecords = allRecords.filter(
        (record) => record.accountId === query.accountId,
      );
    if (query.goal !== 'ALL')
      allRecords = allRecords.filter((record) => record.goal === query.goal);

    const headlineSource =
      query.platform === 'ALL'
        ? selectedMockAccount
          ? 'MOCK'
          : 'LIVE'
        : query.platform === 'META'
          ? 'LIVE'
          : 'MOCK';
    const currentRows = between(allRecords, period);
    const previousRows = between(allRecords, previousPeriod);
    const headlineCurrent = currentRows.filter(
      (record) => record.dataSource === headlineSource,
    );
    const headlinePrevious = previousRows.filter(
      (record) => record.dataSource === headlineSource,
    );
    const missingFx = new Set<string>();
    const totals = summarize(
      headlineCurrent,
      membership.reportingCurrency,
      missingFx,
    );
    const previousTotals = summarize(
      headlinePrevious,
      membership.reportingCurrency,
      missingFx,
    );
    const days = datesBetween(period.from, period.to).map((date) => {
      const dayRows = currentRows.filter((row) => row.date === date);
      const headlineDayRows = headlineCurrent.filter((row) => row.date === date);
      const dayGroups = groupBy(dayRows, (row) => `${row.platform}:${row.dataSource}`);
      return {
        date,
        totals: summarize(headlineDayRows, membership.reportingCurrency, missingFx),
        platforms: Array.from(dayGroups.values(), (records) => ({
          platform: records[0].platform,
          dataSource: records[0].dataSource,
          totals: summarize(records, membership.reportingCurrency, missingFx),
        })),
      };
    });

    const platformGroups = groupBy(
      currentRows,
      (row) => `${row.platform}:${row.dataSource}`,
    );
    const platforms = Array.from(platformGroups, ([, records]) => ({
      platform: records[0].platform,
      dataSource: records[0].dataSource,
      totals: summarize(records, membership.reportingCurrency, missingFx),
      accounts: Array.from(new Set(records.map((record) => record.accountId))),
    }));

    const campaignGroups = groupBy(
      [...currentRows, ...previousRows],
      (row) => `${row.platform}:${row.accountId}:${row.campaignId}`,
    );
    const campaigns = Array.from(campaignGroups.values(), (records) => {
      const current = between(records, period);
      const previous = between(records, previousPeriod);
      const first = records[0];
      return {
        id: first.campaignId,
        accountId: first.accountId,
        accountName: first.accountName,
        platform: first.platform,
        name: first.campaignName,
        goal: first.goal,
        dataSource: first.dataSource,
        totals: summarize(current, membership.reportingCurrency, missingFx),
        previousTotals: summarize(
          previous,
          membership.reportingCurrency,
          missingFx,
        ),
      };
    });

    const goalGroups = groupBy(
      [...currentRows, ...previousRows],
      (row) => `${row.dataSource}:${row.goal}`,
    );
    const goals = Array.from(goalGroups.values(), (records) => ({
      goal: records[0].goal,
      dataSource: records[0].dataSource,
      totals: summarize(
        between(records, period),
        membership.reportingCurrency,
        missingFx,
      ),
      previousTotals: summarize(
        between(records, previousPeriod),
        membership.reportingCurrency,
        missingFx,
      ),
    }));

    const accounts = accountOptions
      .filter(
        (account) =>
          query.platform === 'ALL' || account.platform === query.platform,
      )
      .filter((account) => !query.accountId || account.id === query.accountId)
      .map((account) => ({
        id: account.id,
        platform: account.platform,
        name: account.name,
        currency: account.currency,
        dataSource: account.dataSource,
      }));

    const liveInScope =
      (query.platform === 'ALL' || query.platform === 'META') &&
      !selectedMockAccount;
    const scopedLive = liveInScope
      ? loaded.records.filter(
          (record) =>
            (!query.accountId || record.accountId === query.accountId) &&
            (query.goal === 'ALL' || record.goal === query.goal),
        )
      : [];
    const latestSyncAt = liveInScope
      ? (liveAccounts
          .map((account) => account.lastMetricsSyncAt)
          .filter((date): date is Date => date !== null)
          .sort((a, b) => b.getTime() - a.getTime())[0] ?? null)
      : null;
    const dataThrough =
      scopedLive
        .map((record) => record.date)
        .sort()
        .at(-1) ?? null;
    const missingFxCurrencies = [...missingFx].sort();
    const partial =
      missingFxCurrencies.length > 0 ||
      (liveInScope &&
        (liveAccounts.length === 0 ||
          liveAccounts.some(
            (account) =>
              account.status === 'REAUTH_REQUIRED' ||
              account.lastMetricsSyncAt === null,
          )));

    return {
      period,
      previousPeriod,
      currency: {
        code: membership.reportingCurrency,
        source: 'WORKSPACE_SETTING',
        fxRateSource: 'TEST_FIXTURE',
      },
      totals,
      previousTotals,
      days,
      platforms,
      accounts,
      campaigns,
      goals,
      freshness: {
        dataThrough,
        latestSyncAt: latestSyncAt?.toISOString() ?? null,
        partial,
        missingFxCurrencies,
      },
      coverage: {
        live: liveInScope && liveAccounts.length ? ['META'] : [],
        mock: selectedMockAccount
          ? [selectedMockAccount.platform]
          : query.platform === 'ALL'
            ? ['GOOGLE', 'TIKTOK', 'SNAPCHAT']
            : query.platform === 'META'
              ? []
              : [query.platform],
        unavailable: [],
      },
    };
  }
}

function summarize(
  rows: AdsAnalyticsDailyRecord[],
  currency: string,
  missingFx: Set<string>,
): AdsAnalyticsTotals {
  const spend = sumMoney(rows, 'spend', currency, missingFx);
  const reportedPurchaseValue = sumMoney(
    rows,
    'reportedPurchaseValue',
    currency,
    missingFx,
  );
  const impressions = sumCounts(rows.map((row) => row.impressions));
  const reach = rows.length === 1 ? rows[0].reach : null;
  const definitions = [
    ...new Set(
      rows
        .map((row) => row.clickDefinition)
        .filter((value): value is NonNullable<typeof value> => value !== null),
    ),
  ].sort();
  const clicks =
    definitions.length === 1 ? sumCounts(rows.map((row) => row.clicks)) : null;
  const ctr =
    clicks !== null && impressions !== null && BigInt(impressions) > 0n
      ? ratio(clicks, impressions, 100)
      : null;
  const purchaseValueRoas =
    spend.amount !== null &&
    reportedPurchaseValue.amount !== null &&
    BigInt(decimalUnits(spend.amount)) > 0n
      ? ratio(reportedPurchaseValue.amount, spend.amount, 1)
      : null;
  const sources = new Set(rows.map((row) => row.dataSource));
  return {
    spend,
    impressions,
    reach,
    frequency: rows.length === 1 ? rows[0].frequency : null,
    clicks,
    clickDefinitions: definitions,
    ctr,
    reportedPurchases: sumCounts(rows.map((row) => row.reportedPurchases)),
    reportedPurchaseValue,
    reportedPurchaseValueRoas: purchaseValueRoas,
    reportedLeads: sumCounts(rows.map((row) => row.reportedLeads)),
    reportedAppInstalls: sumCounts(rows.map((row) => row.reportedAppInstalls)),
    providerReportedPurchaseRoas: weightedProviderRoas(rows, currency),
    campaignCount: new Set(
      rows.map((row) => `${row.platform}:${row.accountId}:${row.campaignId}`),
    ).size,
    dataSource:
      sources.size === 0
        ? 'NONE'
        : sources.size > 1
          ? 'MIXED'
          : [...sources][0],
  };
}

function weightedProviderRoas(
  rows: AdsAnalyticsDailyRecord[],
  reportingCurrency: string,
): string | null {
  let weightedRoasSum = 0n;
  let spendSum = 0n;
  for (const row of rows) {
    if (
      row.spend === null ||
      row.providerReportedPurchaseRoas === null ||
      row.currency === null
    )
      continue;
    const convertedSpend = convertFixtureAmount(
      row.spend,
      row.currency,
      reportingCurrency,
      row.date,
    );
    if (!convertedSpend) continue;
    const spendUnits = BigInt(decimalUnits(convertedSpend.amount));
    const roasUnits = BigInt(decimalUnits(row.providerReportedPurchaseRoas));
    weightedRoasSum += spendUnits * roasUnits;
    spendSum += spendUnits;
  }
  if (spendSum === 0n) return null;
  const scaled = (weightedRoasSum + spendSum / 2n) / spendSum;
  const output = scaled.toString().padStart(5, '0');
  return `${output.slice(0, -4)}.${output.slice(-4)}`;
}

function sumMoney(
  rows: AdsAnalyticsDailyRecord[],
  property: 'spend' | 'reportedPurchaseValue',
  reportingCurrency: string,
  missingFx: Set<string>,
): ConvertedMoney {
  const converted: string[] = [];
  const nativeAmounts: string[] = [];
  const nativeCurrencies = new Set<string>();
  const dates = new Set<string>();
  for (const row of rows) {
    const value = row[property];
    if (value === null) continue;
    const nativeCurrency = row.currency?.toUpperCase();
    if (!nativeCurrency) {
      missingFx.add('UNKNOWN');
      continue;
    }
    const conversion = convertFixtureAmount(
      value,
      nativeCurrency,
      reportingCurrency,
      row.date,
    );
    if (!conversion) {
      missingFx.add(nativeCurrency);
      continue;
    }
    converted.push(conversion.amount);
    nativeAmounts.push(value);
    nativeCurrencies.add(nativeCurrency);
    dates.add(row.date);
  }
  if (!converted.length) return emptyMoney(reportingCurrency);
  const soleNativeCurrency =
    nativeCurrencies.size === 1 ? [...nativeCurrencies][0] : null;
  const rate =
    soleNativeCurrency && dates.size === 1
      ? getFixtureFxRate(soleNativeCurrency, reportingCurrency, [...dates][0])
      : null;
  return {
    amount: addDecimalAmounts(converted),
    currency: reportingCurrency,
    nativeAmount: soleNativeCurrency ? addDecimalAmounts(nativeAmounts) : null,
    nativeCurrency: soleNativeCurrency,
    fxRate: rate?.rate ?? null,
    fxRateSource: 'TEST_FIXTURE',
    fxRateDate: rate?.effectiveDate ?? null,
  };
}

function emptyMoney(currency: string): ConvertedMoney {
  return {
    amount: null,
    currency,
    nativeAmount: null,
    nativeCurrency: null,
    fxRate: null,
    fxRateSource: null,
    fxRateDate: null,
  };
}

function sumCounts(values: Array<string | null>): string | null {
  if (
    !values.length ||
    values.some((value) => value === null || !/^\d+$/.test(value))
  )
    return null;
  const present = values.filter(
    (value): value is string => value !== null && /^\d+$/.test(value),
  );
  return present.length
    ? present.reduce((total, value) => total + BigInt(value), 0n).toString()
    : null;
}

function ratio(
  numerator: string,
  denominator: string,
  multiplier: number,
): string {
  const numeratorUnits = BigInt(decimalUnits(numerator));
  const denominatorUnits = BigInt(decimalUnits(denominator));
  const precision = 10_000n;
  const scaledNumerator = numeratorUnits * BigInt(multiplier) * precision;
  const rounded = (scaledNumerator + denominatorUnits / 2n) / denominatorUnits;
  const output = rounded.toString().padStart(5, '0');
  return `${output.slice(0, -4)}.${output.slice(-4)}`;
}

function decimalUnits(value: string): string {
  const [whole, fraction = ''] = value.split('.');
  return `${whole}${fraction.padEnd(4, '0').slice(0, 4)}`;
}

function between(
  rows: AdsAnalyticsDailyRecord[],
  period: AdsAnalyticsPeriod,
): AdsAnalyticsDailyRecord[] {
  return rows.filter((row) => row.date >= period.from && row.date <= period.to);
}

function previousPeriodFor(period: AdsAnalyticsPeriod): AdsAnalyticsPeriod {
  const length =
    (Date.parse(`${period.to}T00:00:00.000Z`) -
      Date.parse(`${period.from}T00:00:00.000Z`)) /
      86_400_000 +
    1;
  const previousTo = addDays(period.from, -1);
  return { from: addDays(period.from, -length), to: previousTo };
}

function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let cursor = from; cursor <= to; cursor = addDays(cursor, 1))
    dates.push(cursor);
  return dates;
}

function addDays(date: string, days: number): string {
  const timestamp = Date.parse(`${date}T00:00:00.000Z`) + days * 86_400_000;
  return new Date(timestamp).toISOString().slice(0, 10);
}

function groupBy<T, K>(values: T[], keyFor: (value: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const value of values) {
    const key = keyFor(value);
    const existing = groups.get(key);
    if (existing) existing.push(value);
    else groups.set(key, [value]);
  }
  return groups;
}
