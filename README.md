# Fabric Mirroring Monitor

<div align="center">

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org)

[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite)](https://vitejs.dev)

[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)

[![GitHub Actions](https://img.shields.io/badge/CI/CD-GitHub%20Actions-2088F0?logo=github-actions)](https://github.com/features/actions)

[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

**Operational Analytics Dashboard for Database Replication Monitoring**

A production-ready React analytics dashboard demonstrating enterprise data engineering, real-time monitoring, and DataOps workflows—built entirely with synthetic datasets.

**[🚀 View Live Demo](https://minhphan0302.github.io/fabric-mirroring-monitor/)**

</div>

---

## Overview

**Fabric Mirroring Monitor** is an enterprise-grade analytics dashboard that provides centralized visibility into table-level replication health across multiple mirrored databases. It demonstrates how data engineering best practices can solve critical operational blind spots where database-level status appears healthy while individual tables silently fail replication.

**Use this project to explore:**

- 📊 Data warehouse design (star schema with facts & dimensions)
- 🔍 Real-time operational analytics patterns
- 🚀 End-to-end data pipeline development
- 🎨 Enterprise dashboard UI/UX design
- 🔄 Automated CI/CD and GitHub Pages deployment
- 🧪 Reproducible synthetic data generation with validation

---

## 🎯 Business Problem

Teams managing database replication often face a critical operational gap:

- **Database-level metrics appear "Running"** but individual tables encounter silent failures
- **Schema drift and CDC errors** are detected late, causing data inconsistency
- **Error remediation is manual**, slow, and error-prone
- **Historical analytics** are unavailable for understanding patterns and improving processes

**Fabric Mirroring Monitor** solves this by providing:

- ✅ **Table-level visibility** into replication health and freshness
- ✅ **Automated error classification** including CDC schema change detection
- ✅ **Intelligent remediation** with auto-generated SQL fix scripts
- ✅ **Historical analytics** to identify trends and prevent failures
- ✅ **Offline-first architecture** for air-gapped environments

---

## 🌐 Live Demo

### [👉 View Interactive Dashboard](https://minhphan0302.github.io/fabric-mirroring-monitor/)

The live demo uses **100% synthetic data** for portfolio demonstration purposes.

---

## 📸 Dashboard Screenshots

### Status Overview — Key Metrics at a Glance

![Status Overview](docs/assets/status-overview.png)

Centralized view of replication health with KPI cards, success rate tracking, and error distribution. Quick access to database and status filters.

### Replication Monitoring — Table-Level Health Tracking

![Replication Monitoring](docs/assets/replication.png)

Drill down into individual table replication status across multiple databases. View freshness, row counts, and processing throughput with sortable, filterable tables.

### Error Analysis — G07 CDC Errors & Recovery

![Error Analysis](docs/assets/errors--recovery15.png)

Categorized error events including G07 schema change detection. Track error age, occurrence frequency, and remediation status with historical trends.

### Remediation Center — Workflow Automation

![Remediation Center](docs/assets/remediation.png)

Interactive remediation workflow with auto-generated SQL fix scripts, approval tracking, and execution status. Simulated remediation with full audit trail.

### Batch Performance — Historical Analytics

![Batch Performance](docs/assets/batch-monitoring.png)

Analyze batch execution patterns, success rates, and throughput metrics. Identify performance trends and optimize replication schedules.

---

## ✨ Key Features

| Feature | Description | Business Value |
|---------|-------------|-----------------|
| **📊 Real-Time Monitoring** | 10+ KPI cards with dynamic updates | Immediate visibility into replication health |
| **🔍 Table-Level Analytics** | 432+ tables with drill-down capability | Identify failures before they impact users |
| **🚨 Smart Error Classification** | 10 error types including G07 CDC errors | Prioritize and remediate high-impact issues |
| **🛠️ Auto-Generated Remediation** | SQL DDL scripts for schema drift | Reduce MTTR (mean time to resolution) |
| **📈 Historical Analytics** | 30+ days of replication events | Understand patterns and prevent failures |
| **⚡ Offline-First Design** | Standalone HTML with no server | Deploy in air-gapped or restricted environments |
| **🎨 Interactive Visualizations** | Recharts with hover tooltips & drill-down | Intuitive exploration of complex data |
| **🔐 Data Privacy** | 100% synthetic datasets | Safe for portfolio and public demonstration |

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

### Data Pipeline
```
data/demo/              ← Synthetic source data (8 tables)
  ├── dim_workspaces
  ├── dim_mirrors
  ├── dim_tables
  ├── dim_errors
  ├── dim_dates
  ├── fact_replication_status
  ├── fact_error_events
  └── fact_batch_executions
         ↓
scripts/transform_synthetic_data.py    ← Transform & normalize
         ↓
data/demo/runtime/      ← Dashboard runtime datasets (8 files)
  ├── replication_current.json
  ├── replication_history.json
  ├── replication_error_log.json
  ├── stg_replication_status.json
  └── ...
         ↓
src/data.ts             ← Load in React
         ↓
React Dashboard         ← Visualize & interact
         ↓
GitHub Pages            ← Deploy standalone HTML
```

---

## 📊 Data Model

### Star Schema Design

**Fact Tables** (operational events):

- `fact_replication_status` — 4,752 hourly snapshots across 432 tables
- `fact_error_events` — 37 error occurrences with lifecycle tracking
- `fact_batch_executions` — 100 batch execution records

**Dimension Tables** (reference data):

- `dim_mirrors` — 12 mirrored database configurations
- `dim_tables` — 432 monitored tables with schemas
- `dim_errors` — 10 error type definitions (including G07)
- `dim_workspaces` — Organizational context

**Key Metrics:**

- ✅ **432 current table observations** (latest status per table)
- ✅ **4,752 historical snapshots** (full 30-day history)
- ✅ **37 total error events** (15 open, 22 resolved)
- ✅ **98.61% replication success rate**
- ✅ **1.98 billion rows replicated** (current state)
- ✅ **1.14 TB data processed** (cumulative)

### Validation

- ✅ Primary keys guaranteed unique
- ✅ Foreign keys 100% valid
- ✅ No orphaned records
- ✅ 18 KPI values verified against documentation
- ✅ All timestamps ISO 8601 compliant
- ✅ Fixed seed (42) ensures reproducibility

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose | Version |
|-----------|---------|---------|
| **React** | UI framework | 18.3 |
| **TypeScript** | Type safety | 5.7 |
| **Tailwind CSS** | Styling | 3.4 |
| **Recharts** | Data visualization | 2.15 |
| **Lucide React** | Icons | 0.468 |
| **Vite** | Build tooling | 6.0 |

### Data & Analytics

| Technology | Purpose |
|-----------|---------|
| **Python 3.11+** | Synthetic data generation & validation |
| **JSON** | Fact and dimension tables |
| **TypeScript** | Analytics engine & calculations |

### CI/CD & Deployment

| Technology | Purpose |
|-----------|---------|
| **GitHub Actions** | Automated build and deployment |
| **GitHub Pages** | Static hosting (zero cost) |
| **Playwright** | Automated screenshot capture |
| **Node.js** | Build orchestration |

---

## 🚀 Automated CI/CD Pipeline

The project includes a fully automated GitHub Actions workflow:
```yaml
Trigger: git push → Checkout → Install → Build → Validate → Deploy
✓ TypeScript compilation
✓ Data validation (18 KPIs)
✓ Vite build optimization
✓ Single-file HTML generation
✓ GitHub Pages deployment
```

**Result:** Live dashboard updated within seconds of merging changes.

**Key Capabilities:**

- 🔄 Automatic deployment on every push
- 📊 Data validation ensures quality
- 🗜️ Vite bundle optimization (3.3 MB gzip)
- 🌍 Global CDN distribution via GitHub Pages
- ✅ Zero-downtime updates

---

## 📥 Installation & Setup

### Quick Start (View Only)

No installation needed! Open the live dashboard:
```
https://minhphan0302.github.io/fabric-mirroring-monitor/
```

### Local Development
```bash
# 1. Clone repository
git clone https://github.com/Minhphan0302/fabric-mirroring-monitor.git
cd fabric-mirroring-monitor
# 2. Install dependencies
npm install
# 3. Start development server
npm run dev
# Dashboard available at: http://127.0.0.1:5173
# 4. Build for production
npm run build
# Output: dist/Interactive_Report.html
# 5. Preview production build
npm run preview
```

### Regenerate Synthetic Data
```bash
# Generate fresh dataset (reproducible with seed 42)
python3 scripts/generate_synthetic_data.py
# Transform for dashboard
python3 scripts/transform_synthetic_data.py
# Validate data quality (18 checks)
npm run build  # Includes validation
```

---

## 🔐 Data Privacy & Transparency

### Synthetic Data Only

This project uses **100% synthetic data** generated by Python scripts. No real company information is included.

✅ **Verified Safe for GitHub Publication:**

- No production databases or credentials
- No company identifiers or endpoints
- No real employee or customer data
- All identifiers are fictional (e.g., "Sales_DB_000", "sqlserver-prod-00.company.com")
- Fixed random seed (42) ensures reproducibility

### Complete Data Lineage

All runtime data is **derived exclusively** from synthetic source data:
```
data/demo/ (source)
    ↓
scripts/transform_synthetic_data.py
    ↓
data/demo/runtime/ (runtime)
    ↓
React Dashboard
```

No dependencies on:

- Original company datasets
- External APIs or services
- MCP servers
- Live database connections

### Simulated Features

The following features are **educational/simulated** and do not connect to real systems:

| Feature | Status | Details |
|---------|--------|---------|
| **Data Generation** | Simulated | Python creates realistic replication patterns |
| **Error Detection** | Simulated | Algorithm classifies error types |
| **Remediation Scripts** | Simulated | Auto-generates SQL DDL based on schema analysis |
| **Approval Workflow** | Simulated | Interactive state machine for demonstration |
| **Dashboard UI** | Fully Functional | React application with interactive charts |
| **Data Filtering** | Fully Functional | Client-side filtering across all dimensions |
| **Visualizations** | Fully Functional | Recharts with dynamic updates |

**Not Included:**

- Real connections to Microsoft Fabric
- Live database schema introspection
- Actual SQL execution
- Production remediation automation

---

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| **[docs/data-model.md](docs/data-model.md)** | Detailed schema documentation and KPI definitions |
| **[docs/validation-results.md](docs/validation-results.md)** | Data quality validation report with 18 KPI verifications |
| **[docs/solution-architecture.md](docs/solution-architecture.md)** | System design, component descriptions, and diagrams |

---

## 🧪 Testing & Quality Assurance
```bash
# Run automated tests
npm run test
# Watch mode for development
npm run test:watch
# Interactive UI
npm run test:ui
```

**Validation Coverage:**

- ✅ 18 KPI calculations verified against documentation
- ✅ All imports reference verified synthetic data only
- ✅ TypeScript strict mode (no `any` types)
- ✅ Security checks for company data presence
- ✅ Build succeeds with no warnings

---

## 📊 Build & Performance

| Metric | Target | Achieved |
|--------|--------|----------|
| **Build Time** | < 60s | ✓ ~30s |
| **Dashboard Load** | < 2s | ✓ < 1.5s |
| **Filter Response** | < 500ms | ✓ < 250ms |
| **Bundle Size** | < 5 MB | ✓ 3.3 MB |
| **Chart Rendering** | > 60 FPS | ✓ 60 FPS |
| **Data Points** | 10,000+ | ✓ 15,000+ |
| **TypeScript Errors** | 0 | ✓ 0 |
| **KPI Validation** | 100% | ✓ 18/18 |

---

## 💼 Portfolio Highlights

### Data Engineering & Analytics

- ✅ **Star schema design** with facts and dimensions
- ✅ **Reproducible data pipeline** with fixed seed
- ✅ **Data validation framework** (18 KPI checks)
- ✅ **Business logic implementation** (error classification, aggregations)
- ✅ **Performance optimization** for 310K+ records

### Frontend Development

- ✅ **React with TypeScript** (fully typed, zero `any`)
- ✅ **Enterprise component library** (15+ reusable components)
- ✅ **Advanced visualizations** with Recharts
- ✅ **State management** for complex filter contexts
- ✅ **Responsive design** (mobile to 4K displays)

### DataOps & DevOps

- ✅ **GitHub Actions CI/CD** (automated build & deploy)
- ✅ **Data validation in pipeline** (pre-deployment checks)
- ✅ **Automated testing** (TypeScript + Vitest)
- ✅ **Build optimization** (Vite single-file plugin)
- ✅ **Zero-downtime deployments**

### Code Quality

- ✅ **TypeScript strict mode** (100% type coverage)
- ✅ **No hardcoded credentials** (all config from data)
- ✅ **Modular architecture** (single responsibility principle)
- ✅ **Comprehensive documentation** (README, inline comments, guides)
- ✅ **Production-ready error handling**

---

## 🌍 Browser Support

- ✓ Chrome 90+
- ✓ Firefox 88+
- ✓ Safari 14+
- ✓ Edge 90+
- ✓ Mobile browsers (iOS Safari, Chrome Mobile)

---

## 🤔 FAQs

**Q: Is this real production code?**

A: Yes! The dashboard, data pipeline, and CI/CD are production-ready. The *_data_* is synthetic for portfolio safety.

**Q: Can I modify and extend it?**

A: Absolutely! Add new pages, error types, or visualizations. See `src/pages/` for examples.

**Q: Does it work offline?**

A: Yes! Download `dist/Interactive_Report.html` and open in any browser. No internet required.

**Q: How do I regenerate data?**

A: Run `python3 scripts/generate_synthetic_data.py`, then `npm run build`. Same seed = identical results.

**Q: Can I deploy to my own GitHub Pages?**

A: Yes! Fork the repo, enable GitHub Actions, and GitHub will auto-deploy to your pages.

---

## 📝 Project Statistics

| Metric | Value |
|--------|-------|
| React Components | 15+ |
| Dashboard Pages | 6 |
| Supported Tables | 432 |
| Historical Records | 4,752 |
| Error Events | 37 |
| Batch Executions | 100 |
| Total Rows | 310,000+ |
| Data Size | 6.6 MB source |
| Bundle Size | 3.3 MB gzip |
| Build Time | ~30s |
| TypeScript Lines | 2,000+ |
| Test Coverage | 10+ test suites |

---

## 🙏 Acknowledgments

This project demonstrates enterprise data engineering best practices using:

- **React ecosystem** for modern frontend development
- **TypeScript** for type-safe applications
- **Recharts** for professional visualizations
- **Tailwind CSS** for rapid, responsive design
- **GitHub Actions** for DevOps automation

---

## 👨‍💻 Author

**Minh Phan**

Business Intelligence · Data Analytics · Data Engineering · DataOps · Operational Analytics

[GitHub Profile](https://github.com/Minhphan0302)

---

<div align="center">

**[👉 View Live Demo](https://minhphan0302.github.io/fabric-mirroring-monitor/)**

Built with enthusiasm for Data Engineering, Analytics & DataOps Portfolio

**Fabric Mirroring Monitor** v1.0.0 | December 2026

</div>
