#!/usr/bin/env python3
"""
Transform synthetic data from demo format to dashboard format.
Converts raw dimensional/fact tables into the format expected by the dashboard.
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
        print(f"⚠️  Warning: {filename} not found")
        return []
    with open(path, 'r') as f:
        return json.load(f)

def transform():
    """Transform data into dashboard format."""
    
    # Load all dimension and fact tables
    workspaces = load_json("dim_workspaces.json")
    mirrors = load_json("dim_mirrors.json")
    tables = load_json("dim_tables.json")
    errors_dim = load_json("dim_errors.json")
    replication_status = load_json("fact_replication_status.json")
    error_events = load_json("fact_error_events.json")
    batch_executions = load_json("fact_batch_executions.json")
    
    if not workspaces:
        print("❌ Error: No dimension data found")
        return
    
    # Build lookup maps
    workspace_map = {w["workspace_id"]: w for w in workspaces}
    mirror_map = {m["mirror_id"]: m for m in mirrors}
    table_map = {t["table_id"]: t for t in tables}
    error_dim_map = {e["error_id"]: e for e in errors_dim}
    
    # ===== Transform Replication Current Status =====
    # Latest snapshot per table (marked as is_latest)
    replication_current = []
    
    for record in replication_status:
        if record.get("is_latest"):
            mirror = mirror_map.get(record["mirror_id"], {})
            table = table_map.get(record["table_id"], {})
            workspace = workspace_map.get(record["workspace_id"], {})
            
            replication_current.append({
                "MirroredDatabaseId": record["mirror_id"],
                "MirroredDatabaseName": mirror.get("mirror_name", "Unknown"),
                "SourceDatabase": mirror.get("source_database", ""),
                "WorkspaceId": record["workspace_id"],
                "SchemaName": table.get("schema_name", "dbo"),
                "TableName": table.get("table_name", "Unknown"),
                "TableId": record["table_id"],
                "ReplicationStatus": record["status"],
                "ReplicationLatency": record.get("replication_lag", 0),
                "LastSyncTime": record.get("last_sync_time", ""),
                "RowCount": record.get("row_count", 0),
                "ByteCount": record.get("byte_count", 0),
                "FreshnessMins": record.get("freshness_minutes", 0),
                "IsHealthy": record["status"] == "RUNNING",
                "SnapshotTime": record.get("timestamp", ""),
                "ExtractedTime": datetime.utcnow().isoformat() + "Z"
            })
    
    # ===== Transform Replication History =====
    # All historical snapshots
    replication_history = []
    
    for record in replication_status:
        mirror = mirror_map.get(record["mirror_id"], {})
        table = table_map.get(record["table_id"], {})
        workspace = workspace_map.get(record["workspace_id"], {})
        
        replication_history.append({
            "MirroredDatabaseId": record["mirror_id"],
            "MirroredDatabaseName": mirror.get("mirror_name", "Unknown"),
            "SourceDatabase": mirror.get("source_database", ""),
            "WorkspaceId": record["workspace_id"],
            "SchemaName": table.get("schema_name", "dbo"),
            "TableName": table.get("table_name", "Unknown"),
            "TableId": record["table_id"],
            "ReplicationStatus": record["status"],
            "ReplicationLatency": record.get("replication_lag", 0),
            "LastSyncTime": record.get("last_sync_time", ""),
            "RowCount": record.get("row_count", 0),
            "ByteCount": record.get("byte_count", 0),
            "FreshnessMins": record.get("freshness_minutes", 0),
            "IsHealthy": record["status"] == "RUNNING",
            "SnapshotTime": record.get("timestamp", ""),
            "ExtractedTime": datetime.utcnow().isoformat() + "Z"
        })
    
    # ===== Transform Error Log =====
    replication_error_log = []
    
    for event in error_events:
        mirror = mirror_map.get(event["mirror_id"], {})
        table = table_map.get(event.get("table_id", ""), {})
        error_info = error_dim_map.get(event["error_id"], {})
        
        replication_error_log.append({
            "EventId": event["event_id"],
            "MirroredDatabaseId": event["mirror_id"],
            "MirroredDatabaseName": mirror.get("mirror_name", "Unknown"),
            "WorkspaceId": event["workspace_id"],
            "TableName": table.get("table_name", "Unknown"),
            "TableId": event.get("table_id", ""),
            "SchemaName": table.get("schema_name", "dbo"),
            "ErrorCode": event["error_code"],
            "ErrorId": event["error_id"],
            "ErrorCategory": error_info.get("error_name", "Unknown"),
            "ErrorSeverity": error_info.get("severity", "MEDIUM"),
            "ErrorMessage": event.get("error_message", ""),
            "OccurrenceTime": event["occurrence_time"],
            "IsResolved": event.get("is_resolved", False),
            "ResolutionTime": event.get("resolution_time"),
            "RemediationCategory": error_info.get("remediation_category", "MANUAL_REVIEW"),
            "BatchId": event.get("batch_id", ""),
            "ExtractedTime": datetime.utcnow().isoformat() + "Z"
        })
    
    # ===== Staging Replication Status (batch data) =====
    stg_replication_status = []
    
    for batch in batch_executions:
        mirror = mirror_map.get(batch["mirror_id"], {})
        
        stg_replication_status.append({
            "BatchId": batch["batch_id"],
            "MirroredDatabaseId": batch["mirror_id"],
            "MirroredDatabaseName": mirror.get("mirror_name", "Unknown"),
            "SourceDatabase": mirror.get("source_database", ""),
            "WorkspaceId": batch["workspace_id"],
            "BatchName": batch["batch_name"],
            "StartTime": batch["start_time"],
            "EndTime": batch["end_time"],
            "Status": batch["status"],
            "TablesProcessed": batch["tables_processed"],
            "TablesFailed": batch["tables_failed"],
            "RowsProcessed": batch["rows_processed"],
            "BytesProcessed": batch["bytes_processed"],
            "Duration": calculate_duration(batch["start_time"], batch["end_time"]),
            "ExtractedTime": datetime.utcnow().isoformat() + "Z"
        })
    
    # ===== Mirror Configuration =====
    mirroring_monitor_config = []
    
    for mirror in mirrors:
        mirroring_monitor_config.append({
            "MirroredDatabaseId": mirror["mirror_id"],
            "MirroredDatabaseName": mirror["mirror_name"],
            "WorkspaceId": mirror["workspace_id"],
            "SourceServer": mirror["source_server"],
            "SourceDatabase": mirror["source_database"],
            "SourceType": mirror["source_type"],
            "TargetWorkspace": mirror["target_workspace"],
            "Status": mirror["status"],
            "IsActive": mirror["is_active"],
            "CreatedAt": mirror["created_at"],
            "LastModifiedAt": mirror["last_modified_at"]
        })
    
    # ===== Server Connection =====
    replication_server_connection = []
    
    for mirror in mirrors:
        replication_server_connection.append({
            "ServerId": f"server-{mirror['mirror_id']}",
            "ServerName": mirror["source_server"],
            "ServerType": mirror["source_type"],
            "DatabaseName": mirror["source_database"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "IsConnected": True,
            "ConnectionString": f"{mirror['source_type']}://{mirror['source_server']}/{mirror['source_database']}"
        })
    
    # ===== Fix Server =====
    replication_fix_server = []
    
    for error in error_events:
        mirror = mirror_map.get(error["mirror_id"], {})
        error_info = error_dim_map.get(error["error_id"], {})
        
        replication_fix_server.append({
            "FixId": f"fix-{error['event_id']}",
            "EventId": error["event_id"],
            "MirroredDatabaseId": error["mirror_id"],
            "ErrorCode": error["error_code"],
            "RemediationSQL": generate_remediation_sql(error["error_code"], mirror.get("mirror_name", "")),
            "Status": "RESOLVED" if error.get("is_resolved") else "OPEN",
            "AppliedAt": error.get("resolution_time"),
            "RemediationCategory": error_info.get("remediation_category", "MANUAL_REVIEW")
        })
    
    # ===== Snapshot Metadata =====
    snapshot_metadata = {
        "extraction_timestamp": datetime.utcnow().isoformat() + "Z",
        "data_version": "2.0",
        "row_counts": {
            "current": len(replication_current),
            "history": len(replication_history),
            "errors": len(replication_error_log),
            "staging": len(stg_replication_status),
            "config": len(mirroring_monitor_config),
            "servers": len(replication_server_connection),
            "fixes": len(replication_fix_server)
        },
        "warehouse_time": "2026-12-22T08:40:00Z",
        "is_latest_complete": True
    }
    
    # Save all files
    def save_json(data: Any, filename: str):
        path = OUTPUT_DIR / filename
        with open(path, 'w') as f:
            json.dump(data, f, indent=2)
        count = len(data) if isinstance(data, list) else "metadata"
        print(f"✅ {filename}: {count} records")
    
    print("\n" + "="*60)
    print("TRANSFORMING SYNTHETIC DATA FOR DASHBOARD")
    print("="*60 + "\n")
    
    save_json(replication_current, "replication_current.json")
    save_json(replication_history, "replication_history.json")
    save_json(replication_error_log, "replication_error_log.json")
    save_json(stg_replication_status, "stg_replication_status.json")
    save_json(mirroring_monitor_config, "mirroring_monitor_config.json")
    save_json(replication_server_connection, "replication_server_connection.json")
    save_json(replication_fix_server, "replication_fix_server.json")
    save_json(snapshot_metadata, "snapshot-metadata.json")
    
    print("\n" + "="*60)
    print("✅ TRANSFORMATION COMPLETE")
    print("="*60)
    print(f"Current Status Records: {len(replication_current)}")
    print(f"Historical Records: {len(replication_history)}")
    print(f"Error Events: {len(replication_error_log)}")
    print(f"Batch Executions: {len(stg_replication_status)}")
    print("="*60)
    print("✅ All data transformed - 100% synthetic only")
    print("="*60)

def calculate_duration(start: str, end: str) -> int:
    """Calculate duration in minutes."""
    from datetime import datetime as dt
    start_dt = dt.fromisoformat(start.replace("Z", "+00:00"))
    end_dt = dt.fromisoformat(end.replace("Z", "+00:00"))
    return int((end_dt - start_dt).total_seconds() / 60)

def generate_remediation_sql(error_code: str, database_name: str) -> str:
    """Generate sample remediation SQL based on error type."""
    
    sqls = {
        "G07": f"EXECUTE sp_cdc_disable_table @source_schema = 'dbo', @source_name = 'YourTable', @capture_instance = NULL; -- Enable CDC for {database_name}",
        "CONSTRAINT_VIOLATION": f"ALTER TABLE dbo.YourTable DROP CONSTRAINT PK_YourTable; -- Review constraint in {database_name}",
        "CONNECTIVITY_ERROR": f"-- Verify connection string for {database_name}",
        "TIMEOUT": f"EXEC sp_configure 'remote query timeout', 600; RECONFIGURE; -- Increase timeout for {database_name}",
        "DATA_TYPE_MISMATCH": f"ALTER TABLE dbo.YourTable ALTER COLUMN YourColumn NVARCHAR(MAX); -- Adjust data type in {database_name}",
    }
    
    return sqls.get(error_code, f"-- Manual review required for {error_code} in {database_name}")

if __name__ == "__main__":
    transform()
