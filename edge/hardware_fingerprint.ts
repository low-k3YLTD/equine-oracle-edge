/**
 * Hardware Fingerprinting System for License Binding
 * 
 * Creates unique device identifiers based on hardware characteristics.
 * Supports Windows, Linux, and macOS.
 */

import os from 'os';
import crypto from 'crypto';
import { execSync } from 'child_process';

interface HardwareInfo {
  cpuModel: string;
  cpuCores: number;
  totalMemory: number;
  machineId: string;
  hostname: string;
  platform: string;
  arch: string;
  gpuInfo?: string;
}

interface Fingerprint {
  hardwareId: string;
  fingerprint: string;
  timestamp: number;
  version: string;
}

/**
 * Hardware Fingerprinting Service
 * 
 * Generates unique hardware identifiers for license binding.
 */
export class HardwareFingerprintService {
  private static readonly VERSION = '1.0.0';

  /**
   * Get hardware information
   */
  static getHardwareInfo(): HardwareInfo {
    const cpus = os.cpus();
    const machineId = this.getMachineId();
    const gpuInfo = this.getGPUInfo();

    return {
      cpuModel: cpus[0]?.model || 'Unknown',
      cpuCores: cpus.length,
      totalMemory: os.totalmem(),
      machineId,
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      gpuInfo,
    };
  }

  /**
   * Get machine ID (unique per system)
   */
  private static getMachineId(): string {
    const platform = os.platform();

    try {
      if (platform === 'win32') {
        // Windows: Get machine GUID
        const output = execSync('wmic csproduct get UUID', { encoding: 'utf-8' });
        const uuid = output.split('\n')[1]?.trim();
        return uuid || 'unknown';
      } else if (platform === 'darwin') {
        // macOS: Get hardware UUID
        const output = execSync(
          'ioreg -rd1 -c IOPlatformExpertDevice | grep -i "UUID"',
          { encoding: 'utf-8' }
        );
        const uuid = output.match(/"UUID"\s*=\s*"([^"]+)"/)?.[1];
        return uuid || 'unknown';
      } else {
        // Linux: Get machine ID
        try {
          const output = execSync('cat /etc/machine-id', { encoding: 'utf-8' });
          return output.trim();
        } catch {
          // Fallback to hostname hash
          return crypto
            .createHash('sha256')
            .update(os.hostname())
            .digest('hex')
            .substring(0, 32);
        }
      }
    } catch (error) {
      console.error('Error getting machine ID:', error);
      return 'unknown';
    }
  }

  /**
   * Get GPU information
   */
  private static getGPUInfo(): string | undefined {
    const platform = os.platform();

    try {
      if (platform === 'win32') {
        // Windows: Get GPU info via wmic
        const output = execSync('wmic path win32_videocontroller get name', {
          encoding: 'utf-8',
        });
        const gpuName = output.split('\n')[1]?.trim();
        return gpuName;
      } else if (platform === 'darwin') {
        // macOS: Get GPU info
        const output = execSync(
          'system_profiler SPDisplaysDataType | grep "Chipset Model"',
          { encoding: 'utf-8' }
        );
        return output.trim();
      } else {
        // Linux: Get GPU info via lspci
        const output = execSync('lspci | grep -i "VGA\\|3D"', {
          encoding: 'utf-8',
        });
        return output.split('\n')[0]?.trim();
      }
    } catch (error) {
      return undefined;
    }
  }

  /**
   * Generate hardware fingerprint
   */
  static generateFingerprint(): Fingerprint {
    const hardwareInfo = this.getHardwareInfo();

    // Create fingerprint from hardware info
    const fingerprintData = JSON.stringify({
      cpuModel: hardwareInfo.cpuModel,
      cpuCores: hardwareInfo.cpuCores,
      totalMemory: hardwareInfo.totalMemory,
      machineId: hardwareInfo.machineId,
      platform: hardwareInfo.platform,
      arch: hardwareInfo.arch,
    });

    const fingerprint = crypto
      .createHash('sha256')
      .update(fingerprintData)
      .digest('hex');

    const hardwareId = crypto
      .createHash('sha256')
      .update(hardwareInfo.machineId + hardwareInfo.hostname)
      .digest('hex')
      .substring(0, 16)
      .toUpperCase();

    return {
      hardwareId,
      fingerprint,
      timestamp: Date.now(),
      version: this.VERSION,
    };
  }

  /**
   * Verify fingerprint (check if hardware changed)
   */
  static verifyFingerprint(previousFingerprint: string): boolean {
    const currentFingerprint = this.generateFingerprint();
    return currentFingerprint.fingerprint === previousFingerprint;
  }

  /**
   * Get hardware ID (for license binding)
   */
  static getHardwareId(): string {
    const fingerprint = this.generateFingerprint();
    return fingerprint.hardwareId;
  }

  /**
   * Export hardware info as JSON
   */
  static exportHardwareInfo(): string {
    const info = this.getHardwareInfo();
    const fingerprint = this.generateFingerprint();

    return JSON.stringify(
      {
        hardware: info,
        fingerprint: fingerprint.fingerprint,
        hardwareId: fingerprint.hardwareId,
        timestamp: new Date().toISOString(),
      },
      null,
      2
    );
  }

  /**
   * Print hardware info
   */
  static printHardwareInfo(): void {
    const info = this.getHardwareInfo();
    const fingerprint = this.generateFingerprint();

    console.log('\n=== Hardware Information ===');
    console.log(`CPU Model: ${info.cpuModel}`);
    console.log(`CPU Cores: ${info.cpuCores}`);
    console.log(`Total Memory: ${(info.totalMemory / 1024 / 1024 / 1024).toFixed(2)}GB`);
    console.log(`Machine ID: ${info.machineId}`);
    console.log(`Hostname: ${info.hostname}`);
    console.log(`Platform: ${info.platform}`);
    console.log(`Architecture: ${info.arch}`);
    if (info.gpuInfo) {
      console.log(`GPU: ${info.gpuInfo}`);
    }
    console.log(`\nHardware ID: ${fingerprint.hardwareId}`);
    console.log(`Fingerprint: ${fingerprint.fingerprint}`);
    console.log(`Timestamp: ${new Date(fingerprint.timestamp).toISOString()}`);
  }
}

/**
 * Export functions
 */
export function getHardwareId(): string {
  return HardwareFingerprintService.getHardwareId();
}

export function generateFingerprint(): Fingerprint {
  return HardwareFingerprintService.generateFingerprint();
}

export function getHardwareInfo(): HardwareInfo {
  return HardwareFingerprintService.getHardwareInfo();
}

export function exportHardwareInfo(): string {
  return HardwareFingerprintService.exportHardwareInfo();
}

export function printHardwareInfo(): void {
  HardwareFingerprintService.printHardwareInfo();
}
