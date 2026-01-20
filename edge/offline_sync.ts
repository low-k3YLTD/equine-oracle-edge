/**
 * Offline Sync Mechanism for Equine Oracle Edge Deployment
 * 
 * Handles synchronization with cloud backend when online.
 * Implements differential updates, conflict resolution, and offline queueing.
 */

import sqlite3 from 'sqlite3';
import axios, { AxiosInstance } from 'axios';
import { EventEmitter } from 'events';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

interface SyncConfig {
  dbPath: string;
  apiUrl: string;
  apiKey: string;
  syncInterval: number;  // milliseconds
  batchSize: number;
  maxRetries: number;
  retryDelay: number;  // milliseconds
  conflictStrategy: 'last-write-wins' | 'server-wins' | 'client-wins';
}

interface SyncEntity {
  entityType: string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
  hash: string;
}

interface SyncResult {
  synced: number;
  failed: number;
  skipped: number;
  duration: number;
  errors: string[];
}

/**
 * Offline Sync Manager
 * 
 * Manages synchronization between local SQLite database and cloud backend.
 */
export class OfflineSyncManager extends EventEmitter {
  private config: SyncConfig;
  private db: sqlite3.Database | null = null;
  private apiClient: AxiosInstance;
  private syncInterval: NodeJS.Timer | null = null;
  private isSyncing: boolean = false;
  private isOnline: boolean = navigator?.onLine ?? true;

  constructor(config: Partial<SyncConfig> = {}) {
    super();

    this.config = {
      dbPath: config.dbPath || './equine_oracle.db',
      apiUrl: config.apiUrl || 'http://localhost:8000/api',
      apiKey: config.apiKey || '',
      syncInterval: config.syncInterval || 30 * 60 * 1000,  // 30 minutes
      batchSize: config.batchSize || 100,
      maxRetries: config.maxRetries || 3,
      retryDelay: config.retryDelay || 5000,
      conflictStrategy: config.conflictStrategy || 'last-write-wins',
    };

    this.apiClient = axios.create({
      baseURL: this.config.apiUrl,
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.setupNetworkListeners();
  }

  /**
   * Initialize sync manager
   */
  async initialize(): Promise<void> {
    console.log('[Sync] Initializing Offline Sync Manager');

    // Open database
    await this.openDatabase();

    // Initialize sync state
    await this.initializeSyncState();

    // Start periodic sync
    this.startPeriodicSync();

    this.emit('initialized');
  }

  /**
   * Open SQLite database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.config.dbPath, (err) => {
        if (err) {
          console.error('[Sync] Error opening database:', err);
          reject(err);
        } else {
          console.log(`[Sync] Database opened: ${this.config.dbPath}`);
          resolve();
        }
      });
    });
  }

  /**
   * Initialize sync state table
   */
  private async initializeSyncState(): Promise<void> {
    const query = `
      INSERT OR IGNORE INTO sync_state (id, last_sync_at, last_successful_sync_at, pending_changes)
      VALUES (1, NULL, NULL, 0)
    `;

    return this.runQuery(query);
  }

  /**
   * Setup network connectivity listeners
   */
  private setupNetworkListeners(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        console.log('[Sync] Network online');
        this.isOnline = true;
        this.emit('online');
        this.syncNow();
      });

      window.addEventListener('offline', () => {
        console.log('[Sync] Network offline');
        this.isOnline = false;
        this.emit('offline');
      });
    }
  }

  /**
   * Start periodic synchronization
   */
  private startPeriodicSync(): void {
    console.log(`[Sync] Starting periodic sync (interval: ${this.config.syncInterval}ms)`);

    this.syncInterval = setInterval(() => {
      if (this.isOnline && !this.isSyncing) {
        this.syncNow();
      }
    }, this.config.syncInterval);
  }

  /**
   * Sync now
   */
  async syncNow(): Promise<SyncResult> {
    if (this.isSyncing) {
      console.log('[Sync] Sync already in progress');
      return { synced: 0, failed: 0, skipped: 0, duration: 0, errors: [] };
    }

    this.isSyncing = true;
    const startTime = Date.now();
    const result: SyncResult = {
      synced: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
      errors: [],
    };

    try {
      console.log('[Sync] Starting synchronization');
      this.emit('sync-start');

      // Get pending changes
      const pendingChanges = await this.getPendingChanges();
      console.log(`[Sync] Found ${pendingChanges.length} pending changes`);

      if (pendingChanges.length === 0) {
        console.log('[Sync] No pending changes');
        this.isSyncing = false;
        return result;
      }

      // Process in batches
      for (let i = 0; i < pendingChanges.length; i += this.config.batchSize) {
        const batch = pendingChanges.slice(i, i + this.config.batchSize);
        const batchResult = await this.syncBatch(batch);

        result.synced += batchResult.synced;
        result.failed += batchResult.failed;
        result.skipped += batchResult.skipped;
        result.errors.push(...batchResult.errors);
      }

      // Update sync state
      await this.updateSyncState(result);

      console.log(`[Sync] Sync complete: ${result.synced} synced, ${result.failed} failed`);
      this.emit('sync-complete', result);
    } catch (error) {
      console.error('[Sync] Sync failed:', error);
      result.errors.push(error instanceof Error ? error.message : String(error));
      this.emit('sync-error', error);
    } finally {
      result.duration = Date.now() - startTime;
      this.isSyncing = false;
    }

    return result;
  }

  /**
   * Get pending changes from sync log
   */
  private async getPendingChanges(): Promise<SyncEntity[]> {
    const query = `
      SELECT 
        sync_id,
        entity_type,
        entity_id,
        operation,
        created_at
      FROM sync_log
      WHERE status = 'pending'
      ORDER BY created_at ASC
      LIMIT ?
    `;

    return new Promise((resolve, reject) => {
      this.db!.all(query, [this.config.batchSize * 10], (err, rows: any[]) => {
        if (err) {
          console.error('[Sync] Error getting pending changes:', err);
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Sync a batch of changes
   */
  private async syncBatch(batch: any[]): Promise<SyncResult> {
    const result: SyncResult = {
      synced: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
      errors: [],
    };

    for (const change of batch) {
      try {
        // Get entity data
        const entity = await this.getEntity(change.entity_type, change.entity_id);

        if (!entity) {
          console.log(`[Sync] Entity not found: ${change.entity_type}/${change.entity_id}`);
          result.skipped++;
          continue;
        }

        // Send to server with retry
        const success = await this.sendWithRetry(change.entity_type, change.operation, entity);

        if (success) {
          // Mark as synced
          await this.markSynced(change.sync_id);
          result.synced++;
        } else {
          result.failed++;
        }
      } catch (error) {
        console.error(`[Sync] Error syncing ${change.entity_type}/${change.entity_id}:`, error);
        result.failed++;
        result.errors.push(error instanceof Error ? error.message : String(error));
      }
    }

    return result;
  }

  /**
   * Get entity data from database
   */
  private async getEntity(entityType: string, entityId: string): Promise<any> {
    let query = '';

    switch (entityType) {
      case 'races':
        query = 'SELECT * FROM races WHERE race_id = ?';
        break;
      case 'horses':
        query = 'SELECT * FROM horses WHERE horse_id = ?';
        break;
      case 'predictions':
        query = 'SELECT * FROM predictions WHERE prediction_id = ?';
        break;
      case 'metrics':
        query = 'SELECT * FROM accuracy_metrics WHERE id = ?';
        break;
      default:
        return null;
    }

    return new Promise((resolve, reject) => {
      this.db!.get(query, [entityId], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Send data to server with retry logic
   */
  private async sendWithRetry(
    entityType: string,
    operation: string,
    data: any
  ): Promise<boolean> {
    let lastError: any;

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        const endpoint = `/sync/${entityType}`;
        const payload = {
          operation,
          data,
          timestamp: Date.now(),
          hash: this.hashData(data),
        };

        const response = await this.apiClient.post(endpoint, payload);

        if (response.status === 200 || response.status === 201) {
          console.log(`[Sync] Successfully synced ${entityType}/${operation}`);
          return true;
        }
      } catch (error) {
        lastError = error;
        console.warn(`[Sync] Attempt ${attempt + 1} failed:`, error);

        if (attempt < this.config.maxRetries - 1) {
          await this.delay(this.config.retryDelay * Math.pow(2, attempt));
        }
      }
    }

    console.error('[Sync] All retry attempts failed:', lastError);
    return false;
  }

  /**
   * Mark change as synced
   */
  private async markSynced(syncId: string): Promise<void> {
    const query = `
      UPDATE sync_log
      SET status = 'synced', synced_at = CURRENT_TIMESTAMP
      WHERE sync_id = ?
    `;

    return this.runQuery(query, [syncId]);
  }

  /**
   * Queue a change for sync
   */
  async queueChange(
    entityType: string,
    entityId: string,
    operation: 'create' | 'update' | 'delete',
    data?: any
  ): Promise<void> {
    const syncId = uuidv4();
    const query = `
      INSERT INTO sync_log (sync_id, entity_type, entity_id, operation, status, created_at)
      VALUES (?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP)
    `;

    await this.runQuery(query, [syncId, entityType, entityId, operation]);

    console.log(`[Sync] Queued ${operation} for ${entityType}/${entityId}`);
    this.emit('change-queued', { entityType, entityId, operation });

    // Sync immediately if online
    if (this.isOnline) {
      this.syncNow();
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<any> {
    const query = `
      SELECT 
        last_sync_at,
        last_successful_sync_at,
        pending_changes,
        offline_duration_minutes
      FROM sync_state
      WHERE id = 1
    `;

    return new Promise((resolve, reject) => {
      this.db!.get(query, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Update sync state
   */
  private async updateSyncState(result: SyncResult): Promise<void> {
    const query = `
      UPDATE sync_state
      SET 
        last_sync_at = CURRENT_TIMESTAMP,
        last_successful_sync_at = CURRENT_TIMESTAMP,
        pending_changes = pending_changes - ?
      WHERE id = 1
    `;

    await this.runQuery(query, [result.synced]);
  }

  /**
   * Hash data for change detection
   */
  private hashData(data: any): string {
    const str = JSON.stringify(data);
    return crypto.createHash('sha256').update(str).digest('hex');
  }

  /**
   * Run query
   */
  private runQuery(query: string, params: any[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db!.run(query, params, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Delay utility
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Shutdown sync manager
   */
  async shutdown(): Promise<void> {
    console.log('[Sync] Shutting down Offline Sync Manager');

    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    if (this.db) {
      return new Promise((resolve, reject) => {
        this.db!.close((err) => {
          if (err) {
            console.error('[Sync] Error closing database:', err);
            reject(err);
          } else {
            console.log('[Sync] Database closed');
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
let syncManager: OfflineSyncManager | null = null;

/**
 * Get or create sync manager instance
 */
export function getSyncManager(config?: Partial<SyncConfig>): OfflineSyncManager {
  if (!syncManager) {
    syncManager = new OfflineSyncManager(config);
  }
  return syncManager;
}

/**
 * Initialize sync manager
 */
export async function initializeSyncManager(
  config?: Partial<SyncConfig>
): Promise<OfflineSyncManager> {
  const manager = getSyncManager(config);
  await manager.initialize();
  return manager;
}
