/**
 * Database Backup and Restore Utilities for Equine Oracle Edge Deployment
 * 
 * Handles backup creation, compression, encryption, and restoration.
 */

import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';

interface BackupConfig {
  dbPath: string;
  backupDir: string;
  maxBackups: number;
  compressionLevel: number;  // 1-9
  encryptionKey?: string;
  autoBackupInterval?: number;  // milliseconds
}

interface BackupInfo {
  backupId: string;
  timestamp: number;
  size: number;
  compressedSize: number;
  encrypted: boolean;
  checksum: string;
  version: string;
}

/**
 * Database Backup Manager
 * 
 * Handles backup creation, compression, encryption, and restoration.
 */
export class DatabaseBackupManager extends EventEmitter {
  private config: BackupConfig;
  private db: sqlite3.Database | null = null;
  private autoBackupInterval: NodeJS.Timer | null = null;
  private backups: Map<string, BackupInfo> = new Map();

  constructor(config: BackupConfig) {
    super();
    this.config = config;

    // Create backup directory if it doesn't exist
    if (!fs.existsSync(config.backupDir)) {
      fs.mkdirSync(config.backupDir, { recursive: true });
    }
  }

  /**
   * Initialize backup manager
   */
  async initialize(): Promise<void> {
    console.log('[Backup] Initializing Database Backup Manager');

    // Open database
    await this.openDatabase();

    // Load existing backups
    await this.loadBackupMetadata();

    // Start auto-backup if configured
    if (this.config.autoBackupInterval) {
      this.startAutoBackup();
    }

    this.emit('initialized');
  }

  /**
   * Open database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.config.dbPath, (err) => {
        if (err) {
          console.error('[Backup] Error opening database:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Create backup
   */
  async createBackup(): Promise<BackupInfo> {
    console.log('[Backup] Creating database backup');
    const startTime = Date.now();

    try {
      const backupId = uuidv4();
      const timestamp = Date.now();

      // Create backup file path
      const backupPath = path.join(
        this.config.backupDir,
        `backup_${timestamp}_${backupId}.db`
      );

      // Backup database
      await this.backupDatabase(this.config.dbPath, backupPath);

      // Get original size
      const stats = fs.statSync(backupPath);
      const originalSize = stats.size;

      // Compress backup
      const compressedPath = await this.compressBackup(backupPath);
      const compressedStats = fs.statSync(compressedPath);
      const compressedSize = compressedStats.size;

      // Encrypt if configured
      let finalPath = compressedPath;
      let encrypted = false;

      if (this.config.encryptionKey) {
        finalPath = await this.encryptBackup(compressedPath);
        encrypted = true;
        fs.unlinkSync(compressedPath);  // Remove unencrypted backup
      }

      // Calculate checksum
      const checksum = await this.calculateChecksum(finalPath);

      // Create backup info
      const backupInfo: BackupInfo = {
        backupId,
        timestamp,
        size: originalSize,
        compressedSize: compressedSize,
        encrypted,
        checksum,
        version: '1.0.0',
      };

      // Store backup metadata
      this.backups.set(backupId, backupInfo);
      await this.saveBackupMetadata();

      // Cleanup old backups
      await this.cleanupOldBackups();

      // Remove temporary uncompressed backup
      fs.unlinkSync(backupPath);

      const duration = Date.now() - startTime;
      console.log(`[Backup] Backup created: ${backupId} (${compressedSize}B in ${duration}ms)`);

      this.emit('backup-created', backupInfo);
      return backupInfo;
    } catch (error) {
      console.error('[Backup] Error creating backup:', error);
      this.emit('backup-error', error);
      throw error;
    }
  }

  /**
   * Backup database using SQLite backup API
   */
  private async backupDatabase(source: string, destination: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const sourceDb = new sqlite3.Database(source);
      const destDb = new sqlite3.Database(destination);

      sourceDb.serialize(() => {
        // Use SQLite backup API
        const backupDb = sourceDb.backup(destination, (err) => {
          if (err) {
            console.error('[Backup] Backup error:', err);
            reject(err);
          } else {
            console.log('[Backup] Database backed up');
            sourceDb.close();
            destDb.close();
            resolve();
          }
        });
      });
    });
  }

  /**
   * Compress backup
   */
  private async compressBackup(backupPath: string): Promise<string> {
    console.log('[Backup] Compressing backup');

    const compressedPath = `${backupPath}.gz`;

    return new Promise((resolve, reject) => {
      const source = fs.createReadStream(backupPath);
      const destination = fs.createWriteStream(compressedPath);
      const gzip = zlib.createGzip({ level: this.config.compressionLevel });

      source
        .pipe(gzip)
        .pipe(destination)
        .on('finish', () => {
          console.log('[Backup] Backup compressed');
          resolve(compressedPath);
        })
        .on('error', reject);
    });
  }

  /**
   * Encrypt backup
   */
  private async encryptBackup(backupPath: string): Promise<string> {
    console.log('[Backup] Encrypting backup');

    if (!this.config.encryptionKey) {
      throw new Error('Encryption key not configured');
    }

    const encryptedPath = `${backupPath}.enc`;
    const key = crypto.scryptSync(this.config.encryptionKey, 'salt', 32);
    const iv = crypto.randomBytes(16);

    return new Promise((resolve, reject) => {
      const source = fs.createReadStream(backupPath);
      const destination = fs.createWriteStream(encryptedPath);
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);

      // Write IV to beginning of file
      destination.write(iv);

      source
        .pipe(cipher)
        .pipe(destination)
        .on('finish', () => {
          console.log('[Backup] Backup encrypted');
          resolve(encryptedPath);
        })
        .on('error', reject);
    });
  }

  /**
   * Calculate checksum
   */
  private async calculateChecksum(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);

      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /**
   * Restore backup
   */
  async restoreBackup(backupId: string): Promise<void> {
    console.log(`[Backup] Restoring backup: ${backupId}`);

    const backupInfo = this.backups.get(backupId);
    if (!backupInfo) {
      throw new Error(`Backup not found: ${backupId}`);
    }

    try {
      // Find backup file
      const backupPath = this.findBackupFile(backupId);
      if (!backupPath) {
        throw new Error(`Backup file not found: ${backupId}`);
      }

      // Verify checksum
      const checksum = await this.calculateChecksum(backupPath);
      if (checksum !== backupInfo.checksum) {
        throw new Error('Backup checksum mismatch - backup may be corrupted');
      }

      // Decrypt if needed
      let decryptedPath = backupPath;
      if (backupInfo.encrypted) {
        decryptedPath = await this.decryptBackup(backupPath);
      }

      // Decompress
      const decompressedPath = await this.decompressBackup(decryptedPath);

      // Restore database
      await this.restoreDatabase(decompressedPath, this.config.dbPath);

      // Cleanup temporary files
      if (backupInfo.encrypted) {
        fs.unlinkSync(decryptedPath);
      }
      fs.unlinkSync(decompressedPath);

      console.log(`[Backup] Backup restored: ${backupId}`);
      this.emit('backup-restored', backupId);
    } catch (error) {
      console.error('[Backup] Error restoring backup:', error);
      this.emit('restore-error', error);
      throw error;
    }
  }

  /**
   * Find backup file
   */
  private findBackupFile(backupId: string): string | null {
    const files = fs.readdirSync(this.config.backupDir);
    const backupFile = files.find((f) => f.includes(backupId));
    return backupFile ? path.join(this.config.backupDir, backupFile) : null;
  }

  /**
   * Decrypt backup
   */
  private async decryptBackup(encryptedPath: string): Promise<string> {
    console.log('[Backup] Decrypting backup');

    if (!this.config.encryptionKey) {
      throw new Error('Encryption key not configured');
    }

    const decryptedPath = encryptedPath.replace('.enc', '.gz');
    const key = crypto.scryptSync(this.config.encryptionKey, 'salt', 32);

    return new Promise((resolve, reject) => {
      const source = fs.createReadStream(encryptedPath);
      const destination = fs.createWriteStream(decryptedPath);

      // Read IV from beginning of file
      const ivBuffer = Buffer.alloc(16);
      source.read(16, (err, bytesRead, buffer) => {
        if (err) {
          reject(err);
          return;
        }

        const decipher = crypto.createDecipheriv('aes-256-cbc', key, buffer);

        source
          .pipe(decipher)
          .pipe(destination)
          .on('finish', () => {
            console.log('[Backup] Backup decrypted');
            resolve(decryptedPath);
          })
          .on('error', reject);
      });
    });
  }

  /**
   * Decompress backup
   */
  private async decompressBackup(compressedPath: string): Promise<string> {
    console.log('[Backup] Decompressing backup');

    const decompressedPath = compressedPath.replace('.gz', '');

    return new Promise((resolve, reject) => {
      const source = fs.createReadStream(compressedPath);
      const destination = fs.createWriteStream(decompressedPath);
      const gunzip = zlib.createGunzip();

      source
        .pipe(gunzip)
        .pipe(destination)
        .on('finish', () => {
          console.log('[Backup] Backup decompressed');
          resolve(decompressedPath);
        })
        .on('error', reject);
    });
  }

  /**
   * Restore database
   */
  private async restoreDatabase(source: string, destination: string): Promise<void> {
    // Close current database
    if (this.db) {
      await new Promise<void>((resolve) => {
        this.db!.close(() => resolve());
      });
    }

    // Copy backup to destination
    fs.copyFileSync(source, destination);

    // Reopen database
    await this.openDatabase();
  }

  /**
   * Cleanup old backups
   */
  private async cleanupOldBackups(): Promise<void> {
    const backupArray = Array.from(this.backups.values())
      .sort((a, b) => b.timestamp - a.timestamp);

    if (backupArray.length > this.config.maxBackups) {
      const toDelete = backupArray.slice(this.config.maxBackups);

      for (const backup of toDelete) {
        const backupPath = this.findBackupFile(backup.backupId);
        if (backupPath && fs.existsSync(backupPath)) {
          fs.unlinkSync(backupPath);
          this.backups.delete(backup.backupId);
          console.log(`[Backup] Deleted old backup: ${backup.backupId}`);
        }
      }

      await this.saveBackupMetadata();
    }
  }

  /**
   * Start auto-backup
   */
  private startAutoBackup(): void {
    console.log(`[Backup] Starting auto-backup (interval: ${this.config.autoBackupInterval}ms)`);

    this.autoBackupInterval = setInterval(() => {
      this.createBackup().catch((error) => {
        console.error('[Backup] Auto-backup failed:', error);
      });
    }, this.config.autoBackupInterval);
  }

  /**
   * Load backup metadata
   */
  private async loadBackupMetadata(): Promise<void> {
    const metadataPath = path.join(this.config.backupDir, 'backups.json');

    if (fs.existsSync(metadataPath)) {
      try {
        const data = fs.readFileSync(metadataPath, 'utf-8');
        const backups = JSON.parse(data);

        for (const backup of backups) {
          this.backups.set(backup.backupId, backup);
        }

        console.log(`[Backup] Loaded ${backups.length} backup metadata entries`);
      } catch (error) {
        console.error('[Backup] Error loading backup metadata:', error);
      }
    }
  }

  /**
   * Save backup metadata
   */
  private async saveBackupMetadata(): Promise<void> {
    const metadataPath = path.join(this.config.backupDir, 'backups.json');
    const backups = Array.from(this.backups.values());

    fs.writeFileSync(metadataPath, JSON.stringify(backups, null, 2));
  }

  /**
   * Get backup list
   */
  getBackups(): BackupInfo[] {
    return Array.from(this.backups.values())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get backup statistics
   */
  getBackupStats(): any {
    const backups = this.getBackups();
    const totalSize = backups.reduce((sum, b) => sum + b.compressedSize, 0);
    const totalOriginalSize = backups.reduce((sum, b) => sum + b.size, 0);
    const compressionRatio = totalOriginalSize > 0 ? totalSize / totalOriginalSize : 0;

    return {
      totalBackups: backups.length,
      totalSize,
      totalSizeMB: totalSize / (1024 * 1024),
      totalOriginalSize,
      totalOriginalSizeMB: totalOriginalSize / (1024 * 1024),
      compressionRatio,
      oldestBackup: backups[backups.length - 1]?.timestamp,
      newestBackup: backups[0]?.timestamp,
    };
  }

  /**
   * Shutdown backup manager
   */
  async shutdown(): Promise<void> {
    console.log('[Backup] Shutting down Database Backup Manager');

    if (this.autoBackupInterval) {
      clearInterval(this.autoBackupInterval);
    }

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
let backupManager: DatabaseBackupManager | null = null;

/**
 * Get or create backup manager instance
 */
export function getBackupManager(config: BackupConfig): DatabaseBackupManager {
  if (!backupManager) {
    backupManager = new DatabaseBackupManager(config);
  }
  return backupManager;
}

/**
 * Initialize backup manager
 */
export async function initializeBackupManager(
  config: BackupConfig
): Promise<DatabaseBackupManager> {
  const manager = getBackupManager(config);
  await manager.initialize();
  return manager;
}
