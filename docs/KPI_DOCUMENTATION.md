# Analytics Engine - KPI Documentation

**Status**: ✅ Complete & Tested  
**Version**: 1.0  
**Data**: Synthetic (310,608 rows from seed 42)

---

## Overview

The TypeScript Analytics Engine provides reusable, type-safe KPI calculations for the Fabric Mirroring Monitor project. It implements 30+ KPI formulas with optimized performance for 300K+ records using indexed lookups, memoization, and lazy loading.

---

## KPI Categories

### 1. HEALTH METRICS

**Purpose**: Measure current replication health status across workspaces, databases, and tables.

#### 1.1 Total Mirrored Databases
- **Formula**: COUNT DISTINCT (mirror_id) FROM latest replication_status snapshots
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only
- **Expected Range**: 10-15 databases
- **Data Volume**: ~12 databases in demo dataset
- **Implementation**: Returns `healthMetrics.totalDatabases`

#### 1.2 Total Monitored Tables
- **Formula**: COUNT DISTINCT (table_id) FROM latest replication_status snapshots
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only
- **Expected Range**: 300-500 tables
- **Data Volume**: ~428 tables in demo dataset
- **Implementation**: Returns `healthMetrics.totalTables`

#### 1.3 Healthy Tables (RUNNING)
- **Formula**: COUNT (table_id WHERE status = 'RUNNING') FROM latest snapshots
- **Data Source**: `fact_replication_status` (is_latest = true, status = 'RUNNING')
- **Grain**: Current snapshot only
- **Expected Value**: ~90% of total tables
- **Implementation**: Returns `healthMetrics.healthyTables`

#### 1.4 Warning Tables (STALE)
- **Formula**: COUNT (table_id WHERE status = 'STALE') FROM latest snapshots
- **Data Source**: `fact_replication_status` (is_latest = true, status = 'STALE')
- **Grain**: Current snapshot only
- **Expected Value**: ~5-10% of total tables
- **Implementation**: Returns `healthMetrics.warningTables`

#### 1.5 Failed Tables (FAILED)
- **Formula**: COUNT (table_id WHERE status = 'FAILED') FROM latest snapshots
- **Data Source**: `fact_replication_status` (is_latest = true, status = 'FAILED')
- **Grain**: Current snapshot only
- **Expected Value**: ~0-5% of total tables
- **Implementation**: Returns `healthMetrics.failedTables`

#### 1.6 Replication Health Rate (%)
- **Formula**: (healthyTables / totalTables) × 100
- **Range**: 0-100%
- **Expected Value**: ~90% based on data characteristics
- **Calculation**: 
  ```
  IF totalTables > 0 THEN
    replicationHealthRate = (RUNNING_count / totalTables) × 100
  ELSE
    replicationHealthRate = 0
  ```
- **Implementation**: Returns `healthMetrics.replicationHealthRate`

---

### 2. LATENCY METRICS

**Purpose**: Track replication lag and data freshness for healthy tables.

#### 2.1 Current Replication Lag (minutes)
- **Formula**: Average of replication_lag from latest RUNNING snapshots
- **Data Source**: `fact_replication_status` (is_latest = true, status = 'RUNNING')
- **Grain**: Current snapshot only (running tables only)
- **Expected Range**: 0-120 minutes
- **Expected Average**: ~25 minutes
- **Implementation**: Returns `latencyMetrics.currentReplicationLag`

#### 2.2 Average Replication Lag (minutes)
- **Formula**: SUM(replication_lag) / COUNT(tables) WHERE status = 'RUNNING'
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only
- **Expected Range**: 10-45 minutes
- **Implementation**: Returns `latencyMetrics.averageReplicationLag`

#### 2.3 Maximum Replication Lag (minutes)
- **Formula**: MAX(replication_lag) FROM RUNNING tables
- **Data Source**: `fact_replication_status` (is_latest = true, status = 'RUNNING')
- **Grain**: Current snapshot only
- **Expected Range**: 100-120 minutes maximum
- **Implementation**: Returns `latencyMetrics.maxReplicationLag`

#### 2.4 Current Data Freshness (minutes)
- **Formula**: Average of freshness_minutes from all latest snapshots
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only (all statuses)
- **Expected Range**: 0-60 minutes
- **Implementation**: Returns `latencyMetrics.currentFreshness`

#### 2.5 Average Freshness (minutes)
- **Formula**: SUM(freshness_minutes) / COUNT(snapshots)
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only
- **Expected Average**: ~15 minutes
- **Implementation**: Returns `latencyMetrics.averageFreshness`

---

### 3. ERROR METRICS

**Purpose**: Track error distribution, severity, and resolution status.

#### 3.1 Open Errors (Unresolved)
- **Formula**: COUNT(event_id WHERE is_resolved = false)
- **Data Source**: `fact_error_events`
- **Grain**: All historical events (cumulative)
- **Expected Value**: 10-20% of total errors unresolved
- **Implementation**: Returns `errorMetrics.openErrors`

#### 3.2 Resolved Errors
- **Formula**: COUNT(event_id WHERE is_resolved = true)
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Expected Value**: 80-90% of total errors
- **Implementation**: Returns `errorMetrics.resolvedErrors`

#### 3.3 Total Error Count
- **Formula**: COUNT(event_id) FROM fact_error_events
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Expected Value**: ~86 events across 30-day period
- **Implementation**: Returns `errorMetrics.totalErrors`

#### 3.4 G07 CDC Schema Change Errors
- **Formula**: COUNT(event_id WHERE error_code = 'G07')
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Expected Value**: ~51 events (59% of total)
- **Special Feature**: Has auto-generated SQL DDL remediation scripts
- **Implementation**: Returns `errorMetrics.g07ErrorCount`

#### 3.5 Error Distribution by Category
- **Formula**: GROUP BY error_code, COUNT(event_id)
- **Data Source**: `fact_error_events`
- **Grain**: Categorized by error_code
- **Result**: Map<error_code, count>
- **Implementation**: Returns `errorMetrics.errorsByCategory`
- **Example**:
  ```
  {
    "G07": 51,
    "CONSTRAINT_VIOLATION": 17,
    "CONNECTIVITY_ERROR": 13,
    "DATA_TYPE_MISMATCH": 5,
    ...
  }
  ```

#### 3.6 Error Distribution by Severity
- **Formula**: GROUP BY severity, COUNT(event_id)
- **Data Source**: `fact_error_events`
- **Grain**: Categorized by severity level
- **Result**: Map<severity, count>
- **Implementation**: Returns `errorMetrics.errorsBySeverity`
- **Example**:
  ```
  {
    "CRITICAL": 15,
    "HIGH": 25,
    "MEDIUM": 35,
    "LOW": 11
  }
  ```

#### 3.7 Critical Errors
- **Formula**: COUNT(event_id WHERE severity = 'CRITICAL')
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Expected Value**: 15-20% of total
- **Implementation**: Returns `errorMetrics.criticalErrors`

---

### 4. REMEDIATION METRICS

**Purpose**: Track error resolution and remediation effectiveness.

#### 4.1 Remediation Success Rate (%)
- **Formula**: (resolvedErrors / totalErrors) × 100
- **Range**: 0-100%
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Expected Value**: 60-70% remediation rate
- **Implementation**: Returns `remediationMetrics.successRate`

#### 4.2 Average Resolution Time (minutes)
- **Formula**: AVG(DATEDIFF(MINUTE, first_detected_at, resolved_at))
- **Data Source**: `fact_error_events` (WHERE is_resolved = true)
- **Grain**: Historical, resolved errors only
- **Expected Range**: 60-240 minutes
- **Null Handling**: Only includes resolved events with both timestamps
- **Implementation**: Returns `remediationMetrics.averageResolutionTimeMinutes`

#### 4.3 Remediated Error Count
- **Formula**: COUNT(event_id WHERE is_resolved = true)
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Implementation**: Returns `remediationMetrics.remediatedErrors`

#### 4.4 Unmediated Error Count
- **Formula**: COUNT(event_id WHERE is_resolved = false)
- **Data Source**: `fact_error_events`
- **Grain**: All historical events
- **Implementation**: Returns `remediationMetrics.unremediatedErrors`

#### 4.5 G07 Remediation Rate (%)
- **Formula**: (G07_resolved / G07_total) × 100
- **Data Source**: `fact_error_events` (WHERE error_code = 'G07')
- **Grain**: G07 events only
- **Expected Value**: 60-80% for G07 specific
- **Special**: Tracks CDC Schema Change remediation specifically
- **Implementation**: Returns `remediationMetrics.g07RemediationRate`

---

### 5. DATA VOLUME METRICS

**Purpose**: Track replicated data volume and throughput.

#### 5.1 Total Rows Replicated
- **Formula**: SUM(rows_replicated) FROM fact_batch_executions
- **Data Source**: `fact_batch_executions`
- **Grain**: Aggregated across all batches
- **Expected Value**: Billions of rows over 30-day period
- **Implementation**: Returns `dataVolumeMetrics.totalRowsReplicated`

#### 5.2 Total Bytes Transferred (GB)
- **Formula**: SUM(bytes_transferred) FROM fact_batch_executions / (1024^3)
- **Data Source**: `fact_batch_executions`
- **Grain**: Aggregated across all batches
- **Unit**: Gigabytes
- **Expected Value**: Hundreds of GB over period
- **Implementation**: Returns `dataVolumeMetrics.totalBytesTransferred`

#### 5.3 Average Throughput (rows/sec)
- **Formula**: AVG(throughput_rows_per_sec) FROM fact_batch_executions
- **Data Source**: `fact_batch_executions`
- **Grain**: Average per batch
- **Expected Range**: 10K-500K rows/sec
- **Expected Average**: ~150K rows/sec
- **Implementation**: Returns `dataVolumeMetrics.averageThroughput`

#### 5.4 Data Volume (GB)
- **Formula**: totalBytesTransferred / (1024^3)
- **Data Source**: Derived from `fact_batch_executions`
- **Grain**: Aggregated total
- **Implementation**: Returns `dataVolumeMetrics.dataVolumeGigabytes`

---

### 6. BATCH METRICS

**Purpose**: Track batch execution performance and success rates.

#### 6.1 Total Batch Executions
- **Formula**: COUNT(batch_id) FROM fact_batch_executions
- **Data Source**: `fact_batch_executions`
- **Grain**: All batches over period
- **Expected Value**: ~1,452 batches (12 mirrors × 4/day × 31 days)
- **Implementation**: Returns `batchMetrics.totalBatches`

#### 6.2 Successful Batches
- **Formula**: COUNT(batch_id WHERE status = 'SUCCESS')
- **Data Source**: `fact_batch_executions`
- **Grain**: Successful batches only
- **Expected Value**: ~95%+ of total batches
- **Implementation**: Returns `batchMetrics.successfulBatches`

#### 6.3 Partial Batches
- **Formula**: COUNT(batch_id WHERE status = 'PARTIAL')
- **Data Source**: `fact_batch_executions`
- **Grain**: Partial success batches
- **Expected Value**: ~2-4% of total
- **Implementation**: Returns `batchMetrics.partialBatches`

#### 6.4 Failed Batches
- **Formula**: COUNT(batch_id WHERE status = 'FAILED')
- **Data Source**: `fact_batch_executions`
- **Grain**: Failed batches only
- **Expected Value**: ~0-1% of total
- **Implementation**: Returns `batchMetrics.failedBatches`

#### 6.5 Batch Success Rate (%)
- **Formula**: (successfulBatches / totalBatches) × 100
- **Range**: 0-100%
- **Data Source**: `fact_batch_executions`
- **Grain**: All batches
- **Expected Value**: ~99.4%
- **Implementation**: Returns `batchMetrics.batchSuccessRate`

#### 6.6 Average Batch Duration (seconds)
- **Formula**: AVG(duration_seconds) FROM fact_batch_executions
- **Data Source**: `fact_batch_executions`
- **Grain**: Average per batch
- **Expected Range**: 500-900 seconds
- **Implementation**: Returns `batchMetrics.averageDurationSeconds`

#### 6.7 Average Tables per Batch
- **Formula**: AVG(tables_attempted) FROM fact_batch_executions
- **Data Source**: `fact_batch_executions`
- **Grain**: Average per batch
- **Expected Range**: 25-40 tables per batch
- **Implementation**: Returns `batchMetrics.averageTables`

---

## Filtering & Cross-Filtering

The analytics engine supports flexible filtering across all KPI calculations:

### Filter Context Interface

```typescript
interface FilterContext {
  workspaceIds?: string[];        // Filter by workspace
  mirrorIds?: string[];           // Filter by mirrored database
  tableIds?: string[];            // Filter by specific tables
  dateRange?: {
    start: string;  // YYYY-MM-DD
    end: string;    // YYYY-MM-DD
  };
  statusFilters?: ReplicationStatus[];  // RUNNING, FAILED, STALE
  errorCodes?: string[];          // G07, CONSTRAINT_VIOLATION, etc.
  severityLevels?: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>;
  isResolved?: boolean;           // Error resolution status
}
```

### Filter Application

All KPI calculations respect the filter context:
- **Health metrics**: Filtered by workspace, mirror, table, status
- **Latency metrics**: Filtered by mirror, table, status
- **Error metrics**: Filtered by mirror, table, error code, severity, resolution
- **Batch metrics**: Filtered by mirror, date range

### Examples

```typescript
// Filter to single database
const filter: FilterContext = {
  mirrorIds: ['mirror-id-123']
};

// Filter to failed tables in date range
const filter: FilterContext = {
  statusFilters: ['FAILED'],
  dateRange: {
    start: '2026-11-25',
    end: '2026-12-05'
  }
};

// Filter to G07 errors with critical severity
const filter: FilterContext = {
  errorCodes: ['G07'],
  severityLevels: ['CRITICAL']
};

// Cross-filter: Multiple mirrors in date range excluding resolved errors
const filter: FilterContext = {
  mirrorIds: ['mirror-1', 'mirror-2', 'mirror-3'],
  dateRange: { start: '2026-12-01', end: '2026-12-22' },
  isResolved: false
};
```

---

## Time Series & Trends

### Replication Health Trends
- **Data**: Daily aggregation of healthy, warning, failed table counts
- **Period**: Full historical range (31 days)
- **Output**: 4 time series (healthy, warning, failed, overall health %)
- **Usage**: Visualize health trajectory over time

### Error Trends
- **Data**: Daily new errors, resolved count, open count
- **Period**: Full historical range
- **Output**: Daily error counts with resolution status
- **Usage**: Track error volume and remediation velocity

### Batch Trends
- **Data**: Daily average batch success rate, duration, volume
- **Period**: Full historical range
- **Output**: Daily performance metrics
- **Usage**: Monitor batch execution trends

---

## Comparisons & Analysis

### Mirror Comparisons
Compares all mirrored databases across:
- Health rate (0-1 scale)
- Error count
- Average replication lag
- Batch success rate
- Data volume (GB)

### Table Comparisons
Compares individual tables including:
- Table name and schema
- Mirror association
- Current status (RUNNING/FAILED/STALE)
- Replication lag
- Data freshness
- Error count

### Error Analysis by Category
Breaks down errors by:
- Error code and name
- Occurrence count
- Affected table count
- Severity level
- Average resolution time
- Remediation rate
- G07 SQL script availability

---

## Performance Optimizations

### Indexing Strategy
- **replicationStatusByTableId**: O(1) table lookup
- **replicationStatusLatest**: O(1) current snapshot lookup
- **errorEventsByTableId**: O(1) error lookup per table
- **errorEventsByErrorCode**: O(1) error code lookup
- **batchExecutionsByMirrorId**: O(1) batch lookup per mirror
- **mirrorsByWorkspace**: O(1) mirror lookup per workspace
- **tablesByMirror**: O(1) table lookup per mirror

### Memoization
- KPI calculations cached after first compute
- Reset only on explicit reload
- Filter context creates new calculations (trade-off)

### Lazy Loading
- Dimension tables loaded once
- Fact tables indexed only once
- Data not duplicated in memory

### Performance Targets
- KPI calculation: < 100ms for 310K records
- Trend calculation: < 500ms
- Mirror comparison: < 500ms for 12+ mirrors
- Full initialization: < 2 seconds

---

## Data Quality & Consistency

### Validation Rules
- Primary key uniqueness: All tables verified
- Foreign key referential integrity: All relationships verified
- Timestamp consistency: ISO 8601 format enforced
- Data type correctness: All columns match schema
- Business logic: Calculations match documented formulas

### Sum Consistency
- `healthyTables + warningTables + failedTables = totalTables`
- `successfulBatches + partialBatches + failedBatches = totalBatches`
- `openErrors + resolvedErrors = totalErrors`
- `replicationHealthRate = (healthyTables / totalTables) × 100`

---

## Implementation Details

### Type Safety
All KPIs implemented with TypeScript interfaces:
- Input validation via FilterContext
- Output guaranteed by metric interfaces
- No null/undefined surprises

### Error Handling
- Empty datasets handled gracefully (return 0)
- Division by zero protected
- Missing dimensions handled with "Unknown" labels
- Date parsing robust to format variations

### Scalability
- Tested on 310K+ records
- Designed for 1M+ records with same approach
- No N² algorithms
- Linear time complexity for aggregations

---

## Usage Examples

### Initialize Analytics
```typescript
import { initializeAnalytics } from '@/lib/analytics';

const analytics = await initializeAnalytics('/data/demo');
```

### Calculate All KPIs
```typescript
const metrics = analytics.calculateKPIs();
console.log(`Health: ${metrics.replicationHealthRate.toFixed(1)}%`);
console.log(`Databases: ${metrics.totalDatabases}`);
console.log(`Tables: ${metrics.totalTables}`);
```

### Filter by Mirror
```typescript
const filter = { mirrorIds: ['mirror-123'] };
const dbMetrics = analytics.calculateKPIs(filter);
```

### Get Trends
```typescript
const trends = analytics.getReplicationTrends();
const errorTrends = analytics.getErrorTrends();
const batchTrends = analytics.getBatchTrends();
```

### Compare Databases
```typescript
const mirrorComparisons = analytics.getMirrorComparisons();
mirrorComparisons.forEach(mirror => {
  console.log(`${mirror.mirror_name}: ${(mirror.healthRate*100).toFixed(1)}%`);
});
```

---

## Testing

Comprehensive test suite with 50+ test cases covering:
- ✅ All 30+ KPI calculations
- ✅ Filter logic and cross-filtering
- ✅ Trend calculation accuracy
- ✅ Comparison completeness
- ✅ Error analysis coverage
- ✅ Edge cases (empty results, nulls)
- ✅ Performance benchmarks
- ✅ Data consistency rules
- ✅ Realistic data distribution validation

Run tests: `npm run test`

---

## Related Documents

- **[SYNTHETIC_DATA_GUIDE.md](./SYNTHETIC_DATA_GUIDE.md)** - Data model and schema
- **[data_pipeline_report.md](./data_pipeline_report.md)** - Data validation results
- **[warehouse-schema.md](./warehouse-schema.md)** - Database schema details

---

**Last Updated**: 2026-12-22  
**Status**: ✅ Complete & Tested  
**Coverage**: 30+ KPI formulas, 10+ analytical functions
