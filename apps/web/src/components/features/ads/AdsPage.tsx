"use client";

import { useMemo, useState, type ReactNode } from "react";
import { PlatformRoasPanel } from "./PlatformRoasPanel";
import { ProgressPanel } from "./ProgressPanel";
import { ReportedResultsPanel } from "./ReportedResultsPanel";
import { count, money, shortDate, signed } from "./overview-format";
import { demoReport } from "./overview-fixture";
import { buildOverview, campaignResult, clickLabel, goals, platforms, type Scope } from "./overview-report";

const defaultScope: Scope = { days: 30, platform: "all", accountId: "all", goal: "all" };

export function AdsPage() {
  const [scope, setScope] = useState(defaultScope);
  const [sort, setSort] = useState<"spend" | "name">("spend");
  const report = useMemo(() => buildOverview(demoReport, scope), [scope]);
  const { totals, period, ctr } = report;
  const accounts = demoReport.accounts.filter((account) => scope.platform === "all" || scope.platform === account.platform);
  const activeAccount = accounts.find((account) => account.id === scope.accountId);
  const scopeLabel = activeAccount ? `${activeAccount.platform} · ${activeAccount.name}` : scope.platform === "all" ? "All platforms" : scope.platform;
  const comparableSpend = totals.currency != null;
  const campaigns = [...report.campaigns].sort((a, b) => {
    if (comparableSpend && sort === "spend") {
      const difference = (b.totals.spendMinor ?? -1) - (a.totals.spendMinor ?? -1);
      if (difference) return difference;
    }
    return a.campaign.name.localeCompare(b.campaign.name);
  });
  const choosePlatform = (platform: Scope["platform"]) => setScope((current) => ({ ...current, platform, accountId: "all" }));

  return (
    <div className="min-w-0 space-y-6 pb-10 sm:space-y-8">
      <header>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold uppercase tracking-widest text-primary">Advertising</span>
          <span className="rounded-full border px-2 py-0.5 font-medium text-muted-foreground">Demo data</span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Marketing overview</h1>
        <p className="mt-2 text-sm text-muted-foreground">Compare ad delivery, spend, and reported results across platforms and campaigns.</p>
      </header>

      <section aria-label="Report filters" className="space-y-3 border-y py-4">
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          <Filter label="Period" value={String(scope.days)} onChange={(value) => setScope((current) => ({ ...current, days: value === "7" ? 7 : 30 }))}>
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
          </Filter>
          <Filter label="Platform" value={scope.platform} onChange={(value) => choosePlatform(value as Scope["platform"])}>
            <option value="all">All platforms</option>{platforms.map((platform) => <option key={platform}>{platform}</option>)}
          </Filter>
          <Filter label="Ad account" value={scope.accountId} onChange={(accountId) => setScope((current) => ({ ...current, accountId }))}>
            <option value="all">All accounts</option>{accounts.map(({ id, platform, name }) => <option key={id} value={id}>{platform} · {name}</option>)}
          </Filter>
          <Filter label="Campaign goal" value={scope.goal} onChange={(value) => setScope((current) => ({ ...current, goal: value as Scope["goal"] }))}>
            <option value="all">All goals</option>{goals.map((goal) => <option key={goal}>{goal}</option>)}
          </Filter>
          <button type="button" className="min-h-10 px-2 text-xs font-medium text-primary hover:underline disabled:hidden" disabled={scope === defaultScope || (scope.days === 30 && scope.platform === "all" && scope.accountId === "all" && scope.goal === "all")} onClick={() => setScope(defaultScope)}>Reset filters</button>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">{shortDate(period.from)}–{shortDate(period.to)}, {period.to.slice(0, 4)} · {scopeLabel} / {scope.goal === "all" ? "All goals" : scope.goal} · {report.campaigns.length} {report.campaigns.length === 1 ? "campaign" : "campaigns"}</p>
      </section>

      {!report.campaigns.length ? <section className="rounded-xl border bg-card p-6"><h2 className="font-semibold">No campaigns match this selection</h2><p className="mt-1 text-sm text-muted-foreground">Choose a different goal, account, or platform to see its demo reports.</p></section> : <>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4" aria-label="Marketing summary">
          <Summary label="Ad spend" value={money(totals.spendMinor, totals.currency)} note={totals.spendMinor == null ? "No comparable total" : "Selected period"} />
          <Summary label="Impressions" value={count(totals.impressions)} note="Reported events" />
          <Summary label={totals.clicks == null ? "Platforms" : clickLabel(totals.clickBasis)} value={count(totals.clicks ?? report.platforms.length)} note={totals.clicks == null ? "In this selection" : "Reported events"} />
          {ctr != null ? <Summary label="Reported CTR" value={`${ctr.toFixed(2)}%`} note="Account-level platform report" />
            : <Summary label="Campaigns" value={count(report.campaigns.length)} note="In this selection" />}
        </dl>

        <div className="grid items-start gap-4 [color-scheme:light] dark:[color-scheme:dark] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ProgressPanel report={report} />
          <PlatformRoasPanel report={report}>
          <div className="mt-3 overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm tabular-nums" aria-labelledby="ads-platforms">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><Head>Platform</Head><Head numeric>Campaigns</Head><Head numeric>Spend</Head><Head numeric>Impressions</Head><Head numeric>Reported traffic</Head>{scope.goal === "Sales" && <Head numeric>Reported purchases</Head>}</tr></thead>
              <tbody>{report.platforms.map(({ platform, campaignCount, totals }) => <tr key={platform} className="border-t">
                <th scope="row" className="px-4 py-3 font-medium">{scope.platform === "all" && scope.accountId === "all" ? <button type="button" onClick={() => choosePlatform(platform)} className="text-primary hover:underline" aria-label={`Filter overview to ${platform}`}>{platform}</button> : platform}</th>
                <Cell>{count(campaignCount)}</Cell><Cell>{money(totals.spendMinor, totals.currency)}</Cell><Cell>{count(totals.impressions)}</Cell><Cell>{totals.clicks == null ? "—" : `${count(totals.clicks)} ${clickLabel(totals.clickBasis).toLowerCase()}`}</Cell>{scope.goal === "Sales" && <Cell>{count(totals.reportedPurchases)}</Cell>}
              </tr>)}</tbody>
            </table>
          </div>
          </PlatformRoasPanel>
        </div>
        <ReportedResultsPanel report={report} scope={scope} />

        <section aria-labelledby="ads-campaigns" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 id="ads-campaigns" className="text-lg font-semibold">Campaign performance</h2><p className="mt-1 text-sm text-muted-foreground">Compare delivery and goal results by campaign.</p></div>
            {comparableSpend && <Filter label="Sort campaigns" value={sort} onChange={(value) => setSort(value === "name" ? "name" : "spend")}><option value="spend">Highest spend</option><option value="name">Campaign name</option></Filter>}
          </div>
          <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-left text-sm tabular-nums" aria-labelledby="ads-campaigns">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><Head>Campaign</Head><Head>Goal</Head><Head numeric>Spend</Head><Head numeric>Reported result</Head><Head numeric>Result change</Head></tr></thead>
              <tbody>{campaigns.map((row) => {
                const result = campaignResult(row);
                return <tr key={row.campaign.id} className="border-t">
                  <th scope="row" className="min-w-40 px-4 py-3 font-medium">{row.campaign.name}<span className="mt-0.5 block text-xs font-normal text-muted-foreground">{row.account.platform} · {row.account.name}</span></th>
                  <td className="px-4 py-3 text-muted-foreground">{row.campaign.goal}</td>
                  <Cell>{money(row.totals.spendMinor, row.totals.currency)}</Cell>
                  <Cell>{result.value == null ? "—" : <>{count(result.value)}<span className="block text-xs text-muted-foreground">{result.label}</span></>}</Cell>
                  <Cell>{result.value == null || result.before == null ? "—" : signed(result.value - result.before, 2)}</Cell>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Result changes are versus {shortDate(report.previousPeriod.from)}–{shortDate(report.previousPeriod.to)}. A dash means unavailable. Purchases use Meta reporting.</p>
        </section>
      </>}
      <p className="text-xs text-muted-foreground">Demo reporting dates use {activeAccount?.timeZone ?? "Asia/Riyadh"}. Figures are synthetic ad-platform reports.</p>
    </div>
  );
}

function Filter({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">{label}
    <select value={value} onChange={(event) => onChange(event.target.value)} className="min-h-10 max-w-full rounded-md border bg-card px-2.5 text-sm font-medium text-foreground">{children}</select>
  </label>;
}

function Summary({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="min-w-0 bg-card px-4 py-4 sm:px-5"><dt className="text-sm font-medium text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</dd><dd className="mt-1 text-xs text-muted-foreground">{note}</dd></div>;
}

function Head({ numeric, children }: { numeric?: boolean; children: ReactNode }) {
  return <th scope="col" className={`whitespace-nowrap px-4 py-2.5 font-medium ${numeric ? "text-right" : ""}`}>{children}</th>;
}

function Cell({ children }: { children: ReactNode }) {
  return <td className="whitespace-nowrap px-4 py-3 text-right">{children}</td>;
}
