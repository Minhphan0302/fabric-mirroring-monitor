import { useMemo, useState } from "react";
import { Search, ArrowDown, ArrowUp, ArrowUpDown, Download } from "lucide-react";
import { formatBytes, formatNumber } from "./calculations";

export interface Column<T> {
  key: keyof T;
  label: string;
  format?: (value: unknown, row: T) => string;
  align?: "left" | "right";
  width?: string;
}

export function DataTable<T extends object>({
  rows,
  columns,
  onRowClick,
  emptyText = "No records for the selected filters.",
}: {
  rows: T[];
  columns: Column<T>[];
  onRowClick?: (row: T) => void;
  emptyText?: string;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const subset = needle
      ? rows.filter((row) =>
          columns.some((column) =>
            String((row as Record<string, unknown>)[String(column.key)] ?? "").toLowerCase().includes(needle),
          ),
        )
      : rows;
    if (!sortKey) return subset;
    return [...subset].sort((a, b) => {
      const left = (a as Record<string, unknown>)[String(sortKey)];
      const right = (b as Record<string, unknown>)[String(sortKey)];
      if (left == null && right == null) return 0;
      if (left == null) return 1;
      if (right == null) return -1;
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), undefined, { numeric: true });
      return ascending ? result : -result;
    });
  }, [rows, columns, query, sortKey, ascending]);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shownRows = filtered.slice(page * pageSize, (page + 1) * pageSize);

  function exportCsv() {
    const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [
      columns.map((column) => escape(column.label)).join(","),
      ...filtered.map((row) =>
        columns
          .map((column) => escape((row as Record<string, unknown>)[String(column.key)]))
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mirrord-data.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function sort(column: keyof T) {
    if (sortKey === column) setAscending((value) => !value);
    else {
      setSortKey(column);
      setAscending(true);
    }
  }

  return (
    <div className="table-shell">
      <div className="table-toolbar">
        <div className="table-count">{formatNumber(filtered.length)} records</div>
        <div className="table-tools">
          <label className="table-search">
            <Search size={14} />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search in table" />
          </label>
          <button type="button" className="export-button" onClick={exportCsv} disabled={!filtered.length} title="Export filtered rows as CSV">
            <Download size={13} /><span>CSV</span>
          </button>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={String(column.key)} style={{ width: column.width }} className={column.align === "right" ? "text-right" : ""}>
                  <button type="button" onClick={() => sort(column.key)}>
                    {column.label}
                    {sortKey === column.key ? ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ArrowUpDown size={12} className="sort-muted" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shownRows.map((row, index) => (
              <tr
                key={`${String((row as Record<string, unknown>).MirroredDatabaseId ?? "")}-${String((row as Record<string, unknown>).DatabaseName ?? "")}-${String((row as Record<string, unknown>).SchemaName ?? "")}-${String((row as Record<string, unknown>).TableName ?? "")}-${String((row as Record<string, unknown>).BatchId ?? "")}-${String((row as Record<string, unknown>).FirstDetectedAt ?? "")}-${index}`}
                onClick={() => onRowClick?.(row)}
                className={onRowClick ? "row-clickable" : ""}
              >
                {columns.map((column) => {
                  const value = (row as Record<string, unknown>)[String(column.key)];
                  const shown = column.format
                    ? column.format(value, row)
                    : value == null
                      ? "—"
                      : typeof value === "number"
                        ? formatNumber(value)
                        : String(value);
                  return (
                    <td key={String(column.key)} className={column.align === "right" ? "text-right" : ""}>
                      {column.key === "Status" || column.key === "IsResolved" ? (
                        <StatusPill value={column.key === "IsResolved" ? (value === 1 ? "Resolved" : value === 0 ? "Open" : null) : value} />
                      ) : shown}
                    </td>
                  );
                })}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td className="table-empty" colSpan={columns.length}>{emptyText}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-pagination">
        <span>
          {filtered.length ? `${formatNumber(page * pageSize + 1)}–${formatNumber(Math.min((page + 1) * pageSize, filtered.length))} of ${formatNumber(filtered.length)}` : "0 records"}
        </span>
        <div>
          <button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button>
          <span>Page {page + 1} of {pageCount}</span>
          <button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</button>
        </div>
      </div>
    </div>
  );
}

export function StatusPill({ value }: { value: unknown }) {
  if (value == null || value === "") return <span className="muted-value">—</span>;
  const text = String(value);
  const style = text === "Failed" || text === "Open" ? "pill-danger" : text === "Resolved" ? "pill-success" : "pill-neutral";
  return <span className={`status-pill ${style}`}><i />{text}</span>;
}

export function bytesColumn(value: unknown): string {
  return formatBytes(typeof value === "number" ? value : null);
}
