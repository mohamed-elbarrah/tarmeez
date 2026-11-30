import { AdsJobName, AdsSyncService } from './ads-sync.service.js';

describe('AdsSyncService scheduled sync', () => {
  it('registers a repeatable dispatcher using the configured interval', async () => {
    const queue = { upsertJobScheduler: vi.fn().mockResolvedValue(undefined) };
    const service = new AdsSyncService(
      {} as never,
      queue as never,
      {
        get: vi.fn((key: string) => (key === 'META_ENABLED' ? true : 60_000)),
      } as never,
    );

    await service.onModuleInit();

    expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
      'meta-account-sync-dispatcher',
      { every: 60_000 },
      expect.objectContaining({ name: AdsJobName.DISPATCH }),
    );
  });

  it('spreads due account jobs across the configured interval', async () => {
    const accounts = [
      { id: 'account-1', merchantId: 'merchant-1', reportingTimeZone: 'UTC' },
      { id: 'account-2', merchantId: 'merchant-2', reportingTimeZone: 'UTC' },
    ];
    const repository = {
      listConnectedAccountsForSync: vi.fn().mockResolvedValue(accounts),
      getOrCreateScheduledSyncRun: vi.fn(
        async ({ accountId }: { accountId: string }) => ({
          id: `run-${accountId}`,
          status: 'QUEUED',
        }),
      ),
    };
    const queue = { add: vi.fn().mockResolvedValue(undefined) };
    const service = new AdsSyncService(
      repository as never,
      queue as never,
      { get: vi.fn(() => 60_000) } as never,
    );

    await service.dispatchScheduledAccounts();

    expect(repository.getOrCreateScheduledSyncRun).toHaveBeenCalledTimes(2);
    expect(queue.add).toHaveBeenCalledTimes(2);
    expect(queue.add.mock.calls[0]?.[2]).toMatchObject({ delay: 0 });
    expect(queue.add.mock.calls[1]?.[2]).toMatchObject({ delay: 30_000 });
  });
});
