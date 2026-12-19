/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Shared 1280x480 Cluster Subcomponents
 * Exact port of TellTales, BatteryInfo, NavMap, and NavFull for all 5 themes.
 */

import React from 'react';
import { ClusterNavLayout, Gear, TelltaleState } from '../../types/telemetry';

export interface CockpitMetrics {
  dark: boolean;
  speed: number;
  batt: number;
  soh: number;
  gear: Gear;
  power: number;
  range: number;
  avgWhKm: number;
  tripKm: string;
  odoKm: string;
  packTempC: number;
  packVoltage: number;
  packAmps: string;
  kwhLeft: string;
  tempFrac: number;
  ambientTempC: number;
  clockText: string;
  telltales: TelltaleState;
  isFlashing: boolean;
  layout: ClusterNavLayout;
  stageW: number;
  stageH: number;
}

const NAV_MAP_BLOCKS: ReadonlyArray<{ x: number; y: number; w: number; h: number }> = (() => {
  const blocks: { x: number; y: number; w: number; h: number }[] = [];
  const seeds: ReadonlyArray<[number, number]> = [
    [20, 40],
    [360, 20],
    [690, 20],
    [990, 100],
    [20, 230],
    [360, 230],
    [690, 230],
    [1000, 220],
  ];
  seeds.forEach(([x, y], i) => {
    blocks.push({ x, y, w: 260 - (i % 3) * 30, h: 40 + (i % 2) * 14 });
    blocks.push({ x: x + 10, y: y + 66, w: 120, h: 30 });
  });
  return blocks;
})();

export const TellTalesBar: React.FC<{
  metrics: CockpitMetrics;
  font: string;
  fontStyle?: 'normal' | 'italic';
}> = ({ metrics, font, fontStyle = 'normal' }) => {
  const { dark, telltales, gear, batt, isFlashing, clockText, ambientTempC, stageW, stageH } = metrics;
  const isCompactW = stageW < 1180;
  const isTall = stageH >= 540;
  const iconSz = isCompactW ? 32 : 36;
  const arrowSz = isCompactW ? 36 : 40;
  const sideGap = isCompactW ? 9 : 14;
  const c = dark
    ? {
        text: '#F3F6EF',
        muted: '#A2AC9C',
        off: '#30362D',
        green: '#2BD96B',
        blue: '#3D8BFF',
        amber: '#FFB020',
        red: '#FF5A47',
      }
    : {
        text: '#0E110C',
        muted: '#525C4C',
        off: '#CCD3C4',
        green: '#13883E',
        blue: '#1F5FD6',
        amber: '#B86E00',
        red: '#C92A1A',
      };

  const on = (lit: boolean, col: string) => (lit ? col : c.off);

  const cLeft = on(telltales.leftIndicator && isFlashing, c.green);
  const cRight = on(telltales.rightIndicator && isFlashing, c.green);
  const cLow = on(telltales.lowBeam || telltales.highBeam, c.green);
  const cHigh = on(telltales.highBeam, c.blue);
  const cPark = on(telltales.positionLamps, c.green);
  const cFog = on(telltales.fogLamps, c.green);
  const cBelt = on(telltales.seatbeltReminder, c.red);
  const cBrake = on(telltales.parkingBrake || gear === 'P', c.red);
  const cAirbag = on(telltales.airbagFault, c.red);
  const cAbs = on(telltales.absFault, c.amber);
  const cBatt = on(telltales.auxBatteryFault, c.red);
  const cSoc = on(telltales.lowSoc || batt < 20, c.amber);
  const cWarn = on(telltales.hvFault || telltales.turtleMode, c.amber);
  const cReady = on(telltales.ready, c.green);

  return (
    <div
      style={{
        width: '100%',
        height: isTall ? 56 : 48,
        display: 'flex',
        alignItems: 'center',
        gap: isCompactW ? 8 : 12,
        fontFamily: font,
        color: c.text,
        background: 'transparent',
        flexShrink: 0,
      }}
    >
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: sideGap, minWidth: 0 }}>
        <svg width={arrowSz} height={arrowSz} viewBox="0 0 24 24" role="img" aria-label="Left indicator">
          <path d="M10 3L1 12l9 9v-5.5h13v-7H10z" fill={cLeft} />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cLow}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="Low beam"
        >
          <path d="M13 5c4.5 0 8 3 8 7s-3.5 7-8 7c-1.5 0-2.2-3-2.2-7S11.5 5 13 5z" />
          <path d="M8 7L2 9.5M8 11.5L2 14M8 16L2 18.5" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cHigh}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="High beam"
        >
          <path d="M13 5c4.5 0 8 3 8 7s-3.5 7-8 7c-1.5 0-2.2-3-2.2-7S11.5 5 13 5z" fill={cHigh} />
          <path d="M8 7H2M8 10.3H2M8 13.6H2M8 17H2" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cPark}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="Parking lights"
        >
          <path d="M9.5 7.5a4.5 4.5 0 0 0 0 9z" />
          <path d="M14.5 7.5a4.5 4.5 0 0 1 0 9z" />
          <path d="M5 8L2 6.5M4.5 12h-3M5 16l-3 1.5M19 8l3-1.5M19.5 12h3M19 16l3 1.5" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cFog}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="Front fog lamps"
        >
          <path d="M14 5c4.2 0 7 3 7 7s-2.8 7-7 7c-1.4 0-2-3-2-7s.6-7 2-7z" />
          <path d="M10 8H3M10 12H3M10 16H3" />
          <path d="M7 4c-1.6 2.6 1.6 5.4 0 8s1.6 5.4 0 8" />
        </svg>
        <svg
          width={iconSz - 2}
          height={iconSz - 2}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cBelt}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="img"
          aria-label="Seatbelt"
        >
          <circle cx="12" cy="4" r="2.2" />
          <path d="M8 21v-6l-1-5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2l-1 5v6" />
          <path d="M9 8l7 9" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cBrake}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="Parking brake"
        >
          <circle cx="12" cy="12" r="7" />
          <path d="M3.5 6a10 10 0 0 0 0 12M20.5 6a10 10 0 0 1 0 12" />
          <text
            x="12"
            y="15.6"
            textAnchor="middle"
            fontSize="10"
            fontWeight="800"
            fill={cBrake}
            stroke="none"
            fontFamily="Inter, sans-serif"
          >
            P
          </text>
        </svg>
      </div>

      <div
        style={{
          flex: 'none',
          display: 'flex',
          alignItems: 'baseline',
          gap: isCompactW ? 14 : 22,
          fontSize: isCompactW ? 26 : 30,
          fontWeight: 700,
          fontStyle,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span>{clockText}</span>
        <span style={{ color: c.muted }}>{ambientTempC}°C</span>
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: sideGap,
          minWidth: 0,
        }}
      >
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cAirbag}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="img"
          aria-label="Airbag"
        >
          <circle cx="7" cy="4.5" r="2.2" />
          <path d="M6 9v6l4 1 2 5" />
          <circle cx="16.5" cy="10" r="4.5" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cAbs}
          strokeWidth="2"
          strokeLinecap="round"
          role="img"
          aria-label="ABS"
        >
          <circle cx="12" cy="12" r="7" />
          <path d="M3.5 6a10 10 0 0 0 0 12M20.5 6a10 10 0 0 1 0 12" />
          <text
            x="12"
            y="14.4"
            textAnchor="middle"
            fontSize="6.6"
            fontWeight="800"
            fill={cAbs}
            stroke="none"
            fontFamily="Inter, sans-serif"
          >
            ABS
          </text>
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cBatt}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="img"
          aria-label="Battery fault"
        >
          <path d="M3 7h18v12H3z" />
          <path d="M6 4.5h3M15 4.5h3M5.5 13h4M14.5 13h4M16.5 11v4" />
        </svg>
        <svg
          width={iconSz + 2}
          height={iconSz}
          viewBox="0 0 26 24"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="img"
          aria-label="Low state of charge"
        >
          <rect x="2" y="7" width="19" height="10" rx="2" stroke={cSoc} />
          <path d="M23.5 10.5v3" stroke={cSoc} />
          <rect x="4.5" y="9.5" width="3.5" height="5" fill={cSoc} stroke="none" />
        </svg>
        <svg
          width={iconSz}
          height={iconSz}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cWarn}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="img"
          aria-label="EV system warning"
        >
          <path d="M12 3L22.5 20.5h-21z" />
          <path d="M12 9.5v5M12 17.6v.1" />
        </svg>
        <div
          style={{
            padding: isCompactW ? '2px 8px' : '2px 10px',
            borderRadius: 8,
            border: `2px solid ${cReady}`,
            color: cReady,
            fontSize: isCompactW ? 16 : 18,
            fontWeight: 800,
            letterSpacing: 1,
            fontFamily: 'Inter, sans-serif',
            lineHeight: 1.2,
          }}
        >
          READY
        </div>
        <svg width={arrowSz} height={arrowSz} viewBox="0 0 24 24" role="img" aria-label="Right indicator">
          <path d="M14 3l9 9-9 9v-5.5H1v-7h13z" fill={cRight} />
        </svg>
      </div>
    </div>
  );
};

export const BatteryInfoPanel: React.FC<{
  metrics: CockpitMetrics;
  font: string;
  fontStyle?: 'normal' | 'italic';
  pad?: string;
  boxH?: number | string;
}> = ({ metrics, font, fontStyle = 'normal', pad = '18px 20px', boxH = '100%' }) => {
  const { dark, batt, soh, packTempC, packVoltage, packAmps, kwhLeft, stageW, stageH } = metrics;
  const isCompactW = stageW < 1180;
  const isTall = stageH >= 540;
  const c = dark
    ? {
        text: '#F3F6EF',
        muted: '#A2AC9C',
        tile: 'rgba(255,255,255,0.07)',
        off: '#30362D',
        fill: '#B8F23C',
        onFill: '#0A0B0A',
        warn: '#FF5A47',
      }
    : {
        text: '#0E110C',
        muted: '#525C4C',
        tile: 'rgba(0,0,0,0.05)',
        off: '#D5DBCD',
        fill: '#A6E62E',
        onFill: '#0E110C',
        warn: '#C92A1A',
      };

  const low = batt < 20;
  const lit = Math.round(batt / 10);

  return (
    <div
      style={{
        width: '100%',
        height: boxH,
        boxSizing: 'border-box',
        padding: pad,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: isTall ? 14 : 10,
        fontFamily: font,
        color: c.text,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: isTall ? 22 : 20, fontWeight: 700, color: c.muted, fontStyle }}>Battery info</div>
        <div
          style={{
            padding: '4px 12px',
            borderRadius: 999,
            background: low ? c.warn : c.fill,
            color: low ? '#FFFFFF' : c.onFill,
            fontSize: 15,
            fontWeight: 800,
          }}
        >
          {low ? 'Low · charge soon' : 'Healthy'}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.muted }}>SoC · charge</div>
          <div
            style={{
              fontSize: isCompactW ? 60 : 68,
              fontWeight: 800,
              lineHeight: 1.02,
              fontStyle,
              color: low ? c.warn : c.text,
            }}
          >
            {batt}
            <span style={{ fontSize: isCompactW ? 24 : 28 }}>%</span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.muted }}>SoH · health</div>
          <div style={{ fontSize: isCompactW ? 60 : 68, fontWeight: 800, lineHeight: 1.02, fontStyle }}>
            {soh}
            <span style={{ fontSize: isCompactW ? 24 : 28 }}>%</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, height: isTall ? 20 : 14 }}>
        {Array.from({ length: 10 }, (_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 4,
              background: i < lit ? (low ? c.warn : c.fill) : c.off,
            }}
          />
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
        <div style={{ borderRadius: 12, background: c.tile, padding: isTall ? '10px 8px' : '8px 10px' }}>
          <div style={{ fontSize: isCompactW ? 12 : 14, fontWeight: 600, color: c.muted }}>Pack °C</div>
          <div style={{ fontSize: isCompactW ? 24 : 28, fontWeight: 800, lineHeight: 1.15 }}>{packTempC}</div>
        </div>
        <div style={{ borderRadius: 12, background: c.tile, padding: isTall ? '10px 8px' : '8px 10px' }}>
          <div style={{ fontSize: isCompactW ? 12 : 14, fontWeight: 600, color: c.muted }}>Volts</div>
          <div style={{ fontSize: isCompactW ? 24 : 28, fontWeight: 800, lineHeight: 1.15 }}>{packVoltage}</div>
        </div>
        <div style={{ borderRadius: 12, background: c.tile, padding: isTall ? '10px 8px' : '8px 10px' }}>
          <div style={{ fontSize: isCompactW ? 12 : 14, fontWeight: 600, color: c.muted }}>Amps</div>
          <div style={{ fontSize: isCompactW ? 24 : 28, fontWeight: 800, lineHeight: 1.15 }}>{packAmps}</div>
        </div>
        <div style={{ borderRadius: 12, background: c.tile, padding: isTall ? '10px 8px' : '8px 10px' }}>
          <div style={{ fontSize: isCompactW ? 12 : 14, fontWeight: 600, color: c.muted }}>kWh left</div>
          <div style={{ fontSize: isCompactW ? 24 : 28, fontWeight: 800, lineHeight: 1.15 }}>{kwhLeft}</div>
        </div>
      </div>
    </div>
  );
};

export const NavMapPanel: React.FC<{
  dark: boolean;
  boxH?: number | string;
  radius?: string;
  font?: string;
  fontStyle?: 'normal' | 'italic';
  ovTop?: number;
  ovX?: number;
  slTop?: number;
  slRight?: number;
}> = ({
  dark,
  boxH = '100%',
  radius = '22px',
  font = 'Inter, sans-serif',
  fontStyle = 'normal',
  ovTop = 12,
  ovX = 12,
  slTop = 12,
  slRight = 12,
}) => {
  const c = dark
    ? {
        land: '#121510',
        block: '#191D16',
        road: '#262C22',
        casing: '#0B0D09',
        major: '#3A4234',
        park: '#15261A',
        water: '#0F2236',
        label: '#A2AC9C',
        parkLabel: '#7FB98A',
        waterLabel: '#6F9CC7',
        route: '#B8F23C',
        routeCase: '#0A0B0A',
        puck: '#FFFFFF',
        card: '#161915',
        text: '#F3F6EF',
        muted: '#A2AC9C',
        fill: '#B8F23C',
        onFill: '#0A0B0A',
        accent: '#B8F23C',
      }
    : {
        land: '#EEF1EA',
        block: '#E2E7DB',
        road: '#FFFFFF',
        casing: '#D2D9CA',
        major: '#FFFFFF',
        park: '#CFE8C4',
        water: '#B7D7F0',
        label: '#4E584A',
        parkLabel: '#3B7A2E',
        waterLabel: '#2D6A9F',
        route: '#7CC40F',
        routeCase: '#2E5200',
        puck: '#0E110C',
        card: '#FFFFFF',
        text: '#0E110C',
        muted: '#525C4C',
        fill: '#A6E62E',
        onFill: '#0E110C',
        accent: '#3F7600',
      };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: boxH,
        overflow: 'hidden',
        borderRadius: radius,
        background: c.land,
        fontFamily: font,
        color: c.text,
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1240 420"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0 }}
      >
        <path
          d="M0 300 C180 270 300 330 430 300 S700 250 760 280 S980 360 1240 330 V420 H0 Z"
          fill={c.water}
        />
        <rect x="470" y="40" width="120" height="90" rx="10" fill={c.park} />
        <rect x="860" y="230" width="150" height="60" rx="10" fill={c.park} />
        <rect x="120" y="70" width="150" height="80" rx="8" fill={c.park} />
        {NAV_MAP_BLOCKS.map((b, idx) => (
          <rect key={idx} x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill={c.block} />
        ))}
        <path
          d="M0 150 H1240 M330 0 V420 M960 0 V420 M0 30 L1240 90"
          fill="none"
          stroke={c.road}
          strokeWidth="10"
        />
        <path
          d="M180 0 L240 420 M780 0 L840 420 M470 150 V420 M1110 0 V420 M0 250 H330 M960 120 H1240 M330 110 H640"
          fill="none"
          stroke={c.road}
          strokeWidth="6"
        />
        <path d="M0 200 H1240 M640 0 V420" fill="none" stroke={c.casing} strokeWidth="26" />
        <path d="M0 200 H1240 M640 0 V420" fill="none" stroke={c.major} strokeWidth="20" />
        <path
          d="M640 430 V200 H1240"
          fill="none"
          stroke={c.routeCase}
          strokeWidth="22"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M640 430 V200 H1240"
          fill="none"
          stroke={c.route}
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="640" cy="330" r="30" fill={c.route} opacity="0.22" />
        <path
          d="M640 306 L660 352 L640 341 L620 352 Z"
          fill={c.puck}
          stroke={c.route}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <text x="1080" y="176" fontSize="17" fontWeight="700" fill={c.label} fontFamily="Inter, sans-serif">
          DND Flyway
        </text>
        <text
          x="680"
          y="62"
          fontSize="16"
          fontWeight="700"
          fill={c.label}
          fontFamily="Inter, sans-serif"
          transform="rotate(90 680 62)"
        >
          Noida Link Rd
        </text>
        <text x="485" y="92" fontSize="15" fontWeight="600" fill={c.parkLabel} fontFamily="Inter, sans-serif">
          Sector 18 Park
        </text>
        <text
          x="150"
          y="350"
          fontSize="16"
          fontWeight="700"
          fill={c.waterLabel}
          fontFamily="Inter, sans-serif"
          fontStyle="italic"
        >
          Yamuna
        </text>
      </svg>

      {/* Top-Left Turn Instruction Card */}
      <div
        style={{
          position: 'absolute',
          left: ovX,
          top: ovTop,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 18px 10px 10px',
          borderRadius: 16,
          background: c.card,
          boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 14,
            background: c.fill,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.onFill}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 21V11a3 3 0 0 1 3-3h10" />
            <path d="M15 4l4 4-4 4" />
          </svg>
        </div>
        <div>
          <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1, fontStyle }}>300 m</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: c.muted, marginTop: 4 }}>
            Right onto DND Flyway
          </div>
        </div>
      </div>

      {/* Top-Right Speed Limit Badge */}
      <div
        style={{
          position: 'absolute',
          right: slRight,
          top: slTop,
          width: 58,
          height: 58,
          borderRadius: '50%',
          background: '#FFFFFF',
          border: '6px solid #D62C1A',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Inter, sans-serif',
          fontSize: 22,
          fontWeight: 800,
          color: '#111111',
        }}
      >
        60
      </div>

      {/* Bottom-Left ETA Card */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          bottom: 12,
          display: 'flex',
          alignItems: 'baseline',
          gap: 12,
          padding: '8px 16px',
          borderRadius: 14,
          background: c.card,
          boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
        }}
      >
        <span style={{ fontSize: 26, fontWeight: 800, color: c.accent, fontStyle }}>4:52 PM</span>
        <span style={{ fontSize: 18, fontWeight: 700, color: c.muted }}>22 min · 12.4 km</span>
      </div>
    </div>
  );
};

export const NavFullPanel: React.FC<{
  metrics: CockpitMetrics;
  radius: string;
  font: string;
  fontStyle?: 'normal' | 'italic';
}> = ({ metrics, radius, font, fontStyle = 'normal' }) => {
  const { dark, gear, speed, batt, soh, power, range, kwhLeft, stageW, stageH } = metrics;
  const isCompactW = stageW < 1180;
  const isTall = stageH >= 540;
  const c = dark
    ? {
        text: '#F3F6EF',
        muted: '#A2AC9C',
        bar: '#161915',
        barEdge: '1px solid #262B23',
        divider: '#2C3228',
        off: '#262B23',
        fill: '#B8F23C',
        onFill: '#0A0B0A',
        accent: '#B8F23C',
        warn: '#FF5A47',
      }
    : {
        text: '#0E110C',
        muted: '#525C4C',
        bar: '#FFFFFF',
        barEdge: '1px solid #DCE2D4',
        divider: '#DCE2D4',
        off: '#E6EBE0',
        fill: '#A6E62E',
        onFill: '#0E110C',
        accent: '#3F7600',
        warn: '#C92A1A',
      };

  const low = batt < 20;
  const socW = Math.max(1, Math.round((18 * batt) / 100));
  const socCol = low ? c.warn : c.fill;
  const socText = low ? c.warn : c.text;
  const gearList: Gear[] = ['P', 'N', 'D', 'R'];

  return (
    <div
      style={{
        width: '100%',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 8,
        fontFamily: font,
        color: c.text,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
        <NavMapPanel dark={dark} boxH="100%" radius={radius} font={font} fontStyle={fontStyle} />
      </div>

      <div
        style={{
          height: isTall ? 100 : 86,
          flexShrink: 0,
          boxSizing: 'border-box',
          padding: isCompactW ? '0 14px' : '0 22px',
          borderRadius: radius,
          background: c.bar,
          border: c.barEdge,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.muted}
            strokeWidth="2.2"
            strokeLinecap="round"
            role="img"
            aria-label="Speed"
          >
            <path d="M3.5 17a9 9 0 1 1 17 0" />
            <path d="M12 14l4.5-5" />
            <circle cx="12" cy="14.5" r="1.4" fill={c.muted} />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 800, lineHeight: 1, fontStyle }}>{speed}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>km/h</span>
        </div>

        <div style={{ width: 2, height: 46, background: c.divider }} />

        <div style={{ display: 'flex', gap: 4 }}>
          {gearList.map((g) => (
            <div
              key={g}
              style={{
                width: 38,
                height: 46,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 26,
                fontWeight: 800,
                fontStyle,
                background: g === gear ? c.fill : c.off,
                color: g === gear ? c.onFill : c.muted,
              }}
            >
              {g}
            </div>
          ))}
        </div>

        <div style={{ width: 2, height: 46, background: c.divider }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg width="32" height="32" viewBox="0 0 24 24" role="img" aria-label="Battery power">
            <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill={c.accent} />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 800, fontStyle }}>{power}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>%</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg
            width="40"
            height="32"
            viewBox="0 0 30 24"
            fill="none"
            stroke={c.text}
            strokeWidth="2"
            role="img"
            aria-label="State of charge"
          >
            <rect x="2" y="6" width="23" height="12" rx="2.5" />
            <path d="M27.5 10v4" strokeLinecap="round" />
            <rect x="4.5" y="8.5" width={socW} height="7" rx="1" fill={socCol} stroke="none" />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 800, fontStyle, color: socText }}>{batt}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>%</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg
            width="34"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="State of health"
          >
            <path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z" />
            <path d="M7.5 12.5h2.5l1.2-2.5 1.8 4.5 1.2-2h2.3" />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 800, fontStyle }}>{soh}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>%</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.text}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="Range"
          >
            <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" />
            <circle cx="12" cy="10" r="2.2" />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 800, fontStyle }}>{range}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>km</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke={c.text}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="Battery charge"
          >
            <path d="M9 2v5M15 2v5" />
            <path d="M6 7h12v4a6 6 0 0 1-12 0z" />
            <path d="M12 17v5" />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 800, fontStyle }}>{kwhLeft}</span>
          <span style={{ fontSize: 17, fontWeight: 700, color: c.muted }}>kWh</span>
        </div>
      </div>
    </div>
  );
};
