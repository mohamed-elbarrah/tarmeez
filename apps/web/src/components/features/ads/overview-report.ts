export const platforms = ["Meta", "Google", "TikTok", "Snapchat"] as const;
export const goals = ["Sales", "Leads", "Traffic", "Awareness"] as const;
export type Platform = (typeof platforms)[number];
export type Goal = (typeof goals)[number];
export type Scope = { days: 7 | 30; platform: Platform | "all"; accountId: string; goal: Goal | "all" };
export type Account = { id: string; platform: Platform; name: string; timeZone: string };
export type Campaign = { id: string; accountId: string; name: string; goal: Goal; providerObjective: string };
type Metric = "spendMinor" | "impressions" | "clicks" | "reportedPurchases" | "reportedPurchaseValueMinor" | "leadFormSubmissions";
type Metrics = Record<Metric, number | null>;
type Period = { from: string; to: string };
type ClickBasis = "adClick" | "outboundClick" | "destinationClick" | "swipe";
export type DailyReport = Metrics & { campaignId: string; date: string; currency: string | null; clickBasis: ClickBasis | null; reportedRoas?: number | null };
export type SourceReport = { source: string; platform: Platform; accountId: string; goal: Goal; period: 7 | 30; value: number; previousValue: number; metric: "sessions" | "leads" | "purchases" | "impressions" };
export type AudienceReport = { dimension: "age" | "gender" | "device" | "region"; label: string; platform: Platform; accountId: string; goal: Goal; period: 7 | 30; value: number; metric: "visitors" | "leads" | "customers" };

export type AdsReport = {
  through: string;
  accounts: readonly Account[];
  campaigns: readonly Campaign[];
  daily: readonly DailyReport[];
  sources: readonly SourceReport[];
  audience: readonly AudienceReport[];
  // Provider percentage points for an exact whole-account period. Never rolled up.
  rates: readonly (Period & { metric: "allClickCtr"; accountId: string; value: number })[];
};

export function offsetDate(date: string, offset: number) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + offset);
  return result.toISOString().slice(0, 10);
}

const dateRange = (end: string, count: number) => Array.from({ length: count }, (_, i) => offsetDate(end, i - count + 1));
type ReportSlot = DailyReport | undefined;

function summarizeRoas(rows: readonly ReportSlot[]) {
  let spendMinor = 0;
  let revenueMinor = 0;
  let coveredSlots = 0;
  let currency: string | null = null;
  for (const row of rows) {
    if (!row?.currency || row.spendMinor == null || !Number.isFinite(row.spendMinor) || row.spendMinor < 0) continue;
    // A ratio is only usable with the spend from the same campaign and day.
    const revenue = row.reportedPurchaseValueMinor ?? (row.reportedRoas != null && row.spendMinor > 0 ? row.reportedRoas * row.spendMinor : null);
    if (revenue == null || !Number.isFinite(revenue) || revenue < 0) continue;
    if (currency && currency !== row.currency) return null;
    currency = row.currency;
    spendMinor += row.spendMinor;
    revenueMinor += revenue;
    coveredSlots++;
  }
  return currency && spendMinor > 0 ? { ratio: revenueMinor / spendMinor, revenueMinor, spendMinor, currency, coveredSlots } : null;
}

function sum(rows: readonly ReportSlot[], metric: Metric) {
  if (!rows.length) return null;
  let total = 0;
  for (const row of rows) {
    const value = row?.[metric];
    if (value == null) return null;
    total += value;
  }
  return total;
}

function summarize(rows: readonly ReportSlot[], sales: boolean) {
  const currencies = new Set(rows.flatMap((row) => row?.currency ? [row.currency] : []));
  const currency = currencies.size === 1 && rows.every((row) => row?.currency) ? [...currencies][0] : null;
  const clickBasis = rows[0]?.clickBasis ?? null;
  const comparableClicks = clickBasis && rows.every((row) => row?.clickBasis === clickBasis);
  return {
    currency,
    spendMinor: currency ? sum(rows, "spendMinor") : null,
    impressions: sum(rows, "impressions"),
    clickBasis: comparableClicks ? clickBasis : null,
    clicks: comparableClicks ? sum(rows, "clicks") : null,
    reportedPurchases: sales ? sum(rows, "reportedPurchases") : null,
    reportedPurchaseValueMinor: sales && currency ? sum(rows, "reportedPurchaseValueMinor") : null,
    leadFormSubmissions: sum(rows, "leadFormSubmissions"),
  };
}

type Totals = ReturnType<typeof summarize>;
type ResultMetric = { label: string; value: number; covered: number; currency?: string };

export function campaignResult({ campaign, account, totals, previous }: { campaign: Campaign; account: Account; totals: Totals; previous: Totals }) {
  switch (campaign.goal) {
    case "Sales": return { value: totals.reportedPurchases, before: previous.reportedPurchases, label: "Meta-reported purchases" };
    case "Leads": return { value: totals.leadFormSubmissions, before: previous.leadFormSubmissions, label: `${account.platform} lead form submissions` };
    case "Traffic": return { value: totals.clicks, before: totals.clickBasis === previous.clickBasis ? previous.clicks : null, label: `${account.platform} ${clickLabel(totals.clickBasis).toLowerCase()}` };
    case "Awareness": return { value: totals.impressions, before: previous.impressions, label: "Impressions" };
  }
}

const audienceDimensions = ["age", "gender", "device", "region"] as const;

function groupAudience(rows: readonly AudienceReport[], accounts: ReadonlyMap<string, Account>) {
  // A shared metric name does not establish that people are unique across scopes.
  const groups = new Map<string, AudienceReport[]>();
  for (const row of rows) {
    const id = JSON.stringify([row.platform, row.accountId, row.goal, row.metric]);
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }

  return Array.from(groups, ([id, rows]) => {
    const { platform, accountId, goal, metric } = rows[0];
    const breakdowns = audienceDimensions.map((dimension) => {
      const counts = new Map<string, number>();
      for (const row of rows) {
        if (row.dimension === dimension) counts.set(row.label, (counts.get(row.label) ?? 0) + row.value);
      }
      const items = Array.from(counts, ([label, value]) => ({ label, value }));
      const total = items.length ? items.reduce((sum, item) => sum + item.value, 0) : null;
      return { dimension, total, items };
    });
    return { id, platform, accountId, accountName: accounts.get(accountId)?.name ?? accountId, goal, metric, breakdowns };
  });
}

export function buildOverview(report: AdsReport, scope: Scope) {
  const accounts = report.accounts.filter((account) => (scope.platform === "all" || account.platform === scope.platform)
    && (scope.accountId === "all" || account.id === scope.accountId));
  const accountMap = new Map(accounts.map((account) => [account.id, account]));
  const campaigns = report.campaigns.flatMap((campaign) => {
    const account = accountMap.get(campaign.accountId);
    return account && (scope.goal === "all" || campaign.goal === scope.goal) ? [{ campaign, account }] : [];
  });
  const dates = dateRange(report.through, scope.days);
  const priorDates = dateRange(offsetDate(dates[0], -1), scope.days);
  const period = { from: dates[0], to: report.through };
  const previousPeriod = { from: priorDates[0], to: priorDates.at(-1)! };
  const index = new Map(report.daily.map((row) => [`${row.campaignId}:${row.date}`, row]));
  const forDates = (items: typeof campaigns, dates: string[]) => items.flatMap(({ campaign }) => dates.map((date) => index.get(`${campaign.id}:${date}`)));
  // The current adapter exposes one documented result family: Meta purchase actions.
  const sales = (items: typeof campaigns) => items.length > 0 && items.every(({ account, campaign }) => account.platform === "Meta" && campaign.goal === "Sales");
  const totals = summarize(forDates(campaigns, dates), sales(campaigns));
  const pickRate = (range: Period) => scope.goal === "all" && scope.accountId !== "all" && accounts.length === 1
    ? report.rates.find((rate) => rate.metric === "allClickCtr" && rate.accountId === scope.accountId && rate.from === range.from && rate.to === range.to)?.value ?? null
    : null;
  const campaignRows = campaigns.map((item) => ({ ...item,
    totals: summarize(forDates([item], dates), sales([item])),
    previous: summarize(forDates([item], priorDates), sales([item])),
  }));

  const goalResults = goals.flatMap((goal) => {
    const rows = campaignRows.filter(({ campaign }) => campaign.goal === goal);
    if (!rows.length) return [];
    const grouped = new Map<string, ResultMetric>();
    const add = (label: string, value: number, currency?: string) => {
      const key = `${label}:${currency ?? "count"}`;
      const existing = grouped.get(key);
      if (existing) { existing.value += value; existing.covered++; }
      else grouped.set(key, { label, value, covered: 1, currency });
    };
    for (const row of rows) {
      const result = campaignResult(row);
      if (result.value != null) add(result.label, result.value);
      if (goal === "Sales" && row.totals.reportedPurchaseValueMinor != null && row.totals.currency) {
        add("Meta-reported purchase value", row.totals.reportedPurchaseValueMinor, row.totals.currency);
      }
    }
    return [{ goal, campaignCount: rows.length, metrics: [...grouped.values()] }];
  });

  const sourceRows = report.sources.filter((source) => source.period === scope.days
    && (scope.platform === "all" || source.platform === scope.platform)
    && (scope.accountId === "all" || source.accountId === scope.accountId)
    && (scope.goal === "all" || source.goal === scope.goal));
  const outcomeFor = (goal: Goal) => goal === "Sales" ? "purchases" : goal === "Leads" ? "leads" : goal === "Traffic" ? "sessions" : null;
  const unifiedGoals = goals.flatMap((goal) => {
    const metric = outcomeFor(goal);
    const rows = metric ? sourceRows.filter((source) => source.metric === metric) : [];
    if (metric && rows.length) {
      const byPlatform = platforms.flatMap((platform) => {
        const value = rows.filter((source) => source.platform === platform).reduce((sum, source) => sum + source.value, 0);
        return value ? [{ platform, value }] : [];
      });
      return [{ goal, label: metric === "sessions" ? "Tracked sessions" : metric === "leads" ? "Tracked leads" : "Tracked purchases", metric, value: rows.reduce((sum, source) => sum + source.value, 0), previous: rows.reduce((sum, source) => sum + source.previousValue, 0), platforms: byPlatform }];
    }
    const rowsForGoal = campaignRows.filter(({ campaign }) => campaign.goal === goal);
    if (!rowsForGoal.length) return [];
    const current = rowsForGoal.reduce((sum, row) => sum + (row.totals.impressions ?? 0), 0);
    const prior = rowsForGoal.reduce((sum, row) => sum + (row.previous.impressions ?? 0), 0);
    return [{ goal, label: "Impressions", metric: "impressions", value: current, previous: prior, platforms: platforms.flatMap((platform) => {
      const value = rowsForGoal.filter(({ account }) => account.platform === platform).reduce((sum, row) => sum + (row.totals.impressions ?? 0), 0);
      return value ? [{ platform, value }] : [];
    }) }];
  });

  const audience = report.audience.filter((item) => item.period === scope.days && accountMap.get(item.accountId)?.platform === item.platform
    && (scope.goal === "all" || item.goal === scope.goal));

  return {
    period, previousPeriod, totals, ctr: pickRate(period),
    days: dates.map((date) => ({ date, totals: summarize(forDates(campaigns, [date]), sales(campaigns)) })),
    campaigns: campaignRows,
    sources: sourceRows,
    audience,
    audienceGroups: groupAudience(audience, accountMap),
    unifiedGoals,
    goalResults,
    platforms: platforms.flatMap((platform) => {
      const items = campaigns.filter(({ account }) => account.platform === platform);
      const rows = forDates(items, dates);
      const totals = summarize(rows, sales(items));
      return items.length ? [{ platform, campaignCount: items.length, totals, roas: summarizeRoas(rows),
        spendByDay: dates.map((date) => ({ date, spendMinor: totals.currency ? sum(forDates(items, [date]), "spendMinor") : null })),
      }] : [];
    }),
  };
}

export const clickLabel = (basis: ClickBasis | null) => basis === "outboundClick" ? "Outbound clicks" : basis === "destinationClick" ? "Destination clicks" : basis === "swipe" ? "Swipes" : "Clicks";

export type Overview = ReturnType<typeof buildOverview>;
