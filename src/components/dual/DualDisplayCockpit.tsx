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
  RegenLevel,
  TelltaleState,
  ProjectionStatus,
  StreamingMusicApp,
  CockpitClusterTheme,
  ClusterNavLayout,
  COCKPIT_CLUSTER_THEMES,
  TelemetrySnapshot,
} from '../../types/telemetry';
import { useTheme } from '../../context/ThemeContext';
import { Flame } from 'lucide-react';

interface DualDisplayCockpitProps {
  bms: BmsData;
  motorTelemetry: MotorTelemetry;
  vehicleTrip: VehicleTripData;
  history: TelemetrySnapshot[];
  gear: Gear;
  driveMode: DriveMode;
  regenLevel: RegenLevel;
  headlightsOn: boolean;
  autoHeadlightTheme: boolean;
  topBarAlwaysVisible: boolean;
  leftPaneAlwaysVisible: boolean;
  rightPaneAlwaysVisible: boolean;
  telltales: TelltaleState;
  projection: ProjectionStatus;
  cockpitClusterTheme: CockpitClusterTheme;
  clusterNavLayout: ClusterNavLayout;
  clusterMapsEnabled: boolean;
  systemVolume: number;
  isSystemMuted: boolean;
  fmStationIndex: number;
  streamingApp: StreamingMusicApp;
  trackIndex: number;
  isFlashing: boolean;
  isPlayingMedia: boolean;
  isIviCrashed: boolean;
  onSetDriveMode: (mode: DriveMode) => void;
  onSetRegenLevel: (level: RegenLevel) => void;
  onSetCockpitClusterTheme: (theme: CockpitClusterTheme) => void;
  onToggleHeadlights: () => void;
  onToggleAutoHeadlightTheme: () => void;
  onToggleTopBarAlwaysVisible: () => void;
  onToggleLeftPaneAlwaysVisible: () => void;
  onToggleRightPaneAlwaysVisible: () => void;
  onToggleClusterMaps: () => void;
  onToggleClusterNavFull: () => void;
  onStepVolume: (delta: number) => void;
  onToggleMute: () => void;
  onTogglePlayMedia: () => void;
  onNextMedia: () => void;
  onPrevMedia: () => void;
  onSelectFmStation: (idx: number) => void;
  onSelectStreamingApp: (app: StreamingMusicApp) => void;
  onResetTrip: () => void;
  onStartCarPlay: () => void;
  onStartAndroidAuto: () => void;
  onDisconnectProjection: () => void;
  onNavigateToIviScreen: (
    screen: 'dashboard' | 'navigation' | 'telemetry' | 'settings' | 'camera' | 'projection'
  ) => void;
  onToggleDriveMode: () => void;
  onRecoverIvi: () => void;
  iviContent?: React.ReactNode;
  iviModeLabel?: string;
  iviRotationDeg?: 0 | 180;
  onResetIviRotation?: () => void;
}

export const DualDisplayCockpit: React.FC<DualDisplayCockpitProps> = ({
  bms,
  motorTelemetry,
  vehicleTrip,
  history,
  gear,
  driveMode,
  regenLevel,
  headlightsOn,
  autoHeadlightTheme,
  topBarAlwaysVisible,
  leftPaneAlwaysVisible,
  rightPaneAlwaysVisible,
  telltales,
  projection,
  cockpitClusterTheme,
  clusterNavLayout,
  clusterMapsEnabled,
  systemVolume,
  isSystemMuted,
  fmStationIndex,
  streamingApp,
  trackIndex,
  isFlashing,
  isPlayingMedia,
  isIviCrashed,
  onSetDriveMode,
  onSetRegenLevel,
  onSetCockpitClusterTheme,
  onToggleHeadlights,
  onToggleAutoHeadlightTheme,
  onToggleTopBarAlwaysVisible,
  onToggleLeftPaneAlwaysVisible,
  onToggleRightPaneAlwaysVisible,
  onToggleClusterMaps,
  onToggleClusterNavFull,
  onStepVolume,
  onToggleMute,
  onTogglePlayMedia,
  onNextMedia,
  onPrevMedia,
  onSelectFmStation,
  onSelectStreamingApp,
  onResetTrip,
  onStartCarPlay,
  onStartAndroidAuto,
  onDisconnectProjection,
  onNavigateToIviScreen,
  onToggleDriveMode,
  onRecoverIvi,
  iviContent,
  iviModeLabel,
  iviRotationDeg = 0,
  onResetIviRotation,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      className={`w-full flex-1 flex flex-col p-2.5 gap-2.5 overflow-y-auto select-none font-sans transition-colors duration-300 ${
        isLight ? 'bg-[#e6e5df]' : 'bg-[#04060b]'
      }`}
    >
      {/* Screen 1: 8.9-Inch Digital Instrument Cluster */}
      <div
        className={`flex flex-col rounded-2xl overflow-hidden border shadow-xl relative ${
          isLight ? 'border-black bg-slate-900' : 'border-white bg-black'
        }`}
      >
        <div
          className={`px-4 py-1 flex items-center justify-between text-[10px] font-gauge border-b ${
            isLight
              ? 'bg-slate-800 text-slate-300 border-slate-700'
              : 'bg-[#080d17] text-slate-400 border-white/40'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <img
              src="/assets/branding/app-mark-transparent.png"
              alt="Ishmin Motors"
              className="w-3.5 h-3.5 object-contain select-none"
            />
            <strong className="text-white tracking-wider">CLUSTER · 7.0&quot; NON-TOUCH (MICRO-HDMI)</strong>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-telemetry text-[9px] px-1.5 py-0.5 rounded bg-slate-900/80 border border-slate-700 text-cyan-300">
              {iviRotationDeg === 180 ? '-d 2 lock 3 · 180° SYNC' : '-d 2 lock 1'}
            </span>
            <span className="font-mono-telemetry text-lime-400">
              {(COCKPIT_CLUSTER_THEMES.find((t) => t.id === cockpitClusterTheme)?.label || 'Lime Pulse').toUpperCase()} · {clusterNavLayout.toUpperCase()} · v0.3
            </span>
          </div>
        </div>

        <div
          className={`w-full h-[450px] relative transition-transform duration-300 ${
            iviRotationDeg === 180 ? 'rotate-180' : ''
          }`}
        >
          <InstrumentCluster
            telltales={telltales}
            bms={bms}
            motorTelemetry={motorTelemetry}
            vehicleTrip={vehicleTrip}
            gear={gear}
            driveMode={driveMode}
            isFlashing={isFlashing}
            cockpitClusterTheme={cockpitClusterTheme}
            clusterNavLayout={clusterNavLayout}
            clusterMapsEnabled={clusterMapsEnabled}
          />
        </div>
      </div>

      {/* Screen 2: 7-Inch Primary IVI Screen (25% | 50% | 25%) */}
      <div
        className={`flex flex-col rounded-2xl overflow-hidden border shadow-xl relative ${
          isLight ? 'border-black bg-[#ecebe6]' : 'border-white bg-black'
        }`}
      >
        <div
          className={`px-4 py-1 flex items-center justify-between text-[10px] font-gauge border-b ${
            isLight
              ? 'bg-[#f2f1ec] text-slate-800 border-black'
              : 'bg-[#080d17] text-slate-400 border-white'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <img
              src="/assets/branding/app-mark-transparent.png"
              alt="Ishmin Motors"
              className="w-3.5 h-3.5 object-contain select-none"
            />
            <strong className={isLight ? 'text-slate-900' : 'text-white'}>
              IVI · 7.0&quot; TOUCH (DSI RIBBON)
            </strong>
          </div>
          <div className="flex items-center gap-2">
            {iviRotationDeg === 180 && onResetIviRotation && (
              <button
                type="button"
                onClick={onResetIviRotation}
                className="px-2 py-0.5 rounded bg-[#a6e62e] text-slate-950 font-gauge font-bold text-[9px] hover:opacity-90"
              >
                180° ROTATED · RESET 0°
              </button>
            )}
            <span className="font-mono-telemetry text-sky-600">
              {iviModeLabel ||
                `${leftPaneAlwaysVisible ? '10%' : 'AUTO'} | ${
                  100 - (leftPaneAlwaysVisible ? 10 : 0) - (rightPaneAlwaysVisible ? 10 : 0)
                }% | ${rightPaneAlwaysVisible ? '10%' : 'AUTO'} · emteria.OS`}
            </span>
          </div>
        </div>

        <div
          className={`w-full h-[450px] relative overflow-hidden transition-transform duration-300 ${
            iviRotationDeg === 180 ? 'rotate-180' : ''
          }`}
        >
          {iviContent ?? (
            <IviDashboard
              bms={bms}
              motorTelemetry={motorTelemetry}
              vehicleTrip={vehicleTrip}
              history={history}
              gear={gear}
              driveMode={driveMode}
              regenLevel={regenLevel}
              headlightsOn={headlightsOn}
              autoHeadlightTheme={autoHeadlightTheme}
              topBarAlwaysVisible={topBarAlwaysVisible}
              leftPaneAlwaysVisible={leftPaneAlwaysVisible}
              rightPaneAlwaysVisible={rightPaneAlwaysVisible}
              projection={projection}
              cockpitClusterTheme={cockpitClusterTheme}
              clusterNavLayout={clusterNavLayout}
              clusterMapsEnabled={clusterMapsEnabled}
              systemVolume={systemVolume}
              isSystemMuted={isSystemMuted}
              fmStationIndex={fmStationIndex}
              streamingApp={streamingApp}
              trackIndex={trackIndex}
              isPlayingMedia={isPlayingMedia}
              onSetDriveMode={onSetDriveMode}
              onSetRegenLevel={onSetRegenLevel}
              onSetCockpitClusterTheme={onSetCockpitClusterTheme}
              onToggleHeadlights={onToggleHeadlights}
              onToggleAutoHeadlightTheme={onToggleAutoHeadlightTheme}
              onToggleTopBarAlwaysVisible={onToggleTopBarAlwaysVisible}
              onToggleLeftPaneAlwaysVisible={onToggleLeftPaneAlwaysVisible}
              onToggleRightPaneAlwaysVisible={onToggleRightPaneAlwaysVisible}
              onToggleClusterMaps={onToggleClusterMaps}
              onToggleClusterNavFull={onToggleClusterNavFull}
              onStepVolume={onStepVolume}
              onToggleMute={onToggleMute}
              onTogglePlayMedia={onTogglePlayMedia}
              onNextMedia={onNextMedia}
              onPrevMedia={onPrevMedia}
              onSelectFmStation={onSelectFmStation}
              onSelectStreamingApp={onSelectStreamingApp}
              onResetTrip={onResetTrip}
              onStartCarPlay={onStartCarPlay}
              onStartAndroidAuto={onStartAndroidAuto}
              onDisconnectProjection={onDisconnectProjection}
              onNavigateTo={onNavigateToIviScreen}
              onToggleDriveMode={onToggleDriveMode}
            />
          )}

          {/* Simulated Crash Overlay when fallback IviDashboard is rendered directly */}
          {!iviContent && isIviCrashed && (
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
