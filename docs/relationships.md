# Relationships and Cardinality

## Database constraints

Metadata inspection found no primary-key or foreign-key constraints in the eight user tables.

## Verified key uniqueness

The following candidate keys had no duplicate rows and no null candidate-key columns:

| Table | Candidate key | Row count | Unique count | Verdict |
|---|---|---:|---:|---|
| `mirroring_metadata_cache` | `WorkspaceId, MirroredDatabaseId` | 6 | 6 | Verified for current data |
| `mirroring_monitor_config` | `WorkspaceId, MirroredDatabaseId` | 14 | 14 | Verified for current data |
| `replication_current` | `WorkspaceId, MirroredDatabaseId, DatabaseName, SchemaName, TableName` | 692 | 692 | Verified for current data |
| `replication_history` | `WorkspaceId, MirroredDatabaseId, DatabaseName, SchemaName, TableName, ValidFrom, ValidTo` | 885 | 885 | Verified for current data |
| `replication_error_log` | `WorkspaceId, MirroredDatabaseId, DatabaseName, ItemName, ErrorCode, FirstDetectedAt` | 74 | 74 | Verified for current data |
| `replication_fix_server` | `SourceServer` | 1 | 1 | Verified for current data |
| `replication_server_connection` | `SourceServer` | 3 | 3 | Verified for current data |
| `stg_replication_status` | `BatchId, WorkspaceId, MirroredDatabaseId, DatabaseName, SchemaName, TableName` | 4,844 | 4,844 | Verified for current data |

Key uniqueness proves uniqueness for the scanned snapshot only; it does not prove an enforced database constraint.

## Verified join coverage

| Relationship | Left rows | Matched | Missing | Assessment |
|---|---:|---:|---:|---|
| `replication_current -> mirroring_monitor_config` on workspace and mirrored database | 692 | 692 | 0 | 100% coverage |
| `replication_history -> mirroring_monitor_config` | 885 | 885 | 0 | 100% coverage |
| `replication_error_log -> mirroring_monitor_config` | 74 | 74 | 0 | 100% coverage |
| `stg_replication_status -> mirroring_monitor_config` | 4,844 | 4,844 | 0 | 100% coverage |
| `replication_current -> replication_history` on table identity plus `IsCurrent=1` | 692 | 692 | 0 | 100% coverage |
| `mirroring_monitor_config -> replication_server_connection` on `SourceServer` | 14 | 1 | 13 | 7.14% coverage |
| `mirroring_monitor_config -> replication_fix_server` on `SourceServer` | 14 | 0 | 14 | 0% coverage |

## Inferred analytical relationships

These relationships are suitable for a star schema but are not enforced foreign keys:

| From | Cardinality | To | Join key | Confidence |
|---|---|---|---|---|
| Fact replication current | Many-to-one | Dim mirrored database | `WorkspaceId, MirroredDatabaseId` | High; 100% coverage |
| Fact replication history | Many-to-one | Dim mirrored database | `WorkspaceId, MirroredDatabaseId` | High; 100% coverage |
| Fact error log | Many-to-one | Dim mirrored database | `WorkspaceId, MirroredDatabaseId` | High; 100% coverage |
| Fact staging status | Many-to-one | Dim mirrored database | `WorkspaceId, MirroredDatabaseId` | High; 100% coverage |
| Fact replication current/history/staging | Many-to-one | Dim database table | `DatabaseName, SchemaName, TableName` | High structurally; dimensions should be created from distinct combinations |
| Dim mirrored database | Many-to-one | Dim source server | `SourceServer` | Low in observed data because server joins cover only 1 of 14 config rows |
| Fact table | Many-to-one | Dim status | `Status` | High; only `Replicating` and `Failed` are observed |
| Fact error | Many-to-one | Dim error | `ErrorCode, ErrorCategory` | High for observed data; only one category/code observed |

## Relationship cautions

- `replication_history` represents versioned changes. Use `ValidFrom <= selected_date` and `ValidTo >= selected_date` or `IsCurrent=1` rather than treating all history rows as additive snapshots.
- `stg_replication_status` contains 7 batch IDs and 4,844 rows. Aggregate measures by batch and avoid comparing or summing snapshots with current-state or historical facts.
- `replication_error_log.OccurrenceCount` is an additive metric for the error event; do not sum `OccurrenceCount` and row count interchangeably.
- `RowsReplicated` and `ProcessedBytes` are snapshot or event measures depending on fact table. Avoid summing multiple fact types for a single KPI without explicit aggregation semantics.
- Source-server joins are weak. Preserve the server key in the fact and add a low-confidence/surrogate relationship only after confirming normalized server values.
