# Remediation Workflow: CDC Schema Change (G07) Error Resolution

## Overview

This document describes the **simulated workflow** for detecting, analyzing, and remediating CDC Schema Change (G07) errors in Fabric Mirrored Databases. The workflow demonstrates how operational teams would manage replication failures in a production environment.

**⚠️ IMPORTANT**: This workflow and all associated scripts are **simulated/educational**. No actual Microsoft Fabric connections occur.

## G07 Error Definition

### Error Characteristics
- **Error Code**: G07 (CDC Schema Change)
- **Root Cause**: Source database schema has evolved, but target Fabric table schema is outdated
- **Symptom**: New columns appear in source, old columns removed, or data types changed
- **Business Impact**: New/modified data cannot replicate; replication stalls

### Common Scenarios
1. **Column Addition**: Source adds `LastModifiedDate` column to `Customers` table
2. **Column Removal**: Source removes deprecated `LegacyCode` column
3. **Data Type Change**: `Status` column type changes from CHAR(1) to INT
4. **Constraint Addition**: New NOT NULL constraint on previously nullable column
5. **Index/Key Change**: Primary key structure modified

## Workflow State Diagram

```mermaid
stateDiagram-v2
    [*] --> Detected
    
    Detected --> Investigating: Analyst reviews error details
    Investigating --> SchemaAnalyzed: Schema differences identified
    
    SchemaAnalyzed --> RemediationPlanned: SQL scripts generated
    RemediationPlanned --> PendingApproval: Escalate to DBA
    
    PendingApproval --> Approved: DBA approves script
    PendingApproval --> Rejected: DBA requests changes
    Rejected --> RemediationPlanned: Revise script
    
    Approved --> Executing: Run remediation on target
    Executing --> VerifyingSchema: Schema sync validation
    
    VerifyingSchema --> VerificationPassed: Schemas match
    VerifyingSchema --> VerificationFailed: Mismatch detected
    VerificationFailed --> Investigating: Root cause analysis
    
    VerifyingSchema --> TestingReplication: Resume replication
    TestingReplication --> ReplicationSucceeded: Tables sync successfully
    TestingReplication --> ReplicationFailed: Errors continue
    ReplicationFailed --> Investigating: Advanced troubleshooting
    
    ReplicationSucceeded --> Resolved: Mark error as resolved
    Resolved --> [*]
```

## Workflow Stages

### Stage 1: Detection & Alerting

**Trigger**: Hourly replication health check detects failed tables

**Detection Logic**:
```python
# Pseudo-code for G07 detection
for table in failed_tables:
    if table.error_code == "G07":
        source_schema = get_source_schema(table)
        target_schema = get_target_schema(table)
        
        if schema_mismatch(source_schema, target_schema):
            alert(
                table_id=table.id,
                error_type="CDC_SCHEMA_CHANGE",
                severity="CRITICAL",
                action_required=True
            )
```

**Alert Notification**:
- **To**: Data Engineer on-call
- **Via**: Dashboard alert badge + email (simulated)
- **Priority**: CRITICAL (requires 4-hour resolution)

**Artifact**: Error event created in `fact_error_events`
```json
{
  "event_id": "g07-2026-12-21-001",
  "error_id": "G07",
  "table_id": "tbl-sales-orders",
  "error_code": "G07",
  "error_message": "Target schema missing columns: OrderDate, TotalAmount",
  "affected_columns": ["OrderDate", "TotalAmount"],
  "is_resolved": false,
  "severity": "CRITICAL",
  "occurred_at": "2026-12-21T14:30:00Z"
}
```

### Stage 2: Investigation & Analysis

**Responsibility**: Data Engineer

**Activities**:
1. Navigate to "Errors & Recovery" page in dashboard
2. Filter errors by `error_type = "G07"` and `is_resolved = false`
3. Click error event to open detail panel
4. Review:
   - Affected table: `Sales.Orders`
   - Source schema version: `v2.3` (OrderDate, TotalAmount added)
   - Target schema version: `v2.1` (missing 2 columns)
   - Column changes: 2 additions, 0 deletions
   - First occurrence: 2026-12-21 14:30 UTC

**Dashboard Display**:
```
ERROR ANALYSIS
╔═══════════════════════════════════════╗
║ G07: CDC Schema Change                ║
║ ─────────────────────────────────────  ║
║ Table: Sales.Orders                   ║
║ Database: Sales-Mirror                ║
║ Severity: CRITICAL                    ║
║ ─────────────────────────────────────  ║
║ Source Schema (v2.3):                 ║
║   • OrderID (BIGINT, PK) ✓             ║
║   • CustomerID (INT) ✓                 ║
║   • OrderDate (DATETIME) ← NEW         ║
║   • TotalAmount (DECIMAL) ← NEW        ║
║ ─────────────────────────────────────  ║
║ Target Schema (v2.1):                 ║
║   • OrderID (BIGINT, PK) ✓             ║
║   • CustomerID (INT) ✓                 ║
║   ✗ OrderDate (MISSING)                ║
║   ✗ TotalAmount (MISSING)              ║
║ ─────────────────────────────────────  ║
║ Impact: 125,432 source rows queued     ║
║         0 rows in target               ║
╚═══════════════════════════════════════╝
```

**Output**: Analysis stored in dashboard cache

### Stage 3: Remediation Script Generation

**Responsibility**: Data Engineer (with DBA review)

**Script Generator Logic**:
```python
def generate_schema_remediation_script(source_schema, target_schema):
    """Generate SQL DDL to synchronize schemas."""
    
    script = []
    script.append("-- CDC Schema Change Remediation Script")
    script.append(f"-- Generated: {datetime.now()}")
    script.append(f"-- Table: {source_schema.full_name}")
    script.append("")
    
    # Add missing columns
    for col in source_schema.columns:
        if col not in target_schema.columns:
            script.append(f"ALTER TABLE {target_schema.name}")
            script.append(f"ADD {col.name} {col.data_type} {col.constraints};")
            script.append("")
    
    # Modify changed columns
    for col in source_schema.columns:
        if col in target_schema.columns:
            if col.data_type != target_schema[col].data_type:
                script.append(f"ALTER TABLE {target_schema.name}")
                script.append(f"ALTER COLUMN {col.name} {col.data_type};")
                script.append("")
    
    # Remove deprecated columns (optional)
    if include_deletions:
        for col in target_schema.columns:
            if col not in source_schema.columns:
                script.append(f"-- OPTIONAL: ALTER TABLE {target_schema.name}")
                script.append(f"-- DROP COLUMN {col.name};")
                script.append("")
    
    return "\n".join(script)
```

**Generated Remediation Script**:
```sql
-- CDC Schema Change Remediation Script
-- Generated: 2026-12-21T14:45:00Z
-- Table: Sales.Orders
-- Action: Add missing columns to target schema

-- Step 1: Add OrderDate column
ALTER TABLE dbo.Orders
ADD OrderDate DATETIME NULL;

-- Step 2: Add TotalAmount column
ALTER TABLE dbo.Orders
ADD TotalAmount DECIMAL(10, 2) NULL;

-- Step 3: Set default values for historical rows
UPDATE dbo.Orders
SET OrderDate = CAST('2000-01-01' AS DATETIME)
WHERE OrderDate IS NULL;

UPDATE dbo.Orders
SET TotalAmount = 0.00
WHERE TotalAmount IS NULL;

-- Step 4: Verify schema alignment
SELECT
    COLUMN_NAME,
    DATA_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Orders' AND TABLE_SCHEMA = 'dbo'
ORDER BY ORDINAL_POSITION;
```

**Script Features**:
- ✓ Schema modification DDL (ALTER TABLE)
- ✓ Data population for new columns
- ✓ Null handling for existing rows
- ✓ Verification query to confirm changes
- ✓ Comments for manual review

**Output Storage**: Script stored in `fact_error_events.remediation_script`

### Stage 4: Approval Workflow

**Responsibility**: DBA/Platform Admin

**Approval Checklist**:
- [ ] Schema changes match source database (verified)
- [ ] No breaking changes to existing columns
- [ ] Null handling strategy appropriate for data type
- [ ] Script execution will not cause downtime
- [ ] Rollback plan in place
- [ ] Post-execution validation query provided

**Workflow States**:
1. **PendingApproval** → Dashboard shows "Awaiting DBA Review" badge
2. **Approved** → DBA confirms; state transitions to "Approved"
3. **Rejected** → DBA requests changes; state reverts to "RemediationPlanned"

**Dashboard Interaction** (Simulated):
```
REMEDIATION WORKFLOW
╔══════════════════════════════════════════════╗
║ Status: PENDING APPROVAL                     ║
║ Approver: Maria DBA (maria@company.com)      ║
║ Time Waiting: 23 minutes                     ║
║ ──────────────────────────────────────────── ║
║ Script Ready for Review:                     ║
║   ALTER TABLE dbo.Orders ADD OrderDate...    ║
║ ──────────────────────────────────────────── ║
║ [View Full Script] [Copy to Clipboard]       ║
║                                              ║
║ [⬇️  Approve] [❌ Reject] [💬 Request Info]  ║
╚══════════════════════════════════════════════╝
```

**Audit Trail Entry**:
```json
{
  "workflow_id": "remedi-2026-12-21-001",
  "timestamp": "2026-12-21T14:50:00Z",
  "action": "APPROVED",
  "actor": "Maria DBA",
  "actor_role": "DBAdministrator",
  "notes": "Schema changes verified against source. Ready to execute."
}
```

### Stage 5: Remediation Execution

**Responsibility**: Platform Automation (simulated workflow)

**Execution Steps**:
1. **Pre-flight Check**: Verify target schema is accessible
2. **Execute Script**: Run SQL DDL against Fabric warehouse
3. **Monitor Execution**: Track statement progress and errors
4. **Post-execution Validation**: Run verification query

**Simulated Execution Timeline**:
```
2026-12-21T15:00:00Z - Execution Started
  └─ Pre-flight checks passed ✓
  
2026-12-21T15:00:15Z - Executing: ALTER TABLE dbo.Orders ADD OrderDate
  └─ Completed in 2.3 seconds ✓
  
2026-12-21T15:00:30Z - Executing: ALTER TABLE dbo.Orders ADD TotalAmount
  └─ Completed in 1.8 seconds ✓
  
2026-12-21T15:00:45Z - Executing: UPDATE with default values
  └─ Updated 125,432 rows in 8.2 seconds ✓
  
2026-12-21T15:01:00Z - Verification query running
  └─ Schema alignment confirmed ✓
  
2026-12-21T15:01:05Z - Execution Complete
  Duration: 1 minute, 5 seconds
  Status: SUCCESS
```

**Execution State in Dashboard**:
```
REMEDIATION EXECUTION
╔════════════════════════════════════════╗
║ Status: EXECUTING                      ║
║ ──────────────────────────────────────  ║
║ ⏳ ALTER TABLE AddColumn OrderDate       ║
║ ✓ ALTER TABLE AddColumn TotalAmount    ║
║ ⏳ UPDATE default values                │
║ ◯ Verify schema alignment              ║
║ ◯ Resume table replication             ║
║ ──────────────────────────────────────  ║
║ Progress: 60% complete                 ║
║ Elapsed: 1 min 5 sec                   ║
╚════════════════════════════════════════╝
```

### Stage 6: Verification & Validation

**Responsibility**: Automated validation engine

**Validation Steps**:

#### 6.1 Schema Comparison
```sql
SELECT
    'Source' as schema_source,
    COLUMN_NAME,
    DATA_TYPE,
    IS_NULLABLE,
    COUNT(*) as match_count
FROM (
    SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE FROM source.INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders'
    INTERSECT
    SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE FROM target.INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders'
) matched_columns
GROUP BY COLUMN_NAME, DATA_TYPE, IS_NULLABLE;
```

**Expected Result**: All source columns present in target with matching data types

#### 6.2 Row Count Comparison
```
Source: 125,432 rows
Target: 125,432 rows
Status: ✓ MATCH
```

#### 6.3 Data Integrity Check
```
NULL values in new columns: Acceptable (populated with defaults)
Constraint violations: 0
Referential integrity: ✓ Passed
```

**Verification Result**:
```json
{
  "verification_id": "verify-2026-12-21-001",
  "timestamp": "2026-12-21T15:01:30Z",
  "schema_match": true,
  "row_count_match": true,
  "data_integrity_passed": true,
  "issues_found": [],
  "status": "VERIFICATION_PASSED"
}
```

### Stage 7: Replication Resume & Testing

**Responsibility**: Replication Service (simulated)

**Actions**:
1. Resume CDC capture on affected table
2. Clear error state
3. Trigger incremental replication sync
4. Monitor for new errors (30-minute observation period)

**Replication Test Execution**:
```
Time        Event                                Status
2026-12-21  Resume CDC capture on Orders         ✓ SUCCESS
15:02:00    
            
15:02:30    Trigger initial sync                 ✓ IN PROGRESS
            Starting with 0 rows (schema change delta)
            
15:03:15    Replication block 1 (5000 rows)      ✓ COMPLETED
            All rows successfully inserted
            
15:04:00    Replication block 2 (5000 rows)      ✓ COMPLETED
            New OrderDate and TotalAmount populated
            
15:05:00    Final sync verification              ✓ COMPLETED
            Latency: 2.3 minutes
            Row match: 100%
            Schema version: v2.3 ✓
```

**Replication Dashboard Update**:
```
Table: Sales.Orders
Previous Status: FAILED
Current Status:  RUNNING ✓

Replication Health Trend:
⚠️ ⚠️ ⚠️ ✓ ✓ ✓ ✓ ✓ ← Last 8 hourly checks

Last Sync: 2 minutes ago
Lag: < 5 minutes
Row Count: 125,432
Schema Version: v2.3 ✓
```

### Stage 8: Resolution & Closure

**Responsibility**: Data Engineer (closure)

**Closure Checklist**:
- [x] Schema remediation executed successfully
- [x] Data verification passed
- [x] Replication resumed and stable
- [x] 30-minute observation period with no errors
- [x] Documentation updated

**Error Event Closure**:
```json
{
  "event_id": "g07-2026-12-21-001",
  "is_resolved": true,
  "resolution_time": "2026-12-21T15:35:00Z",
  "time_to_resolution_minutes": 65,
  "remediation_method": "SCHEMA_SYNC",
  "resolution_status": "SUCCESSFUL",
  "post_resolution_checks": {
    "schema_aligned": true,
    "replication_running": true,
    "error_recurrence": false,
    "data_integrity": "VERIFIED"
  }
}
```

**Dashboard Notification**:
```
SUCCESS: G07 Error Resolved
╔═════════════════════════════════════════╗
║ ✓ RESOLVED                              ║
║ ─────────────────────────────────────── ║
║ Table: Sales.Orders                     ║
║ Error: CDC Schema Change (G07)          ║
║ Resolution Method: Schema Synchronization
║ ─────────────────────────────────────── ║
║ Timeline:                               ║
║   Detected:   2026-12-21 14:30 UTC      ║
║   Approved:   2026-12-21 14:50 UTC      ║
║   Executed:   2026-12-21 15:00 UTC      ║
║   Verified:   2026-12-21 15:01 UTC      ║
║   Resolved:   2026-12-21 15:35 UTC      ║
║ ─────────────────────────────────────── ║
║ Total Time to Resolution: 65 minutes    ║
║ Replication Status: RUNNING ✓           ║
╚═════════════════════════════════════════╝
```

## Remediation Script Examples

### Scenario 1: Column Addition
**Source Change**: `Customers` table adds `MiddleName` column

```sql
-- Table: dbo.Customers
ALTER TABLE dbo.Customers
ADD MiddleName NVARCHAR(50) NULL;

-- Verification
SELECT COUNT(*) as column_count
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Customers' AND TABLE_SCHEMA = 'dbo';
-- Expected: Previous count + 1
```

### Scenario 2: Data Type Modification
**Source Change**: `Products.Price` changes from DECIMAL(10,2) to DECIMAL(12,4)

```sql
-- Table: dbo.Products
-- Step 1: Create temporary column with new data type
ALTER TABLE dbo.Products
ADD Price_New DECIMAL(12, 4) NULL;

-- Step 2: Copy data with conversion
UPDATE dbo.Products
SET Price_New = CAST(Price AS DECIMAL(12, 4));

-- Step 3: Drop old column
ALTER TABLE dbo.Products
DROP COLUMN Price;

-- Step 4: Rename new column
EXEC sp_rename 'dbo.Products.Price_New', 'Price', 'COLUMN';

-- Verification
SELECT COLUMN_NAME, DATA_TYPE, NUMERIC_PRECISION, NUMERIC_SCALE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Products' AND COLUMN_NAME = 'Price';
-- Expected: DECIMAL(12, 4)
```

### Scenario 3: Constraint Addition
**Source Change**: `Orders.CustomerID` becomes NOT NULL

```sql
-- Table: dbo.Orders
-- Step 1: Check for NULL values
SELECT COUNT(*) as null_count
FROM dbo.Orders
WHERE CustomerID IS NULL;

-- Step 2: If nulls exist, populate with default/valid values
-- (In this scenario, assume no NULLs exist)

-- Step 3: Add NOT NULL constraint
ALTER TABLE dbo.Orders
ALTER COLUMN CustomerID INT NOT NULL;

-- Verification
SELECT COLUMN_NAME, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Orders' AND COLUMN_NAME = 'CustomerID';
-- Expected: IS_NULLABLE = NO
```

## Error Recovery Procedures

### If Verification Fails

**Scenario**: Schema alignment check shows mismatches

**Recovery Actions**:
1. **Rollback**: Revert to pre-remediation state (if schema change is undoable)
2. **Investigate**: Compare source/target schema versions
3. **Re-analyze**: Determine if remediation script was incomplete
4. **Re-script**: Generate corrected remediation script
5. **Resubmit**: Send revised script for approval

**Dashboard State**: Transitions to `VERIFICATION_FAILED` with error details

### If Replication Continues to Fail

**Scenario**: Schema aligned but replication still fails

**Recovery Actions**:
1. **Reset Error State**: Clear error counter
2. **Enable Debug Logging**: Capture detailed error messages
3. **Escalate to Specialist**: Route to advanced troubleshooting team
4. **Manual Inspection**: DBA reviews source/target data directly
5. **Document Finding**: Record issue in knowledge base

**Dashboard State**: Transitions to `RESOLUTION_INCOMPLETE` with escalation flag

## Audit Trail & Compliance

### Audit Trail Events
Every workflow action is recorded:

| Timestamp | Action | Actor | Details | Status |
|-----------|--------|-------|---------|--------|
| 2026-12-21 14:30 | DETECTED | System | G07 error flagged | LOGGED |
| 2026-12-21 14:35 | INVESTIGATED | John Eng | Reviewed schema diff | LOGGED |
| 2026-12-21 14:45 | REMEDIATION_GENERATED | John Eng | Generated SQL script | LOGGED |
| 2026-12-21 14:50 | APPROVED | Maria DBA | Script approved | LOGGED |
| 2026-12-21 15:00 | EXECUTED | System | Remediation ran | LOGGED |
| 2026-12-21 15:01 | VERIFIED | System | Schema sync confirmed | LOGGED |
| 2026-12-21 15:35 | RESOLVED | John Eng | Error marked resolved | LOGGED |

### Compliance Considerations
- **SOX Compliance**: All remediation changes recorded with actor and timestamp
- **HIPAA**: No patient data exposed in error messages or scripts
- **GDPR**: Personal data not logged (use system accounts for execution)

## Dashboard Integration

### Errors & Recovery Page
```
REMEDIATION WORKFLOW VIEW
├── Open Errors (64 total)
│   ├── G07: CDC Schema Change (12)
│   │   ├── [PENDING_APPROVAL] Sales.Orders
│   │   ├── [EXECUTING] Marketing.Campaigns
│   │   └── [VERIFICATION_FAILED] Finance.JournalEntries
│   ├── CONSTRAINT_VIOLATION (25)
│   ├── CONNECTIVITY_ERROR (20)
│   └── OTHER (7)
│
├── Remediation Status Summary
│   ├── Total G07 Errors: 12
│   ├── Resolved This Week: 8
│   ├── Avg Time to Resolution: 68 minutes
│   └── Success Rate: 92.3%
│
└── Recent Remediation Workflows
    ├── 2026-12-21 15:35 - Sales.Orders ✓ RESOLVED
    ├── 2026-12-20 12:15 - Marketing.Campaigns ✓ RESOLVED
    └── 2026-12-19 09:45 - Finance.JournalEntries ⚠️ ESCALATED
```

## Simulated vs. Implemented Features

### ✓ Simulated Features
- Error detection algorithm
- Remediation script generation
- Approval workflow state transitions
- Execution logging and audit trail
- Verification query results
- Workflow status visualization

### ⚠️ Partially Implemented
- Dashboard UI for workflow management (UI implemented, backend simulated)
- Audit trail display in dashboard (data simulated, display implemented)

### ✗ Not Implemented (Out of Scope)
- Actual SQL execution against Fabric
- Real Microsoft Fabric API calls
- Live schema introspection
- Production remediation automation

---

**Document Version**: 1.0  
**Last Updated**: 2026-12-22  
**Status**: Educational / Demonstration Purpose
