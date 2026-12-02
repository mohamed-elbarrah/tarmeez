# Meta Test Account Simulator — Design

## Goal

Make the generated Meta test account behave like a campaign-level Meta Ads account for ingestion and analytics testing. Initial generation seeds a realistic, randomized 30-day history. Every later manual or scheduled sync generates randomized campaign insights for only the account's current local date and persists them through the same normalization and upsert path used by Meta API responses.

## Current State

- Meta Insights requests use `level=campaign` and `time_increment=1`.
- The test-account endpoint creates six campaigns and 30 daily metric rows per campaign with fixed formula-derived metrics.
- Test accounts are excluded from scheduled sync and manual sync is rejected.
- The sync processor always decrypts an authorization token and requests live Meta data.
- `upsertAccountCampaignInsights` already accepts campaign insight-shaped records, normalizes their metrics, preserves the raw payload, and upserts by campaign and report date.

## Test Account Data Model

- Keep one deterministic test account per merchant. Its internal account identity is unique per workspace; each generated raw insight uses that account's external ID as `account_id`.
- Retain six campaigns covering `OUTCOME_SALES`, `OUTCOME_LEADS`, `OUTCOME_TRAFFIC`, `OUTCOME_ENGAGEMENT`, `OUTCOME_AWARENESS`, and `OUTCOME_APP_PROMOTION`.
- Insight rows are strictly campaign/day-level. They include `campaign_id`, `campaign_name`, objective, date range, account ID/currency, metrics, action arrays, and applicable purchase values/ROAS. They do not include ad or adset identifiers.
- Persist each generated raw row in `metaRaw` and normalized values in existing typed metric columns using the same repository persistence path as live Meta records.
- Numeric fields and action-array values in `metaRaw` follow Meta's response shape: numeric metrics and action values are strings, including decimal strings at the established precision.

## Randomized Initial Seed

- On the first generation for a merchant, create/ensure the test account and six campaigns, then generate data for the previous 30 local calendar dates, including the current date.
- Use campaign base spend and active-day ratios as in the supplied generator example. Each campaign/date is independently eligible to produce a row; inactive days produce no row, not a synthetic zero row.
- For active days, vary spend from 70% to 130% of base spend, generate CPM and CTR within the example's ranges, then calculate internally consistent impressions, reach, frequency, clicks, inline-link clicks, CPC, and CPA values.
- Sales rows include purchases, add-to-cart, purchase and omni-purchase actions, action values, purchase cost-per-action, and purchase ROAS. Leads rows include lead actions and cost. App-promotion rows include mobile app installs and cost. All rows include engagement and link-click actions; other objectives do not receive fabricated conversion results.
- Repeated clicks on Generate must be idempotent: if the merchant's test account already has seeded metrics, return the existing account and do not regenerate or overwrite its history. Normal same-day sync upserts are the only operation that refreshes generated daily metrics.
- Keep randomness injectable or otherwise controllable in unit tests so tests can validate ranges, action semantics, and sparse-day behavior without asserting particular random values.

## Sync Lifecycle

- Permit manual sync for test accounts and include connected test accounts in scheduled sync dispatch.
- Keep the existing owner-only Connections-page Sync control available for connected test accounts.
- The worker must identify test accounts before attempting token decryption or any Meta network request.
- For a test-account sync run, generate rows for `run.rangeTo` only, interpreted as the account's current local date (`Africa/Casablanca` for the generated account). Do not regenerate the preceding 29 days, even when a manual sync run's range covers a longer period.
- Reuse the existing test campaigns and `upsertAccountCampaignInsights` repository path. The unique campaign/date key makes repeated syncs on one date update that date's random values without creating duplicate rows.
- Treat every sync generation as a complete snapshot for that date: remove that date's rows for test campaigns omitted from the new random snapshot, then upsert generated rows. This prevents an earlier same-day active row from lingering after a later random generation marks the campaign inactive; no other date is changed.
- A campaign inactive in the latest generated snapshot has no row for that day. A later sync on the same day may produce a row for that campaign or omit it, consistent with randomized simulator behavior.
- Real Meta account behavior, OAuth, token handling, and the live Insights request remain unchanged.

## Architecture

1. Extract test campaign definitions and random insight generation into a small simulator module with distinct initial-history and single-day generation functions.
2. Keep orchestration and transactions in `AdsRepository`: initial account creation seeds history only if no test metrics exist; a new repository method obtains the test account's campaigns and upserts generated rows for a requested date.
3. Update sync authorization so the owner can enqueue manual test-account runs; normal account ownership and connected-state checks still apply.
4. Include connected test accounts in scheduled dispatch.
5. Branch in `AdsSyncProcessor` on `isTestAccount` before token validation/decryption. For test accounts, use only `rangeTo`, persist generated rows, finish the run with campaign/metric counts, and update sync timestamps. For real accounts, retain the current provider flow.

## Failure and Data Semantics

- Keep the existing sync-run lifecycle: simulator failures mark the run failed and follow existing retry behavior.
- The simulator never calls Meta, never requires a real token, and never mutates campaign status through the Meta provider.
- Repeated generation requests do not reset existing data. Same-day sync intentionally reconciles that day's generated snapshot and can change its random values or active campaign set.
- Missing campaign/date records mean no generated activity for that day; analytics must not treat absence as a zero-valued provider row.
- Keep `dataSource` behavior as live Meta for persisted test-account metrics unless a separate product decision establishes a test-specific source label. The account's `isTestAccount` marker remains available for UI distinction.

## Out of Scope

- Changes to the marketing analytics frontend or replacing its mock report.
- Ad-level/adset-level entities or Insights requests.
- Exact replication of a fixed payload; generated values are randomized within documented ranges.
- Real Meta API calls, real token generation, or changes to production-account sync behavior.
- A separate database schema for test metrics.

## Acceptance Criteria

1. First generation creates one account, six campaign records, and sparse campaign-level metrics across the preceding 30 local dates.
2. Generated `metaRaw` objects match Meta Insights campaign-level field shape and retain all generated raw fields.
3. Sales, leads, and app-promotion action metrics normalize into the expected typed columns without double-counting purchase and omni-purchase.
4. Repeating the Generate endpoint does not rewrite existing history.
5. Manual and scheduled syncs can run for test accounts without token decryption or network calls.
6. Every test-account sync creates/updates only rows for `rangeTo`; repeated syncs produce no duplicate campaign/date records.
7. Real accounts continue to follow the existing token and Meta-provider sync path.

## Verification

- Unit-test generated row shape, numeric-string conventions, metric consistency/ranges, active-day omission, and objective-specific actions with controlled randomness.
- Test initial seed counts and repeat-generation idempotency at the repository boundary.
- Test processor branches for test accounts: no token decryption/provider calls, only `rangeTo` generated, correct sync counts/status, and same-day upserts.
- Test manual enqueue and scheduled account selection for test accounts, while preserving owner and connected-state guards.
- Run focused ads/analytics API tests, API lint and typecheck, and Prisma validation.
