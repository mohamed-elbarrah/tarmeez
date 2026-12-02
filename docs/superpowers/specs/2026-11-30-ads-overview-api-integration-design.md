# Ads Overview API Integration — Design

## Goal

Make `/ads` use the authenticated `GET /analytics/ads` response as its source of report data. Meta values must come from persisted backend data. Other providers may appear only when returned by the backend, with `LIVE`/`MOCK` provenance visible. If a metric or breakdown is absent from the API, the UI displays an unavailable state instead of fabricating values.

## Current State

- `AdsPage` imports `demoReport` from `overview-fixture.ts` and runs all filters/aggregation in `overview-report.ts`.
- The API provides a validated date/platform/account/goal query and returns workspace currency, current/previous totals, daily totals, platforms, accounts, campaigns, goals, freshness, and coverage.
- Backend mock records currently cover Google, TikTok, and Snapchat. The owner requested these remain visible when returned, marked as mock.
- The API does not return source attribution or audience breakdown records; frontend fixture values for those panels are not valid report data.
- `/ads?accountId=...` is the distinct campaign-management route and remains backed by ad-account/campaign endpoints.

## Query and Data Flow

1. Add an `analyticsApi` RTK Query endpoint on the existing `baseApi`, using `GET /analytics/ads` and its standard response envelope.
2. Add frontend response types that match `AdsAnalyticsResponse`, including decimal money strings, canonical uppercase goals/platforms, provenance, freshness, and coverage.
3. The overview page builds an inclusive UTC calendar range for the selected 7- or 30-day period, then passes date range, uppercase filters, and internal account ID as query parameters. Filter changes trigger RTK Query refetches; no duplicate client-side filtering of server results occurs.
4. A focused adapter maps the API response to the chart/table view model. Convert money strings as major currency units; do not use the old minor-unit formatter for API amounts. Preserve `dataSource` on platform, account, and campaign rows.
5. Remove runtime dependence on `demoReport`. Static fixtures may not supply visible report data.

## Report Presentation

- Summary totals come from API `totals`; platform/campaign breakdowns come from API `platforms` and `campaigns`; daily chart values come from API `days`.
- Respect API headline-source semantics. In the all-platform view, the API's live headline totals are not augmented with mock totals. Show backend mock providers in separate platform rows/cards with an explicit mock badge.
- Keep connected Meta account filtering and map account IDs to API-provided account options.
- Map canonical goals to localized labels, including `ENGAGEMENT` and `APP_PROMOTION`.
- Use API-provided `reportedAppInstalls`, purchases, leads, clicks, impressions, and spend. Do not derive or invent a result when its corresponding API value is null.
- Present the API's provider-reported purchase ROAS and calculated purchase-value ROAS as distinct semantics. Use only API values; a null value displays as unavailable.
- Keep source and audience tabs/panels but replace their fixture content with localized unavailable states, because these breakdowns are not in the API contract.
- Display freshness/coverage from the response, including partial data, data-through date, latest sync, and mock/live provenance.

## Loading, Error, Empty, and Partial States

- Initial query loading uses a page-appropriate skeleton.
- Query errors show a localized error state and retry action.
- Successful responses with zero campaigns or `dataSource: NONE` show a useful empty state and a link to Connections.
- Missing individual metrics display an em dash or localized unavailable label, never zero unless the API explicitly returns zero.
- Partial coverage remains visible with the API-provided freshness and coverage metadata; it does not suppress available metrics.
- During filter refetch, keep the previous rendered report with a subtle updating state when RTK Query supplies cached data, rather than flashing the empty state.

## Test Account Verification

Before considering frontend integration complete, validate the test account through the real backend/database path:

1. Confirm Prisma schema/migrations are applied to the configured development database.
2. Generate the account through the authenticated generator endpoint.
3. Verify six campaign records and up to 30 days of sparse campaign-level metrics, with raw Meta-shaped payloads and no ad/adset identifiers.
4. Manually sync the test account, then verify only the account-local current day was reconciled and duplicate campaign/date rows were not created.
5. Request `GET /analytics/ads` with Meta scope and verify the generated account/campaigns, metrics, currency conversion, test-account values, and freshness are returned.
6. If there is no reachable configured database or authenticated environment, report that limitation explicitly and rely on tested repository/endpoint contracts rather than claiming live DB verification.

The configured development database contains test-account metrics from an earlier generator revision. On the next Generate call, the backend must detect raw test insights whose `account_id` does not match the marked test account's external ID, replace that legacy synthetic history with the randomized 30-day campaign snapshot, and preserve the upgraded history on later Generate calls. This one-time legacy upgrade is restricted to rows belonging to the marked test account.

## Out of Scope

- Google, TikTok, or Snapchat live integrations.
- Creating API-backed source attribution or audience breakdowns that do not exist in the backend contract.
- Reworking the campaign-management route at `/ads?accountId=...` beyond keeping it compatible with test-account sync.
- Backend analytics semantics, FX rates, or reporting attribution changes unless verification identifies a concrete contract bug.

## Acceptance Criteria

1. `/ads` overview performs an authenticated RTK Query request to `/analytics/ads` for selected dates and filters.
2. No static frontend report data is used to render analytics values.
3. Meta overview and campaign values reflect backend response values; unsupported source/audience breakdowns show unavailable states.
4. Backend mock-platform data is retained only with visible `MOCK` labels and never mixed into live-only headline totals.
5. Uppercase platform/goal filters, account filtering, 7/30-day selection, currency formatting, and previous-period comparisons match the API response contract.
6. Loading, error/retry, empty, partial/freshness, null/unavailable, and stale-while-refetch states are handled.
7. English and Arabic labels cover new goals, provenance, freshness, and unavailable states.
8. Test-account generation, current-day sync, and analytics API output are verified against a real configured database when one is available.

## Verification

- Unit-test the API response adapter with response-shaped fixtures, covering decimal currency formatting, new goals, `LIVE`/`MOCK` labels, missing values, ROAS semantics, previous period, and unavailable source/audience data.
- Test RTK Query endpoint path, parameter serialization, and envelope transformation.
- Run frontend ads tests, catalog parity tests, web typecheck/lint/build.
- Run relevant API ads/analytics tests and typecheck; perform authenticated test-account/API checks against the configured database when available.
