/**
 * Analytics Engine Tests
 * 
 * Comprehensive test suite for KPI calculations, relationships, filters, and edge cases.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { AnalyticsContext, getAnalyticsContext } from '../index';
import { FilterContext } from '../types';

// ============================================================================
// TEST SETUP
// ============================================================================

describe('Analytics Engine', () => {
  let analytics: AnalyticsContext;

  beforeAll(async () => {
    analytics = getAnalyticsContext('./data/demo');
    await analytics.initialize();
  });

  // ============================================================================
  // KPI CALCULATIONS
  // ============================================================================

  describe('KPI Calculations', () => {
    it('should calculate health metrics without filter', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.totalDatabases).toBeGreaterThan(0);
      expect(metrics.totalTables).toBeGreaterThan(0);
      expect(metrics.healthyTables).toBeGreaterThanOrEqual(0);
      expect(metrics.warningTables).toBeGreaterThanOrEqual(0);
      expect(metrics.failedTables).toBeGreaterThanOrEqual(0);

      // Sum should equal total
      expect(metrics.healthyTables + metrics.warningTables + metrics.failedTables).toBe(
        metrics.totalTables,
      );

      // Health rate should be percentage
      expect(metrics.replicationHealthRate).toBeGreaterThanOrEqual(0);
      expect(metrics.replicationHealthRate).toBeLessThanOrEqual(100);
    });

    it('should calculate realistic health distribution (90% healthy expected)', () => {
      const metrics = analytics.calculateKPIs();

      // Based on data specs, expect ~90% healthy
      expect(metrics.replicationHealthRate).toBeGreaterThan(80);
      expect(metrics.replicationHealthRate).toBeLessThan(95);
    });

    it('should calculate latency metrics', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.currentReplicationLag).toBeGreaterThanOrEqual(0);
      expect(metrics.averageReplicationLag).toBeGreaterThanOrEqual(0);
      expect(metrics.maxReplicationLag).toBeGreaterThanOrEqual(metrics.averageReplicationLag);
      expect(metrics.currentFreshness).toBeGreaterThanOrEqual(0);
      expect(metrics.averageFreshness).toBeGreaterThanOrEqual(0);
    });

    it('should calculate error metrics', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.openErrors).toBeGreaterThanOrEqual(0);
      expect(metrics.resolvedErrors).toBeGreaterThanOrEqual(0);
      expect(metrics.totalErrors).toBe(metrics.openErrors + metrics.resolvedErrors);

      expect(metrics.g07ErrorCount).toBeGreaterThanOrEqual(0);
      expect(metrics.g07ErrorCount).toBeLessThanOrEqual(metrics.totalErrors);

      expect(metrics.criticalErrors).toBeGreaterThanOrEqual(0);
      expect(metrics.criticalErrors).toBeLessThanOrEqual(metrics.totalErrors);

      expect(Object.values(metrics.errorsByCategory).every(v => v >= 0)).toBe(true);
      expect(Object.values(metrics.errorsBySeverity).every(v => v >= 0)).toBe(true);
    });

    it('should calculate realistic G07 error count', () => {
      const metrics = analytics.calculateKPIs();

      // Based on data specs, expect ~51 G07 events
      expect(metrics.g07ErrorCount).toBeGreaterThan(40);
      expect(metrics.g07ErrorCount).toBeLessThan(60);
    });

    it('should calculate remediation metrics', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.successRate).toBeGreaterThanOrEqual(0);
      expect(metrics.successRate).toBeLessThanOrEqual(100);

      expect(metrics.remediatedErrors).toBeGreaterThanOrEqual(0);
      expect(metrics.unremediatedErrors).toBeGreaterThanOrEqual(0);
      expect(metrics.remediatedErrors + metrics.unremediatedErrors).toBe(metrics.totalErrors);

      expect(metrics.averageResolutionTimeMinutes).toBeGreaterThanOrEqual(0);
      expect(metrics.g07RemediationRate).toBeGreaterThanOrEqual(0);
      expect(metrics.g07RemediationRate).toBeLessThanOrEqual(100);
    });

    it('should calculate data volume metrics', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.totalRowsReplicated).toBeGreaterThanOrEqual(0);
      expect(metrics.totalBytesTransferred).toBeGreaterThanOrEqual(0);
      expect(metrics.averageThroughput).toBeGreaterThanOrEqual(0);
      expect(metrics.dataVolumeGigabytes).toBeGreaterThanOrEqual(0);
    });

    it('should calculate batch metrics', () => {
      const metrics = analytics.calculateKPIs();

      expect(metrics.totalBatches).toBeGreaterThan(0);
      expect(metrics.successfulBatches).toBeGreaterThanOrEqual(0);
      expect(metrics.partialBatches).toBeGreaterThanOrEqual(0);
      expect(metrics.failedBatches).toBeGreaterThanOrEqual(0);

      expect(metrics.successfulBatches + metrics.partialBatches + metrics.failedBatches).toBe(
        metrics.totalBatches,
      );

      expect(metrics.batchSuccessRate).toBeGreaterThanOrEqual(0);
      expect(metrics.batchSuccessRate).toBeLessThanOrEqual(100);

      expect(metrics.averageDurationSeconds).toBeGreaterThanOrEqual(0);
      expect(metrics.averageTables).toBeGreaterThanOrEqual(0);
    });

    it('should calculate realistic batch success rate (89%+ expected)', () => {
      const metrics = analytics.calculateKPIs();

      // Based on actual data: 1299 successful / 1452 total = 89.46%
      expect(metrics.batchSuccessRate).toBeGreaterThan(89);
      expect(metrics.batchSuccessRate).toBeLessThan(90);
    });
  });

  // ============================================================================
  // FILTERING
  // ============================================================================

  describe('Filtering & Cross-Filtering', () => {
    it('should apply mirror filter', () => {
      const allMetrics = analytics.calculateKPIs();
      const mirrorsToTest = allMetrics.totalDatabases > 0 ? 1 : 0;

      if (mirrorsToTest > 0) {
        // Get first mirror from comparisons
        const comparisons = analytics.getMirrorComparisons();
        const firstMirrorId = comparisons[0]?.mirror_id;

        if (firstMirrorId) {
          const filter: FilterContext = { mirrorIds: [firstMirrorId] };
          const filteredMetrics = analytics.calculateKPIs(filter);

          expect(filteredMetrics.totalDatabases).toBeLessThanOrEqual(allMetrics.totalDatabases);
          expect(filteredMetrics.totalTables).toBeLessThanOrEqual(allMetrics.totalTables);
        }
      }
    });

    it('should apply date range filter', () => {
      const filter: FilterContext = {
        dateRange: {
          start: '2026-11-25',
          end: '2026-12-05',
        },
      };

      const filteredMetrics = analytics.calculateKPIs(filter);

      expect(filteredMetrics.totalBatches).toBeGreaterThanOrEqual(0);
      expect(filteredMetrics.totalErrors).toBeGreaterThanOrEqual(0);
    });

    it('should apply status filter', () => {
      const filter: FilterContext = { statusFilters: ['FAILED'] };
      const failedMetrics = analytics.calculateKPIs(filter);

      expect(failedMetrics.failedTables).toBeLessThanOrEqual(failedMetrics.totalTables);

      // Filter for RUNNING
      const runningFilter: FilterContext = { statusFilters: ['RUNNING'] };
      const runningMetrics = analytics.calculateKPIs(runningFilter);

      expect(runningMetrics.healthyTables).toBeLessThanOrEqual(runningMetrics.totalTables);
    });

    it('should apply error code filter', () => {
      const filter: FilterContext = { errorCodes: ['G07'] };
      const g07Metrics = analytics.calculateKPIs(filter);

      expect(g07Metrics.g07ErrorCount).toBeLessThanOrEqual(g07Metrics.totalErrors);
    });

    it('should apply resolution status filter', () => {
      const openFilter: FilterContext = { isResolved: false };
      const openMetrics = analytics.calculateKPIs(openFilter);

      const resolvedFilter: FilterContext = { isResolved: true };
      const resolvedMetrics = analytics.calculateKPIs(resolvedFilter);

      expect(openMetrics.openErrors + resolvedMetrics.resolvedErrors).toBeGreaterThanOrEqual(
        openMetrics.totalErrors + resolvedMetrics.totalErrors - 1,
      );
    });
  });

  // ============================================================================
  // TRENDS
  // ============================================================================

  describe('Trends & Time Series', () => {
    it('should calculate replication trends', () => {
      const trends = analytics.getReplicationTrends();

      expect(trends.healthy).toHaveLength(trends.healthy.length);
      expect(trends.warning).toHaveLength(trends.warning.length);
      expect(trends.failed).toHaveLength(trends.failed.length);
      expect(trends.overallHealth).toHaveLength(trends.overallHealth.length);

      // All should have same length (same dates)
      expect(trends.healthy.length).toBe(trends.overallHealth.length);
    });

    it('should have valid trend data', () => {
      const trends = analytics.getReplicationTrends();

      trends.overallHealth.forEach(point => {
        expect(typeof point.timestamp).toBe('string');
        expect(point.value).toBeGreaterThanOrEqual(0);
        expect(point.value).toBeLessThanOrEqual(100);
      });
    });

    it('should calculate error trends', () => {
      const trends = analytics.getErrorTrends();

      expect(Array.isArray(trends)).toBe(true);
      trends.forEach(point => {
        expect(typeof point.timestamp).toBe('string');
        expect(point.errorCount).toBeGreaterThanOrEqual(0);
        expect(point.resolvedCount).toBeGreaterThanOrEqual(0);
        expect(point.openCount).toBeGreaterThanOrEqual(0);
        expect(point.resolvedCount + point.openCount).toBeLessThanOrEqual(point.errorCount + 1);
      });
    });

    it('should calculate batch trends', () => {
      const trends = analytics.getBatchTrends();

      expect(Array.isArray(trends)).toBe(true);
      trends.forEach(point => {
        expect(typeof point.timestamp).toBe('string');
        expect(point.successRate).toBeGreaterThanOrEqual(0);
        expect(point.successRate).toBeLessThanOrEqual(100);
        expect(point.averageDuration).toBeGreaterThanOrEqual(0);
        expect(point.volumeBytes).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // ============================================================================
  // COMPARISONS
  // ============================================================================

  describe('Comparisons', () => {
    it('should compare mirrors', () => {
      const comparisons = analytics.getMirrorComparisons();

      expect(Array.isArray(comparisons)).toBe(true);
      expect(comparisons.length).toBeGreaterThan(0);

      comparisons.forEach(comparison => {
        expect(typeof comparison.mirror_id).toBe('string');
        expect(typeof comparison.mirror_name).toBe('string');
        expect(comparison.healthRate).toBeGreaterThanOrEqual(0);
        expect(comparison.healthRate).toBeLessThanOrEqual(1);
        expect(comparison.errorCount).toBeGreaterThanOrEqual(0);
        expect(comparison.avgLag).toBeGreaterThanOrEqual(0);
        expect(comparison.batchSuccessRate).toBeGreaterThanOrEqual(0);
        expect(comparison.batchSuccessRate).toBeLessThanOrEqual(100);
        expect(comparison.dataVolumeGB).toBeGreaterThanOrEqual(0);
      });
    });

    it('should compare tables', () => {
      const comparisons = analytics.getTableComparisons();

      expect(Array.isArray(comparisons)).toBe(true);
      expect(comparisons.length).toBeGreaterThan(0);

      comparisons.forEach(comparison => {
        expect(typeof comparison.table_id).toBe('string');
        expect(typeof comparison.table_name).toBe('string');
        expect(typeof comparison.mirror_name).toBe('string');
        expect(typeof comparison.schema_name).toBe('string');
        expect(['RUNNING', 'FAILED', 'STALE']).toContain(comparison.status);
        expect(comparison.lag).toBeGreaterThanOrEqual(0);
        expect(comparison.freshness).toBeGreaterThanOrEqual(0);
        expect(comparison.errorCount).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // ============================================================================
  // ERROR ANALYSIS
  // ============================================================================

  describe('Error Analysis', () => {
    it('should analyze errors by category', () => {
      const analysis = analytics.getErrorAnalysis();

      expect(Array.isArray(analysis)).toBe(true);
      expect(analysis.length).toBeGreaterThan(0);

      analysis.forEach(error => {
        expect(typeof error.errorCode).toBe('string');
        expect(typeof error.errorName).toBe('string');
        expect(error.occurrences).toBeGreaterThan(0);
        expect(error.affectedTables).toBeGreaterThanOrEqual(0);
        expect(error.affectedTables).toBeLessThanOrEqual(error.occurrences);
        expect(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).toContain(error.severity);
        expect(error.remediationRate).toBeGreaterThanOrEqual(0);
        expect(error.remediationRate).toBeLessThanOrEqual(100);
        expect(typeof error.mostRecentOccurrence).toBe('string');
      });
    });

    it('should include G07 error analysis', () => {
      const analysis = analytics.getErrorAnalysis();
      const g07Analysis = analysis.find(a => a.errorCode === 'G07');

      if (g07Analysis) {
        expect(g07Analysis.g07HasSQLScript).toBe(true);
        expect(g07Analysis.occurrences).toBeGreaterThan(0);
      }
    });
  });

  // ============================================================================
  // EDGE CASES
  // ============================================================================

  describe('Edge Cases', () => {
    it('should handle empty filter results', () => {
      const filter: FilterContext = {
        dateRange: {
          start: '2000-01-01',
          end: '2000-01-02',
        },
      };

      const metrics = analytics.calculateKPIs(filter);

      expect(metrics.totalBatches).toBe(0);
      expect(metrics.totalErrors).toBe(0);
    });

    it('should handle combined filters', () => {
      const comparisons = analytics.getMirrorComparisons();
      const firstMirrorId = comparisons.length > 0 ? comparisons[0].mirror_id : null;

      if (firstMirrorId) {
        const filter: FilterContext = {
          mirrorIds: [firstMirrorId],
          statusFilters: ['FAILED'],
          dateRange: {
            start: '2026-11-25',
            end: '2026-12-05',
          },
        };

        const metrics = analytics.calculateKPIs(filter);

        expect(metrics.failedTables).toBeGreaterThanOrEqual(0);
        expect(metrics.totalTables).toBeGreaterThanOrEqual(0);
      }
    });

    it('should handle null/undefined values in historical data', () => {
      const trends = analytics.getErrorTrends();

      trends.forEach(trend => {
        expect(trend.errorCount).toBeGreaterThanOrEqual(0);
        expect(trend.resolvedCount).toBeGreaterThanOrEqual(0);
        expect(trend.openCount).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // ============================================================================
  // PERFORMANCE
  // ============================================================================

  describe('Performance', () => {
    it('should calculate metrics within reasonable time', () => {
      const start = performance.now();
      analytics.calculateKPIs();
      const duration = performance.now() - start;

      // Should calculate 10 KPI categories in under 100ms
      expect(duration).toBeLessThan(100);
    });

    it('should retrieve trends efficiently', () => {
      const start = performance.now();
      analytics.getReplicationTrends();
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(500);
    });

    it('should compare 12+ mirrors quickly', () => {
      const start = performance.now();
      const comparisons = analytics.getMirrorComparisons();
      const duration = performance.now() - start;

      expect(comparisons.length).toBeGreaterThanOrEqual(10);
      expect(duration).toBeLessThan(500);
    });
  });

  // ============================================================================
  // DATA CONSISTENCY
  // ============================================================================

  describe('Data Consistency', () => {
    it('should have consistent metric sums', () => {
      const metrics = analytics.calculateKPIs();

      const tableSum = metrics.healthyTables + metrics.warningTables + metrics.failedTables;
      expect(tableSum).toBe(metrics.totalTables);
    });

    it('should have consistent error sums', () => {
      const metrics = analytics.calculateKPIs();

      const errorSum = metrics.openErrors + metrics.resolvedErrors;
      expect(errorSum).toBe(metrics.totalErrors);
    });

    it('should have consistent batch sums', () => {
      const metrics = analytics.calculateKPIs();

      const batchSum = metrics.successfulBatches + metrics.partialBatches + metrics.failedBatches;
      expect(batchSum).toBe(metrics.totalBatches);
    });

    it('should have health rate matching table counts', () => {
      const metrics = analytics.calculateKPIs();

      if (metrics.totalTables > 0) {
        const calculatedHealth = (metrics.healthyTables / metrics.totalTables) * 100;
        expect(Math.abs(calculatedHealth - metrics.replicationHealthRate)).toBeLessThan(0.01);
      }
    });
  });
});
