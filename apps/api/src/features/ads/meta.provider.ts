import { Injectable, ServiceUnavailableException } from '@nestjs/common';

const GRAPH_BASE = 'https://graph.facebook.com/v27.0';
const META_AUTH_URL = 'https://www.facebook.com/v27.0/dialog/oauth';

export interface MetaTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}
export interface MetaAdAccount {
  id: string;
  name?: string;
  currency?: string;
  timezone_name?: string;
}
export interface MetaCampaign {
  id: string;
  name?: string;
  objective?: string;
  status?: string;
  configured_status?: string;
  effective_status?: string;
  updated_time?: string;
}
export interface MetaCampaignInsight {
  campaign_id: string;
  date_start: string;
  date_stop: string;
  raw: Record<string, unknown>;
}

@Injectable()
export class MetaProvider {
  buildAuthorizationUrl(input: {
    appId: string;
    redirectUri: string;
    state: string;
  }): URL {
    const url = new URL(META_AUTH_URL);
    url.searchParams.set('client_id', input.appId);
    url.searchParams.set('redirect_uri', input.redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'ads_read,ads_management');
    url.searchParams.set('state', input.state);
    return url;
  }

  async exchangeCode(
    code: string,
    appId: string,
    appSecret: string,
    redirectUri: string,
  ): Promise<MetaTokenResponse> {
    const url = new URL(`${GRAPH_BASE}/oauth/access_token`);
    url.searchParams.set('client_id', appId);
    url.searchParams.set('client_secret', appSecret);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('code', code);
    const payload = await this.request(url);
    if (!isRecord(payload) || typeof payload.access_token !== 'string')
      throw new MetaProviderError('META_OAUTH_FAILED');
    return {
      access_token: payload.access_token,
      ...(typeof payload.expires_in === 'number'
        ? { expires_in: payload.expires_in }
        : {}),
    };
  }

  async listAdAccounts(token: string): Promise<MetaAdAccount[]> {
    const payload = await this.paginate(
      '/me/adaccounts',
      token,
      'id,name,currency,timezone_name',
    );
    return payload
      .map((item): MetaAdAccount => ({
        id: stringValue(item.id),
        name: optionalString(item.name),
        currency: optionalString(item.currency),
        timezone_name: optionalString(item.timezone_name),
      }))
      .filter((item) => Boolean(item.id));
  }

  async listCampaigns(
    token: string,
    accountId: string,
  ): Promise<MetaCampaign[]> {
    const payload = await this.paginate(
      `/${adAccountPath(accountId)}/campaigns`,
      token,
      'id,name,objective,status,configured_status,effective_status,updated_time',
    );
    return payload
      .map((item): MetaCampaign => ({
        id: stringValue(item.id),
        name: optionalString(item.name),
        objective: optionalString(item.objective),
        status: optionalString(item.status),
        configured_status: optionalString(item.configured_status),
        effective_status: optionalString(item.effective_status),
        updated_time: optionalString(item.updated_time),
      }))
      .filter((item) => Boolean(item.id));
  }

  async updateCampaignStatus(
    token: string,
    campaignId: string,
    status: 'ACTIVE' | 'PAUSED',
  ): Promise<void> {
    const response = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(campaignId)}`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ status }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok || !isRecord(payload) || payload.success !== true)
      throw new MetaProviderError(
        metaErrorCode(payload) ?? 'META_STATUS_UPDATE_FAILED',
      );
  }

  async getCampaign(token: string, campaignId: string): Promise<MetaCampaign> {
    const payload = await this.request(
      `${GRAPH_BASE}/${encodeURIComponent(campaignId)}?fields=id,name,objective,status,configured_status,effective_status,updated_time`,
      token,
    );
    if (!isRecord(payload) || typeof payload.id !== 'string')
      throw new MetaProviderError('META_CAMPAIGN_NOT_FOUND');
    return {
      id: payload.id,
      name: optionalString(payload.name),
      objective: optionalString(payload.objective),
      status: optionalString(payload.status),
      configured_status: optionalString(payload.configured_status),
      effective_status: optionalString(payload.effective_status),
      updated_time: optionalString(payload.updated_time),
    };
  }

  async getAccountCampaignInsights(
    token: string,
    accountId: string,
    from: string,
    to: string,
  ): Promise<MetaCampaignInsight[]> {
    const url = new URL(`${GRAPH_BASE}/${adAccountPath(accountId)}/insights`);
    url.searchParams.set(
      'fields',
      'campaign_id,campaign_name,objective,optimization_goal,account_currency,attribution_setting,date_start,date_stop,spend,impressions,reach,frequency,clicks,unique_clicks,inline_link_clicks,outbound_clicks,cpc,cpm,ctr,actions,action_values,results,cost_per_result,cost_per_action_type,purchase_roas,website_purchase_roas,mobile_app_purchase_roas,video_play_actions,video_p25_watched_actions,video_p50_watched_actions,video_p75_watched_actions,video_p100_watched_actions,video_30_sec_watched_actions',
    );
    url.searchParams.set('level', 'campaign');
    url.searchParams.set(
      'time_range',
      JSON.stringify({ since: from, until: to }),
    );
    url.searchParams.set('time_increment', '1');
    const rows = await this.paginateUrl(url, token);
    return rows.map((row) => {
      const campaignId = stringValue(row.campaign_id);
      const dateStart = stringValue(row.date_start);
      const dateStop = stringValue(row.date_stop);
      if (!campaignId || !isDateOnly(dateStart) || !isDateOnly(dateStop))
        throw new MetaProviderError('META_INVALID_INSIGHT_ROW');
      return {
        campaign_id: campaignId,
        date_start: dateStart,
        date_stop: dateStop,
        raw: row,
      };
    });
  }

  private async paginate(
    path: string,
    token: string,
    fields: string,
  ): Promise<Record<string, unknown>[]> {
    const url = new URL(`${GRAPH_BASE}${path}`);
    url.searchParams.set('fields', fields);
    url.searchParams.set('limit', '100');
    return this.paginateUrl(url, token);
  }

  private async paginateUrl(
    initialUrl: URL,
    token: string,
  ): Promise<Record<string, unknown>[]> {
    const records: Record<string, unknown>[] = [];
    let next: URL | undefined = initialUrl;
    const visited = new Set<string>();
    for (let page = 0; next && page < 100; page += 1) {
      assertTrustedMetaUrl(next);
      const key = next.toString();
      if (visited.has(key))
        throw new MetaProviderError('META_PAGINATION_CYCLE');
      visited.add(key);
      const payload = await this.request(next, token);
      if (!isRecord(payload) || !Array.isArray(payload.data))
        throw new MetaProviderError('META_INVALID_RESPONSE');
      if (!payload.data.every(isRecord))
        throw new MetaProviderError('META_INVALID_RESPONSE');
      records.push(...payload.data);
      next =
        isRecord(payload.paging) && typeof payload.paging.next === 'string'
          ? new URL(payload.paging.next)
          : undefined;
    }
    if (next) throw new MetaProviderError('META_PAGINATION_LIMIT');
    return records;
  }

  private async request(input: string | URL, token?: string): Promise<unknown> {
    try {
      const url = new URL(input);
      if (token) url.searchParams.set('access_token', token);
      const response = await fetch(url, {
        redirect: 'error',
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok)
        throw new MetaProviderError(
          metaErrorCode(payload) ??
            (response.status === 401
              ? 'META_TOKEN_INVALID'
              : 'META_REQUEST_FAILED'),
        );
      return payload;
    } catch (error) {
      if (error instanceof MetaProviderError) throw error;
      throw new ServiceUnavailableException('Meta API unavailable');
    }
  }
}

export class MetaProviderError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'MetaProviderError';
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function stringValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '';
}
function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}
function adAccountPath(accountId: string): string {
  return accountId.startsWith('act_') ? accountId : `act_${accountId}`;
}
function isDateOnly(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
}
function assertTrustedMetaUrl(url: URL): void {
  if (
    url.protocol !== 'https:' ||
    url.origin !== 'https://graph.facebook.com' ||
    !url.pathname.startsWith('/v27.0/')
  )
    throw new MetaProviderError('META_INVALID_PAGINATION_URL');
}
function metaErrorCode(payload: unknown): string | undefined {
  if (!isRecord(payload) || !isRecord(payload.error)) return undefined;
  const code = payload.error.code;
  if (code === 190) return 'META_TOKEN_INVALID';
  if (code === 4 || code === 17 || code === 613 || code === 80004)
    return 'META_RATE_LIMITED';
  return 'META_REQUEST_FAILED';
}
