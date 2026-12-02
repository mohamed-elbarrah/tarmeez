import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAdsAnalyticsQueryString, createAdsAnalyticsQuery } from "./ads-analytics-query.ts";

test("creates inclusive 7-day and 30-day UTC periods", () => {
  const now = new Date("2026-11-30T23:59:00.000Z");
  assert.deepEqual(createAdsAnalyticsQuery({ days: 7, platform: "ALL", goal: "ALL", accountId: "ALL" }, now), {
    from: "2026-11-24", to: "2026-11-30", platform: "ALL", goal: "ALL",
  });
  assert.deepEqual(createAdsAnalyticsQuery({ days: 30, platform: "META", goal: "APP_PROMOTION", accountId: "account-1" }, now), {
    from: "2026-11-01", to: "2026-11-30", platform: "META", goal: "APP_PROMOTION", accountId: "account-1",
  });
});

test("serializes analytics filters and account ID", () => {
  assert.equal(
    buildAdsAnalyticsQueryString({ from: "2026-11-01", to: "2026-11-30", platform: "META", goal: "SALES", accountId: "account-1" }),
    "from=2026-11-01&to=2026-11-30&platform=META&goal=SALES&accountId=account-1",
  );
});

test("omits accountId when the all-accounts scope is selected", () => {
  assert.equal(
    buildAdsAnalyticsQueryString({ from: "2026-11-24", to: "2026-11-30", platform: "ALL", goal: "ALL" }),
    "from=2026-11-24&to=2026-11-30&platform=ALL&goal=ALL",
  );
});
