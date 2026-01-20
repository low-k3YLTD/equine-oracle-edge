# Configuration Wizard and UI Setup Guide

**Phase 7: Configuration Wizard and UI Setup**

---

## 📋 Overview

This guide explains the web-based configuration interface for Equine Oracle Edge, including the license activation wizard, system dashboard, and settings management.

**UI Components:**
1. **License Activation Wizard** - Multi-step license setup
2. **System Dashboard** - Real-time monitoring
3. **Settings Panel** - Configuration management

---

## 🎯 License Activation Wizard

### Overview

The License Activation Wizard guides users through a 4-step process to activate their license:

1. **Hardware Information** - Verify device details
2. **License Key Entry** - Input license key
3. **Activation** - Confirm and activate
4. **Configuration** - System setup

### Step 1: Hardware Information

**Purpose:** Display and verify hardware details for license binding

**Features:**
- Display Hardware ID (unique device identifier)
- Show CPU model, cores, memory
- Display platform and GPU info
- Copy Hardware ID to clipboard
- Download hardware info as JSON
- Refresh hardware information

**User Actions:**
```typescript
// Get hardware ID
const hardwareId = hardwareInfo.hardwareId;

// Copy to clipboard
navigator.clipboard.writeText(hardwareId);

// Download info
const data = JSON.stringify(hardwareInfo, null, 2);
const blob = new Blob([data], { type: 'application/json' });
```

### Step 2: License Key Entry

**Purpose:** Accept and validate license key

**Features:**
- Input field with format validation
- Auto-uppercase conversion
- Real-time validation feedback
- Error messages for invalid keys
- Format hint: TYPE-HASH-SIGNATURE

**Validation:**
```typescript
// License key format
const licenseKeyRegex = /^[A-Z]{2}-[A-F0-9]{16}-[A-F0-9]{16}$/;

// Validate
if (!licenseKeyRegex.test(licenseKey)) {
  setError('Invalid license key format');
}
```

### Step 3: Activation

**Purpose:** Display license details and confirm activation

**Features:**
- Show license type (Free Trial, Basic, Professional, Enterprise)
- Display license status (valid, expiring-soon, grace-period)
- Show days remaining
- Display prediction limits and user limits
- Confirm activation

**License Details Display:**
```typescript
interface LicenseInfo {
  licenseType: string;
  status: 'valid' | 'expiring-soon' | 'grace-period' | 'expired';
  daysRemaining: number;
  predictionsToday: number;
  maxPredictionsPerDay: number;
  maxUsers: number;
}
```

### Step 4: Configuration

**Purpose:** Configure system after license activation

**Tabs:**
- **Features** - Available features list
- **Settings** - Configurable options
- **Next Steps** - Recommended actions

**Available Features:**
- Offline Mode
- GPU Support
- Advanced Analytics
- API Access
- Custom Models (Enterprise only)

---

## 📊 System Dashboard

### Overview

Real-time monitoring of system health, performance, and license status.

### Components

#### License Status Card

**Displays:**
- License type (Free Trial, Basic, Professional, Enterprise)
- Current status badge (valid, expiring-soon, grace-period, expired)
- Days remaining
- Daily prediction usage (current / max)
- Usage percentage
- Progress bar

**Status Colors:**
- ✅ Valid: Green
- ⚠️ Expiring Soon: Yellow
- ⚠️ Grace Period: Orange
- ❌ Expired: Red

#### System Metrics Grid

**CPU Usage:**
- Current percentage
- Progress bar
- Status indicator (Low/Medium/High)

**Memory Usage:**
- Current percentage
- Progress bar
- Status indicator

**Disk Usage:**
- Current percentage
- Progress bar
- Status indicator

**Uptime:**
- Hours and minutes
- System availability

#### Performance Charts

**Inference Time Trend:**
- Line chart showing last 24 hours
- X-axis: Time
- Y-axis: Milliseconds
- Tooltip on hover

**Model Accuracy Trend:**
- Line chart showing last 24 hours
- X-axis: Time
- Y-axis: Percentage (0-100%)
- Tooltip on hover

#### System Health Summary

**Status Indicators:**
- Overall Status: Healthy/Degraded/Critical
- Database: Connected/Disconnected
- Model Service: Running/Stopped
- API Server: Responding/Unresponsive

### Real-time Updates

```typescript
// Fetch metrics every 5 seconds
useEffect(() => {
  const interval = setInterval(fetchMetrics, 5000);
  return () => clearInterval(interval);
}, []);

// Fetch from endpoints
const [metricsRes, licenseRes, performanceRes] = await Promise.all([
  fetch('/api/system/metrics'),
  fetch('/api/license/status'),
  fetch('/api/system/performance'),
]);
```

---

## ⚙️ Settings Panel

### Overview

Manage system configuration, backups, and security settings.

### Tabs

#### General Settings

**Configuration Options:**
- Application Name
- Environment (Development/Production)
- Log Level (Debug/Info/Warn/Error)
- Database Path (read-only)

**Save Settings:**
```typescript
const response = await fetch('/api/settings', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(settings),
});
```

#### Performance Settings

**Configuration Options:**
- Max Worker Threads (1-32)
- Enable GPU Support (toggle)
- Enable Offline Mode (toggle)

**GPU Support:**
- Requires compatible GPU
- Enables ONNX Runtime GPU execution
- Improves inference speed 3-5x

**Offline Mode:**
- Allows predictions without internet
- Uses cached API data
- Enables local sync mechanism

#### Backups

**Backup Operations:**
- **Create Backup** - Manual backup creation
- **List Backups** - View all backups
- **Download Backup** - Export backup file
- **Restore Backup** - Restore from backup
- **Delete Backup** - Remove old backups

**Backup Information:**
- Timestamp
- Size (MB)
- Status (Success/Failed)
- Action buttons

**Backup Interval:**
- Set automatic backup frequency
- Range: 1-168 hours
- Default: 24 hours

**Backup API:**
```typescript
// Create backup
POST /api/backups/create

// List backups
GET /api/backups/list

// Download backup
GET /api/backups/{backupId}/download

// Restore backup
POST /api/backups/{backupId}/restore

// Delete backup
DELETE /api/backups/{backupId}
```

#### Security Settings

**Configuration Options:**
- Enable Analytics (toggle)
- Privacy settings
- Data collection preferences

**Privacy Notice:**
- Analytics data is aggregated
- No personal information collected
- Anonymous usage statistics only
- Complies with GDPR/CCPA

---

## 🔌 API Endpoints

### System Endpoints

```typescript
// Get system metrics
GET /api/system/metrics
Response: {
  cpuUsage: number,
  memoryUsage: number,
  diskUsage: number,
  uptime: number,
  temperature?: number
}

// Get performance metrics
GET /api/system/performance
Response: Array<{
  timestamp: number,
  inferenceTime: number,
  accuracy: number,
  throughput: number
}>

// Get hardware info
GET /api/system/hardware
Response: {
  hardwareId: string,
  cpuModel: string,
  cpuCores: number,
  totalMemory: number,
  platform: string,
  gpuInfo?: string
}
```

### License Endpoints

```typescript
// Validate license key
POST /api/license/validate
Body: {
  licenseKey: string,
  hardwareId: string
}
Response: LicenseInfo

// Activate license
POST /api/license/activate
Body: {
  licenseKey: string,
  hardwareId: string
}

// Get license status
GET /api/license/status
Response: LicenseStatus
```

### Settings Endpoints

```typescript
// Get settings
GET /api/settings
Response: SystemSettings

// Save settings
POST /api/settings
Body: SystemSettings

// Get backups
GET /api/backups/list
Response: Array<BackupInfo>

// Create backup
POST /api/backups/create

// Restore backup
POST /api/backups/{backupId}/restore

// Download backup
GET /api/backups/{backupId}/download

// Delete backup
DELETE /api/backups/{backupId}
```

---

## 🎨 UI Components Used

### shadcn/ui Components

- **Card** - Container for content sections
- **Button** - Action triggers
- **Input** - Text input fields
- **Alert** - Error/success messages
- **Progress** - Progress bars
- **Badge** - Status indicators
- **Tabs** - Tab navigation
- **Select** - Dropdown selectors
- **Switch** - Toggle switches

### Recharts Components

- **LineChart** - Performance trends
- **BarChart** - Statistics visualization
- **PieChart** - Distribution charts
- **ResponsiveContainer** - Responsive sizing

### Icons (lucide-react)

- CheckCircle - Success indicator
- AlertCircle - Warning/error
- Cpu - CPU metrics
- Zap - Memory/power
- HardDrive - Disk storage
- Activity - System activity
- Database - Database operations
- Settings - Configuration
- Shield - Security
- Download - Download action
- Upload - Upload/restore action
- Trash2 - Delete action
- RefreshCw - Refresh action

---

## 🚀 Deployment

### Integration with Express Server

```typescript
// server/routes/ui.ts
import { Router } from 'express';
import { LicenseWizard } from '../edge/ui/LicenseWizard';
import { SystemDashboard } from '../edge/ui/SystemDashboard';
import { SettingsPanel } from '../edge/ui/SettingsPanel';

const router = Router();

// Serve UI components
router.get('/wizard', (req, res) => {
  res.render('wizard', { component: LicenseWizard });
});

router.get('/dashboard', (req, res) => {
  res.render('dashboard', { component: SystemDashboard });
});

router.get('/settings', (req, res) => {
  res.render('settings', { component: SettingsPanel });
});

export default router;
```

### Access URLs

```
License Wizard:    http://localhost:3000/wizard
System Dashboard:  http://localhost:3000/dashboard
Settings Panel:    http://localhost:3000/settings
```

---

## 📱 Responsive Design

### Breakpoints

- **Mobile** (< 640px)
- **Tablet** (640px - 1024px)
- **Desktop** (> 1024px)

### Mobile Optimizations

- Single column layout
- Larger touch targets
- Simplified charts
- Collapsible sections

### Tablet Optimizations

- Two column layout
- Medium-sized charts
- Grouped controls

### Desktop Optimizations

- Multi-column layout
- Full-size charts
- Expanded information

---

## 🔒 Security Considerations

### Input Validation

```typescript
// License key validation
const licenseKeyRegex = /^[A-Z]{2}-[A-F0-9]{16}-[A-F0-9]{16}$/;

// Number validation
const maxWorkers = Math.max(1, Math.min(32, parseInt(value)));

// Path validation
if (path.includes('..')) {
  throw new Error('Invalid path');
}
```

### CSRF Protection

```typescript
// Add CSRF token to forms
<input type="hidden" name="csrf" value={csrfToken} />

// Validate on server
if (req.body.csrf !== req.session.csrfToken) {
  return res.status(403).send('CSRF token invalid');
}
```

### Authentication

```typescript
// Protect endpoints
app.use('/api/settings', authenticateUser);
app.use('/api/backups', authenticateUser);
app.use('/api/license', authenticateUser);
```

---

## ✅ Implementation Checklist

- [ ] License Activation Wizard component created
- [ ] System Dashboard component created
- [ ] Settings Panel component created
- [ ] API endpoints implemented
- [ ] Real-time updates working
- [ ] Responsive design tested
- [ ] Error handling implemented
- [ ] Security measures in place
- [ ] Documentation complete
- [ ] UI tested in browsers

---

## 🚀 Next Phase

**Phase 8: Testing, Documentation, and Deployment**
- Comprehensive testing
- Performance benchmarks
- User documentation
- Deployment guides

---

## 📖 References

- [shadcn/ui Documentation](https://ui.shadcn.com/)
- [Recharts Documentation](https://recharts.org/)
- [React Best Practices](https://react.dev/)
- [TypeScript React Guide](https://www.typescriptlang.org/docs/handbook/react.html)

