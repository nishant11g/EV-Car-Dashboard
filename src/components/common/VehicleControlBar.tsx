/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Vehicle & Bench Simulator Control Bar
 * Note: CAN Matrix & Virtual Display Specs moved to Artifacts.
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
  Flame
} from 'lucide-react';

interface VehicleControlBarProps {
  speed: number;
  gear: Gear;
  driveMode: DriveMode;
  telltales: TelltaleState;
  isIviCrashed: boolean;
  onSpeedChange: (speed: number) => void;
  onGearChange: (gear: Gear) => void;
  onToggleLeftIndicator: () => void;
  onToggleRightIndicator: () => void;
  onToggleHazards: () => void;
  onToggleHighBeam: () => void;
  onToggleFogLamps: () => void;
  onToggleSeatbelt: () => void;
  onToggleDoorAjar: () => void;
  onToggleCriticalFault: () => void;
  onToggleIviCrash: () => void;
}

export const VehicleControlBar: React.FC<VehicleControlBarProps> = ({
  speed,
  gear,
  telltales,
  isIviCrashed,
  onSpeedChange,
  onGearChange,
  onToggleLeftIndicator,
  onToggleRightIndicator,
  onToggleHazards,
  onToggleHighBeam,
  onToggleFogLamps,
  onToggleSeatbelt,
  onToggleDoorAjar,
  onToggleCriticalFault,
  onToggleIviCrash,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      className={`w-full backdrop-blur-md border-t px-4 py-2 flex items-center justify-between gap-3 text-xs z-30 select-none transition-colors duration-300 ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-800 shadow-sm'
          : 'bg-[#050811]/95 border-slate-800/90 text-white'
      }`}
    >
      {/* 1. Gear Selector */}
      <div
        className={`flex items-center gap-1.5 p-1 rounded-xl border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <span className="text-[10px] font-gauge font-bold px-1 text-slate-500">GEAR</span>
        {(['P', 'R', 'N', 'D'] as Gear[]).map((g) => (
          <button
            key={g}
            onClick={() => onGearChange(g)}
            className={`w-7 h-7 rounded-lg font-gauge font-bold text-xs transition-all ${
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
        className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border flex-1 max-w-xs ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <Sliders className={`w-3.5 h-3.5 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
        <span className="text-[10px] font-gauge font-bold text-slate-400">SPEED</span>
        <input
          type="range"
          min="0"
          max="160"
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-full accent-sky-600 h-1.5 bg-slate-200 dark:bg-slate-800 rounded cursor-pointer"
        />
        <span className="font-gauge font-bold w-10 text-right tabular-nums">
          {Math.round(speed)}
        </span>
      </div>

      {/* 3. Indicators & Lights */}
      <div
        className={`flex items-center gap-1.5 p-1 rounded-xl border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <button
          onClick={onToggleLeftIndicator}
          className={`px-2 py-1 rounded text-[11px] font-gauge transition-colors ${
            telltales.leftIndicator
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          &lt;&lt; L
        </button>
        <button
          onClick={onToggleHazards}
          className={`px-2 py-1 rounded text-[11px] font-gauge transition-colors ${
            telltales.leftIndicator && telltales.rightIndicator
              ? 'bg-amber-100 text-amber-800 border border-amber-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          HAZARD
        </button>
        <button
          onClick={onToggleRightIndicator}
          className={`px-2 py-1 rounded text-[11px] font-gauge transition-colors ${
            telltales.rightIndicator
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          R &gt;&gt;
        </button>

        <div className="h-4 w-[1px] mx-0.5 bg-slate-300 dark:bg-slate-800" />

        <button
          onClick={onToggleHighBeam}
          className={`p-1.5 rounded transition-colors ${
            telltales.highBeam ? 'bg-blue-100 text-blue-800 border border-blue-300' : 'text-slate-500'
          }`}
          title="High Beam"
        >
          <Lightbulb className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleFogLamps}
          className={`p-1.5 rounded transition-colors ${
            telltales.fogLamps ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'text-slate-500'
          }`}
          title="Fog Lamps"
        >
          <Radio className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4. Seatbelt, Door & Fault */}
      <div
        className={`flex items-center gap-1.5 p-1 rounded-xl border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a0f1b] border-slate-800'
        }`}
      >
        <button
          onClick={onToggleSeatbelt}
          className={`px-2 py-1 rounded text-[10px] font-gauge transition-colors ${
            telltales.seatbeltReminder
              ? 'bg-rose-100 text-rose-800 border border-rose-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          SEATBELT
        </button>
        <button
          onClick={onToggleDoorAjar}
          className={`px-2 py-1 rounded text-[10px] font-gauge transition-colors ${
            telltales.doorAjar
              ? 'bg-rose-100 text-rose-800 border border-rose-300 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <DoorOpen className="w-3 h-3 inline mr-1" />
          DOOR
        </button>
        <button
          onClick={onToggleCriticalFault}
          className={`px-2 py-1 rounded text-[10px] font-gauge transition-colors ${
            telltales.hvFault
              ? 'bg-rose-600 text-white animate-pulse font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          FAULT
        </button>
      </div>

      {/* 5. IVI Crash Test */}
      <button
        onClick={onToggleIviCrash}
        className={`px-3 py-1.5 rounded-xl text-xs font-gauge font-bold border transition-all flex items-center gap-1.5 ${
          isIviCrashed
            ? 'bg-rose-900 text-white border-rose-500 animate-pulse'
            : isLight
            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
        }`}
      >
        <Flame className={`w-3.5 h-3.5 ${isIviCrashed ? 'text-white' : 'text-rose-500'}`} />
        <span>{isIviCrashed ? 'RECOVER IVI' : 'CRASH IVI'}</span>
      </button>
    </div>
  );
};
