/**
 * Data Loader
 * 
 * Loads JSON datasets and builds indexed lookups for efficient querying.
 * Implements lazy loading and memoization for performance.
 */

import {
  Workspace,
  Mirror,
  Table,
  ErrorType,
  DateDimension,
  ReplicationStatusSnapshot,
  ErrorEvent,
  BatchExecution,
  CachedDimensions,
  IndexedFactData,
} from './types';

// Runtime detection for Node.js vs Browser
const isNode = typeof window === 'undefined';
let fsModule: any = null;
let pathModule: any = null;

if (isNode) {
  fsModule = require('fs').promises;
  pathModule = require('path');
}

// ============================================================================
// LOADER CLASS
// ============================================================================

export class DataLoader {
  private cachedDimensions: CachedDimensions | null = null;
  private indexedFactData: IndexedFactData | null = null;

  constructor(private dataPath: string = '/data/demo') {}

  /**
   * Load all data and build indices
   */
  async loadAll(): Promise<{ dimensions: CachedDimensions; facts: IndexedFactData }> {
    if (this.cachedDimensions && this.indexedFactData) {
      return { dimensions: this.cachedDimensions, facts: this.indexedFactData };
    }

    const [dimensions, facts] = await Promise.all([
      this.loadAndIndexDimensions(),
      this.loadAndIndexFacts(),
    ]);

    this.cachedDimensions = dimensions;
    this.indexedFactData = facts;

    return { dimensions, facts };
  }

  /**
   * Load and index dimension tables
   */
  private async loadAndIndexDimensions(): Promise<CachedDimensions> {
    const [workspaces, mirrors, tables, errorTypes, dates] = await Promise.all([
      this.loadJSON<Workspace[]>('dim_workspaces.json'),
      this.loadJSON<Mirror[]>('dim_mirrors.json'),
      this.loadJSON<Table[]>('dim_tables.json'),
      this.loadJSON<ErrorType[]>('dim_errors.json'),
      this.loadJSON<DateDimension[]>('dim_dates.json'),
    ]);

    // Index workspaces by ID
    const workspaceById = new Map<string, Workspace>();
    workspaces.forEach(w => workspaceById.set(w.workspace_id, w));

    // Index mirrors by ID and workspace
    const mirrorById = new Map<string, Mirror>();
    const mirrorsByWorkspaceId = new Map<string, Mirror[]>();
    mirrors.forEach(m => {
      mirrorById.set(m.mirror_id, m);
      if (!mirrorsByWorkspaceId.has(m.workspace_id)) {
        mirrorsByWorkspaceId.set(m.workspace_id, []);
      }
      mirrorsByWorkspaceId.get(m.workspace_id)!.push(m);
    });

    // Index tables by ID and mirror
    const tableById = new Map<string, Table>();
    const tablesByMirrorId = new Map<string, Table[]>();
    tables.forEach(t => {
      tableById.set(t.table_id, t);
      if (!tablesByMirrorId.has(t.mirror_id)) {
        tablesByMirrorId.set(t.mirror_id, []);
      }
      tablesByMirrorId.get(t.mirror_id)!.push(t);
    });

    // Index error types by ID
    const errorTypeById = new Map<string, ErrorType>();
    errorTypes.forEach(e => errorTypeById.set(e.error_id, e));

    // Index dates by ID
    const dateById = new Map<number, DateDimension>();
    dates.forEach(d => dateById.set(d.date_id, d));

    return {
      workspaceMap: workspaceById,
      mirrorMap: mirrorById,
      mirrorsByWorkspace: mirrorsByWorkspaceId,
      tableMap: tableById,
      tablesByMirror: tablesByMirrorId,
      errorTypeMap: errorTypeById,
      dateMap: dateById,
    };
  }

  /**
   * Load and index fact tables
   */
  private async loadAndIndexFacts(): Promise<IndexedFactData> {
    const [replicationStatus, errorEvents, batchExecutions] = await Promise.all([
      this.loadJSON<ReplicationStatusSnapshot[]>('fact_replication_status.json'),
      this.loadJSON<ErrorEvent[]>('fact_error_events.json'),
      this.loadJSON<BatchExecution[]>('fact_batch_executions.json'),
    ]);

    // Index replication status by table ID
    const statusByTableId = new Map<string, ReplicationStatusSnapshot[]>();
    replicationStatus.forEach(rs => {
      if (!statusByTableId.has(rs.table_id)) {
        statusByTableId.set(rs.table_id, []);
      }
      statusByTableId.get(rs.table_id)!.push(rs);
    });

    // Find latest snapshot per table (is_latest = true)
    const latestStatusByTableId = new Map<string, ReplicationStatusSnapshot>();
    statusByTableId.forEach((snapshots, tableId) => {
      const latest = snapshots.find(s => s.is_latest === true);
      if (latest) {
        latestStatusByTableId.set(tableId, latest);
      }
    });

    // Index error events by table ID and error code
    const errorEventsByTableId = new Map<string, ErrorEvent[]>();
    const errorEventsByErrorCode = new Map<string, ErrorEvent[]>();
    errorEvents.forEach(e => {
      if (!errorEventsByTableId.has(e.table_id)) {
        errorEventsByTableId.set(e.table_id, []);
      }
      errorEventsByTableId.get(e.table_id)!.push(e);

      if (!errorEventsByErrorCode.has(e.error_code)) {
        errorEventsByErrorCode.set(e.error_code, []);
      }
      errorEventsByErrorCode.get(e.error_code)!.push(e);
    });

    // Index batch executions by mirror ID
    const batchExecutionsByMirrorId = new Map<string, BatchExecution[]>();
    batchExecutions.forEach(b => {
      if (!batchExecutionsByMirrorId.has(b.mirror_id)) {
        batchExecutionsByMirrorId.set(b.mirror_id, []);
      }
      batchExecutionsByMirrorId.get(b.mirror_id)!.push(b);
    });

    return {
      replicationStatusByTableId: statusByTableId,
      replicationStatusLatest: latestStatusByTableId,
      errorEventsByTableId,
      errorEventsByErrorCode,
      batchExecutionsByMirrorId,
    };
  }

  /**
   * Load JSON file from data directory (supports Node.js and Browser)
   */
  private async loadJSON<T>(filename: string): Promise<T> {
    try {
      if (isNode && fsModule && pathModule) {
        // Node.js path
        const filePath = pathModule.resolve(this.dataPath, filename);
        const data = await fsModule.readFile(filePath, 'utf-8');
        return JSON.parse(data) as T;
      } else {
        // Browser path - use fetch
        const response = await fetch(`${this.dataPath}/${filename}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        return await response.json();
      }
    } catch (error) {
      throw new Error(`Failed to load ${filename}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get cached dimensions (must call loadAll first)
   */
  getDimensions(): CachedDimensions {
    if (!this.cachedDimensions) {
      throw new Error('Data not loaded. Call loadAll() first.');
    }
    return this.cachedDimensions;
  }

  /**
   * Get indexed fact data (must call loadAll first)
   */
  getFactData(): IndexedFactData {
    if (!this.indexedFactData) {
      throw new Error('Data not loaded. Call loadAll() first.');
    }
    return this.indexedFactData;
  }
}

// ============================================================================
// SINGLETON INSTANCE & ACCESSOR
// ============================================================================

let loaderInstance: DataLoader | null = null;

export function getDataLoader(dataPath?: string): DataLoader {
  if (!loaderInstance) {
    loaderInstance = new DataLoader(dataPath);
  }
  return loaderInstance;
}
