/**
 * Database Query Optimization and Performance Monitoring
 * 
 * Optimizes SQLite queries, monitors performance, and provides caching strategies.
 */

import sqlite3 from 'sqlite3';
import { EventEmitter } from 'events';

interface QueryStats {
  query: string;
  executionTime: number;
  rowsReturned: number;
  timestamp: number;
}

interface PerformanceMetrics {
  totalQueries: number;
  averageExecutionTime: number;
  slowestQueries: QueryStats[];
  cacheHitRate: number;
  databaseSize: number;
}

/**
 * Database Optimization Manager
 * 
 * Monitors and optimizes SQLite performance.
 */
export class DatabaseOptimizationManager extends EventEmitter {
  private db: sqlite3.Database | null = null;
  private dbPath: string;
  private queryStats: QueryStats[] = [];
  private queryCache: Map<string, any> = new Map();
  private cacheHits: number = 0;
  private cacheMisses: number = 0;
  private maxCacheSize: number = 1000;

  constructor(dbPath: string) {
    super();
    this.dbPath = dbPath;
  }

  /**
   * Initialize optimization manager
   */
  async initialize(): Promise<void> {
    console.log('[Optimization] Initializing Database Optimization Manager');

    // Open database
    await this.openDatabase();

    // Apply optimizations
    await this.applyOptimizations();

    // Analyze database
    await this.analyzeDatabase();

    this.emit('initialized');
  }

  /**
   * Open database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('[Optimization] Error opening database:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Apply SQLite optimizations
   */
  private async applyOptimizations(): Promise<void> {
    console.log('[Optimization] Applying SQLite optimizations');

    const optimizations = [
      'PRAGMA synchronous = NORMAL',  // Balance between safety and performance
      'PRAGMA cache_size = 10000',     // Increase cache size
      'PRAGMA temp_store = MEMORY',    // Use memory for temporary tables
      'PRAGMA mmap_size = 30000000',   // Memory-mapped I/O
      'PRAGMA journal_mode = WAL',     // Write-Ahead Logging
      'PRAGMA wal_autocheckpoint = 1000',
      'PRAGMA query_only = FALSE',
      'PRAGMA foreign_keys = ON',
    ];

    for (const pragma of optimizations) {
      await this.executePragma(pragma);
    }

    console.log('[Optimization] SQLite optimizations applied');
  }

  /**
   * Execute PRAGMA
   */
  private async executePragma(pragma: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db!.run(pragma, (err) => {
        if (err) {
          console.warn(`[Optimization] PRAGMA error: ${pragma}`, err);
        }
        resolve();
      });
    });
  }

  /**
   * Analyze database
   */
  private async analyzeDatabase(): Promise<void> {
    console.log('[Optimization] Analyzing database');

    return new Promise((resolve, reject) => {
      this.db!.run('ANALYZE', (err) => {
        if (err) {
          console.error('[Optimization] Analysis error:', err);
          reject(err);
        } else {
          console.log('[Optimization] Database analysis complete');
          resolve();
        }
      });
    });
  }

  /**
   * Execute query with monitoring
   */
  async executeQuery(query: string, params: any[] = []): Promise<any[]> {
    const startTime = Date.now();

    // Check cache
    const cacheKey = this.getCacheKey(query, params);
    if (this.queryCache.has(cacheKey)) {
      this.cacheHits++;
      console.log(`[Optimization] Cache hit: ${query.substring(0, 50)}...`);
      return this.queryCache.get(cacheKey);
    }

    this.cacheMisses++;

    return new Promise((resolve, reject) => {
      this.db!.all(query, params, (err, rows) => {
        const executionTime = Date.now() - startTime;

        if (err) {
          console.error('[Optimization] Query error:', err);
          reject(err);
        } else {
          // Record statistics
          this.queryStats.push({
            query: query.substring(0, 100),
            executionTime,
            rowsReturned: rows?.length || 0,
            timestamp: Date.now(),
          });

          // Cache result
          if (this.queryCache.size < this.maxCacheSize) {
            this.queryCache.set(cacheKey, rows);
          }

          // Log slow queries
          if (executionTime > 100) {
            console.warn(`[Optimization] Slow query (${executionTime}ms): ${query.substring(0, 50)}...`);
          }

          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Get cache key
   */
  private getCacheKey(query: string, params: any[]): string {
    return `${query}:${JSON.stringify(params)}`;
  }

  /**
   * Vacuum database
   */
  async vacuum(): Promise<void> {
    console.log('[Optimization] Vacuuming database');

    return new Promise((resolve, reject) => {
      this.db!.run('VACUUM', (err) => {
        if (err) {
          console.error('[Optimization] Vacuum error:', err);
          reject(err);
        } else {
          console.log('[Optimization] Database vacuumed');
          resolve();
        }
      });
    });
  }

  /**
   * Reindex database
   */
  async reindex(): Promise<void> {
    console.log('[Optimization] Reindexing database');

    return new Promise((resolve, reject) => {
      this.db!.run('REINDEX', (err) => {
        if (err) {
          console.error('[Optimization] Reindex error:', err);
          reject(err);
        } else {
          console.log('[Optimization] Database reindexed');
          resolve();
        }
      });
    });
  }

  /**
   * Get query execution plan
   */
  async getExecutionPlan(query: string): Promise<string[]> {
    console.log('[Optimization] Getting execution plan');

    return new Promise((resolve, reject) => {
      const explainQuery = `EXPLAIN QUERY PLAN ${query}`;
      this.db!.all(explainQuery, (err, rows: any[]) => {
        if (err) {
          console.error('[Optimization] Execution plan error:', err);
          reject(err);
        } else {
          const plan = rows?.map((r) => r.detail) || [];
          resolve(plan);
        }
      });
    });
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<any> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          page_count * page_size as size
        FROM pragma_page_count(), pragma_page_size()
      `;

      this.db!.get(query, (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            size: row?.size || 0,
            sizeMB: (row?.size || 0) / (1024 * 1024),
          });
        }
      });
    });
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    const totalQueries = this.queryStats.length;
    const averageExecutionTime =
      totalQueries > 0
        ? this.queryStats.reduce((sum, s) => sum + s.executionTime, 0) / totalQueries
        : 0;

    const slowestQueries = [...this.queryStats]
      .sort((a, b) => b.executionTime - a.executionTime)
      .slice(0, 10);

    const totalCacheRequests = this.cacheHits + this.cacheMisses;
    const cacheHitRate =
      totalCacheRequests > 0 ? this.cacheHits / totalCacheRequests : 0;

    return {
      totalQueries,
      averageExecutionTime,
      slowestQueries,
      cacheHitRate,
      databaseSize: 0,  // Will be updated by caller
    };
  }

  /**
   * Clear query cache
   */
  clearCache(): void {
    console.log('[Optimization] Clearing query cache');
    this.queryCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  /**
   * Print performance report
   */
  async printPerformanceReport(): Promise<void> {
    const metrics = this.getPerformanceMetrics();
    const stats = await this.getDatabaseStats();

    console.log('\n=== Database Performance Report ===');
    console.log(`Total Queries: ${metrics.totalQueries}`);
    console.log(`Average Execution Time: ${metrics.averageExecutionTime.toFixed(2)}ms`);
    console.log(`Cache Hit Rate: ${(metrics.cacheHitRate * 100).toFixed(2)}%`);
    console.log(`Database Size: ${stats.sizeMB.toFixed(2)}MB`);

    if (metrics.slowestQueries.length > 0) {
      console.log('\nSlowest Queries:');
      metrics.slowestQueries.forEach((q, i) => {
        console.log(`  ${i + 1}. ${q.query} (${q.executionTime}ms)`);
      });
    }
  }

  /**
   * Shutdown optimization manager
   */
  async shutdown(): Promise<void> {
    console.log('[Optimization] Shutting down Database Optimization Manager');

    if (this.db) {
      return new Promise((resolve, reject) => {
        this.db!.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    }
  }
}

/**
 * Singleton instance
 */
let optimizationManager: DatabaseOptimizationManager | null = null;

/**
 * Get or create optimization manager instance
 */
export function getOptimizationManager(dbPath: string): DatabaseOptimizationManager {
  if (!optimizationManager) {
    optimizationManager = new DatabaseOptimizationManager(dbPath);
  }
  return optimizationManager;
}

/**
 * Initialize optimization manager
 */
export async function initializeOptimizationManager(
  dbPath: string
): Promise<DatabaseOptimizationManager> {
  const manager = getOptimizationManager(dbPath);
  await manager.initialize();
  return manager;
}
