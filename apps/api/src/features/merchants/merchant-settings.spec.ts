import {
  MembershipRole,
  MerchantStatus,
} from '../../generated/prisma/client.js';
import { UpdateMerchantSettingsDto } from './dto/update-merchant-settings.dto.js';
import { MerchantsController } from './merchants.controller.js';
import { MerchantsService } from './merchants.service.js';

describe('merchant reporting currency settings', () => {
  it('accepts supported reporting currency codes and rejects unsupported codes', async () => {
    const { plainToInstance } = await import('class-transformer');
    const { validate } = await import('class-validator');
    expect(
      await validate(
        plainToInstance(UpdateMerchantSettingsDto, {
          reportingCurrency: 'SAR',
        }),
      ),
    ).toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdateMerchantSettingsDto, {
          reportingCurrency: 'XYZ',
        }),
      ),
    ).not.toHaveLength(0);
  });

  it('allows an owner to update the workspace reporting currency', async () => {
    const merchant = {
      id: 'merchant-1',
      name: 'Store',
      status: MerchantStatus.ACTIVE,
      reportingCurrency: 'EUR',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    };
    const repository = {
      findMyMerchant: vi.fn().mockResolvedValue({
        role: MembershipRole.OWNER,
        createdAt: merchant.createdAt,
        user: {
          id: 'user-1',
          email: 'owner@example.com',
          name: 'Owner',
          role: 'MERCHANT',
          emailVerifiedAt: null,
        },
        merchant,
      }),
      updateReportingCurrency: vi.fn().mockResolvedValue({
        role: MembershipRole.OWNER,
        createdAt: merchant.createdAt,
        user: {
          id: 'user-1',
          email: 'owner@example.com',
          name: 'Owner',
          role: 'MERCHANT',
          emailVerifiedAt: null,
        },
        merchant,
      }),
    };
    const service = new MerchantsService(repository as never, {} as never);

    const result = await service.updateReportingCurrency('user-1', 'EUR');

    expect(repository.updateReportingCurrency).toHaveBeenCalledWith(
      'user-1',
      'EUR',
    );
    expect(result).toEqual({ reportingCurrency: 'EUR' });
  });

  it('rejects a viewer from changing the workspace reporting currency', async () => {
    const repository = {
      findMyMerchant: vi.fn().mockResolvedValue({
        role: MembershipRole.VIEWER,
        merchant: { status: MerchantStatus.ACTIVE },
      }),
      updateReportingCurrency: vi.fn(),
    };
    const service = new MerchantsService(repository as never, {} as never);

    await expect(
      service.updateReportingCurrency('viewer-1', 'USD'),
    ).rejects.toMatchObject({
      response: { key: 'errors.merchant.owner_required' },
    });
    expect(repository.updateReportingCurrency).not.toHaveBeenCalled();
  });

  it('exposes reporting currency through the merchant settings endpoint', async () => {
    const service = {
      updateReportingCurrency: vi
        .fn()
        .mockResolvedValue({ reportingCurrency: 'EUR' }),
    };
    const controller = new MerchantsController(service as never);

    await expect(
      controller.updateMySettings({ id: 'owner-1' } as never, {
        reportingCurrency: 'EUR',
      }),
    ).resolves.toEqual({ reportingCurrency: 'EUR' });
    expect(service.updateReportingCurrency).toHaveBeenCalledWith(
      'owner-1',
      'EUR',
    );
  });
});
