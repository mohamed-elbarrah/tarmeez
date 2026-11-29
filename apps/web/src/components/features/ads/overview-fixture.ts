import type { AdsReport, DailyReport } from "./overview-report";

const through = "2026-05-30";
const timeZone = "Asia/Riyadh";
const accounts: AdsReport["accounts"] = [
  { id: "meta-retail", platform: "Meta", name: "Retail ads", timeZone },
  { id: "meta-growth", platform: "Meta", name: "Growth ads", timeZone },
  { id: "google-search", platform: "Google", name: "Search account", timeZone },
  { id: "tiktok-studio", platform: "TikTok", name: "Creative studio", timeZone },
  { id: "snap-ksa", platform: "Snapchat", name: "Saudi campaigns", timeZone },
];

const campaigns: AdsReport["campaigns"] = [
  { id: "meta-sales", accountId: "meta-retail", name: "Summer collection", goal: "Sales", providerObjective: "OUTCOME_SALES" },
  { id: "meta-retargeting", accountId: "meta-retail", name: "Returning shoppers", goal: "Sales", providerObjective: "OUTCOME_SALES" },
  { id: "meta-leads", accountId: "meta-growth", name: "Early access signups", goal: "Leads", providerObjective: "OUTCOME_LEADS" },
  { id: "meta-traffic", accountId: "meta-growth", name: "Collection launch", goal: "Traffic", providerObjective: "OUTCOME_TRAFFIC" },
  { id: "google-sales", accountId: "google-search", name: "Brand search", goal: "Sales", providerObjective: "SALES" },
  { id: "google-traffic", accountId: "google-search", name: "Category search", goal: "Traffic", providerObjective: "WEBSITE_TRAFFIC" },
  { id: "google-leads", accountId: "google-search", name: "Product interest form", goal: "Leads", providerObjective: "LEADS" },
  { id: "tiktok-awareness", accountId: "tiktok-studio", name: "Creator launch", goal: "Awareness", providerObjective: "REACH" },
  { id: "tiktok-traffic", accountId: "tiktok-studio", name: "Creator discovery", goal: "Traffic", providerObjective: "TRAFFIC" },
  { id: "snap-awareness", accountId: "snap-ksa", name: "Summer awareness (image)", goal: "Awareness", providerObjective: "AWARENESS" },
  { id: "snap-traffic", accountId: "snap-ksa", name: "Weekend discovery", goal: "Traffic", providerObjective: "TRAFFIC" },
  { id: "tiktok-sales", accountId: "tiktok-studio", name: "Creator storefront", goal: "Sales", providerObjective: "SALES" },
  { id: "snap-sales", accountId: "snap-ksa", name: "Weekend shop", goal: "Sales", providerObjective: "SALES" },
];

// Stable synthetic provider inputs: each series varies independently, and zero is a reported value.
const daily: DailyReport[] = campaigns.flatMap((campaign, i) => Array.from({ length: 60 }, (_, day) => {
  const date = new Date(Date.UTC(2026, 4, day - 29)).toISOString().slice(0, 10);
  const metaSale = campaign.accountId === "meta-retail" && campaign.goal === "Sales";
  const purchases = metaSale ? (day * 7 + i * 3) % 9 : null;
  const demoRoas = campaign.id === "google-sales" ? 3.4 : campaign.id === "tiktok-sales" ? 2.3 : campaign.id === "snap-sales" ? 1.6 : null;
  // Meta Insights: outbound_clicks for the traffic example; clicks remains a distinct metric.
  // Snapchat campaign stats: swipes, separate from other providers' clicks.
  // TikTok clicks are left unmapped until the click definition is confirmed for the report.
  const clickBasis = campaign.id === "meta-traffic" ? "outboundClick"
    : campaign.accountId === "snap-ksa" ? "swipe" : campaign.accountId === "tiktok-studio" ? null : "adClick";
  return {
    campaignId: campaign.id, date, currency: "SAR", clickBasis,
    spendMinor: 6200 + i * 650 + ((day * 791 + i * 473) % 6200) + day * 23,
    impressions: 2600 + i * 460 + ((day * 977 + i * 193) % 3400) + day * 31,
    clicks: clickBasis == null ? null : 70 + i * 16 + ((day * 37 + i * 41) % 120) + day,
    reportedPurchases: purchases,
    reportedPurchaseValueMinor: purchases == null ? null : purchases * (8200 + ((day * 349 + i * 631) % 4400)),
    reportedRoas: demoRoas == null ? null : demoRoas + (((day * 7 + i) % 11) - 5) / 10,
    // Google Ads all_conversions scoped to a native LEAD_FORM_SUBMIT conversion action.
    leadFormSubmissions: campaign.id === "google-leads" ? (day * 5 + 2) % 7 : null,
  };
}));

// Mock Google Ads metrics.ctr account reports, normalized from a fraction to a percentage.
// https://github.com/googleapis/googleapis/blob/master/google/ads/googleads/v23/common/metrics.proto
const rates: AdsReport["rates"] = [
  { metric: "allClickCtr", accountId: "google-search", from: "2026-05-24", to: "2026-05-30", value: 3.23 },
  { metric: "allClickCtr", accountId: "google-search", from: "2026-05-17", to: "2026-05-23", value: 3.16 },
  { metric: "allClickCtr", accountId: "google-search", from: "2026-05-01", to: "2026-05-30", value: 3.18 },
  { metric: "allClickCtr", accountId: "google-search", from: "2026-04-01", to: "2026-04-30", value: 3.19 },
];

const sources: AdsReport["sources"] = [
  { source: "Paid social", platform: "Meta", accountId: "meta-growth", goal: "Leads", period: 30, value: 82, previousValue: 69, metric: "leads" },
  { source: "Creator referrals", platform: "Meta", accountId: "meta-growth", goal: "Leads", period: 30, value: 66, previousValue: 51, metric: "leads" },
  { source: "Google lead forms", platform: "Google", accountId: "google-search", goal: "Leads", period: 30, value: 92, previousValue: 77, metric: "leads" },
  { source: "Brand search", platform: "Google", accountId: "google-search", goal: "Sales", period: 30, value: 86, previousValue: 73, metric: "purchases" },
  { source: "Meta store ads", platform: "Meta", accountId: "meta-retail", goal: "Sales", period: 30, value: 154, previousValue: 132, metric: "purchases" },
  { source: "Category search", platform: "Google", accountId: "google-search", goal: "Traffic", period: 30, value: 2340, previousValue: 1980, metric: "sessions" },
  { source: "Short-form video", platform: "TikTok", accountId: "tiktok-studio", goal: "Traffic", period: 30, value: 1720, previousValue: 1840, metric: "sessions" },
  { source: "Meta website clicks", platform: "Meta", accountId: "meta-growth", goal: "Traffic", period: 30, value: 2680, previousValue: 2410, metric: "sessions" },
  { source: "Creator launch", platform: "TikTok", accountId: "tiktok-studio", goal: "Awareness", period: 30, value: 424600, previousValue: 402000, metric: "impressions" },
  { source: "Discover feed", platform: "Snapchat", accountId: "snap-ksa", goal: "Awareness", period: 30, value: 128400, previousValue: 111200, metric: "impressions" },
  { source: "Paid social", platform: "Meta", accountId: "meta-growth", goal: "Leads", period: 7, value: 34, previousValue: 29, metric: "leads" },
  { source: "Google lead forms", platform: "Google", accountId: "google-search", goal: "Leads", period: 7, value: 21, previousValue: 18, metric: "leads" },
  { source: "Brand search", platform: "Google", accountId: "google-search", goal: "Sales", period: 7, value: 21, previousValue: 18, metric: "purchases" },
  { source: "Meta store ads", platform: "Meta", accountId: "meta-retail", goal: "Sales", period: 7, value: 38, previousValue: 34, metric: "purchases" },
  { source: "Category search", platform: "Google", accountId: "google-search", goal: "Traffic", period: 7, value: 540, previousValue: 490, metric: "sessions" },
  { source: "Short-form video", platform: "TikTok", accountId: "tiktok-studio", goal: "Traffic", period: 7, value: 390, previousValue: 420, metric: "sessions" },
  { source: "Meta website clicks", platform: "Meta", accountId: "meta-growth", goal: "Traffic", period: 7, value: 620, previousValue: 580, metric: "sessions" },
  { source: "Creator launch", platform: "TikTok", accountId: "tiktok-studio", goal: "Awareness", period: 7, value: 98700, previousValue: 94100, metric: "impressions" },
  { source: "Discover feed", platform: "Snapchat", accountId: "snap-ksa", goal: "Awareness", period: 7, value: 29800, previousValue: 26400, metric: "impressions" },
];

type AudienceRow = AdsReport["audience"][number];
function audienceSnapshot(
  scope: Omit<AudienceRow, "dimension" | "label" | "value">,
  dimensions: Partial<Record<AudienceRow["dimension"], Record<string, number>>>,
): AudienceRow[] {
  return Object.entries(dimensions).flatMap(([dimension, buckets]) =>
    Object.entries(buckets).map(([label, value]) => ({ ...scope, dimension: dimension as AudienceRow["dimension"], label, value })),
  );
}

const metaAudience = { platform: "Meta", accountId: "meta-growth", goal: "Leads" } as const;
const googleAudience = { platform: "Google", accountId: "google-search", goal: "Traffic" } as const;
const audience: AdsReport["audience"] = [
  ...audienceSnapshot({ ...metaAudience, metric: "visitors", period: 30 }, {
    age: { "18–24": 220, "25–34": 380, "35–44": 250, "45+": 120, Unknown: 30 },
    gender: { Women: 540, Men: 420, Unknown: 40 },
    device: { Mobile: 780, Desktop: 170, Tablet: 50 },
    region: { Riyadh: 410, Jeddah: 270, Dammam: 180, "Other regions": 110, Unknown: 30 },
  }),
  ...audienceSnapshot({ ...metaAudience, metric: "visitors", period: 7 }, {
    age: { "18–24": 72, "25–34": 93, "35–44": 51, "45+": 27, Unknown: 7 },
    gender: { Women: 165, Men: 73, Unknown: 12 },
    device: { Mobile: 192, Desktop: 46, Tablet: 12 },
    region: { Riyadh: 112, Jeddah: 63, Dammam: 44, "Other regions": 24, Unknown: 7 },
  }),
  ...audienceSnapshot({ ...googleAudience, metric: "visitors", period: 30 }, {
    age: { "18–24": 310, "25–34": 350, "35–44": 210, "45+": 130 },
  }),
  ...audienceSnapshot({ ...metaAudience, metric: "leads", period: 30 }, {
    region: { Riyadh: 61, Jeddah: 41, Dammam: 26, "Other regions": 16, Unknown: 4 },
  }),
];

export const demoReport: AdsReport = { through, accounts, campaigns, daily, rates, sources, audience };
