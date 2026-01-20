/**
 * Database Migration Utilities for Equine Oracle Edge Deployment
 * 
 * Migrates data from PostgreSQL (cloud) to SQLite (edge).
 * Handles schema mapping, data transformation, and incremental sync.
 */

import sqlite3 from 'sqlite3';
import { Pool } from 'pg';
import { EventEmitter } from 'events';
import crypto from 'crypto';

interface MigrationConfig {
  sourceDb: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  targetDb: string;
  batchSize: number;
  includeHistoricalData: boolean;
  encryptionKey?: string;
}

interface MigrationStats {
  tablesProcessed: number;
  rowsMigrated: number;
  rowsSkipped: number;
  duration: number;
  errors: string[];
}

/**
 * Database Migration Manager
 * 
 * Handles migration from PostgreSQL to SQLite with data transformation.
 */
export class DatabaseMigrationManager extends EventEmitter {
  private config: MigrationConfig;
  private sourcePool: Pool | null = null;
  private targetDb: sqlite3.Database | null = null;
  private stats: MigrationStats = {
    tablesProcessed: 0,
    rowsMigrated: 0,
    rowsSkipped: 0,
    duration: 0,
    errors: [],
  };

  constructor(config: MigrationConfig) {
    super();
    this.config = config;
  }

  /**
   * Initialize migration
   */
  async initialize(): Promise<void> {
    console.log('[Migration] Initializing Database Migration Manager');

    // Connect to source PostgreSQL
    this.sourcePool = new Pool(this.config.sourceDb);
    console.log('[Migration] Connected to PostgreSQL');

    // Open target SQLite
    await this.openTargetDatabase();
    console.log('[Migration] Connected to SQLite');

    this.emit('initialized');
  }

  /**
   * Open target SQLite database
   */
  private openTargetDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.targetDb = new sqlite3.Database(this.config.targetDb, (err) => {
        if (err) {
          console.error('[Migration] Error opening SQLite:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Run full migration
   */
  async migrate(): Promise<MigrationStats> {
    const startTime = Date.now();
    console.log('[Migration] Starting full database migration');

    try {
      this.emit('migration-start');

      // Migrate each table
      await this.migrateRaces();
      await this.migrateHorses();
      await this.migrateRaceEntries();
      await this.migratePredictions();
      await this.migrateAccuracyMetrics();

      this.stats.duration = Date.now() - startTime;
      console.log('[Migration] Migration complete');
      this.emit('migration-complete', this.stats);

      return this.stats;
    } catch (error) {
      console.error('[Migration] Migration failed:', error);
      this.stats.errors.push(error instanceof Error ? error.message : String(error));
      this.emit('migration-error', error);
      throw error;
    }
  }

  /**
   * Migrate races table
   */
  private async migrateRaces(): Promise<void> {
    console.log('[Migration] Migrating races...');

    const query = `
      SELECT 
        id, race_id, race_name, track_name, race_date, race_time,
        distance_meters, going, weather_conditions, temperature_celsius,
        wind_speed_kmh, precipitation_mm, winner_name, second_name,
        third_name, fourth_name, winning_time, status, created_at, updated_at
      FROM races
      ${!this.config.includeHistoricalData ? "WHERE race_date > NOW() - INTERVAL '30 days'" : ''}
      ORDER BY race_date DESC
      LIMIT ?
    `;

    const rows = await this.querySource(query, [100000]);
    console.log(`[Migration] Found ${rows.length} races to migrate`);

    for (let i = 0; i < rows.length; i += this.config.batchSize) {
      const batch = rows.slice(i, i + this.config.batchSize);
      await this.insertRacesBatch(batch);
      this.stats.rowsMigrated += batch.length;
    }

    this.stats.tablesProcessed++;
    console.log(`[Migration] Migrated ${rows.length} races`);
  }

  /**
   * Insert races batch
   */
  private async insertRacesBatch(races: any[]): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO races (
        race_id, race_name, track_name, race_date, race_time,
        distance_meters, going, weather_conditions, temperature_celsius,
        wind_speed_kmh, precipitation_mm, winner_name, second_name,
        third_name, fourth_name, winning_time, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const race of races) {
      await this.runTargetQuery(query, [
        race.race_id,
        race.race_name,
        race.track_name,
        race.race_date,
        race.race_time,
        race.distance_meters,
        race.going,
        race.weather_conditions,
        race.temperature_celsius,
        race.wind_speed_kmh,
        race.precipitation_mm,
        race.winner_name,
        race.second_name,
        race.third_name,
        race.fourth_name,
        race.winning_time,
        race.status,
        race.created_at,
        race.updated_at,
      ]);
    }
  }

  /**
   * Migrate horses table
   */
  private async migrateHorses(): Promise<void> {
    console.log('[Migration] Migrating horses...');

    const query = `
      SELECT 
        id, horse_id, horse_name, age, gender, color, sire, dam,
        races_run, wins, places, win_rate, avg_speed_rating,
        created_at, updated_at
      FROM horses
      ORDER BY updated_at DESC
      LIMIT ?
    `;

    const rows = await this.querySource(query, [100000]);
    console.log(`[Migration] Found ${rows.length} horses to migrate`);

    for (let i = 0; i < rows.length; i += this.config.batchSize) {
      const batch = rows.slice(i, i + this.config.batchSize);
      await this.insertHorsesBatch(batch);
      this.stats.rowsMigrated += batch.length;
    }

    this.stats.tablesProcessed++;
    console.log(`[Migration] Migrated ${rows.length} horses`);
  }

  /**
   * Insert horses batch
   */
  private async insertHorsesBatch(horses: any[]): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO horses (
        horse_id, horse_name, age, gender, color, sire, dam,
        races_run, wins, places, win_rate, avg_speed_rating,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const horse of horses) {
      await this.runTargetQuery(query, [
        horse.horse_id,
        horse.horse_name,
        horse.age,
        horse.gender,
        horse.color,
        horse.sire,
        horse.dam,
        horse.races_run,
        horse.wins,
        horse.places,
        horse.win_rate,
        horse.avg_speed_rating,
        horse.created_at,
        horse.updated_at,
      ]);
    }
  }

  /**
   * Migrate race entries
   */
  private async migrateRaceEntries(): Promise<void> {
    console.log('[Migration] Migrating race entries...');

    const query = `
      SELECT 
        id, race_id, horse_id, barrier_position, weight_kg, jockey_name,
        trainer_name, form_string, odds_decimal, predicted_position,
        predicted_confidence, finishing_position, result_status,
        created_at, updated_at
      FROM race_entries
      WHERE race_id IN (
        SELECT race_id FROM races WHERE race_date > NOW() - INTERVAL '90 days'
      )
      LIMIT ?
    `;

    const rows = await this.querySource(query, [500000]);
    console.log(`[Migration] Found ${rows.length} race entries to migrate`);

    for (let i = 0; i < rows.length; i += this.config.batchSize) {
      const batch = rows.slice(i, i + this.config.batchSize);
      await this.insertRaceEntriesBatch(batch);
      this.stats.rowsMigrated += batch.length;
    }

    this.stats.tablesProcessed++;
    console.log(`[Migration] Migrated ${rows.length} race entries`);
  }

  /**
   * Insert race entries batch
   */
  private async insertRaceEntriesBatch(entries: any[]): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO race_entries (
        race_id, horse_id, barrier_position, weight_kg, jockey_name,
        trainer_name, form_string, odds_decimal, predicted_position,
        predicted_confidence, finishing_position, result_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const entry of entries) {
      await this.runTargetQuery(query, [
        entry.race_id,
        entry.horse_id,
        entry.barrier_position,
        entry.weight_kg,
        entry.jockey_name,
        entry.trainer_name,
        entry.form_string,
        entry.odds_decimal,
        entry.predicted_position,
        entry.predicted_confidence,
        entry.finishing_position,
        entry.result_status,
        entry.created_at,
        entry.updated_at,
      ]);
    }
  }

  /**
   * Migrate predictions
   */
  private async migratePredictions(): Promise<void> {
    console.log('[Migration] Migrating predictions...');

    const query = `
      SELECT 
        id, prediction_id, race_id, model_name, predictions_json,
        confidence_scores_json, inference_time_ms, rank_1_horse,
        rank_2_horse, rank_3_horse, rank_4_horse, created_at, updated_at
      FROM predictions
      WHERE race_id IN (
        SELECT race_id FROM races WHERE race_date > NOW() - INTERVAL '90 days'
      )
      LIMIT ?
    `;

    const rows = await this.querySource(query, [500000]);
    console.log(`[Migration] Found ${rows.length} predictions to migrate`);

    for (let i = 0; i < rows.length; i += this.config.batchSize) {
      const batch = rows.slice(i, i + this.config.batchSize);
      await this.insertPredictionsBatch(batch);
      this.stats.rowsMigrated += batch.length;
    }

    this.stats.tablesProcessed++;
    console.log(`[Migration] Migrated ${rows.length} predictions`);
  }

  /**
   * Insert predictions batch
   */
  private async insertPredictionsBatch(predictions: any[]): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO predictions (
        prediction_id, race_id, model_name, predictions_json,
        confidence_scores_json, inference_time_ms, rank_1_horse,
        rank_2_horse, rank_3_horse, rank_4_horse, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const pred of predictions) {
      await this.runTargetQuery(query, [
        pred.prediction_id,
        pred.race_id,
        pred.model_name,
        pred.predictions_json,
        pred.confidence_scores_json,
        pred.inference_time_ms,
        pred.rank_1_horse,
        pred.rank_2_horse,
        pred.rank_3_horse,
        pred.rank_4_horse,
        pred.created_at,
        pred.updated_at,
      ]);
    }
  }

  /**
   * Migrate accuracy metrics
   */
  private async migrateAccuracyMetrics(): Promise<void> {
    console.log('[Migration] Migrating accuracy metrics...');

    const query = `
      SELECT 
        id, race_id, prediction_id, ndcg_at_4, top_4_accuracy,
        correct_positions, total_predictions, calibration_score,
        created_at
      FROM accuracy_metrics
      WHERE race_id IN (
        SELECT race_id FROM races WHERE race_date > NOW() - INTERVAL '90 days'
      )
      LIMIT ?
    `;

    const rows = await this.querySource(query, [500000]);
    console.log(`[Migration] Found ${rows.length} accuracy metrics to migrate`);

    for (let i = 0; i < rows.length; i += this.config.batchSize) {
      const batch = rows.slice(i, i + this.config.batchSize);
      await this.insertMetricsBatch(batch);
      this.stats.rowsMigrated += batch.length;
    }

    this.stats.tablesProcessed++;
    console.log(`[Migration] Migrated ${rows.length} accuracy metrics`);
  }

  /**
   * Insert metrics batch
   */
  private async insertMetricsBatch(metrics: any[]): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO accuracy_metrics (
        race_id, prediction_id, ndcg_at_4, top_4_accuracy,
        correct_positions, total_predictions, calibration_score,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const metric of metrics) {
      await this.runTargetQuery(query, [
        metric.race_id,
        metric.prediction_id,
        metric.ndcg_at_4,
        metric.top_4_accuracy,
        metric.correct_positions,
        metric.total_predictions,
        metric.calibration_score,
        metric.created_at,
      ]);
    }
  }

  /**
   * Query source PostgreSQL
   */
  private async querySource(query: string, params: any[] = []): Promise<any[]> {
    if (!this.sourcePool) {
      throw new Error('Source pool not initialized');
    }

    try {
      const result = await this.sourcePool.query(query, params);
      return result.rows;
    } catch (error) {
      console.error('[Migration] Query error:', error);
      throw error;
    }
  }

  /**
   * Run query on target SQLite
   */
  private async runTargetQuery(query: string, params: any[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      this.targetDb!.run(query, params, (err) => {
        if (err) {
          console.error('[Migration] Target query error:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Get migration statistics
   */
  getStats(): MigrationStats {
    return this.stats;
  }

  /**
   * Cleanup
   */
  async cleanup(): Promise<void> {
    console.log('[Migration] Cleaning up');

    if (this.sourcePool) {
      await this.sourcePool.end();
    }

    if (this.targetDb) {
      return new Promise((resolve, reject) => {
        this.targetDb!.close((err) => {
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
 * Run migration
 */
export async function runMigration(config: MigrationConfig): Promise<MigrationStats> {
  const manager = new DatabaseMigrationManager(config);

  manager.on('migration-start', () => {
    console.log('Migration started');
  });

  manager.on('migration-complete', (stats) => {
    console.log('Migration complete:', stats);
  });

  manager.on('migration-error', (error) => {
    console.error('Migration error:', error);
  });

  try {
    await manager.initialize();
    const stats = await manager.migrate();
    return stats;
  } finally {
    await manager.cleanup();
  }
}
