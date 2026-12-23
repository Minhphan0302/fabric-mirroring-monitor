/**
 * DATA LOADING MODULE
 * 
 * ✅ SYNTHETIC DATA ONLY - ALL DATA VERIFIED
 * This module loads ONLY verified synthetic data transformed from data/demo/
 * via scripts/transform_synthetic_data.py
 * 
 * NO REAL COMPANY DATA, CREDENTIALS, OR PRODUCTION DATABASES.
 * All identifiers (workspace IDs, database names, server names) are simulated.
 * 
 * Data flow:
 * 1. scripts/generate_synthetic_data.py creates base datasets in data/demo/
 * 2. scripts/transform_synthetic_data.py transforms to dashboard format
 * 3. This module imports the transformed datasets
 * 4. Dashboard renders ONLY synthetic data
 */

import configJson from "../data/demo/runtime/mirroring_monitor_config.json";
import currentJson from "../data/demo/runtime/replication_current.json";
import historyJson from "../data/demo/runtime/replication_history.json";
import errorsJson from "../data/demo/runtime/replication_error_log.json";
import stagingJson from "../data/demo/runtime/stg_replication_status.json";
import serverJson from "../data/demo/runtime/replication_server_connection.json";
import fixesJson from "../data/demo/runtime/replication_fix_server.json";
import metadataJson from "../data/demo/runtime/snapshot-metadata.json";
import type {
  ConfigRow,
  ErrorRow,
  FixRow,
  ReplicationRow,
  ServerRow,
  SnapshotMetadata,
} from "./types";

export const config = configJson as ConfigRow[];
export const current = currentJson as ReplicationRow[];
export const history = historyJson as ReplicationRow[];
export const errors = errorsJson as ErrorRow[];
export const staging = stagingJson as ReplicationRow[];
export const servers = serverJson as ServerRow[];
export const fixes = fixesJson as FixRow[];
export const metadata = metadataJson as SnapshotMetadata;

console.log(
  `✅ Loaded synthetic data: ${current.length} current, ${history.length} history, ${errors.length} errors, ${staging.length} staging`
);
