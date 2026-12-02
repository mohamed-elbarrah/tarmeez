import assert from "node:assert/strict";
import { test } from "node:test";

test("Arabic UI keeps English digits and separators in dates and numbers", async () => {
  const { numericLocale, dateLocale, direction } = await import("./locale.ts");
  assert.equal(new Intl.NumberFormat(numericLocale).format(1234.5), "1,234.5");
  const parts = new Intl.DateTimeFormat(dateLocale("ar"), { year: "numeric", month: "long", timeZone: "UTC" }).formatToParts(new Date("2026-05-01"));
  assert.equal(parts.find(({ type }) => type === "year").value, "2026");
  assert.match(parts.find(({ type }) => type === "month").value, /\p{Script=Arabic}/u);
  assert.equal(direction("ar"), "rtl");
  assert.equal(direction("en"), "ltr");
});
