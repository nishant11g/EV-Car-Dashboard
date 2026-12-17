/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - 8.9-inch Digital Instrument Cluster
 * Unified Single Android Board Architecture (VCU CAN Input -> Android Host -> Display 0 IVI & Display 1 Cluster):
 *  - Dark / Light theme strictly controlled by the Dark Mode button on the IVI
 *  - Top: Outside °C | << | Double-size OEM Telltales | >> | Clock
 *  - Left Dial: Speedometer with digital [ km/h ] readout + ODO + TRIP below
 *  - Center: Range | Car Silhouette by default (switches to Navigation Maps ONLY when enabled from IVI) | Seatbelt+Beep & Door Open All
 *  - Right Dial: Power % (top), Gear D/P/R/N (center), Charge % (bottom) + Drive Mode
 */

import React, { useEffect, useState } from 'react';
import {
  TelltaleState,
  BmsData,
  MotorTelemetry,
  VehicleTripData,
  Gear,
  DriveMode
} from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import { Navigation, Volume2 } from 'lucide-react';

interface InstrumentClusterProps {
  telltales: TelltaleState;
  bms: BmsData;
  motorTelemetry: MotorTelemetry;
  vehicleTrip: VehicleTripData;
  gear: Gear;
  driveMode: DriveMode;
  isFlashing: boolean;
  clusterMapsEnabled?: boolean;
  scaleMode?: 'compact' | 'ultrawide';
}

/* ---------------- Transparent Car Silhouette Processor (Light & Dark Adaptive) ---------------- */
function useTransparentSilhouette(src: string) {
  const [variants, setVariants] = useState<{ dark: string | null; light: string | null }>({
    dark: null,
    light: null,
  });

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return;

        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = w;
        baseCanvas.height = h;
        const baseCtx = baseCanvas.getContext('2d');
        if (!baseCtx) return;
        baseCtx.drawImage(img, 0, 0, w, h);

        const srcData = baseCtx.getImageData(0, 0, w, h);
        const pixels = srcData.data;

        const darkCanvas = document.createElement('canvas');
        darkCanvas.width = w;
        darkCanvas.height = h;
        const darkCtx = darkCanvas.getContext('2d');

        const lightCanvas = document.createElement('canvas');
        lightCanvas.width = w;
        lightCanvas.height = h;
        const lightCtx = lightCanvas.getContext('2d');

        if (!darkCtx || !lightCtx) return;

        const darkImg = darkCtx.createImageData(w, h);
        const lightImg = lightCtx.createImageData(w, h);
        const dd = darkImg.data;
        const ld = lightImg.data;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            // Erase bottom-right corner mark cleanly
            if (x > w * 0.87 && y > h * 0.80) {
              dd[idx + 3] = 0;
              ld[idx + 3] = 0;
              continue;
            }

            const r = pixels[idx];
            const g = pixels[idx + 1];
            const b = pixels[idx + 2];
            const peak = Math.max(r, g, b);

            if (peak <= 12) {
              dd[idx + 3] = 0;
              ld[idx + 3] = 0;
              continue;
            }

            const norm = Math.min(1, (peak - 12) / 140);
            const alpha = Math.round(Math.pow(norm, 0.82) * 255);
            const unpremul = 255 / peak;

            // Dark mode: pure luminous neon green lines floating transparently over dark canvas
            dd[idx] = Math.min(255, Math.round(r * unpremul));
            dd[idx + 1] = Math.min(255, Math.round(g * unpremul));
            dd[idx + 2] = Math.min(255, Math.round(b * unpremul));
            dd[idx + 3] = alpha;

            // Light mode: crisp deep emerald-teal automotive contour floating over Silver-Ice canvas
            const isTireDetail = g < r * 1.15 && peak < 90;
            if (isTireDetail) {
              ld[idx] = 51;
              ld[idx + 1] = 65;
              ld[idx + 2] = 85;
            } else {
              ld[idx] = Math.round(4 + norm * 8);
              ld[idx + 1] = Math.round(98 + norm * 52);
              ld[idx + 2] = Math.round(78 + norm * 42);
            }
            ld[idx + 3] = alpha;
          }
        }

        darkCtx.putImageData(darkImg, 0, 0);
        lightCtx.putImageData(lightImg, 0, 0);

        // Find tight non-transparent bounding box so empty margins don't shrink the car
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const alpha = dd[(y * w + x) * 4 + 3];
            if (alpha > 8) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        const cropW = maxX > minX ? maxX - minX + 1 : w;
        const cropH = maxY > minY ? maxY - minY + 1 : h;
        const sx = maxX > minX ? minX : 0;
        const sy = maxY > minY ? minY : 0;

        const outDark = document.createElement('canvas');
        outDark.width = cropW;
        outDark.height = cropH;
        outDark.getContext('2d')?.drawImage(darkCanvas, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

        const outLight = document.createElement('canvas');
        outLight.width = cropW;
        outLight.height = cropH;
        outLight.getContext('2d')?.drawImage(lightCanvas, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

        if (!cancelled) {
          setVariants({
            dark: outDark.toDataURL('image/png'),
            light: outLight.toDataURL('image/png'),
          });
        }
      } catch {
        // fallback gracefully if canvas extraction unavailable
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return variants;
}

/* ---------------- Upmarket Double-Size OEM Telltale SVG Icons ---------------- */

const TurnChevronIcon: React.FC<{ direction: 'left' | 'right'; active: boolean; isLight: boolean }> = ({
  direction,
  active,
  isLight,
}) => (
  <svg
    viewBox="0 0 40 32"
    className={`w-9 h-8 transition-all duration-150 ${
      direction === 'right' ? 'rotate-180' : ''
    } ${
      active
        ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.95)] scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    <path
      d="M17 6L7 16L17 26"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M31 6L21 16L31 26"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.82"
    />
  </svg>
);

const HighBeamOemIcon: React.FC<{ active: boolean; isLight: boolean }> = ({ active, isLight }) => (
  <svg
    viewBox="0 0 36 32"
    className={`w-8 h-8 transition-all duration-200 ${
      active
        ? 'text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.95)] scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    {/* Headlamp housing */}
    <path
      d="M19 7C25.5 7 30 11 30 16C30 21 25.5 25 19 25C16.5 25 15.5 21 15.5 16C15.5 11 16.5 7 19 7Z"
      stroke="currentColor"
      strokeWidth="2.4"
      fill={active ? 'currentColor' : 'none'}
      fillOpacity={active ? 0.18 : 0}
    />
    {/* 5 Parallel High-Beam Rays */}
    <path d="M4 9H12.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M4 12.5H12" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M4 16H12" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M4 19.5H12" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M4 23H12.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
  </svg>
);

const AbsOemIcon: React.FC<{ active: boolean; isLight: boolean }> = ({ active, isLight }) => (
  <svg
    viewBox="0 0 38 34"
    className={`w-9 h-8 transition-all duration-200 ${
      active
        ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)] scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    <circle cx="19" cy="17" r="10.5" stroke="currentColor" strokeWidth="2.2" />
    <path d="M5.5 10C3.8 14.2 3.8 19.8 5.5 24" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M32.5 10C34.2 14.2 34.2 19.8 32.5 24" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <text
      x="19"
      y="20.2"
      textAnchor="middle"
      fill="currentColor"
      fontSize="8.2"
      fontWeight="800"
      fontFamily="Orbitron, sans-serif"
      letterSpacing="0.4"
    >
      ABS
    </text>
  </svg>
);

const ParkBrakeOemIcon: React.FC<{ active: boolean; isLight: boolean }> = ({ active, isLight }) => (
  <svg
    viewBox="0 0 38 34"
    className={`w-9 h-8 transition-all duration-200 ${
      active
        ? 'text-rose-500 drop-shadow-[0_0_10px_rgba(244,63,94,0.95)] scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    <circle cx="19" cy="17" r="10.5" stroke="currentColor" strokeWidth="2.2" />
    <path d="M5.5 10C3.8 14.2 3.8 19.8 5.5 24" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M32.5 10C34.2 14.2 34.2 19.8 32.5 24" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    <text
      x="19"
      y="21"
      textAnchor="middle"
      fill="currentColor"
      fontSize="12"
      fontWeight="800"
      fontFamily="Orbitron, sans-serif"
    >
      P
    </text>
  </svg>
);

const HvBatteryFaultOemIcon: React.FC<{ active: boolean; isLight: boolean }> = ({ active, isLight }) => (
  <svg
    viewBox="0 0 36 32"
    className={`w-8 h-8 transition-all duration-200 ${
      active
        ? 'text-rose-500 drop-shadow-[0_0_12px_rgba(244,63,94,0.95)] animate-pulse scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    <rect x="4" y="8" width="28" height="18" rx="3" stroke="currentColor" strokeWidth="2.2" />
    <path d="M9 5.5H13M23 5.5H27" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M20 11L15 17.5H19L16.5 23L22 16H18L20 11Z"
      fill="currentColor"
    />
  </svg>
);

const SeatbeltOemIcon: React.FC<{ active: boolean; flashing: boolean; isLight: boolean; className?: string }> = ({
  active,
  flashing,
  isLight,
  className = 'w-8 h-8',
}) => (
  <svg
    viewBox="0 0 34 34"
    className={`${className} transition-all duration-150 ${
      active
        ? flashing
          ? 'text-rose-500 drop-shadow-[0_0_10px_rgba(244,63,94,0.95)] scale-105'
          : 'text-rose-600/75'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    {/* Occupant head */}
    <circle cx="17" cy="7.5" r="3.4" stroke="currentColor" strokeWidth="2.2" />
    {/* Torso */}
    <path
      d="M10.5 26L11.5 16.5C11.8 14 14 12.5 17 12.5C20 12.5 22.2 14 22.5 16.5L23.5 26"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Diagonal 3-point belt */}
    <path
      d="M9 12.5L24.5 25.5"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

const AirbagOemIcon: React.FC<{ active: boolean; isLight: boolean }> = ({ active, isLight }) => (
  <svg
    viewBox="0 0 34 34"
    className={`w-8 h-8 transition-all duration-200 ${
      active
        ? 'text-rose-500 drop-shadow-[0_0_10px_rgba(244,63,94,0.95)] scale-105'
        : isLight
        ? 'text-slate-300'
        : 'text-slate-700/70'
    }`}
    fill="none"
  >
    <circle cx="22.5" cy="9" r="3" stroke="currentColor" strokeWidth="2.1" />
    <path d="M18 26L21.5 14.5L25.5 26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11" cy="14" r="5.5" stroke="currentColor" strokeWidth="2.2" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.2 : 0} />
  </svg>
);

const DoorChassisOemIcon: React.FC<{ anyOpen: boolean; isLight: boolean }> = ({ anyOpen, isLight }) => (
  <svg
    viewBox="0 0 32 32"
    className={`w-6 h-6 transition-all ${
      anyOpen
        ? 'text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.85)]'
        : isLight
        ? 'text-slate-500'
        : 'text-slate-400'
    }`}
    fill="none"
  >
    <rect x="10" y="5" width="12" height="22" rx="4" stroke="currentColor" strokeWidth="2" />
    <path d="M12 11H20M12 20H20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    {/* Open door wings */}
    <path
      d={anyOpen ? 'M10 12L4.5 16.5M22 12L27.5 16.5' : 'M10 13V19M22 13V19'}
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const InstrumentCluster: React.FC<InstrumentClusterProps> = ({
  telltales,
  bms,
  motorTelemetry,
  vehicleTrip,
  gear,
  driveMode,
  isFlashing,
  clusterMapsEnabled = false,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const transparentCar = useTransparentSilhouette('/assets/aistudio/silhouette_1bcad163.png');
  const carImgSrc = isLight
    ? transparentCar.light || '/assets/aistudio/silhouette_1bcad163.png'
    : transparentCar.dark || '/assets/aistudio/silhouette_1bcad163.png';

  const maxSpeed = 180;
  const speedRatio = Math.min(1, Math.max(0, motorTelemetry.speedKmh / maxSpeed));
  const powerKw = motorTelemetry.speedKmh > 0 ? bms.packPowerKw : 0;
  const powerPercent = Math.min(100, Math.max(0, Math.round((Math.abs(powerKw) / 15) * 100)));
  const needleAngle = -135 + speedRatio * 270;

  const anyDoorOpen =
    telltales.doorAjar ||
    telltales.bonnetAjar ||
    vehicleTrip.doorStates.driver ||
    vehicleTrip.doorStates.passenger ||
    vehicleTrip.doorStates.bonnet ||
    vehicleTrip.doorStates.trunk;

  const bezelCardStyle = isLight
    ? 'bg-white/90 border-slate-300 text-slate-800 shadow-xs'
    : 'bg-[#08101f] border-slate-800/80 text-white';

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none font-sans border transition-colors duration-300 ${
        isLight
          ? 'bg-gradient-to-b from-[#edf3f9] via-[#f7fafe] to-[#e3ebf5] text-slate-900 border-slate-300'
          : 'bg-[#03060c] text-white border-slate-900'
      }`}
    >
      {/* Subtle Ambient Glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className={`absolute top-1/2 left-[18%] -translate-y-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-[95px] ${
            isLight ? 'bg-sky-400/18' : 'bg-blue-600/12'
          }`}
        />
        <div
          className={`absolute top-1/2 right-[18%] -translate-y-1/2 translate-x-1/2 w-80 h-80 rounded-full blur-[95px] ${
            isLight ? 'bg-cyan-400/18' : 'bg-cyan-600/12'
          }`}
        />
      </div>

      {/* ================= TOP STRIP: Outside °C | << | Double-Size OEM Telltales | >> | Clock ================= */}
      <div className="relative z-20 flex items-center justify-between px-5 pt-2.5 pb-1">
        {/* Top-Left: Outside Temp */}
        <div className={`flex items-baseline gap-1.5 px-3 py-1.5 rounded-xl border ${bezelCardStyle}`}>
          <span
            className={`font-gauge text-sm font-bold tabular-nums ${
              isLight ? 'text-sky-600' : 'text-cyan-300'
            }`}
          >
            {vehicleTrip.ambientTempC}°C
          </span>
          <span className="text-[10px] font-gauge tracking-wider text-slate-400">
            OUTSIDE
          </span>
        </div>

        {/* Top-Center: Double-Size Upmarket Regulatory Telltales */}
        <div
          className={`flex items-center gap-3.5 px-5 py-1.5 rounded-2xl border backdrop-blur-md transition-colors ${
            isLight
              ? 'bg-white/85 border-slate-300/90 shadow-sm'
              : 'bg-[#070d1a]/92 border-slate-800/80 shadow-[0_6px_24px_rgba(0,0,0,0.45)]'
          }`}
        >
          {/* Left Turn << */}
          <div title="Left Indicator">
            <TurnChevronIcon
              direction="left"
              active={telltales.leftIndicator && isFlashing}
              isLight={isLight}
            />
          </div>

          {/* READY */}
          <div
            className={`h-8 px-3 rounded-xl border flex items-center gap-1.5 font-gauge text-xs font-bold tracking-widest transition-all ${
              telltales.ready
                ? isLight
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                  : 'bg-emerald-950/50 border-emerald-500/60 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                : isLight
                ? 'border-slate-200 text-slate-300'
                : 'border-slate-800/80 text-slate-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                telltales.ready ? 'bg-emerald-400 animate-pulse' : 'bg-current opacity-40'
              }`}
            />
            <span>READY</span>
          </div>

          {/* High Beam (Double Size OEM SVG) */}
          <div title="High Beam">
            <HighBeamOemIcon active={telltales.highBeam} isLight={isLight} />
          </div>

          {/* ABS (Double Size OEM SVG) */}
          <div title="ABS System">
            <AbsOemIcon active={telltales.absFault} isLight={isLight} />
          </div>

          {/* Park Brake (P) (Double Size OEM SVG) */}
          <div title="Electronic Parking Brake">
            <ParkBrakeOemIcon active={telltales.parkingBrake} isLight={isLight} />
          </div>

          {/* HV Battery Fault (Double Size OEM SVG) */}
          <div title="High Voltage Fault">
            <HvBatteryFaultOemIcon active={telltales.hvFault} isLight={isLight} />
          </div>

          {/* Seatbelt Occupant (Double Size OEM SVG) */}
          <div title="Seatbelt Reminder">
            <SeatbeltOemIcon
              active={telltales.seatbeltReminder}
              flashing={isFlashing}
              isLight={isLight}
            />
          </div>

          {/* Airbag SRS (Double Size OEM SVG) */}
          <div title="Airbag SRS">
            <AirbagOemIcon active={telltales.airbagFault} isLight={isLight} />
          </div>

          {/* Right Turn >> */}
          <div title="Right Indicator">
            <TurnChevronIcon
              direction="right"
              active={telltales.rightIndicator && isFlashing}
              isLight={isLight}
            />
          </div>
        </div>

        {/* Top-Right: Clock */}
        <div
          className={`font-mono-telemetry text-xs tabular-nums px-3 py-1.5 rounded-xl border ${bezelCardStyle}`}
        >
          10:45 AM
        </div>
      </div>

      {/* ================= MAIN 8.9" CLUSTER BODY: LEFT DIAL | CENTER | RIGHT DIAL ================= */}
      <div className="relative z-10 flex-1 grid grid-cols-12 items-center px-6 pb-2.5 min-h-0">
        {/* ---------- LEFT DIAL: SPEEDOMETER + [ KM ] BOX + TRIP ---------- */}
        <div className="col-span-4 flex flex-col items-center justify-center relative h-full">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full border ${
                isLight
                  ? 'border-sky-500/40 shadow-[0_8px_28px_rgba(14,165,233,0.18)]'
                  : 'border-cyan-500/30 shadow-[0_0_30px_rgba(6,182,212,0.22)]'
              }`}
            />
            <div
              className={`absolute inset-2 rounded-full border bg-gradient-to-b ${
                isLight
                  ? 'border-slate-300 from-white via-[#f3f8fe] to-[#e4ecf7]'
                  : 'border-blue-500/20 from-[#061226]/85 to-[#020713]/95'
              }`}
            />

            <svg viewBox="0 0 260 260" className="absolute inset-0 w-full h-full">
              <defs>
                <linearGradient id="clusterSpeedGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="60%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>

              <circle
                cx="130"
                cy="130"
                r="105"
                fill="none"
                stroke={isLight ? '#cbd5e1' : '#0f172a'}
                strokeWidth="7"
                strokeDasharray="495"
                strokeDashoffset="124"
                transform="rotate(135 130 130)"
                strokeLinecap="round"
              />

              <circle
                cx="130"
                cy="130"
                r="105"
                fill="none"
                stroke="url(#clusterSpeedGrad)"
                strokeWidth="7"
                strokeDasharray="495"
                strokeDashoffset={495 - speedRatio * 370}
                transform="rotate(135 130 130)"
                strokeLinecap="round"
              />

              {Array.from({ length: 13 }).map((_, i) => {
                const angle = -135 + i * (270 / 12);
                const rad = (angle * Math.PI) / 180;
                const x1 = 130 + 112 * Math.cos(rad);
                const y1 = 130 + 112 * Math.sin(rad);
                const x2 = 130 + 122 * Math.cos(rad);
                const y2 = 130 + 122 * Math.sin(rad);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={
                      i % 2 === 0
                        ? isLight
                          ? '#0284c7'
                          : '#38bdf8'
                        : isLight
                        ? '#94a3b8'
                        : '#334155'
                    }
                    strokeWidth={i % 2 === 0 ? '2' : '1'}
                    opacity="0.85"
                  />
                );
              })}

              {/* Speed Needle */}
              <g transform={`rotate(${needleAngle} 130 130)`}>
                <line
                  x1="130"
                  y1="130"
                  x2="44"
                  y2="130"
                  stroke={isLight ? '#0284c7' : '#38bdf8'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="44" cy="130" r="3.5" fill={isLight ? '#0ea5e9' : '#e0f2fe'} />
              </g>
            </svg>

            {/* Digital [ ] km Box inside Speedometer */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`px-4 py-1.5 rounded-lg border shadow-inner flex items-baseline gap-1.5 ${
                  isLight
                    ? 'bg-white/95 border-sky-400/60'
                    : 'bg-[#040a16]/95 border-cyan-500/40'
                }`}
              >
                <span
                  className={`font-gauge text-4xl font-bold tabular-nums ${
                    isLight ? 'text-slate-900' : 'text-white glow-cyan'
                  }`}
                >
                  {Math.round(motorTelemetry.speedKmh)}
                </span>
                <span
                  className={`text-[11px] font-gauge font-bold ${
                    isLight ? 'text-sky-600' : 'text-cyan-400'
                  }`}
                >
                  km/h
                </span>
              </div>
              <div
                className={`mt-2 font-mono-telemetry text-[11px] tabular-nums px-2.5 py-0.5 rounded border ${
                  isLight
                    ? 'text-slate-600 bg-slate-100/90 border-slate-300'
                    : 'text-slate-400 bg-black/50 border-slate-800'
                }`}
              >
                {String(Math.round(vehicleTrip.odometerKm)).padStart(6, '0')}{' '}
                <span className="text-[9px]">km</span>
              </div>
            </div>
          </div>

          {/* TRIP Box Bottom-Left */}
          <div className={`mt-1 flex items-center gap-2 px-3.5 py-1 rounded-lg border ${bezelCardStyle}`}>
            <span className="text-[10px] font-gauge font-bold tracking-wider text-slate-400">TRIP</span>
            <span className="font-mono-telemetry text-xs font-bold tabular-nums">
              {vehicleTrip.tripKm.toFixed(1)} km
            </span>
          </div>
        </div>

        {/* ---------- CENTER ZONE: RANGE | TRANSPARENT CAR SILHOUETTE + NAVIGATION OVERLAY ON TOP | SEATBELT+BEEP & DOOR OPEN ---------- */}
        <div className="col-span-4 flex flex-col items-center justify-between h-full py-1 px-2 min-h-0">
          {/* Top Center: Range */}
          <div className="w-full max-w-[270px] flex flex-col items-center">
            <div className="flex items-baseline justify-between w-full mb-1">
              <span className="text-xs font-gauge font-bold tracking-wider text-slate-400 uppercase">
                Range
              </span>
              <span
                className={`font-gauge text-2xl font-bold tabular-nums ${
                  isLight ? 'text-slate-900' : 'text-white glow-cyan'
                }`}
              >
                {vehicleTrip.estimatedRangeKm}{' '}
                <span className={`text-xs ${isLight ? 'text-sky-600' : 'text-cyan-400'}`}>km</span>
              </span>
            </div>
            <div
              className={`w-full h-2 rounded-full overflow-hidden border ${
                isLight ? 'bg-slate-200 border-slate-300' : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div
                className="h-full bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(5, bms.soc))}%` }}
              />
            </div>
          </div>

          {/* Middle Center below Range: Double-Size Transparent Car Silhouette + Navigation pushed ON TOP when enabled */}
          <div className="w-full max-w-[440px] flex-1 my-0.5 relative flex items-center justify-center min-h-0">
            {/* Base Transparent EV Silhouette (blends directly into Dark or Light cluster background) */}
            <div className="relative w-full h-full flex flex-col items-center justify-center pointer-events-none">
              <img
                src={carImgSrc}
                alt="EV Vehicle Silhouette"
                className={`w-full flex-1 min-h-0 max-h-60 object-contain select-none transition-all duration-300 ${
                  transparentCar.dark
                    ? ''
                    : 'mix-blend-screen scale-125'
                } ${
                  clusterMapsEnabled
                    ? 'opacity-30 scale-95'
                    : isLight
                    ? 'opacity-100 scale-105 drop-shadow-[0_4px_12px_rgba(5,150,105,0.24)]'
                    : 'opacity-100 scale-105 drop-shadow-[0_0_18px_rgba(34,197,94,0.38)]'
                }`}
              />
              {!clusterMapsEnabled && (
                <div className="flex items-center gap-2.5 text-[10px] font-mono-telemetry mt-0.5 shrink-0">
                  <span className={`font-bold tracking-wider ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                    {driveMode}
                  </span>
                  <span className="opacity-35">·</span>
                  <span className={`tabular-nums ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    {bms.packPowerKw.toFixed(1)} kW
                  </span>
                </div>
              )}
            </div>

            {/* Layered Navigation Overlay ON TOP of the Car Image (toggled from IVI dotted button) */}
            {clusterMapsEnabled && (
              <div
                className={`absolute inset-0 z-10 rounded-2xl overflow-hidden border backdrop-blur-md transition-all duration-200 ${
                  isLight
                    ? 'border-sky-400/70 bg-white/80 shadow-md'
                    : 'border-cyan-500/45 bg-[#040b18]/80 shadow-[0_0_24px_rgba(6,182,212,0.22)]'
                }`}
              >
                <svg viewBox="0 0 280 140" className="w-full h-full">
                  <path
                    d="M10 25 L270 35 M20 75 L260 70 M15 120 L275 110 M70 5 L80 135 M145 5 L140 135 M220 5 L230 135"
                    stroke={isLight ? '#94a3b8' : '#1e293b'}
                    strokeOpacity={isLight ? 0.55 : 0.9}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <path
                    d="M140 132 L140 70 L215 48"
                    stroke={isLight ? '#0284c7' : '#06b6d4'}
                    strokeWidth="4.5"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="140" cy="82" r="6" fill={isLight ? '#0ea5e9' : '#38bdf8'} />
                </svg>

                <div
                  className={`absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                    isLight
                      ? 'bg-white/95 border-sky-300 text-slate-900'
                      : 'bg-black/80 border-cyan-500/40 text-white'
                  }`}
                >
                  <Navigation className="w-3 h-3 text-sky-500 rotate-45" />
                  <span className="text-[11px] font-gauge font-bold tabular-nums">
                    500m · Turn Left
                  </span>
                </div>
                <div
                  className={`absolute bottom-1.5 right-2 px-2 py-0.5 rounded text-[10px] font-mono-telemetry border ${
                    isLight
                      ? 'bg-white/95 border-slate-300 text-sky-700'
                      : 'bg-black/80 text-cyan-300 border-slate-800'
                  }`}
                >
                  2.5 km
                </div>
              </div>
            )}
          </div>

          {/* Bottom Center: Seatbelt + Beep Buzzer & Door Open All */}
          <div className="flex items-center justify-center gap-3 w-full">
            {/* Seatbelt + Beep Buzzer */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl border transition-all ${
                telltales.seatbeltReminder
                  ? isFlashing
                    ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                    : 'bg-rose-950/55 border-rose-700 text-rose-300'
                  : bezelCardStyle
              }`}
              title="Seatbelt + 85dB Hardware Beep Buzzer"
            >
              <SeatbeltOemIcon
                active={telltales.seatbeltReminder}
                flashing={isFlashing}
                isLight={isLight}
                className="w-6 h-6"
              />
              <span className="text-[10px] font-gauge font-bold">SEATBELT</span>
              <Volume2
                className={`w-4 h-4 ${
                  telltales.seatbeltReminder ? 'animate-pulse text-amber-400' : 'opacity-40'
                }`}
              />
              <span className="text-[9px] font-mono-telemetry">
                {telltales.seatbeltReminder ? 'BEEP' : 'OK'}
              </span>
            </div>

            {/* Door Open All */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl border transition-all ${
                anyDoorOpen
                  ? 'bg-amber-950/85 border-amber-500 text-amber-200'
                  : bezelCardStyle
              }`}
              title="Door Open All Monitor"
            >
              <DoorChassisOemIcon anyOpen={anyDoorOpen} isLight={isLight} />
              <span className="text-[10px] font-gauge font-bold">
                {anyDoorOpen ? 'DOOR OPEN' : 'DOORS OK'}
              </span>
            </div>
          </div>
        </div>

        {/* ---------- RIGHT DIAL: POWER % (TOP) | GEAR D (CENTER) | CHARGE % (BOTTOM) ---------- */}
        <div className="col-span-4 flex flex-col items-center justify-center relative h-full">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full border ${
                isLight
                  ? 'border-sky-500/40 shadow-[0_8px_28px_rgba(14,165,233,0.18)]'
                  : 'border-cyan-500/30 shadow-[0_0_30px_rgba(6,182,212,0.22)]'
              }`}
            />
            <div
              className={`absolute inset-2 rounded-full border bg-gradient-to-b ${
                isLight
                  ? 'border-slate-300 from-white via-[#f3f8fe] to-[#e4ecf7]'
                  : 'border-blue-500/20 from-[#061226]/85 to-[#020713]/95'
              }`}
            />

            <svg viewBox="0 0 260 260" className="absolute inset-0 w-full h-full">
              <circle
                cx="130"
                cy="130"
                r="105"
                fill="none"
                stroke={isLight ? '#cbd5e1' : '#0f172a'}
                strokeWidth="7"
                strokeDasharray="495"
                strokeDashoffset="124"
                transform="rotate(135 130 130)"
                strokeLinecap="round"
              />
              <circle
                cx="130"
                cy="130"
                r="105"
                fill="none"
                stroke={telltales.regenBraking ? '#10b981' : isLight ? '#0284c7' : '#06b6d4'}
                strokeWidth="7"
                strokeDasharray="495"
                strokeDashoffset={495 - (powerPercent / 100) * 370}
                transform="rotate(135 130 130)"
                strokeLinecap="round"
              />
            </svg>

            {/* Inside Right Dial: Power % | D Gear | Charge % */}
            <div className="relative z-10 flex flex-col items-center justify-center text-center gap-1">
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-gauge text-slate-400 tracking-wider uppercase">
                  Power
                </span>
                <span
                  className={`font-gauge text-xl font-bold tabular-nums ${
                    telltales.regenBraking
                      ? 'text-emerald-500'
                      : isLight
                      ? 'text-sky-600'
                      : 'text-cyan-300'
                  }`}
                >
                  {powerPercent}%
                </span>
              </div>

              <div
                className={`my-0.5 px-4 py-0.5 rounded-lg border ${
                  isLight
                    ? 'bg-white border-sky-400/50 shadow-inner'
                    : 'bg-[#050d1e] border-cyan-500/30'
                }`}
              >
                <span
                  className={`font-gauge text-3xl font-bold ${
                    gear === 'D'
                      ? isLight
                        ? 'text-slate-900'
                        : 'text-white'
                      : gear === 'R'
                      ? 'text-amber-500'
                      : isLight
                      ? 'text-slate-600'
                      : 'text-slate-300'
                  }`}
                >
                  {gear}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <span className="text-[10px] font-gauge text-slate-400 tracking-wider uppercase">
                  Charge
                </span>
                <span className="font-gauge text-base font-bold tabular-nums text-emerald-500">
                  {bms.soc.toFixed(0)}%
                </span>
              </div>
            </div>
          </div>

          <div className={`mt-1 flex items-center gap-2 px-3.5 py-1 rounded-lg border ${bezelCardStyle}`}>
            <span className="text-[10px] font-gauge font-bold tracking-wider text-slate-400">MODE</span>
            <span className={`font-gauge text-xs font-bold ${isLight ? 'text-sky-600' : 'text-cyan-300'}`}>
              {driveMode}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
