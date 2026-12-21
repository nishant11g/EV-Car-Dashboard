/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Vehicle Settings & Theme Configuration
 */

import React, { useState, useEffect } from 'react';
import {
  COCKPIT_CLUSTER_THEMES,
  CockpitClusterTheme,
  DriveMode,
  RegenLevel,
} from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import { devicePowerService, RpiDeviceState } from '../../services/devicePowerService';
import {
  ArrowLeft,
  Sun,
  Moon,
  Volume2,
  Shield,
  Zap,
  Car,
  Check,
  Sparkles,
  Sliders,
  Lightbulb,
  Maximize2,
  PanelTop,
  PanelLeft,
  PanelRight,
  RotateCw,
  Power,
  Cpu,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { ConnectivitySettingsPanel } from './ConnectivitySettingsPanel';

interface SettingsScreenProps {
  driveMode: DriveMode;
  regenLevel: RegenLevel;
  cockpitClusterTheme: CockpitClusterTheme;
  headlightsOn: boolean;
  autoHeadlightTheme: boolean;
  topBarAlwaysVisible?: boolean;
  leftPaneAlwaysVisible?: boolean;
  rightPaneAlwaysVisible?: boolean;
  embedded?: boolean;
  onBack: () => void;
  onMaximize?: () => void;
  onSetDriveMode: (mode: DriveMode) => void;
  onSetRegenLevel: (level: RegenLevel) => void;
  onSetCockpitClusterTheme: (theme: CockpitClusterTheme) => void;
  onToggleHeadlights: () => void;
  onToggleAutoHeadlightTheme: () => void;
  onToggleTopBarAlwaysVisible?: () => void;
  onToggleLeftPaneAlwaysVisible?: () => void;
  onToggleRightPaneAlwaysVisible?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  driveMode,
  regenLevel,
  cockpitClusterTheme,
  headlightsOn,
  autoHeadlightTheme,
  topBarAlwaysVisible = false,
  leftPaneAlwaysVisible = false,
  rightPaneAlwaysVisible = false,
  embedded = false,
  onBack,
  onMaximize,
  onSetDriveMode,
  onSetRegenLevel,
  onSetCockpitClusterTheme,
  onToggleHeadlights,
  onToggleAutoHeadlightTheme,
  onToggleTopBarAlwaysVisible,
  onToggleLeftPaneAlwaysVisible,
  onToggleRightPaneAlwaysVisible,
}) => {
  const { theme, setTheme } = useTheme();
  const isLight = theme === 'light';

  const [brightness, setBrightness] = useState(85);
  const [soundTestPlayed, setSoundTestPlayed] = useState(false);
  const [rpiDevice, setRpiDevice] = useState<RpiDeviceState>(() => devicePowerService.getState());
  const [confirmShutdown, setConfirmShutdown] = useState(false);

  useEffect(() => {
    return devicePowerService.subscribe(() => {
      setRpiDevice(devicePowerService.getState());
    });
  }, []);

  const testSecondaryBuzzer = () => {
    setSoundTestPlayed(true);
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.2);
    } catch {
      // Audio fallback
    }
    setTimeout(() => setSoundTestPlayed(false), 800);
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-y-auto select-none font-sans transition-colors duration-300 ${
        embedded ? 'p-2.5' : 'p-4'
      } ${
        isLight
          ? 'bg-[#ecebe6] text-slate-900'
          : 'bg-[#070b14] text-white'
      }`}
    >
      {/* Top Header */}
      <div
        className={`flex items-center justify-between gap-2 pb-2.5 border-b shrink-0 ${
          isLight ? 'border-black' : 'border-white'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {!embedded && (
            <button
              onClick={onBack}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-gauge font-bold transition-colors shrink-0 ${
                isLight
                  ? 'bg-[#f5f4ef] hover:bg-[#e5e4dd] border-black text-slate-900 shadow-xs'
                  : 'bg-[#0e1424] hover:bg-slate-800 border-white text-slate-200'
              }`}
            >
              <ArrowLeft className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
              <span>BACK</span>
            </button>
          )}
          <div className="min-w-0">
            <h2
              className={`${embedded ? 'text-xs' : 'text-base'} font-gauge font-bold tracking-wide truncate ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              {embedded ? 'VEHICLE SETTINGS & CONNECTIVITY' : 'VEHICLE CONTROLS & HMI THEME CONFIGURATION'}
            </h2>
            {!embedded && (
              <span
                className={`text-[11px] font-mono-telemetry ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                WI-FI &amp; BLUETOOTH SECURITY · COCKPIT THEMES · POWERTRAIN CALIBRATION
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!embedded && (
            <span
              className={`text-xs font-mono-telemetry ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              ISHMIN COCKPIT v0.3 · emteria.OS
            </span>
          )}
          {embedded && onMaximize && (
            <button
              onClick={onMaximize}
              title="Maximize Settings to Full Screen"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-gauge font-bold transition-colors ${
                isLight
                  ? 'bg-[#f5f4ef] hover:bg-[#e5e4dd] border-black text-slate-900'
                  : 'bg-[#0e1424] hover:bg-slate-800 border-white text-cyan-300'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>MAXIMIZE</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Settings Grid */}
      <div className="grid grid-cols-12 gap-3 my-2.5 flex-1 items-stretch">
        {/* Raspberry Pi 4B Hardware: 180° Screen Rotation, Instant Power-On Launch & Device Shutdown */}
        <div
          className={`col-span-12 p-4 rounded-2xl border shadow-sm transition-all ${
            isLight
              ? 'bg-[#f5f4ef] border-black'
              : 'bg-[#0b101c] border-white shadow-md'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Cpu className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
              <span
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                RASPBERRY PI 4B · SCREEN ROTATION &amp; DEVICE POWER
              </span>
            </div>
            <span
              className={`text-[10px] font-mono-telemetry font-bold px-2.5 py-0.5 rounded-full border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-500'
                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/70'
              }`}
            >
              INSTANT AUTO-LAUNCH ON POWER ON · ACTIVE
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* 180° Screen Rotation Control */}
            <div
              className={`lg:col-span-6 p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900'
                  : 'bg-[#070b14] border-white/75 text-slate-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <RotateCw
                    className={`w-4 h-4 shrink-0 ${
                      rpiDevice.rotationDeg === 180
                        ? 'text-emerald-500'
                        : isLight
                        ? 'text-sky-600'
                        : 'text-cyan-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-gauge font-bold tracking-wide">
                      DUAL-SCREEN ROTATION (180° IN SYNC)
                    </div>
                    <div
                      className={`text-[10px] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      IVI -d 0 lock {rpiDevice.primaryLock} · Cluster -d 2 lock {rpiDevice.secondaryLock} (applied on startup &amp; toggle)
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-gauge font-bold px-2 py-0.5 rounded-lg border shrink-0 ${
                    rpiDevice.rotationDeg === 180
                      ? 'bg-[#a6e62e] border-black text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800'
                      : 'bg-slate-900 border-white/60 text-cyan-300'
                  }`}
                >
                  {rpiDevice.rotationDeg}° · L{rpiDevice.primaryLock}/L{rpiDevice.secondaryLock}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => devicePowerService.setScreenRotation(0)}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-[11px] font-gauge font-bold flex items-center justify-center gap-1.5 transition-all ${
                    rpiDevice.rotationDeg === 0
                      ? isLight
                        ? 'bg-sky-600 border-black text-white shadow-xs'
                        : 'bg-cyan-500 border-white text-slate-950 shadow-sm'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span>0° NORMAL</span>
                </button>

                <button
                  type="button"
                  onClick={() => devicePowerService.setScreenRotation(180)}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-[11px] font-gauge font-bold flex items-center justify-center gap-1.5 transition-all ${
                    rpiDevice.rotationDeg === 180
                      ? isLight
                        ? 'bg-[#a6e62e] border-black text-slate-950 shadow-xs'
                        : 'bg-[#b8f23c] border-white text-slate-950 shadow-sm'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0" />
                  <span>180° FLIP</span>
                </button>

                <button
                  type="button"
                  onClick={() => devicePowerService.toggleRotate180()}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-[11px] font-gauge font-bold flex items-center justify-center gap-1.5 transition-all ${
                    isLight
                      ? 'bg-slate-900 border-black text-white hover:bg-slate-800'
                      : 'bg-slate-800 border-white text-white hover:bg-slate-700'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0" />
                  <span>ROTATE 180°</span>
                </button>
              </div>
            </div>

            {/* Device Shutdown & Auto-Power-On Control */}
            <div
              className={`lg:col-span-6 p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900'
                  : 'bg-[#070b14] border-white/75 text-slate-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Power className="w-4 h-4 shrink-0 text-rose-500" />
                  <div className="min-w-0">
                    <div className="text-xs font-gauge font-bold tracking-wide">
                      DEVICE SHUTDOWN &amp; AUTO POWER-ON
                    </div>
                    <div
                      className={`text-[10px] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      Clean microSD sync shutdown · Launches cockpit instantly when 5V power returns
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => devicePowerService.reapplyInstantPowerOnConfig()}
                  title="Sync Raspberry Pi 4B instant boot configuration"
                  className={`px-2 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 shrink-0 transition-colors ${
                    isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#dfded7]'
                      : 'bg-slate-900 border-white/60 text-cyan-300 hover:bg-slate-800'
                  }`}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>SYNC BOOT</span>
                </button>
              </div>

              {!confirmShutdown ? (
                <button
                  type="button"
                  onClick={() => setConfirmShutdown(true)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 border border-black dark:border-white text-white text-xs font-gauge font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Power className="w-4 h-4 shrink-0" />
                  <span>SHUT DOWN RASPBERRY PI 4B</span>
                </button>
              ) : (
                <div
                  className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                    isLight
                      ? 'bg-rose-50 border-rose-600 text-rose-950'
                      : 'bg-rose-950/60 border-rose-500 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>Confirm clean shutdown? App auto-launches when power returns.</span>
                  </div>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setConfirmShutdown(false)}
                      className={`px-3 py-1.5 rounded-lg border text-[10px] font-gauge font-bold ${
                        isLight
                          ? 'bg-white border-black text-slate-900 hover:bg-slate-100'
                          : 'bg-slate-900 border-white text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      CANCEL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmShutdown(false);
                        devicePowerService.initiateShutdown();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-gauge font-bold"
                    >
                      SHUT DOWN NOW
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {rpiDevice.statusMessage && (
            <div
              className={`mt-2.5 px-3 py-1.5 rounded-xl border text-[11px] font-mono-telemetry flex items-center justify-between gap-2 ${
                isLight
                  ? 'bg-sky-50 border-sky-400 text-sky-900'
                  : 'bg-cyan-950/40 border-cyan-500/60 text-cyan-200'
              }`}
            >
              <span>{rpiDevice.statusMessage}</span>
              <span className="opacity-70 shrink-0">
                {rpiDevice.deviceModel} · Android {rpiDevice.androidVersion}
              </span>
            </div>
          )}
        </div>

        {/* Secure Wi-Fi & Bluetooth Connectivity Controls */}
        <ConnectivitySettingsPanel />

        {/* Drive Mode & Regen Column */}
        <div className="col-span-12 lg:col-span-6 space-y-3">
          {/* THEME SELECTION CARD */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
                <span
                  className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  COCKPIT HMI THEME
                </span>
              </div>
              <span
                className={`text-[10px] font-gauge font-bold px-2 py-0.5 rounded-full ${
                  isLight
                    ? 'bg-sky-100 text-sky-800 border border-sky-200'
                    : 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                }`}
              >
                {isLight ? 'ACTIVE: REFERENCE IMAGE THEME' : 'ACTIVE: OBSIDIAN DARK'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Option 1: Silver-Ice Luminescent Light Theme (From Reference Image) */}
              <button
                onClick={() => setTheme('light')}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  isLight
                    ? 'bg-sky-50/80 border-black ring-2 ring-sky-500/30 shadow-md text-slate-900'
                    : 'bg-slate-900 border-white text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-sky-500 text-white flex items-center justify-center">
                      <Sun className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-gauge font-bold text-xs">SILVER ICE</span>
                  </div>
                  {isLight && <Check className="w-4 h-4 text-sky-600" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Luminescent pale silver & white cards with electric azure accents from reference image.
                </p>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-slate-100 border border-slate-300" />
                  <span className="w-4 h-4 rounded-full bg-sky-500" />
                  <span className="w-4 h-4 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-mono-telemetry text-slate-400 ml-1">Luminance Day Mode</span>
                </div>
              </button>

              {/* Option 2: Obsidian Cyber Dark Theme */}
              <button
                onClick={() => setTheme('dark')}
                className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  !isLight
                    ? 'bg-cyan-950/40 border-white ring-2 ring-cyan-500/30 shadow-md text-white'
                    : 'bg-[#eae9e3] border-black text-slate-800 hover:bg-[#e1e0d9]'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-slate-800 text-cyan-400 flex items-center justify-center">
                      <Moon className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-gauge font-bold text-xs">OBSIDIAN CYBER</span>
                  </div>
                  {!isLight && <Check className="w-4 h-4 text-cyan-400" />}
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Deep space obsidian black cockpit with neon cyan and glowing amber instrumentation.
                </p>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-slate-950 border border-slate-700" />
                  <span className="w-4 h-4 rounded-full bg-cyan-400" />
                  <span className="w-4 h-4 rounded-full bg-blue-600" />
                  <span className="text-[10px] font-mono-telemetry text-slate-400 ml-1">Night OLED Mode</span>
                </div>
              </button>
            </div>

            {/* Auto Dark/Light Theme linked to Headlights */}
            <div
              className={`mt-3 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900'
                  : 'bg-[#070b14] border-white/70 text-slate-100'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Lightbulb
                  className={`w-4 h-4 shrink-0 ${
                    headlightsOn ? 'text-lime-400' : isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-gauge font-bold tracking-wide">
                    AUTO DARK ON HEADLIGHTS
                  </div>
                  <div
                    className={`text-[10px] ${
                      isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    Headlights ON → Dark · OFF → Light
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={onToggleHeadlights}
                  className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold transition-colors ${
                    headlightsOn
                      ? 'bg-[#a6e62e] border-black text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {headlightsOn ? 'LIGHTS: ON' : 'LIGHTS: OFF'}
                </button>
                <button
                  onClick={onToggleAutoHeadlightTheme}
                  className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold transition-colors ${
                    autoHeadlightTheme
                      ? isLight
                        ? 'bg-sky-600 border-black text-white'
                        : 'bg-cyan-500 border-white text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-700'
                      : 'bg-slate-900 border-white/60 text-slate-400'
                  }`}
                >
                  {autoHeadlightTheme ? 'AUTO: ON' : 'AUTO: OFF'}
                </button>
              </div>
            </div>

            {/* Top Bar Visibility Setting (Slide-In vs Always Visible) */}
            {onToggleTopBarAlwaysVisible && (
              <div
                className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  isLight
                    ? 'bg-[#eae9e3] border-black text-slate-900'
                    : 'bg-[#070b14] border-white/70 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PanelTop
                    className={`w-4 h-4 shrink-0 ${
                      topBarAlwaysVisible
                        ? isLight
                          ? 'text-sky-600'
                          : 'text-cyan-400'
                        : isLight
                        ? 'text-slate-600'
                        : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-gauge font-bold tracking-wide">
                      IVI TOP BAR DISPLAY
                    </div>
                    <div
                      className={`text-[10px] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {topBarAlwaysVisible
                        ? 'Pinned always visible (top volume & clock bar)'
                        : 'Auto-hide slide-down on top edge handle or Home tap'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={onToggleTopBarAlwaysVisible}
                  className={`px-3 py-1.5 rounded-lg border text-[10px] font-gauge font-bold shrink-0 transition-colors ${
                    topBarAlwaysVisible
                      ? isLight
                        ? 'bg-[#a6e62e] border-black text-slate-950'
                        : 'bg-[#b8f23c] border-white text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {topBarAlwaysVisible ? 'ALWAYS VISIBLE' : 'SLIDE-IN'}
                </button>
              </div>
            )}

            {/* Left Pane Visibility Setting (Slide-In vs Always Visible) */}
            {onToggleLeftPaneAlwaysVisible && (
              <div
                className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  isLight
                    ? 'bg-[#eae9e3] border-black text-slate-900'
                    : 'bg-[#070b14] border-white/70 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PanelLeft
                    className={`w-4 h-4 shrink-0 ${
                      leftPaneAlwaysVisible
                        ? isLight
                          ? 'text-sky-600'
                          : 'text-cyan-400'
                        : isLight
                        ? 'text-slate-600'
                        : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-gauge font-bold tracking-wide">
                      IVI LEFT PANE DISPLAY
                    </div>
                    <div
                      className={`text-[10px] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {leftPaneAlwaysVisible
                        ? 'Pinned always visible (10% left rail)'
                        : 'Auto-hide slide-in on left edge handle or Home tap'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={onToggleLeftPaneAlwaysVisible}
                  className={`px-3 py-1.5 rounded-lg border text-[10px] font-gauge font-bold shrink-0 transition-colors ${
                    leftPaneAlwaysVisible
                      ? isLight
                        ? 'bg-[#a6e62e] border-black text-slate-950'
                        : 'bg-[#b8f23c] border-white text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {leftPaneAlwaysVisible ? 'ALWAYS VISIBLE' : 'SLIDE-IN'}
                </button>
              </div>
            )}

            {/* Right Pane Visibility Setting (Slide-In vs Always Visible) */}
            {onToggleRightPaneAlwaysVisible && (
              <div
                className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  isLight
                    ? 'bg-[#eae9e3] border-black text-slate-900'
                    : 'bg-[#070b14] border-white/70 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PanelRight
                    className={`w-4 h-4 shrink-0 ${
                      rightPaneAlwaysVisible
                        ? isLight
                          ? 'text-sky-600'
                          : 'text-cyan-400'
                        : isLight
                        ? 'text-slate-600'
                        : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-gauge font-bold tracking-wide">
                      IVI RIGHT PANE DISPLAY
                    </div>
                    <div
                      className={`text-[10px] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {rightPaneAlwaysVisible
                        ? 'Pinned always visible (10% right rail)'
                        : 'Auto-hide slide-in on edge handle or Home tap'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={onToggleRightPaneAlwaysVisible}
                  className={`px-3 py-1.5 rounded-lg border text-[10px] font-gauge font-bold shrink-0 transition-colors ${
                    rightPaneAlwaysVisible
                      ? isLight
                        ? 'bg-[#a6e62e] border-black text-slate-950'
                        : 'bg-[#b8f23c] border-white text-slate-950'
                      : isLight
                      ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e1e0d9]'
                      : 'bg-slate-900 border-white/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {rightPaneAlwaysVisible ? 'ALWAYS VISIBLE' : 'SLIDE-IN'}
                </button>
              </div>
            )}
          </div>

          {/* Drive Mode Card */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                POWERTRAIN DRIVE MODE
              </span>
              <Car className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((mode) => {
                const isActive = driveMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => onSetDriveMode(mode)}
                    className={`p-3 rounded-xl border flex flex-col items-center justify-center transition-all ${
                      isActive
                        ? mode === 'SPORT'
                          ? 'bg-rose-50 border-rose-500 text-rose-600 shadow-sm'
                          : mode === 'NORMAL'
                          ? isLight
                            ? 'bg-sky-50 border-sky-500 text-sky-700 shadow-sm'
                            : 'bg-blue-950/60 border-blue-500 text-blue-400 shadow-md'
                          : isLight
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm'
                          : 'bg-emerald-950/60 border-emerald-500 text-emerald-400 shadow-md'
                        : isLight
                        ? 'bg-[#eae9e3] border-black text-slate-700 hover:bg-[#e1e0d9]'
                        : 'bg-[#070b14] border-white text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-gauge font-bold text-sm">{mode}</span>
                    <span className="text-[10px] mt-1 opacity-75">
                      {mode === 'ECO' ? 'Range Focus' : mode === 'NORMAL' ? 'Balanced' : 'Full Power'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Regenerative Braking Level */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                REGENERATIVE BRAKING STRENGTH
              </span>
              <Zap className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
            </div>

            <div className="grid grid-cols-4 gap-2">
              {([0, 1, 2, 3] as RegenLevel[]).map((lvl) => {
                const isActive = regenLevel === lvl;
                return (
                  <button
                    key={lvl}
                    onClick={() => onSetRegenLevel(lvl)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center justify-center transition-all ${
                      isActive
                        ? isLight
                          ? 'bg-sky-50 border-sky-500 text-sky-700 shadow-sm'
                          : 'bg-cyan-950/60 border-cyan-400 text-cyan-300 shadow-md'
                        : isLight
                        ? 'bg-[#eae9e3] border-black text-slate-700 hover:bg-[#e1e0d9]'
                        : 'bg-[#070b14] border-white text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-gauge font-bold text-sm">LVL {lvl}</span>
                    <span className="text-[9px] mt-1 opacity-75">
                      {lvl === 0 ? 'Coast' : lvl === 1 ? 'Low' : lvl === 2 ? 'Standard' : '1-Pedal'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Display, Cockpit Themes, Sound & Hardware Column */}
        <div className="col-span-12 lg:col-span-6 space-y-3">
          {/* COCKPIT DISPLAY THEME (5 Themes — Names Only) */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sliders className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
                <span
                  className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  COCKPIT DISPLAY THEME
                </span>
              </div>
              <span
                className={`text-[11px] font-gauge font-bold ${
                  isLight ? 'text-emerald-700' : 'text-lime-400'
                }`}
              >
                {COCKPIT_CLUSTER_THEMES.find((t) => t.id === cockpitClusterTheme)?.label || 'Lime Pulse'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COCKPIT_CLUSTER_THEMES.map((item) => {
                const isSelected = cockpitClusterTheme === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSetCockpitClusterTheme(item.id)}
                    className={`px-3.5 py-3 rounded-xl border flex items-center justify-between gap-2 text-left transition-all whitespace-nowrap ${
                      isSelected
                        ? isLight
                          ? 'bg-[#a6e62e] border-black text-slate-950 shadow-sm font-bold'
                          : 'bg-[#b8f23c] border-white text-slate-950 shadow-md font-bold'
                        : isLight
                        ? 'bg-[#eae9e3] border-black text-slate-800 hover:bg-[#e1e0d9]'
                        : 'bg-[#070b14] border-white/70 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-gauge text-xs font-bold tracking-wide">{item.label}</span>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-slate-950" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Display Brightness */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                DISPLAY LUMINANCE (BACKLIGHT)
              </span>
              <Sun className="w-4 h-4 text-amber-500" />
            </div>

            <div className="flex items-center gap-4 my-2">
              <input
                type="range"
                min="20"
                max="100"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-sky-600 h-2 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
              />
              <span
                className={`text-xs font-gauge font-bold w-12 ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {brightness}%
              </span>
            </div>
            <span
              className={`text-[11px] block ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Hardware target: &gt;500 nits IVI / &gt;600 nits Cluster for direct sunlight legibility.
            </span>
          </div>

          {/* Safety Alert Chime (Section 3.3) */}
          <div
            className={`p-4 rounded-2xl border shadow-sm transition-all ${
              isLight
                ? 'bg-[#f5f4ef] border-black'
                : 'bg-[#0b101c] border-white shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                INDEPENDENT SAFETY CHIME SPEAKER (RFQ 3.3)
              </span>
              <Volume2 className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
            </div>

            <p
              className={`text-xs mb-3 leading-relaxed ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Dedicated secondary buzzer ensures turn signal clicks and seatbelt alerts remain audible if the Android media stack freezes.
            </p>

            <div
              className={`flex items-center justify-between p-3 rounded-xl border ${
                isLight
                  ? 'bg-[#eae9e3] border-black'
                  : 'bg-[#070b14] border-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-500" />
                <span
                  className={`text-xs ${isLight ? 'text-slate-900' : 'text-slate-200'}`}
                >
                  Secondary 85dB Piezoceramic Chime
                </span>
              </div>
              <button
                onClick={testSecondaryBuzzer}
                className={`font-gauge text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  isLight
                    ? 'bg-[#f5f4ef] hover:bg-[#e1e0d9] text-sky-700 border-black shadow-xs'
                    : 'bg-slate-800 hover:bg-slate-700 text-cyan-400 border-white'
                }`}
              >
                {soundTestPlayed ? 'CHIME SOUNDING...' : 'TEST CHIME'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
