export type CanonicalAdsGoal =
  | 'SALES'
  | 'LEADS'
  | 'TRAFFIC'
  | 'AWARENESS'
  | 'ENGAGEMENT'
  | 'APP_PROMOTION'
  | 'UNKNOWN';

const objectiveGroups: Record<
  Exclude<CanonicalAdsGoal, 'UNKNOWN'>,
  string[]
> = {
  SALES: ['OUTCOME_SALES', 'CONVERSIONS', 'PRODUCT_CATALOG_SALES', 'SALES'],
  LEADS: ['OUTCOME_LEADS', 'LEAD_GENERATION', 'LEADS'],
  TRAFFIC: ['OUTCOME_TRAFFIC', 'LINK_CLICKS', 'TRAFFIC'],
  AWARENESS: ['OUTCOME_AWARENESS', 'BRAND_AWARENESS', 'REACH', 'AWARENESS'],
  ENGAGEMENT: ['OUTCOME_ENGAGEMENT', 'POST_ENGAGEMENT', 'ENGAGEMENT'],
  APP_PROMOTION: [
    'OUTCOME_APP_PROMOTION',
    'APP_PROMOTION',
    'MOBILE_APP_INSTALLS',
  ],
};

export function normalizeAdsGoal(
  objective: string | null | undefined,
): CanonicalAdsGoal {
  const normalized = objective?.trim().toUpperCase();
  if (!normalized) return 'UNKNOWN';
  for (const [goal, objectives] of Object.entries(objectiveGroups) as [
    Exclude<CanonicalAdsGoal, 'UNKNOWN'>,
    string[],
  ][]) {
    if (objectives.includes(normalized)) return goal;
  }
  return 'UNKNOWN';
}
