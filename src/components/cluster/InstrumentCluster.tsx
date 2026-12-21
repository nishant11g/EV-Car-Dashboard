/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - 7.9" Digital Instrument Cluster (1280x480 Auto-Scaled Stage)
 * Renders the user-selected Cockpit Theme (Lime Pulse, Horizon, Glass, Sprint, Rangoli)
 * in Dark or Light mode across all 3 Navigation Layouts (Standard, Nav split, Nav full).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  BmsData,
  ClusterNavLayout,
  CockpitClusterTheme,
  DriveMode,
  Gear,
  MotorTelemetry,
  TelltaleState,
  VehicleTripData,
} from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import { CockpitMetrics } from './CockpitSharedParts';
import {
  GlassTheme,
  HorizonTheme,
  LimePulseTheme,
  RangoliTheme,
  SprintTheme,
} from './CockpitThemes';

interface InstrumentClusterProps {
  telltales: TelltaleState;
  bms: BmsData;
  motorTelemetry: MotorTelemetry;
  vehicleTrip: VehicleTripData;
  gear: Gear;
  driveMode: DriveMode;
  isFlashing: boolean;
  cockpitClusterTheme?: CockpitClusterTheme;
  clusterNavLayout?: ClusterNavLayout;
  clusterMapsEnabled?: boolean;
}

function formatCockpitClock(date: Date): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes} ${ampm}`;
}

const THEME_STAGE_BG: Record<CockpitClusterTheme, { dark: string; light: string }> = {
  Main: { dark: '#0A0B0A', light: '#F4F6F1' },
  Horizon: { dark: '#000000', light: '#E9EDE4' },
  Glass: { dark: '#0B0E0A', light: '#E6EBE1' },
  Sprint: { dark: '#050605', light: '#F2F4EF' },
  Rangoli: { dark: '#090A08', light: '#F7F6F0' },
};

export const InstrumentCluster: React.FC<InstrumentClusterProps> = ({
  telltales,
  bms,
  motorTelemetry,
  vehicleTrip,
  gear,
  driveMode,
  isFlashing,
  cockpitClusterTheme = 'Main',
  clusterNavLayout,
  clusterMapsEnabled = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [stageLayout, setStageLayout] = useState<{
    stageW: number;
    stageH: number;
    s: number;
    left: number;
    top: number;
  }>({
    stageW: 1120,
    stageH: 656,
    s: 1,
    left: 0,
    top: 0,
  });

  const [clockText, setClockText] = useState<string>(() => formatCockpitClock(new Date()));

  useEffect(() => {
    const updateClock = () => setClockText(formatCockpitClock(new Date()));
    const interval = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const recalc = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;

      const ar = w / h;
      let stageW: number;
      let stageH: number;

      if (ar <= 1.85) {
        // 7.0" standard displays (1024x600 = 1.71, 800x480 = 1.67, 1280x720 = 1.78, 1280x800 = 1.60)
        stageW = 1120;
        stageH = Math.max(580, Math.min(700, Math.round(stageW / Math.max(1.5, ar))));
      } else if (ar <= 2.45) {
        // Wide 7" & desktop dual-display preview
        stageH = Math.round(620 - ((ar - 1.85) / 0.6) * 120);
        stageW = Math.round(stageH * ar);
      } else {
        // Ultrawide strip screens (e.g. 1280x480 = 2.67)
        stageH = 480;
        stageW = Math.max(1200, Math.min(1440, Math.round(stageH * ar)));
      }

      const s = Math.min(w / stageW, h / stageH);
      setStageLayout({
        stageW,
        stageH,
        s,
        left: (w - stageW * s) / 2,
        top: (h - stageH * s) / 2,
      });
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    window.addEventListener('resize', recalc);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recalc);
    };
  }, []);

  const resolvedLayout: ClusterNavLayout =
    clusterNavLayout ?? (clusterMapsEnabled ? 'Nav split' : 'Standard');

  const speed = Math.round(motorTelemetry.speedKmh);
  const batt = Math.max(0, Math.min(100, Math.round(bms.soc)));
  const soh = Math.max(0, Math.min(100, Math.round(bms.soh)));
  const modeFactor = driveMode === 'SPORT' ? 1.18 : driveMode === 'NORMAL' ? 1.0 : 0.88;
  const power =
    gear === 'D' || gear === 'R'
      ? Math.min(100, Math.max(0, Math.round((8 + speed * 0.55) * modeFactor)))
      : 0;
  const currentRounded = Math.round(bms.packCurrent);
  const packAmps =
    currentRounded === 0
      ? '0'
      : currentRounded > 0
      ? `−${currentRounded}`
      : `+${Math.abs(currentRounded)}`;

  const metrics: CockpitMetrics = {
    dark: isDark,
    speed,
    batt,
    soh,
    gear,
    power,
    range: Math.max(0, Math.round(vehicleTrip.estimatedRangeKm)),
    avgWhKm: Math.round(motorTelemetry.energyConsumptionWhKm),
    tripKm: vehicleTrip.tripKm.toFixed(1),
    odoKm: Math.round(vehicleTrip.odometerKm).toLocaleString(),
    packTempC: Math.round(bms.batteryTempC),
    packVoltage: Math.round(bms.packVoltage),
    packAmps,
    kwhLeft: ((bms.soc / 100) * (bms.batteryBInstalled ? 14 : 7)).toFixed(1),
    tempFrac: Math.max(0.15, Math.min(0.95, (motorTelemetry.motorTempC - 15) / 85)),
    ambientTempC: Math.round(vehicleTrip.ambientTempC),
    clockText,
    telltales,
    isFlashing,
    layout: resolvedLayout,
    stageW: stageLayout.stageW,
    stageH: stageLayout.stageH,
  };

  const renderTheme = () => {
    switch (cockpitClusterTheme) {
      case 'Horizon':
        return <HorizonTheme metrics={metrics} />;
      case 'Glass':
        return <GlassTheme metrics={metrics} />;
      case 'Sprint':
        return <SprintTheme metrics={metrics} />;
      case 'Rangoli':
        return <RangoliTheme metrics={metrics} />;
      case 'Main':
      default:
        return <LimePulseTheme metrics={metrics} />;
    }
  };

  const stageBg = (THEME_STAGE_BG[cockpitClusterTheme] ?? THEME_STAGE_BG.Main)[
    isDark ? 'dark' : 'light'
  ];

  return (
    <div
      ref={containerRef}
      style={{ backgroundColor: stageBg }}
      className="relative w-full h-full overflow-hidden select-none"
    >
      <div
        style={{
          position: 'absolute',
          width: stageLayout.stageW,
          height: stageLayout.stageH,
          left: stageLayout.left,
          top: stageLayout.top,
          transformOrigin: '0 0',
          transform: `scale(${stageLayout.s})`,
        }}
      >
        {renderTheme()}
      </div>
    </div>
  );
};
