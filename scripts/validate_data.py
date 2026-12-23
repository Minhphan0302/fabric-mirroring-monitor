#!/usr/bin/env python3
"""
Data Validation and Schema Verification for Synthetic Data Pipeline
Validates data quality, referential integrity, and business logic.
"""

import json
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Any, Tuple
from collections import defaultdict

# ============================================================================
# CONFIGURATION
# ============================================================================

DATA_DIR = Path(__file__).parent.parent / "data" / "demo"
REPORT_FILE = Path(__file__).parent.parent / "docs" / "data_pipeline_report.md"


# ============================================================================
# DATA LOADER
# ============================================================================

class DataLoader:
    """Load JSON data files."""
    
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.data = {}
    
    def load_all(self) -> Dict[str, List[Dict]]:
        """Load all JSON files from data directory."""
        json_files = list(self.data_dir.glob("*.json"))
        json_files = [f for f in json_files if f.name != "metadata.json"]
        
        for file in sorted(json_files):
            with open(file, 'r') as f:
                table_name = file.stem
                self.data[table_name] = json.load(f)
                print(f"✓ Loaded {table_name}: {len(self.data[table_name])} rows")
        
        return self.data
    
    def load_metadata(self) -> Dict[str, Any]:
        """Load metadata file."""
        metadata_file = self.data_dir / "metadata.json"
        with open(metadata_file, 'r') as f:
            return json.load(f)


# ============================================================================
# VALIDATORS
# ============================================================================

class DataValidator:
    """Validate data quality and integrity."""
    
    def __init__(self, data: Dict[str, List[Dict]]):
        self.data = data
        self.issues = []
        self.checks_passed = 0
        self.checks_failed = 0
    
    def add_issue(self, severity: str, check: str, detail: str):
        """Log validation issue."""
        self.issues.append({
            "severity": severity,
            "check": check,
            "detail": detail
        })
        if severity == "ERROR":
            self.checks_failed += 1
        else:
            self.checks_passed += 1
    
    def validate_primary_keys(self) -> None:
        """Check primary key uniqueness."""
        print("\n📋 Validating Primary Keys...")
        
        pk_config = {
            "dim_workspaces": ["workspace_id"],
            "dim_mirrors": ["mirror_id"],
            "dim_tables": ["table_id"],
            "dim_errors": ["error_id"],
            "dim_dates": ["date_id"],
            "fact_replication_status": ["status_id"],
            "fact_error_events": ["event_id"],
            "fact_batch_executions": ["batch_id"]
        }
        
        for table, pks in pk_config.items():
            if table not in self.data:
                self.add_issue("WARN", "Primary Key Check", f"Table {table} not found")
                continue
            
            rows = self.data[table]
            if not rows:
                self.add_issue("WARN", "Primary Key Check", f"Table {table} is empty")
                continue
            
            # Check all PK columns exist and are non-null
            seen_pks = set()
            for i, row in enumerate(rows):
                pk_values = tuple(row.get(pk) for pk in pks)
                
                # Check non-null
                if any(v is None for v in pk_values):
                    self.add_issue("ERROR", "Primary Key Check", 
                                 f"{table} row {i}: NULL value in PK {pks}")
                    continue
                
                # Check uniqueness
                if pk_values in seen_pks:
                    self.add_issue("ERROR", "Primary Key Check",
                                 f"{table} row {i}: Duplicate PK {pks} = {pk_values}")
                else:
                    seen_pks.add(pk_values)
            
            self.add_issue("PASS", "Primary Key Check", 
                         f"{table}: {len(rows)} rows, {len(seen_pks)} unique PKs")
    
    def validate_foreign_keys(self) -> None:
        """Check foreign key relationships."""
        print("\n🔗 Validating Foreign Keys...")
        
        fk_config = {
            "dim_mirrors": {
                "workspace_id": ("dim_workspaces", "workspace_id")
            },
            "dim_tables": {
                "mirror_id": ("dim_mirrors", "mirror_id")
            },
            "fact_replication_status": {
                "table_id": ("dim_tables", "table_id"),
                "mirror_id": ("dim_mirrors", "mirror_id"),
                "workspace_id": ("dim_workspaces", "workspace_id"),
                "date_id": ("dim_dates", "date_id")
            },
            "fact_error_events": {
                "table_id": ("dim_tables", "table_id"),
                "mirror_id": ("dim_mirrors", "mirror_id"),
                "workspace_id": ("dim_workspaces", "workspace_id")
            },
            "fact_batch_executions": {
                "mirror_id": ("dim_mirrors", "mirror_id"),
                "workspace_id": ("dim_workspaces", "workspace_id")
            }
        }
        
        for table, fks in fk_config.items():
            if table not in self.data:
                continue
            
            for fk_col, (ref_table, ref_col) in fks.items():
                if ref_table not in self.data:
                    self.add_issue("WARN", "Foreign Key Check",
                                 f"{table}.{fk_col} -> {ref_table}.{ref_col}: Reference table not found")
                    continue
                
                # Build lookup set
                ref_values = {row.get(ref_col) for row in self.data[ref_table]}
                
                # Check FK references
                violations = []
                for row in self.data[table]:
                    fk_value = row.get(fk_col)
                    if fk_value is not None and fk_value not in ref_values:
                        violations.append(fk_value)
                
                if violations:
                    self.add_issue("ERROR", "Foreign Key Check",
                                 f"{table}.{fk_col} -> {ref_table}.{ref_col}: {len(violations)} violations")
                else:
                    self.add_issue("PASS", "Foreign Key Check",
                                 f"{table}.{fk_col} -> {ref_table}.{ref_col}: OK ({len(self.data[table])} rows)")
    
    def validate_data_types(self) -> None:
        """Check data type consistency."""
        print("\n🔢 Validating Data Types...")
        
        type_config = {
            "dim_dates": {
                "date_id": int,
                "year": int,
                "month": int,
                "day": int,
                "week_of_year": int,
                "is_weekend": bool
            },
            "fact_replication_status": {
                "row_count": int,
                "byte_count": int,
                "freshness_minutes": int,
                "replication_lag": int,
                "is_latest": bool
            },
            "fact_error_events": {
                "severity": str,
                "is_resolved": bool,
                "occurrence_count": int
            },
            "fact_batch_executions": {
                "duration_seconds": int,
                "tables_attempted": int,
                "tables_succeeded": int,
                "tables_failed": int,
                "rows_replicated": int,
                "bytes_transferred": int,
                "throughput_rows_per_sec": float,
                "success_rate": float
            }
        }
        
        for table, type_checks in type_config.items():
            if table not in self.data:
                continue
            
            for col, expected_type in type_checks.items():
                type_errors = []
                for row in self.data[table]:
                    value = row.get(col)
                    if value is not None and not isinstance(value, expected_type):
                        type_errors.append((type(value), value))
                
                if type_errors:
                    self.add_issue("WARN", "Data Type Check",
                                 f"{table}.{col}: Expected {expected_type.__name__}, found {len(set(t[0] for t in type_errors))} type variations")
                else:
                    self.add_issue("PASS", "Data Type Check",
                                 f"{table}.{col}: {expected_type.__name__}")
    
    def validate_timestamps(self) -> None:
        """Check timestamp format and ordering."""
        print("\n⏰ Validating Timestamps...")
        
        timestamp_cols = {
            "dim_workspaces": ["created_at"],
            "dim_mirrors": ["created_at", "last_modified_at"],
            "dim_tables": ["last_schema_change", "created_at"],
            "fact_replication_status": ["last_sync_time", "timestamp"],
            "fact_error_events": ["occurred_at", "first_detected_at", "last_detected_at", "resolved_at"],
            "fact_batch_executions": ["batch_start_time", "batch_end_time"]
        }
        
        for table, cols in timestamp_cols.items():
            if table not in self.data:
                continue
            
            for col in cols:
                format_errors = 0
                for row in self.data[table]:
                    value = row.get(col)
                    if value is not None:
                        try:
                            datetime.fromisoformat(value.replace('Z', '+00:00'))
                        except (ValueError, AttributeError):
                            format_errors += 1
                
                if format_errors > 0:
                    self.add_issue("WARN", "Timestamp Check",
                                 f"{table}.{col}: {format_errors} invalid formats")
                else:
                    self.add_issue("PASS", "Timestamp Check",
                                 f"{table}.{col}: ISO format valid ({len(self.data[table])} rows)")
    
    def validate_business_logic(self) -> None:
        """Check business logic constraints."""
        print("\n💼 Validating Business Logic...")
        
        # Fact: batch_end_time must be >= batch_start_time
        if "fact_batch_executions" in self.data:
            duration_errors = 0
            for row in self.data["fact_batch_executions"]:
                try:
                    start = datetime.fromisoformat(row["batch_start_time"].replace('Z', '+00:00'))
                    end = datetime.fromisoformat(row["batch_end_time"].replace('Z', '+00:00'))
                    duration = int((end - start).total_seconds())
                    
                    if duration != row.get("duration_seconds", duration):
                        duration_errors += 1
                except:
                    duration_errors += 1
            
            if duration_errors > 0:
                self.add_issue("WARN", "Business Logic",
                             f"fact_batch_executions: {duration_errors} duration mismatches")
            else:
                self.add_issue("PASS", "Business Logic",
                             f"fact_batch_executions: duration_seconds calculated correctly")
        
        # Fact: success_rate must be 0-100%
        if "fact_batch_executions" in self.data:
            rate_errors = sum(1 for row in self.data["fact_batch_executions"]
                            if not (0 <= row.get("success_rate", 0) <= 100))
            if rate_errors > 0:
                self.add_issue("WARN", "Business Logic",
                             f"fact_batch_executions: {rate_errors} success_rate out of range")
            else:
                self.add_issue("PASS", "Business Logic",
                             f"fact_batch_executions: success_rate in range [0, 100]")
        
        # Fact: row_count must be non-negative
        if "fact_replication_status" in self.data:
            negative_rows = sum(1 for row in self.data["fact_replication_status"]
                              if row.get("row_count", 0) < 0)
            if negative_rows > 0:
                self.add_issue("ERROR", "Business Logic",
                             f"fact_replication_status: {negative_rows} negative row_count values")
            else:
                self.add_issue("PASS", "Business Logic",
                             f"fact_replication_status: all row_count >= 0")
    
    def validate_coverage(self) -> None:
        """Check data coverage and completeness."""
        print("\n📊 Validating Coverage...")
        
        # All dimensions referenced
        if "fact_replication_status" in self.data:
            mirrors = {m["mirror_id"] for m in self.data.get("dim_mirrors", [])}
            tables = {t["table_id"] for t in self.data.get("dim_tables", [])}
            facts = self.data["fact_replication_status"]
            
            missing_mirrors = set(f["mirror_id"] for f in facts) - mirrors
            missing_tables = set(f["table_id"] for f in facts) - tables
            
            if missing_mirrors:
                self.add_issue("ERROR", "Coverage",
                             f"fact_replication_status: {len(missing_mirrors)} missing mirror_ids")
            else:
                self.add_issue("PASS", "Coverage",
                             f"fact_replication_status: all mirror_ids exist")
            
            if missing_tables:
                self.add_issue("ERROR", "Coverage",
                             f"fact_replication_status: {len(missing_tables)} missing table_ids")
            else:
                self.add_issue("PASS", "Coverage",
                             f"fact_replication_status: all table_ids exist")
    
    def run_all_validations(self) -> Dict[str, Any]:
        """Run all validation checks."""
        print("\n" + "="*80)
        print("DATA VALIDATION SUITE")
        print("="*80)
        
        self.validate_primary_keys()
        self.validate_foreign_keys()
        self.validate_data_types()
        self.validate_timestamps()
        self.validate_business_logic()
        self.validate_coverage()
        
        return {
            "total_checks": len(self.issues),
            "passed": self.checks_passed,
            "failed": self.checks_failed,
            "issues": self.issues
        }


# ============================================================================
# REPORT GENERATOR
# ============================================================================

class ReportGenerator:
    """Generate validation report."""
    
    def __init__(self, data: Dict[str, List[Dict]], metadata: Dict, validation_result: Dict):
        self.data = data
        self.metadata = metadata
        self.validation_result = validation_result
    
    def calculate_statistics(self) -> Dict[str, Any]:
        """Calculate data statistics."""
        stats = {}
        
        # Row counts
        stats["row_counts"] = {table: len(rows) for table, rows in self.data.items()}
        stats["total_rows"] = sum(stats["row_counts"].values())
        
        # Dimension coverage
        if "dim_mirrors" in self.data:
            stats["num_workspaces"] = len(set(m["workspace_id"] for m in self.data["dim_mirrors"]))
            stats["num_mirrors"] = len(self.data["dim_mirrors"])
            stats["tables_per_mirror"] = round(len(self.data.get("dim_tables", [])) / max(len(self.data["dim_mirrors"]), 1), 1)
        
        # Time range
        if "dim_dates" in self.data:
            dates = sorted([d["full_date"] for d in self.data["dim_dates"]])
            if dates:
                stats["date_range"] = f"{dates[0]} to {dates[-1]}"
                stats["days_covered"] = len(dates)
        
        # Error coverage
        if "fact_error_events" in self.data:
            stats["total_errors"] = len(self.data["fact_error_events"])
            if self.data["dim_tables"]:
                stats["percent_tables_with_errors"] = round(
                    len(set(e["table_id"] for e in self.data["fact_error_events"])) / len(self.data["dim_tables"]) * 100, 2
                )
        
        # Batch coverage
        if "fact_batch_executions" in self.data:
            stats["total_batches"] = len(self.data["fact_batch_executions"])
            if self.data["fact_batch_executions"]:
                success_rate = sum(b["success_rate"] for b in self.data["fact_batch_executions"]) / len(self.data["fact_batch_executions"])
                stats["avg_batch_success_rate"] = round(success_rate, 2)
        
        return stats
    
    def generate_markdown(self) -> str:
        """Generate markdown report."""
        stats = self.calculate_statistics()
        validation = self.validation_result
        
        md = f"""# Data Pipeline Validation Report

**Generated**: {datetime.utcnow().isoformat()}

## Executive Summary

✅ **Validation Status**: {"PASSED" if validation["failed"] == 0 else "FAILED"}
- Total Checks: {validation["total_checks"]}
- Passed: {validation["passed"]}
- Failed: {validation["failed"]}

## Dataset Overview

### Generation Parameters
- **Random Seed**: {self.metadata["random_seed"]}
- **Workspaces**: {self.metadata["parameters"]["workspaces"]}
- **Databases per Workspace**: {self.metadata["parameters"]["databases_per_workspace"]}
- **Tables per Database**: {self.metadata["parameters"]["tables_per_database_range"]}
- **Historical Days**: {self.metadata["parameters"]["historical_days"]}
- **Batch Frequency**: {self.metadata["parameters"]["batch_frequency_hours"]} hours

### Data Volume

| Table | Rows |
|-------|------|
"""
        for table, count in sorted(stats["row_counts"].items()):
            md += f"| {table} | {count:,} |\n"
        
        md += f"| **TOTAL** | **{stats['total_rows']:,}** |\n\n"
        
        ### Statistics
        md += f"""### Dataset Statistics

- **Workspaces**: {stats.get("num_workspaces", "N/A")}
- **Mirrored Databases**: {stats.get("num_mirrors", "N/A")}
- **Tables per Mirror**: {stats.get("tables_per_mirror", "N/A")}
- **Date Range**: {stats.get("date_range", "N/A")}
- **Days Covered**: {stats.get("days_covered", "N/A")}
- **Total Error Events**: {stats.get("total_errors", "N/A")}
- **Tables with Errors**: {stats.get("percent_tables_with_errors", "N/A")}%
- **Total Batches**: {stats.get("total_batches", "N/A")}
- **Average Batch Success Rate**: {stats.get("avg_batch_success_rate", "N/A")}%

## Validation Details

### Primary Key Validation
{self._format_checks("Primary Key Check")}

### Foreign Key Validation
{self._format_checks("Foreign Key Check")}

### Data Type Validation
{self._format_checks("Data Type Check")}

### Timestamp Validation
{self._format_checks("Timestamp Check")}

### Business Logic Validation
{self._format_checks("Business Logic")}

### Coverage Validation
{self._format_checks("Coverage")}

## Schema Definition

### Dimension Tables

#### dim_workspaces
- **Grain**: One row per workspace
- **Primary Key**: workspace_id
- **Columns**: workspace_id, workspace_name, environment, created_at, is_active
- **Rows**: {stats["row_counts"].get("dim_workspaces", 0)}

#### dim_mirrors
- **Grain**: One row per mirrored database
- **Primary Key**: mirror_id
- **Foreign Keys**: workspace_id -> dim_workspaces
- **Columns**: mirror_id, workspace_id, mirror_name, source_type, source_server, source_database, status, created_at, is_active
- **Rows**: {stats["row_counts"].get("dim_mirrors", 0)}

#### dim_tables
- **Grain**: One row per table
- **Primary Key**: table_id
- **Foreign Keys**: mirror_id -> dim_mirrors
- **Columns**: table_id, mirror_id, schema_name, table_name, row_count_estimate, is_cdc_enabled, last_schema_change, created_at
- **Rows**: {stats["row_counts"].get("dim_tables", 0)}

#### dim_errors
- **Grain**: One row per error type
- **Primary Key**: error_id
- **Columns**: error_id, error_code, error_name, severity, is_recoverable, remediation_category
- **Rows**: {stats["row_counts"].get("dim_errors", 0)}

#### dim_dates
- **Grain**: One row per day
- **Primary Key**: date_id (YYYYMMDD)
- **Columns**: date_id, full_date, year, month, day, day_name, week_of_year, is_weekend, date_desc
- **Rows**: {stats["row_counts"].get("dim_dates", 0)}

### Fact Tables

#### fact_replication_status
- **Grain**: Hourly snapshot of table replication status
- **Primary Key**: status_id
- **Foreign Keys**: table_id, mirror_id, workspace_id, date_id
- **Columns**: status_id, table_id, mirror_id, workspace_id, date_id, hour_of_day, status, row_count, byte_count, last_sync_time, freshness_minutes, replication_lag, is_latest, timestamp
- **Rows**: {stats["row_counts"].get("fact_replication_status", 0)}

#### fact_error_events
- **Grain**: Error event (may be multiple per table, per time period)
- **Primary Key**: event_id
- **Foreign Keys**: table_id, mirror_id, workspace_id
- **Columns**: event_id, error_code, error_name, table_id, mirror_id, workspace_id, database_name, schema_name, table_name, severity, occurred_at, first_detected_at, last_detected_at, resolved_at, is_resolved, occurrence_count, error_message, affected_columns, remediation_script
- **Rows**: {stats["row_counts"].get("fact_error_events", 0)}

#### fact_batch_executions
- **Grain**: One row per batch execution per mirror
- **Primary Key**: batch_id
- **Foreign Keys**: mirror_id, workspace_id
- **Columns**: batch_id, mirror_id, workspace_id, batch_number, batch_start_time, batch_end_time, duration_seconds, tables_attempted, tables_succeeded, tables_failed, rows_replicated, bytes_transferred, throughput_rows_per_sec, success_rate, status
- **Rows**: {stats["row_counts"].get("fact_batch_executions", 0)}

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

"""
        if validation["failed"] > 0:
            md += "### Errors\n"
            for issue in validation["issues"]:
                if issue["severity"] == "ERROR":
                    md += f"- [{issue['check']}] {issue['detail']}\n"
            md += "\n"
        
        md += "### Warnings\n"
        for issue in validation["issues"]:
            if issue["severity"] == "WARN":
                md += f"- [{issue['check']}] {issue['detail']}\n"
        
        md += f"""

## Conclusion

This dataset contains {stats['total_rows']:,} rows across {len(stats['row_counts'])} tables,
covering {stats.get('days_covered', 'N/A')} days of synthetic replication activity.
The data is suitable for demonstration, testing, and development of the Fabric Mirroring
Monitor dashboard.

**Note**: All data is simulated and does not represent real production systems.

---

Generated: {datetime.utcnow().isoformat()}
Seed: {self.metadata["random_seed"]}
"""
        return md
    
    def _format_checks(self, check_name: str) -> str:
        """Format checks of a specific type."""
        checks = [i for i in self.validation_result["issues"] if i["check"] == check_name]
        if not checks:
            return "No checks of this type.\n"
        
        md = ""
        for check in checks:
            status = "✅" if check["severity"] == "PASS" else "⚠️" if check["severity"] == "WARN" else "❌"
            md += f"{status} {check['detail']}\n"
        return md


# ============================================================================
# MAIN
# ============================================================================

def main():
    """Run validation pipeline."""
    print("\n" + "="*80)
    print("DATA VALIDATION PIPELINE")
    print("="*80 + "\n")
    
    # Load data
    print("Loading data...\n")
    loader = DataLoader(DATA_DIR)
    data = loader.load_all()
    metadata = loader.load_metadata()
    print(f"\nLoaded {len(data)} tables from {DATA_DIR}\n")
    
    # Validate
    validator = DataValidator(data)
    validation_result = validator.run_all_validations()
    
    # Report
    print("\n" + "="*80)
    print("VALIDATION SUMMARY")
    print("="*80)
    print(f"\nTotal Checks: {validation_result['total_checks']}")
    print(f"Passed: {validation_result['passed']}")
    print(f"Failed: {validation_result['failed']}")
    print(f"Status: {'✅ PASSED' if validation_result['failed'] == 0 else '❌ FAILED'}\n")
    
    # Generate report
    print("Generating report...\n")
    report_gen = ReportGenerator(data, metadata, validation_result)
    markdown = report_gen.generate_markdown()
    
    # Save report
    REPORT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(REPORT_FILE, 'w') as f:
        f.write(markdown)
    
    print(f"✅ Report saved to: {REPORT_FILE}\n")
    
    # Print summary
    stats = report_gen.calculate_statistics()
    print("="*80)
    print("DATASET STATISTICS")
    print("="*80)
    print(f"\nTotal Rows: {stats['total_rows']:,}")
    print(f"Workspaces: {stats.get('num_workspaces', 'N/A')}")
    print(f"Mirrored Databases: {stats.get('num_mirrors', 'N/A')}")
    print(f"Tables: {len(data.get('dim_tables', []))}")
    print(f"Date Range: {stats.get('date_range', 'N/A')}")
    print(f"Error Events: {stats.get('total_errors', 'N/A')}")
    print(f"Batch Executions: {stats.get('total_batches', 'N/A')}\n")


if __name__ == "__main__":
    main()
