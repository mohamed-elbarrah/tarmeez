"use client";

import { useState } from "react";
import { useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import PieCenter from "@/components/charts/pie-center";
import PieChart from "@/components/charts/pie-chart";
import PieSlice from "@/components/charts/pie-slice";
import { compactCount, count } from "./overview-format";
import type { Overview } from "./overview-report";

type Group = Overview["audienceGroups"][number];
type Breakdown = Group["breakdowns"][number];
const populationMetrics = ["visitors", "leads", "customers"] as const;
const dimensions = {
  age: { title: "Age", surface: "border-violet-200/80 bg-violet-50/55 dark:border-violet-400/20 dark:bg-violet-950/15" },
  gender: { title: "Gender", surface: "border-rose-200/80 bg-rose-50/55 dark:border-rose-400/20 dark:bg-rose-950/15" },
  device: { title: "Device", surface: "border-sky-200/80 bg-sky-50/55 dark:border-sky-400/20 dark:bg-sky-950/15" },
  region: { title: "Region", surface: "border-teal-200/80 bg-teal-50/55 dark:border-teal-400/20 dark:bg-teal-950/15" },
} as const;
const categoryColors = ["#6d52d9", "#008888", "#c66c14", "#d04579", "#577dd4"];
const share = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const selectStyle = "min-h-11 w-full min-w-0 rounded-md border bg-card px-3 text-sm text-foreground";

export function AudienceOverview({ groups }: { groups: readonly Group[] }) {
  const t = useTranslations("Ads.audience");
  const [preferredPopulation, setPopulation] = useState<Group["metric"]>("visitors");
  const [preferredGroup, setGroup] = useState("");
  const populations = populationMetrics.filter((metric) => groups.some((group) => group.metric === metric));
  const population = populations.includes(preferredPopulation) ? preferredPopulation : populations[0];
  const matching = groups.filter((group) => group.metric === population);
  const group = matching.find(({ id }) => id === preferredGroup) ?? matching[0];
  const tAds = useTranslations("Ads");
  const groupLabel = (item: Group) => `${item.platform} · ${item.accountName} · ${tAds(`goals.${item.goal}`)}`;

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-48">
            <h3 className="text-sm font-semibold">{t("profile")}</h3>
          <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
            {group ? `${t(`population.${group.metric}`)} · ${groupLabel(group)}` : t("noData")}
          </p>
          {matching.length > 1 && <p className="mt-1 text-xs text-muted-foreground">{t("oneGroup")}</p>}
        </div>
        {population && <label className="grid w-full gap-1 text-xs font-medium text-muted-foreground sm:w-auto">
          {t("populationLabel")}
          <select className={selectStyle} value={population} onChange={(event) => setPopulation(event.target.value as Group["metric"])}>
            {populations.map((metric) => <option key={metric} value={metric}>{t(`population.${metric}`)}</option>)}
          </select>
        </label>}
        {matching.length > 1 && <label className="grid w-full max-w-full gap-1 text-xs font-medium text-muted-foreground sm:w-auto">
          {t("reportingGroup")}
          <select className={selectStyle} value={group.id} onChange={(event) => setGroup(event.target.value)}>
            {matching.map((item) => <option key={item.id} value={item.id}>{groupLabel(item)}</option>)}
          </select>
        </label>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(dimensions) as Breakdown["dimension"][]).map((dimension) => (
          <AudienceCard key={`${group?.id ?? "empty"}:${dimension}`} dimension={dimension} breakdown={group?.breakdowns.find((item) => item.dimension === dimension)} />
        ))}
      </div>
    </div>
  );
}

function AudienceCard({ dimension, breakdown }: { dimension: Breakdown["dimension"]; breakdown?: Breakdown }) {
  const t = useTranslations("Ads.audience");
  const [hovered, setHovered] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const { surface } = dimensions[dimension];
  const total = breakdown?.total ?? null;
  const unknown = breakdown?.items.find(({ label }) => label === "Unknown");
  let items = (breakdown?.items ?? []).filter(({ label }) => label !== "Unknown").map((item) => ({ ...item, label: translateAudienceLabel(item.label, dimension, t) }));
  if (dimension === "age") {
    items.sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
  } else {
    items.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  }
  if (dimension === "region") {
    const named = items.filter(({ label }) => label !== t("otherRegions"));
    const other = items.filter(({ label }) => label === t("otherRegions")).concat(named.slice(4));
    items = named.slice(0, 4);
    if (other.length) items.push({ label: t("otherRegions"), value: other.reduce((sum, item) => sum + item.value, 0) });
  }
  if (unknown) items.push({ ...unknown, label: t("unknown") });
  const data = items.map((item, index) => ({ ...item, color: item.label === t("unknown") || item.label === t("otherRegions") ? "#82909d" : categoryColors[index % categoryColors.length] }));
  const active = hovered === null ? null : data[hovered];

  return (
    <article className={`min-w-0 rounded-xl border p-3 shadow-sm ${surface}`}>
      <h4 className="text-sm font-semibold">{t(`dimension.${dimension}`)}</h4>
      {total !== null && total > 0 && <>
        <div dir="ltr" className="mx-auto mt-2 w-full max-w-[10.5rem]" aria-hidden="true">
          <PieChart data={data} innerRadius={43} hoverOffset={8} cornerRadius={3} padAngle={data.filter(({ value }) => value > 0).length > 1 ? 0.025 : 0} hoveredIndex={active ? hovered : null} onHoverChange={setHovered}>
            {data.map(({ label, value }, index) => value > 0 && <PieSlice key={label} index={index} hoverEffect={reducedMotion ? "none" : "grow"} animate={!reducedMotion} />)}
            <PieCenter>{() => <div className="text-center">
              <div className="text-lg font-semibold tabular-nums">{compactCount(active?.value ?? total)}</div>
              <div className="text-[11px] text-muted-foreground">{active ? share.format(active.value / total) : t("records")}</div>
            </div>}</PieCenter>
          </PieChart>
        </div>
        <ul aria-label={t("breakdown", { dimension: t(`dimension.${dimension}`), count: count(total) })} className="mt-2 space-y-1 border-t pt-2 text-xs">
          {data.map(({ label, value, color }, index) => (
            <li key={label} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} className={`flex items-start justify-between gap-2 rounded px-1 py-1 ${hovered === index ? "bg-foreground/5" : ""}`}>
              <span className="flex min-w-0 items-start gap-1.5"><span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />{label}</span>
              <span dir="ltr" className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">{count(value)} · {share.format(value / total)}</span>
            </li>
          ))}
        </ul>
      </>}
      {(total === null || total === 0) && <p className="grid min-h-40 place-items-center text-center text-sm text-muted-foreground">
        {total === null ? t("notReported") : t("noRecords")}
      </p>}
    </article>
  );
}

function translateAudienceLabel(label: string, dimension: Breakdown["dimension"], t: ReturnType<typeof useTranslations<"Ads.audience">>) {
  const key = label.toLowerCase().replaceAll(" ", "");
  if (["women", "men", "mobile", "desktop", "tablet"].includes(key)) return t(`categories.${key}` as "categories.women" | "categories.men" | "categories.mobile" | "categories.desktop" | "categories.tablet");
  if (key === "otherregions") return t("otherRegions");
  if (dimension === "age" || dimension === "region") return label;
  return label;
}
