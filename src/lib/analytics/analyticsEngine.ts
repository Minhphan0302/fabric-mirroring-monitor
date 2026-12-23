/**
 * Analytical Functions
 * 
 * Implements advanced analytics:
 * - Time-series trends
 * - Database and table comparisons
 * - Error analysis
 * - Historical status changes
 */

import {
  TrendData,
  ErrorTrend,
  BatchTrend,
  MirrorComparison,
  TableComparison,
  StatusChange,
  ErrorAnalysis,
  FilterContext,
  TimeSeriesPoint,
  CachedDimensions,
  IndexedFactData,
  ReplicationStatusSnapshot,
  ErrorEvent,
  BatchExecution,
} from './types';

// ============================================================================
// ANALYTICS ENGINE CLASS
// ============================================================================

export class AnalyticsEngine {
  constructor(
    private dimensions: CachedDimensions,
    private facts: IndexedFactData,
  ) {}

  // ============================================================================
  // TIME-SERIES TRENDS
  // ============================================================================

  /**
   * Get replication health trends over time
   * Returns daily aggregates of healthy, warning, failed tables
   */
  getReplicationTrends(filter?: FilterContext): TrendData {
    const snapshots = this.getAllSnapshotsByDate(filter);
    const dateMap = new Map<string, { healthy: number; warning: number; failed: number }>();

    // Aggregate by date
    snapshots.forEach(snapshot => {
      const date = snapshot.last_sync_time.split('T')[0];
      if (!dateMap.has(date)) {
        dateMap.set(date, { healthy: 0, warning: 0, failed: 0 });
      }

      const counts = dateMap.get(date)!;
      if (snapshot.status === 'RUNNING') {
        counts.healthy++;
      } else if (snapshot.status === 'STALE') {
        counts.warning++;
      } else {
        counts.failed++;
      }
    });

    // Convert to time series
    const dates = Array.from(dateMap.keys()).sort();
    const healthy: TimeSeriesPoint[] = [];
    const warning: TimeSeriesPoint[] = [];
    const failed: TimeSeriesPoint[] = [];
    const overallHealth: TimeSeriesPoint[] = [];

    dates.forEach(date => {
      const counts = dateMap.get(date)!;
      const total = counts.healthy + counts.warning + counts.failed;
      const healthPercent = total > 0 ? (counts.healthy / total) * 100 : 0;

      healthy.push({ timestamp: date, value: counts.healthy });
      warning.push({ timestamp: date, value: counts.warning });
      failed.push({ timestamp: date, value: counts.failed });
      overallHealth.push({ timestamp: date, value: healthPercent });
    });

    return { healthy, warning, failed, overallHealth };
  }

  /**
   * Get error trends over time
   * Returns daily counts of new, open, and resolved errors
   */
  getErrorTrends(filter?: FilterContext): ErrorTrend[] {
    const errorEvents = this.getFilteredErrorEvents(filter);
    const dateMap = new Map<string, { total: number; resolved: number; open: number }>();

    errorEvents.forEach(event => {
      const date = event.occurred_at.split('T')[0];
      if (!dateMap.has(date)) {
        dateMap.set(date, { total: 0, resolved: 0, open: 0 });
      }

      const counts = dateMap.get(date)!;
      counts.total++;
      if (event.is_resolved) {
        counts.resolved++;
      } else {
        counts.open++;
      }
    });

    return Array.from(dateMap.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, counts]) => ({
        timestamp: date,
        errorCount: counts.total,
        resolvedCount: counts.resolved,
        openCount: counts.open,
      }));
  }

  /**
   * Get batch execution trends
   * Returns daily average success rate, duration, and volume
   */
  getBatchTrends(filter?: FilterContext): BatchTrend[] {
    const batches = this.getFilteredBatches(filter);
    const dateMap = new Map<string, { successRate: number[]; duration: number[]; volume: number[] }>();

    batches.forEach(batch => {
      const date = batch.batch_start_time.split('T')[0];
      if (!dateMap.has(date)) {
        dateMap.set(date, { successRate: [], duration: [], volume: [] });
      }

      const data = dateMap.get(date)!;
      data.successRate.push(batch.success_rate);
      data.duration.push(batch.duration_seconds);
      data.volume.push(batch.bytes_transferred);
    });

    return Array.from(dateMap.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, data]) => ({
        timestamp: date,
        successRate: data.successRate.reduce((a, b) => a + b, 0) / data.successRate.length,
        averageDuration: data.duration.reduce((a, b) => a + b, 0) / data.duration.length,
        volumeBytes: data.volume.reduce((a, b) => a + b, 0),
      }));
  }

  // ============================================================================
  // COMPARISONS
  // ============================================================================

  /**
   * Compare all mirrored databases
   * Returns metrics per mirror
   */
  getMirrorComparisons(filter?: FilterContext): MirrorComparison[] {
    const latestSnapshots = this.getLatestSnapshots(filter);
    const mirrorMetrics = new Map<string, { health: number[]; errors: number; batches: BatchExecution[] }>();

    // Build mirror metrics from replication status
    latestSnapshots.forEach(snapshot => {
      if (!mirrorMetrics.has(snapshot.mirror_id)) {
        mirrorMetrics.set(snapshot.mirror_id, { health: [], errors: 0, batches: [] });
      }

      const metrics = mirrorMetrics.get(snapshot.mirror_id)!;
      metrics.health.push(snapshot.status === 'RUNNING' ? 100 : snapshot.status === 'STALE' ? 50 : 0);
    });

    // Add error counts
    const errorEvents = this.getFilteredErrorEvents(filter);
    errorEvents.forEach(event => {
      if (mirrorMetrics.has(event.mirror_id)) {
        mirrorMetrics.get(event.mirror_id)!.errors++;
      }
    });

    // Add batch data
    const batches = this.getFilteredBatches(filter);
    batches.forEach(batch => {
      if (mirrorMetrics.has(batch.mirror_id)) {
        mirrorMetrics.get(batch.mirror_id)!.batches.push(batch);
      }
    });

    // Convert to comparison format
    return Array.from(mirrorMetrics.entries()).map(([mirrorId, metrics]) => {
      const mirror = this.dimensions.mirrorMap.get(mirrorId);
      const mirrorName = mirror?.mirror_name || 'Unknown';

      const healthRate =
        metrics.health.length > 0 ? metrics.health.reduce((a, b) => a + b, 0) / metrics.health.length / 100 : 0;

      let batchSuccessRate = 0;
      if (metrics.batches.length > 0) {
        batchSuccessRate = metrics.batches.reduce((sum, b) => sum + b.success_rate, 0) / metrics.batches.length;
      }

      const dataVolumeGB = metrics.batches.reduce((sum, b) => sum + b.bytes_transferred, 0) / (1024 * 1024 * 1024);

      let avgLag = 0;
      const runningSnapshots = latestSnapshots.filter(
        s => s.mirror_id === mirrorId && s.status === 'RUNNING',
      );
      if (runningSnapshots.length > 0) {
        avgLag = runningSnapshots.reduce((sum, s) => sum + s.replication_lag, 0) / runningSnapshots.length;
      }

      return {
        mirror_id: mirrorId,
        mirror_name: mirrorName,
        healthRate,
        errorCount: metrics.errors,
        avgLag,
        batchSuccessRate,
        dataVolumeGB,
      };
    });
  }

  /**
   * Compare tables (unhealthy or specific filter)
   * Returns detailed metrics per table
   */
  getTableComparisons(filter?: FilterContext): TableComparison[] {
    const latestSnapshots = this.getLatestSnapshots(filter);

    return latestSnapshots.map(snapshot => {
      const table = this.dimensions.tableMap.get(snapshot.table_id);
      const mirror = this.dimensions.mirrorMap.get(snapshot.mirror_id);

      // Count errors for this table
      const tableErrors = this.facts.errorEventsByTableId.get(snapshot.table_id) || [];

      return {
        table_id: snapshot.table_id,
        table_name: table?.table_name || 'Unknown',
        mirror_name: mirror?.mirror_name || 'Unknown',
        schema_name: table?.schema_name || 'Unknown',
        status: snapshot.status,
        lag: snapshot.replication_lag,
        freshness: snapshot.freshness_minutes,
        errorCount: tableErrors.length,
      };
    });
  }

  // ============================================================================
  // ERROR ANALYSIS
  // ============================================================================

  /**
   * Analyze errors by type/category
   * Returns metrics per error code
   */
  getErrorAnalysis(filter?: FilterContext): ErrorAnalysis[] {
    const errorEvents = this.getFilteredErrorEvents(filter);
    const errorMap = new Map<string, ErrorEvent[]>();

    // Group by error code
    errorEvents.forEach(event => {
      if (!errorMap.has(event.error_code)) {
        errorMap.set(event.error_code, []);
      }
      errorMap.get(event.error_code)!.push(event);
    });

    // Convert to analysis format
    return Array.from(errorMap.entries()).map(([errorCode, events]) => {
      // Find unique affected tables
      const affectedTables = new Set(events.map(e => e.table_id)).size;

      // Calculate average resolution time (resolved only)
      const resolvedEvents = events.filter(e => e.is_resolved && e.resolved_at && e.first_detected_at);
      let avgResolutionTime: number | null = null;
      if (resolvedEvents.length > 0) {
        const times = resolvedEvents.map(e => {
          const start = new Date(e.first_detected_at).getTime();
          const end = new Date(e.resolved_at!).getTime();
          return (end - start) / (1000 * 60); // Convert to minutes
        });
        avgResolutionTime = times.reduce((a, b) => a + b, 0) / times.length;
      }

      // Remediation rate
      const remediatedCount = events.filter(e => e.is_resolved).length;
      const remediationRate = (remediatedCount / events.length) * 100;

      // G07 specific: check for SQL scripts
      const g07HasSQLScript = events.some(e => e.error_code === 'G07' && e.remediation_script);

      // Most recent occurrence
      const mostRecentOccurrence = events
        .map(e => e.last_detected_at)
        .sort()
        .reverse()[0];

      return {
        errorCode,
        errorName: events[0].error_name,
        occurrences: events.length,
        affectedTables,
        severity: events[0].severity,
        avgResolutionTime,
        remediationRate,
        g07HasSQLScript,
        mostRecentOccurrence,
      };
    });
  }

  // ============================================================================
  // STATUS CHANGE HISTORY
  // ============================================================================

  /**
   * Track status changes for a table over time
   * Returns chronological status transitions
   */
  getTableStatusHistory(tableId: string): StatusChange[] {
    const snapshots = this.facts.replicationStatusByTableId.get(tableId) || [];
    if (snapshots.length === 0) {
      return [];
    }

    // Sort by timestamp
    const sorted = snapshots.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    const changes: StatusChange[] = [];
    let previousStatus: string | null = null;
    let previousTime: Date | null = null;

    sorted.forEach(snapshot => {
      if (snapshot.status !== previousStatus) {
        const table = this.dimensions.tableMap.get(tableId);
        const mirror = this.dimensions.mirrorMap.get(snapshot.mirror_id);

        const durationInPreviousStatus = previousTime
          ? (new Date(snapshot.timestamp).getTime() - previousTime.getTime()) / (1000 * 60)
          : undefined;

        changes.push({
          table_id: tableId,
          table_name: table?.table_name || 'Unknown',
          mirror_name: mirror?.mirror_name || 'Unknown',
          fromStatus: previousStatus as any,
          toStatus: snapshot.status,
          timestamp: snapshot.timestamp,
          durationInPreviousStatus,
        });

        previousStatus = snapshot.status;
        previousTime = new Date(snapshot.timestamp);
      }
    });

    return changes;
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Get all replication snapshots (not just latest)
   */
  private getAllSnapshotsByDate(filter?: FilterContext): ReplicationStatusSnapshot[] {
    let snapshots = Array.from(this.facts.replicationStatusByTableId.values()).flat();

    if (!filter) {
      return snapshots;
    }

    if (filter.mirrorIds?.length) {
      const mirrorSet = new Set(filter.mirrorIds);
      snapshots = snapshots.filter(s => mirrorSet.has(s.mirror_id));
    }

    if (filter.tableIds?.length) {
      const tableSet = new Set(filter.tableIds);
      snapshots = snapshots.filter(s => tableSet.has(s.table_id));
    }

    if (filter.dateRange) {
      snapshots = snapshots.filter(s => {
        const snapshotDate = s.last_sync_time.split('T')[0];
        return snapshotDate >= filter.dateRange!.start && snapshotDate <= filter.dateRange!.end;
      });
    }

    return snapshots;
  }

  /**
   * Get latest snapshots
   */
  private getLatestSnapshots(filter?: FilterContext): ReplicationStatusSnapshot[] {
    let snapshots = Array.from(this.facts.replicationStatusLatest.values());

    if (!filter) {
      return snapshots;
    }

    if (filter.mirrorIds?.length) {
      const mirrorSet = new Set(filter.mirrorIds);
      snapshots = snapshots.filter(s => mirrorSet.has(s.mirror_id));
    }

    if (filter.tableIds?.length) {
      const tableSet = new Set(filter.tableIds);
      snapshots = snapshots.filter(s => tableSet.has(s.table_id));
    }

    if (filter.statusFilters?.length) {
      const statusSet = new Set(filter.statusFilters);
      snapshots = snapshots.filter(s => statusSet.has(s.status));
    }

    return snapshots;
  }

  /**
   * Get filtered error events
   */
  private getFilteredErrorEvents(filter?: FilterContext): ErrorEvent[] {
    let events = Array.from(this.facts.errorEventsByErrorCode.values()).flat();

    if (!filter) {
      return events;
    }

    if (filter.mirrorIds?.length) {
      const mirrorSet = new Set(filter.mirrorIds);
      events = events.filter(e => mirrorSet.has(e.mirror_id));
    }

    if (filter.tableIds?.length) {
      const tableSet = new Set(filter.tableIds);
      events = events.filter(e => tableSet.has(e.table_id));
    }

    if (filter.errorCodes?.length) {
      const codeSet = new Set(filter.errorCodes);
      events = events.filter(e => codeSet.has(e.error_code));
    }

    if (filter.isResolved !== undefined) {
      events = events.filter(e => e.is_resolved === filter.isResolved);
    }

    if (filter.dateRange) {
      events = events.filter(e => {
        const eventDate = e.occurred_at.split('T')[0];
        return eventDate >= filter.dateRange!.start && eventDate <= filter.dateRange!.end;
      });
    }

    return events;
  }

  /**
   * Get filtered batch executions
   */
  private getFilteredBatches(filter?: FilterContext): BatchExecution[] {
    let batches = Array.from(this.facts.batchExecutionsByMirrorId.values()).flat();

    if (!filter) {
      return batches;
    }

    if (filter.mirrorIds?.length) {
      const mirrorSet = new Set(filter.mirrorIds);
      batches = batches.filter(b => mirrorSet.has(b.mirror_id));
    }

    if (filter.dateRange) {
      batches = batches.filter(b => {
        const batchDate = b.batch_start_time.split('T')[0];
        return batchDate >= filter.dateRange!.start && batchDate <= filter.dateRange!.end;
      });
    }

    return batches;
  }
}
