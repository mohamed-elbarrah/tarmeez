import type { MetaCampaignInsight } from './meta.provider.js';

export const metaTestCampaigns = [
  { id: '120210000001', name: 'حملة مبيعات - متجر إلكتروني', objective: 'OUTCOME_SALES', baseSpend: 650, activeDaysRatio: 0.95, kind: 'sales' },
  { id: '120210000002', name: 'حملة عقارات - عملاء محتملين', objective: 'OUTCOME_LEADS', baseSpend: 320, activeDaysRatio: 0.85, kind: 'leads' },
  { id: '120210000003', name: 'حملة زيارات المدونة', objective: 'OUTCOME_TRAFFIC', baseSpend: 140, activeDaysRatio: 0.70, kind: 'traffic' },
  { id: '120210000004', name: 'حملة تفاعل مع الريلز', objective: 'OUTCOME_ENGAGEMENT', baseSpend: 110, activeDaysRatio: 0.80, kind: 'engagement' },
  { id: '120210000005', name: 'حملة وعي بالعلامة التجارية', objective: 'OUTCOME_AWARENESS', baseSpend: 180, activeDaysRatio: 0.60, kind: 'awareness' },
  { id: '120210000006', name: 'حملة تثبيت التطبيق - أندرويد', objective: 'OUTCOME_APP_PROMOTION', baseSpend: 400, activeDaysRatio: 0.90, kind: 'app' },
] as const;

type TestCampaign = (typeof metaTestCampaigns)[number];
type MetaAction = { action_type: string; value: string };

export function generateTestCampaignInsights(
  date: string,
  externalAccountId: string,
  random: () => number = Math.random,
): MetaCampaignInsight[] {
  return metaTestCampaigns.flatMap((campaign) => {
    if (random() > campaign.activeDaysRatio) return [];
    return [createInsight(campaign, date, externalAccountId, random)];
  });
}

function createInsight(campaign: TestCampaign, date: string, externalAccountId: string, random: () => number): MetaCampaignInsight {
  const spend = +(campaign.baseSpend * between(0.7, 1.3, random)).toFixed(2);
  const cpm = between(15, 30, random);
  const impressions = Math.floor((spend / cpm) * 1000);
  const reach = Math.floor(impressions * between(0.72, 0.90, random));
  const frequency = +(impressions / reach).toFixed(6);
  const ctr = between(1.2, 4.0, random);
  const clicks = Math.max(1, Math.floor((impressions * ctr) / 100));
  const inlineLinkClicks = Math.max(1, Math.floor(clicks * 0.7));
  const actions: MetaAction[] = [
    { action_type: 'page_engagement', value: Math.floor(clicks * 1.2).toString() },
    { action_type: 'link_click', value: inlineLinkClicks.toString() },
  ];
  const costPerActionType: MetaAction[] = [
    { action_type: 'link_click', value: (spend / inlineLinkClicks).toFixed(6) },
  ];
  const row: Record<string, unknown> = {
    date_start: date,
    date_stop: date,
    account_id: externalAccountId,
    account_currency: 'MAD',
    campaign_id: campaign.id,
    campaign_name: campaign.name,
    objective: campaign.objective,
    spend: spend.toFixed(2),
    impressions: impressions.toString(),
    reach: reach.toString(),
    frequency: frequency.toString(),
    clicks: clicks.toString(),
    inline_link_clicks: inlineLinkClicks.toString(),
    cpc: (spend / clicks).toFixed(6),
    cpm: cpm.toFixed(6),
    ctr: ctr.toFixed(6),
    actions,
    cost_per_action_type: costPerActionType,
  };

  addObjectiveActions(campaign, spend, inlineLinkClicks, actions, costPerActionType, row);
  return { campaign_id: campaign.id, date_start: date, date_stop: date, raw: row };
}

function addObjectiveActions(
  campaign: TestCampaign,
  spend: number,
  inlineLinkClicks: number,
  actions: MetaAction[],
  costs: MetaAction[],
  row: Record<string, unknown>,
): void {
  if (campaign.kind === 'sales') {
    const purchases = Math.max(1, Math.floor(inlineLinkClicks * 0.04));
    const purchaseValue = +(purchases * 220).toFixed(2);
    actions.push(
      { action_type: 'add_to_cart', value: (purchases * 3).toString() },
      { action_type: 'purchase', value: purchases.toString() },
      { action_type: 'omni_purchase', value: purchases.toString() },
    );
    row.action_values = [
      { action_type: 'purchase', value: purchaseValue.toFixed(2) },
      { action_type: 'omni_purchase', value: purchaseValue.toFixed(2) },
    ];
    costs.push({ action_type: 'purchase', value: (spend / purchases).toFixed(6) });
    row.purchase_roas = [{ action_type: 'omni_purchase', value: (purchaseValue / spend).toFixed(6) }];
  } else if (campaign.kind === 'leads') {
    addResult('lead', Math.max(1, Math.floor(inlineLinkClicks * 0.12)), spend, actions, costs);
  } else if (campaign.kind === 'app') {
    addResult('mobile_app_install', Math.max(1, Math.floor(inlineLinkClicks * 0.25)), spend, actions, costs);
  }
}

function addResult(type: string, result: number, spend: number, actions: MetaAction[], costs: MetaAction[]): void {
  actions.push({ action_type: type, value: result.toString() });
  costs.push({ action_type: type, value: (spend / result).toFixed(6) });
}

function between(min: number, max: number, random: () => number): number {
  return min + random() * (max - min);
}
