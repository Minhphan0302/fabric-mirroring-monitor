import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Database,
  Layers3,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  databaseLabel,
  displayDate,
  filterConfig,
  filterCurrent,
  filterErrors,
  filterHistory,
  filterStaging,
  initialFilters,
  latestExtractedAt,
  statusOptions,
} from "./calculations";
import { config, current, history, metadata, staging } from "./data";
import { FilterChip, FilterDropdown } from "./components";
import { BatchesPage, OverviewPage, ReliabilityPage, ReplicationPage, RemediationCenterPage } from "./pages";
import type { FilterState, ReplicationRow } from "./types";

type PageId = "overview" | "replication" | "reliability" | "batches" | "remediation";
const pages: Array<{ id: PageId; label: string; icon: typeof Activity; section: string }> = [
  { id: "overview", label: "Status Overview", icon: BarChart3, section: "Monitor" },
  { id: "replication", label: "Replication", icon: Activity, section: "Monitor" },
  { id: "reliability", label: "Errors & recovery", icon: AlertTriangle, section: "Investigate" },
  { id: "batches", label: "Batch monitoring", icon: Layers3, section: "Investigate" },
  { id: "remediation", label: "Remediation", icon: ShieldCheck, section: "Remediate" },
];

const pageCopy: Record<PageId, { title: string; subtitle: string }> = {
  overview: { title: "Database monitoring overview", subtitle: "Snapshot of mirror health, replication failures and database throughput." },
  replication: { title: "Replication health", subtitle: "Monitor table status, freshness, completed work and historical changes." },
  reliability: { title: "Errors & recovery", subtitle: "Track open database incidents, occurrence counts and resolution signals." },
  batches: { title: "Batch monitoring", subtitle: "Review batch-level replication outcomes separately from current database health." },
  remediation: { title: "Remediation Center", subtitle: "Interactive simulated workflows for replication error remediation and resolution." },
};

function MultiSelect({
  label,
  selected,
  options,
  onChange,
  labelFor,
  search,
}: {
  label: string;
  selected: string[];
  options: string[];
  onChange: (value: string) => void;
  labelFor?: (value: string) => string;
  search?: boolean;
}) {
  return <FilterDropdown label={label} options={options} selected={selected} onChange={onChange} labelFor={labelFor} search={search} />;
}

export default function App() {
  const getInitialPage = (): PageId => {
    const params = new URLSearchParams(window.location.search);
    const pageParam = params.get("page");
    if (pageParam && ["overview", "replication", "reliability", "batches", "remediation"].includes(pageParam)) {
      return pageParam as PageId;
    }
    return "overview";
  };

  const [page, setPage] = useState<PageId>(getInitialPage);
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [mobileOpen, setMobileOpen] = useState(false);
  const bounds = useMemo(() => initialFilters(), []);
  const mirrorOptions = useMemo(
    () => config.map((row) => row.MirroredDatabaseId).filter((value): value is string => value !== null),
    [],
  );
  const allFacts = useMemo(() => [...current, ...history, ...staging], []);
  const distinct = (values: Array<string | null | undefined>) =>
    [...new Set(values.filter((value): value is string => value !== null && value !== undefined))].sort();
  const databaseOptions = useMemo(() => distinct(allFacts.map((row) => row.DatabaseName)), [allFacts]);
  const schemaOptions = useMemo(
    () => distinct(allFacts.filter((row) =>
      (filters.databaseNames.length === 0 || (row.DatabaseName !== null && filters.databaseNames.includes(row.DatabaseName))) &&
      (filters.mirroredDatabaseIds.length === 0 || (row.MirroredDatabaseId !== null && filters.mirroredDatabaseIds.includes(row.MirroredDatabaseId))),
    ).map((row) => row.SchemaName)),
    [allFacts, filters.databaseNames, filters.mirroredDatabaseIds],
  );
  const tableOptions = useMemo(
    () => distinct(allFacts.filter((row) =>
      (filters.databaseNames.length === 0 || (row.DatabaseName !== null && filters.databaseNames.includes(row.DatabaseName))) &&
      (filters.schemaNames.length === 0 || (row.SchemaName !== null && filters.schemaNames.includes(row.SchemaName))) &&
      (filters.mirroredDatabaseIds.length === 0 || (row.MirroredDatabaseId !== null && filters.mirroredDatabaseIds.includes(row.MirroredDatabaseId))),
    ).map((row) => row.TableName)),
    [allFacts, filters.databaseNames, filters.schemaNames, filters.mirroredDatabaseIds],
  );
  const currentRows = useMemo(() => filterCurrent(filters), [filters]);
  const historyRows = useMemo(() => filterHistory(filters), [filters]);
  const errorRows = useMemo(() => filterErrors(filters), [filters]);
  const stagingRows = useMemo(() => filterStaging(filters), [filters]);
  const title = pageCopy[page];
  const extraction = latestExtractedAt();
  const activeMirrorCount = filterConfig(filters).filter((row) => row.IsActive === 1).length;
  const selectedStatus = statusOptions().filter((status) => filters.statuses.includes(status));

  function toggleList(key: keyof Pick<FilterState, "mirroredDatabaseIds" | "databaseNames" | "schemaNames" | "tableNames" | "statuses">, value: string) {
    setFilters((state) => {
      const values = state[key];
      return {
        ...state,
        [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
      };
    });
  }

  function selectDatabase(id: string) {
    if (!id) return;
    toggleList("mirroredDatabaseIds", id);
  }

  function selectStatus(value: string) {
    toggleList("statuses", value);
  }

  function drillToTable(row: ReplicationRow) {
    setFilters((state) => ({
      ...state,
      mirroredDatabaseIds: row.MirroredDatabaseId ? [row.MirroredDatabaseId] : state.mirroredDatabaseIds,
      databaseNames: row.DatabaseName ? [row.DatabaseName] : state.databaseNames,
      schemaNames: row.SchemaName ? [row.SchemaName] : state.schemaNames,
      tableNames: row.TableName ? [row.TableName] : state.tableNames,
    }));
  }

  function clearDatabase(id: string) {
    setFilters((state) => ({ ...state, mirroredDatabaseIds: state.mirroredDatabaseIds.filter((value) => value !== id) }));
  }

  function reset() {
    setFilters(initialFilters());
  }

  function resetDates() {
    setFilters((state) => ({ ...state, startDate: bounds.startDate, endDate: bounds.endDate }));
  }

  const dateIsFiltered = filters.startDate !== bounds.startDate || filters.endDate !== bounds.endDate;
  const dirty =
    filters.mirroredDatabaseIds.length > 0 ||
    filters.databaseNames.length > 0 ||
    filters.schemaNames.length > 0 ||
    filters.tableNames.length > 0 ||
    filters.statuses.length > 0 ||
    dateIsFiltered;

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Activity size={20} strokeWidth={2.6} /></div>
          <div><strong>mirrord</strong><span>DATABASE MONITORING</span></div>
          <button type="button" className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-switch">
          <div className="workspace-icon"><Database size={16} /></div>
          <div className="workspace-label"><small>WORKSPACE</small><strong>{config[0]?.ProjectName ?? "Warehouse"}</strong></div>
          <ChevronDown size={15} />
        </div>
        <nav className="side-nav">
          {["Monitor", "Investigate", "Remediate"].map((section) => (
            <div className="nav-section" key={section}>
              <p>{section}</p>
              {pages.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${page === item.id ? "nav-active" : ""}`}
                    onClick={() => { 
                      setPage(item.id); 
                      window.history.replaceState({}, "", `?page=${item.id}`);
                      setMobileOpen(false); 
                    }}
                    type="button"
                  >
                    <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
                    {item.id === "reliability" && <em>{metadata.validation.kpis.open_error_count}</em>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-status"><span className="status-dot" /><span>Snapshot ready</span><Check size={14} /></div>
          <p>Mirroring monitor<br />Warehouse snapshot</p>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <button type="button" className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><SlidersHorizontal size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{title.title}</strong></div>
          <div className="topbar-right">
            <span className="offline-badge"><i /> Offline-ready snapshot</span>
            <span className="avatar">DO</span>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> DATABASE MONITORING / MIRRORING</div>
              <h1>{title.title}</h1>
              <p>{title.subtitle}</p>
            </div>
            <div className="heading-snapshot">
              <div className="snapshot-icon"><CalendarDays size={17} /></div>
              <div><small>LAST EXTRACTED</small><strong>{displayDate(extraction, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</strong><span>Warehouse time · timezone not specified</span></div>
            </div>
          </div>

          <section className="filter-bar" aria-label="Global filters">
            <div className="filter-bar-title"><SlidersHorizontal size={15} /><strong>Filters</strong><span>GLOBAL</span></div>
            <div className="filter-controls">
              <MultiSelect
                label="Mirrored database"
                options={mirrorOptions}
                selected={filters.mirroredDatabaseIds}
                onChange={(value) => toggleList("mirroredDatabaseIds", value)}
                labelFor={(id) => databaseLabel(id)}
                search
              />
              <MultiSelect
                label="Status"
                options={statusOptions().concat(["Open", "Resolved"]).filter((value, index, list) => list.indexOf(value) === index)}
                selected={selectedStatus}
                onChange={selectStatus}
              />
              <MultiSelect label="Source database" options={databaseOptions} selected={filters.databaseNames} onChange={(value) => toggleList("databaseNames", value)} search />
              <MultiSelect label="Schema" options={schemaOptions} selected={filters.schemaNames} onChange={(value) => toggleList("schemaNames", value)} search />
              <MultiSelect label="Table" options={tableOptions} selected={filters.tableNames} onChange={(value) => toggleList("tableNames", value)} search />
              <div className="date-filter">
                <CalendarDays size={14} />
                <input aria-label="Start date" type="date" min={bounds.startDate} max={filters.endDate || bounds.endDate} value={filters.startDate} onChange={(event) => setFilters((state) => ({ ...state, startDate: event.target.value }))} />
                <span>to</span>
                <input aria-label="End date" type="date" min={filters.startDate || bounds.startDate} max={bounds.endDate} value={filters.endDate} onChange={(event) => setFilters((state) => ({ ...state, endDate: event.target.value }))} />
              </div>
              <button type="button" className="reset-button" disabled={!dirty} onClick={reset}><RotateCcw size={14} /> Reset</button>
            </div>
            {dirty && (
              <div className="filter-chips">
                {filters.mirroredDatabaseIds.map((id) => <FilterChip key={id} label={databaseLabel(id)} onRemove={() => clearDatabase(id)} />)}
                {filters.databaseNames.map((name) => <FilterChip key={`db-${name}`} label={`Database: ${name}`} onRemove={() => toggleList("databaseNames", name)} />)}
                {filters.schemaNames.map((name) => <FilterChip key={`schema-${name}`} label={`Schema: ${name}`} onRemove={() => toggleList("schemaNames", name)} />)}
                {filters.tableNames.map((name) => <FilterChip key={`table-${name}`} label={`Table: ${name}`} onRemove={() => toggleList("tableNames", name)} />)}
                {filters.statuses.map((status) => <FilterChip key={status} label={status} onRemove={() => toggleList("statuses", status)} />)}
                {dateIsFiltered && <FilterChip label={`${filters.startDate || "Any"} — ${filters.endDate || "Any"}`} onRemove={resetDates} />}
                <span className="filter-result-count">{currentRows.length} current records · {errorRows.length} errors · {stagingRows.length} batch rows</span>
              </div>
            )}
          </section>

          <div className="page-body">
            {page === "overview" && <OverviewPage filters={filters} currentRows={currentRows} historyRows={historyRows} errorRows={errorRows} stagingRows={stagingRows} onDatabase={selectDatabase} onStatus={selectStatus} onDrill={drillToTable} />}
            {page === "replication" && <ReplicationPage filters={filters} currentRows={currentRows} historyRows={historyRows} errorRows={errorRows} stagingRows={stagingRows} onDatabase={selectDatabase} onStatus={selectStatus} onDrill={drillToTable} />}
            {page === "reliability" && <ReliabilityPage filters={filters} currentRows={currentRows} historyRows={historyRows} errorRows={errorRows} stagingRows={stagingRows} onDatabase={selectDatabase} onStatus={selectStatus} onDrill={drillToTable} />}
            {page === "batches" && <BatchesPage filters={filters} currentRows={currentRows} historyRows={historyRows} errorRows={errorRows} stagingRows={stagingRows} onDatabase={selectDatabase} onStatus={selectStatus} onDrill={drillToTable} />}
            {page === "remediation" && <RemediationCenterPage filters={filters} currentRows={currentRows} historyRows={historyRows} errorRows={errorRows} stagingRows={stagingRows} onDatabase={selectDatabase} onStatus={selectStatus} onDrill={drillToTable} />}
          </div>

          <footer className="page-footer">
            <span><ShieldCheck size={14} /> Read-only snapshot · no live Warehouse calls</span>
            <span>{activeMirrorCount} active mirrors in view <b>·</b> {metadata.datasets.replication_current.row_count} current fact rows</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
