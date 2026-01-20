# Deployment and Operations Guide

**Complete guide for system administrators deploying Equine Oracle Edge**

---

## 📋 Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Deployment Strategies](#deployment-strategies)
3. [Performance Tuning](#performance-tuning)
4. [Monitoring and Alerting](#monitoring-and-alerting)
5. [Backup and Recovery](#backup-and-recovery)
6. [Security Hardening](#security-hardening)
7. [Scaling](#scaling)
8. [Troubleshooting](#troubleshooting)

---

## ✅ Pre-Deployment Checklist

### Hardware Verification

- [ ] CPU meets minimum requirements (dual-core 2GHz+)
- [ ] RAM available (1GB minimum, 2GB+ recommended)
- [ ] Disk space (10GB+ free)
- [ ] Network connectivity (if not offline-only)
- [ ] GPU available (if GPU support needed)

### Software Requirements

- [ ] OS supported (Windows 10+, Ubuntu 20.04+, Debian 11+)
- [ ] Python 3.11+ installed
- [ ] Node.js 22+ installed
- [ ] Docker installed (if using Docker deployment)
- [ ] Git installed (for repository access)

### Network Configuration

- [ ] Firewall rules configured
- [ ] Ports available (3000 for web, 8000 for API)
- [ ] SSL/TLS certificates ready (if HTTPS needed)
- [ ] DNS configured (if using domain)
- [ ] Proxy settings configured (if behind proxy)

### License Preparation

- [ ] License key obtained
- [ ] Hardware ID documented
- [ ] License tier confirmed
- [ ] Support contact information available

### Data Preparation

- [ ] Historical race data available
- [ ] Model weights downloaded
- [ ] Backup strategy defined
- [ ] Data retention policy set

---

## 🚀 Deployment Strategies

### Strategy 1: Single Server Deployment

**Best for:** Small venues, testing, single-location deployment

```bash
# Install on single server
sudo bash install-linux.sh

# Verify installation
systemctl status equine-oracle

# Access web interface
http://server-ip:3000
```

**Advantages:**
- Simple setup
- Low cost
- Easy maintenance

**Disadvantages:**
- Single point of failure
- Limited scalability
- No redundancy

### Strategy 2: Multi-Server Deployment

**Best for:** Large venues, high availability, multiple locations

```yaml
# docker-compose.yml
version: '3.8'

services:
  # Load Balancer
  nginx:
    image: nginx:latest
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      - oracle-1
      - oracle-2
      - oracle-3

  # Application Servers
  oracle-1:
    image: equine-oracle:latest
    environment:
      - NODE_ENV=production
      - INSTANCE_ID=1
    volumes:
      - equine-data:/app/data
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G

  oracle-2:
    image: equine-oracle:latest
    environment:
      - NODE_ENV=production
      - INSTANCE_ID=2
    volumes:
      - equine-data:/app/data
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G

  oracle-3:
    image: equine-oracle:latest
    environment:
      - NODE_ENV=production
      - INSTANCE_ID=3
    volumes:
      - equine-data:/app/data
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G

  # Shared Database
  database:
    image: postgres:15
    environment:
      - POSTGRES_DB=equine_oracle
      - POSTGRES_PASSWORD=secure-password
    volumes:
      - db-data:/var/lib/postgresql/data

volumes:
  equine-data:
  db-data:
```

**Advantages:**
- High availability
- Load balancing
- Scalability
- Redundancy

**Disadvantages:**
- Complex setup
- Higher cost
- More maintenance

### Strategy 3: Kubernetes Deployment

**Best for:** Enterprise, cloud deployment, auto-scaling

```yaml
# kubernetes/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: equine-oracle
spec:
  replicas: 3
  selector:
    matchLabels:
      app: equine-oracle
  template:
    metadata:
      labels:
        app: equine-oracle
    spec:
      containers:
      - name: equine-oracle
        image: equine-oracle:latest
        ports:
        - containerPort: 8000
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "2Gi"
            cpu: "2000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5
        volumeMounts:
        - name: data
          mountPath: /app/data
      volumes:
      - name: data
        persistentVolumeClaim:
          claimName: equine-oracle-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: equine-oracle-service
spec:
  selector:
    app: equine-oracle
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8000
  type: LoadBalancer
```

**Advantages:**
- Auto-scaling
- Self-healing
- Container orchestration
- Enterprise-grade

**Disadvantages:**
- Steep learning curve
- Complex setup
- Requires Kubernetes expertise

---

## ⚡ Performance Tuning

### CPU Optimization

```bash
# Check CPU usage
top -b -n 1 | head -20

# Set CPU affinity (Linux)
taskset -cp 0-3 $(pgrep -f "equine-oracle")

# Adjust worker threads
# Edit settings: Max Workers = number_of_cores
```

### Memory Optimization

```bash
# Check memory usage
free -h

# Enable memory swapping
sudo swapon -s

# Adjust Node.js memory
export NODE_OPTIONS="--max-old-space-size=1024"
```

### Disk Optimization

```bash
# Check disk usage
df -h

# Enable SSD caching
# Use NVMe SSDs for database

# Optimize SQLite
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "PRAGMA optimize;"

# Vacuum database
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "VACUUM;"
```

### Network Optimization

```bash
# Check network bandwidth
iftop -n

# Enable compression
# Set gzip: true in settings

# Optimize TCP
sudo sysctl -w net.ipv4.tcp_window_scaling=1
sudo sysctl -w net.core.rmem_max=134217728
sudo sysctl -w net.core.wmem_max=134217728
```

### GPU Optimization

```bash
# Check GPU usage
nvidia-smi

# Enable GPU support
# Set enableGPU: true in settings

# Monitor GPU
watch -n 1 nvidia-smi

# Benchmark GPU
python3 -c "
from onnxruntime import InferenceSession
import time

sess = InferenceSession('model.onnx', providers=['CUDAExecutionProvider'])
start = time.time()
# Run inference
print(f'Inference time: {(time.time() - start) * 1000:.2f}ms')
"
```

---

## 📊 Monitoring and Alerting

### Prometheus Metrics

```yaml
# prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'equine-oracle'
    static_configs:
      - targets: ['localhost:9090']
```

### Key Metrics to Monitor

| Metric | Threshold | Action |
|--------|-----------|--------|
| CPU Usage | > 80% | Scale up or optimize |
| Memory Usage | > 85% | Restart or increase RAM |
| Disk Usage | > 90% | Clean up or expand |
| API Latency | > 100ms | Investigate bottleneck |
| Model Accuracy | < 70% | Retrain or rollback |
| Error Rate | > 1% | Check logs |
| Uptime | < 99.9% | Investigate failures |

### Alerting Rules

```yaml
# alerts.yml
groups:
  - name: equine-oracle
    rules:
      - alert: HighCPUUsage
        expr: cpu_usage > 80
        for: 5m
        annotations:
          summary: "High CPU usage detected"

      - alert: HighMemoryUsage
        expr: memory_usage > 85
        for: 5m
        annotations:
          summary: "High memory usage detected"

      - alert: LowModelAccuracy
        expr: model_accuracy < 0.70
        for: 1h
        annotations:
          summary: "Model accuracy below threshold"

      - alert: ServiceDown
        expr: up == 0
        for: 1m
        annotations:
          summary: "Service is down"
```

### Grafana Dashboard

```json
{
  "dashboard": {
    "title": "Equine Oracle Edge",
    "panels": [
      {
        "title": "CPU Usage",
        "targets": [
          {
            "expr": "cpu_usage"
          }
        ]
      },
      {
        "title": "Memory Usage",
        "targets": [
          {
            "expr": "memory_usage"
          }
        ]
      },
      {
        "title": "API Latency",
        "targets": [
          {
            "expr": "api_latency_ms"
          }
        ]
      },
      {
        "title": "Model Accuracy",
        "targets": [
          {
            "expr": "model_accuracy"
          }
        ]
      }
    ]
  }
}
```

---

## 💾 Backup and Recovery

### Automated Backups

```bash
# Configure backup schedule (cron)
0 2 * * * /opt/equine-oracle/bin/backup.sh

# Backup script
#!/bin/bash
BACKUP_DIR="/var/lib/equine-oracle/backups"
DB_PATH="/var/lib/equine-oracle/database/equine_oracle.db"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Create backup
sqlite3 $DB_PATH ".backup $BACKUP_DIR/backup_$TIMESTAMP.db"

# Compress
gzip $BACKUP_DIR/backup_$TIMESTAMP.db

# Delete old backups (keep 30 days)
find $BACKUP_DIR -name "backup_*.db.gz" -mtime +30 -delete

echo "Backup completed: backup_$TIMESTAMP.db.gz"
```

### Manual Backup

```bash
# Create backup
curl -X POST http://localhost:8000/api/backups/create

# Download backup
curl http://localhost:8000/api/backups/latest/download -o backup.gz

# Store in external location
cp backup.gz /mnt/backup-storage/
```

### Recovery Procedure

```bash
# Stop service
systemctl stop equine-oracle

# Restore backup
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db < backup.sql

# Verify integrity
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "PRAGMA integrity_check;"

# Start service
systemctl start equine-oracle

# Verify service
curl http://localhost:8000/health
```

---

## 🔒 Security Hardening

### Firewall Configuration

```bash
# Allow only necessary ports
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 3000/tcp  # Web UI
sudo ufw allow 8000/tcp  # API
sudo ufw enable
```

### SSL/TLS Configuration

```nginx
# nginx.conf
server {
    listen 443 ssl http2;
    server_name equine-oracle.example.com;

    ssl_certificate /etc/ssl/certs/equine-oracle.crt;
    ssl_certificate_key /etc/ssl/private/equine-oracle.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Authentication

```typescript
// Require API key for predictions
app.post('/api/predictions', (req, res) => {
  const apiKey = req.headers['x-api-key'];
  
  if (!validateApiKey(apiKey)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  // Process prediction
});
```

### Data Encryption

```bash
# Enable database encryption
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "PRAGMA key = 'your-encryption-key';"

# Encrypt backups
gpg --symmetric backup.gz

# Secure file permissions
chmod 600 /var/lib/equine-oracle/database/equine_oracle.db
chmod 700 /var/lib/equine-oracle/data
```

---

## 📈 Scaling

### Vertical Scaling (Increase Resources)

```bash
# Increase CPU cores
# Modify docker-compose or VM settings

# Increase RAM
# Add physical RAM or increase swap

# Increase Disk
# Expand storage volume

# Restart service
systemctl restart equine-oracle
```

### Horizontal Scaling (Add Servers)

```yaml
# Add more instances to load balancer
upstream equine_oracle {
    server server1:8000;
    server server2:8000;
    server server3:8000;
    server server4:8000;
}

server {
    listen 80;
    location / {
        proxy_pass http://equine_oracle;
    }
}
```

### Database Scaling

```sql
-- Partition large tables
CREATE TABLE races_2024 PARTITION OF races
  FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

-- Add indexes
CREATE INDEX idx_races_date ON races(date);
CREATE INDEX idx_predictions_accuracy ON predictions(accuracy);

-- Archive old data
INSERT INTO races_archive SELECT * FROM races WHERE date < '2023-01-01';
DELETE FROM races WHERE date < '2023-01-01';
```

---

## 🔧 Troubleshooting

### Service Won't Start

```bash
# Check logs
journalctl -u equine-oracle -n 50 -p err

# Check port availability
netstat -tlnp | grep 3000

# Check permissions
ls -la /var/lib/equine-oracle/

# Start with debug logging
LOG_LEVEL=debug systemctl start equine-oracle
```

### High CPU Usage

```bash
# Identify process
top -p $(pgrep -f equine-oracle)

# Check for stuck processes
ps aux | grep equine-oracle

# Reduce worker threads
# Edit settings: Max Workers = 2

# Restart service
systemctl restart equine-oracle
```

### Database Corruption

```bash
# Check integrity
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db "PRAGMA integrity_check;"

# Repair database
sqlite3 /var/lib/equine-oracle/database/equine_oracle.db ".recover" | sqlite3 recovered.db

# Restore from backup
systemctl stop equine-oracle
cp /var/lib/equine-oracle/backups/latest.db /var/lib/equine-oracle/database/equine_oracle.db
systemctl start equine-oracle
```

### Network Issues

```bash
# Check connectivity
ping 8.8.8.8

# Check DNS
nslookup equine-oracle.example.com

# Check ports
netstat -tlnp | grep equine-oracle

# Check firewall
sudo ufw status
```

---

## 📞 Support

For deployment assistance:
- **Email:** ops@equine-oracle.io
- **Slack:** #equine-oracle-ops
- **Documentation:** https://docs.equine-oracle.io/deploy

---

**Last Updated:** January 2026
**Version:** 1.0.0

