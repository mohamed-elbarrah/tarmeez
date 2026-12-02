ALTER TABLE "ad_campaign_daily_metrics"
ADD COLUMN "meta_raw" JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "ad_sync_runs"
ADD COLUMN "schedule_slot" INTEGER;

CREATE UNIQUE INDEX "ad_sync_runs_account_connection_id_schedule_slot_key"
ON "ad_sync_runs"("account_connection_id", "schedule_slot");
