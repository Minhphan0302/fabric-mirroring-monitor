import assert from "node:assert/strict";
import { copyFile, readFile, unlink, stat } from "node:fs/promises";
import { resolve } from "node:path";

const dist = resolve("dist");
const source = resolve(dist, "index.html");
const target = resolve(dist, "Interactive_Report.html");
const html = await readFile(source, "utf8");

assert.match(html, /<script\b[^>]*>[\s\S]*?<\/script>/i, "Inline JavaScript bundle is missing.");
assert.match(html, /<style\b[^>]*>[\s\S]*?<\/style>/i, "Inline CSS bundle is missing.");
assert.doesNotMatch(html, /<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["']https?:\/\//i, "The report references an external asset.");
assert.doesNotMatch(html, /<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["'](?:\/|\.\/)/i, "The report references a local server asset.");
assert.doesNotMatch(html, /url\(\s*["']?https?:\/\//i, "The report references a remote CSS asset.");

// Verify synthetic data is embedded (not real company data)
assert.ok(html.includes("MirroredDatabaseId"), "Synthetic data was not embedded in the report.");
assert.doesNotMatch(html, /spms-ph-main-zero|PropertyCube|033950de-4465-4757/, "Real company data detected in report - SECURITY BREACH!");

await copyFile(source, target);
await unlink(source);
const output = await stat(target);
assert.ok(output.size > 1_000_000, "The packaged report is unexpectedly small.");
console.log(`Packaged offline report: ${target} (${output.size} bytes).`);
console.log("✅ Security check: Synthetic data only, no real company data detected.");

