# Fabric Mirroring Monitor

**Microsoft Fabric | Data Engineering & Operational Analytics Case Study**

An end-to-end DataOps and operational analytics case study demonstrating synthetic data integration, dimensional modeling, table-level replication monitoring, error analysis, and simulated remediation workflows for Microsoft Fabric Mirrored Databases.

![Microsoft Fabric](https://img.shields.io/badge/Microsoft-Fabric-117865?style=flat-square)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-22B5BF?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Deployment-GitHub_Pages-222222?style=flat-square&logo=github&logoColor=white)
![Data](https://img.shields.io/badge/Data-100%25_Synthetic-0D9488?style=flat-square)
![Validation](https://img.shields.io/badge/KPI_Validation-18%2F18-16A34A?style=flat-square)

**12 mirrored databases · 432 monitored tables · 4,752 historical snapshots · 18 validated KPIs**

---

## Project Overview

Database-level replication status can appear healthy even when individual tables are stale or have failed to synchronize. Delayed error detection, schema drift, manual remediation, and limited historical visibility make it difficult to understand operational issues and prioritize recovery.

Fabric Mirroring Monitor demonstrates a centralized approach to monitoring replication health at table level, investigating error patterns, tracking batch performance, and managing simulated remediation workflows through an interactive analytics application.

### Key Objectives

- Consolidate replication status across workspaces, mirrored databases, and tables.
- Identify table-level failures and freshness issues that database-level monitoring may miss.
- Classify replication errors, including CDC schema-change scenarios.
- Demonstrate SQL remediation suggestions and approval tracking without executing SQL.
- Analyze historical replication and batch performance using a reproducible synthetic dataset.
- Automate data validation, application build, and static deployment.

## Live Demo

[![Live Demo](https://img.shields.io/badge/LIVE%20DEMO-VIEW%20DASHBOARD-0D9488?style=for-the-badge)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

The dashboard is publicly accessible without installation and uses entirely synthetic data.

---

## ✨ Key Features

| Feature | Description | Business Value |
| --- | --- | --- |
| 📊 **Replication Health Monitoring** | 10+ KPI cards and interactive status filters | Centralized operational visibility |
| 🔍 **Table-Level Analytics** | Drill down into 432 monitored tables | Identify hidden replication issues |
| 🚨 **Error Classification** | 10 error categories, including G07 CDC schema changes | Prioritize investigation and recovery |
| 🛠️ **Simulated Remediation** | Generated SQL DDL suggestions, approval tracking, and execution status | Demonstrate structured incident resolution |
| 📈 **Historical Analytics** | Replication snapshots and batch execution history | Identify recurring patterns and performance trends |
| 🎨 **Interactive Visualizations** | Recharts, tooltips, sortable tables, and filters | Explore operational data efficiently |
| ⚡ **Offline-First Application** | Standalone HTML build with no backend requirement | Enable portable demonstrations |
| 🔄 **Automated Deployment** | GitHub Actions validation, build, and GitHub Pages deployment | Reproducible delivery workflow |

## 📌 Project at a Glance

| Category | Metric |
| --- | ---: |
| Mirrored databases | 12 |
| Monitored tables | 432 |
| Fact tables | 3 |
| Dimension tables | 5 |
| Historical snapshots | 4,752 |
| Error events | 37 |
| Error classifications | 10 |
| Batch executions | 100 |
| Total generated rows | 310,000+ |
| Dashboard pages | 6 |
| Reusable React components | 15+ |
| KPI validation | 18/18 |

Figures reflect the documented synthetic dataset and project implementation, not live Microsoft Fabric telemetry.

---

## 📸 Dashboard Preview

### 01. Status Overview

Centralized replication health, KPI cards, success rates, error distribution, and database-level filtering.

[![Status Overview](docs/assets/status-overview.png)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

### 02. Replication Monitoring

Table-level replication status, data freshness, row counts, and processing throughput with sortable and filterable tables.

[![Replication Monitoring](docs/assets/replication.png)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

### 03. Error Analysis & Recovery

Categorized error events, including G07 CDC schema-change scenarios, with error age, occurrence frequency, and recovery status.

[![Error Analysis and Recovery](docs/assets/errors--recovery15.png)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

### 04. Remediation Center

Simulated operational workflows featuring generated SQL suggestions, approval tracking, and execution status. No actual database changes are performed.

[![Remediation Center](docs/assets/remediation.png)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

### 05. Batch Performance

Historical batch execution patterns, success rates, processing throughput, and performance trends.

[![Batch Performance](docs/assets/batch-monitoring.png)](https://minhphan0302.github.io/fabric-mirroring-monitor/)

---

## 🌐 Interactive Demo

[Launch the interactive dashboard](https://minhphan0302.github.io/fabric-mirroring-monitor/)

### Explore the Application

| Module | What to Explore |
| --- | --- |
| Status Overview | Inspect overall health, error distribution, and KPI filters |
| Replication Monitoring | Select a database and investigate individual table status |
| Error Analysis | Explore G07 and other error categories and their recovery status |
| Remediation Center | Review generated SQL and simulated approval and resolution states |
| Batch Performance | Compare historical execution outcomes and throughput |

**Suggested walkthrough:** Start with overall health, filter to a mirrored database, identify a table-level issue, inspect the associated error, and review the proposed remediation. Then explore batch history to understand operational trends.

### Local Development

```bash
git clone https://github.com/Minhphan0302/fabric-mirroring-monitor.git
cd fabric-mirroring-monitor

npm install
npm run dev
```

Open the local URL printed by Vite.

```bash
npm run build
npm run preview
```

The documented standalone build artifact is `dist/Interactive_Report.html`, which can be opened directly in a browser for offline demonstrations.

---

## 🏗️ Solution Architecture

```mermaid
graph TB
    subgraph "Data Engineering"
        A["Synthetic Data<br/>Generation<br/>(Python)"]
        B["Fact & Dimension<br/>Tables<br/>(Star Schema)"]
        C["Transformation<br/>Pipeline<br/>(Python + JSON)"]
    end
    subgraph "Analytics Engine"
        D["TypeScript<br/>Analytics Layer"]
        E["KPI Calculations<br/>& Aggregations"]
        F["Filter Context<br/>& State Management"]
    end
    subgraph "Frontend"
        G["React Dashboard<br/>(TypeScript + Tailwind)"]
        H["Recharts<br/>Visualizations"]
        I["Interactive<br/>Tables & Filters"]
    end
    subgraph "Deployment"
        J["GitHub Actions<br/>CI/CD Pipeline"]
        K["Vite Build<br/>Optimization"]
        L["GitHub Pages<br/>Static Hosting"]
    end
    A -->|reproducible| B
    B -->|transform| C
    C -->|load| D
    D -->|calculate| E
    E -->|provide| F
    F -->|consume| G
    G -->|render| H
    G -->|display| I
    H -->|trigger| J
    J -->|optimize| K
    K -->|deploy| L
```

The solution separates synthetic data generation, transformation, analytical calculations, interactive presentation, and deployment. The browser consumes prepared runtime datasets; no live Fabric API or database connection is required.

### Data Integration Pipeline

1. **Source generation:** Python generates reproducible synthetic data using random seed 42.
2. **Dimensional modeling:** Fact and dimension tables represent replication status, error events, and batch executions.
3. **Transformation:** Python normalizes source tables and prepares runtime JSON datasets.
4. **Analytics:** TypeScript loads data, calculates KPIs, and applies filter context.
5. **Presentation:** React and Recharts render interactive dashboards and simulated operational workflows.

```text
data/demo/
├── dim_workspaces
├── dim_mirrors
├── dim_tables
├── dim_errors
├── dim_dates
├── fact_replication_status
├── fact_error_events
└── fact_batch_executions
         ↓
scripts/transform_synthetic_data.py
         ↓
data/demo/runtime/
├── replication_current.json
├── replication_history.json
├── replication_error_log.json
├── stg_replication_status.json
└── ...
         ↓
src/data.ts
         ↓
React Dashboard
```

### Regenerate Synthetic Data

```bash
python3 scripts/generate_synthetic_data.py
python3 scripts/transform_synthetic_data.py
npm run build
```

### Automated CI/CD

Changes pushed to GitHub are processed by GitHub Actions, which installs dependencies, performs compilation and validation, builds the standalone application with Vite, and deploys the static artifact to GitHub Pages.

## 📊 Dimensional Data Model

The model uses a star-schema-inspired design to separate operational events from descriptive dimensions.

### Fact Tables

| Table | Purpose |
| --- | --- |
| `fact_replication_status` | Current and historical replication observations |
| `fact_error_events` | Error occurrences and resolution lifecycle |
| `fact_batch_executions` | Batch execution and throughput records |

### Dimension Tables

| Table | Purpose |
| --- | --- |
| `dim_workspaces` | Workspace and organizational context |
| `dim_mirrors` | Mirrored database configuration |
| `dim_tables` | Table metadata and schemas |
| `dim_errors` | Error type definitions |
| `dim_dates` | Date attributes for historical analytics |

### Representative Operational Findings

| Metric | Synthetic Result |
| --- | ---: |
| Current table observations | 432 |
| Historical snapshots | 4,752 |
| Error events | 37 |
| Open / resolved errors | 15 / 22 |
| Replication success rate | 98.61% |
| Replicated rows (current state) | 1.98 billion |
| Cumulative processed data | 1.14 TB |

The results illustrate how table-level monitoring and error lifecycle analysis can support incident prioritization. These are demonstration figures, not measured outcomes from a live environment.

---

## 📚 Technical Documentation

| Document | Description |
| --- | --- |
| [Data Model](docs/data-model.md) | Schema definitions, table structures, and KPI logic |
| [Solution Architecture](docs/solution-architecture.md) | System design, components, and data flows |
| [Validation Results](docs/validation-results.md) | Data quality checks and KPI reconciliation |

## 🧪 Testing & Validation

The original project documents 18 KPI verifications and automated test suites covering synthetic data and application logic.

| Validation Area | Coverage |
| --- | --- |
| Data integrity | Primary keys, foreign keys, and orphan records |
| Reproducibility | Fixed random seed (42) |
| KPI calculations | 18 documented KPI checks |
| Temporal consistency | Timestamp format and historical records |
| Application quality | TypeScript compilation and automated tests |
| Deployment | Build and validation within the CI/CD workflow |

```bash
npm run test
npm run test:watch
npm run test:ui
npm run build
```

### Documented Build & Performance Results

| Metric | Reported Result |
| --- | ---: |
| Build time | ~30 seconds |
| Dashboard load | < 1.5 seconds |
| Filter response | < 250 ms |
| Compressed bundle | 3.3 MB |
| KPI validation | 18/18 |

These are previously documented project results; performance depends on the environment and has not been re-benchmarked for this README update.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| --- | --- |
| Platform Context | Microsoft Fabric Mirrored Databases (simulated) |
| Data Engineering | Python 3.11+, JSON |
| Data Modeling | Fact and dimension tables, star schema |
| Analytics Engine | TypeScript 5.7 |
| Frontend | React 18.3, Tailwind CSS 3.4 |
| Visualization | Recharts 2.15, Lucide React |
| Build & Testing | Vite 6, Node.js, Vitest, Playwright |
| CI/CD & Hosting | GitHub Actions, GitHub Pages |

## 🛡️ Data Privacy & Limitations

This portfolio case study uses **100% synthetic data** generated by Python. The standalone application demonstrates operational analytics patterns rather than connecting to an actual Microsoft Fabric environment.

- No production database connections, real company data, or live credentials are required.
- Error classification, schema-change detection, SQL remediation suggestions, and approval workflows are simulated.
- The application does not execute SQL, perform live schema introspection, or modify real databases.
- Dashboard filtering, charts, and interactive workflows run locally in the browser.
- Results describe synthetic scenarios and should not be interpreted as production monitoring or operational guarantees.

---

## 👨‍💻 Author

**Minh Phan**

Business Intelligence · Data Analytics · Data Engineering · DataOps · Operational Analytics

Microsoft Fabric · SQL · Python · TypeScript · React · GitHub Actions

[GitHub Profile](https://github.com/Minhphan0302)
