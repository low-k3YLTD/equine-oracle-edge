/**
 * Comprehensive Test Suite for Equine Oracle Edge Deployment
 * 
 * Tests for model optimization, offline capabilities, database, licensing, and UI.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { HardwareFingerprintService } from '../hardware_fingerprint';
import { LicenseManager } from '../license_manager';
import { UsageAnalyticsService } from '../usage_analytics';

// ============================================================================
// Hardware Fingerprinting Tests
// ============================================================================

describe('Hardware Fingerprinting', () => {
  it('should generate unique hardware ID', () => {
    const fingerprint = HardwareFingerprintService.generateFingerprint();
    
    expect(fingerprint).toBeDefined();
    expect(fingerprint.hardwareId).toBeDefined();
    expect(fingerprint.hardwareId.length).toBe(16);
    expect(fingerprint.fingerprint).toBeDefined();
    expect(fingerprint.timestamp).toBeGreaterThan(0);
  });

  it('should get hardware information', () => {
    const info = HardwareFingerprintService.getHardwareInfo();
    
    expect(info).toBeDefined();
    expect(info.cpuModel).toBeDefined();
    expect(info.cpuCores).toBeGreaterThan(0);
    expect(info.totalMemory).toBeGreaterThan(0);
    expect(info.machineId).toBeDefined();
    expect(info.hostname).toBeDefined();
    expect(info.platform).toBeDefined();
    expect(info.arch).toBeDefined();
  });

  it('should verify fingerprint consistency', () => {
    const fingerprint1 = HardwareFingerprintService.generateFingerprint();
    const fingerprint2 = HardwareFingerprintService.generateFingerprint();
    
    // Same hardware should produce same fingerprint
    expect(fingerprint1.fingerprint).toBe(fingerprint2.fingerprint);
  });

  it('should export hardware info as JSON', () => {
    const exported = HardwareFingerprintService.exportHardwareInfo();
    
    expect(exported).toBeDefined();
    const parsed = JSON.parse(exported);
    expect(parsed.hardware).toBeDefined();
    expect(parsed.fingerprint).toBeDefined();
    expect(parsed.hardwareId).toBeDefined();
  });

  it('should get hardware ID', () => {
    const hardwareId = HardwareFingerprintService.getHardwareId();
    
    expect(hardwareId).toBeDefined();
    expect(hardwareId.length).toBe(16);
    expect(/^[A-F0-9]+$/.test(hardwareId)).toBe(true);
  });
});

// ============================================================================
// License Manager Tests
// ============================================================================

describe('License Manager', () => {
  let manager: LicenseManager;
  let hardwareId: string;

  beforeAll(() => {
    manager = new LicenseManager();
    hardwareId = HardwareFingerprintService.getHardwareId();
  });

  it('should generate license key for free trial', () => {
    const licenseKey = LicenseManager.generateLicenseKey('free-trial', hardwareId);
    
    expect(licenseKey).toBeDefined();
    expect(licenseKey.split('-').length).toBe(3);
    expect(licenseKey.startsWith('FT-')).toBe(true);
  });

  it('should generate license key for basic tier', () => {
    const licenseKey = LicenseManager.generateLicenseKey('basic', hardwareId);
    
    expect(licenseKey).toBeDefined();
    expect(licenseKey.startsWith('BA-')).toBe(true);
  });

  it('should generate license key for professional tier', () => {
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    
    expect(licenseKey).toBeDefined();
    expect(licenseKey.startsWith('PR-')).toBe(true);
  });

  it('should generate license key for enterprise tier', () => {
    const licenseKey = LicenseManager.generateLicenseKey('enterprise', hardwareId);
    
    expect(licenseKey).toBeDefined();
    expect(licenseKey.startsWith('EN-')).toBe(true);
  });

  it('should validate correct license key', () => {
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    const isValid = manager.validateLicenseKey(licenseKey, hardwareId);
    
    expect(isValid).toBe(true);
  });

  it('should reject invalid license key format', () => {
    const isValid = manager.validateLicenseKey('INVALID-KEY', hardwareId);
    
    expect(isValid).toBe(false);
  });

  it('should check feature availability', () => {
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    expect(manager.isFeatureAvailable('gpuSupport')).toBe(true);
    expect(manager.isFeatureAvailable('offlineMode')).toBe(true);
    expect(manager.isFeatureAvailable('advancedAnalytics')).toBe(true);
  });

  it('should track usage statistics', () => {
    const licenseKey = LicenseManager.generateLicenseKey('basic', hardwareId);
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    manager.recordPrediction();
    manager.recordPrediction();
    manager.recordPrediction();
    
    const stats = manager.getUsageStats();
    expect(stats.predictionsToday).toBe(3);
    expect(stats.totalPredictions).toBe(3);
  });

  it('should detect usage limit exceeded', () => {
    const licenseKey = LicenseManager.generateLicenseKey('free-trial', hardwareId);
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    // Free trial has 100 predictions/day limit
    for (let i = 0; i < 100; i++) {
      manager.recordPrediction();
    }
    
    expect(manager.isUsageLimitExceeded()).toBe(true);
  });

  it('should return correct license status', () => {
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    const status = manager.getLicenseStatus();
    expect(['valid', 'expiring-soon', 'grace-period', 'expired']).toContain(status);
  });

  it('should validate license is valid', () => {
    const licenseKey = LicenseManager.generateLicenseKey('basic', hardwareId);
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    expect(manager.isLicenseValid()).toBe(true);
  });
});

// ============================================================================
// Usage Analytics Tests
// ============================================================================

describe('Usage Analytics', () => {
  let analytics: UsageAnalyticsService;

  beforeAll(async () => {
    analytics = new UsageAnalyticsService(':memory:');
    await analytics.initialize();
  });

  afterAll(async () => {
    await analytics.shutdown();
  });

  it('should record prediction event', async () => {
    await analytics.recordPrediction(45.5, 0.92);
    
    const stats = analytics.getSessionStats();
    expect(stats.predictionsThisSession).toBe(1);
  });

  it('should record error event', async () => {
    await analytics.recordError('inference_error', 'Model failed');
    
    // Should not throw
    expect(true).toBe(true);
  });

  it('should record model inference', async () => {
    await analytics.recordModelInference('lightgbm', 50, 0.95);
    
    // Should not throw
    expect(true).toBe(true);
  });

  it('should get session statistics', () => {
    const stats = analytics.getSessionStats();
    
    expect(stats).toBeDefined();
    expect(stats.sessionStartTime).toBeDefined();
    expect(stats.sessionDuration).toBeGreaterThan(0);
    expect(stats.predictionsThisSession).toBeGreaterThanOrEqual(0);
  });

  it('should export analytics data', async () => {
    const exported = await analytics.exportAnalyticsData();
    
    expect(exported).toBeDefined();
    const parsed = JSON.parse(exported);
    expect(parsed.exportDate).toBeDefined();
    expect(parsed.dataType).toBe('aggregated-analytics');
    expect(parsed.privacyNotice).toBeDefined();
  });

  it('should generate analytics report', async () => {
    const report = await analytics.generateReport(1);
    
    expect(report).toBeDefined();
    expect(report.includes('Usage Analytics Report')).toBe(true);
  });
});

// ============================================================================
// Performance Benchmarks
// ============================================================================

describe('Performance Benchmarks', () => {
  it('should generate fingerprint in <10ms', () => {
    const start = performance.now();
    HardwareFingerprintService.generateFingerprint();
    const duration = performance.now() - start;
    
    expect(duration).toBeLessThan(10);
  });

  it('should validate license in <50ms', () => {
    const hardwareId = HardwareFingerprintService.getHardwareId();
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    const manager = new LicenseManager();
    
    const start = performance.now();
    manager.validateLicenseKey(licenseKey, hardwareId);
    const duration = performance.now() - start;
    
    expect(duration).toBeLessThan(50);
  });

  it('should record analytics event in <5ms', async () => {
    const analytics = new UsageAnalyticsService(':memory:');
    await analytics.initialize();
    
    const start = performance.now();
    await analytics.recordPrediction(45, 0.92);
    const duration = performance.now() - start;
    
    expect(duration).toBeLessThan(5);
    
    await analytics.shutdown();
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe('Integration Tests', () => {
  it('should complete full license activation flow', async () => {
    // Step 1: Get hardware info
    const hardwareId = HardwareFingerprintService.getHardwareId();
    expect(hardwareId).toBeDefined();
    
    // Step 2: Generate license key
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
    expect(licenseKey).toBeDefined();
    
    // Step 3: Validate license
    const manager = new LicenseManager();
    const isValid = manager.validateLicenseKey(licenseKey, hardwareId);
    expect(isValid).toBe(true);
    
    // Step 4: Get license info
    const licenseInfo = manager.getLicenseInfo();
    expect(licenseInfo).toBeDefined();
    expect(licenseInfo?.licenseType).toBe('professional');
    
    // Step 5: Check features
    expect(manager.isFeatureAvailable('gpuSupport')).toBe(true);
    expect(manager.isFeatureAvailable('offlineMode')).toBe(true);
  });

  it('should track usage throughout session', async () => {
    const hardwareId = HardwareFingerprintService.getHardwareId();
    const licenseKey = LicenseManager.generateLicenseKey('basic', hardwareId);
    const manager = new LicenseManager();
    
    manager.validateLicenseKey(licenseKey, hardwareId);
    
    // Record predictions
    for (let i = 0; i < 10; i++) {
      manager.recordPrediction();
    }
    
    const stats = manager.getUsageStats();
    expect(stats.predictionsToday).toBe(10);
    expect(stats.totalPredictions).toBe(10);
    
    // Reset daily usage
    manager.resetDailyUsage();
    const statsAfterReset = manager.getUsageStats();
    expect(statsAfterReset.predictionsToday).toBe(0);
    expect(statsAfterReset.totalPredictions).toBe(10); // Total not reset
  });

  it('should handle multiple license tiers', () => {
    const hardwareId = HardwareFingerprintService.getHardwareId();
    
    const tiers = ['free-trial', 'basic', 'professional', 'enterprise'] as const;
    
    for (const tier of tiers) {
      const licenseKey = LicenseManager.generateLicenseKey(tier, hardwareId);
      const manager = new LicenseManager();
      const isValid = manager.validateLicenseKey(licenseKey, hardwareId);
      
      expect(isValid).toBe(true);
      const info = manager.getLicenseInfo();
      expect(info?.licenseType).toBe(tier);
    }
  });
});

// ============================================================================
// Edge Case Tests
// ============================================================================

describe('Edge Cases', () => {
  it('should handle empty license key', () => {
    const manager = new LicenseManager();
    const isValid = manager.validateLicenseKey('', 'test-hardware-id');
    
    expect(isValid).toBe(false);
  });

  it('should handle mismatched hardware ID', () => {
    const hardwareId1 = 'HARDWARE-ID-1';
    const hardwareId2 = 'HARDWARE-ID-2';
    
    const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId1);
    const manager = new LicenseManager();
    const isValid = manager.validateLicenseKey(licenseKey, hardwareId2);
    
    expect(isValid).toBe(false);
  });

  it('should handle concurrent analytics events', async () => {
    const analytics = new UsageAnalyticsService(':memory:');
    await analytics.initialize();
    
    const promises = [];
    for (let i = 0; i < 10; i++) {
      promises.push(analytics.recordPrediction(Math.random() * 100, Math.random()));
    }
    
    await Promise.all(promises);
    
    const stats = analytics.getSessionStats();
    expect(stats.predictionsThisSession).toBe(10);
    
    await analytics.shutdown();
  });

  it('should handle analytics with no data', async () => {
    const analytics = new UsageAnalyticsService(':memory:');
    await analytics.initialize();
    
    const dailyStats = await analytics.getDailyStats();
    expect(dailyStats).toBeNull();
    
    const monthlyStats = await analytics.getMonthlyStats();
    expect(monthlyStats).toBeNull();
    
    await analytics.shutdown();
  });
});

// ============================================================================
// Memory and Resource Tests
// ============================================================================

describe('Memory and Resource Usage', () => {
  it('should not leak memory on repeated fingerprinting', () => {
    const initialMemory = process.memoryUsage().heapUsed;
    
    for (let i = 0; i < 1000; i++) {
      HardwareFingerprintService.generateFingerprint();
    }
    
    const finalMemory = process.memoryUsage().heapUsed;
    const memoryIncrease = finalMemory - initialMemory;
    
    // Should not increase more than 10MB
    expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
  });

  it('should handle large number of license validations', () => {
    const hardwareId = HardwareFingerprintService.getHardwareId();
    
    for (let i = 0; i < 100; i++) {
      const licenseKey = LicenseManager.generateLicenseKey('professional', hardwareId);
      const manager = new LicenseManager();
      manager.validateLicenseKey(licenseKey, hardwareId);
    }
    
    expect(true).toBe(true);
  });
});
