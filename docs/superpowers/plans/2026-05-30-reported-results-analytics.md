# Reported Results Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the frontend-only Reported results section into a useful, filter-aware analytics workspace for goals, sources, and audience.

**Architecture:** Extend the synthetic report with normalized source and audience snapshots, expose them through `buildOverview`, and render a single responsive panel with Results, Sources, and Audience views. Reuse the installed Bklit Area, Bar, and Funnel components; unavailable or non-comparable metrics remain explicitly labeled.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Bklit chart components, Node test runner.

---

### Task 1: Extend the report model

**Files:**
- Modify: `apps/web/src/components/features/ads/overview-report.ts`
- Modify: `apps/web/src/components/features/ads/overview-fixture.ts`
- Test: `apps/web/src/components/features/ads/overview-report.test.mjs`

- [ ] Add source and audience types to `AdsReport` and return filtered snapshots from `buildOverview`.
- [ ] Add tests proving platform, goal, and account filters affect source and audience data.
- [ ] Run the focused report test and confirm the new assertions fail before implementation, then pass after implementation.

### Task 2: Build the analytics workspace

**Files:**
- Create: `apps/web/src/components/features/ads/ReportedResultsPanel.tsx`
- Modify: `apps/web/src/components/features/ads/AdsPage.tsx`

- [ ] Add Results, Sources, and Audience tabs with touch-sized controls.
- [ ] Use sparklines/summary cards for goal outcomes and a Bklit Funnel for comparable visitor-to-lead stages.
- [ ] Use a Bklit Bar chart and ranked source list for source contribution.
- [ ] Use Bklit Bars plus explicit coverage labels for age, gender, device, and region.
- [ ] Preserve the main card visual hierarchy and make the panel full-width below Progress.

### Task 3: Verify responsive behavior and quality

**Files:**
- Modify: `apps/web/src/components/features/ads/ReportedResultsPanel.tsx`
- Modify: `apps/web/src/components/features/ads/overview-report.test.mjs`

- [ ] Verify mobile single-column layout, horizontal tab scrolling, readable chart labels, and 44px interactive controls.
- [ ] Run report tests, typecheck, lint, build, and `git diff --check`.
