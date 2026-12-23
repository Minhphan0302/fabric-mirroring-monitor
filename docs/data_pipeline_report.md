# Data Pipeline Validation Report

**Generated**: 2026-12-22T07:27:08.566253

## Executive Summary

✅ **Validation Status**: PASSED
- Total Checks: 59
- Passed: 59
- Failed: 0

## Dataset Overview

### Generation Parameters
- **Random Seed**: 42
- **Workspaces**: 1
- **Databases per Workspace**: 12
- **Tables per Database**: [25, 45]
- **Historical Days**: 30
- **Batch Frequency**: 6 hours

### Data Volume

| Table | Rows |
|-------|------|
| dim_dates | 31 |
| dim_errors | 10 |
| dim_mirrors | 12 |
| dim_tables | 428 |
| dim_workspaces | 1 |
| fact_batch_executions | 1,452 |
| fact_error_events | 86 |
| fact_replication_status | 308,588 |
| **TOTAL** | **310,608** |

### Dataset Statistics

- **Workspaces**: 1
- **Mirrored Databases**: 12
- **Tables per Mirror**: 35.7
- **Date Range**: 2026-11-22 to 2026-12-22
- **Days Covered**: 31
- **Total Error Events**: 86
- **Tables with Errors**: 9.81%
- **Total Batches**: 1452
- **Average Batch Success Rate**: 99.4%

## Validation Details

### Primary Key Validation
✅ dim_workspaces: 1 rows, 1 unique PKs
✅ dim_mirrors: 12 rows, 12 unique PKs
✅ dim_tables: 428 rows, 428 unique PKs
✅ dim_errors: 10 rows, 10 unique PKs
✅ dim_dates: 31 rows, 31 unique PKs
✅ fact_replication_status: 308588 rows, 308588 unique PKs
✅ fact_error_events: 86 rows, 86 unique PKs
✅ fact_batch_executions: 1452 rows, 1452 unique PKs


### Foreign Key Validation
✅ dim_mirrors.workspace_id -> dim_workspaces.workspace_id: OK (12 rows)
✅ dim_tables.mirror_id -> dim_mirrors.mirror_id: OK (428 rows)
✅ fact_replication_status.table_id -> dim_tables.table_id: OK (308588 rows)
✅ fact_replication_status.mirror_id -> dim_mirrors.mirror_id: OK (308588 rows)
✅ fact_replication_status.workspace_id -> dim_workspaces.workspace_id: OK (308588 rows)
✅ fact_replication_status.date_id -> dim_dates.date_id: OK (308588 rows)
✅ fact_error_events.table_id -> dim_tables.table_id: OK (86 rows)
✅ fact_error_events.mirror_id -> dim_mirrors.mirror_id: OK (86 rows)
✅ fact_error_events.workspace_id -> dim_workspaces.workspace_id: OK (86 rows)
✅ fact_batch_executions.mirror_id -> dim_mirrors.mirror_id: OK (1452 rows)
✅ fact_batch_executions.workspace_id -> dim_workspaces.workspace_id: OK (1452 rows)


### Data Type Validation
✅ dim_dates.date_id: int
✅ dim_dates.year: int
✅ dim_dates.month: int
✅ dim_dates.day: int
✅ dim_dates.week_of_year: int
✅ dim_dates.is_weekend: bool
✅ fact_replication_status.row_count: int
✅ fact_replication_status.byte_count: int
✅ fact_replication_status.freshness_minutes: int
✅ fact_replication_status.replication_lag: int
✅ fact_replication_status.is_latest: bool
✅ fact_error_events.severity: str
✅ fact_error_events.is_resolved: bool
✅ fact_error_events.occurrence_count: int
✅ fact_batch_executions.duration_seconds: int
✅ fact_batch_executions.tables_attempted: int
✅ fact_batch_executions.tables_succeeded: int
✅ fact_batch_executions.tables_failed: int
✅ fact_batch_executions.rows_replicated: int
✅ fact_batch_executions.bytes_transferred: int
✅ fact_batch_executions.throughput_rows_per_sec: float
✅ fact_batch_executions.success_rate: float


### Timestamp Validation
✅ dim_workspaces.created_at: ISO format valid (1 rows)
✅ dim_mirrors.created_at: ISO format valid (12 rows)
✅ dim_mirrors.last_modified_at: ISO format valid (12 rows)
✅ dim_tables.last_schema_change: ISO format valid (428 rows)
✅ dim_tables.created_at: ISO format valid (428 rows)
✅ fact_replication_status.last_sync_time: ISO format valid (308588 rows)
✅ fact_replication_status.timestamp: ISO format valid (308588 rows)
✅ fact_error_events.occurred_at: ISO format valid (86 rows)
✅ fact_error_events.first_detected_at: ISO format valid (86 rows)
✅ fact_error_events.last_detected_at: ISO format valid (86 rows)
✅ fact_error_events.resolved_at: ISO format valid (86 rows)
✅ fact_batch_executions.batch_start_time: ISO format valid (1452 rows)
✅ fact_batch_executions.batch_end_time: ISO format valid (1452 rows)


### Business Logic Validation
✅ fact_batch_executions: duration_seconds calculated correctly
✅ fact_batch_executions: success_rate in range [0, 100]
✅ fact_replication_status: all row_count >= 0


### Coverage Validation
✅ fact_replication_status: all mirror_ids exist
✅ fact_replication_status: all table_ids exist


## Schema Definition

### Dimension Tables

#### dim_workspaces
- **Grain**: One row per workspace
- **Primary Key**: workspace_id
- **Columns**: workspace_id, workspace_name, environment, created_at, is_active
- **Rows**: 1

#### dim_mirrors
- **Grain**: One row per mirrored database
- **Primary Key**: mirror_id
- **Foreign Keys**: workspace_id -> dim_workspaces
- **Columns**: mirror_id, workspace_id, mirror_name, source_type, source_server, source_database, status, created_at, is_active
- **Rows**: 12

#### dim_tables
- **Grain**: One row per table
- **Primary Key**: table_id
- **Foreign Keys**: mirror_id -> dim_mirrors
- **Columns**: table_id, mirror_id, schema_name, table_name, row_count_estimate, is_cdc_enabled, last_schema_change, created_at
- **Rows**: 428

#### dim_errors
- **Grain**: One row per error type
- **Primary Key**: error_id
- **Columns**: error_id, error_code, error_name, severity, is_recoverable, remediation_category
- **Rows**: 10

#### dim_dates
- **Grain**: One row per day
- **Primary Key**: date_id (YYYYMMDD)
- **Columns**: date_id, full_date, year, month, day, day_name, week_of_year, is_weekend, date_desc
- **Rows**: 31

### Fact Tables

#### fact_replication_status
- **Grain**: Hourly snapshot of table replication status
- **Primary Key**: status_id
- **Foreign Keys**: table_id, mirror_id, workspace_id, date_id
- **Columns**: status_id, table_id, mirror_id, workspace_id, date_id, hour_of_day, status, row_count, byte_count, last_sync_time, freshness_minutes, replication_lag, is_latest, timestamp
- **Rows**: 308588

#### fact_error_events
- **Grain**: Error event (may be multiple per table, per time period)
- **Primary Key**: event_id
- **Foreign Keys**: table_id, mirror_id, workspace_id
- **Columns**: event_id, error_code, error_name, table_id, mirror_id, workspace_id, database_name, schema_name, table_name, severity, occurred_at, first_detected_at, last_detected_at, resolved_at, is_resolved, occurrence_count, error_message, affected_columns, remediation_script
- **Rows**: 86

#### fact_batch_executions
- **Grain**: One row per batch execution per mirror
- **Primary Key**: batch_id
- **Foreign Keys**: mirror_id, workspace_id
- **Columns**: batch_id, mirror_id, workspace_id, batch_number, batch_start_time, batch_end_time, duration_seconds, tables_attempted, tables_succeeded, tables_failed, rows_replicated, bytes_transferred, throughput_rows_per_sec, success_rate, status
- **Rows**: 1452

## KPI Definitions

### Replication Health %
**Formula**: (Tables with status RUNNING / Total tables) × 100
**Data Source**: fact_replication_status (is_latest = true)
**Grain**: Current (latest snapshot only)

### Failed Table Count
**Formula**: Count of distinct table_ids where status = 'FAILED'
**Data Source**: fact_replication_status (is_latest = true)
**Grain**: Current (latest snapshot only)

### Error Occurrence Count
**Formula**: Sum of occurrence_count in fact_error_events
**Data Source**: fact_error_events
**Grain**: Historical (all events)

### Batch Success Rate %
**Formula**: (tables_succeeded / tables_attempted) × 100
**Data Source**: fact_batch_executions
**Grain**: Per batch

### Average Replication Lag
**Formula**: Average of replication_lag from fact_replication_status
**Data Source**: fact_replication_status (status = 'RUNNING')
**Grain**: Current snapshot

### CDC Schema Change Errors (G07)
**Formula**: Count of error_code = 'G07' in fact_error_events
**Data Source**: fact_error_events
**Grain**: Historical (all events)

## Validation Issues

### Warnings


## Conclusion

This dataset contains 310,608 rows across 8 tables,
covering 31 days of synthetic replication activity.
The data is suitable for demonstration, testing, and development of the Fabric Mirroring
Monitor dashboard.

**Note**: All data is simulated and does not represent real production systems.

---

Generated: 2026-12-22T07:27:08.566559
Seed: 42
