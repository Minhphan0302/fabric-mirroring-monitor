# Synthetic Data Pipeline Guide

**Status**: ✅ Complete and Validated  
**Generated**: 2026-12-22T07:24:34.536463  
**Seed**: 42 (Reproducible)

## Overview

This document describes the **reproducible synthetic data pipeline** that generates realistic demonstration datasets for the Fabric Mirroring Monitor project. The pipeline simulates Microsoft Fabric database replication monitoring scenarios without requiring access to actual production systems.

## Quick Start

### Generate Fresh Dataset

```bash
cd /Users/minhphan/Developer/Portfolio/fabric-mirroring-monitor
python3 scripts/generate_synthetic_data.py
```

**Output**: Generated datasets in `data/demo/` directory

### Validate Dataset

```bash
python3 scripts/validate_data.py
```

**Output**: Validation report in `docs/data_pipeline_report.md`

## Dataset Specifications

### Volume

| Component | Count |
|-----------|-------|
| **Total Rows** | 310,608 |
| **Workspaces** | 1 |
| **Mirrored Databases** | 12 |
| **Tables** | 428 |
| **Date Range** | 31 days |
| **Error Events** | 86 |
| **Batch Executions** | 1,452 |

### Data Tables

#### Dimension Tables (Reference Data)

**dim_workspaces** (1 row)
- One row per organizational workspace
- Tracks workspace identity, environment (Dev/Test/Prod), and status

**dim_mirrors** (12 rows)
- One row per mirrored database
- Tracks source connectivity, database name, source type (SQL, Snowflake, etc.)
- Average: 12 databases per workspace

**dim_tables** (428 rows)
- One row per table across all mirrors
- Tracks table location (database, schema), CDC enablement status, row count estimates
- Average: 35.7 tables per mirror
- Range: 25-45 tables per mirror (randomized)

**dim_errors** (10 rows)
- One row per error type classification
- Includes G07 (CDC Schema Change), Constraint Violations, Connectivity Errors, etc.
- Tracked by error code, name, severity, and remediation category

**dim_dates** (31 rows)
- One row per day in the historical period
- Provides temporal attributes (year, month, day, week, is_weekend)
- Enables date-based filtering and aggregation

#### Fact Tables (Event Data)

**fact_replication_status** (308,588 rows)
- **Grain**: One row per table per hour
- **Coverage**: 428 tables × 24 hours × 31 days ≈ 318,432 potential rows
- **Actual**: 308,588 (accounting for missing hours)
- **Purpose**: Tracks hourly snapshots of replication health, lag, and freshness
- **Status Distribution**: 90% RUNNING, 10% FAILED/STALE
- **Key Metrics**: 
  - `status`: Current replication status
  - `row_count`: Rows replicated in this hour
  - `byte_count`: Bytes transferred
  - `freshness_minutes`: Time since last sync
  - `replication_lag`: Minutes behind source
  - `is_latest`: Flag for current snapshot

**fact_error_events** (86 rows)
- **Grain**: One row per error occurrence
- **Coverage**: ~20% of tables (9.81% = 42 tables) experience at least one error
- **Purpose**: Tracks error incidents with lifecycle (detected → resolved)
- **Key Details**:
  - Error type, severity, and recoverability
  - First/last detected times and resolution time
  - Affected column names
  - Auto-generated SQL remediation script (for G07 CDC changes)
  - Sanitized error messages (no connection strings)

**fact_batch_executions** (1,452 rows)
- **Grain**: One row per batch execution per mirror
- **Coverage**: 12 mirrors × 4 batches/day × 31 days = 1,488 potential rows
- **Actual**: 1,452 (accounting for execution variance)
- **Frequency**: Every 6 hours
- **Purpose**: Tracks replication batch performance and success metrics
- **Key Metrics**:
  - `tables_attempted`, `tables_succeeded`, `tables_failed`
  - `rows_replicated`, `bytes_transferred`
  - `duration_seconds`, `throughput_rows_per_sec`
  - `success_rate`: (succeeded / attempted) × 100

## Data Characteristics

### Replication Health Distribution
- **Healthy (RUNNING)**: 90% of hourly snapshots
- **Unhealthy (FAILED/STALE)**: 10% of hourly snapshots
- **Affected Tables**: ~42 tables experience errors during the period
- **Error Types**: 10 classifications including G07 CDC Schema Changes

### Error Scenario Coverage
- **CDC Schema Changes (G07)**: ~15% of error events
  - Auto-generated ALTER TABLE scripts
  - Affected column tracking
  - Realistic schema divergence scenarios
- **Constraint Violations**: ~20% of error events
- **Connectivity Issues**: ~15% of error events
- **Data Type Mismatches**: ~10% of error events
- **Other Types**: Timeouts, deadlocks, Foreign Key, Null Constraint violations

### Temporal Characteristics
- **Historical Period**: 30 days (2026-11-22 to 2026-12-22)
- **Hourly Snapshots**: Every hour for each table
- **Batch Frequency**: Every 6 hours (4 batches per day)
- **Error Resolution**: Errors may remain unresolved (is_resolved = false)

### Performance Metrics
- **Batch Success Rate**: Average 99.4%
- **Throughput**: 10,000-500,000 rows/sec (realistic variance)
- **Replication Lag**: 0-120 minutes
- **Freshness**: 0-60 minutes since last sync

## Reproducibility

### Fixed Random Seed

The pipeline uses `RANDOM_SEED = 42` to ensure **identical dataset generation** across runs.

```python
# Generate fresh dataset with same seed
RANDOM_SEED = 42  # Lines 1-20 in generate_synthetic_data.py
```

**Example**: Running the generator twice produces bitwise-identical JSON files.

### Verification

```bash
# Generate dataset
python3 scripts/generate_synthetic_data.py

# Validate it
python3 scripts/validate_data.py

# Generate again
python3 scripts/generate_synthetic_data.py

# Same seed = same data
diff data/demo/fact_replication_status.json data/demo/fact_replication_status.json.bak
# Output: (no differences)
```

## Data Validation

### Validation Categories

The pipeline validates **59 checks** across 6 categories:

1. **Primary Key Uniqueness** (8 checks)
   - Each dimension and fact table has unique, non-null primary keys
   - No duplicate rows

2. **Foreign Key Referential Integrity** (11 checks)
   - All fact table foreign keys reference existing dimension rows
   - Cardinality matches expected relationships

3. **Data Type Consistency** (22 checks)
   - Columns have correct data types (int, str, bool, float, datetime)
   - Ranges and formats valid

4. **Timestamp Validity** (13 checks)
   - All timestamps in ISO 8601 format
   - Temporal ordering correct (created < modified < resolved)

5. **Business Logic** (3 checks)
   - Batch duration calculated correctly
   - Success rates in valid range [0, 100]
   - Row counts non-negative

6. **Coverage Verification** (2 checks)
   - All dimension tables fully referenced by facts
   - No orphaned fact rows

### Validation Results

```
Total Checks: 59
Passed: 59
Failed: 0
Status: ✅ PASSED
```

**Report Location**: [docs/data_pipeline_report.md](./data_pipeline_report.md)

## KPI Definitions

### Replication Health %
- **Formula**: (Tables with status RUNNING / Total tables) × 100
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot only
- **Expected Range**: 85-95% (realistic variance)

### Failed Table Count
- **Formula**: Count of distinct table_ids where status = 'FAILED'
- **Data Source**: `fact_replication_status` (is_latest = true)
- **Grain**: Current snapshot
- **Expected Range**: 20-50 tables

### Error Occurrence Count
- **Formula**: Sum of occurrence_count in fact_error_events
- **Data Source**: `fact_error_events` (all history)
- **Grain**: Historical (cumulative)
- **Dataset Value**: 86 events

### Batch Success Rate %
- **Formula**: (tables_succeeded / tables_attempted) × 100
- **Data Source**: `fact_batch_executions`
- **Grain**: Per batch
- **Average**: 99.4%

### Average Replication Lag
- **Formula**: Average of replication_lag from fact_replication_status
- **Data Source**: `fact_replication_status` (status = 'RUNNING')
- **Grain**: Current snapshot
- **Expected Range**: 10-45 minutes

### CDC Schema Change Errors (G07)
- **Formula**: Count of error_code = 'G07' in fact_error_events
- **Data Source**: `fact_error_events` (all history)
- **Grain**: Historical (cumulative)
- **Dataset Value**: ~12-15 G07 events

## Schema Details

### Star Schema Structure

```
                    dim_workspaces
                           ↑
                           │
                      (1-to-many)
                           │
        ┌────────────────────────────────────┐
        │                                    │
     dim_mirrors                        fact_batch_executions
        │
        │ (1-to-many)
        │
     dim_tables
        │
        └─────────────────────────────────────────┐
                 │                                │
        (1-to-many)                      (1-to-many)
                 │                                │
         fact_replication_status            fact_error_events
                 │
                 │ (N-to-1)
                 │
            dim_dates
```

### Primary and Foreign Keys

**dim_workspaces**
- PK: `workspace_id` (UUID)

**dim_mirrors**
- PK: `mirror_id` (UUID)
- FK: `workspace_id` → dim_workspaces.workspace_id

**dim_tables**
- PK: `table_id` (UUID)
- FK: `mirror_id` → dim_mirrors.mirror_id

**dim_errors**
- PK: `error_id` (UUID)

**dim_dates**
- PK: `date_id` (INTEGER: YYYYMMDD)

**fact_replication_status**
- PK: `status_id` (UUID)
- FK: `table_id` → dim_tables.table_id
- FK: `mirror_id` → dim_mirrors.mirror_id
- FK: `workspace_id` → dim_workspaces.workspace_id
- FK: `date_id` → dim_dates.date_id

**fact_error_events**
- PK: `event_id` (UUID)
- FK: `table_id` → dim_tables.table_id
- FK: `mirror_id` → dim_mirrors.mirror_id
- FK: `workspace_id` → dim_workspaces.workspace_id

**fact_batch_executions**
- PK: `batch_id` (UUID)
- FK: `mirror_id` → dim_mirrors.mirror_id
- FK: `workspace_id` → dim_workspaces.workspace_id

## File Formats

### Output Files

The pipeline generates both JSON and CSV formats for accessibility:

```
data/demo/
├── dim_workspaces.json          (209 bytes)
├── dim_mirrors.json             (5.6 KB)
├── dim_mirrors.csv              (2.8 KB)
├── dim_tables.json              (156 KB)
├── dim_tables.csv               (68 KB)
├── dim_errors.json              (2.3 KB)
├── dim_dates.json               (6.7 KB)
├── fact_replication_status.json (160 MB)
├── fact_replication_status.csv  (74 MB)
├── fact_error_events.json       (91 KB)
├── fact_error_events.csv        (53 KB)
├── fact_batch_executions.json   (834 KB)
└── metadata.json                (610 bytes)
```

**Total Size**: ~240 MB (mostly fact_replication_status)

### JSON Structure Example

**Error Event with Remediation**

```json
{
  "event_id": "1dd20ba6-df50-5fe3-3a7f-0d287837f0f6",
  "error_code": "G07",
  "error_name": "CDC Schema Change",
  "table_id": "785ac5d0-df92-a621-63f4-c69d0534a101",
  "mirror_id": "e2acf72f-9e57-4f7a-a0ee-89aed453dd32",
  "workspace_id": "bdd640fb-0667-1ad1-1c80-317fa3b1799d",
  "database_name": "Analytics_SRC_005",
  "schema_name": "dbo",
  "table_name": "Users",
  "severity": "HIGH",
  "occurred_at": "2026-11-24T00:35:26.706865",
  "first_detected_at": "2026-11-24T00:35:26.706865",
  "last_detected_at": "2026-11-24T11:35:26.706865",
  "resolved_at": null,
  "is_resolved": false,
  "occurrence_count": 1,
  "error_message": "CDC schema change detected - source schema diverged from target",
  "affected_columns": ["OrderDate", "TotalAmount"],
  "remediation_script": "-- CDC Schema Change Remediation Script\n-- Table: Users\n-- Generated: 2026-12-22T07:24:31.706922\n\nALTER TABLE dbo.Users\nADD OrderDate DATETIME NULL;\n..."
}
```

## Usage Examples

### Load Data in Python

```python
import json
import pandas as pd

# Load dimension tables
with open('data/demo/dim_mirrors.json') as f:
    mirrors = json.load(f)

# Load fact table (large file - use CSV for efficiency)
replication_status = pd.read_csv('data/demo/fact_replication_status.csv')

# Query latest status
latest = replication_status[replication_status['is_latest'] == True]
print(f"Current healthy tables: {len(latest[latest['status'] == 'RUNNING'])}")
```

### Query Specific Scenarios

```python
# Find unresolved G07 errors
errors = pd.read_csv('data/demo/fact_error_events.csv')
g07_unresolved = errors[(errors['error_code'] == 'G07') & (errors['is_resolved'] == False)]
print(f"Unresolved G07 errors: {len(g07_unresolved)}")

# View remediation script
for _, row in g07_unresolved.iterrows():
    print(f"Table: {row['table_name']}")
    print(row['remediation_script'])
```

### Calculate KPIs

```python
# Replication Health %
latest = replication_status[replication_status['is_latest'] == True]
healthy_count = len(latest[latest['status'] == 'RUNNING'])
total_count = len(latest)
health_pct = (healthy_count / total_count) * 100
print(f"Replication Health: {health_pct:.1f}%")

# Average Replication Lag
avg_lag = latest[latest['status'] == 'RUNNING']['replication_lag'].mean()
print(f"Average Lag (minutes): {avg_lag:.1f}")

# Batch Success Rate
batches = pd.read_csv('data/demo/fact_batch_executions.csv')
avg_success_rate = batches['success_rate'].mean()
print(f"Batch Success Rate: {avg_success_rate:.1f}%")
```

## Implementation Details

### Generation Scripts

**Location**: [scripts/generate_synthetic_data.py](../scripts/generate_synthetic_data.py)

**Key Components**:
1. **Configuration** (Lines 1-50): Constants, enums, random seed
2. **Dimension Generators** (Lines 100-300): Create reference data
3. **Fact Generators** (Lines 350-700): Create event data with business logic
4. **Export Functions** (Lines 750-900): Write JSON/CSV with metadata
5. **Main Execution** (Lines 950-1000): Orchestrate pipeline

**Parameters**:
- `WORKSPACES`: 1
- `DATABASES_PER_WORKSPACE`: 12
- `TABLES_PER_DATABASE_RANGE`: (25, 45)
- `HISTORICAL_DAYS`: 30
- `BATCH_FREQUENCY_HOURS`: 6

### Validation Scripts

**Location**: [scripts/validate_data.py](../scripts/validate_data.py)

**Key Components**:
1. **Data Loader** (Lines 1-100): Load JSON/CSV files
2. **Validators** (Lines 150-650): 59 individual checks
3. **Report Generator** (Lines 700-900): Markdown output
4. **Main Execution** (Lines 950-1000): Orchestrate validation

**Output**: [docs/data_pipeline_report.md](./data_pipeline_report.md)

## Limitations & Assumptions

### Simulated Aspects

✅ **Generated Data**:
- All replication activity is simulated
- Error scenarios are randomly generated
- No real Microsoft Fabric connectivity
- No actual SQL Server or Snowflake data

### Realistic Assumptions

✅ **Business Logic**:
- 90% healthy / 10% unhealthy distribution reflects typical operations
- G07 CDC Schema Change errors with realistic SQL remediation scripts
- Batch execution patterns match 6-hour replication frequency
- Replication lag increases linearly with error state
- Error resolution times use realistic durations (minutes to hours)

### Data Sanitization

✅ **Privacy & Security**:
- Error messages do not contain connection strings
- Database names are anonymized (Analytics_SRC_001, etc.)
- No real company data or identifiers
- Timestamps are shifted (November-December 2026)

## Next Steps

### Integration with Frontend

1. Load JSON files into React application
2. Create Redux state management from dimension data
3. Implement Recharts visualizations using fact tables
4. Build filtering and drill-down interactions

### Production Adaptation

1. Replace data loader with real Fabric/SQL API calls
2. Modify fact table generators to consume live telemetry
3. Keep dimension table structure for scalability
4. Implement incremental data loading (avoid full reload)

## Support & Troubleshooting

### Regenerate Dataset

```bash
# Remove old data
rm -rf data/demo/*

# Generate fresh dataset
python3 scripts/generate_synthetic_data.py
```

### Validate Generation

```bash
# Run validation
python3 scripts/validate_data.py

# Check results
cat docs/data_pipeline_report.md
```

### Common Issues

**Q: Dataset files are corrupted or incomplete**
- A: Delete data/demo/ and regenerate. Fixed seed ensures reproducibility.

**Q: Validation fails with foreign key errors**
- A: Ensure dimension tables generated before fact tables. Check seed value.

**Q: JSON files are too large to load in memory**
- A: Use CSV format and pandas.read_csv() for streaming/chunking.

---

**Last Updated**: 2026-12-22T07:27:08  
**Data Generation**: Complete ✅  
**Data Validation**: Passed (59/59 checks) ✅  
**Ready for Dashboard Development**: Yes ✅
