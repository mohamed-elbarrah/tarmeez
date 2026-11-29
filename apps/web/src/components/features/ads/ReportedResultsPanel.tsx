"use client";

import { useState } from "react";
import PieCenter from "@/components/charts/pie-center";
import PieChart from "@/components/charts/pie-chart";
import PieTicks from "@/components/charts/pie-ticks";
import RadialCenter from "@/components/charts/radial-center";
import RadialChart from "@/components/charts/radial-chart";
import RadialLegend from "@/components/charts/radial-legend";
import RadialRingBar from "@/components/charts/radial-ring-bar";
import { AudienceOverview } from "./AudienceOverview";
import { compactCount, signed } from "./overview-format";
import type { Goal, Overview, Scope } from "./overview-report";
import { platformPalette } from "./platform-palette";

type View = "results" | "sources" | "audience";

const goalSurface: Record<Goal, string> = {
  Sales: "border-amber-200/80 bg-amber-50/55 dark:border-amber-400/20 dark:bg-amber-950/15",
  Leads: "border-violet-200/80 bg-violet-50/55 dark:border-violet-400/20 dark:bg-violet-950/15",
  Traffic: "border-sky-200/80 bg-sky-50/55 dark:border-sky-400/20 dark:bg-sky-950/15",
  Awareness: "border-orange-200/80 bg-orange-50/55 dark:border-orange-400/20 dark:bg-orange-950/15",
};

export function ReportedResultsPanel({ report, scope }: { report: Overview; scope: Scope }) {
  const [view, setView] = useState<View>("results");
  const [focusGoal, setFocusGoal] = useState(scope.goal === "all" ? "Sales" : scope.goal);
  const focused = report.unifiedGoals.find(({ goal }) => goal === focusGoal);

  return (
    <section aria-labelledby="ads-reported-results" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Reported results</p>
          <h2 id="ads-reported-results" className="mt-1.5 text-lg font-semibold">Goal performance</h2>
          <p className="mt-1 text-sm text-muted-foreground">Unified outcomes first. Platform detail stays visible without mixing incomparable metrics.</p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{report.campaigns.length} campaigns · {scope.days} days</span>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-lg bg-muted/50 p-1" role="tablist" aria-label="Reported results view">
        {(["results", "sources", "audience"] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => setView(item)} className="min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-sm">{item[0].toUpperCase() + item.slice(1)}</button>)}
      </div>

      {view === "results" && <ResultsView goals={report.unifiedGoals} focusGoal={focusGoal} onFocusGoal={setFocusGoal} focused={focused} />}
      {view === "sources" && <SourcesView rows={report.sources} />}
      {view === "audience" && <AudienceOverview groups={report.audienceGroups} />}
    </section>
  );
}

function ResultsView({ goals, focusGoal, onFocusGoal, focused }: { goals: Overview["unifiedGoals"]; focusGoal: Goal; onFocusGoal: (goal: Goal) => void; focused: Overview["unifiedGoals"][number] | undefined }) {
  return <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {goals.map((item) => <GoalResultCard key={item.goal} item={item} focused={focusGoal === item.goal} onFocus={() => onFocusGoal(item.goal)} />)}
    {!focused && <p className="sm:col-span-2 xl:col-span-4 rounded-lg bg-muted/20 px-4 py-12 text-center text-sm text-muted-foreground">No comparable outcome is reported for this selection.</p>}
  </div>;
}

function GoalResultCard({ item, focused, onFocus }: { item: Overview["unifiedGoals"][number]; focused: boolean; onFocus: () => void }) {
  const total = item.platforms.reduce((sum, platform) => sum + platform.value, 0);
  const chartData = item.platforms.map(({ platform, value }) => ({ label: platform, value, color: platformPalette[platform] }));
  return <article className={`min-w-0 rounded-xl border p-3 shadow-sm transition-colors ${goalSurface[item.goal]} ${focused ? "ring-1 ring-primary/35" : "hover:shadow-md"}`}><button type="button" onClick={onFocus} className="w-full text-left"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{item.goal}</h3><span className="text-[11px] text-muted-foreground">{focused ? "Focused" : "Details"}</span></div><p className="mt-1 text-xl font-semibold tabular-nums">{compactCount(item.value)}</p><p className="text-[11px] text-muted-foreground">{item.label}</p><p className={`mt-2 text-xs font-medium ${item.value - item.previous >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{signed(item.value - item.previous)} vs previous</p></button><div className="mt-3 flex justify-center"><PieChart data={chartData} size={170} innerRadius={48} hoverOffset={7} padAngle={0.018} className="max-w-full"><PieTicks count={72} hoverEffect="tick" strokeWidth={3} sliceGap={1} /><PieCenter defaultLabel={item.label} formatOptions={{ notation: "compact", maximumFractionDigits: 1 }} /></PieChart></div><ul aria-label={`${item.goal} platform breakdown`} className="mt-2 space-y-1.5 border-t border-current/10 pt-3 text-xs">{item.platforms.map(({ platform, value }) => <li key={platform} className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5"><span className={`size-2 shrink-0 rounded-full${platform === "Snapchat" ? " ring-1 ring-inset ring-yellow-700/70" : ""}`} style={{ backgroundColor: platformPalette[platform] }} />{platform}</span><span className="shrink-0 tabular-nums text-muted-foreground">{compactCount(value)} · {total ? `${Math.round(value / total * 100)}%` : "0%"}</span></li>)}</ul></article>;
}

function SourcesView({ rows }: { rows: Overview["sources"] }) {
  return <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(["Sales", "Leads", "Traffic", "Awareness"] as const).map((goal) => <SourceGoalCard key={goal} goal={goal} rows={rows.filter((row) => row.goal === goal)} />)}</div>;
}

function SourceGoalCard({ goal, rows }: { goal: Goal; rows: Overview["sources"] }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const previous = rows.reduce((sum, row) => sum + row.previousValue, 0);
  const series = rows.map((row, index) => ({ dataKey: `source${index}`, label: `${row.source} · ${row.platform}`, color: platformPalette[row.platform], emphasize: true }));
  const data = [{ goal, ...Object.fromEntries(rows.map((row, index) => [`source${index}`, row.value])) }];
  const metricLabel = goal === "Sales" ? "tracked purchases" : goal === "Leads" ? "tracked leads" : goal === "Traffic" ? "tracked sessions" : "impressions";
  return <article className={`min-w-0 rounded-xl border p-3 shadow-sm ${goalSurface[goal]}`}><div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">{goal}</h3><span className="text-[11px] text-muted-foreground">Sources</span></div><p className="mt-1 text-xl font-semibold tabular-nums">{rows.length ? compactCount(total) : "—"}</p><p className="text-[11px] text-muted-foreground">{metricLabel}</p>{rows.length ? <p className={`mt-2 text-xs font-medium ${total - previous >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{signed(total - previous)} vs previous</p> : <p className="mt-2 text-xs text-muted-foreground">Breakdown unavailable</p>}{rows.length ? <><div className="mt-3 flex justify-center"><RadialChart data={data} xDataKey="goal" series={series} orientation="angular" angleType="band" startAngle={-90} endAngle={90} maxValue={total} ringGap={0} fitArc layout={{ center: 0.62, bandInner: 0.66, bandOuter: 0.9 }}><RadialRingBar cornerRadius={4} segmentGap={3} track trackOpacity={0.08} /><RadialCenter>{() => <><span className="text-lg font-semibold tabular-nums">{compactCount(total)}</span><span className="text-[10px] text-muted-foreground">{metricLabel}</span></>}</RadialCenter><RadialLegend className="mt-3 flex-col items-start gap-1.5" formatValue={compactCount} /></RadialChart></div></> : <Empty text="No source data for this scope." />}</article>;
}

function Empty({ text }: { text: string }) { return <p className="py-16 text-center text-sm text-muted-foreground">{text}</p>; }
