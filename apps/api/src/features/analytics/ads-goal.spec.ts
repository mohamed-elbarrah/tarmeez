import { normalizeAdsGoal } from './ads-goal.js';

describe('normalizeAdsGoal', () => {
  it.each([
    ['OUTCOME_SALES', 'SALES'],
    ['CONVERSIONS', 'SALES'],
    ['OUTCOME_LEADS', 'LEADS'],
    ['LEAD_GENERATION', 'LEADS'],
    ['OUTCOME_TRAFFIC', 'TRAFFIC'],
    ['LINK_CLICKS', 'TRAFFIC'],
    ['OUTCOME_AWARENESS', 'AWARENESS'],
    ['BRAND_AWARENESS', 'AWARENESS'],
    ['OUTCOME_ENGAGEMENT', 'ENGAGEMENT'],
    ['OUTCOME_APP_PROMOTION', 'APP_PROMOTION'],
    ['UNKNOWN_GOAL', 'UNKNOWN'],
  ])('maps provider objective %s to %s', (objective, goal) => {
    expect(normalizeAdsGoal(objective)).toBe(goal);
  });
});
