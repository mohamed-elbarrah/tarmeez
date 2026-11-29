import assert from "node:assert/strict";
import { test } from "node:test";
import { demoReport } from "./overview-fixture.ts";
import { buildOverview } from "./overview-report.ts";

const scope = { days: 30, platform: "all", accountId: "all", goal: "all" };

test("platform ROAS weights reported campaign returns by matching spend", () => {
  const daily = demoReport.daily.map((row) => {
    if (row.campaignId === "meta-sales") return { ...row, spendMinor: 100, reportedPurchaseValueMinor: 400 };
    if (row.campaignId === "meta-retargeting") return { ...row, spendMinor: 900, reportedPurchaseValueMinor: null, reportedRoas: 2 };
    return row;
  });
  const report = buildOverview({ ...demoReport, daily }, { ...scope, days: 7, platform: "Meta", accountId: "meta-retail", goal: "Sales" });
  assert.deepEqual(report.platforms[0].roas, { ratio: 2.2, revenueMinor: 15400, spendMinor: 7000, currency: "SAR", coveredSlots: 14 });
});

test("platform ROAS leaves unreported and mixed-currency returns unavailable but preserves a real zero", () => {
  const selected = { ...scope, platform: "Meta", goal: "Sales" };
  const missing = buildOverview(demoReport, { ...selected, goal: "Leads" });
  assert.equal(missing.platforms[0].roas, null);
  const zero = demoReport.daily.map((row) => row.campaignId === "meta-sales" ? { ...row, reportedPurchaseValueMinor: 0 }
    : row.campaignId === "meta-retargeting" ? { ...row, reportedPurchaseValueMinor: null } : row);
  const platform = buildOverview({ ...demoReport, daily: zero }, selected).platforms[0];
  assert.equal(platform.roas.ratio, 0);
  assert.ok(platform.roas.spendMinor < platform.totals.spendMinor);
  const mixed = demoReport.daily.map((row) => row.campaignId === "meta-retargeting" ? { ...row, currency: "USD" } : row);
  assert.equal(buildOverview({ ...demoReport, daily: mixed }, selected).platforms[0].roas, null);
});

test("all four demo platforms report ROAS and period changes the covered spend", () => {
  const monthly = buildOverview(demoReport, scope).platforms;
  const weekly = buildOverview(demoReport, { ...scope, days: 7 }).platforms;
  assert.equal(monthly.length, 4);
  for (const item of monthly) {
    assert.ok(item.roas.ratio > 0);
    assert.ok(weekly.find(({ platform }) => platform === item.platform).roas.spendMinor < item.roas.spendMinor);
  }
});

test("audience keeps reporting groups and populations separate", () => {
  const { audienceGroups } = buildOverview(demoReport, scope);
  const visitors = audienceGroups.filter(({ metric }) => metric === "visitors");
  assert.deepEqual(visitors.map(({ platform }) => platform).sort(), ["Google", "Meta"]);
  const meta = visitors.find(({ platform }) => platform === "Meta");
  assert.deepEqual(meta.breakdowns.map(({ dimension, total }) => [dimension, total]), [
    ["age", 1000], ["gender", 1000], ["device", 1000], ["region", 1000],
  ]);
  assert.ok(meta.breakdowns.find(({ dimension }) => dimension === "gender").items.some(({ label }) => label === "Unknown"));
});

test("weekly visitor charts cover the same group and missing lead breakdowns remain unavailable", () => {
  const { audienceGroups } = buildOverview(demoReport, { ...scope, days: 7, platform: "Meta", accountId: "meta-growth", goal: "Leads" });
  assert.ok(audienceGroups.every(({ platform, accountId, goal }) => platform === "Meta" && accountId === "meta-growth" && goal === "Leads"));
  const visitors = audienceGroups.find(({ metric }) => metric === "visitors");
  assert.deepEqual(visitors.breakdowns.map(({ total }) => total), [250, 250, 250, 250]);
  const monthly = buildOverview(demoReport, scope).audienceGroups.find(({ metric }) => metric === "leads");
  assert.equal(monthly.breakdowns.find(({ dimension }) => dimension === "age").total, null);
});

test("daily chart, campaign rows and platform spend reconcile for the same scope", () => {
  const overview = buildOverview(demoReport, scope);
  const sumSpend = (rows) => rows.reduce((sum, row) => sum + row.totals.spendMinor, 0);
  assert.ok(overview.totals.spendMinor > 0);
  for (const rows of [overview.days, overview.campaigns, overview.platforms]) {
    assert.equal(sumSpend(rows), overview.totals.spendMinor);
  }
});

test("date, account and goal selection change the actual report", () => {
  const overview = buildOverview(demoReport, { ...scope, days: 7, platform: "Meta", accountId: "meta-retail", goal: "Sales" });
  assert.equal(overview.days.length, 7);
  assert.equal(overview.period.from, "2026-05-24");
  assert.equal(overview.previousPeriod.to, "2026-05-23");
  assert.ok(overview.campaigns.length > 0);
  assert.ok(overview.campaigns.every(({ campaign }) => campaign.accountId === "meta-retail" && campaign.goal === "Sales"));
  assert.ok(overview.totals.reportedPurchases > 0);
  assert.equal(buildOverview(demoReport, { ...scope, goal: "Leads" }).totals.reportedPurchases, null);
});

test("uses a provider rate only for its exact account and date range", () => {
  const report = { ...demoReport, rates: [{ metric: "allClickCtr", accountId: "meta-retail", from: "2026-05-24", to: "2026-05-30", value: 3.17 }] };
  const selected = { ...scope, platform: "Meta", accountId: "meta-retail", days: 7 };
  assert.equal(buildOverview(report, selected).ctr, 3.17);
  for (const filter of [scope, { ...selected, goal: "Sales" }, { ...selected, days: 30 }]) {
    assert.equal(buildOverview(report, filter).ctr, null);
  }
});

test("missing day, missing result and mixed currency never appear as zero or blended spend", () => {
  const { daily, ...rest } = demoReport;
  const report = { ...rest, daily: daily.filter((row) => !(row.campaignId === "meta-sales" && row.date === "2026-05-30")) };
  assert.equal(buildOverview(report, { ...scope, goal: "Sales" }).totals.reportedPurchases, null);
  assert.equal(buildOverview(report, scope).totals.spendMinor, null);
  const zero = { ...demoReport, daily: daily.map((row) => ({ ...row, clicks: 0 })) };
  assert.equal(buildOverview(zero, { ...scope, platform: "Google" }).totals.clicks, 0);
  const mixed = { ...demoReport, daily: daily.map((row) => row.campaignId === "meta-sales" ? { ...row, currency: "USD" } : row) };
  assert.equal(buildOverview(mixed, scope).totals.spendMinor, null);
  assert.equal(buildOverview(mixed, scope).totals.currency, null);
});

test("noncomparable click definitions do not appear as an overview click total", () => {
  const mixed = { ...demoReport, daily: demoReport.daily.map((row) => row.campaignId === "meta-sales" ? { ...row, clickBasis: "destinationClick" } : row) };
  const overview = buildOverview(mixed, scope);
  assert.equal(overview.totals.clicks, null);
  assert.ok(overview.totals.impressions > 0);
});

test("source and audience insights follow the selected platform, account and goal", () => {
  const overview = buildOverview(demoReport, { ...scope, platform: "Meta", accountId: "meta-growth", goal: "Leads" });
  assert.ok(overview.sources.length > 0);
  assert.ok(overview.sources.every((source) => source.platform === "Meta" && source.accountId === "meta-growth" && source.goal === "Leads" && source.period === 30));
  assert.ok(overview.audience.length > 0);
  assert.ok(overview.audience.every((item) => item.platform === "Meta" && item.accountId === "meta-growth" && item.goal === "Leads" && item.period === 30));
});

test("all-platform goal results unify comparable outcomes and keep platform breakdowns", () => {
  const overview = buildOverview(demoReport, scope);
  const leads = overview.unifiedGoals.find(({ goal }) => goal === "Leads");
  assert.equal(leads.label, "Tracked leads");
  assert.equal(leads.value, overview.sources.filter(({ metric }) => metric === "leads").reduce((sum, source) => sum + source.value, 0));
  assert.ok(leads.platforms.length > 1);
  assert.ok(leads.platforms.every(({ value }) => value >= 0));
});

test("source and audience records follow the selected reporting period", () => {
  const weekly = buildOverview(demoReport, { ...scope, days: 7 });
  assert.ok(weekly.sources.every((source) => source.period === 7));
  assert.ok(weekly.audience.every((item) => item.period === 7));
  assert.notEqual(weekly.unifiedGoals.find(({ goal }) => goal === "Leads").value, buildOverview(demoReport, scope).unifiedGoals.find(({ goal }) => goal === "Leads").value);
});

test("spend series reflect the exact platform, goal and date filters", () => {
  const all = buildOverview(demoReport, scope);
  assert.deepEqual(all.platforms.map(({ platform }) => platform), ["Meta", "Google", "TikTok", "Snapchat"]);
  for (const row of all.platforms) {
    assert.equal(row.spendByDay.length, 30);
    assert.equal(row.spendByDay.reduce((sum, day) => sum + day.spendMinor, 0), row.totals.spendMinor);
    assert.deepEqual(row.spendByDay.map(({ date }) => date), all.days.map(({ date }) => date));
  }
  const filtered = buildOverview(demoReport, { ...scope, days: 7, platform: "Meta", accountId: "meta-retail", goal: "Sales" });
  assert.deepEqual(filtered.platforms.map(({ platform }) => platform), ["Meta"]);
  assert.equal(filtered.platforms[0].spendByDay.length, 7);
  assert.equal(filtered.platforms[0].totals.spendMinor, filtered.totals.spendMinor);
});

test("goal results show full awareness delivery and label partial or distinct source reporting", () => {
  const all = buildOverview(demoReport, scope);
  const awareness = buildOverview(demoReport, { ...scope, goal: "Awareness" });
  const result = all.goalResults.find(({ goal }) => goal === "Awareness");
  assert.equal(result.metrics[0].value, awareness.totals.impressions);
  assert.equal(result.metrics[0].covered, awareness.campaigns.length);
  const leads = all.goalResults.find(({ goal }) => goal === "Leads");
  assert.equal(leads.campaignCount, 2);
  assert.equal(leads.metrics[0].label, "Google lead form submissions");
  assert.equal(leads.metrics[0].covered, 1);
  assert.ok(leads.metrics[0].value > 0);
  const traffic = all.goalResults.find(({ goal }) => goal === "Traffic");
  assert.ok(traffic.metrics.some(({ label }) => label === "Snapchat swipes"));
  assert.ok(traffic.metrics.some(({ label }) => label === "Meta outbound clicks"));
  assert.equal(all.totals.clicks, null);
});
