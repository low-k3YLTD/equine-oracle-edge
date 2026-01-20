/**
 * License Management System for Equine Oracle Edge
 * 
 * Handles license key validation, subscription management, and usage tracking.
 */

import crypto from 'crypto';
import { EventEmitter } from 'events';

interface LicenseInfo {
  licenseKey: string;
  licenseType: 'free-trial' | 'basic' | 'professional' | 'enterprise';
  hardwareId: string;
  expiresAt: number;
  issuedAt: number;
  maxPredictionsPerDay: number;
  maxUsers: number;
  features: {
    offlineMode: boolean;
    gpuSupport: boolean;
    advancedAnalytics: boolean;
    apiAccess: boolean;
    customModels: boolean;
  };
  gracePeriodDays: number;
  isValid: boolean;
  daysRemaining: number;
}

interface UsageStats {
  predictionsToday: number;
  predictionsThisMonth: number;
  lastPredictionTime: number;
  totalPredictions: number;
  activeUsers: number;
}

/**
 * License Manager
 * 
 * Manages license validation, subscription, and usage tracking.
 */
export class LicenseManager extends EventEmitter {
  private licenseKey: string | null = null;
  private licenseInfo: LicenseInfo | null = null;
  private usageStats: UsageStats = {
    predictionsToday: 0,
    predictionsThisMonth: 0,
    lastPredictionTime: 0,
    totalPredictions: 0,
    activeUsers: 0,
  };
  private gracePeriodActive: boolean = false;
  private lastValidationTime: number = 0;

  constructor() {
    super();
  }

  /**
   * Validate license key
   */
  validateLicenseKey(licenseKey: string, hardwareId: string): boolean {
    try {
      // Decode license key (format: TYPE-HASH-SIGNATURE)
      const parts = licenseKey.split('-');
      if (parts.length !== 3) {
        console.error('[License] Invalid license key format');
        return false;
      }

      const [typeCode, hash, signature] = parts;

      // Verify signature
      if (!this.verifySignature(licenseKey, signature)) {
        console.error('[License] License key signature verification failed');
        return false;
      }

      // Verify hardware binding
      if (!this.verifyHardwareBinding(hash, hardwareId)) {
        console.error('[License] License key not bound to this hardware');
        return false;
      }

      // Decode license info
      const licenseInfo = this.decodeLicenseKey(typeCode, hash);
      if (!licenseInfo) {
        console.error('[License] Failed to decode license key');
        return false;
      }

      // Check expiration
      const now = Date.now();
      const expiresAt = licenseInfo.expiresAt;
      const gracePeriodMs = licenseInfo.gracePeriodDays * 24 * 60 * 60 * 1000;

      if (now > expiresAt + gracePeriodMs) {
        console.error('[License] License key expired');
        return false;
      }

      // Check grace period
      if (now > expiresAt && now <= expiresAt + gracePeriodMs) {
        console.warn('[License] License in grace period');
        this.gracePeriodActive = true;
        this.emit('grace-period-active', licenseInfo);
      }

      this.licenseKey = licenseKey;
      this.licenseInfo = licenseInfo;
      this.lastValidationTime = now;

      console.log('[License] License key validated successfully');
      this.emit('license-validated', licenseInfo);

      return true;
    } catch (error) {
      console.error('[License] Error validating license key:', error);
      return false;
    }
  }

  /**
   * Verify license signature
   */
  private verifySignature(licenseKey: string, signature: string): boolean {
    // In production, this would verify against a server-side signature
    // For now, we'll use a simple HMAC verification
    const secret = process.env.LICENSE_SECRET || 'default-secret';
    const parts = licenseKey.split('-').slice(0, 2).join('-');
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(parts)
      .digest('hex')
      .substring(0, 16);

    return signature === expectedSignature;
  }

  /**
   * Verify hardware binding
   */
  private verifyHardwareBinding(hash: string, hardwareId: string): boolean {
    // Verify that the license is bound to this hardware
    const expectedHash = crypto
      .createHash('sha256')
      .update(hardwareId)
      .digest('hex')
      .substring(0, 16);

    return hash === expectedHash;
  }

  /**
   * Decode license key
   */
  private decodeLicenseKey(typeCode: string, hash: string): LicenseInfo | null {
    const typeMap: Record<string, LicenseInfo['licenseType']> = {
      'FT': 'free-trial',
      'BA': 'basic',
      'PR': 'professional',
      'EN': 'enterprise',
    };

    const licenseType = typeMap[typeCode];
    if (!licenseType) {
      return null;
    }

    // Define license features and limits
    const licenseDefinitions: Record<LicenseInfo['licenseType'], Partial<LicenseInfo>> = {
      'free-trial': {
        licenseType: 'free-trial',
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,  // 30 days
        maxPredictionsPerDay: 100,
        maxUsers: 1,
        features: {
          offlineMode: false,
          gpuSupport: false,
          advancedAnalytics: false,
          apiAccess: false,
          customModels: false,
        },
        gracePeriodDays: 7,
      },
      'basic': {
        licenseType: 'basic',
        expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,  // 1 year
        maxPredictionsPerDay: 1000,
        maxUsers: 5,
        features: {
          offlineMode: true,
          gpuSupport: false,
          advancedAnalytics: false,
          apiAccess: true,
          customModels: false,
        },
        gracePeriodDays: 14,
      },
      'professional': {
        licenseType: 'professional',
        expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,  // 1 year
        maxPredictionsPerDay: 10000,
        maxUsers: 50,
        features: {
          offlineMode: true,
          gpuSupport: true,
          advancedAnalytics: true,
          apiAccess: true,
          customModels: false,
        },
        gracePeriodDays: 30,
      },
      'enterprise': {
        licenseType: 'enterprise',
        expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,  // 1 year
        maxPredictionsPerDay: 999999,
        maxUsers: 999999,
        features: {
          offlineMode: true,
          gpuSupport: true,
          advancedAnalytics: true,
          apiAccess: true,
          customModels: true,
        },
        gracePeriodDays: 60,
      },
    };

    const definition = licenseDefinitions[licenseType];
    if (!definition) {
      return null;
    }

    const now = Date.now();
    const daysRemaining = Math.ceil((definition.expiresAt! - now) / (24 * 60 * 60 * 1000));

    return {
      licenseKey: '',
      ...definition as LicenseInfo,
      hardwareId: '',
      issuedAt: now,
      isValid: true,
      daysRemaining: Math.max(0, daysRemaining),
    };
  }

  /**
   * Check if feature is available
   */
  isFeatureAvailable(feature: keyof LicenseInfo['features']): boolean {
    if (!this.licenseInfo) {
      return false;
    }

    return this.licenseInfo.features[feature];
  }

  /**
   * Check if usage limit exceeded
   */
  isUsageLimitExceeded(): boolean {
    if (!this.licenseInfo) {
      return true;
    }

    return this.usageStats.predictionsToday >= this.licenseInfo.maxPredictionsPerDay;
  }

  /**
   * Record prediction usage
   */
  recordPrediction(): void {
    if (!this.licenseInfo) {
      return;
    }

    this.usageStats.predictionsToday++;
    this.usageStats.predictionsThisMonth++;
    this.usageStats.totalPredictions++;
    this.usageStats.lastPredictionTime = Date.now();

    // Check if limit exceeded
    if (this.isUsageLimitExceeded()) {
      this.emit('usage-limit-exceeded', this.usageStats);
    }

    // Emit usage event
    this.emit('prediction-recorded', this.usageStats);
  }

  /**
   * Reset daily usage (called at midnight)
   */
  resetDailyUsage(): void {
    this.usageStats.predictionsToday = 0;
    console.log('[License] Daily usage reset');
  }

  /**
   * Get license info
   */
  getLicenseInfo(): LicenseInfo | null {
    return this.licenseInfo;
  }

  /**
   * Get usage stats
   */
  getUsageStats(): UsageStats {
    return this.usageStats;
  }

  /**
   * Check license validity
   */
  isLicenseValid(): boolean {
    if (!this.licenseInfo) {
      return false;
    }

    const now = Date.now();
    const gracePeriodMs = this.licenseInfo.gracePeriodDays * 24 * 60 * 60 * 1000;

    return now <= this.licenseInfo.expiresAt + gracePeriodMs;
  }

  /**
   * Get license status
   */
  getLicenseStatus(): string {
    if (!this.licenseInfo) {
      return 'no-license';
    }

    const now = Date.now();
    const gracePeriodMs = this.licenseInfo.gracePeriodDays * 24 * 60 * 60 * 1000;

    if (now > this.licenseInfo.expiresAt + gracePeriodMs) {
      return 'expired';
    }

    if (now > this.licenseInfo.expiresAt) {
      return 'grace-period';
    }

    if (this.licenseInfo.daysRemaining <= 7) {
      return 'expiring-soon';
    }

    return 'valid';
  }

  /**
   * Generate license key (for testing/demo)
   */
  static generateLicenseKey(
    licenseType: LicenseInfo['licenseType'],
    hardwareId: string
  ): string {
    const typeMap: Record<LicenseInfo['licenseType'], string> = {
      'free-trial': 'FT',
      'basic': 'BA',
      'professional': 'PR',
      'enterprise': 'EN',
    };

    const typeCode = typeMap[licenseType];

    // Generate hash from hardware ID
    const hash = crypto
      .createHash('sha256')
      .update(hardwareId)
      .digest('hex')
      .substring(0, 16);

    // Generate signature
    const secret = process.env.LICENSE_SECRET || 'default-secret';
    const parts = `${typeCode}-${hash}`;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(parts)
      .digest('hex')
      .substring(0, 16);

    return `${typeCode}-${hash}-${signature}`;
  }

  /**
   * Print license info
   */
  printLicenseInfo(): void {
    if (!this.licenseInfo) {
      console.log('[License] No license loaded');
      return;
    }

    console.log('\n=== License Information ===');
    console.log(`License Type: ${this.licenseInfo.licenseType}`);
    console.log(`Status: ${this.getLicenseStatus()}`);
    console.log(`Expires: ${new Date(this.licenseInfo.expiresAt).toISOString()}`);
    console.log(`Days Remaining: ${this.licenseInfo.daysRemaining}`);
    console.log(`Max Predictions/Day: ${this.licenseInfo.maxPredictionsPerDay}`);
    console.log(`Max Users: ${this.licenseInfo.maxUsers}`);
    console.log(`Features:`);
    console.log(`  - Offline Mode: ${this.licenseInfo.features.offlineMode}`);
    console.log(`  - GPU Support: ${this.licenseInfo.features.gpuSupport}`);
    console.log(`  - Advanced Analytics: ${this.licenseInfo.features.advancedAnalytics}`);
    console.log(`  - API Access: ${this.licenseInfo.features.apiAccess}`);
    console.log(`  - Custom Models: ${this.licenseInfo.features.customModels}`);
  }
}

/**
 * Singleton instance
 */
let licenseManager: LicenseManager | null = null;

/**
 * Get or create license manager instance
 */
export function getLicenseManager(): LicenseManager {
  if (!licenseManager) {
    licenseManager = new LicenseManager();
  }
  return licenseManager;
}

/**
 * Initialize license manager
 */
export async function initializeLicenseManager(
  licenseKey: string,
  hardwareId: string
): Promise<LicenseManager> {
  const manager = getLicenseManager();
  const isValid = manager.validateLicenseKey(licenseKey, hardwareId);

  if (!isValid) {
    throw new Error('Invalid license key');
  }

  return manager;
}
