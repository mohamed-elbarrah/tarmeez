# Meta Test Account Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make generated Meta test accounts seed randomized campaign-level history for 30 days, then simulate manual and scheduled syncs by generating and persisting only the current local day.

**Architecture:** Extract Meta-shaped random insight generation into a pure simulator module with an injectable RNG. Seed history once through the repository, and route all later test-account syncs through a processor branch that bypasses Meta credentials/network calls and reconciles only `rangeTo` using the existing normalized metric persistence.

**Tech Stack:** NestJS, Prisma, PostgreSQL, BullMQ, Vitest, TypeScript.

---

### Task 1: Add campaign-level randomized insights simulator

**Files:**
- Create: `apps/api/src/features/ads/meta-test-account.simulator.ts`
- Create: `apps/api/src/features/ads/meta-test-account.simulator.spec.ts`
- Reference: `apps/api/src/features/ads/meta.provider.ts` (`MetaCampaignInsight`)

- [ ] **Step 1: Write tests for generated insight shape and campaign objectives**

Test `generateTestCampaignInsights(date, externalAccountId, random)` with an RNG returning `0.5`. Assert six campaign definitions are available, every row has date/account/campaign/objective and Meta metric/action fields, dates are exactly the requested date, `raw.account_id` equals `externalAccountId`, and no row has `ad_id`, `adset_id`, `ad_name`, or `adset_name`.

Assert numeric metrics and action-array values in `raw` are strings. Assert sales rows include purchase and omni-purchase counts, add-to-cart, purchase action values and ROAS; lead rows include lead and lead cost; app promotion rows include install and install cost. Assert traffic, engagement, and awareness do not fabricate conversion actions.

- [ ] **Step 2: Run the simulator test and confirm the missing-module failure**

Run: `npm test -- src/features/ads/meta-test-account.simulator.spec.ts`

Expected: FAIL because the simulator module does not exist.

- [ ] **Step 3: Implement the pure simulator module**

Export six campaign definitions with the provided campaign IDs, Arabic names, Meta objectives, base spends `650, 320, 140, 110, 180, 400`, and active-day ratios `0.95, 0.85, 0.70, 0.80, 0.60, 0.90`. Define `generateTestCampaignInsights(date: string, random: () => number = Math.random): MetaCampaignInsight[]`.

For each campaign independently, omit it when `random() > activeDaysRatio`. For active campaigns use random values within the supplied generator ranges: spend multiplier 0.7–1.3, CPM 15–30, reach ratio 0.72–0.90, and CTR 1.2–4.0 percent. Derive impressions, reach, frequency, clicks, inline link clicks, CPC, and action costs from those values. Emit Meta response values as strings and use `date` for both `date_start` and `date_stop`. Use an external account ID argument so `raw.account_id` matches the test account's external ID.

- [ ] **Step 4: Run simulator tests and confirm they pass**

Run: `npm test -- src/features/ads/meta-test-account.simulator.spec.ts`

Expected: the generated campaign rows satisfy the Meta campaign-level shape and objective-specific action assertions.

### Task 2: Seed initial history once and preserve it on repeated generation

**Files:**
- Modify: `apps/api/src/features/ads/ads.repository.ts`
- Modify: `apps/api/src/features/ads/ads.repository.spec.ts`
- Reference: `apps/api/src/features/ads/meta-test-account.simulator.ts`

- [ ] **Step 1: Add a failing repository test for initial randomized sparse history**

Update the `generateMetaTestAccount` test to use a controlled RNG and assert that first generation creates six campaigns and calls `upsertAccountCampaignInsights` with generated insights across the previous 30 account-local dates. Assert all stored input rows are campaign-level and the existing account ID is used in `raw.account_id`.

- [ ] **Step 2: Add a failing test for repeated generation preserving history**

Mock an existing test account with existing campaign metrics. Call `generateMetaTestAccount` again and assert it returns the account without generating/upserting historical metrics or modifying existing campaign metrics.

- [ ] **Step 3: Refactor repository generation to use the simulator**

Move the six campaign definitions and `testInsight` logic out of `ads.repository.ts`. Within the repository transaction, upsert the account and campaigns. If no metrics exist for the test account, generate rows for the 30 most recent local dates (inclusive of today) using each campaign's active-day ratio and pass the generated records through `upsertAccountCampaignInsights`/`metricData` semantics. If metrics already exist, leave campaign metrics untouched. Keep generation and persistence atomic.

- [ ] **Step 4: Run repository tests and confirm they pass**

Run: `npm test -- src/features/ads/ads.repository.spec.ts`

Expected: initial generation stores sparse campaign/day metrics and a repeated generation does not rewrite history.

### Task 3: Reconcile current-day simulator metrics in the sync repository path

**Files:**
- Modify: `apps/api/src/features/ads/ads.repository.ts`
- Modify: `apps/api/src/features/ads/ads.repository.spec.ts`
- Reference: `apps/api/src/features/ads/meta-test-account.simulator.ts`

- [ ] **Step 1: Add a failing test for current-day-only test sync persistence**

Add a test for `syncMetaTestAccountDay(account, date)` asserting it loads the six existing test campaigns, generates insights only for the supplied date, normalizes/persists through the existing campaign insight logic, and records the raw Meta-shaped payload.

- [ ] **Step 2: Add a failing test for same-day sparse snapshot reconciliation**

Mock metrics for all six campaigns on the target date, then have the simulator omit at least one campaign. Assert the repository removes only that omitted campaign's metric for the target date, updates/inserts the generated rows for that date, and does not delete metrics from any other date.

- [ ] **Step 3: Implement transactional same-day reconciliation**

Add a repository method that loads the account's existing test campaigns and calls the simulator with `account.externalAccountId` and the supplied date. In one Prisma transaction, remove rows for that date belonging to the account's campaigns that are absent from the generated snapshot, then upsert generated insight rows using the same normalization and raw storage logic as `upsertAccountCampaignInsights`. Keep all other dates untouched.

- [ ] **Step 4: Run repository tests and confirm they pass**

Run: `npm test -- src/features/ads/ads.repository.spec.ts`

Expected: the supplied day is reconciled as one sparse snapshot and no historical date is changed.

### Task 4: Route manual and scheduled test-account sync through the simulator

**Files:**
- Modify: `apps/api/src/features/ads/ads.service.ts`
- Modify: `apps/api/src/features/ads/ads.repository.ts`
- Modify: `apps/api/src/features/ads/ads-sync.service.ts`
- Modify: `apps/api/src/features/ads/ads-sync.processor.ts`
- Modify: `apps/web/src/components/features/connections/ConnectionsPage.tsx`
- Modify: `apps/api/src/features/ads/ads-sync.processor.spec.ts`
- Modify: `apps/api/src/features/ads/ads-sync.service.spec.ts`
- Create: `apps/api/src/features/ads/ads.service.spec.ts`

- [ ] **Step 1: Add a failing processor test for the test-account branch**

Create a connected test account with an encrypted-token field that must not be decrypted. Process a sync run with a 90-day range and assert the processor invokes the repository simulator method with only `formatDate(run.rangeTo)`, makes no provider calls, finishes successfully with campaign/metric counts, and marks the account synced.

- [ ] **Step 2: Add a failing test proving live-account sync remains unchanged**

Retain the existing real-account test and assert that it still decrypts the token, fetches insights through `MetaProvider`, and persists those results.

- [ ] **Step 3: Allow test-account sync runs and scheduled selection**

Remove the manual sync rejection for `isTestAccount`, preserving owner, merchant, connected-account, and connected-authorization checks. Include connected test accounts in `listConnectedAccountsForSync` and show the existing Sync control for connected test accounts in ConnectionsPage.

- [ ] **Step 4: Branch in the processor before token handling**

After loading and validating the account and sync run, branch on `account.isTestAccount` before token-expiry checks, decryption, and provider calls. Generate/reconcile only `run.rangeTo`, finish the run `SUCCEEDED` with unique campaigns and generated metric row counts, mark metrics synced, and return. Keep the current provider path unchanged for all other accounts.

- [ ] **Step 5: Run sync tests and confirm they pass**

Run from `apps/api`: `npm test -- src/features/ads/ads-sync.processor.spec.ts src/features/ads/ads-sync.service.spec.ts src/features/ads/ads.service.spec.ts`

Expected: manual/scheduled test sync is queued, simulator sync avoids credentials and network calls, and live sync behavior remains intact.

### Task 5: Verify end-to-end test-account analytics ingestion

**Files:**
- Modify: `apps/api/src/features/analytics/analytics.repository.spec.ts`
- Modify: `apps/api/src/features/analytics/analytics.service.spec.ts`

- [ ] **Step 1: Add or update analytics coverage for sparse campaign days**

Assert that generated stored test-account metrics remain campaign-scoped, missing campaign/date rows remain missing rather than zero-valued rows, and the analytics service aggregates available campaign/day records without counting purchase plus omni-purchase twice.

- [ ] **Step 2: Run focused ads and analytics tests**

Run from `apps/api`: `npm test -- src/features/ads/meta-test-account.simulator.spec.ts src/features/ads/ads.repository.spec.ts src/features/ads/ads-sync.processor.spec.ts src/features/ads/ads-sync.service.spec.ts src/features/ads/ads.service.spec.ts src/features/analytics/analytics.repository.spec.ts src/features/analytics/analytics.service.spec.ts`

Expected: all targeted tests pass.

- [ ] **Step 3: Run API quality checks**

Run from `apps/api`: `npm run typecheck`, `npm run lint`, and `pnpm prisma validate`.

Expected: all checks pass and Prisma reports the schema is valid.

- [ ] **Step 4: Check the final diff**

Run from the repository root: `git diff --check`.

Expected: no whitespace errors.

- [ ] **Step 5: Verify the Connections UI checks**

Run from `apps/web`: `npm run typecheck` and `npm run lint`.

Expected: both checks pass with the Sync control visible for connected test accounts.
