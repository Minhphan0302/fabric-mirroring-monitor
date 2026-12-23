# Solution Architecture: Fabric Mirroring Monitor

## Architecture Overview

The Fabric Mirroring Monitor is a **standalone, offline-first analytics platform** using a data warehouse pattern. It transforms simulated replication event data into interactive operational dashboards through fact and dimension tables.

### High-Level Architecture Diagram

```mermaid
graph TB
    subgraph "Data Sources"
        PYDATA["🐍 Python Data Generator<br/>simulated_data/"]
        CSVDATA["📊 CSV Data Files<br/>data/"]
        JSONDATA["📋 JSON Snapshots<br/>data/"]
    end
    
    subgraph "Data Processing Layer"
        TRANSFORM["Transform Pipeline<br/>scripts/transform.py<br/>Fact & Dimension Modeling"]
        VALIDATE["Data Validation<br/>scripts/validate.py<br/>Schema & Quality Checks"]
    end
    
    subgraph "Local Storage"
        FACTDB["Fact Tables<br/>replication_events<br/>error_events<br/>batch_history"]
        DIMDB["Dimension Tables<br/>mirrors<br/>tables<br/>errors<br/>dates"]
    end
    
    subgraph "Frontend Layer"
        REACT["⚛️ React App<br/>src/pages/*.tsx<br/>4 Dashboard Pages"]
        CHARTS["📈 Visualizations<br/>Recharts<br/>Interactive Charts"]
        BUILD["🔨 Build & Bundle<br/>Vite + Plugin<br/>Single HTML File"]
    end
    
    subgraph "Output"
        HTML["📄 Interactive_Report.html<br/>3.9 MB Standalone<br/>No Server Required"]
        EXPORT["📥 CSV Export<br/>Filtered Views"]
    end
    
    subgraph "Deployment"
        GITHUB["🚀 GitHub Pages<br/>Static Hosting<br/>Public Access"]
    end
    
    PYDATA --> TRANSFORM
    CSVDATA --> TRANSFORM
    JSONDATA --> TRANSFORM
    
    TRANSFORM --> VALIDATE
    VALIDATE --> FACTDB
    VALIDATE --> DIMDB
    
    FACTDB --> REACT
    DIMDB --> REACT
    
    REACT --> CHARTS
    CHARTS --> BUILD
    
    BUILD --> HTML
    HTML --> EXPORT
    HTML --> GITHUB
    
    style PYDATA fill:#ffd700
    style HTML fill:#90ee90
    style GITHUB fill:#87ceeb
```

## Component Architecture

### 1. Data Generation Layer (Python)

**Location**: `scripts/` and `simulated_data/`

**Purpose**: Generate realistic simulated replication event data without connecting to Microsoft Fabric.

**Components**:
- `generate_mirrors.py`: Create mirrored database configurations
- `generate_tables.py`: Define table schemas and metadata
- `generate_replication_events.py`: Simulate successful/failed replication events
- `generate_errors.py`: Create realistic error patterns (G07, constraints, connectivity)
- `generate_batch_history.py`: Simulate batch replication execution history

**Output Format**: CSV files with standard structure
```
simulated_data/
├── mirrors.csv (database configurations)
├── tables.csv (table metadata with schemas)
├── replication_events.csv (hourly status snapshots)
├── error_events.csv (error occurrences with classifications)
└── batch_history.csv (batch execution records)
```

### 2. Data Transformation Layer

**Location**: `scripts/transform.py`

**Purpose**: Convert raw simulated data into fact and dimension tables following data warehouse principles.

**Transformation Steps**:
1. Load CSV source files
2. Validate data quality and referential integrity
3. Normalize to fact/dimension structure
4. Calculate derived metrics (health %, failed counts)
5. Generate time-based dimensions (date, hour, week)
6. Export as JSON for frontend consumption

**Data Model**:
```
Dimensions:
├── dim_mirrors (database configurations)
├── dim_tables (table metadata)
├── dim_errors (error type definitions)
├── dim_dates (time dimension with aggregation levels)

Facts:
├── fact_replication_status (table replication snapshots)
├── fact_error_events (error occurrences)
└── fact_batch_executions (batch-level metrics)

Calculations:
├── health_metrics (computed aggregations)
├── error_trends (temporal analysis)
└── remediation_tracking (workflow state)
```

### 3. Data Storage Layer

**Location**: `data/`

**Format**: JSON + CSV for accessibility and version control

**Files**:
```
data/
├── current/ (most recent snapshot)
│   ├── mirrors.json
│   ├── tables.json
│   ├── replication_status.json
│   ├── error_events.json
│   └── batch_history.json
└── archive/ (historical snapshots with timestamps)
    ├── 2026-12-15/
    ├── 2026-12-20/
    └── 2026-12-21/
```

**Storage Model**:
- **JSON**: Structured nested format for React consumption
- **CSV**: Tabular format for data portability and audit trails

### 4. Frontend Architecture

**Location**: `src/`

**Technology Stack**:
- **React 18.3.1**: Component-based UI
- **TypeScript 5.7.2**: Type-safe application code
- **Tailwind CSS**: Utility-first styling
- **Recharts 2.15**: Interactive charting library
- **Lucide React**: Icon library

**Component Organization**:
```
src/
├── App.tsx (root component, page routing)
├── pages/ (dashboard pages)
│   ├── OverviewPage.tsx (health snapshot)
│   ├── ReplicationPage.tsx (table status drill-down)
│   ├── ReliabilityPage.tsx (error analysis)
│   └── BatchesPage.tsx (batch history)
├── components.tsx (reusable UI components)
│   ├── FilterChip
│   ├── FilterDropdown
│   ├── HealthChart
│   ├── ErrorTable
│   └── MetricCard
├── charts.tsx (charting components)
│   ├── HealthTrendChart
│   ├── ErrorDistributionChart
│   ├── BatchPerformanceChart
│   └── ReplicationTimelineChart
├── tables.tsx (table display components)
├── data.ts (data loading and in-memory state)
├── types.ts (TypeScript interfaces)
├── calculations.ts (business logic, aggregations)
└── style.css (custom styles)
```

**Page Descriptions**:

| Page | Purpose | Key Widgets |
|------|---------|------------|
| **Overview** | Snapshot of mirror health | Active mirrors, health %, failed tables, error count, row throughput |
| **Replication** | Table-level status tracking | Table status table, freshness distribution, completed work by schema |
| **Errors & Recovery** | Error classification and analysis | Error events table, error type distribution, recovery status |
| **Batch Monitoring** | Batch execution analysis | Batch timeline, success rates, throughput comparison, pattern analysis |

### 5. Build & Deployment Layer

**Build Tool**: Vite 6.0.5 with Single-File Plugin

**Build Process**:
```
vite build
  ↓
TypeScript transpilation (src/ → JavaScript)
  ↓
React component compilation
  ↓
Tailwind CSS tree-shaking and minification
  ↓
Asset inlining (vite-plugin-singlefile)
  ↓
Interactive_Report.html (3.9 MB standalone file)
```

**Deployment**:
- **GitHub Pages**: Static hosting for public access
- **File Download**: Direct HTML download for offline use
- **Email Distribution**: Portable file for sharing

## Data Flow Diagram

```mermaid
sequenceDiagram
    actor User as Data Engineer
    participant React as React Dashboard
    participant Data as JSON Data Files
    participant Calc as Calculations Engine
    
    User->>React: Open Interactive_Report.html
    activate React
    
    React->>Data: Load data/current/*.json
    activate Data
    Data-->>React: Return normalized data
    deactivate Data
    
    User->>React: Apply filters (database, table, date range)
    activate Calc
    React->>Calc: Filter & aggregate facts
    Calc-->>React: Filtered dataset + metrics
    deactivate Calc
    
    React-->>User: Render filtered dashboard
    
    User->>React: Click table row to drill down
    activate Calc
    React->>Calc: Calculate detail aggregations
    Calc-->>React: Detailed metrics
    deactivate Calc
    React-->>User: Show detail panel
    
    User->>React: Request CSV export
    React-->>User: Download filtered_view.csv
    deactivate React
```

## Fact and Dimension Tables

### Dimension Tables

#### dim_mirrors
Tracks mirrored database configurations.
```
dim_mirrors
├── mirror_id (PK): UUID
├── mirror_name: "Sales-Fabric"
├── source_type: "SQL Server" | "PostgreSQL"
├── source_host: "sqlserver.company.com"
├── target_workspace: "Fabric-DataLake"
├── status: "Active" | "Paused" | "Failed"
├── created_date: DATE
├── last_modified_date: DATE
└── description: "Production mirror"
```

#### dim_tables
Schema and configuration of replicated tables.
```
dim_tables
├── table_id (PK): UUID
├── mirror_id (FK): UUID
├── schema_name: "dbo" | "public"
├── table_name: "Customers"
├── row_count_estimate: INTEGER
├── is_cdc_enabled: BOOLEAN
├── last_schema_change: TIMESTAMP
├── primary_key_columns: ["CustomerID"]
└── partition_key: "CustomerID" (optional)
```

#### dim_errors
Error type definitions and metadata.
```
dim_errors
├── error_id (PK): UUID
├── error_code: "G07" | "CONSTRAINT_VIOLATION" | "CONNECTIVITY"
├── error_name: "CDC Schema Change"
├── description: "Source schema diverged from target"
├── severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"
├── remediation_category: "SCHEMA_SYNC" | "ERROR_RESET" | "MANUAL_REVIEW"
└── is_recoverable: BOOLEAN
```

#### dim_dates
Time dimension for temporal analysis.
```
dim_dates
├── date_id (PK): INTEGER (YYYYMMDD)
├── full_date: DATE
├── year: INTEGER
├── month: INTEGER
├── day: INTEGER
├── day_name: "Monday"
├── week_of_year: INTEGER
├── is_weekend: BOOLEAN
└── date_desc: "2026-12-21"
```

### Fact Tables

#### fact_replication_status
Snapshot of table replication status (hourly grain).
```
fact_replication_status
├── status_id (PK): UUID
├── table_id (FK): UUID → dim_tables
├── date_id (FK): INTEGER → dim_dates
├── hour_of_day: INTEGER (0-23)
├── status: "RUNNING" | "FAILED" | "STALE" | "PAUSED"
├── row_count: INTEGER (current replica row count)
├── byte_count: BIGINT (data volume in bytes)
├── last_sync_time: TIMESTAMP
├── freshness_minutes: INTEGER (time since last sync)
├── replication_lag: INTEGER (seconds)
└── is_latest: BOOLEAN (most recent snapshot)
```

#### fact_error_events
Error occurrences with temporal and contextual dimensions.
```
fact_error_events
├── event_id (PK): UUID
├── error_id (FK): UUID → dim_errors
├── table_id (FK): UUID → dim_tables
├── date_id (FK): INTEGER → dim_dates
├── occurrence_time: TIMESTAMP
├── occurrence_count: INTEGER (errors per hour)
├── error_message: TEXT (sanitized)
├── affected_columns: JSON (["ColumnA", "ColumnB"])
├── is_resolved: BOOLEAN
├── resolution_time: TIMESTAMP (NULL if unresolved)
└── remediation_script: TEXT (SQL DDL if applicable)
```

#### fact_batch_executions
Batch-level replication performance.
```
fact_batch_executions
├── batch_id (PK): UUID
├── mirror_id (FK): UUID → dim_mirrors
├── date_id (FK): INTEGER → dim_dates
├── batch_start_time: TIMESTAMP
├── batch_end_time: TIMESTAMP
├── duration_seconds: INTEGER
├── tables_attempted: INTEGER
├── tables_succeeded: INTEGER
├── tables_failed: INTEGER
├── rows_replicated: BIGINT
├── bytes_transferred: BIGINT
├── throughput_rows_per_sec: DECIMAL
└── success_rate: DECIMAL (0-100%)
```

## Data Quality & Validation

**Validation Rules**:
1. **Referential Integrity**: All foreign key references must exist
2. **Date Consistency**: fact table dates must exist in dim_dates
3. **Metric Ranges**: Health % between 0-100, row counts non-negative
4. **Temporal Ordering**: batch duration = end_time - start_time
5. **Status Validity**: Only defined enum values allowed

**Validation Output**: `docs/validation-results.md`

## Security & Data Governance

### Data Classification
- **Public**: Database names, schema names, table counts (can be shared)
- **Internal**: Error types, remediation scripts (internal team only)
- **Confidential**: Connection strings, actual error messages (never stored)

### No External Connections
- ✓ All data simulated locally
- ✓ No API calls to Microsoft Fabric
- ✓ No MCP server integrations
- ✓ Completely offline-capable

### Error Message Sanitization
```
Before: "Cannot connect to sqlserver-prod.company.internal:1433"
After:  "Database connectivity error - check network configuration"
```

## Scalability Considerations

### Current Capacity
- **Databases**: Up to 50 mirrored databases
- **Tables per database**: Up to 10,000
- **Historical data**: 1 year (365 days × 24 hours = 8,760 snapshots per table)
- **Total fact rows**: ~87.6M rows (manageable in JSON)

### Performance Optimizations
1. **Lazy Loading**: Load data on page navigation
2. **Aggregation**: Pre-compute health metrics during transformation
3. **Filtering**: Client-side filtering with React state
4. **Virtualization**: Render large tables with virtual scrolling (future)

### Storage Optimization
- **JSON compression**: gzip reduces 3.9MB HTML to ~1.2MB over HTTP
- **Data archival**: Monthly snapshots, retain 1 year
- **Incremental updates**: Only changed records in delta files

## Integration Points

### Input Integration (Simulated)
```
Microsoft Fabric → (Manual Export) → CSV Files → Transform Pipeline
On-Premises Database → (Simulated Events) → JSON Snapshots
```

### Output Integration
```
Dashboard → CSV Export → Email/Share
Dashboard → Screenshots → Operational Reports
HTML File → Download → Offline Sharing/Archive
```

## Deployment Architecture

```mermaid
graph LR
    DEV["💻 Developer<br/>Local Machine"]
    GIT["🔀 Git<br/>Repository"]
    BUILD["🔨 Build Step<br/>GitHub Actions"]
    DEPLOY["🚀 Deployment<br/>GitHub Pages"]
    USER["👤 End User<br/>Browser/Download"]
    
    DEV -->|Push Code| GIT
    GIT -->|Webhook| BUILD
    BUILD -->|npm run build| DEPLOY
    DEPLOY -->|Host Static Files| USER
    
    style DEV fill:#ffe4b5
    style BUILD fill:#ffd700
    style DEPLOY fill:#90ee90
    style USER fill:#87ceeb
```

## Technology Decisions & Rationale

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Data Format** | JSON + CSV | Human-readable, version-controllable, no DB required |
| **Frontend Framework** | React | Component reusability, TypeScript support, Recharts integration |
| **Styling** | Tailwind CSS | Utility-first, tree-shakeable, consistent design system |
| **Build Tool** | Vite | Fast builds, single-file bundling, ES modules native |
| **Charting** | Recharts | React-native, responsive, good tooltip/interaction support |
| **Language** | TypeScript | Type safety catches errors at compile-time |
| **Python Scripting** | Standard Library focus | Minimal dependencies, cross-platform, easy to run |

## Success Metrics

### Technical Metrics
- Dashboard load time: < 2 seconds ✓
- Build artifact size: 3.9 MB
- Data refresh time: < 5 minutes
- Chart rendering: > 60 FPS

### Operational Metrics
- Number of errors categorized: 10+ types
- Remediation scripts generated: 50+ scenarios
- Dashboard pages: 4 fully functional
- Data points visualized: 10,000+

### User Experience Metrics
- Filter responsiveness: < 500ms
- Drill-down depth: 3+ levels
- Chart interactivity: 100% hover-enabled
- Export functionality: CSV + screenshots

---

**Document Version**: 1.0  
**Last Updated**: 2026-12-22  
**Architecture Review**: Pending
