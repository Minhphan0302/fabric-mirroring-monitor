# Business Requirements: Fabric Mirroring Monitor

## Executive Summary

The **Fabric Mirroring Monitor** is a data operations (DataOps) analytics platform designed to provide centralized visibility into Microsoft Fabric Mirrored Database replication health. It addresses the critical operational challenge where database-level status may appear "Running" while individual tables encounter silent replication failures, data drift, and schema inconsistencies.

## Business Problem Statement

### Context
Microsoft Fabric Mirrored Databases automatically replicate on-premises SQL Server and PostgreSQL databases into Fabric lakehouse environments. This enterprise-scale replication process manages:
- Multiple concurrent table replications
- Schema evolution and change data capture (CDC)
- Error recovery and retry mechanisms
- Data consistency validation

### Critical Gap
Current monitoring tools provide **limited table-level visibility**:
- Dashboard status shows "Running" but doesn't surface replication failures
- No centralized view of which tables are failing and why
- Error root causes (schema changes, constraint violations, etc.) are not classified
- No actionable remediation guidance for data engineers

### Business Impact
- **Data quality risk**: Silent replication failures lead to unreliable analytics and reports
- **Operational blind spots**: Teams discover issues post-incident rather than proactively
- **Extended MTTR**: Manual investigation required for each failure class
- **Compliance concern**: Audit trails lack visibility into replication state changes

## Stakeholders & Use Cases

### Primary Users
1. **Data Engineers** - Monitor table-level replication status, troubleshoot failures
2. **DataOps Teams** - Assess pipeline health across multiple mirrored databases
3. **Data Architects** - Analyze historical replication patterns and performance trends
4. **Platform Administrators** - Manage alerts and remediation workflows

### Key Use Cases

#### UC1: Replication Health Dashboard (Monitoring)
**Actor**: Data Engineer  
**Goal**: View mirror status at database and table levels  
**Acceptance Criteria**:
- Display active mirror count with configuration scope
- Show overall replication health % (tables replicated / total tables)
- List failed tables with failure timestamps and row counts
- Support filtering by database, schema, table, and date range

#### UC2: Error Investigation (Troubleshooting)
**Actor**: Data Engineer  
**Goal**: Classify and understand replication failure root causes  
**Acceptance Criteria**:
- Identify error types: constraint violations, CDC schema changes, source disconnections
- Display error occurrence frequency and temporal patterns
- Group errors by error class with recovery status indicators

#### UC3: CDC Schema Change Remediation (Resolution)
**Actor**: Data Engineer  
**Goal**: Detect and resolve G07 CDC schema change errors  
**Acceptance Criteria**:
- Flag tables with unresolved schema drift
- Generate SQL remediation scripts for schema synchronization
- Track remediation status (pending, in-progress, resolved)
- Display remediation success metrics

#### UC4: Batch Replication Analysis (Analytics)
**Actor**: Data Architect  
**Goal**: Understand replication performance across batch windows  
**Acceptance Criteria**:
- Compare batch-level success rates and throughput
- Identify patterns in failure distribution by time, schema, or data volume
- Analyze historical trends for capacity planning

#### UC5: Operational Alerts & Workflow (Automation)
**Actor**: Platform Admin  
**Goal**: Manage remediation workflows and escalations  
**Acceptance Criteria**:
- Simulated alert generation for critical failures
- Workflow status tracking (detected → escalated → remediated)
- Audit trail of remediation actions

## Functional Requirements

### FR1: Replication Health Monitoring
- **FR1.1**: Aggregate table-level replication status from simulated data sources
- **FR1.2**: Calculate database-level health metrics (% success, failed table count)
- **FR1.3**: Track last successful replication timestamp per table
- **FR1.4**: Support status filters: Running, Failed, Stale, Paused

### FR2: Error Classification & Tracking
- **FR2.1**: Classify errors into types: Constraint, CDC Schema Change (G07), Connectivity, Timeout
- **FR2.2**: Count error occurrences and track temporal patterns
- **FR2.3**: Link errors to affected tables and schemas
- **FR2.4**: Store error history for root cause analysis

### FR3: CDC Schema Change Detection
- **FR3.1**: Detect G07 errors (schema mismatch between source and target)
- **FR3.2**: Identify affected columns and change type (add, drop, modify)
- **FR3.3**: Generate SQL remediation scripts for schema synchronization
- **FR3.4**: Validate schema alignment post-remediation

### FR4: Data Visualization & Analytics
- **FR4.1**: Interactive dashboard with multi-page navigation
- **FR4.2**: Real-time charting of replication health trends
- **FR4.3**: Detailed table-level status with drill-down capability
- **FR4.4**: Historical batch analysis with performance metrics

### FR5: Remediation Workflow Management
- **FR5.1**: Simulated remediation action execution (approval workflow)
- **FR5.2**: Track workflow state: Pending → Escalated → Approved → Executed → Verified
- **FR5.3**: Audit trail of all remediation actions with timestamps
- **FR5.4**: Generate remediation success reports

### FR6: Data Export & Reporting
- **FR6.1**: Export filtered views as CSV
- **FR6.2**: Generate operational reports (health summary, error analysis)
- **FR6.3**: Support scheduled report generation

## Non-Functional Requirements

### NF1: Performance
- **Dashboard load time**: < 2 seconds (single HTML file)
- **Data filtering**: Responsive filter updates (< 500ms)
- **Chart rendering**: Smooth interactions with 10,000+ data points

### NF2: Scalability
- Support monitoring of up to 50 mirrored databases
- Handle up to 10,000+ tables per database
- Manage 1+ year of historical replication data

### NF3: Availability
- Offline-first architecture (works without internet connection)
- Portable standalone HTML file for accessibility
- No external service dependencies

### NF4: Usability
- Intuitive multi-page navigation
- Consistent design system (Tailwind CSS)
- Accessible color schemes and contrast ratios
- Responsive layout for 1024px+ screens

### NF5: Data Security
- No persistent external storage of sensitive data
- JSON/CSV data files stored locally only
- Sanitized error messages (no connection strings)

### NF6: Maintainability
- Clear separation of concerns (data, logic, visualization)
- Fact and dimension table modeling
- Documented data transformation pipelines
- TypeScript type safety throughout

## Data Requirements

### Input Data Sources (Simulated)
1. **Mirror Configuration**: Database names, source type (SQL Server/PostgreSQL), scope
2. **Table Replication Status**: Table name, schema, row count, last sync timestamp, status
3. **Error Events**: Error type, occurrence count, affected tables, timestamps
4. **CDC Metadata**: Schema version, column changes, timestamp
5. **Batch History**: Batch ID, tables processed, success/failure counts, throughput

### Output Artifacts
- **Interactive Dashboard HTML**: Standalone single-file application
- **Data Snapshots**: JSON/CSV exports at analysis points
- **Remediation Scripts**: SQL DDL for schema synchronization
- **Status Reports**: Summary metrics and trend analysis

## Success Criteria

### Demonstration Criteria (MVP)
- [ ] Dashboard displays mock replication health across 5+ databases
- [ ] Table-level status filtering works across multiple dimensions
- [ ] Error classification page shows categorized failure types
- [ ] CDC remediation workflow demonstrates status state transitions
- [ ] Batch history analysis reveals performance patterns

### Operational Criteria
- [ ] Identify and prioritize 50+ simulated error events
- [ ] Generate SQL remediation scripts for 10+ schema change scenarios
- [ ] Support data refresh without code changes (JSON/CSV updates)
- [ ] Deploy to GitHub Pages for accessibility

### Quality Criteria
- [ ] All visualizations render correctly on Chrome, Firefox, Safari
- [ ] Dashboard remains responsive with 1 year of historical data
- [ ] Type safety maintained across TypeScript codebase
- [ ] Data model clearly separates facts, dimensions, and calculations

## Constraints & Assumptions

### Constraints
- **No live connections**: All data is simulated/provided locally
- **No persistent backend**: Standalone HTML file only
- **Cross-platform**: macOS compatible (primary development environment)
- **No proprietary tools**: React/TypeScript/Python open-source stack only
- **No external dependencies**: All runtime dependencies bundled in single HTML

### Assumptions
- Simulated datasets represent realistic replication failure patterns
- End users have familiarity with SQL and database concepts
- Data refresh occurs offline (manual CSV/JSON updates)
- Deployment via GitHub Pages with static file hosting

## Roadmap & Phasing

### Phase 1: MVP (Documentation + Data Model)
- Define business requirements ✓ (this document)
- Document solution architecture
- Design fact/dimension data model
- Create simulated dataset schemas

### Phase 2: Data & ETL
- Build Python data generation scripts
- Create CSV/JSON sample datasets (5+ databases, 100+ tables)
- Implement data transformation pipelines
- Validate data quality

### Phase 3: Dashboard Implementation
- Build React component library
- Implement 4 main dashboard pages
- Integrate Recharts visualizations
- Add filtering and drill-down capabilities

### Phase 4: Advanced Features
- CDC G07 remediation workflow
- Batch history analysis engine
- Operational alerts simulation
- Export and reporting features

### Phase 5: Deployment & Documentation
- Deploy to GitHub Pages
- Create operational runbooks
- Document deployment procedures
- Gather feedback and iterate

## Glossary

| Term | Definition |
|------|-----------|
| **Mirrored Database** | A cloud copy of on-premises database maintained by Fabric replication service |
| **Replication Health** | Percentage of tables successfully synchronized (failed tables / total tables) |
| **Table Status** | Current state of a table's replication: Running, Failed, Stale (> 1 hour old) |
| **G07 Error** | CDC schema change error when source schema diverges from target schema |
| **Data Drift** | Situation where target table differs from source (data or schema) |
| **MTTR** | Mean Time To Repair; average time to resolve replication failures |
| **CDC** | Change Data Capture; mechanism for tracking database changes |
| **DataOps** | Data operations; discipline of managing data pipelines and quality |
| **Remediation** | Process of fixing replication errors (schema sync, error reset, etc.) |

---

**Document Version**: 1.0  
**Last Updated**: 2026-12-22  
**Status**: Approved for Implementation
