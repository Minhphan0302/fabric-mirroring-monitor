import { useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
  FilterX,
  type LucideIcon,
} from "lucide-react";
import {
  formatBytes,
  formatCompact,
  formatNumber,
  numberOrNull,
} from "./calculations";

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <header className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function MetricCard({
  title,
  value,
  displayValue,
  helper,
  icon: Icon,
  tone,
  onClick,
  progress,
}: {
  title: string;
  value: number | null;
  displayValue?: string;
  helper: string;
  icon: LucideIcon;
  tone: "blue" | "green" | "amber" | "red";
  onClick?: () => void;
  progress?: number | null;
}) {
  const formatted =
    displayValue ??
    (value === null ? "—" : value >= 1_000_000_000 ? formatBytes(value) : formatNumber(value));
  return (
    <button
      type="button"
      className={`metric-card metric-${tone} ${onClick ? "metric-clickable" : ""}`}
      onClick={onClick}
      title={onClick ? `Filter visuals by ${title.toLowerCase()}` : undefined}
    >
      <span className="metric-icon"><Icon size={18} /></span>
      <span className="metric-title">{title}</span>
      <strong>{formatted}</strong>
      <span className="metric-helper">{helper}</span>
      {progress !== undefined && progress !== null && (
        <span className="metric-progress" aria-label={`${progress.toFixed(1)} percent`}>
          <i className={`progress-${tone}`} style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }} />
        </span>
      )}
    </button>
  );
}

export function FilterDropdown({
  label,
  options,
  selected,
  onChange,
  labelFor,
  search = false,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (value: string) => void;
  labelFor?: (value: string) => string;
  search?: boolean;
}) {
  const [query, setQuery] = useState("");
  const visible = options.filter((option) =>
    (labelFor?.(option) ?? option).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <details className="filter-dropdown">
      <summary>
        <span>{label}</span>
        {selected.length > 0 && <b>{selected.length}</b>}
        <ChevronDown size={14} />
      </summary>
      <div className="filter-menu">
        {search && (
          <input
            className="filter-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Find ${label.toLowerCase()}...`}
          />
        )}
        {visible.length === 0 && <p className="filter-empty">No matches</p>}
        {visible.map((option) => (
          <label key={option} className="filter-option">
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={() => onChange(option)}
            />
            <span>{labelFor?.(option) ?? option}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

export function EmptyState({ message = "No rows match the active filters." }: { message?: string }) {
  return (
    <div className="empty-state">
      <CircleHelp size={18} />
      <span>{message}</span>
    </div>
  );
}

export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: string | number | null; color?: string; dataKey?: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((item) => item.value !== null && item.value !== undefined);
  if (!rows.length) return null;
  return (
    <div className="chart-tooltip">
      {label != null && <strong>{label}</strong>}
      {rows.map((item, index) => {
        const numeric = numberOrNull(typeof item.value === "number" ? item.value : null);
        const isBytes = (item.dataKey ?? item.name ?? "").toLowerCase().includes("bytes");
        return (
          <div className="tooltip-line" key={`${item.name}-${index}`}>
            <i style={{ backgroundColor: item.color ?? "#5577f5" }} />
            <span>{item.name ?? "Value"}</span>
            <b>{numeric === null ? String(item.value) : isBytes ? formatBytes(numeric) : formatCompact(numeric)}</b>
          </div>
        );
      })}
    </div>
  );
}

export function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <button type="button" className="filter-chip" onClick={onRemove} title="Remove filter">
      {label}<FilterX size={12} />
    </button>
  );
}

export function TrendBadge({ value, label }: { value: string; label: "up" | "down" }) {
  const Icon = label === "up" ? ArrowUpRight : ArrowDownRight;
  return <span className={`trend-badge trend-${label}`}><Icon size={13} />{value}</span>;
}
