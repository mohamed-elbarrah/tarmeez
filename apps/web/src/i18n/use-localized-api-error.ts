import { useTranslations } from "next-intl";

const knownErrors = {
  "errors.auth.refresh_token_reused": "session",
  "errors.auth.forbidden": "forbidden",
  "errors.merchant.owner_required": "owner",
  "errors.merchant.user_already_assigned": "assigned",
  "errors.merchant.invitation_already_pending": "invited",
  "errors.merchant.owner_cannot_be_removed": "removeOwner",
  "errors.merchant.workspace_suspended": "suspended",
  "errors.request.validation_failed": "invalid",
  "errors.ads.meta_not_configured": "adConfiguration",
  "errors.ads.meta_state_invalid": "adIntent",
  "errors.ads.intent_not_found": "adIntent",
  "errors.ads.intent_not_ready": "adIntent",
  "errors.ads.account_selection_invalid": "adSelection",
  "errors.ads.account_not_found": "adNotFound",
  "errors.ads.campaign_not_found": "adNotFound",
  "errors.ads.campaign_changed": "adCampaignChanged",
  "errors.ads.status_action_not_found": "adNotFound",
} as const;

export function useLocalizedApiError() {
  const t = useTranslations("Common.errors");

  return (error: unknown) => {
    if (!error || typeof error !== "object" || !("status" in error)) return t("fallback");
    const data = "data" in error ? error.data : null;
    const detail = data && typeof data === "object" && "error" in data ? data.error : null;
    const key = detail && typeof detail === "object" && "key" in detail ? detail.key : null;
    if (typeof key === "string" && Object.hasOwn(knownErrors, key)) return t(knownErrors[key as keyof typeof knownErrors]);

    switch (error.status) {
      case "FETCH_ERROR": return t("network");
      case "TIMEOUT_ERROR": return t("timeout");
      case 400: case 422: return t("invalid");
      case 401: return t("session");
      case 403: return t("forbidden");
      case 404: return t("notFound");
      case 409: return t("conflict");
      case 429: return t("rateLimited");
      default: return typeof error.status === "number" && error.status >= 500 ? t("unavailable") : t("fallback");
    }
  };
}
