import { randomBytes } from 'node:crypto';
import { encryptAdToken } from './ads.crypto.js';
import { AdsSyncProcessor } from './ads-sync.processor.js';
import { AdsJobName } from './ads-sync.service.js';

describe('AdsSyncProcessor', () => {
  it('simulates a test-account sync only for rangeTo without decrypting or calling Meta', async () => {
    const run = {
      id: 'test-run',
      accountConnectionId: 'test-account',
      trigger: 'MANUAL',
      rangeFrom: new Date('2026-09-02T00:00:00Z'),
      rangeTo: new Date('2026-11-30T00:00:00Z'),
    };
    const account = {
      id: 'test-account', merchantId: 'merchant-1', externalAccountId: 'test-meta-merchant-1',
      currency: 'MAD', isTestAccount: true, status: 'CONNECTED',
      authorization: { status: 'CONNECTED', accessTokenEncrypted: 'not-a-real-token' },
    };
    const repository = {
      startSyncRun: vi.fn().mockResolvedValue(run),
      findAccountForSync: vi.fn().mockResolvedValue(account),
      syncMetaTestAccountDay: vi.fn().mockResolvedValue({ campaigns: 5, metrics: 5 }),
      finishSyncRun: vi.fn().mockResolvedValue(undefined),
      markAccountSynced: vi.fn().mockResolvedValue(undefined),
    };
    const provider = {
      listCampaigns: vi.fn(),
      getAccountCampaignInsights: vi.fn(),
    };
    const processor = new AdsSyncProcessor(
      repository as never,
      provider as never,
      { get: vi.fn() } as never,
      {} as never,
    );

    await processor.process({ name: AdsJobName.ACCOUNT, data: { syncRunId: run.id } } as never);

    expect(repository.syncMetaTestAccountDay).toHaveBeenCalledWith(account, '2026-11-30');
    expect(provider.listCampaigns).not.toHaveBeenCalled();
    expect(provider.getAccountCampaignInsights).not.toHaveBeenCalled();
    expect(repository.finishSyncRun).toHaveBeenCalledWith(run.id, 'SUCCEEDED', undefined, { campaigns: 5, metrics: 5 });
    expect(repository.markAccountSynced).toHaveBeenCalledWith(account.id, true);
  });

  it('fetches one account-level campaign report and stores the complete response', async () => {
    const key = randomBytes(32);
    const run = {
      id: 'run-1',
      accountConnectionId: 'account-1',
      trigger: 'SCHEDULED',
      rangeFrom: new Date('2026-11-29T00:00:00Z'),
      rangeTo: new Date('2026-11-29T00:00:00Z'),
    };
    const account = {
      id: 'account-1',
      merchantId: 'merchant-1',
      externalAccountId: 'act_123',
      currency: 'USD',
      status: 'CONNECTED',
      authorization: {
        status: 'CONNECTED',
        accessTokenEncrypted: encryptAdToken('token', key),
      },
    };
    const insight = {
      campaign_id: 'campaign-1',
      date_start: '2026-11-29',
      date_stop: '2026-11-29',
      raw: { spend: '1.25', impressions: '5' },
    };
    const repository = {
      startSyncRun: vi.fn().mockResolvedValue(run),
      findAccountForSync: vi.fn().mockResolvedValue(account),
      upsertAccountCampaignInsights: vi.fn().mockResolvedValue(undefined),
      finishSyncRun: vi.fn().mockResolvedValue(undefined),
      markAccountSynced: vi.fn().mockResolvedValue(undefined),
    };
    const provider = {
      listCampaigns: vi
        .fn()
        .mockResolvedValue([{ id: 'campaign-1', name: 'Sale' }]),
      getAccountCampaignInsights: vi.fn().mockResolvedValue([insight]),
    };
    const config = {
      get: vi.fn((keyName: string) =>
        keyName === 'META_TOKEN_ENCRYPTION_KEY'
          ? key.toString('base64')
          : undefined,
      ),
    };
    const processor = new AdsSyncProcessor(
      repository as never,
      provider as never,
      config as never,
      {} as never,
    );

    await processor.process({
      name: AdsJobName.ACCOUNT,
      data: { syncRunId: run.id },
    } as never);

    expect(provider.getAccountCampaignInsights).toHaveBeenCalledWith(
      'token',
      'act_123',
      '2026-11-29',
      '2026-11-29',
    );
    expect(provider.listCampaigns).not.toHaveBeenCalled();
    expect(repository.upsertAccountCampaignInsights).toHaveBeenCalledWith(
      account,
      [],
      [insight],
    );
    expect(repository.finishSyncRun).toHaveBeenCalledWith(
      run.id,
      'SUCCEEDED',
      undefined,
      { campaigns: 1, metrics: 1 },
    );
  });
});
