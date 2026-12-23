import { config, current, errors, history, staging } from "./data";
import type { ConfigRow, ErrorRow, FilterState, ReplicationRow } from "./types";

const allReplicationFacts = [...current, ...history, ...staging];

export const palette = {
  blue: "#5577f5",
  teal: "#16a88a",
  amber: "#f0a332",
  red: "#e35d6a",
  purple: "#8b69d4",
  slate: "#8995ab",
  grid: "#edf0f5",
};

export const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const compactFormat = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
export const percentFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function numberOrNull(value: number | null | undefined): number | null {
  return value == null || !Number.isFinite(value) ? null : value;
}

export function formatNumber(value: number | null | undefined): string {
  return value == null ? "—" : numberFormat.format(value);
}

export function formatCompact(value: number | null | undefined): string {
  return value == null ? "—" : compactFormat.format(value);
}

export function formatBytes(value: number | null | undefined): string {
  if (value == null) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = value;
  let unitIndex = 0;
  while (amount >= 1000 && unitIndex < units.length - 1) {
    amount /= 1000;
    unitIndex += 1;
  }
  return `${amount.toFixed(1)} ${units[unitIndex]}`;
}

export function dateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const rawDay = /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1];
  if (rawDay) return rawDay;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function displayDate(value: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!value) return "—";
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { ...(options ?? { month: "short", day: "numeric" }), timeZone: "UTC" }).format(parsed);
}

export function getDateBounds(): { min: string; max: string } {
  const dates = [
    ...current.map((row) => dateKey(row.ExtractedAt)),
    ...history.map((row) => dateKey(row.ValidFrom)),
    ...errors.map((row) => dateKey(row.FirstDetectedAt)),
    ...staging.map((row) => dateKey(row.ExtractedAt)),
  ].filter((value): value is string => value !== null);
  const sorted = dates.sort();
  return { min: sorted[0] ?? "", max: sorted[sorted.length - 1] ?? "" };
}

export function initialFilters(): FilterState {
  const bounds = getDateBounds();
  return {
    mirroredDatabaseIds: [],
    databaseNames: [],
    schemaNames: [],
    tableNames: [],
    statuses: [],
    startDate: bounds.min,
    endDate: bounds.max,
  };
}

function inRange(value: string | null | undefined, filters: FilterState): boolean {
  const key = dateKey(value);
  if (!key) return !filters.startDate && !filters.endDate;
  return (!filters.startDate || key >= filters.startDate) && (!filters.endDate || key <= filters.endDate);
}

function matchesDatabase(id: string | null, filters: FilterState): boolean {
  return filters.mirroredDatabaseIds.length === 0 || (id !== null && filters.mirroredDatabaseIds.includes(id));
}

function matchesStatus(status: string | null, filters: FilterState): boolean {
  return filters.statuses.length === 0 || (status !== null && filters.statuses.includes(status));
}

function matchesNames(row: ReplicationRow, filters: FilterState): boolean {
  return (
    (filters.databaseNames.length === 0 || (row.DatabaseName !== null && filters.databaseNames.includes(row.DatabaseName))) &&
    (filters.schemaNames.length === 0 || (row.SchemaName !== null && filters.schemaNames.includes(row.SchemaName))) &&
    (filters.tableNames.length === 0 || (row.TableName !== null && filters.tableNames.includes(row.TableName)))
  );
}

export function filterConfig(filters: FilterState): ConfigRow[] {
  const hasDetailSelection =
    filters.databaseNames.length > 0 || filters.schemaNames.length > 0 || filters.tableNames.length > 0;
  const detailMirrorIds = hasDetailSelection
    ? new Set(
        allReplicationFacts
          .filter((row) => matchesNames(row, filters))
          .map((row) => row.MirroredDatabaseId)
          .filter((id): id is string => id !== null),
      )
    : null;
  return config.filter(
    (row) =>
      matchesDatabase(row.MirroredDatabaseId, filters) &&
      (!detailMirrorIds || (row.MirroredDatabaseId !== null && detailMirrorIds.has(row.MirroredDatabaseId))),
  );
}

export function filterCurrent(filters: FilterState): ReplicationRow[] {
  return current.filter(
    (row) =>
      matchesDatabase(row.MirroredDatabaseId, filters) &&
      matchesStatus(row.Status, filters) &&
      matchesNames(row, filters) &&
      inRange(row.ExtractedAt, filters),
  );
}

export function filterHistory(filters: FilterState): ReplicationRow[] {
  return history.filter(
    (row) =>
      matchesDatabase(row.MirroredDatabaseId, filters) &&
      matchesStatus(row.Status, filters) &&
      matchesNames(row, filters) &&
      inRange(row.ValidFrom, filters),
  );
}

export function filterErrors(filters: FilterState): ErrorRow[] {
  return errors.filter(
    (row) =>
      matchesDatabase(row.MirroredDatabaseId, filters) &&
      (filters.databaseNames.length === 0 || (row.DatabaseName !== null && filters.databaseNames.includes(row.DatabaseName))) &&
      ((filters.schemaNames.length === 0 && filters.tableNames.length === 0) ||
        allReplicationFacts.some(
          (fact) =>
            fact.MirroredDatabaseId === row.MirroredDatabaseId &&
            fact.DatabaseName === row.DatabaseName &&
            fact.ItemName === row.ItemName &&
            matchesNames(fact, filters),
        )) &&
      (filters.statuses.length === 0 ||
        filters.statuses.includes(row.IsResolved === 1 ? "Resolved" : "Open")) &&
      inRange(row.FirstDetectedAt, filters),
  );
}

export function filterStaging(filters: FilterState): ReplicationRow[] {
  return staging.filter(
    (row) =>
      matchesDatabase(row.MirroredDatabaseId, filters) &&
      matchesStatus(row.Status, filters) &&
      matchesNames(row, filters) &&
      inRange(row.ExtractedAt, filters),
  );
}

export function statusOptions(): string[] {
  return [...new Set([...current, ...history, ...staging].map((row) => row.Status).filter((v): v is string => !!v))]
    .sort();
}

export function databaseLabel(id: string | null): string {
  if (!id) return "Unknown database";
  const row = config.find((item) => item.MirroredDatabaseId === id);
  return row?.MirroredDatabaseName || "Unnamed mirrored database";
}

export function databaseName(id: string | null): string {
  return current.find((row) => row.MirroredDatabaseId === id)?.DatabaseName ||
    config.find((row) => row.MirroredDatabaseId === id)?.SourceDatabase ||
    databaseLabel(id);
}

export function getOverviewMetrics(filters: FilterState) {
  const rows = filterCurrent(filters);
  const filteredErrors = filterErrors(filters);
  const rowsReplicated = rows.some((row) => row.RowsReplicated !== null)
    ? rows.reduce((sum, row) => sum + (row.RowsReplicated ?? 0), 0)
    : null;
  const failed = rows.filter((row) => row.Status === "Failed").length;
  const nonNullRows = rows.filter((row) => row.RowsReplicated !== null).length;
  const nonNullBytes = rows.filter((row) => row.ProcessedBytes !== null).length;
  const bytes = rows.some((row) => row.ProcessedBytes !== null)
    ? rows.reduce((sum, row) => sum + (row.ProcessedBytes ?? 0), 0)
    : null;
  const openErrors = filteredErrors.filter((row) => row.IsResolved === 0);
  const batchRows = filterStaging(filters);
  return {
    configured: filterConfig(filters).filter((row) => row.IsActive === 1).length,
    observations: rows.length,
    failed,
    successRate: rows.length ? ((rows.length - failed) / rows.length) * 100 : null,
    rowsReplicated,
    bytes,
    openErrors: openErrors.length,
    openOccurrences: openErrors.reduce((sum, row) => sum + (row.OccurrenceCount ?? 0), 0),
    avgRows: nonNullRows && rowsReplicated !== null ? rowsReplicated / nonNullRows : null,
    avgBytes: nonNullBytes && bytes !== null ? bytes / nonNullBytes : null,
    batchCount: new Set(batchRows.map((row) => row.BatchId).filter(Boolean)).size,
  };
}

export function compareKpis(filters: FilterState): Record<string, { actual: number; documented: number; matches: boolean }> {
  const base = filters.mirroredDatabaseIds.length === 0 &&
    filters.databaseNames.length === 0 &&
    filters.schemaNames.length === 0 &&
    filters.tableNames.length === 0 &&
    filters.statuses.length === 0 &&
    filters.startDate === initialFilters().startDate &&
    filters.endDate === initialFilters().endDate;
  return {
    current_observation_count: {
      actual: current.length,
      documented: 692,
      matches: current.length === 692 && base,
    },
    current_failed_table_count: {
      actual: current.filter((row) => row.Status === "Failed").length,
      documented: 26,
      matches: current.filter((row) => row.Status === "Failed").length === 26 && base,
    },
    current_success_rate_pct: {
      actual: Number((((current.length - current.filter((row) => row.Status === "Failed").length) / current.length) * 100).toFixed(2)),
      documented: 96.24,
      matches: Number((((current.length - current.filter((row) => row.Status === "Failed").length) / current.length) * 100).toFixed(2)) === 96.24 && base,
    },
    open_error_count: {
      actual: errors.filter((row) => row.IsResolved === 0).length,
      documented: 64,
      matches: errors.filter((row) => row.IsResolved === 0).length === 64 && base,
    },
    open_error_occurrence_count: {
      actual: errors.filter((row) => row.IsResolved === 0).reduce((sum, row) => sum + (row.OccurrenceCount ?? 0), 0),
      documented: 152,
      matches: errors.filter((row) => row.IsResolved === 0).reduce((sum, row) => sum + (row.OccurrenceCount ?? 0), 0) === 152 && base,
    },
  };
}

export function latestExtractedAt(): string | null {
  return current.reduce<string | null>((latest, row) => {
    if (!row.ExtractedAt) return latest;
    return latest === null || row.ExtractedAt > latest ? row.ExtractedAt : latest;
  }, null);
}
