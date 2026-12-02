import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createTranslator } from "next-intl";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = specifier === "@/i18n/locale"
      ? new URL("../../../i18n/locale.ts", import.meta.url).href
      : specifier;
    return nextResolve(target, context);
  },
});

test("commerce uses English separators for quantities and amounts", async () => {
  const { formatNumber, formatMoney } = await import("./commerce-format.ts");
  assert.equal(formatNumber("1234.125"), "1,234.125");
  assert.equal(formatMoney("1234.50", "USD"), "$1,234.50");
  assert.equal(formatMoney("1234.50", "invalid"), "1,234.5 invalid");
  assert.equal(formatNumber(null), "—");
  assert.equal(formatMoney("not a number", null), "—");
});

test("Arabic dates use a local Gregorian date with Western digits", async () => {
  const { formatDate } = await import("./commerce-format.ts");
  const value = new Date(2025, 0, 15, 13, 45).toISOString();
  assert.match(formatDate(value, "ar").replace(/\u200f/gu, ""), /15(?:\/01\/| يناير )2025/u);
  assert.match(formatDate(value, "ar", "short"), /1:45/u);
  assert.match(formatDate(value, "en", "short"), /Jan 15, 2025.*1:45/u);
  assert.equal(formatDate("invalid", "ar"), "—");
});

test("commerce catalogs have matching keys and render localized counts with Western digits", async () => {
  const en = (await import("../../../i18n/messages/en/commerce.json", { with: { type: "json" } })).default;
  const ar = (await import("../../../i18n/messages/ar/commerce.json", { with: { type: "json" } })).default;
  const keys = (messages) => Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "string" ? [key] : keys(value).map((child) => `${key}.${child}`),
  ).sort();
  assert.deepEqual(keys(ar), keys(en));

  for (const [locale, messages] of [["en", en], ["ar", ar]]) {
    const t = createTranslator({ locale, messages, onError: (error) => { throw error; } });
    const pagination = t("list.pagination", { count: 1234, total: "1,234", page: "10", pages: "50" });
    assert.match(pagination, /1,234.*10.*50/u);
    assert.doesNotMatch(pagination, /[\u0660-\u0669\u06f0-\u06f9]/u);
    assert.match(t("sheet.itemCount", { count: 11, items: "11" }), /11/u);

    const isolate = (value) => `<bdi>${value}</bdi>`;
    assert.match(t.markup("list.locationPair", {
      city: "جدة", country: "Saudi Arabia", cityTag: isolate, countryTag: isolate,
    }), /<bdi>جدة<\/bdi>[،,] <bdi>Saudi Arabia<\/bdi>/u);
    for (const resource of ["products", "orders", "customers"]) {
      const accessibleName = t.markup(`${resource}.viewDetails`, { value: "سجل X-123", name: isolate });
      assert.ok(accessibleName.startsWith(t("fields.details")));
      assert.ok(accessibleName.includes("<bdi>سجل X-123</bdi>"));
    }
  }
});
