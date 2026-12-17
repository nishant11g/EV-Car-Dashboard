/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Dual Display Testing Cockpit (8.9" Cluster + 7" IVI)
 */

import React from 'react';
import { InstrumentCluster } from '../cluster/InstrumentCluster';
import { IviDashboard } from '../ivi/IviDashboard';
import {
  BmsData,
  MotorTelemetry,
  VehicleTripData,
  Gear,
  DriveMode,
  TelltaleState,
  ProjectionStatus,
  StreamingMusicApp,
} from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import { Flame } from 'lucide-react';

interface DualDisplayCockpitProps {
  bms: BmsData;
  motorTelemetry: MotorTelemetry;
  vehicleTrip: VehicleTripData;
  gear: Gear;
  driveMode: DriveMode;
  telltales: TelltaleState;
  projection: ProjectionStatus;
  clusterMapsEnabled: boolean;
  systemVolume: number;
  isSystemMuted: boolean;
  fmStationIndex: number;
  streamingApp: StreamingMusicApp;
  trackIndex: number;
  isFlashing: boolean;
  isPlayingMedia: boolean;
  isIviCrashed: boolean;
  onToggleClusterMaps: () => void;
  onStepVolume: (delta: number) => void;
  onToggleMute: () => void;
  onTogglePlayMedia: () => void;
  onNextMedia: () => void;
  onPrevMedia: () => void;
  onSelectFmStation: (idx: number) => void;
  onSelectStreamingApp: (app: StreamingMusicApp) => void;
  onStartCarPlay: () => void;
  onStartAndroidAuto: () => void;
  onDisconnectProjection: () => void;
  onNavigateToIviScreen: (
    screen: 'dashboard' | 'navigation' | 'telemetry' | 'settings' | 'camera' | 'projection'
  ) => void;
  onToggleDriveMode: () => void;
  onRecoverIvi: () => void;
}

export const DualDisplayCockpit: React.FC<DualDisplayCockpitProps> = ({
  bms,
  motorTelemetry,
  vehicleTrip,
  gear,
  driveMode,
  telltales,
  projection,
  clusterMapsEnabled,
  systemVolume,
  isSystemMuted,
  fmStationIndex,
  streamingApp,
  trackIndex,
  isFlashing,
  isPlayingMedia,
  isIviCrashed,
  onToggleClusterMaps,
  onStepVolume,
  onToggleMute,
  onTogglePlayMedia,
  onNextMedia,
  onPrevMedia,
  onSelectFmStation,
  onSelectStreamingApp,
  onStartCarPlay,
  onStartAndroidAuto,
  onDisconnectProjection,
  onNavigateToIviScreen,
  onToggleDriveMode,
  onRecoverIvi,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      className={`w-full flex-1 flex flex-col p-2.5 gap-2.5 overflow-y-auto select-none font-sans transition-colors duration-300 ${
        isLight ? 'bg-[#edf2f7]' : 'bg-[#04060b]'
      }`}
    >
      {/* Screen 1: 8.9-Inch Digital Instrument Cluster */}
      <div
        className={`flex flex-col rounded-2xl overflow-hidden border shadow-xl relative ${
          isLight ? 'border-slate-300 bg-slate-900' : 'border-slate-800 bg-black'
        }`}
      >
        <div
          className={`px-4 py-1 flex items-center justify-between text-[10px] font-gauge border-b ${
            isLight
              ? 'bg-slate-800 text-slate-300 border-slate-700'
              : 'bg-[#080d17] text-slate-400 border-slate-800'
          }`}
        >
          <strong className="text-white tracking-wider">CLUSTER · 8.9 INCH</strong>
          <span className="font-mono-telemetry text-cyan-400">
            {clusterMapsEnabled ? 'MAPS ACTIVE' : 'STANDARD'}
          </span>
        </div>

        <div className="w-full h-[350px] relative">
          <InstrumentCluster
            telltales={telltales}
            bms={bms}
            motorTelemetry={motorTelemetry}
            vehicleTrip={vehicleTrip}
            gear={gear}
            driveMode={driveMode}
            isFlashing={isFlashing}
            clusterMapsEnabled={clusterMapsEnabled}
          />
        </div>
      </div>

      {/* Screen 2: 7-Inch Primary IVI Screen (25% | 50% | 25%) */}
      <div
        className={`flex flex-col rounded-2xl overflow-hidden border shadow-xl relative ${
          isLight ? 'border-slate-300 bg-white' : 'border-slate-800 bg-black'
        }`}
      >
        <div
          className={`px-4 py-1 flex items-center justify-between text-[10px] font-gauge border-b ${
            isLight
              ? 'bg-white text-slate-700 border-slate-200'
              : 'bg-[#080d17] text-slate-400 border-slate-800'
          }`}
        >
          <strong className={isLight ? 'text-slate-900' : 'text-white'}>
            IVI · 7 INCH
          </strong>
          <span className="font-mono-telemetry text-sky-500">25% | 50% | 25%</span>
        </div>

        <div className="w-full h-[420px] relative">
          <IviDashboard
            bms={bms}
            motorTelemetry={motorTelemetry}
            vehicleTrip={vehicleTrip}
            gear={gear}
            driveMode={driveMode}
            projection={projection}
            clusterMapsEnabled={clusterMapsEnabled}
            systemVolume={systemVolume}
            isSystemMuted={isSystemMuted}
            fmStationIndex={fmStationIndex}
            streamingApp={streamingApp}
            trackIndex={trackIndex}
            isPlayingMedia={isPlayingMedia}
            onToggleClusterMaps={onToggleClusterMaps}
            onStepVolume={onStepVolume}
            onToggleMute={onToggleMute}
            onTogglePlayMedia={onTogglePlayMedia}
            onNextMedia={onNextMedia}
            onPrevMedia={onPrevMedia}
            onSelectFmStation={onSelectFmStation}
            onSelectStreamingApp={onSelectStreamingApp}
            onStartCarPlay={onStartCarPlay}
            onStartAndroidAuto={onStartAndroidAuto}
            onDisconnectProjection={onDisconnectProjection}
            onNavigateTo={onNavigateToIviScreen}
            onToggleDriveMode={onToggleDriveMode}
          />

          {/* Simulated Crash Overlay (Cluster above stays running) */}
          {isIviCrashed && (
            <div className="absolute inset-0 bg-black/90 backdrop-blur-md z-40 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-950/80 border border-rose-500/50 flex items-center justify-center text-rose-400 mb-3 animate-bounce">
                <Flame className="w-7 h-7" />
              </div>
              <h3 className="text-base font-gauge font-bold text-white mb-2">
                IVI SYSTEM EXCEPTION — CLUSTER ISOLATED
              </h3>
              <button
                onClick={onRecoverIvi}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs px-5 py-2.5 rounded-xl font-bold transition-colors shadow-lg"
              >
                RESTORE IVI
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
