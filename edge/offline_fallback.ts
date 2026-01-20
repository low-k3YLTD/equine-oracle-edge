/**
 * Offline Fallback Service for Equine Oracle Edge Deployment
 * 
 * Provides cached responses and fallback logic when APIs are unavailable.
 * Handles weather, form data, and other external API dependencies.
 */

import sqlite3 from 'sqlite3';

interface CacheEntry {
  key: string;
  value: any;
  expiresAt: number;
  ttlSeconds: number;
}

interface FallbackConfig {
  dbPath: string;
  defaultTtlHours: number;
  maxCacheSize: number;
}

/**
 * Offline Fallback Service
 * 
 * Manages caching and fallback logic for external API calls.
 */
export class OfflineFallbackService {
  private config: FallbackConfig;
  private db: sqlite3.Database | null = null;
  private memoryCache: Map<string, CacheEntry> = new Map();

  constructor(config: Partial<FallbackConfig> = {}) {
    this.config = {
      dbPath: config.dbPath || './equine_oracle.db',
      defaultTtlHours: config.defaultTtlHours || 24,
      maxCacheSize: config.maxCacheSize || 10000,
    };
  }

  /**
   * Initialize fallback service
   */
  async initialize(): Promise<void> {
    console.log('[Fallback] Initializing Offline Fallback Service');
    await this.openDatabase();
    await this.cleanupExpiredCache();
  }

  /**
   * Open database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.config.dbPath, (err) => {
        if (err) {
          console.error('[Fallback] Error opening database:', err);
          reject(err);
        } else {
          console.log('[Fallback] Database opened');
          resolve();
        }
      });
    });
  }

  /**
   * Get cached value
   */
  async get(key: string): Promise<any | null> {
    // Check memory cache first
    const cached = this.memoryCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      console.log(`[Fallback] Cache hit (memory): ${key}`);
      return cached.value;
    }

    // Check database cache
    const dbCached = await this.getFromDatabase(key);
    if (dbCached) {
      // Update memory cache
      this.memoryCache.set(key, {
        key,
        value: dbCached,
        expiresAt: Date.now() + this.config.defaultTtlHours * 60 * 60 * 1000,
        ttlSeconds: this.config.defaultTtlHours * 3600,
      });
      console.log(`[Fallback] Cache hit (database): ${key}`);
      return dbCached;
    }

    console.log(`[Fallback] Cache miss: ${key}`);
    return null;
  }

  /**
   * Set cached value
   */
  async set(key: string, value: any, ttlHours?: number): Promise<void> {
    const ttl = ttlHours || this.config.defaultTtlHours;
    const expiresAt = Date.now() + ttl * 60 * 60 * 1000;

    // Update memory cache
    this.memoryCache.set(key, {
      key,
      value,
      expiresAt,
      ttlSeconds: ttl * 3600,
    });

    // Update database cache
    await this.setInDatabase(key, value, ttl);

    console.log(`[Fallback] Cached: ${key} (TTL: ${ttl}h)`);
  }

  /**
   * Get from database
   */
  private getFromDatabase(key: string): Promise<any | null> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT cache_value
        FROM cache
        WHERE cache_key = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
      `;

      this.db!.get(query, [key], (err, row: any) => {
        if (err) {
          console.error('[Fallback] Error reading cache:', err);
          reject(err);
        } else {
          try {
            const value = row ? JSON.parse(row.cache_value) : null;
            resolve(value);
          } catch (e) {
            console.error('[Fallback] Error parsing cached value:', e);
            resolve(null);
          }
        }
      });
    });
  }

  /**
   * Set in database
   */
  private setInDatabase(key: string, value: any, ttlHours: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT OR REPLACE INTO cache (cache_key, cache_value, ttl_seconds, expires_at)
        VALUES (?, ?, ?, datetime('now', '+' || ? || ' hours'))
      `;

      const ttlSeconds = ttlHours * 3600;
      this.db!.run(query, [key, JSON.stringify(value), ttlSeconds, ttlHours], (err) => {
        if (err) {
          console.error('[Fallback] Error writing cache:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Get weather fallback
   */
  async getWeatherFallback(trackName: string): Promise<any> {
    const key = `weather:${trackName}`;
    const cached = await this.get(key);

    if (cached) {
      return cached;
    }

    // Return default weather conditions
    return {
      temperature: 15,
      wind_speed: 10,
      precipitation: 0,
      going: 'good',
      source: 'fallback',
    };
  }

  /**
   * Get form data fallback
   */
  async getFormFallback(horseId: string): Promise<any> {
    const key = `form:${horseId}`;
    const cached = await this.get(key);

    if (cached) {
      return cached;
    }

    // Query database for cached form
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          races_run,
          wins,
          places,
          win_rate,
          avg_speed_rating
        FROM horses
        WHERE horse_id = ?
      `;

      this.db!.get(query, [horseId], (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || {
            races_run: 0,
            wins: 0,
            places: 0,
            win_rate: 0,
            avg_speed_rating: 0,
            source: 'fallback',
          });
        }
      });
    });
  }

  /**
   * Get odds fallback
   */
  async getOddsFallback(raceId: string, horseId: string): Promise<number> {
    const key = `odds:${raceId}:${horseId}`;
    const cached = await this.get(key);

    if (cached) {
      return cached;
    }

    // Query database for cached odds
    return new Promise((resolve, reject) => {
      const query = `
        SELECT odds_decimal
        FROM race_entries
        WHERE race_id = ? AND horse_id = ?
      `;

      this.db!.get(query, [raceId, horseId], (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          // Return last known odds or default
          resolve(row?.odds_decimal || 5.0);
        }
      });
    });
  }

  /**
   * Cache weather data
   */
  async cacheWeather(trackName: string, weatherData: any, ttlHours?: number): Promise<void> {
    const key = `weather:${trackName}`;
    await this.set(key, weatherData, ttlHours);
  }

  /**
   * Cache form data
   */
  async cacheForm(horseId: string, formData: any, ttlHours?: number): Promise<void> {
    const key = `form:${horseId}`;
    await this.set(key, formData, ttlHours);
  }

  /**
   * Cache odds
   */
  async cacheOdds(raceId: string, horseId: string, odds: number, ttlHours?: number): Promise<void> {
    const key = `odds:${raceId}:${horseId}`;
    await this.set(key, odds, ttlHours);
  }

  /**
   * Cleanup expired cache entries
   */
  private async cleanupExpiredCache(): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `
        DELETE FROM cache
        WHERE expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP
      `;

      this.db!.run(query, (err) => {
        if (err) {
          console.error('[Fallback] Error cleaning up cache:', err);
          reject(err);
        } else {
          console.log('[Fallback] Expired cache entries cleaned up');
          resolve();
        }
      });
    });
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<any> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          COUNT(*) as total_entries,
          SUM(LENGTH(cache_value)) as total_size_bytes,
          COUNT(CASE WHEN expires_at > CURRENT_TIMESTAMP THEN 1 END) as valid_entries,
          COUNT(CASE WHEN expires_at <= CURRENT_TIMESTAMP THEN 1 END) as expired_entries
        FROM cache
      `;

      this.db!.get(query, (err, row: any) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            totalEntries: row?.total_entries || 0,
            totalSizeBytes: row?.total_size_bytes || 0,
            totalSizeMB: (row?.total_size_bytes || 0) / (1024 * 1024),
            validEntries: row?.valid_entries || 0,
            expiredEntries: row?.expired_entries || 0,
            memoryCacheSize: this.memoryCache.size,
          });
        }
      });
    });
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = 'DELETE FROM cache';

      this.db!.run(query, (err) => {
        if (err) {
          console.error('[Fallback] Error clearing cache:', err);
          reject(err);
        } else {
          this.memoryCache.clear();
          console.log('[Fallback] Cache cleared');
          resolve();
        }
      });
    });
  }

  /**
   * Shutdown fallback service
   */
  async shutdown(): Promise<void> {
    console.log('[Fallback] Shutting down Offline Fallback Service');

    if (this.db) {
      return new Promise((resolve, reject) => {
        this.db!.close((err) => {
          if (err) {
            console.error('[Fallback] Error closing database:', err);
            reject(err);
          } else {
            console.log('[Fallback] Database closed');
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
let fallbackService: OfflineFallbackService | null = null;

/**
 * Get or create fallback service instance
 */
export function getFallbackService(config?: Partial<FallbackConfig>): OfflineFallbackService {
  if (!fallbackService) {
    fallbackService = new OfflineFallbackService(config);
  }
  return fallbackService;
}

/**
 * Initialize fallback service
 */
export async function initializeFallbackService(
  config?: Partial<FallbackConfig>
): Promise<OfflineFallbackService> {
  const service = getFallbackService(config);
  await service.initialize();
  return service;
}
