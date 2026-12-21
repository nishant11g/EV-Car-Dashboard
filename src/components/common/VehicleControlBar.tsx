/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - Web Prototype Bench Simulator Control Bar
 * (Hidden automatically on deployed Android / emteria.OS Raspberry Pi 4B APK)
 */

import React from 'react';
import { Gear, DriveMode, TelltaleState } from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import {
  Sliders,
  AlertTriangle,
  Lightbulb,
  Radio,
  DoorOpen,
  Flame,
  Laptop,
  Usb,
} from 'lucide-react';

interface VehicleControlBarProps {
  speed: number;
  gear: Gear;
  driveMode: DriveMode;
  telltales: TelltaleState;
  isIviCrashed: boolean;
  isLaptopUsbConnected?: boolean;
  isPhoneUsbConnected?: boolean;
  onSpeedChange: (speed: number) => void;
  onGearChange: (gear: Gear) => void;
  onToggleLeftIndicator: () => void;
  onToggleRightIndicator: () => void;
  onToggleHazards: () => void;
  onToggleHeadlights: () => void;
  onToggleHighBeam: () => void;
  onToggleFogLamps: () => void;
  onToggleSeatbelt: () => void;
  onToggleDoorAjar: () => void;
  onToggleCriticalFault: () => void;
  onToggleIviCrash: () => void;
  onToggleLaptopUsb?: () => void;
  onTogglePhoneUsb?: () => void;
}

export const VehicleControlBar: React.FC<VehicleControlBarProps> = ({
  speed,
  gear,
  telltales,
  isIviCrashed,
  isLaptopUsbConnected = false,
  isPhoneUsbConnected = false,
  onSpeedChange,
  onGearChange,
  onToggleLeftIndicator,
  onToggleRightIndicator,
  onToggleHazards,
  onToggleHeadlights,
  onToggleHighBeam,
  onToggleFogLamps,
  onToggleSeatbelt,
  onToggleDoorAjar,
  onToggleCriticalFault,
  onToggleIviCrash,
  onToggleLaptopUsb,
  onTogglePhoneUsb,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      className={`w-full backdrop-blur-md border-t px-3 py-1.5 flex items-center justify-between gap-2 text-xs z-30 select-none transition-colors duration-300 overflow-x-auto ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-800 shadow-sm'
          : 'bg-[#050811]/95 border-slate-800/90 text-white'
      }`}
    >
      {/* 1. Gear Selector */}
      <div
        className={`flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <span className="text-[10px] font-gauge font-bold px-1 text-slate-500">GEAR</span>
        {(['P', 'R', 'N', 'D'] as Gear[]).map((g) => (
          <button
            key={g}
            onClick={() => onGearChange(g)}
            className={`w-6 h-6 rounded-lg font-gauge font-bold text-xs transition-all ${
              gear === g
                ? g === 'P'
                  ? 'bg-slate-700 text-white'
                  : g === 'R'
                  ? 'bg-amber-600 text-white'
                  : isLight
                  ? 'bg-sky-600 text-white'
                  : 'bg-cyan-600 text-white'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* 2. Speed Slider */}
      <div
        className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border flex-1 min-w-[150px] max-w-[230px] ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <Sliders className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
        <input
          type="range"
          min="0"
          max="160"
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-full accent-sky-600 h-1.5 bg-slate-200 dark:bg-slate-800 rounded cursor-pointer"
        />
        <span className="font-gauge font-bold w-8 text-right tabular-nums">
          {Math.round(speed)}
        </span>
      </div>

      {/* 3. Indicators & Lights */}
      <div
        className={`flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <button
          onClick={onToggleLeftIndicator}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.leftIndicator
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          &lt;&lt; L
        </button>
        <button
          onClick={onToggleHazards}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.leftIndicator && telltales.rightIndicator
              ? 'bg-amber-100 text-amber-800 border border-amber-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
          title="Parking / Hazard Flasher Lights"
        >
          PARK/HAZ
        </button>
        <button
          onClick={onToggleRightIndicator}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.rightIndicator
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          R &gt;&gt;
        </button>
        <button
          onClick={onToggleHeadlights}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge flex items-center gap-1 ${
            telltales.lowBeam || telltales.highBeam
              ? 'bg-emerald-600 text-white border border-emerald-400 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
          title="Headlights ON (Dark Theme) / OFF (Light Theme)"
        >
          <Lightbulb className="w-3 h-3" />
          <span>LIGHTS</span>
        </button>
        <button
          onClick={onToggleHighBeam}
          className={`p-1 rounded ${
            telltales.highBeam ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'text-slate-500'
          }`}
          title="High Beam"
        >
          <Lightbulb className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleFogLamps}
          className={`p-1 rounded ${
            telltales.fogLamps ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'text-slate-500'
          }`}
          title="Fog Lamps"
        >
          <Radio className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4. Seatbelt, Door & Fault */}
      <div
        className={`flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <button
          onClick={onToggleSeatbelt}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.seatbeltReminder
              ? 'bg-rose-100 text-rose-800 border border-rose-300 font-bold'
              : 'text-slate-500'
          }`}
        >
          BELT
        </button>
        <button
          onClick={onToggleDoorAjar}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.doorAjar
              ? 'bg-rose-100 text-rose-800 border border-rose-300 font-bold'
              : 'text-slate-500'
          }`}
        >
          <DoorOpen className="w-3 h-3 inline mr-0.5" />
          DOOR
        </button>
        <button
          onClick={onToggleCriticalFault}
          className={`px-1.5 py-1 rounded text-[10px] font-gauge ${
            telltales.hvFault
              ? 'bg-rose-600 text-white animate-pulse font-bold'
              : 'text-slate-500'
          }`}
        >
          <AlertTriangle className="w-3 h-3 inline mr-0.5" />
          HV
        </button>
      </div>

      {/* 5. Bench USB Port Simulators (Test USB Phone Android Auto & USB Laptop Admin) */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onTogglePhoneUsb && (
          <button
            onClick={onTogglePhoneUsb}
            className={`px-2 py-1.5 rounded-xl text-[10px] font-gauge font-bold border transition-all flex items-center gap-1 ${
              isPhoneUsbConnected
                ? 'bg-emerald-600 text-white border-emerald-400'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title="Simulate Plugging Android Phone into Vehicle USB Port (Starts Android Auto)"
          >
            <Usb className="w-3 h-3" />
            <span>{isPhoneUsbConnected ? 'USB AA: ON' : 'USB PHONE'}</span>
          </button>
        )}

        {onToggleLaptopUsb && (
          <button
            onClick={onToggleLaptopUsb}
            className={`px-2 py-1.5 rounded-xl text-[10px] font-gauge font-bold border transition-all flex items-center gap-1 ${
              isLaptopUsbConnected
                ? 'bg-amber-600 text-white border-amber-400'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title="Simulate Connecting Laptop via USB Port (Unlocks Admin Console)"
          >
            <Laptop className="w-3 h-3" />
            <span>{isLaptopUsbConnected ? 'USB ADMIN: ON' : 'USB LAPTOP'}</span>
          </button>
        )}

        <button
          onClick={onToggleIviCrash}
          className={`px-2 py-1.5 rounded-xl text-[10px] font-gauge font-bold border transition-all flex items-center gap-1 ${
            isIviCrashed
              ? 'bg-rose-900 text-white border-rose-500 animate-pulse'
              : isLight
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
          }`}
        >
          <Flame className={`w-3 h-3 ${isIviCrashed ? 'text-white' : 'text-rose-500'}`} />
          <span>{isIviCrashed ? 'RECOVER' : 'CRASH'}</span>
        </button>
      </div>
    </div>
  );
};
