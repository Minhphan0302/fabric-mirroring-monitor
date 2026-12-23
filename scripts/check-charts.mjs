// Check which charts should have data
import { readFileSync } from 'fs';

const history = JSON.parse(readFileSync('data/demo/runtime/replication_history.json', 'utf8'));
const current = JSON.parse(readFileSync('data/demo/runtime/replication_current.json', 'utf8'));
const errors = JSON.parse(readFileSync('data/demo/runtime/replication_error_log.json', 'utf8'));
const staging = JSON.parse(readFileSync('data/demo/runtime/stg_replication_status.json', 'utf8'));
const config = JSON.parse(readFileSync('data/demo/runtime/mirroring_monitor_config.json', 'utf8'));

console.log("=== CHART DATA CHECK ===\n");

// 1. Replication status history (requires status and timestamp)
const historyWithStatus = history.filter(r => r.Status && r.ValidFrom);
console.log(`1. Replication status history`);
console.log(`   Records with Status & ValidFrom: ${historyWithStatus.length}`);
console.log(`   Status values: ${[...new Set(history.map(r => r.Status))].join(', ')}`);

// 2. Current table health (donut - requires Status)
const currentWithStatus = current.filter(r => r.Status);
console.log(`\n2. Current table health`);
console.log(`   Records with Status: ${currentWithStatus.length}`);
const statusDist = {};
current.forEach(r => {
  statusDist[r.Status] = (statusDist[r.Status] || 0) + 1;
});
console.log(`   Distribution:`, statusDist);

// 3. Failed tables by source database (needs failed status + DatabaseName)
const failedByDb = {};
current.filter(r => r.Status === 'FAILED').forEach(r => {
  failedByDb[r.DatabaseName] = (failedByDb[r.DatabaseName] || 0) + 1;
});
console.log(`\n3. Failed tables by source database`);
console.log(`   Failed tables: ${Object.values(failedByDb).reduce((a, b) => a + b, 0)}`);
console.log(`   Databases with failures: ${Object.keys(failedByDb).length}`);

// 4. Processed bytes by database (needs ProcessedBytes > 0)
const bytesByDb = {};
current.filter(r => r.ProcessedBytes && r.ProcessedBytes > 0).forEach(r => {
  bytesByDb[r.DatabaseName] = (bytesByDb[r.DatabaseName] || 0) + r.ProcessedBytes;
});
console.log(`\n4. Processed bytes by database`);
console.log(`   Databases with data: ${Object.keys(bytesByDb).length}`);
console.log(`   Total bytes: ${Object.values(bytesByDb).reduce((a, b) => a + b, 0)}`);

// 5. Error resolution by database
const errorsByDb = {};
errors.forEach(r => {
  if (!errorsByDb[r.DatabaseName]) errorsByDb[r.DatabaseName] = {open: 0, resolved: 0};
  if (r.IsResolved === 1) {
    errorsByDb[r.DatabaseName].resolved++;
  } else {
    errorsByDb[r.DatabaseName].open++;
  }
});
console.log(`\n5. Error resolution by database`);
console.log(`   Databases with errors: ${Object.keys(errorsByDb).length}`);
console.log(`   Total errors: ${errors.length}`);

// 6. Batch snapshot activity
const batchRows = staging.filter(r => r.RowsReplicated);
console.log(`\n6. Batch snapshot activity`);
console.log(`   Batch records with RowsReplicated: ${batchRows.length}`);
console.log(`   Unique batch IDs: ${new Set(staging.map(r => r.BatchId)).size}`);

// 7. Current exceptions (failed tables)
const failedTables = current.filter(r => r.Status === 'FAILED');
console.log(`\n7. Current exceptions`);
console.log(`   Failed tables: ${failedTables.length}`);

console.log("\n=== ALL CHARTS SHOULD HAVE DATA ===");
