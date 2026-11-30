import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { AdsRepository } from './ads.repository.js';
import { ADS_SYNC_QUEUE, AdsJobName } from './ads-sync.service.js';
import { MetaProvider, MetaProviderError } from './meta.provider.js';
import { ConfigService } from '@nestjs/config';
import { adEncryptionKey, decryptAdToken } from './ads.crypto.js';
import { AdsSyncService } from './ads-sync.service.js';

@Injectable()
@Processor(ADS_SYNC_QUEUE)
export class AdsSyncProcessor extends WorkerHost {
  private readonly logger = new Logger(AdsSyncProcessor.name);
  constructor(
    private readonly repository: AdsRepository,
    private readonly provider: MetaProvider,
    private readonly config: ConfigService,
    private readonly sync: AdsSyncService,
  ) {
    super();
  }

  async process(job: Job<{ syncRunId?: string }>): Promise<void> {
    if (job.name === AdsJobName.DISPATCH) {
      await this.sync.dispatchScheduledAccounts();
      return;
    }
    if (job.name !== AdsJobName.ACCOUNT || !job.data.syncRunId) return;
    const run = await this.repository.startSyncRun(job.data.syncRunId);
    if (!run) return;
    try {
      const account = await this.repository.findAccountForSync(
        run.accountConnectionId,
      );
      if (
        !account ||
        account.status !== 'CONNECTED' ||
        account.authorization.status !== 'CONNECTED'
      ) {
        await this.repository.finishSyncRun(
          run.id,
          'FAILED',
          'ACCOUNT_INACTIVE',
        );
        return;
      }
      if (account.isTestAccount) {
        const counts = await this.repository.syncMetaTestAccountDay(
          account,
          formatDate(run.rangeTo),
        );
        await this.repository.finishSyncRun(run.id, 'SUCCEEDED', undefined, counts);
        await this.repository.markAccountSynced(account.id, true);
        return;
      }
      if (
        account.authorization.tokenExpiresAt &&
        account.authorization.tokenExpiresAt <= new Date()
      ) {
        await this.repository.markAuthorizationReauthRequired(account.id);
        await this.repository.finishSyncRun(
          run.id,
          'FAILED',
          'META_TOKEN_EXPIRED',
        );
        return;
      }
      const token = decryptAdToken(
        account.authorization.accessTokenEncrypted,
        adEncryptionKey(this.config.get<string>('META_TOKEN_ENCRYPTION_KEY')),
      );
      const campaigns =
        run.trigger === 'SCHEDULED'
          ? []
          : await this.provider.listCampaigns(token, account.externalAccountId);
      const insights = await this.provider.getAccountCampaignInsights(
        token,
        account.externalAccountId,
        formatDate(run.rangeFrom),
        formatDate(run.rangeTo),
      );
      await this.repository.upsertAccountCampaignInsights(
        account,
        campaigns,
        insights,
      );
      await this.repository.finishSyncRun(run.id, 'SUCCEEDED', undefined, {
        campaigns: new Set(insights.map((item) => item.campaign_id)).size,
        metrics: insights.length,
      });
      await this.repository.markAccountSynced(account.id, campaigns.length > 0);
    } catch (error) {
      this.logger.error(
        `Meta sync failed for run ${run.id}`,
        error instanceof Error ? error.stack : undefined,
      );
      if (
        error instanceof MetaProviderError &&
        error.code === 'META_TOKEN_INVALID'
      )
        await this.repository.markAuthorizationReauthRequired(
          run.accountConnectionId,
        );
      await this.repository.finishSyncRun(
        run.id,
        'FAILED',
        error instanceof MetaProviderError ? error.code : 'META_SYNC_FAILED',
      );
      throw error;
    }
  }
}

function formatDate(value: Date | null): string {
  return (value ?? new Date()).toISOString().slice(0, 10);
}
