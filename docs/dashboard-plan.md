# Dashboard Plan

## Recommended primary dashboard: Mirrored Database Operations

**Business owner:** Data engineering/SQL database operations  
**Primary audience:** Platform operators, data engineers, database administrators  
**Refresh:** Near real time or on each warehouse refresh  
**Primary fact:** `replication_current`

## Executive page

### KPIs

- Active mirrored databases: 14
- Current failed tables: 26
- Current replication success rate: 666 / 692 = 96.24% of observed table rows
- Open error rows: 64 of 74 if `IsResolved=0` is used across current observed error rows
- Open occurrence volume: calculated as `SUM(OccurrenceCount) WHERE IsResolved=0`; value not yet separately queried
- Latest extraction time: 2026-12-21 02:40:11; source timezone is not verified, so label as warehouse time until timezone metadata is confirmed

### Visuals

- KPI tiles for health, failed tables, active databases, and unresolved occurrences
- Status split donut or 100% stacked bar
- Time series of rows and bytes from `replication_history`
- Table-level failure matrix grouped by database and schema
- Freshness gauge based on `ExtractedAt`

## Replication monitoring page

### Filters

- Workspace
- Mirrored database
- Environment
- Source server (flag low join coverage)
- Source database
- Database
- Schema
- Table
- Status
- Last completed date

### Visuals

- Current table status matrix
- Top databases and tables by failed count
- Top tables by rows replicated
- Top tables by processed bytes
- Current status distribution
- Extraction freshness trend
- History status transitions

## Error and remediation page

### Filters

- Error category
- Error code
- Resolved state
- First detected date
- Last detected date
- Mirrored database
- Source database

### Visuals

- Open vs resolved error count
- Occurrence count by error category/code
- Mean occurrences per error
- Recurring error ranking
- Time to resolution by error
- Remediation SQL availability indicator

## Batch operations page

### Filters

- Batch ID
- Batch date
- Status
- Mirrored database
- Database/schema/table

### Visuals

- Batch row and byte volume
- Batch status mix
- Batch completeness over time
- Top tables by rows in a batch
- Table-level batch failures

## Source/server page

### Filters

- Source server
- Environment
- Active status
- Connection ID

### Visuals

- Configured mirrored databases by server
- Join coverage indicator
- Active/inactive connection inventory
- Server remediation summary

**Important:** The server join currently matches only 1 of 14 monitor-config rows and 0 of 14 to `replication_fix_server`. Display server coverage as a data-quality metric and do not present server attribution as fully verified until source values are normalized.

## Suitable analytical domains

1. **Mirroring health:** strongest verified domain
2. **Replication throughput:** supported by rows and bytes measures
3. **Failure and remediation:** supported by status, error, occurrence, resolution, and fix SQL fields
4. **Batch operations:** supported by 7 staging batches
5. **Server and connection inventory:** weaker due to low join coverage
6. **Historical reliability:** supported by 885 versioned history rows

## Suggested calculation definitions

- **Current table health:** count of current facts; failure is explicit `Status='Failed'`
- **Success rate:** table rows not failed divided by all table rows
- **Open error count:** `COUNT(*) WHERE IsResolved=0`
- **Open occurrence volume:** `SUM(OccurrenceCount) WHERE IsResolved=0`
- **Rows per observation:** `SUM(RowsReplicated) / COUNT(*)`
- **Bytes per observation:** `SUM(ProcessedBytes) / COUNT(*)`
- **Freshness:** `CURRENT_TIMESTAMP - MAX(ExtractedAt)`; timezone and clock source must be validated before production use
- **Batch throughput:** sum of `RowsReplicated` and `ProcessedBytes` partitioned by `BatchId`

## Semantic-model implementation notes

- Build separate fact tables instead of unioning current, history, error, and staging facts.
- Build a shared mirrored-database dimension using the candidate key `WorkspaceId, MirroredDatabaseId`.
- Build a database-table dimension using `DatabaseName, SchemaName, TableName`.
- Mark history as versioned: use `IsCurrent=1` for current-state history analysis.
- Keep all source values as columns before creating server joins; normalize server names before enforcing a server relationship.
- Treat no-constraint relationships as untrusted until referential integrity is enforced or recurring join checks pass.
