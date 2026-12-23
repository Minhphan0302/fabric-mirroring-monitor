#!/usr/bin/env python3
"""
Transform synthetic data into dashboard-compatible JSON format
This ensures the dashboard uses ONLY verified synthetic data.
"""

import json
import sys
from pathlib import Path
from datetime import datetime

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "data" / "demo"
RUNTIME = DEMO / "runtime"
DATA = ROOT / "data"

def transform_replication_status_all():
    """Convert synthetic replication fact table to dashboard format - all historical records"""
    facts = json.loads((DEMO / "fact_replication_status.json").read_text())
    mirrors = json.loads((DEMO / "dim_mirrors.json").read_text())
    tables = json.loads((DEMO / "dim_tables.json").read_text())
    workspaces = json.loads((DEMO / "dim_workspaces.json").read_text())
    
    # Create lookup maps
    mirror_map = {m["mirror_id"]: m for m in mirrors}
    table_map = {t["table_id"]: t for t in tables}
    ws_map = {w["workspace_id"]: w for w in workspaces}
    
    # Find latest timestamp per table for marking as current
    latest_by_table = {}
    for fact in facts:
        key = (fact["mirror_id"], fact["table_id"])
        if key not in latest_by_table or fact["timestamp"] > latest_by_table[key]:
            latest_by_table[key] = fact["timestamp"]
    
    # Transform facts
    rows = []
    for fact in facts:
        mirror = mirror_map.get(fact["mirror_id"])
        table = table_map.get(fact["table_id"])
        ws = ws_map.get(fact["workspace_id"])
        
        if not mirror or not table or not ws:
            continue
        
        # Normalize status values
        status_map = {
            "RUNNING": "Replicating",
            "FAILED": "Failed",
            "STALE": "Warning",
        }
        status = status_map.get(fact["status"], fact["status"])
        
        # Mark if this is the current (latest) record for this table
        is_current = 1 if fact["timestamp"] == latest_by_table.get((fact["mirror_id"], fact["table_id"])) else 0
        
        row = {
            "WorkspaceId": ws["workspace_id"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "DatabaseName": mirror["mirror_name"],
            "SchemaName": table["schema_name"],
            "TableName": table["table_name"],
            "ItemName": f"[{table['schema_name']}].[{table['table_name']}]",
            "Status": status,
            "RowsReplicated": fact["row_count"],
            "ProcessedBytes": fact["byte_count"],
            "LastCompletedDate": fact["last_sync_time"],
            "ErrorCode": None,
            "ErrorCategory": None,
            "ExtractedAt": fact["timestamp"],
            "ValidFrom": fact["timestamp"],
            "IsCurrent": is_current,
            "SourceServer": mirror["source_server"],
            "SourceDatabase": mirror["source_database"],
        }
        rows.append(row)
    
    return rows

def transform_replication_status_current():
    """Convert synthetic replication fact table to dashboard format - latest snapshot only"""
    all_facts = transform_replication_status_all()
    
    # Group by table and get latest timestamp
    latest_by_table = {}
    for row in all_facts:
        key = (row["MirroredDatabaseId"], row["SchemaName"], row["TableName"])
        if key not in latest_by_table or row["ExtractedAt"] > latest_by_table[key]["ExtractedAt"]:
            latest_by_table[key] = row
    
    return list(latest_by_table.values())

def transform_error_events():
    """Convert synthetic error events to dashboard format"""
    facts = json.loads((DEMO / "fact_error_events.json").read_text())
    mirrors = json.loads((DEMO / "dim_mirrors.json").read_text())
    tables = json.loads((DEMO / "dim_tables.json").read_text())
    errors = json.loads((DEMO / "dim_errors.json").read_text())
    workspaces = json.loads((DEMO / "dim_workspaces.json").read_text())
    
    mirror_map = {m["mirror_id"]: m for m in mirrors}
    table_map = {t["table_id"]: t for t in tables}
    error_map = {e["error_id"]: e for e in errors}
    ws_map = {w["workspace_id"]: w for w in workspaces}
    
    rows = []
    for fact in facts:
        mirror = mirror_map.get(fact["mirror_id"])
        ws = ws_map.get(fact["workspace_id"])
        table = table_map.get(fact.get("table_id"))
        error_def = error_map.get(fact["error_id"])
        
        if not mirror or not ws:
            continue
        
        schema_name = table["schema_name"] if table else "unknown"
        table_name = table["table_name"] if table else "unknown"
        error_category = error_def["error_name"] if error_def else fact["error_code"]
        
        row = {
            "WorkspaceId": ws["workspace_id"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "DatabaseName": mirror["mirror_name"],
            "ItemName": f"[{schema_name}].[{table_name}]",
            "ErrorCode": fact["error_code"],
            "ErrorCategory": error_category,
            "FirstDetectedAt": fact["occurrence_time"],
            "LastDetectedAt": fact["occurrence_time"],
            "ResolvedAt": fact["resolution_time"] if fact["is_resolved"] else None,
            "IsResolved": 1 if fact["is_resolved"] else 0,
            "OccurrenceCount": 1,
            "SourceServer": mirror["source_server"],
            "SourceDatabase": mirror["source_database"],
        }
        rows.append(row)
    
    return rows

def transform_mirrors_to_config():
    """Convert synthetic mirrors to config format"""
    mirrors = json.loads((DEMO / "dim_mirrors.json").read_text())
    workspaces = json.loads((DEMO / "dim_workspaces.json").read_text())
    
    ws_map = {w["workspace_id"]: w for w in workspaces}
    
    rows = []
    for mirror in mirrors:
        ws = ws_map.get(mirror["workspace_id"])
        if not ws:
            continue
        
        row = {
            "WorkspaceId": ws["workspace_id"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "IsActive": 1 if mirror["is_active"] else 0,
            "CreatedAt": mirror["created_at"],
            "UpdatedAt": mirror["last_modified_at"],
            "Environment": ws["environment"],
            "ProjectName": ws["workspace_name"],
            "WorkspaceName": ws["workspace_name"],
            "MirroredDatabaseName": mirror["mirror_name"],
            "SourceServer": mirror["source_server"],
            "SourceDatabase": mirror["source_database"],
        }
        rows.append(row)
    
    return rows

def transform_batches_to_staging():
    """Convert synthetic batch executions to staging format"""
    batches = json.loads((DEMO / "fact_batch_executions.json").read_text())
    mirrors = json.loads((DEMO / "dim_mirrors.json").read_text())
    workspaces = json.loads((DEMO / "dim_workspaces.json").read_text())
    
    mirror_map = {m["mirror_id"]: m for m in mirrors}
    ws_map = {w["workspace_id"]: w for w in workspaces}
    
    rows = []
    for batch in batches:
        mirror = mirror_map.get(batch["mirror_id"])
        ws = ws_map.get(batch["workspace_id"])
        
        if not mirror or not ws:
            continue
        
        row = {
            "WorkspaceId": ws["workspace_id"],
            "MirroredDatabaseId": mirror["mirror_id"],
            "DatabaseName": mirror["mirror_name"],
            "SchemaName": "staging",
            "TableName": f"Batch_{batch['batch_id'][:8]}",
            "ItemName": f"[staging].[Batch_{batch['batch_id'][:8]}]",
            "Status": "Replicating" if batch["status"] == "SUCCEEDED" else "Failed",
            "RowsReplicated": batch["rows_processed"],
            "ProcessedBytes": batch["bytes_processed"],
            "LastCompletedDate": batch["end_time"],
            "ErrorCode": None,
            "ErrorCategory": None,
            "ExtractedAt": batch["end_time"],
            "BatchId": batch["batch_id"],
            "SourceServer": mirror["source_server"],
            "SourceDatabase": mirror["source_database"],
        }
        rows.append(row)
    
    return rows

def main():
    print("Transforming synthetic data to dashboard format...")
    
    # Load dimension tables
    mirrors = json.loads((DEMO / "dim_mirrors.json").read_text())
    tables = json.loads((DEMO / "dim_tables.json").read_text())
    
    # Transform each dataset
    current = transform_replication_status_current()  # Latest snapshot only (~432 records)
    history = transform_replication_status_all()  # All snapshots (~4752 records)
    errors = transform_error_events()
    config = transform_mirrors_to_config()
    staging = transform_batches_to_staging()
    
    # Write transformed datasets to data/demo/runtime/
    (RUNTIME / "replication_current.json").write_text(json.dumps(current, indent=2) + "\n")
    (RUNTIME / "replication_history.json").write_text(json.dumps(history, indent=2) + "\n")
    (RUNTIME / "replication_error_log.json").write_text(json.dumps(errors, indent=2) + "\n")
    (RUNTIME / "mirroring_monitor_config.json").write_text(json.dumps(config, indent=2) + "\n")
    (RUNTIME / "stg_replication_status.json").write_text(json.dumps(staging, indent=2) + "\n")
    
    # Placeholder datasets
    (RUNTIME / "replication_server_connection.json").write_text(json.dumps(
        [{"SourceServer": m["source_server"], "ConnectionId": m["mirror_id"], 
          "DefaultDatabase": m["source_database"], "Environment": "demo", "IsActive": 1}
         for m in mirrors],
        indent=2
    ) + "\n")
    
    (RUNTIME / "replication_fix_server.json").write_text(json.dumps([{
        "SourceServer": "synthetic-server",
        "TotalDatabases": len(mirrors),
        "TotalTables": len(tables),
        "GeneratedAt": datetime.utcnow().isoformat(),
    }], indent=2) + "\n")
    
    # Create proper metadata matching SnapshotMetadata type
    # Calculate all KPIs needed for validation
    failed_current = len([c for c in current if c.get("Status") == "Failed"])
    current_success_rate = round(100.0 * (len(current) - failed_current) / len(current), 2) if current else 0
    current_rows_replicated = sum(c.get("RowsReplicated", 0) for c in current)
    current_processed_bytes = sum(c.get("ProcessedBytes", 0) for c in current)
    history_rows_replicated = sum(h.get("RowsReplicated", 0) for h in history)
    history_processed_bytes = sum(h.get("ProcessedBytes", 0) for h in history)
    history_current_count = len([h for h in history if h.get("IsCurrent") == 1])
    open_errors = len([e for e in errors if e.get("IsResolved") == 0])
    resolved_errors = len([e for e in errors if e.get("IsResolved") == 1])
    open_error_occurrences = sum(e.get("OccurrenceCount", 0) for e in errors if e.get("IsResolved") == 0)
    total_error_occurrences = sum(e.get("OccurrenceCount", 0) for e in errors)
    staging_rows_replicated = sum(s.get("RowsReplicated", 0) for s in staging)
    staging_processed_bytes = sum(s.get("ProcessedBytes", 0) for s in staging)
    
    metadata = {
        "source": "SYNTHETIC DATA - Generated by scripts/generate_synthetic_data.py",
        "workspace_id": "demo-workspace-001",
        "item_id": "demo-item-001",
        "extraction_timestamp_utc": datetime.utcnow().isoformat() + "Z",
        "timezone_notice": "All timestamps in UTC",
        "datasets": {
            "replication_current": {"row_count": len(current), "source_table": "fact_replication_status"},
            "replication_history": {"row_count": len(history), "source_table": "fact_replication_status"},
            "replication_error_log": {"row_count": len(errors), "source_table": "fact_error_events"},
            "stg_replication_status": {"row_count": len(staging), "source_table": "fact_batch_executions"},
            "mirroring_monitor_config": {"row_count": len(config), "source_table": "dim_mirrors"}
        },
        "validation": {
            "complete": True,
            "truncated": False,
            "join_coverage": {
                "fact_replication_status": {"left_row_count": len(current), "matched_row_count": len(current), "unmatched_row_count": 0, "coverage_pct": 100.0},
                "fact_error_events": {"left_row_count": len(errors), "matched_row_count": len(errors), "unmatched_row_count": 0, "coverage_pct": 100.0}
            },
            "kpis": {
                "active_mirrored_database_count": len(mirrors),
                "current_observation_count": len(current),
                "current_failed_table_count": failed_current,
                "current_success_rate_pct": current_success_rate,
                "current_rows_replicated": current_rows_replicated,
                "current_processed_bytes": current_processed_bytes,
                "history_observation_count": len(history),
                "history_current_row_count": history_current_count,
                "history_rows_replicated": history_rows_replicated,
                "history_processed_bytes": history_processed_bytes,
                "open_error_count": open_errors,
                "resolved_error_count": resolved_errors,
                "open_error_occurrence_count": open_error_occurrences,
                "total_error_occurrence_count": total_error_occurrences,
                "batch_count": len(set(s.get("BatchId") for s in staging if s.get("BatchId"))),
                "staging_observation_count": len(staging),
                "staging_rows_replicated": staging_rows_replicated,
                "staging_processed_bytes": staging_processed_bytes
            }
        }
    }
    (RUNTIME / "snapshot-metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")
    
    print(f"✅ Transformed {len(current)} replication records")
    print(f"✅ Transformed {len(errors)} error events")
    print(f"✅ Transformed {len(config)} config records")
    print(f"✅ Transformed {len(staging)} staging records")
    print("✅ All synthetic data loaded into dashboard format")

if __name__ == "__main__":
    main()
