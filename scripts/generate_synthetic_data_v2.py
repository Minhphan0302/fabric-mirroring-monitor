#!/usr/bin/env python3
"""
Synthetic Data Generator v2 for Fabric Mirroring Monitor
Enhanced to ensure all charts have data with default filter selections.
"""

import json
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Any

# Configuration
RANDOM_SEED = 42
OUTPUT_DIR = Path(__file__).parent.parent / "data" / "demo"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def set_seed():
    random.seed(RANDOM_SEED)

def generate_data():
    """Generate synthetic data ensuring all charts have data."""
    
    set_seed()
    end_date = datetime.utcnow()
    
    # ========== CONFIGURATION & METADATA ==========
    workspace_id = "workspace-001"
    workspace_name = "Workspace-00"
    
    # Create 12 mirrored databases with 35-45 tables each
    num_databases = 12
    num_tables_per_db = 36  # Ensures ~430 tables total
    total_tables = num_databases * num_tables_per_db
    
    # ========== DIMENSION TABLES ==========
    
    # 1. Workspaces
    dim_workspaces = [
        {
            "workspace_id": workspace_id,
            "workspace_name": workspace_name,
            "environment": "production",
            "created_at": "2024-11-22T00:00:00Z",
            "is_active": True
        }
    ]
    
    # 2. Mirrored Databases
    dim_mirrors = []
    db_names = [f"Sales_DB_{i:03d}" if i % 3 == 0 else 
                f"Marketing_DB_{i:03d}" if i % 3 == 1 else 
                f"Finance_DB_{i:03d}" for i in range(num_databases)]
    
    for i, db_name in enumerate(db_names):
        dim_mirrors.append({
            "mirror_id": f"mirror-{i:03d}",
            "workspace_id": workspace_id,
            "mirror_name": db_name,
            "source_type": "SQL Server" if i % 2 == 0 else "PostgreSQL",
            "source_server": f"sqlserver-prod-{i:02d}.company.com" if i % 2 == 0 else f"postgres-prod-{i:02d}.company.com",
            "source_database": db_name.replace("_DB_", "_SRC_"),
            "target_workspace": f"fabric-prod-{i:02d}",
            "status": "Active",
            "created_at": "2024-11-22T00:00:00Z",
            "last_modified_at": datetime.utcnow().isoformat() + "Z",
            "is_active": True
        })
    
    # 3. Tables (distributed across databases)
    dim_tables = []
    table_names_pool = ["Customers", "Orders", "Products", "Invoices", "Employees", "Departments",
                        "Transactions", "Accounts", "Payments", "Shipments", "Inventory", "Supplies",
                        "Users", "Roles", "Events", "Logs", "Metrics", "Dimensions", "Channels"]
    schemas = ["dbo", "public", "staging", "analytics"]
    
    for mirror_idx, mirror in enumerate(dim_mirrors):
        for table_idx in range(num_tables_per_db):
            # Ensure variety but deterministic distribution
            schema = schemas[table_idx % len(schemas)]
            table_base = table_names_pool[table_idx % len(table_names_pool)]
            table_name = f"{table_base}_{table_idx:02d}" if table_idx > len(table_names_pool) else table_base
            
            dim_tables.append({
                "table_id": f"table-{mirror_idx:03d}-{table_idx:03d}",
                "mirror_id": mirror["mirror_id"],
                "schema_name": schema,
                "table_name": table_name,
                "row_count_estimate": random.randint(10000, 10000000),
                "is_cdc_enabled": table_idx % 5 == 0,  # 20% CDC enabled
                "last_schema_change": (end_date - timedelta(days=random.randint(1, 90))).isoformat() + "Z",
                "primary_key": "ID",
                "created_at": "2024-11-22T00:00:00Z"
            })
    
    # 4. Error Categories
    dim_errors = [
        {"error_id": "err-001", "error_code": "G07", "error_name": "CDC Schema Change", "severity": "HIGH", "is_recoverable": True, "remediation_category": "SCHEMA_SYNC"},
        {"error_id": "err-002", "error_code": "CONSTRAINT_VIOLATION", "error_name": "Constraint Violation", "severity": "MEDIUM", "is_recoverable": True, "remediation_category": "ERROR_RESET"},
        {"error_id": "err-003", "error_code": "CONNECTIVITY_ERROR", "error_name": "Connectivity Error", "severity": "CRITICAL", "is_recoverable": True, "remediation_category": "ERROR_RESET"},
        {"error_id": "err-004", "error_code": "TIMEOUT", "error_name": "Timeout", "severity": "MEDIUM", "is_recoverable": True, "remediation_category": "ERROR_RESET"},
        {"error_id": "err-005", "error_code": "DATA_TYPE_MISMATCH", "error_name": "Data Type Mismatch", "severity": "HIGH", "is_recoverable": False, "remediation_category": "SCHEMA_SYNC"},
    ]
    
    # 5. Dates (5 days of historical data)
    dim_dates = []
    for i in range(5):
        d = end_date - timedelta(days=5-i)
        dim_dates.append({
            "date_id": int(d.strftime("%Y%m%d")),
            "full_date": d.date().isoformat(),
            "year": d.year,
            "month": d.month,
            "day": d.day,
            "day_name": d.strftime("%A"),
            "week_of_year": d.isocalendar()[1],
            "is_weekend": d.weekday() >= 5,
            "date_desc": d.strftime("%Y-%m-%d")
        })
    
    # ========== FACT TABLES ==========
    
    # 1. Replication Status (hourly snapshots)
    fact_replication_status = []
    
    for table in dim_tables:
        mirror_id = table["mirror_id"]
        
        # Generate data for each day in lookback period
        current_date = end_date - timedelta(days=5)
        date_count = 0
        
        while current_date <= end_date:
            # Increase healthy tables - 95% healthy by default
            if random.random() < 0.95:
                status = "RUNNING"
                is_healthy = True
            else:
                status = random.choice(["FAILED", "STALE"])
                is_healthy = False
            
            last_sync = current_date if is_healthy else current_date - timedelta(hours=random.randint(1, 12))
            freshness_minutes = int((current_date - last_sync).total_seconds() / 60)
            
            fact_replication_status.append({
                "status_id": f"status-{table['table_id']}-{date_count}",
                "table_id": table["table_id"],
                "mirror_id": mirror_id,
                "workspace_id": workspace_id,
                "date_id": int(current_date.strftime("%Y%m%d")),
                "hour_of_day": current_date.hour,
                "status": status,
                "row_count": int(table["row_count_estimate"] * random.uniform(0.9, 1.0)) if is_healthy else random.randint(0, int(table["row_count_estimate"] * 0.5)),
                "byte_count": int(table["row_count_estimate"] * random.uniform(100, 1000)) if is_healthy else 0,
                "last_sync_time": last_sync.isoformat() + "Z",
                "freshness_minutes": freshness_minutes,
                "replication_lag": random.randint(0, 60) if is_healthy else random.randint(300, 1200),
                "is_latest": (current_date == end_date),
                "timestamp": current_date.isoformat() + "Z"
            })
            
            current_date += timedelta(hours=12)  # Snapshots every 12 hours
            date_count += 1
    
    # 2. Error Events (spread across all databases)
    fact_error_events = []
    error_count = 0
    
    # Ensure at least some errors in each database
    for mirror_idx, mirror in enumerate(dim_mirrors):
        # Add 2-4 errors per database
        num_errors_in_db = random.randint(2, 4)
        for _ in range(num_errors_in_db):
            error = random.choice(dim_errors)
            # Spread errors across the date range
            event_date = end_date - timedelta(days=random.randint(0, 4), hours=random.randint(0, 23))
            
            fact_error_events.append({
                "event_id": f"event-{error_count:03d}",
                "mirror_id": mirror["mirror_id"],
                "workspace_id": workspace_id,
                "error_id": error["error_id"],
                "error_code": error["error_code"],
                "table_id": f"table-{mirror_idx:03d}-{random.randint(0, num_tables_per_db-1):03d}",
                "occurrence_time": event_date.isoformat() + "Z",
                "is_resolved": random.random() < 0.5,
                "resolution_time": (event_date + timedelta(hours=random.randint(1, 24))).isoformat() + "Z" if random.random() < 0.5 else None,
                "error_message": f"Sample {error['error_name']} in {mirror['mirror_name']}",
                "batch_id": f"batch-{random.randint(1, 100):03d}",
                "timestamp": event_date.isoformat() + "Z"
            })
            error_count += 1
    
    # 3. Batch Executions
    fact_batch_executions = []
    
    for batch_idx in range(1, 101):  # 100 batches
        mirror_idx = random.randint(0, len(dim_mirrors) - 1)
        mirror = dim_mirrors[mirror_idx]
        
        batch_date = end_date - timedelta(days=random.randint(0, 4), hours=random.randint(0, 23))
        num_tables_in_batch = random.randint(10, 50)
        
        # 90% success rate
        is_success = random.random() < 0.9
        
        fact_batch_executions.append({
            "batch_id": f"batch-{batch_idx:03d}",
            "mirror_id": mirror["mirror_id"],
            "workspace_id": workspace_id,
            "batch_name": f"Batch_{batch_idx:03d}",
            "start_time": batch_date.isoformat() + "Z",
            "end_time": (batch_date + timedelta(minutes=random.randint(5, 60))).isoformat() + "Z",
            "status": "SUCCEEDED" if is_success else "FAILED",
            "tables_processed": num_tables_in_batch,
            "tables_failed": 0 if is_success else random.randint(1, 5),
            "rows_processed": int(random.uniform(1000000, 50000000)) if is_success else random.randint(100000, 1000000),
            "bytes_processed": int(random.uniform(10000000, 500000000)),
            "timestamp": batch_date.isoformat() + "Z"
        })
    
    # ========== SAVE ALL DATA ==========
    
    def save_json(data: List[Dict], filename: str):
        path = OUTPUT_DIR / filename
        with open(path, 'w') as f:
            json.dump(data, f, indent=2)
        print(f"✅ Saved {filename}: {len(data)} records")
    
    save_json(dim_workspaces, "dim_workspaces.json")
    save_json(dim_mirrors, "dim_mirrors.json")
    save_json(dim_tables, "dim_tables.json")
    save_json(dim_errors, "dim_errors.json")
    save_json(dim_dates, "dim_dates.json")
    save_json(fact_replication_status, "fact_replication_status.json")
    save_json(fact_error_events, "fact_error_events.json")
    save_json(fact_batch_executions, "fact_batch_executions.json")
    
    # Save metadata
    metadata = {
        "generation_timestamp": datetime.utcnow().isoformat() + "Z",
        "data_version": "2.0",
        "random_seed": RANDOM_SEED,
        "row_counts": {
            "dim_workspaces": len(dim_workspaces),
            "dim_mirrors": len(dim_mirrors),
            "dim_tables": len(dim_tables),
            "dim_errors": len(dim_errors),
            "dim_dates": len(dim_dates),
            "fact_replication_status": len(fact_replication_status),
            "fact_error_events": len(fact_error_events),
            "fact_batch_executions": len(fact_batch_executions),
        },
        "parameters": {
            "workspaces": 1,
            "mirrored_databases": num_databases,
            "tables_per_database": num_tables_per_db,
            "total_tables": total_tables,
            "historical_days": 5,
        }
    }
    
    with open(OUTPUT_DIR / "metadata.json", 'w') as f:
        json.dump(metadata, f, indent=2)
    
    print("\n" + "="*60)
    print("SYNTHETIC DATA GENERATION COMPLETE")
    print("="*60)
    print(f"✅ Workspaces: 1")
    print(f"✅ Mirrored Databases: {num_databases}")
    print(f"✅ Tables: {total_tables}")
    print(f"✅ Replication Status Records: {len(fact_replication_status)}")
    print(f"✅ Error Events: {len(fact_error_events)}")
    print(f"✅ Batch Executions: {len(fact_batch_executions)}")
    print(f"✅ Total Fact Records: {len(fact_replication_status) + len(fact_error_events) + len(fact_batch_executions)}")
    print("="*60)
    print("✅ All data 100% synthetic - no real company data")
    print("="*60)

if __name__ == "__main__":
    generate_data()
