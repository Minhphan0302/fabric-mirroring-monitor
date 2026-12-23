/**
 * Analytics Engine Type Definitions
 * 
 * Type-safe models for the Fabric Mirroring Monitor analytics engine.
 * Defines dimension tables, fact tables, and computed metrics.
 */

// ============================================================================
// DIMENSION TYPES (Reference Data)
// ============================================================================

export interface Workspace {
  workspace_id: string;
  workspace_name: string;
  environment: 'dev' | 'test' | 'prod' | 'staging';
  created_at: string; // ISO 8601
  is_active: boolean;
}

export interface Mirror {
  mirror_id: string;
  workspace_id: string;
  mirror_name: string;
  source_type: string; // PostgreSQL, SQL Server, Snowflake, Oracle, etc.
  source_server: string;
  source_database: string;
  target_workspace: string;
  status: 'Active' | 'Inactive' | 'Paused';
  created_at: string; // ISO 8601
  last_modified_at: string; // ISO 8601
  is_active: boolean;
}

export interface Table {
  table_id: string;
  mirror_id: string;
  schema_name: string;
  table_name: string;
  row_count_estimate: number;
  is_cdc_enabled: boolean;
  last_schema_change: string; // ISO 8601
  primary_key: string;
  created_at: string; // ISO 8601
}

export interface ErrorType {
  error_id: string;
  error_code: string;
  error_name: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  is_recoverable: boolean;
  remediation_category: string;
}

export interface DateDimension {
  date_id: number; // YYYYMMDD format
  full_date: string; // YYYY-MM-DD
  year: number;
  month: number;
  day: number;
  day_name: string;
  week_of_year: number;
  is_weekend: boolean;
  date_desc: string;
}

// ============================================================================
// FACT TABLE TYPES (Event Data)
// ============================================================================

export type ReplicationStatus = 'RUNNING' | 'FAILED' | 'STALE';

export interface ReplicationStatusSnapshot {
  status_id: string;
  table_id: string;
  mirror_id: string;
  workspace_id: string;
  date_id: number;
  hour_of_day: number;
  status: ReplicationStatus;
  row_count: number; // Rows replicated in this hour
  byte_count: number; // Bytes transferred
  last_sync_time: string; // ISO 8601
  freshness_minutes: number; // Time since last sync
  replication_lag: number; // Minutes behind source
  is_latest: boolean; // Current snapshot indicator
  timestamp: string; // ISO 8601
}

export interface ErrorEvent {
  event_id: string;
  error_code: string;
  error_name: string;
  table_id: string;
  mirror_id: string;
  workspace_id: string;
  database_name: string;
  schema_name: string;
  table_name: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  occurred_at: string; // ISO 8601
  first_detected_at: string; // ISO 8601
  last_detected_at: string; // ISO 8601
  resolved_at: string | null; // ISO 8601 or null if unresolved
  is_resolved: boolean;
  occurrence_count: number; // How many times this error was detected
  error_message: string;
  affected_columns: string[];
  remediation_script: string | null; // SQL script for remediation (G07)
}

export interface BatchExecution {
  batch_id: string;
  mirror_id: string;
  workspace_id: string;
  batch_number: number;
  batch_start_time: string; // ISO 8601
  batch_end_time: string; // ISO 8601
  duration_seconds: number;
  tables_attempted: number;
  tables_succeeded: number;
  tables_failed: number;
  rows_replicated: number;
  bytes_transferred: number;
  throughput_rows_per_sec: number;
  success_rate: number; // 0-100
  status: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
}

// ============================================================================
// FILTER CONTEXT
// ============================================================================

export interface FilterContext {
  workspaceIds?: string[];
  mirrorIds?: string[];
  tableIds?: string[];
  dateRange?: {
    start: string; // YYYY-MM-DD
    end: string; // YYYY-MM-DD
  };
  statusFilters?: ReplicationStatus[];
  errorCodes?: string[];
  severityLevels?: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>;
  isResolved?: boolean;
}

// ============================================================================
// COMPUTED METRICS & KPIs
// ============================================================================

export interface HealthMetrics {
  totalDatabases: number;
  totalTables: number;
  healthyTables: number;
  warningTables: number;
  failedTables: number;
  replicationHealthRate: number; // Percentage 0-100
}

export interface LatencyMetrics {
  currentReplicationLag: number; // Minutes
  averageReplicationLag: number; // Minutes
  maxReplicationLag: number; // Minutes
  currentFreshness: number; // Minutes since last sync
  averageFreshness: number; // Minutes
}

export interface ErrorMetrics {
  openErrors: number; // is_resolved = false
  resolvedErrors: number; // is_resolved = true
  totalErrors: number;
  g07ErrorCount: number; // CDC Schema Change errors
  errorsByCategory: Record<string, number>;
  errorsBySeverity: Record<string, number>;
  criticalErrors: number;
}

export interface RemediationMetrics {
  successRate: number; // Percentage 0-100
  averageResolutionTimeMinutes: number;
  remediatedErrors: number;
  unremediatedErrors: number;
  g07RemediationRate: number; // G07 specific
}

export interface DataVolumeMetrics {
  totalRowsReplicated: number;
  totalBytesTransferred: number;
  averageThroughput: number; // Rows/sec
  dataVolumeGigabytes: number;
}

export interface BatchMetrics {
  totalBatches: number;
  successfulBatches: number;
  partialBatches: number;
  failedBatches: number;
  batchSuccessRate: number; // Percentage 0-100
  averageDurationSeconds: number;
  averageTables: number;
}

export interface AggregatedMetrics extends HealthMetrics, LatencyMetrics, ErrorMetrics, RemediationMetrics, DataVolumeMetrics, BatchMetrics {}

// ============================================================================
// TIME SERIES & TREND DATA
// ============================================================================

export interface TimeSeriesPoint {
  timestamp: string; // ISO 8601 or YYYY-MM-DD
  value: number;
  label?: string;
}

export interface TrendData {
  healthy: TimeSeriesPoint[];
  warning: TimeSeriesPoint[];
  failed: TimeSeriesPoint[];
  overallHealth: TimeSeriesPoint[];
}

export interface ErrorTrend {
  timestamp: string; // YYYY-MM-DD
  errorCount: number;
  resolvedCount: number;
  openCount: number;
}

export interface BatchTrend {
  timestamp: string; // YYYY-MM-DD
  successRate: number;
  averageDuration: number;
  volumeBytes: number;
}

// ============================================================================
// COMPARISON DATA
// ============================================================================

export interface MirrorComparison {
  mirror_id: string;
  mirror_name: string;
  healthRate: number;
  errorCount: number;
  avgLag: number;
  batchSuccessRate: number;
  dataVolumeGB: number;
}

export interface TableComparison {
  table_id: string;
  table_name: string;
  mirror_name: string;
  schema_name: string;
  status: ReplicationStatus;
  lag: number;
  freshness: number;
  errorCount: number;
}

// ============================================================================
// STATUS CHANGE HISTORY
// ============================================================================

export interface StatusChange {
  table_id: string;
  table_name: string;
  mirror_name: string;
  fromStatus: ReplicationStatus | null;
  toStatus: ReplicationStatus;
  timestamp: string; // ISO 8601
  durationInPreviousStatus?: number; // Minutes
}

// ============================================================================
// ERROR ANALYSIS
// ============================================================================

export interface ErrorAnalysis {
  errorCode: string;
  errorName: string;
  occurrences: number;
  affectedTables: number;
  severity: string;
  avgResolutionTime: number | null; // Minutes, null if unresolved
  remediationRate: number; // Percentage
  g07HasSQLScript: boolean;
  mostRecentOccurrence: string; // ISO 8601
}

// ============================================================================
// CACHED LOOKUPS (for performance)
// ============================================================================

export interface CachedDimensions {
  workspaceMap: Map<string, Workspace>;
  mirrorMap: Map<string, Mirror>;
  tableMap: Map<string, Table>;
  errorTypeMap: Map<string, ErrorType>;
  dateMap: Map<number, DateDimension>;
  mirrorsByWorkspace: Map<string, Mirror[]>;
  tablesByMirror: Map<string, Table[]>;
}

export interface IndexedFactData {
  replicationStatusByTableId: Map<string, ReplicationStatusSnapshot[]>;
  replicationStatusLatest: Map<string, ReplicationStatusSnapshot>; // Latest per table
  errorEventsByTableId: Map<string, ErrorEvent[]>;
  errorEventsByErrorCode: Map<string, ErrorEvent[]>;
  batchExecutionsByMirrorId: Map<string, BatchExecution[]>;
}
