# Logical Data Model

## Business domain

The available Warehouse is specifically designed for monitoring SQL database mirroring and replication. The primary business domain is **Mirrored Database Operations**. Secondary domains are **error and remediation management**, **batch monitoring**, and **source-server inventory**.

## Verified facts

The following classifications are based on row counts, measures, timestamps, and repeated status dimensions:

| Model role | Table | Why |
|---|---|---|
| Fact/snapshot | `replication_current` | One current row per replicated table; numeric measures and status/error attributes |
| Fact/history | `replication_history` | Versioned and validity-dated status observations |
| Fact/error | `replication_error_log` | One error event per candidate key; occurrence count and resolved state |
| Fact/batch staging | `stg_replication_status` | Batch-level status observations and numeric replication measures |
| Aggregate | `replication_fix_server` | Server-level total databases/tables and generated remediation SQL |
| Configuration dimension | `mirroring_monitor_config` | Stable mirrored-database/workspace attributes |
| Server dimension | `replication_server_connection` | Source server connection and environment attributes |
| Refresh metadata | `mirroring_metadata_cache` | Technical cache metadata for the mirrored source |

No primary key or foreign key constraints exist in the Warehouse metadata. Candidate keys and relationships in this document are therefore analytical inferences validated by aggregate checks.

## Logical star schema

```mermaid
erDiagram
    DIM_WORKSPACE ||--o{ DIM_MIRRORED_DATABASE : contains
    DIM_MIRRORED_DATABASE ||--o{ FACT_REPLICATION_CURRENT : tracks
    DIM_MIRRORED_DATABASE ||--o{ FACT_REPLICATION_HISTORY : tracks
    DIM_MIRRORED_DATABASE ||--o{ FACT_REPLICATION_ERROR : tracks
    DIM_MIRRORED_DATABASE ||--o{ FACT_REPLICATION_BATCH : tracks

    DIM_SOURCE_SERVER ||--o{ DIM_MIRRORED_DATABASE : serves
    DIM_DATABASE_TABLE ||--o{ FACT_REPLICATION_CURRENT : identifies
    DIM_DATABASE_TABLE ||--o{ FACT_REPLICATION_HISTORY : identifies
    DIM_DATABASE_TABLE ||--o{ FACT_REPLICATION_BATCH : identifies

    DIM_DATE ||--o{ FACT_REPLICATION_CURRENT : extracted_on
    DIM_DATE ||--o{ FACT_REPLICATION_HISTORY : valid_from
    DIM_DATE ||--o{ FACT_REPLICATION_ERROR : detected_on
    DIM_DATE ||--o{ FACT_REPLICATION_BATCH : extracted_on

    DIM_STATUS ||--o{ FACT_REPLICATION_CURRENT : status
    DIM_STATUS ||--o{ FACT_REPLICATION_HISTORY : status
    DIM_STATUS ||--o{ FACT_REPLICATION_BATCH : status
    DIM_ERROR ||--o{ FACT_REPLICATION_ERROR : error

    FACT_REPLICATION_CURRENT {
        varchar WorkspaceId
        varchar MirroredDatabaseId
        varchar DatabaseName
        varchar SchemaName
        varchar TableName
        varchar Status
        bigint RowsReplicated
        bigint ProcessedBytes
        datetime2 LastCompletedDate
        datetime2 ExtractedAt
    }
    FACT_REPLICATION_HISTORY {
        varchar WorkspaceId
        varchar MirroredDatabaseId
        varchar DatabaseName
        varchar SchemaName
        varchar TableName
        varchar Status
        bigint RowsReplicated
        bigint ProcessedBytes
        datetime2 ValidFrom
        datetime2 ValidTo
        bit IsCurrent
    }
    FACT_REPLICATION_ERROR {
        varchar WorkspaceId
        varchar MirroredDatabaseId
        varchar DatabaseName
        varchar ItemName
        varchar ErrorCode
        varchar ErrorCategory
        datetime2 FirstDetectedAt
        datetime2 ResolvedAt
        int OccurrenceCount
        bit IsResolved
    }
    FACT_REPLICATION_BATCH {
        varchar BatchId
        varchar WorkspaceId
        varchar MirroredDatabaseId
        varchar DatabaseName
        varchar SchemaName
        varchar TableName
        varchar Status
        bigint RowsReplicated
        bigint ProcessedBytes
        datetime2 ExtractedAt
    }
    DIM_MIRRORED_DATABASE {
        varchar WorkspaceId
        varchar MirroredDatabaseId
        varchar MirroredDatabaseName
        varchar Environment
        varchar ProjectName
        varchar SourceServer
        varchar SourceDatabase
    }
    DIM_SOURCE_SERVER {
        varchar SourceServer
        varchar ConnectionId
        varchar DefaultDatabase
        varchar Environment
        bit IsActive
    }
    DIM_DATABASE_TABLE {
        varchar DatabaseName
        varchar SchemaName
        varchar TableName
        varchar ItemName
    }
```

## Recommended surrogate dimensions

### DimMirroredDatabase

Use `mirroring_monitor_config` as the source. Recommended keys are:

- `WorkspaceId`
- `MirroredDatabaseId`
- Attributes: workspace name, mirrored database name, environment, project name, source server, source database, active state, created/updated timestamps

### DimSourceServer

Use `replication_server_connection` where available. Recommended key: `SourceServer`. The data currently shows poor join coverage to `mirroring_monitor_config`, so source-server matching should remain a monitored data-quality issue rather than an assumed guaranteed relationship.

### DimDatabaseTable

Build from the distinct `DatabaseName, SchemaName, TableName, ItemName` combinations found in current, history, and staging tables. `SchemaName` and `TableName` are the best confirmed table-level identifiers; `ItemName` is the broader Fabric item/display name.

### DimStatus

Build distinct status values from current, history, and staging. In the observed data, values are `Replicating` and `Failed`.

### DimError

Build distinct `ErrorCode, ErrorCategory, ErrorMessage` combinations from error and replication fact tables. The observed error population is `G07 - CDC Schema Changes`.

### DimDate

Create date grains from `ExtractedAt`, `LastCompletedDate`, `ValidFrom`, `ValidTo`, `FirstDetectedAt`, `LastDetectedAt`, `ResolvedAt`, and `GeneratedAt`. Use UTC or source timezone consistently after obtaining timezone metadata.
