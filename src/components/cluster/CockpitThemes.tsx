/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - All 5 Cockpit Display Themes (1280x480 Fixed Stage)
 *  1. Lime Pulse (Main)
 *  2. Horizon
 *  3. Glass
 *  4. Sprint
 *  5. Rangoli
 * Each theme supports Dark & Light modes and 3 Navigation Layouts:
 *  - Standard (Base)
 *  - Nav split (Split Overview)
 *  - Nav full (Full Extended View)
 */

import React from 'react';
import { Gear } from '../../types/telemetry';
import {
  BatteryInfoPanel,
  CockpitMetrics,
  NavFullPanel,
  NavMapPanel,
  TellTalesBar,
} from './CockpitSharedParts';

const GEARS: Gear[] = ['P', 'N', 'D', 'R'];

const ScaledDialBox: React.FC<{
  baseSize: number;
  targetSize: number;
  children: React.ReactNode;
}> = ({ baseSize, targetSize, children }) => {
  const scale = targetSize / baseSize;
  return (
    <div style={{ position: 'relative', width: targetSize, height: targetSize, flex: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: baseSize,
          height: baseSize,
          transformOrigin: '0 0',
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

/* ============================================================================
 * 1. LIME PULSE (Main)
 * ============================================================================ */
export const LimePulseTheme: React.FC<{ metrics: CockpitMetrics }> = ({ metrics }) => {
  const { dark, speed, batt, soh, gear, power, range, avgWhKm, tripKm, odoKm, tempFrac, layout, stageW, stageH } =
    metrics;
  const isTall = stageH >= 540;
  const padX = stageW < 1180 ? 16 : 24;
  const padY = isTall ? 12 : 10;
  const gap = stageW < 1180 ? 12 : 16;
  const innerW = stageW - padX * 2;
  const mainH = stageH - padY * 2 - (isTall ? 56 : 48) - (isTall ? 10 : 6);
  const centerW = stageW < 1180 ? Math.round(innerW * 0.305) : 400;
  const dialSize = Math.min(Math.floor((innerW - centerW - gap * 2) / 2), mainH, 420);
  const t = dark
    ? {
        bg: '#0A0B0A',
        panel: '#161915',
        text: '#F3F6EF',
        muted: '#A2AC9C',
        track: '#262B23',
        off: '#3B4237',
        accent: '#B8F23C',
        fill: '#B8F23C',
        onFill: '#0A0B0A',
        warn: '#FF5A47',
      }
    : {
        bg: '#F4F6F1',
        panel: '#FFFFFF',
        text: '#0E110C',
        muted: '#525C4C',
        track: '#DDE3D6',
        off: '#B5BEAC',
        accent: '#467F00',
        fill: '#A6E62E',
        onFill: '#0E110C',
        warn: '#C92A1A',
      };

  const isStd = layout === 'Standard';
  const isSplit = layout === 'Nav split';
  const isFull = layout === 'Nav full';
  const f = Math.max(0, Math.min(1, batt / 100));
  const low = batt < 20;
  const battCol = low ? t.warn : t.accent;
  const battLen = (867.1 * f).toFixed(1);
  const tempLen = (867.1 * tempFrac).toFixed(1);
  const powerLen = ((603.2 * power) / 100).toFixed(1);

  const buildTicks = (frac: number, col: string) =>
    Array.from({ length: 31 }, (_, i) => {
      const a = ((135 + 9 * i) * Math.PI) / 180;
      const major = i % 5 === 0;
      const r1 = major ? 146 : 154;
      const r2 = 164;
      return {
        x1: (200 + r1 * Math.cos(a)).toFixed(1),
        y1: (200 + r1 * Math.sin(a)).toFixed(1),
        x2: (200 + r2 * Math.cos(a)).toFixed(1),
        y2: (200 + r2 * Math.sin(a)).toFixed(1),
        w: major ? 4 : 2,
        c: frac > 0 && i / 30 <= frac ? col : t.off,
      };
    });

  const battTicks = buildTicks(f, battCol);
  const tempTicks = buildTicks(tempFrac, t.accent);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: `${padY}px ${padX}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 6,
        background: t.bg,
        color: t.text,
        fontFamily: 'Inter, system-ui, sans-serif',
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <TellTalesBar metrics={metrics} font="'Space Grotesk', Inter, sans-serif" />

      {!isFull && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap }}>
          {/* Left Dial */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={400} targetSize={dialSize}>
            <svg
              width="400"
              height="400"
              viewBox="0 0 400 400"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              <circle
                cx="200"
                cy="200"
                r="184"
                fill="none"
                stroke={t.track}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray="867.1 2000"
                transform="rotate(135 200 200)"
              />
              <circle
                cx="200"
                cy="200"
                r="184"
                fill="none"
                stroke={battCol}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${battLen} 2000`}
                transform="rotate(135 200 200)"
              />
              {battTicks.map((k, idx) => (
                <line
                  key={idx}
                  x1={k.x1}
                  y1={k.y1}
                  x2={k.x2}
                  y2={k.y2}
                  stroke={k.c}
                  strokeWidth={k.w}
                  strokeLinecap="round"
                />
              ))}
              <circle cx="200" cy="200" r="128" fill={t.panel} stroke={t.track} strokeWidth="2" />
            </svg>
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 400,
                height: 400,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontWeight: 700,
                  fontSize: 128,
                  lineHeight: 1,
                  letterSpacing: -4,
                }}
              >
                {speed}
              </div>
              <div style={{ fontSize: 24, fontWeight: 600, color: t.muted, marginTop: 4 }}>km/h</div>
            </div>
            <div style={{ position: 'absolute', left: 44, top: 330, fontSize: 26, fontWeight: 700, color: t.muted }}>
              E
            </div>
            <div style={{ position: 'absolute', right: 44, top: 330, fontSize: 26, fontWeight: 700, color: t.muted }}>
              F
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 344, display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 16px',
                  borderRadius: 999,
                  background: low ? t.warn : t.fill,
                  color: low ? '#FFFFFF' : t.onFill,
                  fontWeight: 700,
                  fontSize: 22,
                }}
              >
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="7" width="17" height="10" rx="2" />
                  <path d="M22 11v2" />
                  <path d="M11 9l-2 3h4l-2 3" />
                </svg>
                {isSplit ? `SoC ${batt}%` : `${batt}%`}
              </div>
            </div>
            </ScaledDialBox>
          </div>

          {/* Center Panel: Standard (BatteryInfo + Avg/Trip/ODO) OR Nav split (NavMap) */}
          {isStd && (
            <div style={{ width: centerW, height: '100%', flex: 'none', display: 'flex', flexDirection: 'column', gap: isTall ? 12 : 10 }}>
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  minHeight: 0,
                  borderRadius: 22,
                  overflow: 'hidden',
                  background: t.panel,
                  border: `2px solid ${t.track}`,
                  boxSizing: 'border-box',
                }}
              >
                <BatteryInfoPanel
                  metrics={metrics}
                  boxH="100%"
                  pad={isTall ? '22px 18px 26px' : '18px 20px'}
                  font="'Space Grotesk', Inter, sans-serif"
                />
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: 6,
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: 6,
                  }}
                >
                  <div style={{ width: 28, height: 10, borderRadius: 5, background: t.fill }} />
                  <div style={{ width: 10, height: 10, borderRadius: 5, background: t.off }} />
                  <div style={{ width: 10, height: 10, borderRadius: 5, background: t.off }} />
                </div>
              </div>

              <div
                style={{
                  height: isTall ? 94 : 78,
                  flexShrink: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                <div style={{ borderRadius: 16, background: t.panel, padding: isTall ? '12px 10px' : '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: t.muted }}>Avg</div>
                  <div style={{ fontSize: stageW < 1180 ? 21 : 24, fontWeight: 700 }}>
                    {avgWhKm} <span style={{ fontSize: 13 }}>Wh/km</span>
                  </div>
                </div>
                <div style={{ borderRadius: 16, background: t.panel, padding: isTall ? '12px 10px' : '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: t.muted }}>Trip</div>
                  <div style={{ fontSize: stageW < 1180 ? 21 : 24, fontWeight: 700 }}>
                    {tripKm} <span style={{ fontSize: 13 }}>km</span>
                  </div>
                </div>
                <div style={{ borderRadius: 16, background: t.panel, padding: isTall ? '12px 10px' : '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: t.muted }}>ODO</div>
                  <div style={{ fontSize: stageW < 1180 ? 21 : 24, fontWeight: 700 }}>
                    {odoKm} <span style={{ fontSize: 13 }}>km</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isSplit && (
            <div style={{ width: centerW, height: '100%', flex: 'none' }}>
              <NavMapPanel
                dark={dark}
                boxH="100%"
                radius="22px"
                font="'Space Grotesk', Inter, sans-serif"
              />
            </div>
          )}

          {/* Right Dial */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={400} targetSize={dialSize}>
            <svg
              width="400"
              height="400"
              viewBox="0 0 400 400"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              <circle
                cx="200"
                cy="200"
                r="184"
                fill="none"
                stroke={t.track}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray="867.1 2000"
                transform="rotate(135 200 200)"
              />
              <circle
                cx="200"
                cy="200"
                r="184"
                fill="none"
                stroke={t.accent}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${tempLen} 2000`}
                transform="rotate(135 200 200)"
              />
              {tempTicks.map((k, idx) => (
                <line
                  key={idx}
                  x1={k.x1}
                  y1={k.y1}
                  x2={k.x2}
                  y2={k.y2}
                  stroke={k.c}
                  strokeWidth={k.w}
                  strokeLinecap="round"
                />
              ))}
              <circle cx="200" cy="200" r="128" fill={t.panel} stroke={t.track} strokeWidth="2" />
              <circle
                cx="200"
                cy="200"
                r="128"
                fill="none"
                stroke={t.fill}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${powerLen} 2000`}
                transform="rotate(135 200 200)"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 400,
                height: 400,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isSplit && (
                <div style={{ fontSize: 22, fontWeight: 700, color: t.accent, marginBottom: 2 }}>
                  SoH {soh}%
                </div>
              )}
              <div style={{ fontSize: 20, fontWeight: 600, color: t.muted }}>Power {power}%</div>
              <div
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontWeight: 700,
                  fontSize: 116,
                  lineHeight: 1,
                  color: t.accent,
                }}
              >
                {gear}
              </div>
              <div style={{ fontSize: 26, fontWeight: 700 }}>Range {range} km</div>
            </div>
            <div style={{ position: 'absolute', left: 44, top: 330, fontSize: 26, fontWeight: 700, color: t.muted }}>
              C
            </div>
            <div style={{ position: 'absolute', right: 44, top: 330, fontSize: 26, fontWeight: 700, color: t.muted }}>
              H
            </div>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 344,
                display: 'flex',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              {GEARS.map((g) => (
                <div
                  key={g}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                    fontWeight: 700,
                    background: g === gear ? t.fill : 'transparent',
                    color: g === gear ? t.onFill : t.muted,
                  }}
                >
                  {g}
                </div>
              ))}
            </div>
            </ScaledDialBox>
          </div>
        </div>
      )}

      {isFull && (
        <NavFullPanel metrics={metrics} radius="22px" font="'Space Grotesk', Inter, sans-serif" />
      )}
    </div>
  );
};

/* ============================================================================
 * 2. HORIZON
 * ============================================================================ */
export const HorizonTheme: React.FC<{ metrics: CockpitMetrics }> = ({ metrics }) => {
  const { dark, speed, batt, soh, gear, power, range, avgWhKm, tripKm, odoKm, tempFrac, layout, stageW, stageH } =
    metrics;
  const isTall = stageH >= 540;
  const isCompactW = stageW < 1180;
  const t = dark
    ? {
        bg: '#000000',
        panel: '#141614',
        text: '#FFFFFF',
        muted: '#A3AD9E',
        track: '#2A2F27',
        accent: '#B8F23C',
        fill: '#B8F23C',
        onFill: '#000000',
        warn: '#FF5A47',
      }
    : {
        bg: '#E9EDE4',
        panel: '#FFFFFF',
        text: '#0B0D0A',
        muted: '#525C4C',
        track: '#DCE2D4',
        accent: '#467F00',
        fill: '#A6E62E',
        onFill: '#0B0D0A',
        warn: '#C92A1A',
      };

  const isStd = layout === 'Standard';
  const isSplit = layout === 'Nav split';
  const isFull = layout === 'Nav full';
  const low = batt < 20;
  const lit = Math.round(batt / 5);
  const speedW = Math.min(100, Math.round((speed / 120) * 100));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: isTall ? '12px 16px' : '10px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 6,
        background: t.bg,
        color: t.text,
        fontFamily: 'Sora, system-ui, sans-serif',
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <TellTalesBar metrics={metrics} font="Sora, sans-serif" />

      {!isFull && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: isCompactW ? 12 : 16 }}>
          {/* Left Flat Card */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              boxSizing: 'border-box',
              padding: isTall ? '28px 24px' : '22px 26px',
              borderRadius: 24,
              background: t.panel,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 18, fontWeight: 600, color: t.muted }}>Speed</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <div style={{ fontSize: 136, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }}>{speed}</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: t.muted }}>km/h</div>
              </div>
              <div style={{ height: 10, borderRadius: 5, background: t.track, marginTop: 14 }}>
                <div style={{ width: `${speedW}%`, height: 10, borderRadius: 5, background: t.text }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <div style={{ fontSize: 18, fontWeight: 600, color: t.muted }}>
                  {isSplit ? 'SoC · battery' : 'Battery'}
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, color: low ? t.warn : t.text }}>{batt}%</div>
              </div>
              <div style={{ display: 'flex', gap: 4, height: 40 }}>
                {Array.from({ length: 20 }, (_, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      borderRadius: 4,
                      background: i < lit ? (low ? t.warn : t.fill) : t.track,
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 22,
                  fontWeight: 700,
                  color: t.muted,
                  marginTop: 6,
                }}
              >
                <span>E</span>
                <span>F</span>
              </div>
            </div>
          </div>

          {/* Center Panel */}
          {isStd && (
            <div style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', gap: isTall ? 12 : 10 }}>
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  minHeight: 0,
                  borderRadius: 20,
                  overflow: 'hidden',
                  background: t.panel,
                }}
              >
                <BatteryInfoPanel
                  metrics={metrics}
                  boxH="100%"
                  pad={isTall ? '24px 20px 26px' : '22px 22px'}
                  font="Sora, sans-serif"
                />
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: 6,
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: 6,
                  }}
                >
                  <div style={{ width: 28, height: 10, borderRadius: 5, background: t.fill }} />
                  <div style={{ width: 10, height: 10, borderRadius: 5, background: t.muted }} />
                  <div style={{ width: 10, height: 10, borderRadius: 5, background: t.muted }} />
                </div>
              </div>
              <div
                style={{
                  height: isTall ? 78 : 64,
                  flexShrink: 0,
                  borderRadius: 18,
                  background: t.panel,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  fontSize: isCompactW ? 19 : 22,
                  fontWeight: 800,
                }}
              >
                <div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>AVG </span>
                  {avgWhKm}
                </div>
                <div style={{ width: 2, height: 32, background: t.track }} />
                <div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>TRIP </span>
                  {tripKm}
                </div>
                <div style={{ width: 2, height: 32, background: t.track }} />
                <div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>ODO </span>
                  {odoKm}
                </div>
              </div>
            </div>
          )}

          {isSplit && (
            <div style={{ flex: 1, minWidth: 0, height: '100%' }}>
              <NavMapPanel dark={dark} boxH="100%" radius="20px" font="Sora, sans-serif" />
            </div>
          )}

          {/* Right Flat Card */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              boxSizing: 'border-box',
              padding: isTall ? '28px 24px' : '22px 26px',
              borderRadius: 24,
              background: t.panel,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              {GEARS.map((g) => (
                <div
                  key={g}
                  style={{
                    height: 76,
                    borderRadius: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 44,
                    fontWeight: 800,
                    background: g === gear ? t.fill : t.track,
                    color: g === gear ? t.onFill : t.muted,
                  }}
                >
                  {g}
                </div>
              ))}
            </div>

            <div>
              <div style={{ fontSize: 18, fontWeight: 600, color: t.muted }}>Range</div>
              <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1 }}>
                {range}
                <span style={{ fontSize: 28 }}> km</span>
              </div>
            </div>

            {isSplit && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 18, fontWeight: 600, color: t.muted }}>SoH · health</span>
                <span style={{ fontSize: 34, fontWeight: 800, color: t.accent }}>{soh}%</span>
              </div>
            )}

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
                <span style={{ color: t.muted }}>Power</span>
                <span>{power}%</span>
              </div>
              <div style={{ height: 14, borderRadius: 7, background: t.track }}>
                <div style={{ width: `${power}%`, height: 14, borderRadius: 7, background: t.fill }} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 700, color: t.muted }}>
              <span>C</span>
              <div style={{ flex: 1, height: 14, borderRadius: 7, background: t.track }}>
                <div
                  style={{
                    width: `${Math.round(tempFrac * 100)}%`,
                    height: 14,
                    borderRadius: 7,
                    background: t.text,
                  }}
                />
              </div>
              <span>H</span>
            </div>
          </div>
        </div>
      )}

      {isFull && <NavFullPanel metrics={metrics} radius="20px" font="Sora, sans-serif" />}
    </div>
  );
};

/* ============================================================================
 * 3. GLASS
 * ============================================================================ */
export const GlassTheme: React.FC<{ metrics: CockpitMetrics }> = ({ metrics }) => {
  const { dark, speed, batt, soh, gear, power, range, avgWhKm, tripKm, odoKm, tempFrac, layout, stageW, stageH } =
    metrics;
  const isTall = stageH >= 540;
  const isCompactW = stageW < 1180;
  const t = dark
    ? {
        bg: '#0B0E0A',
        card: '#171B16',
        edge: '#262C24',
        shadow: 'none',
        text: '#F2F6EE',
        muted: '#A3AD9E',
        track: '#2A3127',
        accent: '#B8F23C',
        fill: '#B8F23C',
        onFill: '#0B0E0A',
        warn: '#FF5A47',
        mapBg: '#12160F',
      }
    : {
        bg: '#E6EBE1',
        card: '#FFFFFF',
        edge: '#D9E0D2',
        shadow: '0 10px 30px rgba(20,30,10,0.08)',
        text: '#0D100B',
        muted: '#4F594A',
        track: '#E3E9DC',
        accent: '#3F7600',
        fill: '#A6E62E',
        onFill: '#0D100B',
        warn: '#C92A1A',
        mapBg: '#F4F7F0',
      };

  const isStd = layout === 'Standard';
  const isSplit = layout === 'Nav split';
  const isFull = layout === 'Nav full';
  const low = batt < 20;
  const speedLen = (494.3 * Math.min(1, speed / 120)).toFixed(1);
  const powerLen = ((494.3 * power) / 100).toFixed(1);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: isTall ? '12px 16px' : '10px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 6,
        background: t.bg,
        color: t.text,
        fontFamily: 'Outfit, system-ui, sans-serif',
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <TellTalesBar metrics={metrics} font="Outfit, sans-serif" />

      {!isFull && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: isCompactW ? 12 : 16 }}>
          {/* Left Soft Card */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              boxSizing: 'border-box',
              padding: isTall ? '24px 22px 26px' : '16px 28px 22px',
              borderRadius: 32,
              background: t.card,
              border: `1px solid ${t.edge}`,
              boxShadow: t.shadow,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ position: 'relative', width: 300, height: 250, transform: isTall ? 'scale(1.06)' : 'none', transformOrigin: 'top center' }}>
              <svg
                width="300"
                height="250"
                viewBox="0 0 300 250"
                aria-hidden="true"
                style={{ position: 'absolute', left: 0, top: 0 }}
              >
                <circle
                  cx="150"
                  cy="140"
                  r="118"
                  fill="none"
                  stroke={t.track}
                  strokeWidth="26"
                  strokeLinecap="round"
                  strokeDasharray="494.3 2000"
                  transform="rotate(150 150 140)"
                />
                <circle
                  cx="150"
                  cy="140"
                  r="118"
                  fill="none"
                  stroke={t.fill}
                  strokeWidth="26"
                  strokeLinecap="round"
                  strokeDasharray={`${speedLen} 2000`}
                  transform="rotate(150 150 140)"
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 66,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>{speed}</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: t.muted }}>km/h</div>
              </div>
            </div>

            <div style={{ width: '100%', marginTop: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                <span style={{ fontSize: 20, fontWeight: 600, color: t.muted }}>
                  {isSplit ? 'SoC · battery' : 'Battery'}
                </span>
                <span style={{ fontSize: 32, fontWeight: 800, color: low ? t.warn : t.text }}>{batt}%</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 700, color: t.muted }}>
                <span>E</span>
                <div style={{ flex: 1, height: 22, borderRadius: 11, background: t.track }}>
                  <div
                    style={{
                      width: `${batt}%`,
                      height: 22,
                      borderRadius: 11,
                      background: low ? t.warn : t.fill,
                    }}
                  />
                </div>
                <span>F</span>
              </div>
            </div>
          </div>

          {/* Center Card */}
          {isStd && (
            <div
              style={{
                position: 'relative',
                flex: 1.06,
                minWidth: 0,
                height: '100%',
                borderRadius: 32,
                overflow: 'hidden',
                background: t.card,
                border: `1px solid ${t.edge}`,
                boxShadow: t.shadow,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                paddingBottom: 14,
              }}
            >
              <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
                <BatteryInfoPanel
                  metrics={metrics}
                  boxH="100%"
                  pad={isTall ? '30px 20px 14px' : '22px 26px 10px'}
                  font="Outfit, sans-serif"
                />
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 8,
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: 6,
                }}
              >
                <div style={{ height: 10, width: 28, borderRadius: 5, background: t.accent }} />
                <div style={{ height: 10, width: 10, borderRadius: 5, background: t.muted }} />
                <div style={{ height: 10, width: 10, borderRadius: 5, background: t.muted }} />
              </div>
              <div
                style={{
                  margin: '0 14px',
                  height: isTall ? 84 : 70,
                  flexShrink: 0,
                  borderRadius: 22,
                  background: t.mapBg,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>Avg Wh/km</div>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{avgWhKm}</div>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>Trip km</div>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{tripKm}</div>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>ODO km</div>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{odoKm}</div>
                </div>
              </div>
            </div>
          )}

          {isSplit && (
            <div style={{ flex: 1.06, minWidth: 0, height: '100%' }}>
              <NavMapPanel dark={dark} boxH="100%" radius="32px" font="Outfit, sans-serif" />
            </div>
          )}

          {/* Right Soft Card */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              boxSizing: 'border-box',
              padding: isTall ? '24px 22px 26px' : '16px 28px 22px',
              borderRadius: 32,
              background: t.card,
              border: `1px solid ${t.edge}`,
              boxShadow: t.shadow,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ position: 'relative', width: 300, height: 250, transform: isTall ? 'scale(1.06)' : 'none', transformOrigin: 'top center' }}>
              <svg
                width="300"
                height="250"
                viewBox="0 0 300 250"
                aria-hidden="true"
                style={{ position: 'absolute', left: 0, top: 0 }}
              >
                <circle
                  cx="150"
                  cy="140"
                  r="118"
                  fill="none"
                  stroke={t.track}
                  strokeWidth="26"
                  strokeLinecap="round"
                  strokeDasharray="494.3 2000"
                  transform="rotate(150 150 140)"
                />
                <circle
                  cx="150"
                  cy="140"
                  r="118"
                  fill="none"
                  stroke={t.fill}
                  strokeWidth="26"
                  strokeLinecap="round"
                  strokeDasharray={`${powerLen} 2000`}
                  transform="rotate(150 150 140)"
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 60,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontSize: 112, fontWeight: 800, lineHeight: 1, color: t.accent }}>{gear}</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: t.muted }}>Power {power}%</div>
                {isSplit && <div style={{ fontSize: 22, fontWeight: 800, color: t.accent }}>SoH {soh}%</div>}
              </div>
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 'auto',
              }}
            >
              <div>
                <div style={{ fontSize: 18, fontWeight: 600, color: t.muted }}>Range</div>
                <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>
                  {range}
                  <span style={{ fontSize: 22 }}> km</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {GEARS.map((g) => (
                  <div
                    key={g}
                    style={{
                      width: 38,
                      height: 44,
                      borderRadius: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      fontWeight: 800,
                      background: g === gear ? t.fill : t.track,
                      color: g === gear ? t.onFill : t.muted,
                    }}
                  >
                    {g}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginTop: 14,
                fontSize: 20,
                fontWeight: 700,
                color: t.muted,
              }}
            >
              <span>C</span>
              <div style={{ flex: 1, height: 12, borderRadius: 6, background: t.track }}>
                <div
                  style={{
                    width: `${Math.round(tempFrac * 100)}%`,
                    height: 12,
                    borderRadius: 6,
                    background: t.muted,
                  }}
                />
              </div>
              <span>H</span>
            </div>
          </div>
        </div>
      )}

      {isFull && <NavFullPanel metrics={metrics} radius="32px" font="Outfit, sans-serif" />}
    </div>
  );
};

/* ============================================================================
 * 4. SPRINT
 * ============================================================================ */
export const SprintTheme: React.FC<{ metrics: CockpitMetrics }> = ({ metrics }) => {
  const { dark, speed, batt, soh, gear, power, range, avgWhKm, tripKm, odoKm, tempFrac, layout, stageW, stageH } =
    metrics;
  const isTall = stageH >= 540;
  const padX = stageW < 1180 ? 12 : 16;
  const padY = isTall ? 12 : 10;
  const innerW = stageW - padX * 2;
  const mainH = stageH - padY * 2 - (isTall ? 56 : 48) - (isTall ? 10 : 6);
  const barW = 46;
  const centerW = stageW < 1180 ? Math.round(innerW * 0.30) : 400;
  const sprintDialSize = Math.min(Math.floor((innerW - barW * 2 - centerW - 24) / 2), mainH, 384);
  const t = dark
    ? {
        bg: '#050605',
        panel: '#151815',
        edge: '#B8F23C',
        text: '#FFFFFF',
        muted: '#A3AD9E',
        off: '#262B23',
        accent: '#B8F23C',
        fill: '#B8F23C',
        onFill: '#050605',
        warn: '#FF5A47',
        hot: '#FF9A2E',
      }
    : {
        bg: '#F2F4EF',
        panel: '#FFFFFF',
        edge: '#0D100B',
        text: '#0D100B',
        muted: '#4F594A',
        off: '#D7DDD0',
        accent: '#3F7600',
        fill: '#A6E62E',
        onFill: '#0D100B',
        warn: '#C92A1A',
        hot: '#B85A00',
      };

  const isStd = layout === 'Standard';
  const isSplit = layout === 'Nav split';
  const isFull = layout === 'Nav full';
  const low = batt < 20;

  const buildBlades = (frac: number, col: string) =>
    Array.from({ length: 41 }, (_, i) => {
      const a = ((135 + 6.75 * i) * Math.PI) / 180;
      const r1 = i % 5 === 0 ? 140 : 148;
      const r2 = 176;
      return {
        x1: (180 + r1 * Math.cos(a)).toFixed(1),
        y1: (180 + r1 * Math.sin(a)).toFixed(1),
        x2: (180 + r2 * Math.cos(a)).toFixed(1),
        y2: (180 + r2 * Math.sin(a)).toFixed(1),
        c: frac > 0 && i / 40 <= frac ? col : t.off,
      };
    });

  const speedBlades = buildBlades(Math.min(1, speed / 120), t.fill);
  const powerBlades = buildBlades(power / 100, t.fill);
  const bLit = Math.round((batt / 100) * 15);
  const tLit = Math.round(tempFrac * 15);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: `${padY}px ${padX}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 6,
        background: t.bg,
        color: t.text,
        fontFamily: 'Saira, system-ui, sans-serif',
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <TellTalesBar metrics={metrics} font="Saira, sans-serif" fontStyle="italic" />

      {!isFull && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Far-Left Vertical Skewed Battery Bar */}
          <div
            style={{
              width: barW,
              height: '98%',
              flex: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800, color: low ? t.warn : t.text }}>{batt}%</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: t.muted }}>F</div>
            <div style={{ flex: 1, width: 34, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {Array.from({ length: 15 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    background: 14 - i < bLit ? (low ? t.warn : t.fill) : t.off,
                    transform: 'skewY(-8deg)',
                  }}
                />
              ))}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: t.muted }}>E</div>
          </div>

          {/* Left Segmented Blade Speed Dial */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={360} targetSize={sprintDialSize}>
            <svg
              width="360"
              height="360"
              viewBox="0 0 360 360"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              {speedBlades.map((k, idx) => (
                <line key={idx} x1={k.x1} y1={k.y1} x2={k.x2} y2={k.y2} stroke={k.c} strokeWidth="9" />
              ))}
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 3, color: t.muted }}>SPEED</div>
              <div style={{ fontSize: 124, fontWeight: 800, fontStyle: 'italic', lineHeight: 1 }}>{speed}</div>
              <div style={{ fontSize: 24, fontWeight: 700, fontStyle: 'italic', color: t.accent }}>KM/H</div>
              {isSplit && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '2px 14px',
                    border: `2px solid ${t.accent}`,
                    fontSize: 22,
                    fontWeight: 800,
                    fontStyle: 'italic',
                  }}
                >
                  SOC {batt}%
                </div>
              )}
            </div>
            </ScaledDialBox>
          </div>

          {/* Center Chamfered Panel */}
          {isStd && (
            <div style={{ width: centerW, height: '100%', flex: 'none', display: 'flex', flexDirection: 'column', gap: isTall ? 12 : 10 }}>
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  minHeight: 0,
                  background: t.edge,
                  clipPath: 'polygon(24px 0, 100% 0, 100% calc(100% - 24px), calc(100% - 24px) 100%, 0 100%, 0 24px)',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 2,
                    background: t.panel,
                    clipPath: 'polygon(23px 0, 100% 0, 100% calc(100% - 23px), calc(100% - 23px) 100%, 0 100%, 0 23px)',
                  }}
                >
                  <BatteryInfoPanel
                    metrics={metrics}
                    boxH="100%"
                    pad={isTall ? '22px 18px 26px' : '18px 24px 20px'}
                    font="Saira, sans-serif"
                    fontStyle="italic"
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: 4,
                      transform: 'translateX(-50%)',
                      display: 'flex',
                      gap: 6,
                    }}
                  >
                    <div style={{ width: 28, height: 10, background: t.fill, transform: 'skewX(-20deg)' }} />
                    <div style={{ width: 12, height: 10, background: t.muted, transform: 'skewX(-20deg)' }} />
                    <div style={{ width: 12, height: 10, background: t.muted, transform: 'skewX(-20deg)' }} />
                  </div>
                </div>
              </div>

              <div
                style={{
                  height: isTall ? 94 : 80,
                  flexShrink: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 6,
                }}
              >
                <div style={{ background: t.panel, padding: '10px 10px', borderBottom: `3px solid ${t.fill}`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: t.muted }}>AVG WH/KM</div>
                  <div style={{ fontSize: stageW < 1180 ? 26 : 30, fontWeight: 800, fontStyle: 'italic', lineHeight: 1.1 }}>{avgWhKm}</div>
                </div>
                <div style={{ background: t.panel, padding: '10px 10px', borderBottom: `3px solid ${t.fill}`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: t.muted }}>TRIP KM</div>
                  <div style={{ fontSize: stageW < 1180 ? 26 : 30, fontWeight: 800, fontStyle: 'italic', lineHeight: 1.1 }}>{tripKm}</div>
                </div>
                <div style={{ background: t.panel, padding: '10px 10px', borderBottom: `3px solid ${t.fill}`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: t.muted }}>ODO KM</div>
                  <div style={{ fontSize: stageW < 1180 ? 26 : 30, fontWeight: 800, fontStyle: 'italic', lineHeight: 1.1 }}>{odoKm}</div>
                </div>
              </div>
            </div>
          )}

          {isSplit && (
            <div style={{ width: centerW, height: '100%', flex: 'none' }}>
              <NavMapPanel dark={dark} boxH="100%" radius="0px" font="Saira, sans-serif" fontStyle="italic" />
            </div>
          )}

          {/* Right Segmented Blade Power Dial + Hexagon Gear */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={360} targetSize={sprintDialSize}>
            <svg
              width="360"
              height="360"
              viewBox="0 0 360 360"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              {powerBlades.map((k, idx) => (
                <line key={idx} x1={k.x1} y1={k.y1} x2={k.x2} y2={k.y2} stroke={k.c} strokeWidth="9" />
              ))}
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 2, color: t.muted }}>POWER {power}%</div>
              <div
                style={{
                  width: 150,
                  height: 130,
                  background: t.fill,
                  color: t.onFill,
                  clipPath: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 100,
                  fontWeight: 800,
                  fontStyle: 'italic',
                  lineHeight: 1,
                }}
              >
                {gear}
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, fontStyle: 'italic' }}>RANGE {range} KM</div>
              {isSplit && (
                <div style={{ fontSize: 22, fontWeight: 800, fontStyle: 'italic', color: t.accent }}>SOH {soh}%</div>
              )}
            </div>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 6,
                display: 'flex',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              {GEARS.map((g) => (
                <div
                  key={g}
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    fontStyle: 'italic',
                    color: g === gear ? t.accent : t.muted,
                  }}
                >
                  {g}
                </div>
              ))}
            </div>
            </ScaledDialBox>
          </div>

          {/* Far-Right Vertical Skewed Temp Bar */}
          <div
            style={{
              width: barW,
              height: '98%',
              flex: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800, color: t.muted }}>TEMP</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: t.muted }}>H</div>
            <div style={{ flex: 1, width: 34, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {Array.from({ length: 15 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    background: 14 - i < tLit ? (i < 4 ? t.hot : t.text) : t.off,
                    transform: 'skewY(8deg)',
                  }}
                />
              ))}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: t.muted }}>C</div>
          </div>
        </div>
      )}

      {isFull && <NavFullPanel metrics={metrics} radius="0px" font="Saira, sans-serif" fontStyle="italic" />}
    </div>
  );
};

/* ============================================================================
 * 5. RANGOLI
 * ============================================================================ */
export const RangoliTheme: React.FC<{ metrics: CockpitMetrics }> = ({ metrics }) => {
  const { dark, speed, batt, soh, gear, power, range, avgWhKm, tripKm, odoKm, tempFrac, layout, stageW, stageH } =
    metrics;
  const isTall = stageH >= 540;
  const padX = stageW < 1180 ? 16 : 24;
  const padY = isTall ? 12 : 10;
  const gap = stageW < 1180 ? 12 : 16;
  const innerW = stageW - padX * 2;
  const mainH = stageH - padY * 2 - (isTall ? 56 : 48) - (isTall ? 10 : 6);
  const centerW = stageW < 1180 ? Math.round(innerW * 0.305) : 400;
  const dialSize = Math.min(Math.floor((innerW - centerW - gap * 2) / 2), mainH, 420);
  const t = dark
    ? {
        bg: '#090A08',
        panel: '#161914',
        text: '#F4F6EF',
        muted: '#A3AD9E',
        off: '#2E342B',
        lace: '#3E4639',
        accent: '#B8F23C',
        fill: '#B8F23C',
        onFill: '#090A08',
        warn: '#FF5A47',
      }
    : {
        bg: '#F7F6F0',
        panel: '#FFFFFF',
        text: '#10120D',
        muted: '#545D4E',
        off: '#DADFD2',
        lace: '#C3CBB8',
        accent: '#3F7600',
        fill: '#A6E62E',
        onFill: '#10120D',
        warn: '#C92A1A',
      };

  const isStd = layout === 'Standard';
  const isSplit = layout === 'Nav split';
  const isFull = layout === 'Nav full';
  const low = batt < 20;
  const f = Math.max(0, Math.min(1, batt / 100));

  const buildRing = (n: number, r: number, sweep: number, frac: number, col: string, big: boolean) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((135 + (sweep * i) / n) * Math.PI) / 180;
      const lit = frac > 0 && i / n <= frac;
      return {
        x: (200 + r * Math.cos(a)).toFixed(1),
        y: (200 + r * Math.sin(a)).toFixed(1),
        r: big ? (i % 6 === 0 ? 9 : 6.5) : 3.5,
        c: lit ? col : t.off,
      };
    });

  const battDots = buildRing(36, 178, 270, f, low ? t.warn : t.fill, true);
  const tempDots = buildRing(36, 178, 270, tempFrac, t.text, true);
  const lace = Array.from({ length: 60 }, (_, i) => {
    const a = (i * 6 * Math.PI) / 180;
    const r = i % 2 ? 146 : 154;
    return {
      x: (200 + r * Math.cos(a)).toFixed(1),
      y: (200 + r * Math.sin(a)).toFixed(1),
      c: t.lace,
    };
  });
  const powerDots = buildRing(59, 150, 270, power / 100, t.accent, false);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: `${padY}px ${padX}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: isTall ? 10 : 6,
        background: t.bg,
        color: t.text,
        fontFamily: "'Baloo 2', system-ui, sans-serif",
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <TellTalesBar metrics={metrics} font="'Baloo 2', sans-serif" />

      {!isFull && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap }}>
          {/* Left Rangoli Dot Dial */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={400} targetSize={dialSize}>
            <svg
              width="400"
              height="400"
              viewBox="0 0 400 400"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              {battDots.map((d, idx) => (
                <circle key={`b-${idx}`} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
              ))}
              {lace.map((d, idx) => (
                <circle key={`l-${idx}`} cx={d.x} cy={d.y} r="2.5" fill={d.c} />
              ))}
              <circle cx="200" cy="200" r="122" fill={t.panel} />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: 132, fontWeight: 800, lineHeight: 0.9 }}>{speed}</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: t.muted }}>km/h</div>
            </div>
            <div style={{ position: 'absolute', left: 50, top: 326, fontSize: 28, fontWeight: 800, color: t.muted }}>
              E
            </div>
            <div style={{ position: 'absolute', right: 50, top: 326, fontSize: 28, fontWeight: 800, color: t.muted }}>
              F
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 340, display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  padding: '2px 18px',
                  borderRadius: 999,
                  background: low ? t.warn : t.fill,
                  color: low ? '#FFFFFF' : t.onFill,
                  fontSize: 26,
                  fontWeight: 800,
                }}
              >
                {isSplit ? 'SoC' : 'Battery'} {batt}%
              </div>
            </div>
            </ScaledDialBox>
          </div>

          {/* Center Jharokha Arch Panel */}
          {isStd && (
            <div style={{ width: centerW, height: '100%', flex: 'none', display: 'flex', flexDirection: 'column', gap: isTall ? 12 : 10 }}>
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  minHeight: 0,
                  borderRadius: '160px 160px 24px 24px',
                  overflow: 'hidden',
                  background: t.panel,
                  border: `3px solid ${t.fill}`,
                  boxSizing: 'border-box',
                }}
              >
                <BatteryInfoPanel
                  metrics={metrics}
                  boxH="100%"
                  pad={isTall ? '74px 22px 18px' : '66px 34px 16px'}
                  font="'Baloo 2', sans-serif"
                />
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 22,
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: 8,
                  }}
                >
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.accent }} />
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.off }} />
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.off }} />
                </div>
              </div>

              <div
                style={{
                  height: isTall ? 92 : 76,
                  flexShrink: 0,
                  borderRadius: 24,
                  background: t.panel,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>Avg Wh/km</div>
                  <div style={{ fontSize: stageW < 1180 ? 24 : 28, fontWeight: 800, lineHeight: 1.1 }}>{avgWhKm}</div>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>Trip km</div>
                  <div style={{ fontSize: stageW < 1180 ? 24 : 28, fontWeight: 800, lineHeight: 1.1 }}>{tripKm}</div>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: t.muted }}>ODO km</div>
                  <div style={{ fontSize: stageW < 1180 ? 24 : 28, fontWeight: 800, lineHeight: 1.1 }}>{odoKm}</div>
                </div>
              </div>
            </div>
          )}

          {isSplit && (
            <div style={{ width: centerW, height: '100%', flex: 'none' }}>
              <NavMapPanel
                dark={dark}
                boxH="100%"
                ovTop={64}
                ovX={36}
                slTop={150}
                slRight={14}
                radius="160px 160px 24px 24px"
                font="'Baloo 2', sans-serif"
              />
            </div>
          )}

          {/* Right Rangoli Dot Dial */}
          <div style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ScaledDialBox baseSize={400} targetSize={dialSize}>
            <svg
              width="400"
              height="400"
              viewBox="0 0 400 400"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              {tempDots.map((d, idx) => (
                <circle key={`t-${idx}`} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
              ))}
              {powerDots.map((d, idx) => (
                <circle key={`p-${idx}`} cx={d.x} cy={d.y} r="3.5" fill={d.c} />
              ))}
              <circle cx="200" cy="200" r="122" fill={t.panel} />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isSplit && (
                <div style={{ fontSize: 24, fontWeight: 800, color: t.accent, lineHeight: 1.1 }}>
                  SoH {soh}%
                </div>
              )}
              <div style={{ fontSize: 22, fontWeight: 700, color: t.muted }}>Power {power}%</div>
              <div style={{ fontSize: 124, fontWeight: 800, lineHeight: 0.9, color: t.accent }}>{gear}</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{range} km range</div>
            </div>
            <div style={{ position: 'absolute', left: 50, top: 326, fontSize: 28, fontWeight: 800, color: t.muted }}>
              C
            </div>
            <div style={{ position: 'absolute', right: 50, top: 326, fontSize: 28, fontWeight: 800, color: t.muted }}>
              H
            </div>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 342,
                display: 'flex',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              {GEARS.map((g) => (
                <div
                  key={g}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 800,
                    background: g === gear ? t.fill : 'transparent',
                    color: g === gear ? t.onFill : t.muted,
                  }}
                >
                  {g}
                </div>
              ))}
            </div>
            </ScaledDialBox>
          </div>
        </div>
      )}

      {isFull && <NavFullPanel metrics={metrics} radius="24px" font="'Baloo 2', sans-serif" />}
    </div>
  );
};
