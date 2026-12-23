#!/usr/bin/env python3
"""
Synthetic Data Generator for Fabric Mirroring Monitor
Generates realistic replication event data for demonstration and testing.

IMPORTANT: This generates SIMULATED data only. No real Microsoft Fabric connections.
"""

import json
import csv
import uuid
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Any, Tuple
import hashlib

# ============================================================================
# CONFIGURATION & CONSTANTS
# ============================================================================

# Fixed seed for reproducibility
RANDOM_SEED = 42

# Data generation parameters
NUM_WORKSPACES = 1
NUM_DATABASES_PER_WORKSPACE = 12  # Range: 10-15
TABLES_PER_DATABASE_RANGE = (25, 45)  # ~300-500 total tables
HISTORICAL_DAYS = 30
BATCH_FREQUENCY_HOURS = 6  # Batches run every 6 hours

# Output directory
OUTPUT_DIR = Path(__file__).parent.parent / "data" / "demo"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ============================================================================
# ENUMS & LOOKUP TABLES
# ============================================================================

ENVIRONMENTS = ["production", "staging", "development"]
STATUSES = ["RUNNING", "FAILED", "STALE", "PAUSED"]
ERROR_CATEGORIES = {
    "G07": "CDC Schema Change",
    "CONSTRAINT_VIOLATION": "Constraint Violation",
    "CONNECTIVITY_ERROR": "Connectivity Error",
    "TIMEOUT": "Timeout",
    "DATA_TYPE_MISMATCH": "Data Type Mismatch",
    "NULL_CONSTRAINT": "Null Constraint Violation",
    "FOREIGN_KEY": "Foreign Key Violation",
    "DEADLOCK": "Deadlock",
    "PERMISSION": "Permission Denied",
    "UNKNOWN": "Unknown Error"
}
SOURCE_TYPES = ["SQL Server", "PostgreSQL"]
SCHEMAS = ["dbo", "public", "staging", "analytics", "audit", "warehouse"]

# ============================================================================
# DATA GENERATION FUNCTIONS
# ============================================================================

def set_seed():
    """Set random seed for reproducibility."""
    random.seed(RANDOM_SEED)


def generate_workspace_id() -> str:
    """Generate workspace UUID."""
    return str(uuid.UUID(int=random.getrandbits(128)))


def generate_mirrored_database_id() -> str:
    """Generate mirrored database UUID."""
    return str(uuid.UUID(int=random.getrandbits(128)))


def generate_id() -> str:
    """Generate UUID for any entity."""
    return str(uuid.UUID(int=random.getrandbits(128)))


def generate_database_names(num: int) -> List[str]:
    """Generate realistic database names."""
    prefixes = ["Sales", "Marketing", "Finance", "HR", "Operations", "Logistics", "Analytics", "Warehouse"]
    return [f"{random.choice(prefixes)}_DB_{i:03d}" for i in range(num)]


def generate_table_names(num: int) -> List[str]:
    """Generate realistic table names."""
    entities = ["Customers", "Orders", "Products", "Invoices", "Employees", "Departments", 
                "Transactions", "Accounts", "Payments", "Shipments", "Inventory", "Supplies",
                "Users", "Roles", "Permissions", "Events", "Logs", "Metrics", "Dimensions",
                "Classifications", "Categories", "Regions", "Territories", "Channels"]
    return [random.choice(entities) for _ in range(num)]


def row_hash(workspace_id: str, mirror_id: str, db_name: str, schema: str, table: str, timestamp: str) -> str:
    """Generate row hash for deduplication."""
    combined = f"{workspace_id}|{mirror_id}|{db_name}|{schema}|{table}|{timestamp}"
    return hashlib.sha256(combined.encode()).hexdigest()[:16]


# ============================================================================
# DIMENSION TABLE GENERATORS
# ============================================================================

def generate_dim_workspaces(count: int) -> List[Dict[str, Any]]:
    """Generate workspace dimension."""
    workspaces = []
    for i in range(count):
        workspaces.append({
            "workspace_id": generate_workspace_id(),
            "workspace_name": f"Workspace-{i:02d}",
            "environment": random.choice(ENVIRONMENTS),
            "created_at": datetime.utcnow().isoformat(),
            "is_active": True
        })
    return workspaces


def generate_dim_mirrored_databases(workspace_id: str, count: int) -> List[Dict[str, Any]]:
    """Generate mirrored database dimension."""
    databases = []
    db_names = generate_database_names(count)
    for i, db_name in enumerate(db_names):
        databases.append({
            "mirror_id": generate_mirrored_database_id(),
            "workspace_id": workspace_id,
            "mirror_name": db_name,
            "source_type": random.choice(SOURCE_TYPES),
            "source_server": f"sqlserver-prod-{i:02d}.company.com" if random.random() > 0.5 else f"postgres-prod-{i:02d}.company.com",
            "source_database": db_name.replace("_DB_", "_SRC_"),
            "target_workspace": f"fabric-{workspace_id[:8]}",
            "status": "Active",
            "created_at": (datetime.utcnow() - timedelta(days=random.randint(30, 365))).isoformat(),
            "last_modified_at": datetime.utcnow().isoformat(),
            "is_active": True
        })
    return databases


def generate_dim_tables(mirrors: List[Dict], tables_per_db_range: Tuple[int, int]) -> List[Dict[str, Any]]:
    """Generate table dimension."""
    tables = []
    for mirror in mirrors:
        num_tables = random.randint(*tables_per_db_range)
        table_names = generate_table_names(num_tables)
        for i, table_name in enumerate(table_names):
            tables.append({
                "table_id": generate_id(),
                "mirror_id": mirror["mirror_id"],
                "schema_name": random.choice(SCHEMAS),
                "table_name": table_name,
                "row_count_estimate": random.randint(100, 10_000_000),
                "is_cdc_enabled": random.random() > 0.7,
                "last_schema_change": (datetime.utcnow() - timedelta(days=random.randint(1, 90))).isoformat(),
                "primary_key": f"ID",
                "created_at": (datetime.utcnow() - timedelta(days=random.randint(30, 365))).isoformat(),
            })
    return tables


def generate_dim_errors() -> List[Dict[str, Any]]:
    """Generate error dimension."""
    errors = []
    for error_code, error_name in ERROR_CATEGORIES.items():
        errors.append({
            "error_id": generate_id(),
            "error_code": error_code,
            "error_name": error_name,
            "severity": random.choice(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
            "is_recoverable": error_code != "UNKNOWN",
            "remediation_category": "SCHEMA_SYNC" if error_code == "G07" else "ERROR_RESET" if error_code != "UNKNOWN" else "MANUAL_REVIEW"
        })
    return errors


def generate_dim_dates(start_date: datetime, num_days: int) -> List[Dict[str, Any]]:
    """Generate date dimension."""
    dates = []
    for i in range(num_days):
        date = start_date + timedelta(days=i)
        dates.append({
            "date_id": int(date.strftime("%Y%m%d")),
            "full_date": date.date().isoformat(),
            "year": date.year,
            "month": date.month,
            "day": date.day,
            "day_name": date.strftime("%A"),
            "week_of_year": date.isocalendar()[1],
            "is_weekend": date.weekday() >= 5,
            "date_desc": date.strftime("%Y-%m-%d")
        })
    return dates


# ============================================================================
# FACT TABLE GENERATORS
# ============================================================================

def generate_fact_replication_status(mirrors: List[Dict], tables: List[Dict], days: int) -> List[Dict[str, Any]]:
    """Generate current replication status (hourly snapshots)."""
    facts = []
    end_date = datetime.utcnow()
    
    for table in tables:
        mirror_id = table["mirror_id"]
        mirror = next((m for m in mirrors if m["mirror_id"] == mirror_id), None)
        if not mirror:
            continue
        
        # Generate hourly snapshots for the period
        current_date = end_date - timedelta(days=days)
        while current_date <= end_date:
            # 90% chance of RUNNING, 10% chance of FAILED or STALE
            if random.random() < 0.9:
                status = "RUNNING"
                is_healthy = True
            else:
                status = random.choice(["FAILED", "STALE"])
                is_healthy = False
            
            last_sync = current_date if is_healthy else current_date - timedelta(hours=random.randint(1, 24))
            freshness_minutes = int((current_date - last_sync).total_seconds() / 60)
            
            facts.append({
                "status_id": generate_id(),
                "table_id": table["table_id"],
                "mirror_id": mirror_id,
                "workspace_id": mirror["workspace_id"],
                "date_id": int(current_date.strftime("%Y%m%d")),
                "hour_of_day": current_date.hour,
                "status": status,
                "row_count": table["row_count_estimate"] if is_healthy else random.randint(0, table["row_count_estimate"] // 2),
                "byte_count": int(table["row_count_estimate"] * random.uniform(100, 1000)) if is_healthy else 0,
                "last_sync_time": last_sync.isoformat(),
                "freshness_minutes": freshness_minutes,
                "replication_lag": random.randint(0, 300) if is_healthy else random.randint(300, 3600),
                "is_latest": (current_date == end_date),
                "timestamp": current_date.isoformat()
            })
            
            current_date += timedelta(hours=1)
    
    return facts


def generate_fact_error_events(mirrors: List[Dict], tables: List[Dict], days: int) -> List[Dict[str, Any]]:
    """Generate error events."""
    facts = []
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    # 10% of tables will experience errors
    error_tables = random.sample(tables, int(len(tables) * 0.1))
    
    for table in error_tables:
        mirror_id = table["mirror_id"]
        mirror = next((m for m in mirrors if m["mirror_id"] == mirror_id), None)
        if not mirror:
            continue
        
        # Generate 1-3 error events per error table
        num_errors = random.randint(1, 3)
        for _ in range(num_errors):
            error_time = start_date + timedelta(seconds=random.randint(0, int((end_date - start_date).total_seconds())))
            error_code = "G07" if random.random() > 0.5 else random.choice(list(ERROR_CATEGORIES.keys()))
            is_resolved = random.random() > 0.4
            
            facts.append({
                "event_id": generate_id(),
                "error_code": error_code,
                "error_name": ERROR_CATEGORIES.get(error_code, "Unknown"),
                "table_id": table["table_id"],
                "mirror_id": mirror_id,
                "workspace_id": mirror["workspace_id"],
                "database_name": mirror["source_database"],
                "schema_name": table["schema_name"],
                "table_name": table["table_name"],
                "severity": random.choice(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
                "occurred_at": error_time.isoformat(),
                "first_detected_at": error_time.isoformat(),
                "last_detected_at": (error_time + timedelta(hours=random.randint(0, 48))).isoformat(),
                "resolved_at": (error_time + timedelta(hours=random.randint(1, 72))).isoformat() if is_resolved else None,
                "is_resolved": is_resolved,
                "occurrence_count": random.randint(1, 20),
                "error_message": f"{error_code}: {ERROR_CATEGORIES.get(error_code, 'Unknown error')}" if error_code != "G07" else "CDC schema change detected - source schema diverged from target",
                "affected_columns": ["OrderDate", "TotalAmount"] if error_code == "G07" else [],
                "remediation_script": generate_remediation_script(error_code, table["table_name"]) if error_code == "G07" else None
            })
    
    return facts


def generate_fact_batch_executions(mirrors: List[Dict], days: int) -> List[Dict[str, Any]]:
    """Generate batch execution history."""
    facts = []
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    for mirror in mirrors:
        current_date = start_date
        while current_date <= end_date:
            # Batches run every 6 hours
            batch_start = current_date
            batch_duration = random.randint(300, 3600)  # 5 minutes to 1 hour
            batch_end = batch_start + timedelta(seconds=batch_duration)
            
            # Determine success rate (90% success, 10% partial failure)
            tables_attempted = random.randint(20, 100)
            if random.random() > 0.1:
                tables_succeeded = tables_attempted
                tables_failed = 0
                success_rate = 100.0
            else:
                tables_failed = random.randint(1, tables_attempted // 10)
                tables_succeeded = tables_attempted - tables_failed
                success_rate = round((tables_succeeded / tables_attempted) * 100, 2)
            
            facts.append({
                "batch_id": generate_id(),
                "mirror_id": mirror["mirror_id"],
                "workspace_id": mirror["workspace_id"],
                "batch_number": int(current_date.timestamp() / 21600),  # Batch number based on 6-hour windows
                "batch_start_time": batch_start.isoformat(),
                "batch_end_time": batch_end.isoformat(),
                "duration_seconds": batch_duration,
                "tables_attempted": tables_attempted,
                "tables_succeeded": tables_succeeded,
                "tables_failed": tables_failed,
                "rows_replicated": random.randint(1_000_000, 100_000_000),
                "bytes_transferred": random.randint(1_000_000_000, 100_000_000_000),
                "throughput_rows_per_sec": round(random.uniform(1000, 100000), 2),
                "success_rate": success_rate,
                "status": "SUCCESS" if tables_failed == 0 else "PARTIAL_FAILURE"
            })
            
            current_date += timedelta(hours=BATCH_FREQUENCY_HOURS)
    
    return facts


def generate_remediation_script(error_code: str, table_name: str) -> str:
    """Generate sample remediation SQL script."""
    if error_code == "G07":
        return f"""-- CDC Schema Change Remediation Script
-- Table: {table_name}
-- Generated: {datetime.utcnow().isoformat()}

ALTER TABLE dbo.{table_name}
ADD OrderDate DATETIME NULL;

ALTER TABLE dbo.{table_name}
ADD TotalAmount DECIMAL(12, 2) NULL;

UPDATE dbo.{table_name}
SET OrderDate = GETDATE()
WHERE OrderDate IS NULL;

-- Verification query
SELECT COUNT(*) as row_count
FROM dbo.{table_name}
WHERE OrderDate IS NOT NULL;"""
    return ""


# ============================================================================
# METADATA GENERATORS
# ============================================================================

def generate_metadata() -> Dict[str, Any]:
    """Generate pipeline metadata."""
    return {
        "generated_at": datetime.utcnow().isoformat(),
        "random_seed": RANDOM_SEED,
        "parameters": {
            "workspaces": NUM_WORKSPACES,
            "databases_per_workspace": NUM_DATABASES_PER_WORKSPACE,
            "tables_per_database_range": TABLES_PER_DATABASE_RANGE,
            "historical_days": HISTORICAL_DAYS,
            "batch_frequency_hours": BATCH_FREQUENCY_HOURS
        },
        "data_description": "Simulated replication event data for demonstration and testing purposes only"
    }


# ============================================================================
# EXPORT FUNCTIONS
# ============================================================================

def save_json(data: List[Dict], filename: str) -> int:
    """Save data as JSON."""
    filepath = OUTPUT_DIR / filename
    with open(filepath, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"✓ {filename}: {len(data)} rows")
    return len(data)


def save_csv(data: List[Dict], filename: str) -> int:
    """Save data as CSV."""
    if not data:
        return 0
    
    filepath = OUTPUT_DIR / filename
    with open(filepath, 'w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=data[0].keys())
        writer.writeheader()
        writer.writerows(data)
    print(f"✓ {filename}: {len(data)} rows")
    return len(data)


def save_metadata(metadata: Dict) -> None:
    """Save metadata."""
    filepath = OUTPUT_DIR / "metadata.json"
    with open(filepath, 'w') as f:
        json.dump(metadata, f, indent=2)
    print(f"✓ metadata.json")


# ============================================================================
# MAIN PIPELINE
# ============================================================================

def main():
    """Generate synthetic data pipeline."""
    print("\n" + "="*80)
    print("SYNTHETIC DATA GENERATION PIPELINE")
    print("="*80 + "\n")
    
    set_seed()
    print(f"✓ Random seed set: {RANDOM_SEED}\n")
    
    # Generate date dimension first
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=HISTORICAL_DAYS)
    dim_dates = generate_dim_dates(start_date, HISTORICAL_DAYS + 1)
    
    # Generate workspaces
    print("Generating dimensions...")
    dim_workspaces = generate_dim_workspaces(NUM_WORKSPACES)
    
    # Generate mirrors for each workspace
    dim_mirrors = []
    for workspace in dim_workspaces:
        mirrors = generate_dim_mirrored_databases(workspace["workspace_id"], NUM_DATABASES_PER_WORKSPACE)
        dim_mirrors.extend(mirrors)
    
    # Generate tables
    dim_tables = generate_dim_tables(dim_mirrors, TABLES_PER_DATABASE_RANGE)
    dim_errors = generate_dim_errors()
    
    print(f"  ✓ Workspaces: {len(dim_workspaces)}")
    print(f"  ✓ Mirrored Databases: {len(dim_mirrors)}")
    print(f"  ✓ Tables: {len(dim_tables)}")
    print(f"  ✓ Error Types: {len(dim_errors)}")
    print(f"  ✓ Date Range: {HISTORICAL_DAYS} days\n")
    
    # Generate facts
    print("Generating facts...")
    fact_replication_status = generate_fact_replication_status(dim_mirrors, dim_tables, HISTORICAL_DAYS)
    fact_error_events = generate_fact_error_events(dim_mirrors, dim_tables, HISTORICAL_DAYS)
    fact_batch_executions = generate_fact_batch_executions(dim_mirrors, HISTORICAL_DAYS)
    
    print(f"  ✓ Replication Status Records: {len(fact_replication_status)}")
    print(f"  ✓ Error Events: {len(fact_error_events)}")
    print(f"  ✓ Batch Executions: {len(fact_batch_executions)}\n")
    
    # Save to files
    print("Saving datasets...\n")
    row_counts = {}
    
    # Dimensions
    row_counts['dim_workspaces'] = save_json(dim_workspaces, "dim_workspaces.json")
    row_counts['dim_mirrors'] = save_json(dim_mirrors, "dim_mirrors.json")
    row_counts['dim_tables'] = save_json(dim_tables, "dim_tables.json")
    row_counts['dim_errors'] = save_json(dim_errors, "dim_errors.json")
    row_counts['dim_dates'] = save_json(dim_dates, "dim_dates.json")
    
    # Facts
    row_counts['fact_replication_status'] = save_json(fact_replication_status, "fact_replication_status.json")
    row_counts['fact_error_events'] = save_json(fact_error_events, "fact_error_events.json")
    row_counts['fact_batch_executions'] = save_json(fact_batch_executions, "fact_batch_executions.json")
    
    # Also save as CSV for compatibility
    save_csv(dim_mirrors, "dim_mirrors.csv")
    save_csv(dim_tables, "dim_tables.csv")
    save_csv(fact_replication_status, "fact_replication_status.csv")
    save_csv(fact_error_events, "fact_error_events.csv")
    
    # Save metadata
    metadata = generate_metadata()
    metadata["row_counts"] = row_counts
    save_metadata(metadata)
    
    print("\n" + "="*80)
    print("GENERATION COMPLETE")
    print("="*80)
    print(f"\nOutput Directory: {OUTPUT_DIR}")
    print(f"Total Row Counts:\n")
    total_rows = 0
    for table, count in row_counts.items():
        print(f"  {table:.<40} {count:>8,} rows")
        total_rows += count
    print(f"  {'Total':.<40} {total_rows:>8,} rows")
    
    return row_counts


if __name__ == "__main__":
    main()
