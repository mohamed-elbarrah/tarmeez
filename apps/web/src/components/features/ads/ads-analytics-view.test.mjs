import assert from "node:assert/strict";
import { test } from "node:test";
import { createAdsAnalyticsView, goalResultValue } from "./ads-analytics-view.ts";

const money = (amount, currency = "USD") => ({ amount, currency, nativeAmount: amount, nativeCurrency: currency, fxRate: "1", fxRateSource: "TEST_FIXTURE", fxRateDate: "2026-11-30" });
const totals = (overrides = {}) => ({
  spend: money("100.25"),
  impressions: "1000",
  reach: null,
  frequency: null,
  clicks: "42",
  clickDefinitions: ["META_ALL_CLICKS"],
  ctr: "4.2",
  reportedPurchases: "3",
  reportedPurchaseValue: money("350.00"),
  reportedPurchaseValueRoas: "3.491272",
  reportedLeads: null,
  reportedAppInstalls: "39",
  providerReportedPurchaseRoas: "3.5",
  campaignCount: 1,
  dataSource: "LIVE",
  ...overrides,
});

const response = {
  period: { from: "2026-11-24", to: "2026-11-30" },
  previousPeriod: { from: "2026-11-17", to: "2026-11-23" },
  currency: { code: "USD", source: "WORKSPACE_SETTING", fxRateSource: "TEST_FIXTURE" },
  totals: totals(),
  previousTotals: totals({ spend: money("90.00"), reportedPurchases: "2" }),
  days: [
    { date: "2026-11-30", totals: totals() },
    { date: "2026-11-29", totals: totals({ spend: money(null), reportedPurchases: null }) },
  ],
  platforms: [
    { platform: "META", dataSource: "LIVE", totals: totals(), accounts: ["meta-account"] },
    { platform: "GOOGLE", dataSource: "MOCK", totals: totals({ dataSource: "MOCK" }), accounts: ["mock-google"] },
  ],
  accounts: [
    { id: "meta-account", platform: "META", name: "Test Meta", currency: "MAD", dataSource: "LIVE" },
    { id: "mock-google", platform: "GOOGLE", name: "Google demo account", currency: "USD", dataSource: "MOCK" },
  ],
  campaigns: [
    { id: "sales-1", accountId: "meta-account", accountName: "Test Meta", platform: "META", name: "Sales campaign", goal: "SALES", dataSource: "LIVE", totals: totals(), previousTotals: totals({ reportedPurchases: "2" }) },
    { id: "app-1", accountId: "meta-account", accountName: "Test Meta", platform: "META", name: "App campaign", goal: "APP_PROMOTION", dataSource: "LIVE", totals: totals(), previousTotals: totals() },
    { id: "engagement-1", accountId: "meta-account", accountName: "Test Meta", platform: "META", name: "Engagement campaign", goal: "ENGAGEMENT", dataSource: "LIVE", totals: totals({ reportedAppInstalls: null }), previousTotals: totals() },
  ],
  goals: [
    { goal: "SALES", dataSource: "LIVE", totals: totals(), previousTotals: totals({ reportedPurchases: "2" }) },
    { goal: "APP_PROMOTION", dataSource: "LIVE", totals: totals(), previousTotals: totals() },
  ],
  freshness: { dataThrough: "2026-11-30", latestSyncAt: "2026-11-30T14:00:00.000Z", partial: true, missingFxCurrencies: [] },
  coverage: { live: ["META"], mock: ["GOOGLE", "TIKTOK", "SNAPCHAT"], unavailable: [] },
};

test("adapts only API data, preserves provenance and major-unit money for charts", () => {
  const view = createAdsAnalyticsView(response);

  assert.equal(view.period.from, "2026-11-24");
  assert.equal(view.dailySpend[0].amount, 100.25);
  assert.equal(view.dailySpend[1].amount, null);
  assert.equal(view.platforms[0].dataSource, "LIVE");
  assert.equal(view.platforms[1].dataSource, "MOCK");
  assert.equal(view.platforms[0].providerRoas, "3.5");
  assert.equal(view.platforms[0].reportedValueRoas, "3.491272");
  assert.equal(view.campaigns[1].goal, "APP_PROMOTION");
  assert.equal(view.freshness.partial, true);
  assert.deepEqual(view.sourceBreakdown, { available: false, records: [] });
  assert.deepEqual(view.audienceBreakdown, { available: false, records: [] });
});

test("maps supported goal results and leaves unsupported or null values unavailable", () => {
  assert.equal(goalResultValue("SALES", totals()), "3");
  assert.equal(goalResultValue("LEADS", totals({ reportedLeads: "4" })), "4");
  assert.equal(goalResultValue("TRAFFIC", totals()), "42");
  assert.equal(goalResultValue("AWARENESS", totals()), "1000");
  assert.equal(goalResultValue("APP_PROMOTION", totals()), "39");
  assert.equal(goalResultValue("ENGAGEMENT", totals()), null);
  assert.equal(goalResultValue("LEADS", totals({ reportedLeads: null })), null);
});

test("does not turn invalid or missing API amounts into zero", () => {
  assert.equal(createAdsAnalyticsView({ ...response, days: [{ date: "2026-11-30", totals: totals({ spend: money("not-a-number") }) }] }).dailySpend[0].amount, null);
  assert.equal(createAdsAnalyticsView({ ...response, days: [{ date: "2026-11-30", totals: totals({ spend: money(null) }) }] }).dailySpend[0].amount, null);
});
