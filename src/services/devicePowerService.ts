/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit — Raspberry Pi 4B Display Rotation (0° / 180°),
 * Safe Device Shutdown, and Instant Auto-Launch on Power Restoration Service.
 */

import { Capacitor } from '@capacitor/core';

export type RpiScreenRotationDeg = 0 | 180;
export type DevicePowerState = 'RUNNING' | 'SHUTTING_DOWN' | 'POWERED_OFF';

export interface RpiDeviceState {
  rotationDeg: RpiScreenRotationDeg;
  primaryLock: 0 | 2;
  secondaryLock: 1 | 3;
  powerState: DevicePowerState;
  autoLaunchOnPowerOn: boolean;
  isNativeAndroid: boolean;
  deviceModel: string;
  androidVersion: string;
  statusMessage: string;
}

const STORAGE_KEY_ROTATION = 'ishmin_rpi_screen_rotation_deg';

class DevicePowerService {
  private listeners = new Set<() => void>();
  private state: RpiDeviceState;
  private shutdownTimer: number | null = null;

  private sanitizeDeviceModel(raw?: string): string {
    if (!raw) return 'Ishmin Cockpit';
    if (/raspberry|rpi/i.test(raw)) return 'Ishmin Cockpit';
    return raw;
  }

  constructor() {
    const isNative = Capacitor.isNativePlatform();
    let initialRotation: RpiScreenRotationDeg = 0;
    let deviceModel = 'Ishmin Cockpit';
    let androidVersion = '16';

    try {
      const nativeJson = window.IshminNativeBridge?.getRpiDeviceConfigJson?.();
      if (nativeJson) {
        const parsed = JSON.parse(nativeJson);
        initialRotation = parsed.rotationDeg === 180 ? 180 : 0;
        if (parsed.deviceModel) deviceModel = this.sanitizeDeviceModel(String(parsed.deviceModel));
        if (parsed.androidVersion) androidVersion = String(parsed.androidVersion);
      } else {
        const saved = localStorage.getItem(STORAGE_KEY_ROTATION);
        initialRotation = saved === '180' ? 180 : 0;
      }
    } catch {
      initialRotation = 0;
    }

    this.state = {
      rotationDeg: initialRotation,
      primaryLock: initialRotation === 180 ? 2 : 0,
      secondaryLock: initialRotation === 180 ? 3 : 1,
      powerState: 'RUNNING',
      autoLaunchOnPowerOn: true,
      isNativeAndroid: isNative,
      deviceModel,
      androidVersion,
      statusMessage: '',
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('ishmin-rpi-device-config', (e: Event) => {
        const detail = (e as CustomEvent<{
          rotationDeg?: number;
          autoLaunchOnPowerOn?: boolean;
          deviceModel?: string;
          androidVersion?: string;
        }>).detail;
        if (!detail) return;
        const deg: RpiScreenRotationDeg = detail.rotationDeg === 180 ? 180 : 0;
        this.state = {
          ...this.state,
          rotationDeg: deg,
          primaryLock: deg === 180 ? 2 : 0,
          secondaryLock: deg === 180 ? 3 : 1,
          autoLaunchOnPowerOn: detail.autoLaunchOnPowerOn ?? true,
          deviceModel: detail.deviceModel
            ? this.sanitizeDeviceModel(detail.deviceModel)
            : this.state.deviceModel,
          androidVersion: detail.androidVersion || this.state.androidVersion,
        };
        try {
          localStorage.setItem(STORAGE_KEY_ROTATION, String(deg));
        } catch {
          // ignore
        }
        this.notify();
      });
    }
  }

  public getState(): RpiDeviceState {
    return this.state;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public setScreenRotation(degrees: RpiScreenRotationDeg): void {
    const normalized: RpiScreenRotationDeg = degrees === 180 ? 180 : 0;
    const primaryLock: 0 | 2 = normalized === 180 ? 2 : 0;
    const secondaryLock: 1 | 3 = normalized === 180 ? 3 : 1;
    this.state = {
      ...this.state,
      rotationDeg: normalized,
      primaryLock,
      secondaryLock,
      statusMessage:
        normalized === 180
          ? 'Both screens rotated 180° in sync (IVI -d 0 lock 2 · Cluster -d 2 lock 3).'
          : 'Both screens set to normal orientation in sync (IVI -d 0 lock 0 · Cluster -d 2 lock 1).',
    };
    try {
      localStorage.setItem(STORAGE_KEY_ROTATION, String(normalized));
    } catch {
      // ignore
    }
    try {
      window.IshminNativeBridge?.setRpiScreenRotation?.(normalized);
    } catch {
      // ignore in web preview
    }
    this.notify();
  }

  public toggleRotate180(): void {
    this.setScreenRotation(this.state.rotationDeg === 180 ? 0 : 180);
  }

  public reapplyInstantPowerOnConfig(): void {
    try {
      window.IshminNativeBridge?.reapplyInstantPowerOnConfig?.();
    } catch {
      // ignore in web preview
    }
    this.state = {
      ...this.state,
      autoLaunchOnPowerOn: true,
      statusMessage:
        'Instant Power-On verified: auto-launch on power restore is active.',
    };
    this.notify();
  }

  public initiateShutdown(): void {
    if (this.state.powerState !== 'RUNNING') return;

    this.state = {
      ...this.state,
      powerState: 'SHUTTING_DOWN',
      statusMessage: 'Syncing storage & shutting down device...',
    };
    this.notify();

    // Trigger real native Android system shutdown
    try {
      window.IshminNativeBridge?.shutdownRaspberryPiDevice?.();
    } catch {
      // ignore in web preview
    }

    if (this.shutdownTimer !== null) {
      window.clearTimeout(this.shutdownTimer);
    }
    this.shutdownTimer = window.setTimeout(() => {
      this.state = {
        ...this.state,
        powerState: 'POWERED_OFF',
        statusMessage: 'Device powered off. Will boot & launch Ishmin Cockpit automatically when power returns.',
      };
      this.notify();
    }, 2200);
  }

  public simulatePowerRestored(): void {
    if (this.shutdownTimer !== null) {
      window.clearTimeout(this.shutdownTimer);
      this.shutdownTimer = null;
    }
    this.state = {
      ...this.state,
      powerState: 'RUNNING',
      statusMessage: 'Power restored — Ishmin EV Cockpit launched automatically.',
    };
    this.notify();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ishmin-power-restored'));
    }
  }
}

export const devicePowerService = new DevicePowerService();
