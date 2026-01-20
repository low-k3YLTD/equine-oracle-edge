/**
 * Settings and Configuration Management Panel
 * 
 * Manage system settings, database, backups, and advanced configuration.
 */

import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  CheckCircle,
  AlertCircle,
  Database,
  Settings,
  Shield,
  Download,
  Upload,
  Trash2,
  RefreshCw,
} from 'lucide-react';

interface SystemSettings {
  appName: string;
  appVersion: string;
  environment: 'development' | 'production';
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  maxWorkers: number;
  enableGPU: boolean;
  enableOfflineMode: boolean;
  enableAnalytics: boolean;
  backupInterval: number;
  databasePath: string;
}

interface BackupInfo {
  id: string;
  timestamp: number;
  size: number;
  status: 'success' | 'failed';
}

export function SettingsPanel() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchSettings();
    fetchBackups();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/settings');
      const data = await response.json();
      setSettings(data);
      setError('');
    } catch (err) {
      setError('Failed to fetch settings');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBackups = async () => {
    try {
      const response = await fetch('/api/backups/list');
      const data = await response.json();
      setBackups(data);
    } catch (err) {
      console.error('Failed to fetch backups:', err);
    }
  };

  const saveSettings = async () => {
    if (!settings) return;

    try {
      setSaving(true);
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        throw new Error('Failed to save settings');
      }

      setSuccess('Settings saved successfully');
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to save settings');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const createBackup = async () => {
    try {
      setSaving(true);
      const response = await fetch('/api/backups/create', { method: 'POST' });

      if (!response.ok) {
        throw new Error('Failed to create backup');
      }

      setSuccess('Backup created successfully');
      fetchBackups();
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to create backup');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const deleteBackup = async (backupId: string) => {
    if (!confirm('Are you sure you want to delete this backup?')) return;

    try {
      setSaving(true);
      const response = await fetch(`/api/backups/${backupId}`, { method: 'DELETE' });

      if (!response.ok) {
        throw new Error('Failed to delete backup');
      }

      setSuccess('Backup deleted successfully');
      fetchBackups();
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to delete backup');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const restoreBackup = async (backupId: string) => {
    if (!confirm('This will restore your database from the backup. Continue?')) return;

    try {
      setSaving(true);
      const response = await fetch(`/api/backups/${backupId}/restore`, { method: 'POST' });

      if (!response.ok) {
        throw new Error('Failed to restore backup');
      }

      setSuccess('Backup restored successfully');
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to restore backup');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const downloadBackup = async (backupId: string) => {
    try {
      const response = await fetch(`/api/backups/${backupId}/download`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${backupId}.gz`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to download backup');
      console.error(err);
    }
  };

  if (loading && !settings) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-600">Loading settings...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-gray-600">Manage system configuration and preferences</p>
      </div>

      {/* Alerts */}
      {error && (
        <Alert className="border-red-500 bg-red-50">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-600">{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-green-500 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-600">{success}</AlertDescription>
        </Alert>
      )}

      {/* Settings Tabs */}
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="backups">Backups</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                General Settings
              </CardTitle>
              <CardDescription>Basic application configuration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {settings && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Application Name</label>
                    <Input
                      value={settings.appName}
                      onChange={(e) =>
                        setSettings({ ...settings, appName: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Environment</label>
                    <Select
                      value={settings.environment}
                      onValueChange={(value: any) =>
                        setSettings({ ...settings, environment: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="development">Development</SelectItem>
                        <SelectItem value="production">Production</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Log Level</label>
                    <Select
                      value={settings.logLevel}
                      onValueChange={(value: any) =>
                        setSettings({ ...settings, logLevel: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="debug">Debug</SelectItem>
                        <SelectItem value="info">Info</SelectItem>
                        <SelectItem value="warn">Warning</SelectItem>
                        <SelectItem value="error">Error</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Database Path</label>
                    <Input value={settings.databasePath} disabled />
                  </div>

                  <Button onClick={saveSettings} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Settings'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Settings */}
        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Configuration</CardTitle>
              <CardDescription>Optimize system performance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {settings && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Max Worker Threads</label>
                    <Input
                      type="number"
                      min="1"
                      max="32"
                      value={settings.maxWorkers}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          maxWorkers: parseInt(e.target.value),
                        })
                      }
                    />
                    <p className="text-xs text-gray-600">
                      Number of parallel inference threads
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium">Enable GPU Support</label>
                      <p className="text-xs text-gray-600">
                        Use GPU for faster inference
                      </p>
                    </div>
                    <Switch
                      checked={settings.enableGPU}
                      onCheckedChange={(checked) =>
                        setSettings({ ...settings, enableGPU: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium">Enable Offline Mode</label>
                      <p className="text-xs text-gray-600">
                        Allow predictions without internet
                      </p>
                    </div>
                    <Switch
                      checked={settings.enableOfflineMode}
                      onCheckedChange={(checked) =>
                        setSettings({ ...settings, enableOfflineMode: checked })
                      }
                    />
                  </div>

                  <Button onClick={saveSettings} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Settings'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Backups */}
        <TabsContent value="backups" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-4 h-4" />
                Database Backups
              </CardTitle>
              <CardDescription>Manage database backups and recovery</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                onClick={createBackup}
                disabled={saving}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {saving ? 'Creating Backup...' : 'Create Backup Now'}
              </Button>

              <div className="space-y-2">
                <h4 className="font-medium">Recent Backups</h4>
                {backups.length > 0 ? (
                  <div className="space-y-2">
                    {backups.map((backup) => (
                      <div
                        key={backup.id}
                        className="flex items-center justify-between p-3 border rounded"
                      >
                        <div className="flex-1">
                          <p className="text-sm font-medium">
                            {new Date(backup.timestamp).toLocaleString()}
                          </p>
                          <p className="text-xs text-gray-600">
                            Size: {(backup.size / 1024 / 1024).toFixed(2)}MB
                          </p>
                          <div className="flex items-center gap-1 mt-1">
                            {backup.status === 'success' ? (
                              <CheckCircle className="w-3 h-3 text-green-600" />
                            ) : (
                              <AlertCircle className="w-3 h-3 text-red-600" />
                            )}
                            <span className="text-xs text-gray-600 capitalize">
                              {backup.status}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadBackup(backup.id)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => restoreBackup(backup.id)}
                          >
                            <Upload className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => deleteBackup(backup.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">No backups available</p>
                )}
              </div>

              {settings && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Backup Interval (hours)</label>
                  <Input
                    type="number"
                    min="1"
                    max="168"
                    value={settings.backupInterval}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        backupInterval: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Security Settings
              </CardTitle>
              <CardDescription>Manage security and privacy</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {settings && (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium">Enable Analytics</label>
                      <p className="text-xs text-gray-600">
                        Collect anonymous usage statistics
                      </p>
                    </div>
                    <Switch
                      checked={settings.enableAnalytics}
                      onCheckedChange={(checked) =>
                        setSettings({ ...settings, enableAnalytics: checked })
                      }
                    />
                  </div>

                  <Alert className="bg-blue-50 border-blue-200">
                    <AlertCircle className="h-4 w-4 text-blue-600" />
                    <AlertDescription className="text-blue-600">
                      Analytics data is aggregated and contains no personal information.
                    </AlertDescription>
                  </Alert>

                  <Button onClick={saveSettings} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Settings'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default SettingsPanel;
