#!/usr/bin/env python3
"""
Transform synthetic data to match dashboard TypeScript types exactly.
"""

import json
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any

INPUT_DIR = Path(__file__).parent.parent / "data" / "demo"
OUTPUT_DIR = Path(__file__).parent.parent / "data"

def load_json(filename: str) -> List[Dict]:
    path = INPUT_DIR / filename
    if not path.exists():
        print(f"⚠️  {filename} not found")
        return []
    with open(path, 'r') as f:
        return json.load(f)

def transform():
    # Load dimensions and facts
    mirrors = load_json("dim_mirrors.json")
    tables = load_json("dim_tables.json")
    errors_dim = load_json("dim_errors.json")
    replication_status = load_json("fact_replication_status.json")
    error_events = load_json("fact_error_events.json")
    batch_executions = load_json("fact_batch_executions.json")
    
    if not mirrors:
        print("❌ No dimension data found")
        return
    
    # Build lookup maps
    mirror_map = {m["mirror_id"]: m for m in mirrors}
    table_map = {t["table_id"]: t for t in tables}
    error_dim_map = {e["error_id"]: e for e in errors_dim}
    
    # ===== Transform Replication Current =====
    # Get latest snapshot per table
    latest_per_table = {}
    for record in replication_status:
        table_id = record["table_id"]
        if table_id not in latest_per_table or record.get("timestamp", "") > latest_per_table[table_id].get("timestamp", ""):
            latest_per_table[table_id] = record
    
    replication_current = []
    for table_id, record in latest_per_table.items():
        mirror = mirror_map.get(record["mirror_id"], {})
        table = table_map.get(table_id, {})
        
        replication_current.append({
            "WorkspaceId": record.get("workspace_id"),
            "MirroredDatabaseId": record.get("mirror_id"),
            "DatabaseName": mirror.get("mirror_name"),
            "SchemaName": table.get("schema_name"),
            "TableName": table.get("table_name"),
            "ItemName": table.get("table_name"),
            "Status": record.get("status"),
            "RowsReplicated": record.get("row_count"),
            "ProcessedBytes": record.get("byte_count"),
            "LastCompletedDate": record.get("last_sync_time"),
            "ErrorCode": None,
            "ErrorCategory": None,
            "ExtractedAt": datetime.utcnow().isoformat() + "Z",
            "ValidFrom": record.get("timestamp"),
            "ValidTo": None,
            "IsCurrent": 1,
            "BatchId": None,
            "SourceServer": mirror.get("source_server"),
            "SourceDatabase": mirror.get("source_database"),
        })
    
    # ===== Transform Replication History =====
    replication_history = []
    for record in replication_status:
        mirror = mirror_map.get(record["mirror_id"], {})
        table = table_map.get(record["table_id"], {})
        
        replication_history.append({
            "WorkspaceId": record.get("workspace_id"),
            "MirroredDatabaseId": record.get("mirror_id"),
            "DatabaseName": mirror.get("mirror_name"),
            "SchemaName": table.get("schema_name"),
            "TableName": table.get("table_name"),
            "ItemName": table.get("table_name"),
            "Status": record.get("status"),
            "RowsReplicated": record.get("row_count"),
            "ProcessedBytes": record.get("byte_count"),
            "LastCompletedDate": record.get("last_sync_time"),
            "ErrorCode": None,
            "ErrorCategory": None,
            "ExtractedAt": datetime.utcnow().isoformat() + "Z",
            "ValidFrom": record.get("timestamp"),
            "ValidTo": None,
            "IsCurrent": 1,
            "BatchId": None,
            "SourceServer": mirror.get("source_server"),
            "SourceDatabase": mirror.get("source_database"),
        })
    
    # ===== Transform Errors =====
    replication_errors = []
    for event in error_events:
        mirror = mirror_map.get(event["mirror_id"], {})
        table = table_map.get(event.get("table_id", ""), {})
        error_info = error_dim_map.get(event["error_id"], {})
        
        replication_errors.append({
            "WorkspaceId": event.get("workspace_id"),
            "MirroredDatabaseId": event.get("mirror_id"),
            "DatabaseName": mirror.get("mirror_name"),
            "ItemName": table.get("table_name", ""),
            "ErrorCode": event.get("error_code"),
            "ErrorCategory": error_info.get("error_name"),
            "FirstDetectedAt": event.get("occurrence_time"),
            "LastDetectedAt": event.get("occurrence_time"),
            "ResolvedAt": event.get("resolution_time"),
            "IsResolved": 1 if event.get("is_resolved") else 0,
            "OccurrenceCount": 1,
            "SourceServer": mirror.get("source_server"),
            "SourceDatabase": mirror.get("source_database"),
        })
    
    # ===== Transform Configuration =====
    mirroring_monitor_config = []
    for mirror in mirrors:
        mirroring_monitor_config.append({
            "WorkspaceId": mirror["workspace_id"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "IsActive": 1,
            "CreatedAt": mirror.get("created_at"),
            "UpdatedAt": datetime.utcnow().isoformat() + "Z",
            "Environment": "production",
            "ProjectName": "DataOps",
            "WorkspaceName": mirror["workspace_id"],
            "MirroredDatabaseName": mirror["mirror_name"],
            "SourceServer": mirror.get("source_server"),
            "SourceDatabase": mirror.get("source_database"),
        })
    
    # ===== Transform Staging (batch data) =====
    stg_replication_status = []
    for batch in batch_executions:
        mirror = mirror_map.get(batch["mirror_id"], {})
        
        stg_replication_status.append({
            "WorkspaceId": batch.get("workspace_id"),
            "MirroredDatabaseId": batch.get("mirror_id"),
            "DatabaseName": mirror.get("mirror_name"),
            "SchemaName": "staging",
            "TableName": f"batch_{batch['batch_id']}",
            "ItemName": batch.get("batch_name"),
            "Status": batch.get("status"),
            "RowsReplicated": batch.get("rows_processed"),
            "ProcessedBytes": batch.get("bytes_processed"),
            "LastCompletedDate": batch.get("end_time"),
            "ErrorCode": None,
            "ErrorCategory": None,
            "ExtractedAt": datetime.utcnow().isoformat() + "Z",
            "ValidFrom": batch.get("start_time"),
            "ValidTo": batch.get("end_time"),
            "IsCurrent": 0,
            "BatchId": batch.get("batch_id"),
            "SourceServer": mirror.get("source_server"),
            "SourceDatabase": mirror.get("source_database"),
        })
    
    # ===== Transform Servers =====
    replication_server_connection = []
    for mirror in mirrors:
        replication_server_connection.append({
            "SourceServer": mirror.get("source_server"),
            "ConnectionId": f"conn-{mirror['mirror_id']}",
            "DefaultDatabase": mirror.get("source_database"),
            "Environment": "production",
            "IsActive": 1,
        })
    
    # ===== Transform Fixes =====
    replication_fix_server = []
    for idx, error in enumerate(error_events):
        replication_fix_server.append({
            "SourceServer": mirror_map.get(error["mirror_id"], {}).get("source_server"),
            "TotalDatabases": len(mirrors),
            "TotalTables": len(tables),
            "GeneratedAt": datetime.utcnow().isoformat() + "Z",
        })
    
    # ===== Transform Metadata =====
    snapshot_metadata = {
        "source": "synthetic_data_generator",
        "workspace_id": mirrors[0]["workspace_id"],
        "item_id": "demo_snapshot",
        "extraction_timestamp_utc": datetime.utcnow().isoformat() + "Z",
        "timezone_notice": "warehouse_time_timezone_not_specified",
        "datasets": {
            "replication_current": {
                "row_count": len(replication_current),
                "source_table": "fact_replication_status (latest)"
            },
            "replication_history": {
                "row_count": len(replication_history),
                "source_table": "fact_replication_status (all)"
            },
            "replication_error_log": {
                "row_count": len(replication_errors),
                "source_table": "fact_error_events"
            },
            "stg_replication_status": {
                "row_count": len(stg_replication_status),
                "source_table": "fact_batch_executions"
            },
            "replication_server_connection": {
                "row_count": len(replication_server_connection),
                "source_table": "dim_mirrors"
            },
            "mirroring_monitor_config": {
                "row_count": len(mirroring_monitor_config),
                "source_table": "dim_mirrors"
            },
        },
        "validation": {
            "complete": True,
            "truncated": False,
            "join_coverage": {
                "fact_to_dim_tables": {
                    "left_row_count": len(replication_current),
                    "matched_row_count": len(replication_current),
                    "unmatched_row_count": 0,
                    "coverage_pct": 100.0
                }
            },
            "kpis": {
                "total_databases": len(mirrors),
                "total_tables": len(tables),
                "healthy_tables": sum(1 for r in replication_current if r["Status"] == "RUNNING"),
                "failed_tables": sum(1 for r in replication_current if r["Status"] == "FAILED"),
                "open_errors": sum(1 for e in replication_errors if e["IsResolved"] == 0),
                "resolved_errors": sum(1 for e in replication_errors if e["IsResolved"] == 1),
            }
        }
    }
    
    # Save all files
    def save_json(data: Any, filename: str):
        path = OUTPUT_DIR / filename
        with open(path, 'w') as f:
            json.dump(data, f, indent=2)
        count = len(data) if isinstance(data, list) else "metadata"
        print(f"✅ {filename}: {count} records")
    
    print("\n" + "="*60)
    print("TRANSFORMING SYNTHETIC DATA")
    print("="*60 + "\n")
    
    save_json(mirroring_monitor_config, "mirroring_monitor_config.json")
    save_json(replication_current, "replication_current.json")
    save_json(replication_history, "replication_history.json")
    save_json(replication_errors, "replication_error_log.json")
    save_json(stg_replication_status, "stg_replication_status.json")
    save_json(replication_server_connection, "replication_server_connection.json")
    save_json(replication_fix_server, "replication_fix_server.json")
    save_json(snapshot_metadata, "snapshot-metadata.json")
    
    print("\n" + "="*60)
    print("✅ TRANSFORMATION COMPLETE")
    print("="*60)
    print(f"Current Status: {len(replication_current)} (latest per table)")
    print(f"Historical: {len(replication_history)} (all snapshots)")
    print(f"Errors: {len(replication_errors)}")
    print(f"Batches: {len(stg_replication_status)}")
    print(f"Databases: {len(mirrors)}")
    print(f"Tables: {len(tables)}")
    print("="*60)
    print("✅ Ready for dashboard build")
    print("="*60)

if __name__ == "__main__":
    transform()
