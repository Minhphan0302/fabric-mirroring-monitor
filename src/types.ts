export type Nullable<T> = T | null;

export interface ReplicationRow {
  WorkspaceId: string | null;
  MirroredDatabaseId: string | null;
  DatabaseName: string | null;
  SchemaName: string | null;
  TableName: string | null;
  ItemName: string | null;
  Status: string | null;
  RowsReplicated: number | null;
  ProcessedBytes: number | null;
  LastCompletedDate: string | null;
  ErrorCode: string | null;
  ErrorCategory: string | null;
  ExtractedAt?: string | null;
  ValidFrom?: string | null;
  ValidTo?: string | null;
  IsCurrent?: number | null;
  BatchId?: string | null;
  SourceServer: string | null;
  SourceDatabase: string | null;
}

export interface ErrorRow {
  WorkspaceId: string | null;
  MirroredDatabaseId: string | null;
  DatabaseName: string | null;
  ItemName: string | null;
  ErrorCode: string | null;
  ErrorCategory: string | null;
  FirstDetectedAt: string | null;
  LastDetectedAt: string | null;
  ResolvedAt: string | null;
  IsResolved: number | null;
  OccurrenceCount: number | null;
  SourceServer: string | null;
  SourceDatabase: string | null;
}

export interface ConfigRow {
  WorkspaceId: string | null;
  MirroredDatabaseId: string | null;
  IsActive: number | null;
  CreatedAt: string | null;
  UpdatedAt: string | null;
  Environment: string | null;
  ProjectName: string | null;
  WorkspaceName: string | null;
  MirroredDatabaseName: string | null;
  SourceServer: string | null;
  SourceDatabase: string | null;
}

export interface ServerRow {
  SourceServer: string | null;
  ConnectionId: string | null;
  DefaultDatabase: string | null;
  Environment: string | null;
  IsActive: number | null;
}

export interface FixRow {
  SourceServer: string | null;
  TotalDatabases: number | null;
  TotalTables: number | null;
  GeneratedAt: string | null;
}

export interface SnapshotMetadata {
  source: string;
  workspace_id: string;
  item_id: string;
  extraction_timestamp_utc: string;
  timezone_notice: string;
  datasets: Record<string, { row_count: number; source_table: string }>;
  validation: {
    complete: boolean;
    truncated: boolean;
    join_coverage: Record<
      string,
      { left_row_count: number; matched_row_count: number; unmatched_row_count: number; coverage_pct: number }
    >;
    kpis: Record<string, number>;
  };
}

export interface FilterState {
  mirroredDatabaseIds: string[];
  databaseNames: string[];
  schemaNames: string[];
  tableNames: string[];
  statuses: string[];
  startDate: string;
  endDate: string;
}

export interface ChartRow {
  name: string;
  [key: string]: string | number | null;
}
