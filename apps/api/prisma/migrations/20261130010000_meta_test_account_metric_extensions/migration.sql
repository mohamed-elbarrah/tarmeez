ALTER TABLE "ad_account_connections"
ADD COLUMN "is_test_account" BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE "ad_campaign_daily_metrics"
ADD COLUMN "cpc" DECIMAL(18,6),
ADD COLUMN "cpm" DECIMAL(18,6),
ADD COLUMN "ctr" DECIMAL(18,6),
ADD COLUMN "reported_app_installs" BIGINT,
ADD COLUMN "action_costs" JSONB NOT NULL DEFAULT '{}'::jsonb;
