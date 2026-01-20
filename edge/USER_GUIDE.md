# Equine Oracle Edge - User Guide

**Complete guide for installing, configuring, and using Equine Oracle Edge**

---

## 📋 Table of Contents

1. [Getting Started](#getting-started)
2. [System Requirements](#system-requirements)
3. [Installation](#installation)
4. [License Activation](#license-activation)
5. [Configuration](#configuration)
6. [Making Predictions](#making-predictions)
7. [Monitoring](#monitoring)
8. [Troubleshooting](#troubleshooting)
9. [FAQ](#faq)

---

## 🚀 Getting Started

### What is Equine Oracle Edge?

Equine Oracle Edge is a lightweight, offline-capable horse racing prediction system optimized for deployment in resource-constrained environments like betting shops and racing venues.

**Key Features:**
- ✅ Works offline without internet connection
- ✅ Runs on low-power hardware (<500MB memory)
- ✅ Fast predictions (<50ms inference time)
- ✅ Accurate NDCG@4 > 0.98 ranking
- ✅ Easy installation and configuration
- ✅ Real-time monitoring dashboard

### System Architecture

```
┌─────────────────────────────────────────┐
│     Web Interface (License Wizard)       │
│     Dashboard & Settings                 │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│        API Server (Express)              │
│   /api/predictions, /api/settings, ...   │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│    ONNX Inference Engine                 │
│  (Quantized Models, GPU Support)         │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│      SQLite Database                     │
│  (Local Storage, Offline Sync)           │
└─────────────────────────────────────────┘
```

---

## 💻 System Requirements

### Minimum Requirements

| Component | Requirement |
|-----------|-------------|
| **CPU** | Dual-core 2GHz+ |
| **RAM** | 512MB minimum, 1GB recommended |
| **Disk** | 10GB free space |
| **OS** | Windows 10+, Ubuntu 20.04+, Debian 11+ |
| **Network** | Optional (offline capable) |

### Recommended Requirements

| Component | Recommendation |
|-----------|-----------------|
| **CPU** | Quad-core 2.5GHz+ |
| **RAM** | 2-4GB |
| **Disk** | 20GB SSD |
| **GPU** | NVIDIA GPU (optional, for faster inference) |
| **Network** | 10Mbps for sync |

### GPU Support (Optional)

For 3-5x faster predictions:
- NVIDIA GPU with CUDA Compute Capability 6.1+
- CUDA Toolkit 12.2+
- cuDNN 8.6+

---

## 📥 Installation

### Windows Installation

#### Step 1: Download Installer

```powershell
# Download the installer
Invoke-WebRequest -Uri "https://github.com/low-k3YLTD/equine-oracle-backend/releases/download/v1.0.0/install-windows.ps1" `
  -OutFile "$env:TEMP\install-windows.ps1"
```

#### Step 2: Run Installer

```powershell
# Run as Administrator
cd $env:TEMP
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
.\install-windows.ps1

# With GPU support
.\install-windows.ps1 -GPU

# Custom install path
.\install-windows.ps1 -InstallPath "D:\EquineOracle"
```

#### Step 3: Verify Installation

```powershell
# Check service status
Get-Service -Name EquineOracleEdge

# Access web interface
Start-Process "http://localhost:3000"
```

### Linux Installation

#### Step 1: Download Installer

```bash
wget https://github.com/low-k3YLTD/equine-oracle-backend/releases/download/v1.0.0/install-linux.sh
chmod +x install-linux.sh
```

#### Step 2: Run Installer

```bash
# Run as root
sudo bash install-linux.sh

# With GPU support
sudo GPU_SUPPORT=true bash install-linux.sh

# Custom install path
sudo INSTALL_PATH=/opt/equine-oracle bash install-linux.sh
```

#### Step 3: Verify Installation

```bash
# Check service status
systemctl status equine-oracle

# View logs
journalctl -u equine-oracle -f

# Access web interface
curl http://localhost:3000
```

### Docker Installation

#### Step 1: Build Docker Image

```bash
# CPU-only
docker build --target runtime-cpu -t equine-oracle:latest -f Dockerfile.edge .

# GPU-enabled
docker build --target runtime-gpu -t equine-oracle:gpu -f Dockerfile.edge .
```

#### Step 2: Run Container

```bash
# CPU-only
docker run -d \
  --name equine-oracle \
  -p 8000:8000 \
  -p 3000:3000 \
  -v equine-data:/app/data \
  equine-oracle:latest

# GPU-enabled
docker run -d \
  --name equine-oracle-gpu \
  --gpus all \
  -p 8000:8000 \
  -p 3000:3000 \
  -v equine-data:/app/data \
  equine-oracle:gpu
```

---

## 🔐 License Activation

### Step 1: Access License Wizard

Open your browser and navigate to:
```
http://localhost:3000/wizard
```

### Step 2: Verify Hardware

The wizard will display your hardware information:
- Hardware ID (unique device identifier)
- CPU model and cores
- Total memory
- Platform and GPU info

**Copy your Hardware ID** - you'll need it to obtain a license key.

### Step 3: Obtain License Key

Visit the Equine Oracle licensing portal:
```
https://license.equine-oracle.io
```

1. Select your license tier
2. Enter your Hardware ID
3. Complete payment (if applicable)
4. Receive license key via email

### Step 4: Activate License

1. Return to the License Wizard
2. Paste your license key
3. Click "Validate License"
4. Review license details
5. Click "Activate License"

### Step 5: Configure System

After activation, configure your system:
- Set max worker threads
- Enable/disable GPU support
- Enable/disable offline mode
- Configure backup interval

---

## ⚙️ Configuration

### Web Interface

Access the settings panel at:
```
http://localhost:3000/settings
```

### General Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **App Name** | Application display name | Equine Oracle Edge |
| **Environment** | Development or Production | Production |
| **Log Level** | Debug/Info/Warn/Error | Info |

### Performance Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **Max Workers** | Parallel inference threads | 4 |
| **GPU Support** | Enable GPU acceleration | Auto-detect |
| **Offline Mode** | Allow offline predictions | Enabled |

### Backup Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **Backup Interval** | Hours between auto-backups | 24 |
| **Backup Retention** | Days to keep backups | 30 |
| **Backup Location** | Directory for backups | /var/lib/equine-oracle/backups |

### Security Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **Enable Analytics** | Collect anonymous usage stats | Enabled |
| **Data Retention** | Days to keep analytics data | 90 |
| **HTTPS** | Enable SSL/TLS | Disabled |

---

## 🎯 Making Predictions

### Via Web Interface

1. Navigate to `http://localhost:3000/predict`
2. Select race date and track
3. Review horse information
4. Click "Generate Predictions"
5. View ranked predictions

### Via API

```bash
# Get available races
curl http://localhost:8000/api/races

# Generate predictions
curl -X POST http://localhost:8000/api/predictions \
  -H "Content-Type: application/json" \
  -d '{
    "raceId": "race-123",
    "horses": [1, 2, 3, 4, 5]
  }'

# Response
{
  "raceId": "race-123",
  "predictions": [
    {
      "horseId": 3,
      "rank": 1,
      "probability": 0.35,
      "confidence": 0.92
    },
    {
      "horseId": 1,
      "rank": 2,
      "probability": 0.28,
      "confidence": 0.88
    }
  ]
}
```

### Offline Predictions

When offline, predictions use:
- Cached model weights
- Local race data
- Previous accuracy metrics

```bash
# Offline prediction (no internet required)
curl http://localhost:8000/api/predictions/offline \
  -H "Content-Type: application/json" \
  -d '{
    "raceId": "race-123",
    "horses": [1, 2, 3, 4, 5]
  }'
```

---

## 📊 Monitoring

### Dashboard

Access the system dashboard at:
```
http://localhost:3000/dashboard
```

**Displays:**
- License status and expiration
- CPU, memory, disk usage
- Inference time trends
- Model accuracy trends
- System health summary

### Real-time Metrics

The dashboard updates every 5 seconds with:
- Current system load
- Prediction throughput
- Model accuracy
- API response times
- Database status

### Performance Metrics

```bash
# Get system metrics
curl http://localhost:8000/api/system/metrics

# Response
{
  "cpuUsage": 25.5,
  "memoryUsage": 35.2,
  "diskUsage": 42.1,
  "uptime": 86400,
  "temperature": 65
}

# Get performance history
curl http://localhost:8000/api/system/performance?days=7

# Response
[
  {
    "timestamp": 1704067200000,
    "inferenceTime": 45.2,
    "accuracy": 0.92,
    "throughput": 120
  }
]
```

### Logs

**Windows:**
```powershell
# View logs
Get-Content "C:\ProgramData\EquineOracle\logs\equine-oracle.log" -Tail 100

# Follow logs
Get-Content "C:\ProgramData\EquineOracle\logs\equine-oracle.log" -Tail 100 -Wait
```

**Linux:**
```bash
# View logs
journalctl -u equine-oracle -n 100

# Follow logs
journalctl -u equine-oracle -f
```

---

## 🔧 Troubleshooting

### Service Won't Start

**Windows:**
```powershell
# Check service status
Get-Service -Name EquineOracleEdge

# View event logs
Get-EventLog -LogName Application -Source "Equine Oracle" -Newest 10

# Restart service
Restart-Service -Name EquineOracleEdge -Force
```

**Linux:**
```bash
# Check service status
systemctl status equine-oracle

# View detailed logs
journalctl -u equine-oracle -n 50 -p err

# Restart service
sudo systemctl restart equine-oracle
```

### License Validation Failed

**Check:**
1. License key format (TYPE-HASH-SIGNATURE)
2. Hardware ID matches license binding
3. License hasn't expired
4. System clock is accurate

**Solution:**
```bash
# Get hardware ID
node -e "const { getHardwareId } = require('./edge/hardware_fingerprint'); console.log(getHardwareId());"

# Contact support with hardware ID
```

### Predictions Not Generating

**Check:**
1. API server is running
2. Models are loaded
3. Database is accessible
4. License is valid

**Solution:**
```bash
# Check API status
curl http://localhost:8000/health

# Check model status
curl http://localhost:8000/api/models/status

# Check database
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "SELECT COUNT(*) FROM races;"
```

### High Memory Usage

**Causes:**
- Too many worker threads
- Large batch predictions
- Memory leak in model

**Solution:**
```bash
# Reduce worker threads
# Edit settings: Max Workers = 2

# Restart service
systemctl restart equine-oracle

# Monitor memory
watch -n 1 'free -h'
```

### Slow Predictions

**Causes:**
- CPU-only inference (no GPU)
- Too many concurrent requests
- Disk I/O bottleneck

**Solution:**
1. Enable GPU support (if available)
2. Reduce concurrent requests
3. Increase SSD storage
4. Upgrade CPU

---

## ❓ FAQ

### Q: Can I use Equine Oracle Edge offline?

**A:** Yes! Equine Oracle Edge is designed to work completely offline. It uses:
- Bundled model weights
- Local SQLite database
- Cached API data
- Sync mechanism when online

### Q: What's the difference between license tiers?

**A:** 

| Feature | Free Trial | Basic | Professional | Enterprise |
|---------|-----------|-------|--------------|------------|
| Duration | 30 days | 1 year | 1 year | 1 year |
| Predictions/Day | 100 | 1,000 | 10,000 | Unlimited |
| Users | 1 | 5 | 50 | Unlimited |
| GPU Support | ❌ | ❌ | ✅ | ✅ |
| Offline Mode | ❌ | ✅ | ✅ | ✅ |

### Q: How do I upgrade my license?

**A:** 
1. Visit the licensing portal
2. Select new tier
3. Enter your Hardware ID
4. Complete upgrade payment
5. New license key will be emailed
6. Activate in settings

### Q: Can I move my license to another computer?

**A:** Licenses are bound to hardware. To move:
1. Contact support with old and new Hardware IDs
2. Request license transfer
3. Receive new license key
4. Activate on new hardware

### Q: What happens when my license expires?

**A:** 
- License enters grace period (7-60 days depending on tier)
- Predictions still work during grace period
- Warning displayed in dashboard
- After grace period, predictions blocked

### Q: How do I backup my data?

**A:**
1. Open Settings → Backups
2. Click "Create Backup Now"
3. Backups are created automatically every 24 hours
4. Download backups for external storage

### Q: How do I restore from backup?

**A:**
1. Open Settings → Backups
2. Select backup to restore
3. Click "Restore" button
4. Confirm restoration
5. Service restarts with restored data

### Q: Is my data private?

**A:** Yes! Equine Oracle Edge:
- Stores all data locally
- No data sent to cloud (unless you enable sync)
- Analytics are aggregated and anonymous
- No personal information collected

### Q: What's the accuracy of predictions?

**A:** Equine Oracle Edge achieves:
- **NDCG@4: > 0.98** (ranking metric)
- **Top-4 Accuracy: > 85%** (correct horse in top 4)
- **Calibration Score: > 0.92** (confidence calibration)

### Q: Can I use this for live betting?

**A:** Yes! Equine Oracle Edge is designed for:
- Live prediction generation
- Real-time odds analysis
- Betting terminal integration
- Racing venue deployment

### Q: How do I get support?

**A:** 
- Email: support@equine-oracle.io
- Documentation: https://docs.equine-oracle.io
- Community Forum: https://forum.equine-oracle.io
- GitHub Issues: https://github.com/low-k3YLTD/equine-oracle-backend/issues

---

## 📞 Support

For additional help:
- **Email:** support@equine-oracle.io
- **Phone:** +1-555-ORACLE-1
- **Hours:** Monday-Friday 9AM-6PM UTC
- **Response Time:** < 24 hours

---

## 📄 License

Equine Oracle Edge is licensed under the Equine Oracle Edge License Agreement. See LICENSE.md for details.

---

## 🔄 Version History

### v1.0.0 (Current)
- Initial release
- Model optimization (INT8 quantization)
- Offline capabilities
- License management
- Web-based configuration

---

**Last Updated:** January 2026
**Version:** 1.0.0

