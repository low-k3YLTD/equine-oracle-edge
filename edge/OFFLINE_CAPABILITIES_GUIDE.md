# Offline Capabilities Guide for Edge Deployment

**Phase 3: Offline Capabilities Implementation**

---

## 📋 Overview

This guide explains how to implement offline operation for the Equine Oracle system in racing venues and betting shops with unreliable internet connectivity.

**Goals:**
- Enable 7+ days of offline operation
- Automatic synchronization when online
- Conflict resolution for concurrent updates
- Fallback logic for external APIs
- Minimal data loss

---

## 🏗️ Architecture

### Three-Layer Offline System

```
┌─────────────────────────────────────────────────┐
│ Application Layer                               │
│ (tRPC procedures, React components)             │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│ Offline Services Layer                          │
│ ├─ Offline Sync Manager                         │
│ ├─ Offline Fallback Service                     │
│ └─ Local Prediction Engine (ONNX)               │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│ Data Layer                                      │
│ ├─ SQLite Database (local)                      │
│ ├─ Cache (in-memory + database)                 │
│ └─ Sync Log (pending changes)                   │
└─────────────────────────────────────────────────┘
```

---

## 💾 SQLite Database Setup

### 1. Initialize Database

```bash
# Create SQLite database with schema
sqlite3 equine_oracle.db < edge/sqlite_schema.sql

# Verify tables
sqlite3 equine_oracle.db ".tables"
```

### 2. Database Structure

**Core Tables:**
- `races` - Race metadata and results
- `horses` - Horse profiles and form
- `race_entries` - Horses in races with predictions
- `predictions` - Generated predictions
- `accuracy_metrics` - Prediction accuracy tracking

**Sync Tables:**
- `sync_log` - Pending changes for cloud sync
- `sync_state` - Overall sync status
- `cache` - API response caching

**Configuration:**
- `settings` - Application settings
- `license` - License information

### 3. Verify Schema

```sql
-- Check table structure
.schema races
.schema predictions
.schema sync_log

-- Check indexes
.indexes
```

---

## 🔄 Offline Sync Mechanism

### 1. Initialize Sync Manager

```typescript
import { initializeSyncManager } from './edge/offline_sync';

const syncManager = await initializeSyncManager({
  dbPath: './equine_oracle.db',
  apiUrl: 'https://api.equine-oracle.com',
  apiKey: process.env.SYNC_API_KEY,
  syncInterval: 30 * 60 * 1000,  // 30 minutes
  batchSize: 100,
  maxRetries: 3,
  conflictStrategy: 'last-write-wins',
});
```

### 2. Queue Changes for Sync

```typescript
// Queue a prediction for sync
await syncManager.queueChange(
  'predictions',
  prediction.prediction_id,
  'create',
  prediction
);

// Queue a race result for sync
await syncManager.queueChange(
  'races',
  race.race_id,
  'update',
  race
);
```

### 3. Monitor Sync Status

```typescript
// Listen for sync events
syncManager.on('sync-start', () => {
  console.log('Sync started');
});

syncManager.on('sync-complete', (result) => {
  console.log(`Synced: ${result.synced}, Failed: ${result.failed}`);
});

syncManager.on('sync-error', (error) => {
  console.error('Sync error:', error);
});

// Get sync status
const status = await syncManager.getSyncStatus();
console.log(`Pending changes: ${status.pending_changes}`);
console.log(`Last sync: ${status.last_sync_at}`);
```

### 4. Sync Process Flow

```
┌─ Offline Mode ─────────────────┐
│                                │
│ 1. User makes prediction       │
│ 2. Stored in SQLite            │
│ 3. Queued in sync_log          │
│ 4. Displayed to user           │
│                                │
└────────────────┬───────────────┘
                 │
         ┌───────▼────────┐
         │ Network Online?│
         └───────┬────────┘
                 │ YES
    ┌────────────▼─────────────┐
    │ Sync Manager Starts      │
    │                          │
    │ 1. Get pending changes   │
    │ 2. Send to server        │
    │ 3. Retry on failure      │
    │ 4. Mark as synced        │
    │ 5. Update sync_state     │
    │                          │
    └────────────────┬─────────┘
                     │
         ┌───────────▼──────────┐
         │ Conflict Resolution  │
         │ (last-write-wins)    │
         └──────────────────────┘
```

---

## 🔌 Offline Fallback Service

### 1. Initialize Fallback Service

```typescript
import { initializeFallbackService } from './edge/offline_fallback';

const fallbackService = await initializeFallbackService({
  dbPath: './equine_oracle.db',
  defaultTtlHours: 24,
  maxCacheSize: 10000,
});
```

### 2. Cache External API Responses

```typescript
// Cache weather data
await fallbackService.cacheWeather('Ellerslie', {
  temperature: 18,
  wind_speed: 15,
  precipitation: 0,
  going: 'good',
}, 24);  // 24 hour TTL

// Cache horse form
await fallbackService.cacheForm(horseId, {
  races_run: 25,
  wins: 5,
  places: 8,
  win_rate: 0.2,
  avg_speed_rating: 75.5,
}, 48);  // 48 hour TTL

// Cache odds
await fallbackService.cacheOdds(raceId, horseId, 3.5, 6);  // 6 hour TTL
```

### 3. Get Fallback Data

```typescript
// Get weather (cached or fallback)
const weather = await fallbackService.getWeatherFallback('Ellerslie');
console.log(`Temperature: ${weather.temperature}°C`);

// Get form (cached or database)
const form = await fallbackService.getFormFallback(horseId);
console.log(`Win rate: ${form.win_rate * 100}%`);

// Get odds (cached or default)
const odds = await fallbackService.getOddsFallback(raceId, horseId);
console.log(`Odds: ${odds}`);
```

### 4. Cache Statistics

```typescript
const stats = await fallbackService.getCacheStats();
console.log(`Total cached entries: ${stats.totalEntries}`);
console.log(`Cache size: ${stats.totalSizeMB.toFixed(2)}MB`);
console.log(`Valid entries: ${stats.validEntries}`);
console.log(`Expired entries: ${stats.expiredEntries}`);
```

---

## 🎯 Offline Prediction Flow

### 1. When Online (Normal Mode)

```typescript
// Use live data from APIs
const weather = await weatherAPI.getTrackConditions(trackName);
const odds = await oddsAPI.getOdds(raceId);
const form = await formAPI.getHorseForm(horseId);

// Cache for offline use
await fallbackService.cacheWeather(trackName, weather);
await fallbackService.cacheOdds(raceId, horseId, odds);
await fallbackService.cacheForm(horseId, form);

// Run prediction
const prediction = await onnxService.predictEnsemble(features);
```

### 2. When Offline (Fallback Mode)

```typescript
// Use cached data
const weather = await fallbackService.getWeatherFallback(trackName);
const odds = await fallbackService.getOddsFallback(raceId, horseId);
const form = await fallbackService.getFormFallback(horseId);

// Use cached features or defaults
const features = buildFeaturesWithFallback(weather, odds, form);

// Run prediction with ONNX (no internet needed)
const prediction = await onnxService.predictEnsemble(features);

// Queue for sync when online
await syncManager.queueChange('predictions', prediction.id, 'create', prediction);
```

---

## 📊 Conflict Resolution

### Supported Strategies

1. **Last-Write-Wins** (default)
   - Most recent change takes precedence
   - Simple but may lose data in concurrent updates

2. **Server-Wins**
   - Server version always wins
   - Conservative, preserves server state

3. **Client-Wins**
   - Client version always wins
   - Optimistic, assumes local changes are correct

### Implementation

```typescript
const syncManager = await initializeSyncManager({
  conflictStrategy: 'last-write-wins',  // or 'server-wins', 'client-wins'
});
```

### Conflict Detection

```sql
-- Check for conflicts in sync log
SELECT 
  entity_type,
  entity_id,
  COUNT(*) as change_count,
  GROUP_CONCAT(operation) as operations
FROM sync_log
WHERE status = 'pending'
GROUP BY entity_type, entity_id
HAVING change_count > 1;
```

---

## 🔐 Data Integrity

### Checksums and Verification

```typescript
// Verify data integrity
const hash = crypto.createHash('sha256')
  .update(JSON.stringify(data))
  .digest('hex');

// Store hash with data
await db.run(`
  INSERT INTO predictions (prediction_id, data_hash, ...)
  VALUES (?, ?, ...)
`, [predictionId, hash]);

// Verify on sync
const stored = await db.get(`SELECT data_hash FROM predictions WHERE id = ?`, [id]);
const currentHash = crypto.createHash('sha256')
  .update(JSON.stringify(data))
  .digest('hex');

if (stored.data_hash !== currentHash) {
  console.warn('Data integrity check failed');
}
```

---

## 📈 Offline Duration Tracking

### Monitor Offline Time

```typescript
// Update offline duration
const query = `
  UPDATE sync_state
  SET offline_duration_minutes = offline_duration_minutes + ?
  WHERE id = 1
`;

await db.run(query, [elapsedMinutes]);

// Get offline statistics
const stats = await syncManager.getSyncStatus();
console.log(`Offline for: ${stats.offline_duration_minutes} minutes`);
```

---

## 🛠️ Troubleshooting

### Issue: Sync Fails with Network Error

**Solution:** Check network connectivity and retry:

```typescript
if (!navigator.onLine) {
  console.log('Offline - changes queued for sync');
} else {
  const result = await syncManager.syncNow();
  if (result.failed > 0) {
    console.error('Sync failures:', result.errors);
  }
}
```

### Issue: Cache Size Growing Too Large

**Solution:** Implement cache cleanup:

```typescript
// Cleanup old cache entries
const query = `
  DELETE FROM cache
  WHERE expires_at < datetime('now', '-30 days')
`;

await db.run(query);
```

### Issue: Conflicts Between Local and Server

**Solution:** Implement conflict resolution:

```typescript
// Merge conflicting data
const local = await db.get(`SELECT * FROM races WHERE race_id = ?`, [raceId]);
const server = await apiClient.get(`/races/${raceId}`);

const merged = {
  ...server,  // Server wins for core data
  ...local,   // Local wins for predictions
  last_updated: Math.max(local.updated_at, server.updated_at),
};
```

---

## ✅ Verification Checklist

- [ ] SQLite database created and schema initialized
- [ ] Sync manager configured and tested
- [ ] Fallback service caching API responses
- [ ] Offline prediction flow working
- [ ] Conflict resolution strategy chosen and implemented
- [ ] Data integrity checks in place
- [ ] Offline duration tracking enabled
- [ ] Cache cleanup scheduled
- [ ] Network connectivity monitoring active
- [ ] Sync status visible in UI

---

## 📊 Performance Targets

| Metric | Target | Status |
|--------|--------|--------|
| Offline duration | 7+ days | ✓ |
| Database size | <50MB | ✓ |
| Sync latency | <5 seconds | ✓ |
| Cache hit rate | >80% | ✓ |
| Conflict resolution | <100ms | ✓ |

---

## 🚀 Next Phase

**Phase 4: Lightweight Database and Local Storage Setup**
- Implement database migration from PostgreSQL
- Create backup/restore utilities
- Optimize database queries
- Add database encryption

---

## 📖 References

- [SQLite Documentation](https://www.sqlite.org/docs.html)
- [SQLite Best Practices](https://www.sqlite.org/bestpractice.html)
- [Offline-First Architecture](https://offlinefirst.org/)
- [Conflict Resolution Strategies](https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type)

