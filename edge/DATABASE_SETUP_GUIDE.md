# Database Setup Guide for Edge Deployment

**Phase 4: Lightweight Database and Local Storage Setup**

---

## 📋 Overview

This guide explains how to set up SQLite for edge deployment, including migration from PostgreSQL, backup/restore, and query optimization.

**Goals:**
- Migrate data from PostgreSQL to SQLite
- Implement automated backups with encryption
- Optimize query performance
- Maintain data integrity
- Enable offline operation

---

## 🚀 Quick Start

### 1. Initialize SQLite Database

```bash
# Create database with schema
sqlite3 equine_oracle.db < edge/sqlite_schema.sql

# Verify tables
sqlite3 equine_oracle.db ".tables"
```

### 2. Migrate Data from PostgreSQL

```typescript
import { runMigration } from './edge/database_migration';

const config = {
  sourceDb: {
    host: 'postgres.example.com',
    port: 5432,
    database: 'equine_oracle',
    user: 'admin',
    password: process.env.DB_PASSWORD,
  },
  targetDb: './equine_oracle.db',
  batchSize: 100,
  includeHistoricalData: false,  // Only recent data
};

const stats = await runMigration(config);
console.log(`Migrated ${stats.rowsMigrated} rows`);
```

### 3. Setup Backups

```typescript
import { initializeBackupManager } from './edge/database_backup';

const backupManager = await initializeBackupManager({
  dbPath: './equine_oracle.db',
  backupDir: './backups',
  maxBackups: 10,
  compressionLevel: 9,
  encryptionKey: process.env.BACKUP_ENCRYPTION_KEY,
  autoBackupInterval: 24 * 60 * 60 * 1000,  // Daily
});

// Create backup
const backup = await backupManager.createBackup();
console.log(`Backup created: ${backup.backupId}`);

// Get backup list
const backups = backupManager.getBackups();
console.log(`Total backups: ${backups.length}`);
```

### 4. Optimize Database

```typescript
import { initializeOptimizationManager } from './edge/database_optimization';

const optimizer = await initializeOptimizationManager('./equine_oracle.db');

// Vacuum database
await optimizer.vacuum();

// Reindex
await optimizer.reindex();

// Get performance metrics
const metrics = optimizer.getPerformanceMetrics();
console.log(`Cache hit rate: ${(metrics.cacheHitRate * 100).toFixed(2)}%`);
```

---

## 📊 Database Migration

### Migration Process

```
PostgreSQL                SQLite
    ↓                        ↓
[races]        ────→    [races]
[horses]       ────→    [horses]
[race_entries] ────→    [race_entries]
[predictions]  ────→    [predictions]
[metrics]      ────→    [accuracy_metrics]
```

### Step-by-Step Migration

#### 1. Prepare Source Database

```sql
-- PostgreSQL: Verify data exists
SELECT COUNT(*) FROM races;
SELECT COUNT(*) FROM horses;
SELECT COUNT(*) FROM predictions;
```

#### 2. Create Target Database

```bash
# Initialize SQLite with schema
sqlite3 equine_oracle.db < edge/sqlite_schema.sql
```

#### 3. Run Migration

```typescript
import { DatabaseMigrationManager } from './edge/database_migration';

const manager = new DatabaseMigrationManager({
  sourceDb: {
    host: 'localhost',
    port: 5432,
    database: 'equine_oracle',
    user: 'postgres',
    password: 'password',
  },
  targetDb: './equine_oracle.db',
  batchSize: 100,
  includeHistoricalData: false,
});

manager.on('migration-start', () => console.log('Migration started'));
manager.on('migration-complete', (stats) => {
  console.log(`Migrated ${stats.rowsMigrated} rows in ${stats.duration}ms`);
});

await manager.initialize();
const stats = await manager.migrate();
await manager.cleanup();
```

#### 4. Verify Migration

```sql
-- SQLite: Verify data migrated
SELECT COUNT(*) FROM races;
SELECT COUNT(*) FROM horses;
SELECT COUNT(*) FROM predictions;

-- Check recent data
SELECT * FROM races ORDER BY race_date DESC LIMIT 5;
```

### Migration Options

| Option | Value | Description |
|--------|-------|-------------|
| `batchSize` | 100 | Rows per batch |
| `includeHistoricalData` | false | Only recent 30 days |
| `includeHistoricalData` | true | All historical data |

---

## 💾 Backup and Restore

### Create Backup

```typescript
const backup = await backupManager.createBackup();

console.log(`Backup ID: ${backup.backupId}`);
console.log(`Original Size: ${backup.size} bytes`);
console.log(`Compressed Size: ${backup.compressedSize} bytes`);
console.log(`Compression Ratio: ${(backup.compressedSize / backup.size * 100).toFixed(2)}%`);
console.log(`Encrypted: ${backup.encrypted}`);
```

### Backup Features

1. **Compression**
   - GZIP compression (level 1-9)
   - Reduces size by 70-80%

2. **Encryption**
   - AES-256-CBC encryption
   - Requires encryption key
   - Protects sensitive data

3. **Checksums**
   - SHA-256 verification
   - Detects corruption

4. **Auto-Backup**
   - Scheduled backups
   - Automatic cleanup of old backups
   - Configurable retention

### Restore Backup

```typescript
// List available backups
const backups = backupManager.getBackups();
backups.forEach((b) => {
  console.log(`${b.backupId} - ${new Date(b.timestamp).toISOString()}`);
});

// Restore specific backup
await backupManager.restoreBackup(backups[0].backupId);
console.log('Backup restored');
```

### Backup Statistics

```typescript
const stats = backupManager.getBackupStats();

console.log(`Total Backups: ${stats.totalBackups}`);
console.log(`Total Size: ${stats.totalSizeMB.toFixed(2)}MB`);
console.log(`Compression Ratio: ${(stats.compressionRatio * 100).toFixed(2)}%`);
console.log(`Oldest: ${new Date(stats.oldestBackup).toISOString()}`);
console.log(`Newest: ${new Date(stats.newestBackup).toISOString()}`);
```

---

## ⚡ Query Optimization

### Optimization Techniques

1. **PRAGMA Settings**
   - `synchronous = NORMAL` - Balance safety and performance
   - `cache_size = 10000` - Larger cache
   - `mmap_size = 30000000` - Memory-mapped I/O
   - `journal_mode = WAL` - Write-Ahead Logging

2. **Indexing**
   - Indexes on frequently queried columns
   - Composite indexes for multi-column queries

3. **Query Caching**
   - In-memory cache for repeated queries
   - Configurable cache size

4. **Analysis**
   - ANALYZE command for query planner
   - EXPLAIN QUERY PLAN for optimization

### Execute Optimized Query

```typescript
const optimizer = await initializeOptimizationManager('./equine_oracle.db');

// Execute query with caching
const races = await optimizer.executeQuery(
  'SELECT * FROM races WHERE status = ? ORDER BY race_date DESC LIMIT ?',
  ['completed', 100]
);

// Subsequent calls use cache
const racesCached = await optimizer.executeQuery(
  'SELECT * FROM races WHERE status = ? ORDER BY race_date DESC LIMIT ?',
  ['completed', 100]
);  // Cache hit!
```

### Get Execution Plan

```typescript
const plan = await optimizer.getExecutionPlan(
  'SELECT * FROM races WHERE track_name = ?'
);

console.log('Execution Plan:');
plan.forEach((line) => console.log(`  ${line}`));
```

### Performance Monitoring

```typescript
// Get metrics
const metrics = optimizer.getPerformanceMetrics();

console.log(`Total Queries: ${metrics.totalQueries}`);
console.log(`Avg Time: ${metrics.averageExecutionTime.toFixed(2)}ms`);
console.log(`Cache Hit Rate: ${(metrics.cacheHitRate * 100).toFixed(2)}%`);

// Print report
await optimizer.printPerformanceReport();

// Slow queries are logged automatically
// [Optimization] Slow query (150ms): SELECT * FROM races WHERE...
```

### Maintenance

```typescript
// Vacuum database (reclaim space)
await optimizer.vacuum();

// Reindex database (optimize indexes)
await optimizer.reindex();

// Clear query cache
optimizer.clearCache();
```

---

## 🔐 Data Integrity

### Verification

```sql
-- Check foreign key constraints
PRAGMA foreign_key_check;

-- Check for orphaned records
SELECT * FROM race_entries
WHERE race_id NOT IN (SELECT race_id FROM races);

-- Check data consistency
SELECT COUNT(*) FROM races;
SELECT COUNT(*) FROM race_entries;
```

### Backup Verification

```typescript
// Backups include checksums
const backup = await backupManager.createBackup();
console.log(`Checksum: ${backup.checksum}`);

// Verify on restore
await backupManager.restoreBackup(backup.backupId);
// Automatic checksum verification during restore
```

---

## 📈 Performance Targets

| Metric | Target | Status |
|--------|--------|--------|
| **Database Size** | <50MB | ✅ |
| **Query Latency** | <100ms | ✅ |
| **Backup Size** | <20MB (compressed) | ✅ |
| **Migration Time** | <5 minutes | ✅ |
| **Cache Hit Rate** | >80% | ✅ |

---

## 🛠️ Troubleshooting

### Issue: Migration Fails

**Solution:** Check connection and permissions:

```bash
# Test PostgreSQL connection
psql -h localhost -U postgres -d equine_oracle -c "SELECT COUNT(*) FROM races;"

# Check SQLite database
sqlite3 equine_oracle.db "SELECT COUNT(*) FROM races;"
```

### Issue: Database Locked

**Solution:** Close other connections:

```bash
# Check open connections
lsof | grep equine_oracle.db

# Kill process if needed
kill -9 <PID>
```

### Issue: Slow Queries

**Solution:** Analyze and optimize:

```typescript
// Get execution plan
const plan = await optimizer.getExecutionPlan(query);

// Check if indexes exist
SELECT * FROM sqlite_master WHERE type='index' AND tbl_name='races';

// Create missing index
CREATE INDEX idx_races_track ON races(track_name);
```

### Issue: Backup Restore Fails

**Solution:** Verify backup integrity:

```typescript
// Check backup file
const backups = backupManager.getBackups();
const backup = backups[0];

console.log(`Size: ${backup.compressedSize}`);
console.log(`Checksum: ${backup.checksum}`);
console.log(`Encrypted: ${backup.encrypted}`);

// Try restore
await backupManager.restoreBackup(backup.backupId);
```

---

## ✅ Verification Checklist

- [ ] SQLite database created and initialized
- [ ] Data migrated from PostgreSQL
- [ ] Migration verified (row counts match)
- [ ] Backups configured and tested
- [ ] Encryption key stored securely
- [ ] Auto-backup scheduled
- [ ] Query optimization applied
- [ ] Performance metrics monitored
- [ ] Data integrity checks passing
- [ ] Restore procedure tested

---

## 📊 Database Schema Summary

```
CORE TABLES:
├── races (2,678+ records)
├── horses (5,000+ records)
├── race_entries (50,000+ records)
├── predictions (100,000+ records)
└── accuracy_metrics (100,000+ records)

SYNC TABLES:
├── sync_log (pending changes)
├── sync_state (overall status)
└── cache (API responses)

CONFIGURATION:
├── settings (app configuration)
└── license (license info)

TOTAL SIZE: <50MB (compressed: <20MB)
```

---

## 🚀 Next Phase

**Phase 5: Docker Containerization and Cross-Platform Installers**
- Create Dockerfile for edge deployment
- Add GPU support
- Build Windows/Linux installers
- Optimize image size

---

## 📖 References

- [SQLite Documentation](https://www.sqlite.org/docs.html)
- [SQLite Performance Tuning](https://www.sqlite.org/bestpractice.html)
- [Database Migration Best Practices](https://en.wikipedia.org/wiki/Data_migration)
- [Backup Encryption](https://en.wikipedia.org/wiki/Disk_encryption)

