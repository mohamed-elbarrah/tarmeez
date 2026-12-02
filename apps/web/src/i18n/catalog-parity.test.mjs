import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";

function keys(messages, prefix = "") {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      assert.ok(value.trim(), `Empty translation: ${path}`);
      return [path];
    }
    return keys(value, path);
  });
}

test("English and Arabic catalogs have matching files and message keys", async () => {
  const directory = (locale) => new URL(`./messages/${locale}/`, import.meta.url);
  const files = async (locale) => (await readdir(directory(locale))).filter((name) => name.endsWith(".json")).sort();
  const english = await files("en");
  assert.deepEqual(await files("ar"), english);
  for (const name of english) {
    const messages = async (locale) => JSON.parse(await readFile(new URL(name, directory(locale)), "utf8"));
    assert.deepEqual(keys(await messages("ar")).sort(), keys(await messages("en")).sort(), name);
  }
  assert.ok(english.includes("ads.json"), "Ads content is included in both catalogs");
  assert.ok(english.includes("ads-campaigns.json"), "Connected campaign content is included in both catalogs");
});
