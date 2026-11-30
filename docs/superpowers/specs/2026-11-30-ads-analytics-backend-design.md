# Global Ads Analytics — Backend Design

## Goal

Provide a merchant-scoped analytics API for the existing `/ads` experience using live Meta data, with clearly identified mock data for platforms that are not integrated yet. The implementation is backend-only; the current frontend remains unchanged.

## Current State

- Meta account OAuth, campaign sync, daily Insights fetch, and raw response storage exist in `apps/api/src/features/ads/`.
- Normalized daily metrics currently include spend, impressions, clicks, purchase count/value, and attribution setting. Other requested Meta values remain only in `metaRaw`.
- `apps/api/src/features/analytics/analytics.module.ts` is empty; there is no ads analytics endpoint.
- The frontend demo report currently lists Meta, Google, TikTok, and Snapchat. Only Meta has a real backend integration.

## API

Add authenticated `GET /analytics/ads` with validated `from` and `to` date parameters and optional `platform`, internal `accountId`, and canonical `goal` filters. Limit the selected interval to 90 days and use inclusive calendar dates. The API stays workspace-scoped using the current merchant membership, and all DB access remains in a repository.

The response will contain the selected and previous periods; totals; daily series; platform, account, goal, and campaign breakdowns; freshness; coverage; and currency-conversion metadata. Values identify their source and comparability. Live Meta data and mock platform data are never silently blended into one headline total: top-level totals are live-only, while mock records are returned in the platform breakdown with `dataSource: MOCK`.

## Normalized Metric Semantics

- Persist Meta reach, frequency, outbound clicks, inline-link clicks, normalized action counts/values, provider-reported purchase ROAS, click basis, and raw response alongside existing normalized fields.
- Backfill those typed fields from the existing `metaRaw` snapshots in the migration so historical 7/30-day reports do not require a new 90-day sync.
- Parse Meta `actions` and `action_values` by `action_type`; preserve provider names and values rather than assuming one universal conversion definition.
- Canonical goals are `SALES`, `LEADS`, `TRAFFIC`, and `AWARENESS`, derived from platform objective/optimization metadata. Unknown objectives remain `UNKNOWN` rather than being guessed.
- Keep platform-specific click definitions, conversion types, and provider-reported purchase values identifiable. Never label Meta-reported purchase value as Tarmeez-attributed commerce revenue.
- Return both the provider's purchase ROAS and a separately named ratio calculated from provider-reported purchase value divided by spend; neither is Tarmeez order-attributed ROAS.
- Unsupported metrics are represented as unavailable/null, never fabricated as zero.

## Currency and FX

- Add a merchant `reportingCurrency`, default `USD`.
- Allow workspace owners to update `reportingCurrency` through the existing merchant settings API; viewers may read it but cannot change it.
- Keep ad-account currency as the source/native currency.
- Add a deterministic test-only FX table for multiple currencies, expressed as units of reporting currency per one unit of source currency. The provider interface identifies rates as `TEST_FIXTURE`; it must not imply production-grade market rates.
- Convert spend and provider-reported purchase value before aggregation. Include native amount/currency, reporting amount/currency, applied rate, rate date/source, and conversion status.
- If a source currency has no fixture rate, leave the converted amount null and mark the aggregate partial; do not combine it into a total.
- Keep FX acquisition replaceable behind an interface so a real rate source can later replace the fixture without changing analytics response semantics.

## Mock Platforms

The analytics layer supplies deterministic, date-derived mock records for Google, TikTok, and Snapchat. They use the same response metric shape as Meta but set `dataSource: MOCK`; provider-specific comparability metadata stays explicit. Mocks do not create fake ad accounts or write into live ad-sync tables. The `platform` filter can return a platform's mock report, while the `ALL` view includes mocks only in separately labeled breakdowns and live-only headline totals.

## Freshness and Partial Data

Response metadata reports live connected providers, mock providers, the latest successful sync observation, and whether requested coverage is partial. Reauthorization, missing days, unsupported fields, and missing FX rates must not be represented as complete coverage.

## Out of Scope

- Frontend changes.
- Google, TikTok, or Snapchat live integrations.
- A live FX vendor or production exchange-rate claims.
- Per-order/campaign attribution or Tarmeez commerce ROAS; provider-reported Meta values remain distinct.
- Audience/source/session breakdowns absent from the current Meta sync.

## Verification

Add focused unit tests for Meta action normalization, date/filter validation, merchant isolation, currency conversion and unknown FX currencies, live-versus-mock aggregation, partial/freshness metadata, and the endpoint contract. Run the API ads/analytics tests, API typecheck/lint, and Prisma validation.
