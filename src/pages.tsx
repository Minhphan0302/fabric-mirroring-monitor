import type { ReactNode } from "react";
import { useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Database, Gauge, Layers3, Zap, Wrench, Play, RotateCcw, Copy, Check } from "lucide-react";
import {
  Bars,
  MixedChart,
  StatusDonut,
  StatusMatrix,
  TrendArea,
  TrendLines,
} from "./charts";
import { DataTable, bytesColumn } from "./tables";
import { EmptyState, MetricCard, Panel } from "./components";
import {
  databaseLabel,
  compareKpis,
  displayDate,
  formatBytes,
  formatNumber,
  getOverviewMetrics,
  initialFilters,
  palette,
} from "./calculations";
import { metadata } from "./data";
import type { ErrorRow, FilterState, ReplicationRow } from "./types";

type Props = {
  filters: FilterState;
  currentRows: ReplicationRow[];
  historyRows: ReplicationRow[];
  errorRows: ErrorRow[];
  stagingRows: ReplicationRow[];
  onDatabase: (id: string) => void;
  onStatus: (status: string) => void;
  onDrill: (row: ReplicationRow) => void;
};

function dailyCounts(rows: ReplicationRow[], dateField: "ValidFrom" | "ExtractedAt") {
  const map = new Map<string, { name: string; Failed: number; Replicating: number }>();
  rows.forEach((row) => {
    const raw = row[dateField];
    if (!raw) return;
    const date = raw.slice(0, 10);
    const item = map.get(date) ?? { name: displayDate(raw), Failed: 0, Replicating: 0 };
    if (row.Status === "Failed") item.Failed += 1;
    if (row.Status === "Replicating") item.Replicating += 1;
    map.set(date, item);
  });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => row);
}

function dbFailureRows(rows: ReplicationRow[]) {
  const map = new Map<string, { name: string; dbId: string; Failed: number; Replicating: number }>();
  rows.forEach((row) => {
    const id = row.MirroredDatabaseId ?? "";
    const item = map.get(id) ?? { name: row.DatabaseName ?? databaseLabel(id), dbId: id, Failed: 0, Replicating: 0 };
    if (row.Status === "Failed") item.Failed += 1;
    if (row.Status === "Replicating") item.Replicating += 1;
    map.set(id, item);
  });
  return [...map.values()].sort((a, b) => b.Failed - a.Failed || a.name.localeCompare(b.name));
}

function groupedDatabase(rows: ReplicationRow[], metric: "rows" | "bytes") {
  const map = new Map<string, { name: string; dbId: string; value: number }>();
  rows.forEach((row) => {
    const id = row.MirroredDatabaseId ?? "";
    const key = `${id}|${row.DatabaseName ?? ""}`;
    const item = map.get(key) ?? { name: row.DatabaseName ?? "Not specified", dbId: id, value: 0 };
    const amount = metric === "rows" ? row.RowsReplicated : row.ProcessedBytes;
    if (amount !== null) item.value += amount ?? 0;
    map.set(key, item);
  });
  return [...map.values()]
    .map((row) => ({ name: row.name, dbId: row.dbId, [metric]: row.value }))
    .sort((a, b) => Number(b[metric]) - Number(a[metric]));
}

function databaseErrorRows(rows: ErrorRow[]) {
  const map = new Map<string, { name: string; dbId: string; Open: number; Resolved: number; Occurrences: number }>();
  rows.forEach((row) => {
    const id = row.MirroredDatabaseId ?? "";
    const item = map.get(id) ?? { name: row.DatabaseName ?? databaseLabel(id), dbId: id, Open: 0, Resolved: 0, Occurrences: 0 };
    if (row.IsResolved === 1) item.Resolved += 1;
    if (row.IsResolved === 0) item.Open += 1;
    item.Occurrences += row.OccurrenceCount ?? 0;
    map.set(id, item);
  });
  return [...map.values()].sort((a, b) => b.Open - a.Open || b.Occurrences - a.Occurrences);
}

function batchRows(rows: ReplicationRow[]) {
  const map = new Map<string, { name: string; rows: number | null; bytes: number | null; failed: number; count: number; extracted: string | null }>();
  rows.forEach((row) => {
    const key = row.BatchId ?? "Unknown batch";
    const item = map.get(key) ?? { name: key.slice(0, 8), rows: null, bytes: null, failed: 0, count: 0, extracted: row.ExtractedAt ?? null };
    if (row.RowsReplicated !== null) item.rows = (item.rows ?? 0) + row.RowsReplicated;
    if (row.ProcessedBytes !== null) item.bytes = (item.bytes ?? 0) + row.ProcessedBytes;
    item.failed += row.Status === "Failed" ? 1 : 0;
    item.count += 1;
    if (row.ExtractedAt && (!item.extracted || row.ExtractedAt > item.extracted)) item.extracted = row.ExtractedAt;
    map.set(key, item);
  });
  return [...map.values()].sort((a, b) => (a.extracted ?? "").localeCompare(b.extracted ?? ""));
}

function Insight({ icon: Icon, title, detail, tone }: { icon: typeof Activity; title: string; detail: string; tone: string }) {
  return (
    <div className={`insight insight-${tone}`}>
      <span className="insight-icon"><Icon size={16} /></span>
      <div><strong>{title}</strong><p>{detail}</p></div>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="metric-grid">{children}</div>;
}

export function OverviewPage(props: Props) {
  const { currentRows, historyRows, errorRows, stagingRows, onDatabase, onStatus, onDrill, filters } = props;
  const metrics = getOverviewMetrics(filters);
  const statusData = [
    { name: "Replicating", value: currentRows.filter((row) => row.Status === "Replicating").length, color: palette.teal },
    { name: "Failed", value: currentRows.filter((row) => row.Status === "Failed").length, color: palette.red },
  ].filter((row) => row.value > 0);
  const failures = dbFailureRows(currentRows).filter((row) => row.Failed > 0).slice(0, 8);
  const throughput = groupedDatabase(currentRows, "bytes").slice(0, 8);
  const historyTrend = dailyCounts(historyRows, "ValidFrom");
  const errorDb = databaseErrorRows(errorRows).slice(0, 8);
  const batchTrend = batchRows(stagingRows);
  const totalFailures = currentRows.filter((row) => row.Status === "Failed").length;
  const leading = failures[0];
  const leadingPct = totalFailures && leading ? (leading.Failed / totalFailures) * 100 : 0;
  const batchFailRate = stagingRows.length
    ? (stagingRows.filter((row) => row.Status === "Failed").length / stagingRows.length) * 100
    : 0;

  return (
    <>
      <Card>
        <MetricCard title="Active mirrors" value={metrics.configured} helper="Configured in the selected scope" icon={Database} tone="blue" />
        <MetricCard
          title="Replication health"
          value={metrics.successRate}
          displayValue={metrics.successRate === null ? "—" : `${metrics.successRate.toFixed(2)}%`}
          helper={`${formatNumber(metrics.failed)} failed of ${formatNumber(metrics.observations)} tables`}
          icon={Gauge}
          tone={metrics.failed ? "amber" : "green"}
          onClick={() => onStatus("Failed")}
          progress={metrics.successRate}
        />
        <MetricCard title="Open error events" value={metrics.openErrors} helper={`${formatNumber(metrics.openOccurrences)} reported occurrences`} icon={AlertTriangle} tone="red" />
        <MetricCard title="Current replicated rows" value={metrics.rowsReplicated} helper={`${formatBytes(metrics.bytes)} processed in current snapshot`} icon={Activity} tone="green" />
      </Card>

      <div className="insight-grid">
        <Insight
          icon={AlertTriangle}
          title={leading ? `${leading.name} leads current failures` : "No failed tables in this selection"}
          detail={leading ? `${leading.Failed} of ${totalFailures} failed tables (${leadingPct.toFixed(1)}%). Select this insight's chart bar to focus the dashboard.` : "All visible current table observations are reporting Replicating."}
          tone="amber"
        />
        <Insight
          icon={Layers3}
          title={`${batchTrend.length} observed staging batches`}
          detail={`${formatNumber(stagingRows.length)} table-batch observations; ${batchFailRate.toFixed(1)}% are marked Failed. Batch snapshots remain separate from current facts.`}
          tone="blue"
        />
        <Insight
          icon={CheckCircle2}
          title={`${formatNumber(errorRows.filter((row) => row.IsResolved === 1).length)} of ${formatNumber(errorRows.length)} error events resolved`}
          detail={`${formatNumber(errorRows.reduce((sum, row) => sum + (row.OccurrenceCount ?? 0), 0))} total occurrences; open errors account for ${formatNumber(metrics.openOccurrences)}.`}
          tone="green"
        />
      </div>

      <div className="chart-grid">
        <TrendArea
          title="Replication status history"
          subtitle="Version records by ValidFrom date · not a cumulative volume series"
          data={historyTrend}
          className="span-8"
          series={[
            { key: "Replicating", label: "Replicating records", color: palette.teal },
            { key: "Failed", label: "Failed records", color: palette.red },
          ]}
        />
        <StatusDonut
          title="Current table health"
          subtitle="Latest current-state status mix"
          data={statusData}
          onSelect={onStatus}
          centerLabel="tables"
          className="span-4"
        />
        <Bars
          title="Failed tables by source database"
          subtitle="Top databases by current failure count · click a bar to filter"
          data={failures}
          series={[{ key: "Failed", label: "Failed tables", color: palette.red }]}
          horizontal
          onSelect={(row) => onDatabase(String(row.dbId))}
          className="span-6"
        />
        <Bars
          title="Processed bytes by database"
          subtitle="Current snapshot only · null measures omitted from totals"
          data={throughput}
          series={[{ key: "bytes", label: "Processed bytes", color: palette.blue }]}
          horizontal
          className="span-6"
        />
        <Bars
          title="Error resolution by database"
          subtitle="Event rows split by resolved state"
          data={errorDb}
          series={[
            { key: "Open", label: "Open events", color: palette.red },
            { key: "Resolved", label: "Resolved events", color: palette.teal },
          ]}
          stacked
          onSelect={(row) => onDatabase(String(row.dbId))}
          className="span-6"
        />
        <MixedChart
          title="Batch snapshot activity"
          subtitle="Rows replicated with failed table counts by extraction batch"
          data={batchTrend.map((row) => ({ name: row.name, rows: row.rows, failed: row.failed }))}
          className="span-6"
        />
      </div>

      <Panel title="Current exceptions" subtitle="Highest-impact failed tables · click a row to filter by database">
        <DataTable
          rows={currentRows.filter((row) => row.Status === "Failed")}
          onRowClick={onDrill}
          columns={[
            { key: "DatabaseName", label: "Database" },
            { key: "SchemaName", label: "Schema" },
            { key: "TableName", label: "Table" },
            { key: "ErrorCode", label: "Error code" },
            { key: "LastCompletedDate", label: "Last completed", format: (value) => displayDate(String(value ?? ""), { month: "short", day: "numeric", year: "numeric" }) },
            { key: "RowsReplicated", label: "Rows replicated", align: "right" },
          ]}
        />
      </Panel>
      <details className="validation-disclosure">
        <summary><span>Snapshot and KPI validation</span><small>5 baseline checks · complete extracted snapshot</small></summary>
        <div className="validation-grid">
          <div className="validation-source">
            <span className="validation-status"><CheckCircle2 size={15} /> Snapshot complete</span>
            <strong>{metadata.source}</strong>
            <span>Extracted {displayDate(metadata.extraction_timestamp_utc, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })} UTC</span>
            <span>{formatNumber(metadata.datasets.replication_current.row_count)} current · {formatNumber(metadata.datasets.replication_history.row_count)} history · {formatNumber(metadata.datasets.replication_error_log.row_count)} errors · {formatNumber(metadata.datasets.stg_replication_status.row_count)} staging rows</span>
            <span className="validation-notice">Source datetime values are retained; their source timezone is unspecified.</span>
          </div>
          <div className="validation-checks">
            {Object.entries(compareKpis(initialFilters())).map(([name, check]) => (
              <div className="validation-check" key={name}>
                <CheckCircle2 size={14} className={check.matches ? "check-pass" : "check-fail"} />
                <span>{name.replace(/_/g, " ")}</span>
                <b>{formatNumber(check.actual)}</b>
                <small>expected {formatNumber(check.documented)}</small>
              </div>
            ))}
          </div>
        </div>
      </details>
    </>
  );
}

export function ReplicationPage(props: Props) {
  const { currentRows, historyRows, onDatabase, onStatus, onDrill } = props;
  const statusData = [
    { name: "Replicating", value: currentRows.filter((row) => row.Status === "Replicating").length, color: palette.teal },
    { name: "Failed", value: currentRows.filter((row) => row.Status === "Failed").length, color: palette.red },
  ].filter((row) => row.value > 0);
  const dbStatuses = dbFailureRows(currentRows).slice(0, 10);
  const historyTrend = dailyCounts(historyRows, "ValidFrom");
  const rowsByDb = groupedDatabase(currentRows, "rows").slice(0, 10);
  const bytesByDb = groupedDatabase(currentRows, "bytes").slice(0, 10);
  const lastComplete = currentRows
    .filter((row) => row.LastCompletedDate)
    .map((row) => ({ ...row, completionDay: displayDate(row.LastCompletedDate, { month: "short", day: "numeric" }) }));
  const completionGroups = new Map<string, number>();
  lastComplete.forEach((row) => completionGroups.set(row.completionDay, (completionGroups.get(row.completionDay) ?? 0) + 1));
  const completions = [...completionGroups.entries()].map(([name, count]) => ({ name, count }));

  return (
    <>
      <div className="chart-grid">
        <StatusDonut title="Current health by status" subtitle="Click a segment to apply a global status filter" data={statusData} onSelect={onStatus} centerLabel="tables" className="span-4" />
        <StatusMatrix
          title="Status matrix by source database"
          subtitle="Click a count to filter the dashboard by database and status"
          data={dbStatuses}
          onSelect={(databaseId, status) => { onDatabase(databaseId); onStatus(status); }}
        />
        <TrendLines
          title="History version activity"
          subtitle="Rows per ValidFrom date; the extracted history starts Dec 17"
          data={historyTrend}
          className="span-6"
          series={[
            { key: "Replicating", label: "Replicating", color: palette.teal },
            { key: "Failed", label: "Failed", color: palette.red },
          ]}
        />
        <Bars
          title="Rows replicated by database"
          subtitle="Current snapshot sum; null measures are excluded"
          data={rowsByDb}
          series={[{ key: "rows", label: "Rows replicated", color: palette.blue }]}
          horizontal
          onSelect={(row) => onDatabase(String(row.dbId))}
          className="span-6"
        />
        <Bars
          title="Processed bytes by database"
          subtitle="Current snapshot sum"
          data={bytesByDb}
          series={[{ key: "bytes", label: "Processed bytes", color: palette.purple }]}
          horizontal
          onSelect={(row) => onDatabase(String(row.dbId))}
          className="span-6"
        />
        <Bars
          title="Last completed timestamp distribution"
          subtitle="Count of current table rows grouped by completion date"
          data={completions.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(-12)}
          series={[{ key: "count", label: "Table observations", color: palette.amber }]}
          className="span-6"
        />
      </div>
      <Panel title="Current table status detail" subtitle="One row per workspace, mirror, database, schema and table" className="span-12">
        <DataTable
          rows={[...currentRows].sort((a, b) => (a.Status === "Failed" ? -1 : 1) - (b.Status === "Failed" ? -1 : 1))}
          onRowClick={onDrill}
          columns={[
            { key: "DatabaseName", label: "Database" },
            { key: "SchemaName", label: "Schema" },
            { key: "TableName", label: "Table" },
            { key: "Status", label: "Status" },
            { key: "RowsReplicated", label: "Rows", align: "right" },
            { key: "ProcessedBytes", label: "Processed", align: "right", format: bytesColumn },
            { key: "LastCompletedDate", label: "Last completed", format: (value) => displayDate(String(value ?? ""), { month: "short", day: "numeric", year: "numeric" }) },
          ]}
        />
        <p className="table-note">Search and paginate the complete filtered current-state dataset.</p>
      </Panel>
    </>
  );
}

export function ReliabilityPage(props: Props) {
  const { errorRows, currentRows, onDatabase, onStatus } = props;
  const stateData = [
    { name: "Open", value: errorRows.filter((row) => row.IsResolved === 0).length, color: palette.red },
    { name: "Resolved", value: errorRows.filter((row) => row.IsResolved === 1).length, color: palette.teal },
  ].filter((row) => row.value > 0);
  const dbErrors = databaseErrorRows(errorRows).slice(0, 10);
  const occurrenceByDb = [...dbErrors].sort((a, b) => b.Occurrences - a.Occurrences).slice(0, 10);
  const trendMap = new Map<string, { name: string; Open: number; Resolved: number }>();
  errorRows.forEach((row) => {
    if (!row.FirstDetectedAt) return;
    const day = row.FirstDetectedAt.slice(0, 10);
    const item = trendMap.get(day) ?? { name: displayDate(row.FirstDetectedAt), Open: 0, Resolved: 0 };
    if (row.IsResolved === 1) item.Resolved += 1;
    if (row.IsResolved === 0) item.Open += 1;
    trendMap.set(day, item);
  });
  const errorTrend = [...trendMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => row);
  const repeated = errorRows.filter((row) => (row.OccurrenceCount ?? 0) > 1).length;
  const resolvedDurations = errorRows
    .filter((row) => row.ResolvedAt && row.FirstDetectedAt)
    .map((row) => (new Date(row.ResolvedAt!.replace(" ", "T")).getTime() - new Date(row.FirstDetectedAt!.replace(" ", "T")).getTime()) / 3_600_000)
    .filter((value) => value >= 0);
  const avgResolution = resolvedDurations.length ? resolvedDurations.reduce((sum, value) => sum + value, 0) / resolvedDurations.length : null;
  const topFailed = dbFailureRows(currentRows).filter((row) => row.Failed > 0).slice(0, 8);

  return (
    <>
      <Card>
        <MetricCard title="Open error events" value={errorRows.filter((row) => row.IsResolved === 0).length} helper="Current event rows unresolved" icon={AlertTriangle} tone="red" onClick={() => onStatus("Open")} />
        <MetricCard title="Open occurrences" value={errorRows.filter((row) => row.IsResolved === 0).reduce((sum, row) => sum + (row.OccurrenceCount ?? 0), 0)} helper="Sum of OccurrenceCount for open errors" icon={Activity} tone="amber" />
        <MetricCard title="Resolved events" value={errorRows.filter((row) => row.IsResolved === 1).length} helper="ResolvedAt retained where present" icon={CheckCircle2} tone="green" onClick={() => onStatus("Resolved")} />
        <MetricCard title="Recurring errors" value={repeated} helper="Events with more than one occurrence" icon={Zap} tone="blue" />
      </Card>
      <div className="chart-grid">
        <StatusDonut title="Open vs resolved" subtitle="Error event rows, not occurrence totals" data={stateData} onSelect={onStatus} centerLabel="events" className="span-4" />
        <TrendArea title="Error detections over time" subtitle="FirstDetectedAt by day and resolution state" data={errorTrend} className="span-8" series={[
          { key: "Open", label: "Open events", color: palette.red },
          { key: "Resolved", label: "Resolved events", color: palette.teal },
        ]} />
        <Bars title="Open error events by database" subtitle="Database error burden · click bar to filter" data={dbErrors} series={[
          { key: "Open", label: "Open events", color: palette.red },
          { key: "Resolved", label: "Resolved events", color: palette.teal },
        ]} horizontal stacked onSelect={(row) => onDatabase(String(row.dbId))} className="span-6" />
        <Bars title="Reported occurrences by database" subtitle="Sum of OccurrenceCount, distinct from event rows" data={occurrenceByDb} series={[
          { key: "Occurrences", label: "Occurrences", color: palette.purple },
        ]} horizontal onSelect={(row) => onDatabase(String(row.dbId))} className="span-6" />
        <Bars title="Current failed tables by database" subtitle="Compare operational failures with logged events" data={topFailed} series={[
          { key: "Failed", label: "Failed tables", color: palette.red },
        ]} horizontal onSelect={(row) => onDatabase(String(row.dbId))} className="span-6" />
        <Panel title="Recovery signal" subtitle="A snapshot-level diagnostic, not an SLA" className="span-6">
          <div className="recovery-summary">
            <div className="recovery-number">{avgResolution === null ? "—" : `${avgResolution.toFixed(1)}h`}</div>
            <strong>Average time to resolve</strong>
            <p>{resolvedDurations.length ? `Calculated for ${resolvedDurations.length} events with both timestamps.` : "No resolved event contains both detection and resolution timestamps; MTTR is unavailable."}</p>
            <div className="recovery-divider" />
            <span>Observed error category</span>
            <b>{errorRows.find((row) => row.ErrorCategory)?.ErrorCategory ?? "—"}</b>
            <span>Observed error codes</span>
            <b>{new Set(errorRows.map((row) => row.ErrorCode).filter(Boolean)).size || "—"}</b>
          </div>
        </Panel>
      </div>
      <Panel title="Error event register" subtitle="Messages, details and remediation SQL are intentionally not included in this dashboard bundle" className="span-12">
        <DataTable
          rows={[...errorRows].sort((a, b) => (a.IsResolved ?? 0) - (b.IsResolved ?? 0))}
          onRowClick={(row) => row.MirroredDatabaseId && onDatabase(row.MirroredDatabaseId)}
          columns={[
            { key: "DatabaseName", label: "Database" },
            { key: "ItemName", label: "Item" },
            { key: "ErrorCategory", label: "Category" },
            { key: "ErrorCode", label: "Code" },
            { key: "IsResolved", label: "State" },
            { key: "OccurrenceCount", label: "Occurrences", align: "right" },
            { key: "FirstDetectedAt", label: "First detected", format: (value) => displayDate(String(value ?? ""), { month: "short", day: "numeric", year: "numeric" }) },
            { key: "ResolvedAt", label: "Resolved", format: (value) => displayDate(String(value ?? ""), { month: "short", day: "numeric", year: "numeric" }) },
          ]}
        />
      </Panel>
    </>
  );
}

export function BatchesPage(props: Props) {
  const { stagingRows, onDatabase, onDrill } = props;
  const batches = batchRows(stagingRows);
  const rowsChart = batches.map((row) => ({ name: row.name, rows: row.rows, failed: row.failed }));
  const bytesChart = batches.map((row) => ({ name: row.name, bytes: row.bytes }));
  const statusByBatch = batches.map((batch) => {
    const matching = stagingRows.filter((row) => (row.BatchId ?? "").startsWith(batch.name));
    return {
      name: batch.name,
      Replicating: matching.filter((row) => row.Status === "Replicating").length,
      Failed: matching.filter((row) => row.Status === "Failed").length,
    };
  });
  const failedByDatabase = new Map<string, { name: string; dbId: string; failures: number }>();
  stagingRows.filter((row) => row.Status === "Failed").forEach((row) => {
    const dbId = row.MirroredDatabaseId ?? "";
    const item = failedByDatabase.get(dbId) ?? { name: row.DatabaseName ?? "Not specified", dbId, failures: 0 };
    item.failures += 1;
    failedByDatabase.set(dbId, item);
  });
  const dbFailures = [...failedByDatabase.values()].sort((a, b) => b.failures - a.failures).slice(0, 10);
  const totalFail = stagingRows.filter((row) => row.Status === "Failed").length;
  const perBatchCoverage = batches.map((batch) => ({
    name: batch.name,
    count: batch.count,
    failed: batch.failed,
    successRate: batch.count ? ((batch.count - batch.failed) / batch.count) * 100 : null,
    extracted: batch.extracted,
    rows: batch.rows,
    bytes: batch.bytes,
  }));
  const typicalRows = batches.length ? batches.reduce((sum, batch) => sum + batch.count, 0) / batches.length : 0;
  const completeness = typicalRows ? Math.min(...batches.map((batch) => (batch.count / typicalRows) * 100)) : null;

  return (
    <>
      <Card>
        <MetricCard title="Observed batches" value={batches.length} helper="Distinct BatchId values in current filter" icon={Layers3} tone="blue" />
        <MetricCard title="Table-batch observations" value={stagingRows.length} helper="Staging fact grain preserved" icon={Database} tone="green" />
        <MetricCard title="Failed observations" value={totalFail} helper={stagingRows.length ? `${((totalFail / stagingRows.length) * 100).toFixed(2)}% of staged rows` : "No staging records"} icon={AlertTriangle} tone={totalFail ? "amber" : "green"} />
        <MetricCard title="Batch size consistency" value={completeness} displayValue={completeness === null ? "—" : `${completeness.toFixed(1)}%`} helper="Smallest batch compared with the average size" icon={Gauge} tone="blue" progress={completeness} />
      </Card>
      <div className="chart-grid">
        <MixedChart title="Rows replicated by batch" subtitle="Staging snapshot totals and failed record count" data={rowsChart} className="span-6" />
        <Bars title="Processed bytes by batch" subtitle="Batch totals; no comparison with current fact totals" data={bytesChart} series={[
          { key: "bytes", label: "Processed bytes", color: palette.blue },
        ]} className="span-6" />
        <Bars title="Status mix by batch" subtitle="Observation counts by status" data={statusByBatch} series={[
          { key: "Replicating", label: "Replicating", color: palette.teal },
          { key: "Failed", label: "Failed", color: palette.red },
        ]} stacked className="span-6" />
        <Bars title="Failed table-batch observations by database" subtitle="Count of failed staging rows · click bar to filter" data={dbFailures} series={[
          { key: "failures", label: "Failed observations", color: palette.red },
        ]} horizontal onSelect={(row) => onDatabase(String(row.dbId))} className="span-6" />
        <TrendLines title="Batch success rate" subtitle="Calculated from each batch's own table-observation count" data={perBatchCoverage.map((row) => ({ name: row.name, rate: row.successRate }))} series={[
          { key: "rate", label: "Success rate %", color: palette.teal },
        ]} className="span-6" />
        <Panel title="Observed row count by batch" subtitle="Counts, not a source completeness guarantee" className="span-6">
          <div className="batch-coverage">
            {perBatchCoverage.map((batch) => (
              <div className="coverage-row" key={batch.name}>
                <div className="coverage-label"><b>{batch.name}</b><span>{displayDate(batch.extracted, { month: "short", day: "numeric", year: "numeric" })}</span></div>
                <div className="coverage-track"><i style={{ width: `${typicalRows ? Math.min((batch.count / typicalRows) * 100, 100) : 0}%` }} /></div>
                <div className="coverage-value">{formatNumber(batch.count)}</div>
              </div>
            ))}
            {perBatchCoverage.length === 0 && <EmptyState />}
          </div>
        </Panel>
      </div>
      <Panel title="Batch detail" subtitle="One record per batch and database table; source NULLs remain blank in the JSON" className="span-12">
        <DataTable
          rows={[...stagingRows].sort((a, b) => (a.BatchId ?? "").localeCompare(b.BatchId ?? ""))}
          onRowClick={onDrill}
          columns={[
            { key: "BatchId", label: "Batch", format: (value) => String(value ?? "—").slice(0, 8) },
            { key: "DatabaseName", label: "Database" },
            { key: "SchemaName", label: "Schema" },
            { key: "TableName", label: "Table" },
            { key: "Status", label: "Status" },
            { key: "RowsReplicated", label: "Rows replicated", align: "right" },
            { key: "ProcessedBytes", label: "Processed", align: "right", format: bytesColumn },
            { key: "ExtractedAt", label: "Extracted", format: (value) => displayDate(String(value ?? ""), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) },
          ]}
        />
        <p className="table-note">Search and paginate the complete filtered staging dataset.</p>
      </Panel>
    </>
  );
}

interface RemediationRecord {
  id: string;
  tableId: string;
  databaseName: string;
  tableName: string;
  errorCode: string;
  status: "pending" | "executing" | "completed" | "failed";
  sqlScript: string;
  executedAt?: string;
  result?: string;
  progress?: number;
}

export function RemediationCenterPage(props: Props) {
  const { currentRows, errorRows } = props;
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [remediationHistory, setRemediationHistory] = useState<RemediationRecord[]>(() => {
    const stored = localStorage.getItem("remediationHistory");
    return stored ? JSON.parse(stored) : [];
  });
  const [executing, setExecuting] = useState<string | null>(null);

  const failedTables = currentRows.filter((row) => row.Status === "Failed");
  const g07Errors = errorRows.filter((row) => row.ErrorCode === "G07");
  const affectedTables = failedTables.map((table) => ({
    id: `${table.MirroredDatabaseId}|${table.DatabaseName}|${table.TableName}`,
    databaseName: table.DatabaseName ?? "Unknown",
    tableName: table.TableName ?? "Unknown",
    schemaName: table.SchemaName ?? "dbo",
    status: table.Status,
    errorCode: table.ErrorCode ?? "Unknown",
    rows: table.RowsReplicated ?? 0,
    lastCompleted: table.LastCompletedDate,
  }));

  const g07AffectedTables = affectedTables.filter((table) =>
    g07Errors.some((error) =>
      error.DatabaseName === table.databaseName && error.ItemName?.includes(table.tableName)
    )
  );

  const selectedTableData = affectedTables.find((t) => t.id === selectedTable);
  const isG07 = selectedTable && g07Errors.some((error) =>
    error.DatabaseName === selectedTableData?.databaseName &&
    error.ItemName?.includes(selectedTableData?.tableName)
  );

  const generateSqlScript = (table: typeof affectedTables[0]): string => {
    if (isG07) {
      return `-- [SIMULATED] CDC Schema Change Remediation (G07) for ${table.schemaName}.${table.tableName}
-- Database: ${table.databaseName}
-- Generated: ${new Date().toISOString()}

-- Step 1: Check CDC is enabled on table
IF EXISTS (
  SELECT 1 FROM cdc.change_tables
  WHERE source_table = '${table.schemaName}.${table.tableName}'
)
BEGIN
  -- Step 2: Disable CDC on the table
  EXEC sys.sp_cdc_disable_table
    @source_schema = '${table.schemaName}',
    @source_name = '${table.tableName}',
    @capture_instance = NULL;

  -- Step 3: Drop and recreate CDC for schema changes
  EXEC sys.sp_cdc_enable_table
    @source_schema = '${table.schemaName}',
    @source_name = '${table.tableName}',
    @role_name = NULL,
    @supports_net_changes = 1;

  PRINT 'CDC remediation completed for ${table.schemaName}.${table.tableName}';
END
ELSE
BEGIN
  PRINT 'CDC is not enabled for ${table.schemaName}.${table.tableName}';
END`;
    }
    return `-- [SIMULATED] Replication Remediation for ${table.schemaName}.${table.tableName}
-- Database: ${table.databaseName}
-- Generated: ${new Date().toISOString()}

-- Step 1: Verify table replication status
SELECT TOP 1
  name,
  CASE WHEN crdt.cdc_enabled = 1 THEN 'CDC Enabled' ELSE 'CDC Disabled' END as replication_status
FROM sys.objects o
LEFT JOIN [cdc].[change_tables] crdt ON o.object_id = crdt.source_object_id
WHERE schema_name(o.schema_id) = '${table.schemaName}'
  AND o.name = '${table.tableName}';

-- Step 2: Reinitialize replication for this table
-- Note: This is a placeholder; actual remediation depends on your replication setup
PRINT 'Reinitializing replication for ${table.schemaName}.${table.tableName}...';

-- Step 3: Monitor replication lag
SELECT
  DB_NAME() as database_name,
  '${table.schemaName}.${table.tableName}' as table_name,
  GETDATE() as check_time;`;
  };

  const handleRunRemediation = async (tableId: string) => {
    const table = affectedTables.find((t) => t.id === tableId);
    if (!table) return;

    const sqlScript = generateSqlScript(table);
    const recordId = `rem_${Date.now()}`;

    const record: RemediationRecord = {
      id: recordId,
      tableId,
      databaseName: table.databaseName,
      tableName: table.tableName,
      errorCode: table.errorCode,
      status: "executing",
      sqlScript,
      progress: 0,
    };

    setRemediationHistory((prev) => [...prev, record]);
    setExecuting(recordId);

    // Simulate execution progress
    for (let i = 0; i <= 100; i += 20) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      setRemediationHistory((prev) =>
        prev.map((r) =>
          r.id === recordId ? { ...r, progress: i } : r
        )
      );
    }

    // Simulate completion
    const result = `✓ Remediation script simulated successfully
• Table: ${table.schemaName}.${table.tableName}
• Error Code: ${table.errorCode}${isG07 ? "\n• CDC schema change fix applied" : ""}
• Rows affected: ${table.rows.toLocaleString()}
• Last activity: ${displayDate(table.lastCompleted)}
• Status: Ready for replication restart`;

    setRemediationHistory((prev) =>
      prev.map((r) =>
        r.id === recordId
          ? {
              ...r,
              status: "completed",
              executedAt: new Date().toISOString(),
              result,
              progress: 100,
            }
          : r
      )
    );

    setExecuting(null);
  };

  const handleResetDemo = () => {
    if (confirm("Reset all simulated remediation history? This cannot be undone.")) {
      setRemediationHistory([]);
      localStorage.removeItem("remediationHistory");
      setSelectedTable(null);
    }
  };

  const handleCopyScript = () => {
    if (selectedTableData) {
      const script = generateSqlScript(selectedTableData);
      navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Persist history to localStorage
  useState(() => {
    localStorage.setItem("remediationHistory", JSON.stringify(remediationHistory));
  });

  const completedCount = remediationHistory.filter(
    (r) => r.status === "completed"
  ).length;
  const successRate = remediationHistory.length
    ? Math.round((completedCount / remediationHistory.length) * 100)
    : 0;

  return (
    <>
      <Card>
        <MetricCard
          title="Affected tables"
          value={failedTables.length}
          helper="Tables with current replication failures"
          icon={AlertTriangle}
          tone="red"
        />
        <MetricCard
          title="G07 CDC errors"
          value={g07AffectedTables.length}
          helper="Schema change errors detected"
          icon={Wrench}
          tone="amber"
        />
        <MetricCard
          title="Remediations executed"
          value={remediationHistory.filter((r) => r.status === "completed").length}
          helper="Simulated remediation scripts run"
          icon={CheckCircle2}
          tone="green"
        />
        <MetricCard
          title="Remediation success rate"
          value={successRate}
          displayValue={`${successRate}%`}
          helper="Completed remediations (simulated)"
          icon={Activity}
          tone="blue"
          progress={successRate}
        />
      </Card>

      <div className="chart-grid">
        <Panel
          title="Affected tables with errors"
          subtitle="Click to select and view remediation script"
          action={
            <button
              onClick={handleResetDemo}
              className="btn-secondary"
              title="Reset all simulated remediation history"
            >
              <RotateCcw size={16} />
              Reset demo
            </button>
          }
          className="span-6"
        >
          <div className="remediation-table-list">
            {affectedTables.length === 0 ? (
              <EmptyState />
            ) : (
              affectedTables.map((table) => {
                const isSelected = selectedTable === table.id;
                const remHistory = remediationHistory.filter(
                  (r) => r.tableId === table.id
                );
                const lastStatus = remHistory[remHistory.length - 1]?.status;
                const isG07Table = g07AffectedTables.some((t) => t.id === table.id);

                return (
                  <div
                    key={table.id}
                    className={`remediation-row ${isSelected ? "active" : ""}`}
                    onClick={() => setSelectedTable(table.id)}
                  >
                    <div className="remediation-info">
                      <span className="remediation-table">
                        {table.schemaName}.{table.tableName}
                      </span>
                      <span className="remediation-db">{table.databaseName}</span>
                      {isG07Table && (
                        <span
                          className="remediation-g07"
                          title="CDC Schema Change Error"
                        >
                          G07
                        </span>
                      )}
                    </div>
                    <div className="remediation-status">
                      {lastStatus === "completed" ? (
                        <span className="status-badge green">
                          <CheckCircle2 size={14} />
                          Fixed
                        </span>
                      ) : lastStatus === "executing" ? (
                        <span className="status-badge amber">
                          <Activity size={14} />
                          Running
                        </span>
                      ) : (
                        <span className="status-badge red">{table.errorCode}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        <Panel
          title="G07 CDC schema changes"
          subtitle="Tables with detected CDC schema change errors"
          className="span-6"
        >
          {g07AffectedTables.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="g07-list">
              {g07AffectedTables.map((table) => (
                <div key={table.id} className="g07-item">
                  <span className="g07-label">{table.tableName}</span>
                  <span className="g07-code">G07</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {selectedTableData && (
        <Panel
          title="SQL Fix Script Preview"
          subtitle={`Remediation for ${selectedTableData.schemaName}.${selectedTableData.tableName}${isG07 ? " (CDC Schema Change G07)" : ""} · [SIMULATED] No actual SQL will execute`}
          action={
            <div className="script-actions">
              <button
                onClick={handleCopyScript}
                className="btn-secondary"
                title="Copy script to clipboard"
              >
                {copied ? (
                  <>
                    <Check size={16} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={16} />
                    Copy
                  </>
                )}
              </button>
              <button
                onClick={() => handleRunRemediation(selectedTable!)}
                className="btn-primary"
                disabled={executing === `rem_${selectedTable}`}
                title="Run simulated remediation"
              >
                <Play size={16} />
                {executing === `rem_${selectedTable}`
                  ? "Executing..."
                  : "Run Remediation"}
              </button>
            </div>
          }
          className="span-12"
        >
          <pre className="sql-script">{generateSqlScript(selectedTableData)}</pre>
        </Panel>
      )}

      {remediationHistory.length > 0 && (
        <Panel
          title="Execution History"
          subtitle="Simulated remediation executions and results"
          className="span-12"
        >
          <div className="execution-history">
            {[...remediationHistory].reverse().map((record) => (
              <div key={record.id} className={`execution-record status-${record.status}`}>
                <div className="execution-header">
                  <span className="execution-table">
                    {record.databaseName} · {record.tableName}
                  </span>
                  <span className={`status-badge ${record.status === "completed" ? "green" : record.status === "executing" ? "amber" : "red"}`}>
                    {record.status === "completed" && <CheckCircle2 size={14} />}
                    {record.status === "executing" && <Activity size={14} />}
                    {record.status === "failed" && <AlertTriangle size={14} />}
                    {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                  </span>
                </div>
                {record.progress !== undefined && record.progress < 100 && (
                  <div className="execution-progress">
                    <div
                      className="progress-bar"
                      style={{ width: `${record.progress}%` }}
                    />
                    <span className="progress-text">{record.progress}%</span>
                  </div>
                )}
                {record.result && (
                  <pre className="execution-result">{record.result}</pre>
                )}
                {record.executedAt && (
                  <span className="execution-time">
                    {displayDate(record.executedAt, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
