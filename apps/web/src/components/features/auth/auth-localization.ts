import type { FormEvent } from "react";

const errorKeys = new Map([
  ["errors.auth.invalid_credentials", "errors.invalidCredentials"],
  ["errors.auth.invalid_or_expired_otp", "errors.invalidOtp"],
  ["errors.auth.otp_attempts_exceeded", "errors.otpAttempts"],
  ["errors.auth.email_delivery_failed", "errors.emailDelivery"],
  ["errors.auth.unauthorized", "errors.sessionExpired"],
  ["errors.auth.invalid_refresh_token", "errors.sessionExpired"],
  ["errors.auth.refresh_token_reused", "errors.sessionExpired"],
  ["errors.auth.forbidden", "errors.forbidden"],
  ["errors.auth.origin_not_allowed", "errors.forbidden"],
  ["errors.auth.configuration_invalid", "errors.server"],
  ["errors.merchant.invitation_invalid_or_expired", "errors.invalidInvitation"],
  ["errors.merchant.invitation_token_required", "errors.missingInvitation"],
  ["errors.merchant.existing_account_invitation_required", "errors.existingAccount"],
  ["errors.merchant.user_already_assigned", "errors.alreadyAssigned"],
  ["errors.request.validation_failed", "errors.validation"],
] as const);

export function getAuthErrorKey(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) return "errors.generic";

  const data = "data" in error ? error.data : undefined;
  if (typeof data === "object" && data !== null) {
    const key = (data as { error?: { key?: unknown } }).error?.key;
    if (typeof key === "string") {
      const translation = errorKeys.get(key as Parameters<typeof errorKeys.get>[0]);
      if (translation) return translation;
    }
  }

  switch (error.status) {
    case "FETCH_ERROR": return "errors.network";
    case "TIMEOUT_ERROR": return "errors.timeout";
    case 400: return "errors.validation";
    case 401: return "errors.sessionExpired";
    case 403: return "errors.forbidden";
    case 429: return "errors.rateLimit";
    case 503: return "errors.unavailable";
    default: return typeof error.status === "number" && error.status >= 500 ? "errors.server" : "errors.generic";
  }
}

export function normalizeOtp(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "")
    .slice(0, 6);
}

export function getAuthValidationKey(validity: Partial<ValidityState>) {
  if (validity.valueMissing) return "validation.required";
  if (validity.typeMismatch) return "validation.email";
  if (validity.patternMismatch) return "validation.code";
  if (validity.tooShort) return "validation.password";
  return "validation.generic";
}

export function authValidation(t: (key: ReturnType<typeof getAuthValidationKey>) => string) {
  return {
    onInvalid(event: FormEvent<HTMLFormElement>) {
      const input = event.target;
      if (input instanceof HTMLInputElement) {
        input.setCustomValidity(t(getAuthValidationKey(input.validity)));
      }
    },
    onInput(event: FormEvent<HTMLFormElement>) {
      if (event.target instanceof HTMLInputElement) event.target.setCustomValidity("");
    },
  };
}
