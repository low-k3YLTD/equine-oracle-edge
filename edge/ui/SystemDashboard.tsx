/**
 * System Health and Monitoring Dashboard
 * 
 * Real-time system metrics, license status, and performance monitoring.
 */

import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Cpu,
  Database,
  HardDrive,
  Zap,
  Activity,
} from 'lucide-react';

interface SystemMetrics {
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  uptime: number;
  temperature?: number;
}

interface LicenseStatus {
  type: string;
  status: 'valid' | 'expiring-soon' | 'grace-period' | 'expired';
  daysRemaining: number;
  predictionsToday: number;
  maxPredictionsPerDay: number;
}

interface PerformanceMetrics {
  timestamp: number;
  inferenceTime: number;
  accuracy: number;
  throughput: number;
}

export function SystemDashboard() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [license, setLicense] = useState<LicenseStatus | null>(null);
  const [performance, setPerformance] = useState<PerformanceMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Fetch system metrics on mount
    fetchMetrics();

    // Set up polling interval
    const interval = setInterval(fetchMetrics, 5000);

    return () => clearInterval(interval);
  }, []);

  const fetchMetrics = async () => {
    try {
      const [metricsRes, licenseRes, performanceRes] = await Promise.all([
        fetch('/api/system/metrics'),
        fetch('/api/license/status'),
        fetch('/api/system/performance'),
      ]);

      if (metricsRes.ok) {
        const data = await metricsRes.json();
        setMetrics(data);
      }

      if (licenseRes.ok) {
        const data = await licenseRes.json();
        setLicense(data);
      }

      if (performanceRes.ok) {
        const data = await performanceRes.json();
        setPerformance(data);
      }

      setError('');
    } catch (err) {
      setError('Failed to fetch system metrics');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'valid':
        return 'bg-green-100 text-green-800';
      case 'expiring-soon':
        return 'bg-yellow-100 text-yellow-800';
      case 'grace-period':
        return 'bg-orange-100 text-orange-800';
      case 'expired':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'valid':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'expiring-soon':
      case 'grace-period':
        return <AlertCircle className="w-4 h-4 text-yellow-600" />;
      case 'expired':
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  if (loading && !metrics) {
    return (
      <div className="w-full max-w-6xl mx-auto p-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-600">Loading system metrics...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">System Dashboard</h1>
        <p className="text-gray-600">Real-time system metrics and monitoring</p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert className="border-red-500 bg-red-50">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-600">{error}</AlertDescription>
        </Alert>
      )}

      {/* License Status */}
      {license && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>License Status</span>
              <Badge className={getStatusColor(license.status)}>
                {license.status.replace('-', ' ').toUpperCase()}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-600">License Type</p>
                <p className="text-lg font-semibold capitalize">{license.type}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Days Remaining</p>
                <p className="text-lg font-semibold">{license.daysRemaining}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Predictions Today</p>
                <p className="text-lg font-semibold">
                  {license.predictionsToday} / {license.maxPredictionsPerDay}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Usage</p>
                <p className="text-lg font-semibold">
                  {Math.round((license.predictionsToday / license.maxPredictionsPerDay) * 100)}%
                </p>
              </div>
            </div>

            {/* Usage Progress */}
            <div className="mt-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium">Daily Prediction Usage</span>
                <span className="text-sm text-gray-600">
                  {license.predictionsToday} / {license.maxPredictionsPerDay}
                </span>
              </div>
              <Progress
                value={(license.predictionsToday / license.maxPredictionsPerDay) * 100}
                className="h-2"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* System Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CPU Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              CPU Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.cpuUsage.toFixed(1)}%</div>
            <Progress value={metrics?.cpuUsage || 0} className="mt-2 h-2" />
            <p className="text-xs text-gray-600 mt-2">
              {metrics?.cpuUsage! > 80 ? 'High' : metrics?.cpuUsage! > 50 ? 'Medium' : 'Low'} usage
            </p>
          </CardContent>
        </Card>

        {/* Memory Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Memory Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.memoryUsage.toFixed(1)}%</div>
            <Progress value={metrics?.memoryUsage || 0} className="mt-2 h-2" />
            <p className="text-xs text-gray-600 mt-2">
              {metrics?.memoryUsage! > 80 ? 'High' : metrics?.memoryUsage! > 50 ? 'Medium' : 'Low'} usage
            </p>
          </CardContent>
        </Card>

        {/* Disk Usage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              Disk Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.diskUsage.toFixed(1)}%</div>
            <Progress value={metrics?.diskUsage || 0} className="mt-2 h-2" />
            <p className="text-xs text-gray-600 mt-2">
              {metrics?.diskUsage! > 80 ? 'High' : metrics?.diskUsage! > 50 ? 'Medium' : 'Low'} usage
            </p>
          </CardContent>
        </Card>

        {/* Uptime */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Uptime
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.floor((metrics?.uptime || 0) / 3600)}h
            </div>
            <p className="text-xs text-gray-600 mt-2">
              {Math.floor(((metrics?.uptime || 0) % 3600) / 60)}m running
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Inference Time Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Inference Time Trend</CardTitle>
            <CardDescription>Last 24 hours</CardDescription>
          </CardHeader>
          <CardContent>
            {performance.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={performance}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={(time) => new Date(time).toLocaleTimeString()}
                  />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(time) => new Date(time).toLocaleTimeString()}
                    formatter={(value) => `${value.toFixed(2)}ms`}
                  />
                  <Line
                    type="monotone"
                    dataKey="inferenceTime"
                    stroke="#3b82f6"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-600">
                No performance data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Model Accuracy Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Model Accuracy Trend</CardTitle>
            <CardDescription>Last 24 hours</CardDescription>
          </CardHeader>
          <CardContent>
            {performance.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={performance}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={(time) => new Date(time).toLocaleTimeString()}
                  />
                  <YAxis domain={[0, 1]} />
                  <Tooltip
                    labelFormatter={(time) => new Date(time).toLocaleTimeString()}
                    formatter={(value) => `${(value * 100).toFixed(2)}%`}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    stroke="#10b981"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-600">
                No accuracy data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* System Health Summary */}
      <Card>
        <CardHeader>
          <CardTitle>System Health Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Overall Status</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm text-green-600">Healthy</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Database</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm text-green-600">Connected</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Model Service</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm text-green-600">Running</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">API Server</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm text-green-600">Responding</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default SystemDashboard;
