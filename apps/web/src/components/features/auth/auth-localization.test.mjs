import assert from "node:assert/strict";
import { test } from "node:test";

import { getAuthErrorKey, getAuthValidationKey, normalizeOtp } from "./auth-localization.ts";

test("Arabic and Persian numerals can be pasted as an ASCII one-time code", () => {
  assert.equal(normalizeOtp("١٢-۳۴ 56٧"), "123456");
});

test("auth errors use a known API key first and fall back to a localized status", () => {
  assert.equal(getAuthErrorKey({ status: 400, data: { error: { key: "errors.auth.invalid_or_expired_otp" } } }), "errors.invalidOtp");
  assert.equal(getAuthErrorKey({ status: 429, data: { error: { key: "errors.request.invalid" } } }), "errors.rateLimit");
  assert.equal(getAuthErrorKey({ status: "FETCH_ERROR" }), "errors.network");
  assert.equal(getAuthErrorKey({ status: 418, data: { error: { key: "constructor" } } }), "errors.generic");
});

test("auth input constraints pick specific validation messages", () => {
  assert.equal(getAuthValidationKey({ typeMismatch: true }), "validation.email");
  assert.equal(getAuthValidationKey({ patternMismatch: true }), "validation.code");
  assert.equal(getAuthValidationKey({ tooShort: true }), "validation.password");
  assert.equal(getAuthValidationKey({ valueMissing: true }), "validation.required");
});
