/**
 * Analytics Context
 * 
 * Main orchestrator that coordinates data loading, caching, and provides
 * a unified API for all analytics operations.
 */

import { DataLoader, getDataLoader } from './dataLoader';
import { KPICalculator } from './kpiCalculator';
import { AnalyticsEngine } from './analyticsEngine';
import {
  FilterContext,
  AggregatedMetrics,
  TrendData,
  ErrorTrend,
  BatchTrend,
  MirrorComparison,
  TableComparison,
  ErrorAnalysis,
  StatusChange,
} from './types';

// ============================================================================
// ANALYTICS CONTEXT CLASS
// ============================================================================

export class AnalyticsContext {
  private loader: DataLoader;
  private kpiCalculator: KPICalculator | null = null;
  private analyticsEngine: AnalyticsEngine | null = null;
  private isLoaded = false;

  constructor(dataPath?: string) {
    this.loader = getDataLoader(dataPath);
  }

  /**
   * Initialize analytics context
   * Must be called before any other operations
   */
  async initialize(): Promise<void> {
    if (this.isLoaded) {
      return;
    }

    const { dimensions, facts } = await this.loader.loadAll();
    this.kpiCalculator = new KPICalculator(facts);
    this.analyticsEngine = new AnalyticsEngine(dimensions, facts);
    this.isLoaded = true;
  }

  /**
   * Check if initialized
   */
  isInitialized(): boolean {
    return this.isLoaded;
  }

  // ============================================================================
  // KPI CALCULATIONS
  // ============================================================================

  /**
   * Calculate all KPIs for given filter
   */
  calculateKPIs(filter?: FilterContext): AggregatedMetrics {
    this.ensureInitialized();
    return this.kpiCalculator!.calculateAll(filter);
  }

  // ============================================================================
  // TRENDS & TIME SERIES
  // ============================================================================

  /**
   * Get replication health trends
   */
  getReplicationTrends(filter?: FilterContext): TrendData {
    this.ensureInitialized();
    return this.analyticsEngine!.getReplicationTrends(filter);
  }

  /**
   * Get error trends
   */
  getErrorTrends(filter?: FilterContext): ErrorTrend[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getErrorTrends(filter);
  }

  /**
   * Get batch execution trends
   */
  getBatchTrends(filter?: FilterContext): BatchTrend[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getBatchTrends(filter);
  }

  // ============================================================================
  // COMPARISONS
  // ============================================================================

  /**
   * Compare all mirrored databases
   */
  getMirrorComparisons(filter?: FilterContext): MirrorComparison[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getMirrorComparisons(filter);
  }

  /**
   * Compare tables
   */
  getTableComparisons(filter?: FilterContext): TableComparison[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getTableComparisons(filter);
  }

  // ============================================================================
  // ERROR ANALYSIS
  // ============================================================================

  /**
   * Analyze errors by type
   */
  getErrorAnalysis(filter?: FilterContext): ErrorAnalysis[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getErrorAnalysis(filter);
  }

  // ============================================================================
  // HISTORICAL ANALYSIS
  // ============================================================================

  /**
   * Get status change history for a specific table
   */
  getTableStatusHistory(tableId: string): StatusChange[] {
    this.ensureInitialized();
    return this.analyticsEngine!.getTableStatusHistory(tableId);
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Reset and reload data
   */
  async reset(): Promise<void> {
    this.isLoaded = false;
    this.kpiCalculator = null;
    this.analyticsEngine = null;
    await this.initialize();
  }

  /**
   * Ensure context is initialized
   */
  private ensureInitialized(): void {
    if (!this.isLoaded) {
      throw new Error(
        'AnalyticsContext not initialized. Call initialize() first.',
      );
    }
  }
}

// ============================================================================
// EXPORT SINGLETON INSTANCE
// ============================================================================

let analyticsInstance: AnalyticsContext | null = null;

export function getAnalyticsContext(dataPath?: string): AnalyticsContext {
  if (!analyticsInstance) {
    analyticsInstance = new AnalyticsContext(dataPath);
  }
  return analyticsInstance;
}

/**
 * Quick initialization helper
 * Usage: const analytics = await initializeAnalytics()
 */
export async function initializeAnalytics(dataPath?: string): Promise<AnalyticsContext> {
  const context = getAnalyticsContext(dataPath);
  await context.initialize();
  return context;
}
