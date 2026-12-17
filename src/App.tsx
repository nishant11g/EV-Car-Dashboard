/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Master Application
 * 7" IVI (25/50/25) + 8.9" Digital Instrument Cluster
 * Note: Vendor Specs, CAN Matrix & Virtual Display Specs live in Artifacts.
 * Cloud Sync & Circuit EDA are hidden from deployed vehicle UI and accessible only in Laptop/Admin mode.
 */

import React, { useState, useEffect } from 'react';
import { telemetryService } from './services/telemetrySimulator';
import { InstrumentCluster } from './components/cluster/InstrumentCluster';
import { IviDashboard } from './components/ivi/IviDashboard';
import { NavigationScreen } from './components/ivi/NavigationScreen';
import { TelemetryScreen } from './components/ivi/TelemetryScreen';
import { SettingsScreen } from './components/ivi/SettingsScreen';
import { ReverseCameraScreen } from './components/ivi/ReverseCameraScreen';
import { ProjectionScreen } from './components/ivi/ProjectionScreen';
import { CloudDbSyncScreen } from './components/ivi/CloudDbSyncScreen';
import { CircuitLayoutScreen } from './components/ivi/CircuitLayoutScreen';
import { DualDisplayCockpit } from './components/dual/DualDisplayCockpit';
import { VehicleControlBar } from './components/common/VehicleControlBar';
import {
  Monitor,
  Tv,
  LayoutGrid,
  ExternalLink,
  Flame,
  Laptop,
  Lock,
  Cloud,
  FileCode,
  X
} from 'lucide-react';
import { useTheme } from './context/ThemeContext';

type UserIviScreen = 'dashboard' | 'navigation' | 'telemetry' | 'settings' | 'camera' | 'projection';
type AdminToolScreen = 'none' | 'clouddb' | 'circuit';

export default function App() {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [isStandaloneCluster, setIsStandaloneCluster] = useState<boolean>(() => {
    return window.location.search.includes('mode=cluster_standalone');
  });

  // Laptop / Admin mode: hidden from regular deployed users; enabled via ?admin=true or Laptop Admin connect
  const [isAdminSession, setIsAdminSession] = useState<boolean>(() => {
    return (
      window.location.search.includes('admin=true') ||
      window.location.search.includes('laptop=true')
    );
  });
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);
  const [adminPasscode, setAdminPasscode] = useState<string>('');
  const [adminError, setAdminError] = useState<string>('');
  const [adminScreen, setAdminScreen] = useState<AdminToolScreen>('none');

  // Master view state: 'dual' | 'ivi' | 'cluster'
  const [viewMode, setViewMode] = useState<'dual' | 'ivi' | 'cluster'>('dual');

  // Active User IVI Screen
  const [iviScreen, setIviScreen] = useState<UserIviScreen>('dashboard');

  // Re-render on telemetry updates
  const [, setTick] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = telemetryService.subscribe(() => {
      setTick((prev) => prev + 1);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Auto-switch to Reverse Camera on Gear R
  useEffect(() => {
    if (telemetryService.gear === 'R') {
      setIviScreen('camera');
    } else if (iviScreen === 'camera') {
      setIviScreen('dashboard');
    }
  }, [telemetryService.gear, iviScreen]);

  const handlePopoutCluster = () => {
    const popoutUrl = `${window.location.origin}${window.location.pathname}?mode=cluster_standalone`;
    window.open(
      popoutUrl,
      'IshminClusterWindow',
      'width=1280,height=520,menubar=no,toolbar=no,location=no,status=no'
    );
  };

  const handleAdminConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasscode.trim() === 'ishmin-admin' || adminPasscode.trim() === '1234' || adminPasscode.trim() === '') {
      setIsAdminSession(true);
      setIsAdminModalOpen(false);
      setAdminError('');
      setAdminPasscode('');
    } else {
      setAdminError('Invalid passcode');
    }
  };

  // Standalone Cluster Window
  if (isStandaloneCluster) {
    return (
      <div className="w-screen h-screen bg-black overflow-hidden flex flex-col justify-between">
        <div className="flex-1 w-full h-full">
          <InstrumentCluster
            telltales={telemetryService.telltales}
            bms={telemetryService.bms}
            motorTelemetry={telemetryService.motorTelemetry}
            vehicleTrip={telemetryService.vehicleTrip}
            gear={telemetryService.gear}
            driveMode={telemetryService.driveMode}
            isFlashing={telemetryService.getIndicatorFlash()}
            clusterMapsEnabled={telemetryService.clusterMapsEnabled}
          />
        </div>
        <div className="bg-[#050811] px-4 py-1 flex items-center justify-between text-[11px] text-slate-500 font-mono-telemetry border-t border-slate-900">
          <span>CLUSTER · 8.9 INCH</span>
          <button
            onClick={() => {
              window.history.replaceState({}, '', window.location.pathname);
              setIsStandaloneCluster(false);
            }}
            className="text-cyan-400 hover:underline"
          >
            Cockpit View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-screen h-screen flex flex-col justify-between overflow-hidden select-none font-sans transition-colors duration-300 ${
        isLight ? 'bg-[#edf2f7] text-slate-800' : 'bg-[#04060b] text-white'
      }`}
    >
      {/* ================= OUTER WORKBENCH HEADER ================= */}
      <header
        className={`px-4 py-2 border-b flex items-center justify-between text-xs z-20 transition-all ${
          isLight
            ? 'bg-white/95 border-slate-200 text-slate-800 shadow-xs'
            : 'bg-[#070b14] border-slate-800 text-white'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-sky-600 to-blue-500 flex items-center justify-center font-gauge font-bold text-white shadow-sm">
            IM
          </div>
          <span className="font-gauge font-bold text-sm tracking-widest whitespace-nowrap">
            ISHMIN MOTORS
          </span>
        </div>

        {/* Display Switcher */}
        <div
          className={`flex items-center gap-1 p-1 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#03060c] border-slate-800'
          }`}
        >
          <button
            onClick={() => {
              setAdminScreen('none');
              setViewMode('dual');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
              viewMode === 'dual' && adminScreen === 'none'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>DUAL DISPLAY</span>
          </button>

          <button
            onClick={() => {
              setAdminScreen('none');
              setViewMode('ivi');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
              viewMode === 'ivi' && adminScreen === 'none'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span>IVI (7")</span>
          </button>

          <button
            onClick={() => {
              setAdminScreen('none');
              setViewMode('cluster');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
              viewMode === 'cluster' && adminScreen === 'none'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>CLUSTER (8.9")</span>
          </button>
        </div>

        {/* Utility Actions & Laptop Admin Gate */}
        <div className="flex items-center gap-2">
          {/* Cloud Sync & Circuit EDA ONLY visible when connected as Laptop Admin */}
          {isAdminSession ? (
            <div className="flex items-center gap-1.5 p-1 rounded-xl border border-amber-500/40 bg-amber-500/10">
              <button
                onClick={() => setAdminScreen(adminScreen === 'clouddb' ? 'none' : 'clouddb')}
                className={`px-2.5 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1 ${
                  adminScreen === 'clouddb' ? 'bg-sky-600 text-white' : 'text-amber-500 hover:bg-amber-500/10'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>CLOUD SYNC</span>
              </button>
              <button
                onClick={() => setAdminScreen(adminScreen === 'circuit' ? 'none' : 'circuit')}
                className={`px-2.5 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1 ${
                  adminScreen === 'circuit' ? 'bg-sky-600 text-white' : 'text-amber-500 hover:bg-amber-500/10'
                }`}
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>CIRCUIT EDA</span>
              </button>
              <button
                onClick={() => {
                  setIsAdminSession(false);
                  setAdminScreen('none');
                }}
                className="px-2 py-1 rounded-lg text-[10px] font-gauge text-slate-400 hover:text-rose-500"
                title="Exit Laptop Admin Mode"
              >
                EXIT
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAdminModalOpen(true)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-gauge text-[11px] font-bold transition-colors ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-600'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-400'
              }`}
              title="Laptop / Admin Access (Cloud Sync & Circuit EDA)"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>ADMIN</span>
            </button>
          )}

          {/* Pop-out Cluster */}
          <button
            onClick={handlePopoutCluster}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-gauge text-xs font-bold transition-colors ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
            <span>POP-OUT</span>
          </button>
        </div>
      </header>

      {/* ================= MAIN DISPLAY CANVAS ================= */}
      <main className="flex-1 w-full relative overflow-hidden flex flex-col min-h-0">
        {/* ADMIN / LAPTOP-ONLY WORKBENCH SCREENS (Hidden from Deployed Cockpit) */}
        {isAdminSession && adminScreen === 'clouddb' && (
          <CloudDbSyncScreen
            config={telemetryService.cloudDbConfig}
            logs={telemetryService.cloudDbLogs}
            wifiState={telemetryService.wifiState}
            isSyncing={telemetryService.isSyncingToCloudDb}
            onBack={() => setAdminScreen('none')}
            onUpdateConfig={(partial) => telemetryService.updateCloudDbConfig(partial)}
            onTriggerSync={(triggerType) => telemetryService.syncToCloudDb(triggerType)}
            onNavigateToWifi={() => setAdminScreen('none')}
          />
        )}

        {isAdminSession && adminScreen === 'circuit' && (
          <CircuitLayoutScreen
            onBack={() => setAdminScreen('none')}
            onNavigateToBringUpDoc={() => setAdminScreen('none')}
          />
        )}

        {/* USER DEPLOYED DISPLAYS */}
        {adminScreen === 'none' && viewMode === 'dual' && (
          <DualDisplayCockpit
            bms={telemetryService.bms}
            motorTelemetry={telemetryService.motorTelemetry}
            vehicleTrip={telemetryService.vehicleTrip}
            gear={telemetryService.gear}
            driveMode={telemetryService.driveMode}
            telltales={telemetryService.telltales}
            projection={telemetryService.projection}
            clusterMapsEnabled={telemetryService.clusterMapsEnabled}
            systemVolume={telemetryService.systemVolume}
            isSystemMuted={telemetryService.isSystemMuted}
            fmStationIndex={telemetryService.fmStationIndex}
            streamingApp={telemetryService.streamingApp}
            trackIndex={telemetryService.trackIndex}
            isFlashing={telemetryService.getIndicatorFlash()}
            isPlayingMedia={telemetryService.isPlayingMedia}
            isIviCrashed={telemetryService.isIviCrashed}
            onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
            onStepVolume={(d) => telemetryService.stepSystemVolume(d)}
            onToggleMute={() => telemetryService.toggleSystemMute()}
            onTogglePlayMedia={() => telemetryService.togglePlayMedia()}
            onNextMedia={() => telemetryService.nextMediaItem()}
            onPrevMedia={() => telemetryService.prevMediaItem()}
            onSelectFmStation={(i) => telemetryService.setFmStation(i)}
            onSelectStreamingApp={(a) => telemetryService.setStreamingApp(a)}
            onStartCarPlay={() => telemetryService.startCarPlay()}
            onStartAndroidAuto={() => telemetryService.startAndroidAuto()}
            onDisconnectProjection={() => telemetryService.disconnectProjection()}
            onNavigateToIviScreen={(screen) => {
              setIviScreen(screen);
              setViewMode('ivi');
            }}
            onToggleDriveMode={() => {
              const nextMode =
                telemetryService.driveMode === 'ECO'
                  ? 'NORMAL'
                  : telemetryService.driveMode === 'NORMAL'
                  ? 'SPORT'
                  : 'ECO';
              telemetryService.setDriveMode(nextMode);
            }}
            onRecoverIvi={() => telemetryService.toggleIviCrash()}
          />
        )}

        {adminScreen === 'none' && viewMode === 'ivi' && (
          <div className="w-full h-full relative overflow-hidden">
            {telemetryService.isIviCrashed ? (
              <div className="w-full h-full bg-black flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-rose-950 border border-rose-500 flex items-center justify-center text-rose-400 mb-4 animate-bounce">
                  <Flame className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-gauge font-bold text-white mb-4">
                  IVI SYSTEM EXCEPTION — CLUSTER ISOLATED
                </h2>
                <button
                  onClick={() => telemetryService.toggleIviCrash()}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs px-6 py-3 rounded-xl font-bold"
                >
                  RESTORE IVI
                </button>
              </div>
            ) : (
              <>
                {iviScreen === 'dashboard' && (
                  <IviDashboard
                    bms={telemetryService.bms}
                    motorTelemetry={telemetryService.motorTelemetry}
                    vehicleTrip={telemetryService.vehicleTrip}
                    gear={telemetryService.gear}
                    driveMode={telemetryService.driveMode}
                    projection={telemetryService.projection}
                    clusterMapsEnabled={telemetryService.clusterMapsEnabled}
                    systemVolume={telemetryService.systemVolume}
                    isSystemMuted={telemetryService.isSystemMuted}
                    fmStationIndex={telemetryService.fmStationIndex}
                    streamingApp={telemetryService.streamingApp}
                    trackIndex={telemetryService.trackIndex}
                    isPlayingMedia={telemetryService.isPlayingMedia}
                    onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
                    onStepVolume={(d) => telemetryService.stepSystemVolume(d)}
                    onToggleMute={() => telemetryService.toggleSystemMute()}
                    onTogglePlayMedia={() => telemetryService.togglePlayMedia()}
                    onNextMedia={() => telemetryService.nextMediaItem()}
                    onPrevMedia={() => telemetryService.prevMediaItem()}
                    onSelectFmStation={(i) => telemetryService.setFmStation(i)}
                    onSelectStreamingApp={(a) => telemetryService.setStreamingApp(a)}
                    onStartCarPlay={() => telemetryService.startCarPlay()}
                    onStartAndroidAuto={() => telemetryService.startAndroidAuto()}
                    onDisconnectProjection={() => telemetryService.disconnectProjection()}
                    onNavigateTo={(screen) => setIviScreen(screen)}
                    onToggleDriveMode={() => {
                      const nextMode =
                        telemetryService.driveMode === 'ECO'
                          ? 'NORMAL'
                          : telemetryService.driveMode === 'NORMAL'
                          ? 'SPORT'
                          : 'ECO';
                      telemetryService.setDriveMode(nextMode);
                    }}
                  />
                )}
                {iviScreen === 'navigation' && (
                  <NavigationScreen
                    onBack={() => setIviScreen('dashboard')}
                    ambientTempC={telemetryService.vehicleTrip.ambientTempC}
                  />
                )}
                {iviScreen === 'telemetry' && (
                  <TelemetryScreen
                    bms={telemetryService.bms}
                    motorTelemetry={telemetryService.motorTelemetry}
                    vehicleTrip={telemetryService.vehicleTrip}
                    history={telemetryService.history}
                    onBack={() => setIviScreen('dashboard')}
                    onResetTrip={() => telemetryService.resetTrip()}
                  />
                )}
                {iviScreen === 'settings' && (
                  <SettingsScreen
                    driveMode={telemetryService.driveMode}
                    regenLevel={telemetryService.regenLevel}
                    onBack={() => setIviScreen('dashboard')}
                    onSetDriveMode={(m) => telemetryService.setDriveMode(m)}
                    onSetRegenLevel={(lvl) => telemetryService.setRegenLevel(lvl)}
                  />
                )}
                {iviScreen === 'camera' && (
                  <ReverseCameraScreen onClose={() => setIviScreen('dashboard')} />
                )}
                {iviScreen === 'projection' && (
                  <ProjectionScreen
                    projection={telemetryService.projection}
                    onBack={() => setIviScreen('dashboard')}
                    onStartCarPlay={() => telemetryService.startCarPlay()}
                    onStartAndroidAuto={() => telemetryService.startAndroidAuto()}
                    onDisconnectProjection={() => telemetryService.disconnectProjection()}
                    onSetProjectionMode={(m) => telemetryService.setProjectionMode(m)}
                    onNavigateToTelemetry={() => setIviScreen('telemetry')}
                  />
                )}
              </>
            )}
          </div>
        )}

        {adminScreen === 'none' && viewMode === 'cluster' && (
          <div className="w-full h-full relative overflow-hidden bg-black">
            <InstrumentCluster
              telltales={telemetryService.telltales}
              bms={telemetryService.bms}
              motorTelemetry={telemetryService.motorTelemetry}
              vehicleTrip={telemetryService.vehicleTrip}
              gear={telemetryService.gear}
              driveMode={telemetryService.driveMode}
              isFlashing={telemetryService.getIndicatorFlash()}
              clusterMapsEnabled={telemetryService.clusterMapsEnabled}
            />
          </div>
        )}
      </main>

      {/* ================= BENCH SIMULATOR CONTROL BAR ================= */}
      <VehicleControlBar
        speed={telemetryService.targetSpeedKmh}
        gear={telemetryService.gear}
        driveMode={telemetryService.driveMode}
        telltales={telemetryService.telltales}
        isIviCrashed={telemetryService.isIviCrashed}
        onSpeedChange={(s) => telemetryService.setTargetSpeed(s)}
        onGearChange={(g) => telemetryService.setGear(g)}
        onToggleLeftIndicator={() => telemetryService.toggleLeftIndicator()}
        onToggleRightIndicator={() => telemetryService.toggleRightIndicator()}
        onToggleHazards={() => telemetryService.toggleHazardLights()}
        onToggleHighBeam={() => telemetryService.toggleHighBeam()}
        onToggleFogLamps={() => telemetryService.toggleFogLamps()}
        onToggleSeatbelt={() => telemetryService.toggleSeatbelt()}
        onToggleDoorAjar={() => telemetryService.toggleDoorAjar()}
        onToggleCriticalFault={() => telemetryService.toggleCriticalFault()}
        onToggleIviCrash={() => telemetryService.toggleIviCrash()}
      />

      {/* ================= LAPTOP / ADMIN LOGIN MODAL ================= */}
      {isAdminModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setIsAdminModalOpen(false)}
        >
          <form
            onSubmit={handleAdminConnect}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl p-5 border shadow-2xl ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-[#0e1422] border-slate-700 text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500" />
                <span className="font-gauge font-bold text-sm">LAPTOP / ADMIN CONNECT</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200/40 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Unlocks Cloud Sync & Circuit EDA engineering tools (hidden from deployed IVI/Cluster).
            </p>
            <input
              type="password"
              placeholder="Passcode (default: 1234)"
              value={adminPasscode}
              onChange={(e) => setAdminPasscode(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs mb-2 focus:outline-none ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-[#070b14] border-slate-700 text-white'
              }`}
            />
            {adminError && <p className="text-xs text-rose-500 mb-2">{adminError}</p>}
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-gauge font-bold text-xs"
            >
              CONNECT AS ADMIN
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
