/**
 * License Activation Wizard Component
 * 
 * Multi-step wizard for license activation and system configuration.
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
  CheckCircle,
  AlertCircle,
  Copy,
  Download,
  RefreshCw,
} from 'lucide-react';

interface WizardStep {
  id: number;
  title: string;
  description: string;
  completed: boolean;
}

interface HardwareInfo {
  hardwareId: string;
  cpuModel: string;
  cpuCores: number;
  totalMemory: number;
  platform: string;
  gpuInfo?: string;
}

interface LicenseInfo {
  licenseType: string;
  expiresAt: number;
  maxPredictionsPerDay: number;
  maxUsers: number;
  daysRemaining: number;
  status: string;
}

export function LicenseWizard() {
  const [currentStep, setCurrentStep] = useState(1);
  const [hardwareInfo, setHardwareInfo] = useState<HardwareInfo | null>(null);
  const [licenseKey, setLicenseKey] = useState('');
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copied, setCopied] = useState(false);

  const steps: WizardStep[] = [
    {
      id: 1,
      title: 'Hardware Information',
      description: 'Verify your hardware details',
      completed: hardwareInfo !== null,
    },
    {
      id: 2,
      title: 'License Key',
      description: 'Enter your license key',
      completed: licenseKey.length > 0,
    },
    {
      id: 3,
      title: 'Activation',
      description: 'Activate your license',
      completed: licenseInfo !== null,
    },
    {
      id: 4,
      title: 'Configuration',
      description: 'Configure system settings',
      completed: false,
    },
  ];

  useEffect(() => {
    // Fetch hardware information on component mount
    fetchHardwareInfo();
  }, []);

  const fetchHardwareInfo = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/system/hardware');
      const data = await response.json();
      setHardwareInfo(data);
      setError('');
    } catch (err) {
      setError('Failed to fetch hardware information');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const validateLicenseKey = async () => {
    if (!licenseKey.trim()) {
      setError('Please enter a license key');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch('/api/license/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseKey,
          hardwareId: hardwareInfo?.hardwareId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Invalid license key');
        return;
      }

      setLicenseInfo(data);
      setSuccess('License validated successfully!');
      setError('');
      setCurrentStep(3);
    } catch (err) {
      setError('Failed to validate license key');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const activateLicense = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/license/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseKey,
          hardwareId: hardwareInfo?.hardwareId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to activate license');
      }

      setSuccess('License activated successfully!');
      setError('');
      setCurrentStep(4);
    } catch (err) {
      setError('Failed to activate license');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadHardwareInfo = () => {
    if (!hardwareInfo) return;

    const data = JSON.stringify(hardwareInfo, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hardware-info.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Equine Oracle Edge - License Activation</CardTitle>
          <CardDescription>
            Complete the steps below to activate your license
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Steps Progress */}
          <div className="mb-8">
            <div className="flex justify-between">
              {steps.map((step) => (
                <div
                  key={step.id}
                  className={`flex-1 text-center ${
                    step.id < steps.length ? 'border-b-2' : ''
                  } ${
                    currentStep >= step.id ? 'border-green-500' : 'border-gray-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-2 ${
                      currentStep >= step.id
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {step.completed ? (
                      <CheckCircle className="w-6 h-6" />
                    ) : (
                      step.id
                    )}
                  </div>
                  <p className="text-sm font-medium">{step.title}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <Alert className="mb-4 border-red-500 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-600">{error}</AlertDescription>
            </Alert>
          )}

          {/* Success Alert */}
          {success && (
            <Alert className="mb-4 border-green-500 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-600">{success}</AlertDescription>
            </Alert>
          )}

          {/* Step 1: Hardware Information */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Hardware Information</h3>
              <p className="text-sm text-gray-600">
                Your hardware ID is used to bind your license to this device.
              </p>

              {hardwareInfo ? (
                <div className="space-y-3 bg-gray-50 p-4 rounded">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Hardware ID:</span>
                    <div className="flex items-center gap-2">
                      <code className="bg-white px-3 py-1 rounded text-sm">
                        {hardwareInfo.hardwareId}
                      </code>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyToClipboard(hardwareInfo.hardwareId)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">CPU Model:</span>
                      <p className="font-medium">{hardwareInfo.cpuModel}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">CPU Cores:</span>
                      <p className="font-medium">{hardwareInfo.cpuCores}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Total Memory:</span>
                      <p className="font-medium">
                        {(hardwareInfo.totalMemory / 1024 / 1024 / 1024).toFixed(2)}GB
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-600">Platform:</span>
                      <p className="font-medium">{hardwareInfo.platform}</p>
                    </div>
                    {hardwareInfo.gpuInfo && (
                      <div className="col-span-2">
                        <span className="text-gray-600">GPU:</span>
                        <p className="font-medium">{hardwareInfo.gpuInfo}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-4">
                    <Button
                      variant="outline"
                      onClick={downloadHardwareInfo}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Info
                    </Button>
                    <Button
                      variant="outline"
                      onClick={fetchHardwareInfo}
                      disabled={loading}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Refresh
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-600">Loading hardware information...</p>
                </div>
              )}

              <Button
                onClick={() => setCurrentStep(2)}
                disabled={!hardwareInfo}
                className="w-full"
              >
                Next: Enter License Key
              </Button>
            </div>
          )}

          {/* Step 2: License Key */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Enter License Key</h3>
              <p className="text-sm text-gray-600">
                Paste your license key below. Format: TYPE-HASH-SIGNATURE
              </p>

              <div className="space-y-2">
                <label className="text-sm font-medium">License Key</label>
                <Input
                  placeholder="PR-A1B2C3D4E5F6G7H8-X9Y8Z7W6V5U4T3S2"
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                  className="font-mono"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                >
                  Back
                </Button>
                <Button
                  onClick={validateLicenseKey}
                  disabled={loading || !licenseKey}
                  className="flex-1"
                >
                  {loading ? 'Validating...' : 'Validate License'}
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Activation */}
          {currentStep === 3 && licenseInfo && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">License Details</h3>

              <div className="space-y-3 bg-green-50 p-4 rounded border border-green-200">
                <div className="flex justify-between">
                  <span className="text-gray-600">License Type:</span>
                  <span className="font-medium capitalize">
                    {licenseInfo.licenseType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Status:</span>
                  <span className="font-medium capitalize text-green-600">
                    {licenseInfo.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Days Remaining:</span>
                  <span className="font-medium">{licenseInfo.daysRemaining}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Predictions/Day:</span>
                  <span className="font-medium">
                    {licenseInfo.maxPredictionsPerDay.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Max Users:</span>
                  <span className="font-medium">{licenseInfo.maxUsers}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(2)}
                >
                  Back
                </Button>
                <Button
                  onClick={activateLicense}
                  disabled={loading}
                  className="flex-1"
                >
                  {loading ? 'Activating...' : 'Activate License'}
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Configuration */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">System Configuration</h3>
              <p className="text-sm text-gray-600">
                Your license has been activated successfully!
              </p>

              <Tabs defaultValue="features" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="features">Features</TabsTrigger>
                  <TabsTrigger value="settings">Settings</TabsTrigger>
                  <TabsTrigger value="next">Next Steps</TabsTrigger>
                </TabsList>

                <TabsContent value="features" className="space-y-3">
                  <div className="space-y-2">
                    <h4 className="font-medium">Available Features</h4>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        Offline Mode
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        GPU Support
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        Advanced Analytics
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        API Access
                      </li>
                    </ul>
                  </div>
                </TabsContent>

                <TabsContent value="settings" className="space-y-3">
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium">Max Predictions/Day</label>
                      <Input
                        type="number"
                        value={licenseInfo?.maxPredictionsPerDay}
                        disabled
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Max Concurrent Users</label>
                      <Input
                        type="number"
                        value={licenseInfo?.maxUsers}
                        disabled
                        className="mt-1"
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="next" className="space-y-3">
                  <div className="space-y-2 text-sm">
                    <p className="font-medium">Next Steps:</p>
                    <ol className="list-decimal list-inside space-y-1 text-gray-600">
                      <li>Configure system settings</li>
                      <li>Set up database backups</li>
                      <li>Enable monitoring</li>
                      <li>Start making predictions</li>
                    </ol>
                  </div>
                </TabsContent>
              </Tabs>

              <Button className="w-full" onClick={() => window.location.href = '/dashboard'}>
                Go to Dashboard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default LicenseWizard;
