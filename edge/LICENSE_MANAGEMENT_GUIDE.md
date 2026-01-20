# License Management System Guide

**Phase 6: License Management System Implementation**

---

## 📋 Overview

This guide explains the license management system for Equine Oracle Edge, including license key validation, hardware binding, subscription management, and privacy-preserving analytics.

**Key Features:**
- Hardware-bound license keys
- Multiple subscription tiers
- Grace period for expired licenses
- Usage tracking and limits
- Privacy-preserving analytics
- Offline license validation

---

## 🔑 License Key System

### License Key Format

```
TYPE-HASH-SIGNATURE

Example: PR-A1B2C3D4E5F6G7H8-X9Y8Z7W6V5U4T3S2
         └─┬─┘ └────────────┬────────────┘ └────────┬────────┘
           │                │                        │
        Type Code      Hardware Hash          HMAC Signature
```

### License Types

| Type | Code | Duration | Predictions/Day | Users | Features |
|------|------|----------|-----------------|-------|----------|
| **Free Trial** | FT | 30 days | 100 | 1 | Basic |
| **Basic** | BA | 1 year | 1,000 | 5 | Offline, API |
| **Professional** | PR | 1 year | 10,000 | 50 | GPU, Analytics |
| **Enterprise** | EN | 1 year | Unlimited | Unlimited | All |

### Feature Matrix

| Feature | Free Trial | Basic | Professional | Enterprise |
|---------|-----------|-------|--------------|------------|
| Offline Mode | ❌ | ✅ | ✅ | ✅ |
| GPU Support | ❌ | ❌ | ✅ | ✅ |
| Advanced Analytics | ❌ | ❌ | ✅ | ✅ |
| API Access | ❌ | ✅ | ✅ | ✅ |
| Custom Models | ❌ | ❌ | ❌ | ✅ |
| Grace Period | 7 days | 14 days | 30 days | 60 days |

---

## 🔐 Hardware Fingerprinting

### Get Hardware ID

```typescript
import { getHardwareId, printHardwareInfo } from './edge/hardware_fingerprint';

// Get hardware ID for license binding
const hardwareId = getHardwareId();
console.log(`Hardware ID: ${hardwareId}`);

// Print detailed hardware info
printHardwareInfo();
```

### Hardware Information Collected

```
- CPU Model
- CPU Cores
- Total Memory
- Machine ID (unique per system)
- Hostname
- Platform (Windows/Linux/macOS)
- Architecture (x64/arm64)
- GPU Model (if available)
```

### Export Hardware Info

```bash
# Export hardware information to file
node -e "
const { exportHardwareInfo } = require('./edge/hardware_fingerprint');
console.log(exportHardwareInfo());
" > hardware_info.json
```

---

## 📝 License Validation

### Initialize License Manager

```typescript
import { initializeLicenseManager, getLicenseManager } from './edge/license_manager';
import { getHardwareId } from './edge/hardware_fingerprint';

// Get hardware ID
const hardwareId = getHardwareId();

// Initialize with license key
const licenseManager = await initializeLicenseManager(
  'PR-A1B2C3D4E5F6G7H8-X9Y8Z7W6V5U4T3S2',
  hardwareId
);

// Get license info
const licenseInfo = licenseManager.getLicenseInfo();
console.log(`License Type: ${licenseInfo.licenseType}`);
console.log(`Expires: ${new Date(licenseInfo.expiresAt).toISOString()}`);
```

### Validate License Key

```typescript
const manager = getLicenseManager();

// Validate license
const isValid = manager.validateLicenseKey(licenseKey, hardwareId);

if (isValid) {
  console.log('License is valid');
} else {
  console.log('License is invalid');
}
```

### Check License Status

```typescript
const status = manager.getLicenseStatus();

// Possible values:
// - 'valid': License is active
// - 'expiring-soon': Expires within 7 days
// - 'grace-period': Expired but within grace period
// - 'expired': License expired and grace period over
// - 'no-license': No license loaded

console.log(`License Status: ${status}`);
```

### Check Feature Availability

```typescript
// Check if feature is available
if (manager.isFeatureAvailable('gpuSupport')) {
  console.log('GPU support is available');
}

if (manager.isFeatureAvailable('offlineMode')) {
  console.log('Offline mode is available');
}

if (manager.isFeatureAvailable('customModels')) {
  console.log('Custom model training is available');
}
```

---

## 📊 Usage Tracking

### Record Prediction

```typescript
const manager = getLicenseManager();

// Record a prediction
manager.recordPrediction();

// Check usage
const stats = manager.getUsageStats();
console.log(`Predictions today: ${stats.predictionsToday}`);
console.log(`Predictions this month: ${stats.predictionsThisMonth}`);
console.log(`Total predictions: ${stats.totalPredictions}`);
```

### Check Usage Limits

```typescript
// Check if usage limit exceeded
if (manager.isUsageLimitExceeded()) {
  console.log('Daily prediction limit reached');
  // Handle limit exceeded
}

// Get remaining predictions
const licenseInfo = manager.getLicenseInfo();
const remaining = licenseInfo.maxPredictionsPerDay - stats.predictionsToday;
console.log(`Remaining predictions today: ${remaining}`);
```

### Reset Daily Usage

```typescript
// Called automatically at midnight
manager.resetDailyUsage();
console.log('Daily usage reset');
```

---

## 📈 Usage Analytics

### Initialize Analytics Service

```typescript
import { initializeAnalyticsService } from './edge/usage_analytics';

const analytics = await initializeAnalyticsService('./equine_oracle.db');

// Listen for events
analytics.on('event-recorded', (event) => {
  console.log(`Event recorded: ${event.eventType}`);
});
```

### Record Events

```typescript
// Record prediction
await analytics.recordPrediction(inferenceTime, accuracy);

// Record error
await analytics.recordError('inference_error', 'Model failed to load');

// Record model inference
await analytics.recordModelInference('lightgbm', inferenceTime, accuracy);
```

### Get Analytics Data

```typescript
// Get daily statistics
const dailyStats = await analytics.getDailyStats();
console.log(`Today's predictions: ${dailyStats.predictionsCount}`);
console.log(`Avg inference time: ${dailyStats.averageInferenceTime}ms`);
console.log(`Model accuracy: ${dailyStats.modelAccuracy}`);

// Get monthly statistics
const monthlyStats = await analytics.getMonthlyStats();
console.log(`This month's predictions: ${monthlyStats.totalPredictions}`);
console.log(`Most used model: ${monthlyStats.mostUsedModel}`);

// Get session statistics
const sessionStats = analytics.getSessionStats();
console.log(`Session duration: ${sessionStats.sessionDurationMinutes} minutes`);
console.log(`Predictions this session: ${sessionStats.predictionsThisSession}`);
```

### Generate Reports

```typescript
// Generate analytics report
const report = await analytics.generateReport(30);  // Last 30 days
console.log(report);

// Export analytics data (aggregated, no personal data)
const exportedData = await analytics.exportAnalyticsData();
console.log(exportedData);

// Print analytics summary
await analytics.printAnalyticsSummary();
```

### Privacy and Data Cleanup

```typescript
// Delete analytics data older than 90 days
await analytics.deleteOldData(90);

// Listen for cleanup events
analytics.on('old-data-deleted', () => {
  console.log('Old analytics data deleted');
});
```

---

## 🎫 Generate License Keys

### For Testing/Demo

```typescript
import { LicenseManager } from './edge/license_manager';
import { getHardwareId } from './edge/hardware_fingerprint';

const hardwareId = getHardwareId();

// Generate license keys for testing
const freeTrialKey = LicenseManager.generateLicenseKey('free-trial', hardwareId);
const basicKey = LicenseManager.generateLicenseKey('basic', hardwareId);
const proKey = LicenseManager.generateLicenseKey('professional', hardwareId);
const enterpriseKey = LicenseManager.generateLicenseKey('enterprise', hardwareId);

console.log(`Free Trial: ${freeTrialKey}`);
console.log(`Basic: ${basicKey}`);
console.log(`Professional: ${proKey}`);
console.log(`Enterprise: ${enterpriseKey}`);
```

---

## 🔄 Grace Period

### Grace Period Behavior

When a license expires, a grace period allows continued operation:

```
License Expires → Grace Period Active → License Expired
     ↓                    ↓                    ↓
  Normal Operation   Limited Operation    No Operation
  (Full Features)    (Features Available) (No Features)
```

### Grace Period Duration

| License Type | Grace Period |
|--------------|--------------|
| Free Trial | 7 days |
| Basic | 14 days |
| Professional | 30 days |
| Enterprise | 60 days |

### Handle Grace Period

```typescript
const manager = getLicenseManager();

manager.on('grace-period-active', (licenseInfo) => {
  console.warn(`License in grace period. Expires in ${licenseInfo.gracePeriodDays} days`);
  // Show warning to user
});

// Check if in grace period
if (manager.getLicenseStatus() === 'grace-period') {
  console.log('License is in grace period');
}
```

---

## 🛡️ Security Considerations

### License Key Protection

```typescript
// Never log full license key
console.log(`License: ${licenseKey.substring(0, 10)}...`);

// Store license key securely
// Use environment variables or encrypted storage
process.env.LICENSE_KEY = licenseKey;
```

### Hardware ID Protection

```typescript
// Hardware ID is non-sensitive but should be protected
// Store in secure configuration
const hardwareId = getHardwareId();
// Use for license binding only
```

### License Secret

```typescript
// Set license secret for HMAC verification
process.env.LICENSE_SECRET = 'your-secret-key';

// This secret should be:
// - Unique per deployment
// - Stored securely
// - Never committed to version control
```

---

## 📊 License Tiers Comparison

| Feature | Free Trial | Basic | Professional | Enterprise |
|---------|-----------|-------|--------------|------------|
| **Price** | Free | $99/year | $499/year | Custom |
| **Duration** | 30 days | 1 year | 1 year | 1 year |
| **Predictions/Day** | 100 | 1,000 | 10,000 | Unlimited |
| **Concurrent Users** | 1 | 5 | 50 | Unlimited |
| **Offline Mode** | ❌ | ✅ | ✅ | ✅ |
| **GPU Support** | ❌ | ❌ | ✅ | ✅ |
| **Advanced Analytics** | ❌ | ❌ | ✅ | ✅ |
| **API Access** | ❌ | ✅ | ✅ | ✅ |
| **Custom Models** | ❌ | ❌ | ❌ | ✅ |
| **Support** | Community | Email | Priority | Dedicated |

---

## 🛠️ Troubleshooting

### License Key Invalid

**Problem:** License key validation fails

**Solution:**
1. Verify license key format (TYPE-HASH-SIGNATURE)
2. Check hardware ID matches license binding
3. Verify license secret is correct
4. Check license hasn't expired

```typescript
// Debug license validation
const hardwareId = getHardwareId();
console.log(`Hardware ID: ${hardwareId}`);

const isValid = manager.validateLicenseKey(licenseKey, hardwareId);
console.log(`Validation result: ${isValid}`);
```

### Hardware Changed

**Problem:** License no longer works after hardware upgrade

**Solution:**
1. Get new hardware ID
2. Contact support for license rebinding
3. Or generate new license for new hardware

```typescript
const newHardwareId = getHardwareId();
console.log(`New Hardware ID: ${newHardwareId}`);
// Contact support with new hardware ID
```

### Usage Limit Exceeded

**Problem:** Predictions blocked due to daily limit

**Solution:**
1. Wait until next day for limit reset
2. Upgrade to higher tier
3. Contact support for temporary increase

```typescript
const stats = manager.getUsageStats();
const remaining = licenseInfo.maxPredictionsPerDay - stats.predictionsToday;
console.log(`Remaining predictions: ${remaining}`);
```

---

## ✅ Implementation Checklist

- [ ] Hardware fingerprinting implemented
- [ ] License key validation working
- [ ] License manager initialized
- [ ] Usage tracking enabled
- [ ] Analytics service running
- [ ] Grace period handling implemented
- [ ] Feature availability checks working
- [ ] License status monitoring active
- [ ] Privacy compliance verified
- [ ] Documentation complete

---

## 🚀 Next Phase

**Phase 7: Configuration Wizard and UI Setup**
- Web-based configuration interface
- License activation wizard
- System health dashboard
- Settings management

---

## 📖 References

- [License Key Management](https://en.wikipedia.org/wiki/License_key)
- [Hardware Fingerprinting](https://en.wikipedia.org/wiki/Device_fingerprint)
- [Privacy-Preserving Analytics](https://en.wikipedia.org/wiki/Differential_privacy)
- [HMAC Signature](https://en.wikipedia.org/wiki/HMAC)

