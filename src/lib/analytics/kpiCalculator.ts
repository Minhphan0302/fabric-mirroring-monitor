/**
 * KPI Calculator
 * 
 * Implements all KPI calculations following documented formulas and granularity rules.
 * Uses cached indices for O(1) lookups on 310K+ records.
 */

import {
  AggregatedMetrics,
  HealthMetrics,
  LatencyMetrics,
  ErrorMetrics,
  RemediationMetrics,
  DataVolumeMetrics,
  BatchMetrics,
  FilterContext,
  IndexedFactData,
  ReplicationStatusSnapshot,
  ErrorEvent,
  BatchExecution,
} from './types';

// ============================================================================
// KPI CALCULATOR CLASS
// ============================================================================

export class KPICalculator {
  constructor(
    private facts: IndexedFactData,
  ) {}

  /**
   * Calculate all KPIs for given filter context
   */
  calculateAll(filter?: FilterContext): AggregatedMetrics {
    return {
      ...this.calculateHealthMetrics(filter),
      ...this.calculateLatencyMetrics(filter),
      ...this.calculateErrorMetrics(filter),
      ...this.calculateRemediationMetrics(filter),
      ...this.calculateDataVolumeMetrics(filter),
      ...this.calculateBatchMetrics(filter),
    };
  }

  /**
   * HEALTH METRICS
   * 
   * Tracks:
   * - Total mirrored databases
   * - Total monitored tables
   * - Healthy, warning, and failed table counts
   * - Replication health rate
   */
  calculateHealthMetrics(filter?: FilterContext): HealthMetrics {
    const latestSnapshots = this.getLatestSnapshots(filter);

    // Count unique mirrors and tables
    const uniqueMirrors = new Set<string>();
    const tableStatusMap = new Map<string, string>();

    latestSnapshots.forEach(snapshot => {
      uniqueMirrors.add(snapshot.mirror_id);
      tableStatusMap.set(snapshot.table_id, snapshot.status);
    });

    const totalDatabases = uniqueMirrors.size;
    const totalTables = tableStatusMap.size;

    // Count by status
    let healthyTables = 0;
    let warningTables = 0;
    let failedTables = 0;

    tableStatusMap.forEach(status => {
      if (status === 'RUNNING') {
        healthyTables++;
      } else if (status === 'STALE') {
        warningTables++;
      } else if (status === 'FAILED') {
        failedTables++;
      }
    });

    const replicationHealthRate = totalTables > 0 ? (healthyTables / totalTables) * 100 : 0;

    return {
      totalDatabases,
      totalTables,
      healthyTables,
      warningTables,
      failedTables,
      replicationHealthRate,
    };
  }

  /**
   * LATENCY METRICS
   * 
   * Tracks:
   * - Current and average replication lag
   * - Maximum lag
   * - Current and average data freshness
   * 
   * Formula: Uses latest snapshots only (is_latest = true)
   */
  calculateLatencyMetrics(filter?: FilterContext): LatencyMetrics {
    const latestSnapshots = this.getLatestSnapshots(filter);

    if (latestSnapshots.length === 0) {
      return {
        currentReplicationLag: 0,
        averageReplicationLag: 0,
        maxReplicationLag: 0,
        currentFreshness: 0,
        averageFreshness: 0,
      };
    }

    // Filter to RUNNING tables for lag calculations
    const runningSnapshots = latestSnapshots.filter(s => s.status === 'RUNNING');

    if (runningSnapshots.length === 0) {
      return {
        currentReplicationLag: 0,
        averageReplicationLag: 0,
        maxReplicationLag: 0,
        currentFreshness: 0,
        averageFreshness: 0,
      };
    }

    // Calculate lag metrics
    const lags = runningSnapshots.map(s => s.replication_lag);
    const avgReplicationLag = lags.reduce((a, b) => a + b, 0) / lags.length;
    const maxReplicationLag = Math.max(...lags);
    const currentReplicationLag = avgReplicationLag; // Use avg as current

    // Calculate freshness metrics (from all latest snapshots)
    const freshnesses = latestSnapshots.map(s => s.freshness_minutes);
    const avgFreshness = freshnesses.reduce((a, b) => a + b, 0) / freshnesses.length;
    const currentFreshness = avgFreshness; // Use avg as current

    return {
      currentReplicationLag,
      averageReplicationLag: avgReplicationLag,
      maxReplicationLag,
      currentFreshness,
      averageFreshness: avgFreshness,
    };
  }

  /**
   * ERROR METRICS
   * 
   * Tracks:
   * - Open (unresolved) and resolved error counts
   * - G07 CDC Schema Change errors
   * - Distribution by category and severity
   * - Critical error count
   */
  calculateErrorMetrics(filter?: FilterContext): ErrorMetrics {
    const errorEvents = this.getFilteredErrorEvents(filter);

    // Count by resolution status
    const openErrors = errorEvents.filter(e => !e.is_resolved).length;
    const resolvedErrors = errorEvents.filter(e => e.is_resolved).length;
    const totalErrors = errorEvents.length;

    // G07 CDC Schema Changes
    const g07ErrorCount = errorEvents.filter(e => e.error_code === 'G07').length;

    // Distribution by category (error_code)
    const errorsByCategory: Record<string, number> = {};
    errorEvents.forEach(e => {
      errorsByCategory[e.error_code] = (errorsByCategory[e.error_code] || 0) + 1;
    });

    // Distribution by severity
    const errorsBySeverity: Record<string, number> = {};
    errorEvents.forEach(e => {
      errorsBySeverity[e.severity] = (errorsBySeverity[e.severity] || 0) + 1;
    });

    // Critical errors
    const criticalErrors = errorEvents.filter(e => e.severity === 'CRITICAL').length;

    return {
      openErrors,
      resolvedErrors,
      totalErrors,
      g07ErrorCount,
      errorsByCategory,
      errorsBySeverity,
      criticalErrors,
    };
  }

  /**
   * REMEDIATION METRICS
   * 
   * Tracks:
   * - Remediation success rate
   * - Average resolution time
   * - Counts of remediated vs unmediated errors
   * - G07 specific remediation rate
   */
  calculateRemediationMetrics(filter?: FilterContext): RemediationMetrics {
    const errorEvents = this.getFilteredErrorEvents(filter);

    // Remediation success rate: resolved / total
    const remediatedErrors = errorEvents.filter(e => e.is_resolved).length;
    const unremediatedErrors = errorEvents.filter(e => !e.is_resolved).length;
    const successRate = errorEvents.length > 0 ? (remediatedErrors / errorEvents.length) * 100 : 0;

    // Average resolution time (for resolved errors only)
    const resolvedWithTime = errorEvents.filter(
      e => e.is_resolved && e.resolved_at && e.first_detected_at,
    );

    let averageResolutionTimeMinutes = 0;
    if (resolvedWithTime.length > 0) {
      const resolutionTimes = resolvedWithTime.map(e => {
        const start = new Date(e.first_detected_at).getTime();
        const end = new Date(e.resolved_at!).getTime();
        return (end - start) / (1000 * 60); // Convert to minutes
      });
      averageResolutionTimeMinutes = resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length;
    }

    // G07 specific: remediation rate (resolved G07 / total G07)
    const g07Events = errorEvents.filter(e => e.error_code === 'G07');
    const g07Remediated = g07Events.filter(e => e.is_resolved).length;
    const g07RemediationRate = g07Events.length > 0 ? (g07Remediated / g07Events.length) * 100 : 0;

    return {
      successRate,
      averageResolutionTimeMinutes,
      remediatedErrors,
      unremediatedErrors,
      g07RemediationRate,
    };
  }

  /**
   * DATA VOLUME METRICS
   * 
   * Tracks:
   * - Total rows replicated
   * - Total bytes transferred
   * - Average throughput
   * - Data volume in gigabytes
   */
  calculateDataVolumeMetrics(filter?: FilterContext): DataVolumeMetrics {
    const batches = this.getFilteredBatches(filter);

    // From batch executions (more reliable)
    const totalRowsReplicated = batches.reduce((sum, b) => sum + b.rows_replicated, 0);
    const totalBytesTransferred = batches.reduce((sum, b) => sum + b.bytes_transferred, 0);

    // Average throughput from batches
    let averageThroughput = 0;
    if (batches.length > 0) {
      const totalThroughput = batches.reduce((sum, b) => sum + b.throughput_rows_per_sec, 0);
      averageThroughput = totalThroughput / batches.length;
    }

    // Convert bytes to gigabytes
    const dataVolumeGigabytes = totalBytesTransferred / (1024 * 1024 * 1024);

    return {
      totalRowsReplicated,
      totalBytesTransferred,
      averageThroughput,
      dataVolumeGigabytes,
    };
  }

  /**
   * BATCH METRICS
   * 
   * Tracks:
   * - Batch execution counts by status
   * - Batch success rate
   * - Average duration and table count
   */
  calculateBatchMetrics(filter?: FilterContext): BatchMetrics {
    const batches = this.getFilteredBatches(filter);

    if (batches.length === 0) {
      return {
        totalBatches: 0,
        successfulBatches: 0,
        partialBatches: 0,
        failedBatches: 0,
        batchSuccessRate: 0,
        averageDurationSeconds: 0,
        averageTables: 0,
      };
    }

    const successfulBatches = batches.filter(b => b.status === 'SUCCESS').length;
    const partialBatches = batches.filter(b => b.status === 'PARTIAL_FAILURE').length;
    const failedBatches = batches.filter(b => b.status === 'FAILED').length;
    const totalBatches = batches.length;

    // Success rate: successful / total
    const batchSuccessRate = (successfulBatches / totalBatches) * 100;

    // Average duration
    const avgDurationSeconds = batches.reduce((sum, b) => sum + b.duration_seconds, 0) / batches.length;

    // Average tables processed
    const avgTables = batches.reduce((sum, b) => sum + b.tables_attempted, 0) / batches.length;

    return {
      totalBatches,
      successfulBatches,
      partialBatches,
      failedBatches,
      batchSuccessRate,
      averageDurationSeconds: avgDurationSeconds,
      averageTables: avgTables,
    };
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Get latest replication status snapshots (is_latest = true), filtered
   */
  private getLatestSnapshots(filter?: FilterContext): ReplicationStatusSnapshot[] {
    let snapshots = Array.from(this.facts.replicationStatusLatest.values());

    if (!filter) {
      return snapshots;
    }

    // Apply filters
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

    // Apply filters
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

    if (filter.severityLevels?.length) {
      const severitySet = new Set(filter.severityLevels);
      events = events.filter(e => severitySet.has(e.severity));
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

    // Apply filters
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
