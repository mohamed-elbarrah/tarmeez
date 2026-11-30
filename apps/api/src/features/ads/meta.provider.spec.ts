import { MetaProvider } from './meta.provider.js';

describe('MetaProvider', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses a Meta ad-account ID without duplicating the act_ prefix', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );

    await new MetaProvider().listCampaigns('access-token', 'act_123456789');

    const [requestUrl] = vi.mocked(fetch).mock.calls[0] as [URL, RequestInit];
    expect(requestUrl.pathname).toBe('/v27.0/act_123456789/campaigns');
  });

  it('adds the act_ prefix when Meta returns a numeric ad-account ID', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );

    await new MetaProvider().listCampaigns('access-token', '123456789');

    const [requestUrl] = vi.mocked(fetch).mock.calls[0] as [URL, RequestInit];
    expect(requestUrl.pathname).toBe('/v27.0/act_123456789/campaigns');
  });

  it('fetches campaign-level insights from the ad account and preserves all returned fields', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              campaign_id: 'campaign-1',
              date_start: '2026-11-29',
              date_stop: '2026-11-29',
              spend: '12.34',
              impressions: '80',
              clicks: '4',
              purchase_roas: [{ value: '2.5' }],
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const insights = await new MetaProvider().getAccountCampaignInsights(
      'access-token',
      'act_123456789',
      '2026-11-29',
      '2026-11-29',
    );

    const [requestUrl] = vi.mocked(fetch).mock.calls[0] as [URL, RequestInit];
    expect(requestUrl.pathname).toBe('/v27.0/act_123456789/insights');
    expect(requestUrl.searchParams.get('level')).toBe('campaign');
    expect(insights[0]?.campaign_id).toBe('campaign-1');
    expect(insights[0]?.raw).toMatchObject({
      spend: '12.34',
      purchase_roas: [{ value: '2.5' }],
    });
  });

  it('reads every page of account-level campaign insights', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                campaign_id: 'campaign-1',
                date_start: '2026-11-29',
                date_stop: '2026-11-29',
              },
            ],
            paging: {
              next: 'https://graph.facebook.com/v27.0/act_123456789/insights?after=cursor',
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                campaign_id: 'campaign-2',
                date_start: '2026-11-29',
                date_stop: '2026-11-29',
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const insights = await new MetaProvider().getAccountCampaignInsights(
      'access-token',
      '123456789',
      '2026-11-29',
      '2026-11-29',
    );

    expect(insights.map((item) => item.campaign_id)).toEqual([
      'campaign-1',
      'campaign-2',
    ]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('classifies Meta throttling errors for retry handling', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 4, message: 'Too many calls' } }),
        { status: 400 },
      ),
    );

    await expect(
      new MetaProvider().getAccountCampaignInsights(
        'access-token',
        '123456789',
        '2026-11-29',
        '2026-11-29',
      ),
    ).rejects.toMatchObject({ code: 'META_RATE_LIMITED' });
  });
});
