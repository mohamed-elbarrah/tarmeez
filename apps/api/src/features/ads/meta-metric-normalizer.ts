export interface NormalizedMetaInsight {
  campaignId: string;
  reportDate: string;
  currency: string | null;
  spend: string | null;
  cpc: string | null;
  cpm: string | null;
  ctr: string | null;
  impressions: string | null;
  reach: string | null;
  frequency: string | null;
  clicks: string | null;
  inlineLinkClicks: string | null;
  outboundClicks: string | null;
  reportedPurchases: string | null;
  reportedPurchaseValue: string | null;
  reportedLeads: string | null;
  reportedAppInstalls: string | null;
  providerReportedPurchaseRoas: string | null;
  clickDefinition: string;
  actionCounts: Record<string, string>;
  actionValues: Record<string, string>;
  actionCosts: Record<string, string>;
  attributionSetting: string | null;
  raw: Record<string, unknown>;
}

const PURCHASE_ACTION_TYPES = [
  'purchase',
  'omni_purchase',
  'offsite_conversion.fb_pixel_purchase',
  'onsite_conversion.purchase',
];
const LEAD_ACTION_TYPES = [
  'lead',
  'offsite_conversion.fb_pixel_lead',
  'onsite_conversion.lead_grouped',
];
const APP_INSTALL_ACTION_TYPES = ['mobile_app_install', 'omni_app_install'];

export function normalizeMetaInsight(
  raw: Record<string, unknown>,
  campaignId: string,
  reportDate: string,
  accountCurrency: string | null,
): NormalizedMetaInsight {
  const actions = actionMap(raw.actions);
  const values = actionMap(raw.action_values);
  const costs = actionMap(raw.cost_per_action_type);
  return {
    campaignId,
    reportDate,
    currency: optionalString(raw.account_currency) ?? accountCurrency,
    spend: optionalDecimal(raw.spend),
    cpc: optionalDecimal(raw.cpc),
    cpm: optionalDecimal(raw.cpm),
    ctr: optionalDecimal(raw.ctr),
    impressions: optionalCount(raw.impressions),
    reach: optionalCount(raw.reach),
    frequency: optionalDecimal(raw.frequency),
    clicks: optionalCount(raw.clicks),
    inlineLinkClicks: optionalCount(raw.inline_link_clicks),
    outboundClicks: optionalCount(
      actionValue(raw.outbound_clicks, ['outbound_click']),
    ),
    reportedPurchases: firstAction(actions, PURCHASE_ACTION_TYPES),
    reportedPurchaseValue: firstAction(values, PURCHASE_ACTION_TYPES),
    reportedLeads: firstAction(actions, LEAD_ACTION_TYPES),
    reportedAppInstalls: firstAction(actions, APP_INSTALL_ACTION_TYPES),
    providerReportedPurchaseRoas: optionalDecimal(
      actionValue(raw.purchase_roas, ['purchase']) ??
        firstArrayValue(raw.purchase_roas),
    ),
    clickDefinition:
      raw.outbound_clicks !== undefined
        ? 'META_ALL_CLICKS'
        : raw.inline_link_clicks !== undefined
          ? 'META_INLINE_LINK_CLICKS'
          : 'META_ALL_CLICKS',
    actionCounts: actions,
    actionValues: values,
    actionCosts: costs,
    attributionSetting: optionalString(raw.attribution_setting) ?? null,
    raw,
  };
}

function actionMap(value: unknown): Record<string, string> {
  if (!Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.action_type !== 'string') continue;
    const normalized = optionalDecimal(entry.value);
    if (normalized !== null) result[entry.action_type] = normalized;
  }
  return result;
}

function firstAction(
  actions: Record<string, string>,
  keys: string[],
): string | null {
  for (const key of keys) if (actions[key] !== undefined) return actions[key];
  return null;
}

function actionValue(value: unknown, keys: string[]): unknown {
  if (!Array.isArray(value)) return undefined;
  for (const entry of value) {
    if (
      isRecord(entry) &&
      typeof entry.action_type === 'string' &&
      keys.includes(entry.action_type)
    )
      return entry.value;
  }
  return undefined;
}

function firstArrayValue(value: unknown): unknown {
  if (!Array.isArray(value)) return undefined;
  const first = value.find(isRecord);
  return first?.value;
}

function optionalCount(value: unknown): string | null {
  const parsed = numericString(value);
  return parsed !== null && /^\d+$/.test(parsed) ? parsed : null;
}

function optionalDecimal(value: unknown): string | null {
  const parsed = numericString(value);
  return parsed !== null && /^\d+(\.\d+)?$/.test(parsed) ? parsed : null;
}

function numericString(value: unknown): string | null {
  if (typeof value === 'number')
    return Number.isFinite(value) && value >= 0 ? String(value) : null;
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return /^\d+(\.\d+)?$/.test(normalized) ? normalized : null;
}

function optionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized || null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
