# Global Ads Analytics Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a merchant-scoped ads analytics endpoint backed by normalized Meta daily metrics, test-only mock platform data, and explicit currency conversion to a workspace reporting currency defaulting to USD.

**Architecture:** The analytics feature owns its controller, DTO, service, repository, normalizers, mock provider, and FX interface. Meta sync stores commonly queried metrics in typed columns while retaining raw provider JSON. The report service combines authorized live Meta records with deterministic mock records, converts money before aggregation, and returns provenance, coverage, and freshness without treating mock or Meta-attributed values as Tarmeez attribution.

**Tech Stack:** NestJS 12, Prisma 7/PostgreSQL, class-validator, Vitest, TypeScript.

---

## File Map

- `apps/api/prisma/schema.prisma`: merchant reporting currency and normalized daily metric columns.
- `apps/api/prisma/migrations/20261130000000_ads_analytics_foundation/migration.sql`: additive DB migration for those fields.
- `apps/api/src/features/ads/ads.repository.ts`: extract normalized Meta action and insight metrics during upsert.
- `apps/api/src/features/ads/meta.provider.ts`: request any missing Meta fields needed by normalization.
- `apps/api/src/features/analytics/analytics.controller.ts`: authenticated `GET /analytics/ads` endpoint.
- `apps/api/src/features/analytics/dto/ads-analytics-query.dto.ts`: validate period and optional platform/account/goal filters.
- `apps/api/src/features/analytics/analytics.repository.ts`: membership/account lookup and scoped daily metric retrieval.
- `apps/api/src/features/analytics/analytics.service.ts`: normalize, filter, aggregate, compare periods, compute coverage/freshness.
- `apps/api/src/features/analytics/ads-analytics.types.ts`: stable response, metric, and provider types.
- `apps/api/src/features/analytics/ads-goal.ts`: map provider objectives to canonical goals.
- `apps/api/src/features/analytics/ads-fx-rates.ts`: test FX fixture catalog and conversion lookup with explicit `TEST_FIXTURE` provenance.
- `apps/api/src/features/analytics/mock-ads.provider.ts`: deterministic date-derived Google/TikTok/Snapchat mock records.
- `apps/api/src/features/analytics/analytics.module.ts`: register controller/providers and Prisma dependency.
- `apps/api/src/features/merchants/dto/update-merchant-settings.dto.ts`, `merchants.controller.ts`, `merchants.service.ts`, and `merchants.repository.ts`: expose owner-only reporting-currency configuration through `PATCH /merchants/me/settings`.
- `packages/types/src/*`: update shared merchant profile contract if it includes merchant fields.
- `apps/api/src/features/analytics/*.spec.ts`: unit tests for conversion, mapping, aggregation, validation/controller delegation.
- `docs/superpowers/specs/2026-11-30-ads-analytics-backend-design.md`: approved scope and semantics.

## Task 1: Define Query Contract and Canonical Metric Types

**Files:**
- Create: `apps/api/src/features/analytics/dto/ads-analytics-query.dto.ts`
- Create: `apps/api/src/features/analytics/ads-analytics.types.ts`
- Create: `apps/api/src/features/analytics/ads-analytics-query.spec.ts`

- [ ] **Step 1: Write validation tests** for valid 7/30-day date ranges, optional platform/account/goal, invalid date strings, reversed ranges, and ranges over 90 days.
- [ ] **Step 2: Run the focused test and confirm it fails** because the DTO and validator do not exist.
- [ ] **Step 3: Implement DTO validation** with `IsDateString`, `IsOptional`, `IsIn`, `IsString`, and a custom class-level 90-day/range validator. Default platform and goal to `ALL`; keep account ID optional.
- [ ] **Step 4: Define response types** for canonical goals, live/mock source, metric availability, native/reporting money, FX provenance, period totals/breakdowns, coverage, and freshness. Money values use decimal strings to avoid binary floating-point financial serialization.
- [ ] **Step 5: Run the focused test** and verify valid inputs pass while invalid dates, reversed periods, and spans over 90 days fail.

## Task 2: Add Test FX Rates and Goal Mapping

**Files:**
- Create: `apps/api/src/features/analytics/ads-fx-rates.ts`
- Create: `apps/api/src/features/analytics/ads-fx-rates.spec.ts`
- Create: `apps/api/src/features/analytics/ads-goal.ts`
- Create: `apps/api/src/features/analytics/ads-goal.spec.ts`

- [ ] **Step 1: Write failing FX tests** for USD identity, SAR/EUR/GBP/JPY conversion, unsupported currency, target reporting currency, and test-fixture provenance.
- [ ] **Step 2: Run the focused tests and confirm the missing FX module causes failure.**
- [ ] **Step 3: Add deterministic test fixture rates** relative to USD for USD, SAR, AED, KWD, BHD, EUR, GBP, JPY, CAD, AUD, INR, EGP, and TRY. Expose a lookup that returns a decimal rate and `source: TEST_FIXTURE`; return no rate for unsupported currencies.
- [ ] **Step 4: Write failing objective-mapping tests** for Meta `OUTCOME_SALES`, `OUTCOME_LEADS`, `OUTCOME_TRAFFIC`, `OUTCOME_AWARENESS`, legacy objectives, and unknown values.
- [ ] **Step 5: Implement objective mapping** to `SALES|LEADS|TRAFFIC|AWARENESS|UNKNOWN`; do not guess for unknown values.
- [ ] **Step 6: Run both focused test files** and verify every mapping and FX outcome.

## Task 3: Normalize Additional Meta Daily Metrics

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/20261130000000_ads_analytics_foundation/migration.sql`
- Modify: `apps/api/src/features/ads/meta.provider.ts`
- Modify: `apps/api/src/features/ads/ads.repository.ts`
- Create: `apps/api/src/features/ads/ads-metric-normalization.spec.ts`

- [ ] **Step 1: Write failing normalization tests** for reach, frequency, outbound clicks, inline-link clicks, lead actions, purchase actions/value, ROAS arrays, zero values, malformed values, and preserved raw JSON.
- [ ] **Step 2: Run the focused test and confirm it fails** because typed metric fields/normalizer are absent.
- [ ] **Step 3: Add typed schema fields** for reach, frequency, outbound clicks, inline-link clicks, lead submissions, result/action JSON, provider purchase ROAS, and click definition. Add merchant `reportingCurrency String @default("USD")`.
- [ ] **Step 4: Write the additive SQL migration** matching the schema, set reporting currency default to USD, backfill normalized columns from existing `meta_raw` JSONB, and advance the metric version to `meta-insights-v2`.
- [ ] **Step 5: Implement parsing** by `action_type`, strict numeric parsing, zero-preserving logic, and null for absent/invalid fields. Keep `metaRaw` intact and use account/native metric currency.
- [ ] **Step 6: Ensure the provider requests every field parsed by the repository** and keeps its existing pagination/error behavior unchanged.
- [ ] **Step 7: Run normalization tests and `pnpm exec prisma validate`** from `apps/api`; verify all tests pass and schema is valid.

## Task 4: Make Reporting Currency Configurable

**Files:**
- Modify: `apps/api/src/features/merchants/dto/update-merchant.dto.ts`
- Modify: `apps/api/src/features/merchants/merchants.controller.ts`
- Modify: `apps/api/src/features/merchants/merchants.service.ts`
- Modify: `apps/api/src/features/merchants/merchants.repository.ts`
- Modify: the shared Merchant profile type in `packages/types/src/` if needed.
- Test: corresponding existing merchant service/controller tests.

- [ ] **Step 1: Write failing tests** for accepted supported currency updates, default USD in merchant profile, owner-only mutation, and rejection of invalid currency codes.
- [ ] **Step 2: Run relevant merchant tests** and verify they fail for missing reporting-currency behavior.
- [ ] **Step 3: Extend `UpdateMerchantDto`** with optional ISO 4217-style code constrained to the supported fixture currency catalog; keep workspace name update behavior unchanged.
- [ ] **Step 4: Extend repository selection/update** to read and persist `reportingCurrency`; expose it from the merchant profile.
- [ ] **Step 5: Pass the reporting currency through the existing owner-checked service and `PATCH /merchants/me/settings` controller.**
- [ ] **Step 6: Run merchant tests and API typecheck** to verify viewers remain unable to modify workspace settings.

## Task 5: Build Deterministic Mock Provider

**Files:**
- Create: `apps/api/src/features/analytics/mock-ads.provider.ts`
- Create: `apps/api/src/features/analytics/mock-ads.provider.spec.ts`

- [ ] **Step 1: Write failing tests** that request identical ranges twice, request different periods, verify Google/TikTok/Snapchat coverage, ensure daily stable records and explicit click/conversion definitions, and assert every row is `MOCK`.
- [ ] **Step 2: Run the focused test and confirm missing-provider failure.**
- [ ] **Step 3: Implement a deterministic date-seeded mock provider** using three mock platform accounts and campaign records per platform. Derive counts/spend from stable date+campaign seeds; do not persist or create fictitious connected accounts. Return platform-native currency and metric source metadata.
- [ ] **Step 4: Run focused tests** and confirm determinism, date bounds, source labels, and the provider-specific click definition.

## Task 6: Implement Repository, Aggregation Service, and Endpoint

**Files:**
- Create: `apps/api/src/features/analytics/analytics.repository.ts`
- Create: `apps/api/src/features/analytics/analytics.service.ts`
- Create: `apps/api/src/features/analytics/analytics.controller.ts`
- Modify: `apps/api/src/features/analytics/analytics.module.ts`
- Create: `apps/api/src/features/analytics/analytics.service.spec.ts`
- Create: `apps/api/src/features/analytics/analytics.controller.spec.ts`

- [ ] **Step 1: Write service tests first** for merchant isolation, Meta/account/platform/goal filters, 7/30-day and previous-period sums, currency conversion before aggregate, missing FX partial totals, incompatible click bases, mock-only platform filters, and live-only headline totals in `ALL` scope.
- [ ] **Step 2: Run service tests and confirm they fail** because analytics service/repository are not implemented.
- [ ] **Step 3: Implement repository reads** by merchant membership, connected/re-auth status, selected account, campaign date range, and latest successful sync observation. Keep Prisma calls out of service/controller.
- [ ] **Step 4: Implement service aggregation**: include the current period and immediately preceding equal-length period; convert native spend/value before summation; group non-comparable currencies/definitions; use null when coverage is incomplete; return platform breakdowns with `LIVE`/`MOCK`, metric availability, data-through/latest-sync fields, and FX provenance. In `platform=ALL`, headline totals include only live values while mock values stay isolated in platform breakdowns.
- [ ] **Step 5: Write controller tests** for guarded endpoint, validated DTO delivery to the service, and merchant identity use.
- [ ] **Step 6: Implement `GET /analytics/ads`** with `JwtAuthGuard`, `RolesGuard`, and merchant role, and inject `CurrentUser` into the service call.
- [ ] **Step 7: Register providers/module dependencies** using the existing Prisma module and analytics module import in `AppModule`.
- [ ] **Step 8: Run analytics tests** and verify authorization, filters, aggregation, mocks, FX, and response shape.

## Task 7: Verify Backend Slice

**Files:**
- Review all files listed above and the design spec.

- [ ] **Step 1: Run focused tests:** `pnpm --filter api exec vitest run src/features/analytics src/features/ads/ads-metric-normalization.spec.ts`.
- [ ] **Step 2: Run API typecheck:** `pnpm --filter api typecheck`.
- [ ] **Step 3: Run API lint:** `pnpm --filter api lint`.
- [ ] **Step 4: Validate Prisma:** `pnpm --filter api exec prisma validate`.
- [ ] **Step 5: Review changed paths** and ensure no `apps/web` file changed, no live Meta metric is labeled `MOCK`, no test FX rate is represented as a live rate, and all non-live/mock data is explicitly labeled.
