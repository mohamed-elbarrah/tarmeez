import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { AdsRepository } from './ads.repository.js';

export const ADS_SYNC_QUEUE = 'ads-sync';
export const AdsJobName = {
  ACCOUNT: 'ads:sync-account',
  DISPATCH: 'ads:dispatch-scheduled',
} as const;

@Injectable()
export class AdsSyncService implements OnModuleInit {
  constructor(
    private readonly repository: AdsRepository,
    @InjectQueue(ADS_SYNC_QUEUE) private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.config.get<boolean>('META_ENABLED')) return;
    const interval = this.config.get<number>('META_SYNC_INTERVAL_MS', 900_000);
    await this.queue.upsertJobScheduler(
      'meta-account-sync-dispatcher',
      { every: interval },
      {
        name: AdsJobName.DISPATCH,
        data: {},
        opts: { removeOnComplete: 100, removeOnFail: 500 },
      },
    );
  }

  async dispatchScheduledAccounts(): Promise<void> {
    const accounts = await this.repository.listConnectedAccountsForSync();
    if (accounts.length === 0) return;
    const interval = this.config.get<number>('META_SYNC_INTERVAL_MS', 900_000);
    const slot = Math.floor(Date.now() / interval);
    await Promise.all(
      accounts.map(async (account, index) => {
        const reportDate = localDateOnly(account.reportingTimeZone);
        const run = await this.repository.getOrCreateScheduledSyncRun({
          accountId: account.id,
          merchantId: account.merchantId,
          scheduleSlot: slot,
          reportDate,
        });
        if (run.status !== 'QUEUED') return;
        await this.queue.add(
          AdsJobName.ACCOUNT,
          { syncRunId: run.id },
          {
            jobId: run.id,
            delay: Math.floor((index * interval) / accounts.length),
            attempts: 4,
            backoff: { type: 'exponential', delay: 5_000 },
            removeOnComplete: true,
            removeOnFail: false,
          },
        );
      }),
    );
  }

  async enqueueAccount(
    userId: string,
    accountId: string,
    trigger: 'INITIAL' | 'MANUAL' = 'MANUAL',
  ) {
    const membership = await this.repository.findMembership(userId);
    if (
      !membership ||
      membership.merchant.status !== 'ACTIVE' ||
      membership.role !== 'OWNER'
    )
      return { queued: false };
    const account = await this.repository.findAccountForOwner(
      membership.merchantId,
      userId,
      accountId,
    );
    if (
      !account ||
      account.status !== 'CONNECTED' ||
      account.authorization.status !== 'CONNECTED'
    )
      return { queued: false };
    const rangeTo = localDateOnly(account.reportingTimeZone);
    const rangeFrom = dateOnly(rangeTo, -89);
    const run = await this.repository.createSyncRun({
      merchant: { connect: { id: membership.merchantId } },
      accountConnection: { connect: { id: account.id } },
      trigger,
      rangeFrom,
      rangeTo,
    });
    await this.queue.add(
      AdsJobName.ACCOUNT,
      { syncRunId: run.id },
      {
        jobId: run.id,
        attempts: 4,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
    return { queued: true, syncRunId: run.id };
  }
}

function localDateOnly(timeZone?: string | null): Date {
  const zone = validTimeZone(timeZone) ? timeZone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
}

function dateOnly(date: Date, offsetDays: number): Date {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + offsetDays);
  return shifted;
}

function validTimeZone(value?: string | null): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
