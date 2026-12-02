# Ads Overview API Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace frontend-synthetic `/ads` report values with authenticated `GET /analytics/ads` data, while showing backend mock platforms as mock and unavailable data as unavailable.

**Architecture:** Add an RTK Query endpoint and typed API contract, then render response fields directly through a small pure view adapter and API-native formatting. Refactor existing charts/tables to use API-provided totals, daily values, campaigns, goals, provenance, freshness, and coverage; remove runtime fixture use and preserve explicit unavailable UI for source/audience data.

**Tech Stack:** Next.js App Router, React, TypeScript, RTK Query, next-intl, Vitest/Node tests, NestJS API and Prisma for live test-account verification.

---

### Task 1: Add shared analytics response types and RTK Query endpoint

**Files:**
- Create: `packages/types/src/ads-analytics.ts`
- Modify: `packages/types/src/index.ts`
- Create: `apps/web/src/services/analyticsApi.ts`
- Create: `apps/web/src/services/ads-analytics-query.ts`
- Create: `apps/web/src/services/ads-analytics-query.test.mjs`
- Modify: `apps/api/src/features/analytics/ads-analytics.types.ts`
- Reference: `apps/api/src/features/analytics/ads-analytics.types.ts`
- Reference: `apps/web/src/services/baseApi.ts`

- [ ] **Step 1: Define response and query types**

Add `AdsPlatform`, `AdsGoal`, `AdsDataSource`, `AdsAnalyticsQuery`, `AdsClickDefinition`, `ConvertedMoney`, `AdsAnalyticsTotals`, and `AdsAnalyticsResponse` to the shared `@tarmeez/types` package and export them from its index. Keep monetary API values as decimal strings and nullable fields as nullable; do not convert unavailable data into `0` in the type layer. Refactor the API's response types to use these shared transport types while retaining its repository-only daily record type locally.

The response types include `period`, `previousPeriod`, workspace `currency`, `totals`, `previousTotals`, daily totals, platform/account/campaign/goal records, `freshness`, and `coverage`.

- [ ] **Step 2: Test query parameter serialization**

Add a pure `buildAdsAnalyticsQueryString(query)` helper. Test that it emits `from`, `to`, `platform`, and `goal`, includes `accountId` when present, and omits it when undefined.

- [ ] **Step 3: Add `getAdsAnalytics` to the shared RTK Query API**

Inject an endpoint into `baseApi` with argument `AdsAnalyticsQuery`. Use the tested helper to serialize parameters. Transform the standard API envelope to `AdsAnalyticsResponse`. Export `useGetAdsAnalyticsQuery`.

- [ ] **Step 4: Run shared type and web typechecks**

Run from repository root: `pnpm --filter @tarmeez/types build`. Then run from `apps/web`: `npm run typecheck`.

Expected: typecheck passes with the new endpoint and response types.

### Task 2: Build a pure adapter for API response presentation

**Files:**
- Create: `apps/web/src/components/features/ads/ads-analytics-view.ts`
- Create: `apps/web/src/components/features/ads/ads-analytics-view.test.mjs`
- Reference: `@tarmeez/types` analytics response types

- [ ] **Step 1: Write failing tests using an API-shaped response fixture**

Test a response fixture containing one live Meta account, one backend mock account, campaigns for sales/leads/traffic/engagement/app promotion, daily totals, null metrics, and freshness/coverage. Assert the adapter preserves decimal amounts as major units, preserves `LIVE`/`MOCK`, uses API current/previous periods, maps all supported goals, and leaves null metrics unavailable. Include separate assertions that source and audience records are absent/unavailable rather than synthesized.

- [ ] **Step 2: Run adapter tests and verify the expected missing-module failure**

Run from `apps/web`: `node --experimental-strip-types --test src/components/features/ads/ads-analytics-view.test.mjs`.

Expected: FAIL because `ads-analytics-view.ts` does not exist.

- [ ] **Step 3: Implement the adapter and safe API-value helpers**

Implement a pure adapter that organizes the response for report components without recomputing server aggregates. Add safe numeric conversion for chart-only major-unit amounts: return `null` for null, empty, or non-finite strings. Retain the original API strings and response provenance for formatting and labels. Provide a goal-result accessor mapping `SALES` to reported purchases, `LEADS` to reported leads, `TRAFFIC` to clicks, `AWARENESS` to impressions, and `APP_PROMOTION` to reported app installs; `ENGAGEMENT` remains unavailable until the API exposes an engagement total.

- [ ] **Step 4: Run adapter tests and confirm they pass**

Run from `apps/web`: `node --experimental-strip-types --test src/components/features/ads/ads-analytics-view.test.mjs`.

Expected: the adapter preserves response values and provenance, and missing metrics remain null/unavailable.

### Task 3: Refactor report components to render API data

**Files:**
- Modify: `apps/web/src/components/features/ads/AdsPage.tsx`
- Modify: `apps/web/src/components/features/ads/ProgressPanel.tsx`
- Modify: `apps/web/src/components/features/ads/PlatformRoasPanel.tsx`
- Modify: `apps/web/src/components/features/ads/ReportedResultsPanel.tsx`
- Modify: `apps/web/src/components/features/ads/overview-format.ts`
- Create if needed: `apps/web/src/components/features/ads/AdsAnalyticsStates.tsx`

- [ ] **Step 1: Replace local demo report state with query-driven filters**

Remove imports of `demoReport` and `buildOverview` from `AdsPage`. Use `useGetAdsAnalyticsQuery` with an inclusive UTC range for 7 or 30 days, `ALL` platform/goal defaults, and the selected internal account ID. Send uppercase platform and canonical-goal filters. Filter changes must refetch via RTK Query; do not filter or re-aggregate already-filtered response records on the client.

- [ ] **Step 2: Render API headline totals and campaign rows**

Use `response.totals` and `response.previousTotals` for summary cards; `response.campaigns` for the table and result deltas; and API `accounts` for account filter options. Convert money strings with currency-aware major-unit formatting (never the previous minor-unit formatter). Sort campaigns using safely parsed spend values. Display null metrics as unavailable, not zero.

- [ ] **Step 3: Render API daily spend and platform breakdowns**

Refactor `ProgressPanel` to graph the API's `days[].totals.spend.amount` as the selected headline series, not fabricated per-platform daily series. Refactor `PlatformRoasPanel` to render API `platforms[]` totals and ROAS fields, keeping `providerReportedPurchaseRoas` separate from `reportedPurchaseValueRoas`. Show `LIVE` or `MOCK` provenance on every platform breakdown; backend mock values remain separate from live headline totals.

- [ ] **Step 4: Replace static source/audience values with unavailable states**

Keep the existing source and audience tabs, but replace their content with localized unavailable states. Do not import `AudienceOverview`, `demoReport.sources`, or `demoReport.audience` in the live `/ads` path. The results view uses API goal data and the goal-result accessor; engagement results remain unavailable where the API has no metric.

- [ ] **Step 5: Add loading, error, empty, and partial states**

Show a skeleton for initial loading. On query error, show a localized error with a retry action calling `refetch`. If there are no campaigns or the headline source is `NONE`, show an empty state linking to Connections. When cached data is being refetched, keep the previous report visible with an updating indicator. Render the API partial/freshness status, data-through date, latest sync time, and coverage; do not drop available metrics just because coverage is partial.

- [ ] **Step 6: Run web typecheck and focused adapter tests**

Run from `apps/web`: `npm run typecheck` and `node --experimental-strip-types --test src/components/features/ads/ads-analytics-view.test.mjs`.

Expected: API-native report components typecheck and adapter tests pass.

### Task 4: Remove obsolete synthetic runtime report code

**Files:**
- Delete if no remaining imports: `apps/web/src/components/features/ads/overview-fixture.ts`
- Delete if no remaining imports: `apps/web/src/components/features/ads/overview-report.ts`
- Delete if superseded: `apps/web/src/components/features/ads/overview-report.test.mjs`
- Modify as needed: `apps/web/src/components/features/ads/AudienceOverview.tsx`
- Modify as needed: `apps/web/src/components/features/ads/platform-palette.ts`

- [ ] **Step 1: Search all imports before deleting old report modules**

Run from repository root: `git grep -n -E 'overview-fixture|overview-report|demoReport|buildOverview' -- apps/web/src`.

Expected: only `/ads` legacy components/tests reference the static report. If another active route imports one of these files, keep its required helper isolated and remove only the fixture data/runtime dependency.

- [ ] **Step 2: Remove fixture files and stale imports**

Delete the static fixture and old report builder/test only after all runtime consumers have moved to the API adapter. Keep shared formatting helpers still used by `ConnectedCampaigns` or other active components.

- [ ] **Step 3: Verify there is no static report data in the live Ads route**

Run: `git grep -n -E 'demoReport|overview-fixture' -- apps/web/src/components/features/ads apps/web/src/app`.

Expected: no live `/ads` runtime imports of `demoReport` or `overview-fixture`.

### Task 5: Add localized API provenance and unavailable copy

**Files:**
- Modify: `apps/web/src/i18n/messages/en/ads.json`
- Modify: `apps/web/src/i18n/messages/ar/ads.json`
- Modify: `apps/web/src/components/features/ads/AdsPage.tsx`
- Modify: `apps/web/src/components/features/ads/ProgressPanel.tsx`
- Modify: `apps/web/src/components/features/ads/PlatformRoasPanel.tsx`
- Modify: `apps/web/src/components/features/ads/ReportedResultsPanel.tsx`

- [ ] **Step 1: Add English and Arabic labels**

Replace demo-only badges/notes with translations for live data, mock data, loading, retry, no connected data, no campaigns, report updating, partial coverage, data-through, latest sync, unavailable metric, unavailable sources, unavailable audience, app promotion, and engagement. Keep provider-sourced campaign/account names unchanged.

- [ ] **Step 2: Run catalog parity checks**

Run from repository root: `node --experimental-strip-types --test apps/web/src/i18n/catalog-parity.test.mjs`. Then run `npm run typecheck` from `apps/web`.

Expected: English and Arabic Ads catalogs have matching keys and all translation calls typecheck.

### Task 6: Verify test-account and analytics API against configured database

**Files:**
- No code changes unless an integration defect is found.
- Inspect: `apps/api/prisma/migrations/20261130010000_meta_test_account_metric_extensions/migration.sql`
- Inspect: existing test-account generator and sync processor implementation.

- [ ] **Step 1: Check migration/database availability without printing credentials**

Run from `apps/api`: `pnpm prisma migrate status`.

Expected: migrations are applied. If database connection is unavailable or the migration is pending, record the exact limitation and do not claim live verification.

- [ ] **Step 2: Generate or retrieve the authenticated test account**

The configured database currently contains legacy test-account metrics from the earlier fixed generator. Update the generator to detect `metaRaw.account_id` values that do not match the marked test account's external ID, then atomically replace only that test account's metrics with a new randomized 30-day seed. Once all persisted test rows use the matching account ID, repeated Generate calls must preserve history. Add repository tests for legacy detection, account-scoped replacement/reseed, and repeat-generation idempotence.

Use an authenticated owner session to call `POST /connections/ads/meta-test-account`. Verify via API/DB query output that the account is marked test, has six campaigns, and has sparse daily metrics covering the latest 30 local dates. Confirm representative raw rows have MAD, the matching account ID, a campaign ID/objective, Meta-shaped action arrays, and no ad/adset identifiers.

- [ ] **Step 3: Exercise manual test-account sync and analytics response**

Call the existing manual sync route for the test account; wait for the sync run to complete; inspect stored metrics to confirm only the Casablanca current date was reconciled and the campaign/date uniqueness constraint holds. Call `GET /analytics/ads` for a range including the seed period; verify the test account and campaigns are returned with expected MAD-converted totals and `META`/`LIVE` provenance.

- [ ] **Step 4: Report actual DB verification status**

If authenticated API access or database credentials are unavailable in the environment, retain unit/contract tests and explicitly report that live database verification could not run.

### Task 7: Final verification

**Files:**
- No additional files.

- [ ] **Step 1: Run Ads frontend tests**

Run from `apps/web`: `node --experimental-strip-types --test src/components/features/ads/*.test.mjs`.

Expected: all active Ads adapter tests pass; no test depends on synthetic report data to represent live Meta.

- [ ] **Step 2: Run frontend quality checks**

Run from repository root: `node --experimental-strip-types --test apps/web/src/i18n/catalog-parity.test.mjs`. Then run from `apps/web`: `npm run typecheck`, `npm run lint`, and `npm run build`.

Expected: all frontend checks pass.

- [ ] **Step 3: Run relevant backend contract checks**

Run from `apps/api`: `npm test -- src/features/ads src/features/analytics`, `npm run typecheck`, and `npm run lint`.

Expected: all Ads and Analytics tests pass; unrelated full-suite failures, if any, are reported separately.

- [ ] **Step 4: Check final diff whitespace and fixture references**

Run from repository root: `git diff --check` and `! git grep -n -E 'demoReport|overview-fixture' -- apps/web/src/components/features/ads apps/web/src/app`.

Expected: no whitespace errors and no static report source in the live Ads route.
