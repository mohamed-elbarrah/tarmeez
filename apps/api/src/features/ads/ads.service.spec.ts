import { AdsService } from './ads.service.js';

describe('AdsService.syncAccount', () => {
  it('allows an owner to enqueue a test-account sync', async () => {
    const account = { id: 'test-account', isTestAccount: true, status: 'CONNECTED' };
    const repository = {
      findMembership: vi.fn().mockResolvedValue({ merchantId: 'merchant-1', role: 'OWNER', merchant: { status: 'ACTIVE' } }),
      findAccountForOwner: vi.fn().mockResolvedValue(account),
    };
    const sync = { enqueueAccount: vi.fn().mockResolvedValue({ queued: true, syncRunId: 'sync-1' }) };
    const service = new AdsService(repository as never, {} as never, {} as never, {} as never, sync as never, {} as never);

    await expect(service.syncAccount('owner-1', 'test-account')).resolves.toEqual({ queued: true, syncRunId: 'sync-1' });

    expect(sync.enqueueAccount).toHaveBeenCalledWith('owner-1', 'test-account', 'MANUAL');
  });
});
