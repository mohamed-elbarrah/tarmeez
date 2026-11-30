ALTER TABLE "merchants"
ADD COLUMN "reporting_currency" TEXT NOT NULL DEFAULT 'USD';

ALTER TABLE "ad_campaign_daily_metrics"
ADD COLUMN "reach" BIGINT,
ADD COLUMN "frequency" DECIMAL(18,6),
ADD COLUMN "inline_link_clicks" BIGINT,
ADD COLUMN "outbound_clicks" BIGINT,
ADD COLUMN "reported_leads" BIGINT,
ADD COLUMN "provider_reported_purchase_roas" DECIMAL(18,6),
ADD COLUMN "click_definition" TEXT,
ADD COLUMN "action_counts" JSONB NOT NULL DEFAULT '{}'::jsonb,
ADD COLUMN "action_values" JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE "ad_campaign_daily_metrics" AS metric
SET
  "reach" = CASE WHEN metric."meta_raw"->>'reach' ~ '^[0-9]+$' THEN (metric."meta_raw"->>'reach')::BIGINT END,
  "frequency" = CASE WHEN metric."meta_raw"->>'frequency' ~ '^[0-9]+([.][0-9]+)?$' THEN (metric."meta_raw"->>'frequency')::DECIMAL(18,6) END,
  "inline_link_clicks" = CASE WHEN metric."meta_raw"->>'inline_link_clicks' ~ '^[0-9]+$' THEN (metric."meta_raw"->>'inline_link_clicks')::BIGINT END,
  "outbound_clicks" = (
    SELECT CASE WHEN action->>'value' ~ '^[0-9]+$' THEN (action->>'value')::BIGINT END
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(metric."meta_raw"->'outbound_clicks') = 'array' THEN metric."meta_raw"->'outbound_clicks' ELSE '[]'::jsonb END) AS items(action)
    WHERE action->>'action_type' = 'outbound_click'
    LIMIT 1
  ),
  "reported_leads" = (
    SELECT CASE WHEN action->>'value' ~ '^[0-9]+$' THEN (action->>'value')::BIGINT END
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(metric."meta_raw"->'actions') = 'array' THEN metric."meta_raw"->'actions' ELSE '[]'::jsonb END) AS items(action)
    WHERE action->>'action_type' IN ('lead', 'offsite_conversion.fb_pixel_lead', 'onsite_conversion.lead_grouped')
    ORDER BY CASE action->>'action_type' WHEN 'lead' THEN 1 WHEN 'offsite_conversion.fb_pixel_lead' THEN 2 ELSE 3 END
    LIMIT 1
  ),
  "provider_reported_purchase_roas" = (
    SELECT CASE WHEN roas->>'value' ~ '^[0-9]+([.][0-9]+)?$' THEN (roas->>'value')::DECIMAL(18,6) END
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(metric."meta_raw"->'purchase_roas') = 'array' THEN metric."meta_raw"->'purchase_roas' ELSE '[]'::jsonb END) AS items(roas)
    ORDER BY CASE WHEN roas->>'action_type' = 'purchase' THEN 0 ELSE 1 END
    LIMIT 1
  ),
  "click_definition" = 'META_ALL_CLICKS',
  "action_counts" = COALESCE((
    SELECT jsonb_object_agg(action->>'action_type', action->'value')
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(metric."meta_raw"->'actions') = 'array' THEN metric."meta_raw"->'actions' ELSE '[]'::jsonb END) AS items(action)
    WHERE action->>'action_type' IS NOT NULL
  ), '{}'::jsonb),
  "action_values" = COALESCE((
    SELECT jsonb_object_agg(action->>'action_type', action->'value')
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(metric."meta_raw"->'action_values') = 'array' THEN metric."meta_raw"->'action_values' ELSE '[]'::jsonb END) AS items(action)
    WHERE action->>'action_type' IS NOT NULL
  ), '{}'::jsonb),
  "metric_version" = 'meta-insights-v2';
