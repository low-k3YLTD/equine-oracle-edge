/**
 * Usage Analytics and Privacy-Preserving Telemetry
 * 
 * Tracks system usage while maintaining user privacy.
 * No personal data is collected or transmitted.
 */

import sqlite3 from 'sqlite3';
import { EventEmitter } from 'events';

interface UsageEvent {
  eventType: string;
  timestamp: number;
  duration?: number;
  metadata?: Record<string, any>;
}

interface DailyStats {
  date: string;
  predictionsCount: number;
  averageInferenceTime: number;
  modelAccuracy: number;
  uptime: number;
  errorCount: number;
  cacheHitRate: number;
}

interface MonthlyStats {
  month: string;
  totalPredictions: number;
  averageAccuracy: number;
  totalUptime: number;
  peakUsageDay: string;
  mostUsedModel: string;
}

/**
 * Usage Analytics Service
 * 
 * Collects and analyzes usage data while preserving privacy.
 */
export class UsageAnalyticsService extends EventEmitter {
  private db: sqlite3.Database | null = null;
  private dbPath: string;
  private sessionStartTime: number = Date.now();
  private sessionPredictions: number = 0;

  constructor(dbPath: string) {
    super();
    this.dbPath = dbPath;
  }

  /**
   * Initialize analytics service
   */
  async initialize(): Promise<void> {
    console.log('[Analytics] Initializing Usage Analytics Service');

    await this.openDatabase();
    await this.createTables();

    this.emit('initialized');
  }

  /**
   * Open database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('[Analytics] Error opening database:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Create analytics tables
   */
  private async createTables(): Promise<void> {
    const queries = [
      `
        CREATE TABLE IF NOT EXISTS usage_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event_type TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          duration INTEGER,
          metadata TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS daily_stats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT UNIQUE NOT NULL,
          predictions_count INTEGER DEFAULT 0,
          avg_inference_time REAL DEFAULT 0,
          model_accuracy REAL DEFAULT 0,
          uptime INTEGER DEFAULT 0,
          error_count INTEGER DEFAULT 0,
          cache_hit_rate REAL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS monthly_stats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          month TEXT UNIQUE NOT NULL,
          total_predictions INTEGER DEFAULT 0,
          avg_accuracy REAL DEFAULT 0,
          total_uptime INTEGER DEFAULT 0,
          peak_usage_day TEXT,
          most_used_model TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `,
      `
        CREATE INDEX IF NOT EXISTS idx_usage_events_timestamp
        ON usage_events(timestamp)
      `,
      `
        CREATE INDEX IF NOT EXISTS idx_usage_events_type
        ON usage_events(event_type)
      `,
      `
        CREATE INDEX IF NOT EXISTS idx_daily_stats_date
        ON daily_stats(date)
      `,
    ];

    for (const query of queries) {
      await this.executeQuery(query);
    }

    console.log('[Analytics] Analytics tables created');
  }

  /**
   * Record usage event
   */
  async recordEvent(
    eventType: string,
    duration?: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    const query = `
      INSERT INTO usage_events (event_type, timestamp, duration, metadata)
      VALUES (?, ?, ?, ?)
    `;

    const params = [
      eventType,
      Date.now(),
      duration || null,
      metadata ? JSON.stringify(metadata) : null,
    ];

    await this.executeQuery(query, params);

    // Track session predictions
    if (eventType === 'prediction') {
      this.sessionPredictions++;
    }

    this.emit('event-recorded', { eventType, duration, metadata });
  }

  /**
   * Record prediction
   */
  async recordPrediction(inferenceTime: number, accuracy: number): Promise<void> {
    await this.recordEvent('prediction', inferenceTime, { accuracy });
  }

  /**
   * Record error
   */
  async recordError(errorType: string, message: string): Promise<void> {
    await this.recordEvent('error', undefined, { errorType, message });
  }

  /**
   * Record model inference
   */
  async recordModelInference(
    modelName: string,
    inferenceTime: number,
    accuracy: number
  ): Promise<void> {
    await this.recordEvent('model_inference', inferenceTime, {
      modelName,
      accuracy,
    });
  }

  /**
   * Get daily statistics
   */
  async getDailyStats(date?: string): Promise<DailyStats | null> {
    const targetDate = date || new Date().toISOString().split('T')[0];

    const query = `
      SELECT * FROM daily_stats WHERE date = ?
    `;

    return new Promise((resolve, reject) => {
      this.db!.get(query, [targetDate], (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(
            row
              ? {
                  date: row.date,
                  predictionsCount: row.predictions_count,
                  averageInferenceTime: row.avg_inference_time,
                  modelAccuracy: row.model_accuracy,
                  uptime: row.uptime,
                  errorCount: row.error_count,
                  cacheHitRate: row.cache_hit_rate,
                }
              : null
          );
        }
      });
    });
  }

  /**
   * Get monthly statistics
   */
  async getMonthlyStats(month?: string): Promise<MonthlyStats | null> {
    const targetMonth = month || new Date().toISOString().substring(0, 7);

    const query = `
      SELECT * FROM monthly_stats WHERE month = ?
    `;

    return new Promise((resolve, reject) => {
      this.db!.get(query, [targetMonth], (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(
            row
              ? {
                  month: row.month,
                  totalPredictions: row.total_predictions,
                  averageAccuracy: row.avg_accuracy,
                  totalUptime: row.total_uptime,
                  peakUsageDay: row.peak_usage_day,
                  mostUsedModel: row.most_used_model,
                }
              : null
          );
        }
      });
    });
  }

  /**
   * Get session statistics
   */
  getSessionStats(): any {
    const sessionDuration = Date.now() - this.sessionStartTime;

    return {
      sessionStartTime: new Date(this.sessionStartTime).toISOString(),
      sessionDuration: sessionDuration,
      sessionDurationMinutes: Math.round(sessionDuration / 60000),
      predictionsThisSession: this.sessionPredictions,
      averagePredictionsPerMinute: (
        this.sessionPredictions /
        (sessionDuration / 60000)
      ).toFixed(2),
    };
  }

  /**
   * Calculate daily statistics
   */
  async calculateDailyStats(date?: string): Promise<DailyStats> {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const startOfDay = new Date(targetDate).getTime();
    const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

    const query = `
      SELECT 
        COUNT(CASE WHEN event_type = 'prediction' THEN 1 END) as predictions,
        AVG(CASE WHEN event_type = 'prediction' THEN duration END) as avg_time,
        AVG(CASE WHEN event_type = 'prediction' THEN json_extract(metadata, '$.accuracy') END) as avg_accuracy,
        COUNT(CASE WHEN event_type = 'error' THEN 1 END) as errors
      FROM usage_events
      WHERE timestamp >= ? AND timestamp < ?
    `;

    return new Promise((resolve, reject) => {
      this.db!.get(query, [startOfDay, endOfDay], (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          const stats: DailyStats = {
            date: targetDate,
            predictionsCount: row?.predictions || 0,
            averageInferenceTime: row?.avg_time || 0,
            modelAccuracy: row?.avg_accuracy || 0,
            uptime: 0,  // Would be calculated from system uptime
            errorCount: row?.errors || 0,
            cacheHitRate: 0,  // Would come from cache service
          };

          resolve(stats);
        }
      });
    });
  }

  /**
   * Generate analytics report
   */
  async generateReport(days: number = 30): Promise<string> {
    const query = `
      SELECT 
        DATE(timestamp / 1000, 'unixepoch') as date,
        event_type,
        COUNT(*) as count,
        AVG(duration) as avg_duration,
        MIN(duration) as min_duration,
        MAX(duration) as max_duration
      FROM usage_events
      WHERE timestamp >= ?
      GROUP BY date, event_type
      ORDER BY date DESC
    `;

    const startTime = Date.now() - days * 24 * 60 * 60 * 1000;

    return new Promise((resolve, reject) => {
      this.db!.all(query, [startTime], (err, rows: any[]) => {
        if (err) {
          reject(err);
        } else {
          let report = `\n=== Usage Analytics Report (Last ${days} Days) ===\n\n`;

          const groupedByDate = rows.reduce((acc: any, row: any) => {
            if (!acc[row.date]) {
              acc[row.date] = [];
            }
            acc[row.date].push(row);
            return acc;
          }, {});

          for (const [date, events] of Object.entries(groupedByDate)) {
            report += `Date: ${date}\n`;
            for (const event of events as any[]) {
              report += `  ${event.event_type}: ${event.count} events`;
              if (event.avg_duration) {
                report += ` (avg: ${event.avg_duration.toFixed(2)}ms)`;
              }
              report += '\n';
            }
            report += '\n';
          }

          resolve(report);
        }
      });
    });
  }

  /**
   * Export analytics data (aggregated, no personal data)
   */
  async exportAnalyticsData(): Promise<string> {
    const dailyStats = await this.getDailyStats();
    const monthlyStats = await this.getMonthlyStats();
    const sessionStats = this.getSessionStats();

    const data = {
      exportDate: new Date().toISOString(),
      dataType: 'aggregated-analytics',
      privacyNotice: 'This data contains no personal information',
      sessionStats,
      dailyStats,
      monthlyStats,
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * Delete old analytics data (privacy cleanup)
   */
  async deleteOldData(daysToKeep: number = 90): Promise<void> {
    const cutoffTime = Date.now() - daysToKeep * 24 * 60 * 60 * 1000;

    const query = `
      DELETE FROM usage_events WHERE timestamp < ?
    `;

    await this.executeQuery(query, [cutoffTime]);

    console.log(`[Analytics] Deleted analytics data older than ${daysToKeep} days`);
    this.emit('old-data-deleted');
  }

  /**
   * Execute query
   */
  private async executeQuery(query: string, params: any[] = []): Promise<any> {
    return new Promise((resolve, reject) => {
      this.db!.run(query, params, function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  }

  /**
   * Print analytics summary
   */
  async printAnalyticsSummary(): Promise<void> {
    const dailyStats = await this.getDailyStats();
    const monthlyStats = await this.getMonthlyStats();
    const sessionStats = this.getSessionStats();

    console.log('\n=== Usage Analytics Summary ===');
    console.log('\nSession Statistics:');
    console.log(`  Duration: ${sessionStats.sessionDurationMinutes} minutes`);
    console.log(`  Predictions: ${sessionStats.predictionsThisSession}`);
    console.log(`  Avg Rate: ${sessionStats.averagePredictionsPerMinute} predictions/min`);

    if (dailyStats) {
      console.log('\nToday\'s Statistics:');
      console.log(`  Predictions: ${dailyStats.predictionsCount}`);
      console.log(`  Avg Inference Time: ${dailyStats.averageInferenceTime.toFixed(2)}ms`);
      console.log(`  Model Accuracy: ${(dailyStats.modelAccuracy * 100).toFixed(2)}%`);
      console.log(`  Errors: ${dailyStats.errorCount}`);
    }

    if (monthlyStats) {
      console.log('\nThis Month\'s Statistics:');
      console.log(`  Total Predictions: ${monthlyStats.totalPredictions}`);
      console.log(`  Avg Accuracy: ${(monthlyStats.averageAccuracy * 100).toFixed(2)}%`);
      console.log(`  Most Used Model: ${monthlyStats.mostUsedModel}`);
    }
  }

  /**
   * Shutdown analytics service
   */
  async shutdown(): Promise<void> {
    console.log('[Analytics] Shutting down Usage Analytics Service');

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
let analyticsService: UsageAnalyticsService | null = null;

/**
 * Get or create analytics service instance
 */
export function getAnalyticsService(dbPath: string): UsageAnalyticsService {
  if (!analyticsService) {
    analyticsService = new UsageAnalyticsService(dbPath);
  }
  return analyticsService;
}

/**
 * Initialize analytics service
 */
export async function initializeAnalyticsService(
  dbPath: string
): Promise<UsageAnalyticsService> {
  const service = getAnalyticsService(dbPath);
  await service.initialize();
  return service;
}
