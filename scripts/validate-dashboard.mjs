import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readJson = async (name) =>
  JSON.parse(await readFile(new URL(`../data/demo/runtime/${name}.json`, import.meta.url), "utf8"));

const [current, history, errors, staging, config, metadata, docs] = await Promise.all([
  readJson("replication_current"),
  readJson("replication_history"),
  readJson("replication_error_log"),
  readJson("stg_replication_status"),
  readJson("mirroring_monitor_config"),
  readJson("snapshot-metadata"),
  readFile(new URL("../docs/validation-results.md", import.meta.url), "utf8"),
]);

const sum = (rows, field) =>
  rows.reduce((total, row) => total + (row[field] ?? 0), 0);
const failures = current.filter((row) => row.Status === "Failed").length;
const openErrors = errors.filter((row) => row.IsResolved === 0);
const resolvedErrors = errors.filter((row) => row.IsResolved === 1);
const distinctBatches = new Set(staging.map((row) => row.BatchId));
const currentSuccessRate = Number((((current.length - failures) / current.length) * 100).toFixed(2));

const metrics = {
  "Active mirrored databases": config.filter((row) => row.IsActive === 1).length,
  "Current observations": current.length,
  "Failed current observations": failures,
  "Current success rate": currentSuccessRate,
  "Current replicated rows": sum(current, "RowsReplicated"),
  "Current processed bytes": sum(current, "ProcessedBytes"),
  "History observations": history.length,
  "Current history rows": history.filter((row) => row.IsCurrent === 1).length,
  "History replicated rows": sum(history, "RowsReplicated"),
  "History processed bytes": sum(history, "ProcessedBytes"),
  "Open error rows": openErrors.length,
  "Resolved error rows": resolvedErrors.length,
  "Open error occurrences": sum(openErrors, "OccurrenceCount"),
  "Total error occurrences": sum(errors, "OccurrenceCount"),
  "Batch count": distinctBatches.size,
  "Staging observations": staging.length,
  "Staging replicated rows": sum(staging, "RowsReplicated"),
  "Staging processed bytes": sum(staging, "ProcessedBytes"),
};

for (const [label, value] of Object.entries(metrics)) {
  const expression = new RegExp(`\\|\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|\\s*([\\d.]+)%?\\s*\\|`);
  const match = docs.match(expression);
  assert.ok(match, `Documented KPI is missing: ${label}`);
  assert.equal(Number(match[1]), value, `Documented KPI differs from JSON data: ${label}`);
}

for (const [key, expected] of Object.entries(metadata.validation.kpis)) {
  const actual = {
    active_mirrored_database_count: metrics["Active mirrored databases"],
    current_observation_count: metrics["Current observations"],
    current_failed_table_count: metrics["Failed current observations"],
    current_success_rate_pct: metrics["Current success rate"],
    current_rows_replicated: metrics["Current replicated rows"],
    current_processed_bytes: metrics["Current processed bytes"],
    history_observation_count: metrics["History observations"],
    history_current_row_count: metrics["Current history rows"],
    history_rows_replicated: metrics["History replicated rows"],
    history_processed_bytes: metrics["History processed bytes"],
    open_error_count: metrics["Open error rows"],
    resolved_error_count: metrics["Resolved error rows"],
    open_error_occurrence_count: metrics["Open error occurrences"],
    total_error_occurrence_count: metrics["Total error occurrences"],
    batch_count: metrics["Batch count"],
    staging_observation_count: metrics["Staging observations"],
    staging_rows_replicated: metrics["Staging replicated rows"],
    staging_processed_bytes: metrics["Staging processed bytes"],
  }[key];
  assert.equal(actual, expected, `Snapshot metadata KPI differs from JSON data: ${key}`);
}

assert.equal(current.length, metadata.datasets.replication_current.row_count);
assert.equal(history.length, metadata.datasets.replication_history.row_count);
assert.equal(errors.length, metadata.datasets.replication_error_log.row_count);
assert.equal(staging.length, metadata.datasets.stg_replication_status.row_count);
console.log(`Validated ${Object.keys(metrics).length} KPI values against docs and snapshot metadata.`);
