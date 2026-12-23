# Business Metrics

## Verified data values

### Mirrored-database operations

- **Configured mirrored databases:** 14
- **Configured workspaces:** 1
- **Active configurations:** 14
- **Current replication observations:** 692
- **Distinct source databases:** 14
- **Distinct database/schema/table combinations:** 114
- **Current status:** 666 `Replicating`, 26 `Failed`
- **Current replicated rows:** 110,603,531
- **Current processed bytes:** 33,233,307,941

### Historical replication

- **History observations:** 885
- **Current history rows:** 692
- **Distinct statuses:** 2
- **History replicated rows:** 216,372,131
- **History processed bytes:** 65,622,967,294

### Error management

- **Error log rows:** 74
- **Total occurrences:** 162
- **Resolved error rows:** 10
- **Observed error category:** `G07 - CDC Schema Changes`
- **Observed error code:** 1 distinct code

### Staging/batch

- **Staging observations:** 4,844
- **Distinct batches:** 7
- **Staging statuses:** `Replicating` and `Failed`
- **Staging replicated rows:** 771,766,540
- **Staging processed bytes:** 231,591,564,590

## Verified metrics

| KPI | Calculation | Source | Caveat |
|---|---|---|---|
| Active mirrored database count | `COUNT(DISTINCT MirroredDatabaseId)` where `IsActive=1` | `mirroring_monitor_config` | Directly verified |
| Current table observation count | `COUNT(*)` from current fact | `replication_current` | Unique table key verified |
| Successful replication table count | `COUNT(*)` where status is not `Failed` | `replication_current` | Status semantics inferred but status values verified |
| Failed replication table count | `COUNT(*)` where `Status='Failed'` | `replication_current` | Directly verified for observed values |
| Replication success rate | `1 - FailedTableCount / CurrentTableCount` | `replication_current` | Suggested KPI; logic is inferred |
| Current rows replicated | `SUM(RowsReplicated)` | `replication_current` | Snapshot measure, do not use as cumulative across batches |
| Current processed bytes | `SUM(ProcessedBytes)` | `replication_current` | Snapshot measure |
| Historical rows replicated | `SUM(RowsReplicated)` | `replication_history` | Snapshot/version measure, not an additive lifecycle total |
| Open error count | `COUNT(*)` where `IsResolved=0` | `replication_error_log` | Directly supported by schema |
| Resolved error count | `COUNT(*)` where `IsResolved=1` | `replication_error_log` | Verified as 10 observed rows |
| Error occurrence volume | `SUM(OccurrenceCount)` | `replication_error_log` | Verified as 162 |
| Batch volume | `SUM(RowsReplicated)` and `SUM(ProcessedBytes)` by `BatchId` | `stg_replication_status` | Explicit batch grain |
| Staging table count | `COUNT(DISTINCT key)` | `stg_replication_status` | Candidate key verified |

## Inferred/recommended metrics

### Replication availability

- **Replication health %:**  
  `100 * (COUNT of current rows where Status <> 'Failed') / COUNT(current rows)`
- **Failure rate:**  
  `100 * COUNT current rows with Status='Failed' / COUNT(current rows)`
- **Freshness:**  
  `DATEDIFF(minute, MAX(ExtractedAt), current warehouse refresh time)`  
  Since no freshness SLA is defined in the Warehouse, any threshold is an inference.

### Throughput

- **Rows per completed replication:** `SUM(RowsReplicated) / COUNT(*)`
- **Bytes per completed replication:** `SUM(ProcessedBytes) / COUNT(*)`
- **Average batch throughput:** `SUM(RowsReplicated) / COUNT(DISTINCT BatchId)`
- **Bytes by database/schema/table:** `SUM(ProcessedBytes)` grouped by the database-table dimension

### Reliability and recovery

- **Resolved issue rate:** `ResolvedErrorRows / TotalErrorRows`
- **Mean occurrences per error:** `SUM(OccurrenceCount) / COUNT(DISTINCT ErrorCode)`
- **Open occurrence volume:** `SUM(OccurrenceCount) WHERE IsResolved=0`
- **Mean time to resolution:** `DATEDIFF(minute, FirstDetectedAt, ResolvedAt)`; only meaningful for rows with `ResolvedAt` populated
- **Recurring issue count:** error rows with `OccurrenceCount > 1`

### Trend and change

- **Status transition count:** count of `replication_history` rows partitioned by table identity and `ValidFrom`
- **Time since last completed replication:** `DATEDIFF(minute, MAX(LastCompletedDate), AsOfTime)` per table
- **Volume trend:** current and historical totals by `ValidFrom` or `LastCompletedDate`

## Metric qualification rules

1. Use `replication_current` for current table health.
2. Use `replication_history` for validity/version transitions.
3. Use `stg_replication_status` for batch throughput and batch completeness.
4. Use `replication_error_log` for error counts and occurrences.
5. Do not sum `replication_current`, `replication_history`, and staging facts together as a single volume unless explicitly separating snapshots.
