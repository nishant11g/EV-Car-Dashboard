/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Battery Swap & Range Extension Cloud SaaS Service
 *  - Manages nearby swap stations, inventory filtering (Battery A, Battery B, Empty Docks),
 *    differential billing formula, local gate token generation, and 3-minute audio chime.
 */

import { SwapFlowMode, SwapStation } from '../types/telemetry';

export const SWAP_RATE_INR_PER_PERCENT = 2.5;
export const RANGE_EXTENSION_FEE_INR = 500;
export const MIN_WALLET_FOR_SWAP_INR = 250;

export const SWAP_STATIONS_CATALOG: SwapStation[] = [
  {
    id: 'ISH-STN-BLR-01',
    name: 'Ishmin Hub · Indiranagar 100ft Rd',
    area: 'Indiranagar, Bengaluru',
    distanceKm: 2.4,
    travelTimeMin: 7,
    availableBatteryA: 6,
    availableBatteryB: 4,
    emptyStorageDocks: 5,
    batteryVoltageV: 72.8,
    batterySocPercent: 98,
    supportsRangeExtension: true,
    mapX: 34,
    mapY: 32,
    nextTurnHint: 'Turn right onto 100 Feet Rd · 450 m',
  },
  {
    id: 'ISH-STN-BLR-02',
    name: 'Ishmin Express · Koramangala 4th Block',
    area: 'Koramangala, Bengaluru',
    distanceKm: 4.1,
    travelTimeMin: 12,
    availableBatteryA: 4,
    availableBatteryB: 0,
    emptyStorageDocks: 3,
    batteryVoltageV: 72.6,
    batterySocPercent: 96,
    supportsRangeExtension: false,
    mapX: 66,
    mapY: 64,
    nextTurnHint: 'Continue on Inner Ring Rd · 1.2 km',
  },
  {
    id: 'ISH-STN-BLR-03',
    name: 'Ishmin SuperBay · Outer Ring Tech Park',
    area: 'Bellandur ORR, Bengaluru',
    distanceKm: 5.8,
    travelTimeMin: 16,
    availableBatteryA: 9,
    availableBatteryB: 6,
    emptyStorageDocks: 7,
    batteryVoltageV: 72.9,
    batterySocPercent: 99,
    supportsRangeExtension: true,
    mapX: 79,
    mapY: 34,
    nextTurnHint: 'Merge onto Outer Ring Rd East · 800 m',
  },
  {
    id: 'ISH-STN-BLR-04',
    name: 'Ishmin Point · MG Road Metro Bay',
    area: 'MG Road, Bengaluru',
    distanceKm: 1.9,
    travelTimeMin: 6,
    availableBatteryA: 0,
    availableBatteryB: 0,
    emptyStorageDocks: 4,
    batteryVoltageV: 72.1,
    batterySocPercent: 0,
    supportsRangeExtension: true,
    mapX: 24,
    mapY: 66,
    nextTurnHint: 'Head west on MG Road · 600 m',
  },
  {
    id: 'ISH-STN-BLR-05',
    name: 'Ishmin Dock · HSR Sector 2 Plaza',
    area: 'HSR Layout, Bengaluru',
    distanceKm: 4.9,
    travelTimeMin: 14,
    availableBatteryA: 5,
    availableBatteryB: 3,
    emptyStorageDocks: 0,
    batteryVoltageV: 72.7,
    batterySocPercent: 97,
    supportsRangeExtension: true,
    mapX: 54,
    mapY: 80,
    nextTurnHint: 'Take 27th Main Rd south · 900 m',
  },
];

export function getRequiredWalletThreshold(mode: SwapFlowMode): number {
  switch (mode) {
    case 'UNINSTALL_B_ONLY':
      return 0; // ₹0 fee; bypasses wallet top-up check
    case 'RANGE_EXT_ONLY':
      return RANGE_EXTENSION_FEE_INR;
    case 'RANGE_EXT_COMBINED':
      return RANGE_EXTENSION_FEE_INR + MIN_WALLET_FOR_SWAP_INR;
    case 'SWAP_A':
    case 'SWAP_B':
    case 'UNINSTALL_B_COMBINED':
    default:
      return MIN_WALLET_FOR_SWAP_INR;
  }
}

export function getFilteredStationsForMode(mode: SwapFlowMode): SwapStation[] {
  if (mode === 'RANGE_EXT_ONLY' || mode === 'RANGE_EXT_COMBINED') {
    // Filter to Range Extension-Ready Stations (including 0-pack stations so Zero-Pack fallback can be demonstrated)
    return SWAP_STATIONS_CATALOG.filter((s) => s.supportsRangeExtension);
  }
  return SWAP_STATIONS_CATALOG;
}

export function checkStationAvailability(
  station: SwapStation,
  mode: SwapFlowMode
): { available: boolean; fallbackMessage: string } {
  switch (mode) {
    case 'SWAP_A':
      if (station.availableBatteryA <= 0) {
        return {
          available: false,
          fallbackMessage: 'No charged batteries currently available at this station',
        };
      }
      return { available: true, fallbackMessage: '' };

    case 'SWAP_B':
      if (station.availableBatteryB <= 0) {
        return {
          available: false,
          fallbackMessage: 'No charged batteries currently available at this station',
        };
      }
      return { available: true, fallbackMessage: '' };

    case 'RANGE_EXT_ONLY':
      if (station.availableBatteryB <= 0) {
        return {
          available: false,
          fallbackMessage: 'No charged batteries currently available at this station',
        };
      }
      return { available: true, fallbackMessage: '' };

    case 'RANGE_EXT_COMBINED':
      if (station.availableBatteryB <= 0 || station.availableBatteryA <= 0) {
        return {
          available: false,
          fallbackMessage:
            station.availableBatteryB <= 0 && station.availableBatteryA <= 0
              ? 'No charged batteries currently available at this station'
              : station.availableBatteryB <= 0
              ? 'No charged Battery B packs currently available at this station'
              : 'No charged Primary Battery A packs currently available at this station',
        };
      }
      return { available: true, fallbackMessage: '' };

    case 'UNINSTALL_B_ONLY':
      if (station.emptyStorageDocks <= 0) {
        return {
          available: false,
          fallbackMessage: 'No empty docks available at this station to store Battery B',
        };
      }
      return { available: true, fallbackMessage: '' };

    case 'UNINSTALL_B_COMBINED':
      if (station.emptyStorageDocks <= 0) {
        return {
          available: false,
          fallbackMessage: 'No empty docks available at this station to store Battery B',
        };
      }
      if (station.availableBatteryA <= 0) {
        return {
          available: false,
          fallbackMessage: 'No charged batteries currently available at this station',
        };
      }
      return { available: true, fallbackMessage: '' };
  }
}

export function computeDifferentialBilling(oldSoc: number, newSoc: number): {
  billablePercent: number;
  amountInr: number;
} {
  const billablePercent = Math.max(0, Math.round(newSoc - oldSoc));
  const amountInr = Math.round(billablePercent * SWAP_RATE_INR_PER_PERCENT);
  return { billablePercent, amountInr };
}

export function playBookingWarningChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 660, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  } catch {
    // AudioContext may require prior user interaction; ignore safely
  }
}

export function formatCountdownMmSs(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function addDaysFormatted(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}
