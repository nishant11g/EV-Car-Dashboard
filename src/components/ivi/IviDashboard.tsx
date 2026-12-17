/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - 7-inch IVI Home & Progressive Expansion Interface
 * Layout matches user 7" IVI sketch:
 *  - 25% Left: Navigation | FM (or Spotify/YMusic/Amazon/Gaana when AA/CarPlay connected) | Phone (blank until AA/CarPlay connected)
 *  - 50% Center: Top Always-Visible System Volume (+, level, -, Mute) | Center Stage (Numbers by default, 60% detail on side tap, Dotted-Square expands to 100% Full Screen) | Bottom Bar Navigation (Home, CarPlay/AA, Telemetry ONLY)
 *  - 25% Right: Battery (A% | B% + DTE/Range) | AA/CarPlay | Temp | Motor & Battery A/B Temp | Settings
 */

import React, { useState, useEffect } from 'react';
import {
  BmsData,
  MotorTelemetry,
  VehicleTripData,
  Gear,
  DriveMode,
  ProjectionStatus,
  StreamingMusicApp,
} from '../../types/telemetry';
import { INDIAN_FM_STATIONS, STREAMING_TRACKS } from '../../services/telemetrySimulator';
import { useTheme } from '../../context/ThemeContext';
import {
  Navigation,
  Battery,
  Radio,
  Music,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Phone,
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Smartphone,
  Thermometer,
  Settings,
  Home,
  Activity,
  Maximize2,
  MapPin,
  ArrowLeft,
  Zap,
  Disc3,
  Sun,
  Moon,
} from 'lucide-react';

export type CenterFocusItem =
  | 'home'
  | 'navigation'
  | 'fm'
  | 'phone'
  | 'battery'
  | 'projection'
  | 'temp'
  | 'settings';

interface IviDashboardProps {
  bms: BmsData;
  motorTelemetry: MotorTelemetry;
  vehicleTrip: VehicleTripData;
  gear: Gear;
  driveMode: DriveMode;
  projection: ProjectionStatus;
  clusterMapsEnabled: boolean;
  systemVolume: number;
  isSystemMuted: boolean;
  fmStationIndex: number;
  streamingApp: StreamingMusicApp;
  trackIndex: number;
  isPlayingMedia: boolean;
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
  onNavigateTo: (
    screen:
      | 'dashboard'
      | 'navigation'
      | 'telemetry'
      | 'settings'
      | 'camera'
      | 'projection'
  ) => void;
  onToggleDriveMode: () => void;
}

const STREAMING_APPS: StreamingMusicApp[] = ['Spotify', 'YT Music', 'Amazon Music', 'Gaana'];

export const IviDashboard: React.FC<IviDashboardProps> = ({
  bms,
  motorTelemetry,
  vehicleTrip,
  gear,
  driveMode,
  projection,
  clusterMapsEnabled,
  systemVolume,
  isSystemMuted,
  fmStationIndex,
  streamingApp,
  trackIndex,
  isPlayingMedia,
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
  onNavigateTo,
  onToggleDriveMode,
}) => {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  // Active 60% Center item ('home' shows clean numbers only)
  const [centerFocus, setCenterFocus] = useState<CenterFocusItem>('home');

  // 100% Full-Screen Modal inside IVI for Battery / FM / Phone / Temp (Navigation, Telemetry, Projection, Settings also have full screens)
  const [fullScreenItem, setFullScreenItem] = useState<'none' | 'battery' | 'fm' | 'phone' | 'temp'>('none');

  // Handsfree Call Simulation (only enabled when AA/CarPlay is connected)
  const isPhoneConnected =
    projection.activeType !== 'NONE' && projection.projectionState === 'ACTIVE_STREAMING';
  const isAndroidAuto = isPhoneConnected && projection.activeType === 'ANDROID_AUTO';
  const isCarPlay = isPhoneConnected && projection.activeType === 'CARPLAY';
  const [aaRouteIndex, setAaRouteIndex] = useState<number>(0);
  const [activeContactIdx, setActiveContactIdx] = useState<number>(0);
  const [isCallActive, setIsCallActive] = useState<boolean>(false);
  const [isCallMuted, setIsCallMuted] = useState<boolean>(false);
  const [callSeconds, setCallSeconds] = useState<number>(0);

  const AA_NAV_ROUTES = [
    { dest: 'Ishmin Motors R&D Hub', turn: 'Turn left on 100ft Rd', dist: '500m', eta: '14 min · 6.8 km' },
    { dest: 'MG Road Metro', turn: 'Straight on Trinity Cir', dist: '850m', eta: '18 min · 9.2 km' },
    { dest: 'Electronic City Ph 1', turn: 'Take Hosur Flyover', dist: '1.2km', eta: '34 min · 19.4 km' },
  ];
  const activeAaRoute = AA_NAV_ROUTES[aaRouteIndex % AA_NAV_ROUTES.length];

  const PHONE_CONTACTS = [
    { name: 'Sarah Jenkins', number: '+91 98450 11223', initials: 'SJ' },
    { name: 'Arjun Mehta', number: '+91 98451 44556', initials: 'AM' },
    { name: 'Priya Nair', number: '+91 99002 77889', initials: 'PN' },
  ];
  const activeContact = PHONE_CONTACTS[activeContactIdx % PHONE_CONTACTS.length];

  useEffect(() => {
    if (!isPhoneConnected && isCallActive) {
      setIsCallActive(false);
      setCallSeconds(0);
    }
  }, [isPhoneConnected, isCallActive]);

  useEffect(() => {
    if (!isCallActive) return;
    const t = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isCallActive]);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const activeFm = INDIAN_FM_STATIONS[fmStationIndex] || INDIAN_FM_STATIONS[0];
  const activeTracks = STREAMING_TRACKS[streamingApp];
  const activeTrack = activeTracks[trackIndex % activeTracks.length];

  // Expand currently selected center item to 100% Full Screen
  const handleExpandToFullScreen = () => {
    switch (centerFocus) {
      case 'navigation':
        onToggleClusterMaps();
        break;
      case 'projection':
        onNavigateTo('projection');
        break;
      case 'settings':
        onNavigateTo('settings');
        break;
      case 'home':
        onNavigateTo('telemetry');
        break;
      case 'battery':
        setFullScreenItem('battery');
        break;
      case 'fm':
        setFullScreenItem('fm');
        break;
      case 'phone':
        if (isPhoneConnected) setFullScreenItem('phone');
        break;
      case 'temp':
        setFullScreenItem('temp');
        break;
    }
  };

  // Helper styles — Pale off-white with black outlines in Light Mode; Deep obsidian with white outlines in Dark Mode
  const tileBase = isLight
    ? 'bg-[#f5f4ef] border-black hover:border-black text-slate-900 shadow-xs'
    : 'bg-[#0d121c] border-white hover:border-white text-white shadow-md';

  const tileActive = isLight
    ? 'ring-2 ring-sky-600/35 border-black bg-[#eae9e2] text-slate-900 shadow-sm'
    : 'ring-2 ring-cyan-400/50 border-white bg-[#101829] text-white shadow-md';

  // ================= FULL-SCREEN 100% SUBVIEWS (Battery / FM / Phone / Temp) =================
  if (fullScreenItem !== 'none') {
    return (
      <div
        className={`w-full h-full flex flex-col justify-between p-4 select-none font-sans ${
          isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b14] text-white'
        }`}
      >
        <div className={`flex items-center justify-between pb-3 border-b ${isLight ? 'border-black' : 'border-white'}`}>
          <button
            onClick={() => setFullScreenItem('none')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-gauge font-bold ${
              isLight
                ? 'bg-[#f5f4ef] border-black text-slate-900 hover:bg-[#e5e4dd]'
                : 'bg-[#0e1424] border-white text-slate-200 hover:bg-slate-800'
            }`}
          >
            <ArrowLeft className="w-4 h-4 text-cyan-500" />
            <span>BACK</span>
          </button>

          <span className="font-gauge font-bold text-sm tracking-wider uppercase">
            {fullScreenItem === 'battery' && 'DUAL BATTERY PACK A & B — FULL TELEMETRY'}
            {fullScreenItem === 'fm' && (isPhoneConnected ? `${streamingApp.toUpperCase()} PLAYER` : 'FM RADIO TUNER (INDIA)')}
            {fullScreenItem === 'phone' && 'HANDSFREE PHONE'}
            {fullScreenItem === 'temp' && 'THERMAL MONITOR — MOTOR & PACKS'}
          </span>

          <button
            onClick={() => onNavigateTo('telemetry')}
            className="text-xs font-gauge font-bold text-sky-600 dark:text-cyan-400 hover:underline"
          >
            FULL TELEMETRY
          </button>
        </div>

        {/* 100% BATTERY FULL SCREEN */}
        {fullScreenItem === 'battery' && (
          <div className="flex-1 grid grid-cols-12 gap-3 my-3">
            {/* Pack A 100% */}
            <div className={`col-span-4 rounded-2xl p-4 border flex flex-col justify-between ${tileBase}`}>
              <div className="flex items-center justify-between">
                <span className="font-gauge font-bold text-sm">PACK A</span>
                <span className="font-mono-telemetry text-xs text-emerald-500 font-bold">
                  SoH {bms.packASoh.toFixed(1)}%
                </span>
              </div>
              <div className="my-2">
                <div className="font-gauge text-5xl font-bold tabular-nums text-emerald-500">
                  {bms.packASoc.toFixed(1)}%
                </div>
                <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${bms.packASoc}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-telemetry pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px]">VOLTAGE</span>
                  <strong>{bms.packVoltage.toFixed(1)} V</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">TEMP</span>
                  <strong>{bms.packATempC}°C</strong>
                </div>
              </div>
            </div>

            {/* Pack B 100% */}
            <div className={`col-span-4 rounded-2xl p-4 border flex flex-col justify-between ${tileBase}`}>
              <div className="flex items-center justify-between">
                <span className="font-gauge font-bold text-sm">PACK B</span>
                <span className="font-mono-telemetry text-xs text-emerald-500 font-bold">
                  SoH {bms.packBSoh.toFixed(1)}%
                </span>
              </div>
              <div className="my-2">
                <div className="font-gauge text-5xl font-bold tabular-nums text-cyan-500">
                  {bms.packBSoc.toFixed(1)}%
                </div>
                <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${bms.packBSoc}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-telemetry pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px]">VOLTAGE</span>
                  <strong>{(bms.packVoltage - 0.3).toFixed(1)} V</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">TEMP</span>
                  <strong>{bms.packBTempC}°C</strong>
                </div>
              </div>
            </div>

            {/* Combined Cell & Range 100% */}
            <div className={`col-span-4 rounded-2xl p-4 border flex flex-col justify-between ${tileBase}`}>
              <span className="font-gauge font-bold text-sm">COMBINED & CELLS</span>
              <div className="space-y-2.5 font-mono-telemetry text-xs my-auto">
                <div className="flex justify-between">
                  <span className="text-slate-400">DTE / Range</span>
                  <strong className="text-base">{vehicleTrip.estimatedRangeKm} km</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Combined SoC / SoH</span>
                  <strong>{bms.soc.toFixed(1)}% / {bms.soh.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pack Current</span>
                  <strong>{bms.packCurrent.toFixed(1)} A</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pack Power</span>
                  <strong>{bms.packPowerKw.toFixed(2)} kW</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Cell Max / Min</span>
                  <strong>{bms.maxCellVoltage.toFixed(3)}V / {bms.minCellVoltage.toFixed(3)}V</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Max Cell Temp</span>
                  <strong>{bms.maxCellTemp}°C</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 100% FM / STREAMING FULL SCREEN */}
        {fullScreenItem === 'fm' && (
          <div className="flex-1 flex flex-col justify-center items-center gap-4 my-3">
            {!isPhoneConnected ? (
              <div className={`w-full max-w-2xl rounded-2xl p-6 border ${tileBase}`}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="font-gauge text-4xl font-bold tabular-nums text-sky-500">
                      {activeFm.freqMhz} MHz
                    </div>
                    <div className="text-sm font-semibold text-slate-400">{activeFm.name}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={onPrevMedia} className="p-3 rounded-xl border border-slate-700 hover:bg-slate-800/40">
                      <SkipBack className="w-5 h-5" />
                    </button>
                    <button
                      onClick={onTogglePlayMedia}
                      className="w-14 h-14 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-lg"
                    >
                      {isPlayingMedia ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                    </button>
                    <button onClick={onNextMedia} className="p-3 rounded-xl border border-slate-700 hover:bg-slate-800/40">
                      <SkipForward className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {INDIAN_FM_STATIONS.map((st, idx) => (
                    <button
                      key={st.freqMhz}
                      onClick={() => onSelectFmStation(idx)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        idx === fmStationIndex
                          ? 'bg-sky-600 text-white border-black dark:border-white font-bold'
                          : isLight
                          ? 'bg-[#eae9e3] border-black text-slate-800'
                          : 'bg-[#080d17] border-white text-slate-200'
                      }`}
                    >
                      <div className="font-gauge text-base">{st.freqMhz}</div>
                      <div className="text-[10px] truncate opacity-80">{st.name}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className={`w-full max-w-2xl rounded-2xl p-6 border ${tileBase}`}>
                <div className="grid grid-cols-4 gap-2 mb-5">
                  {STREAMING_APPS.map((app) => (
                    <button
                      key={app}
                      onClick={() => onSelectStreamingApp(app)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-gauge font-bold transition-all ${
                        streamingApp === app
                          ? 'bg-emerald-600 text-white border-black dark:border-white'
                          : isLight
                          ? 'bg-[#eae9e3] border-black text-slate-800'
                          : 'bg-[#080d17] border-white text-slate-200'
                      }`}
                    >
                      {app}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-sky-600 to-cyan-500 flex items-center justify-center text-white">
                      <Disc3 className={`w-8 h-8 ${isPlayingMedia ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                    </div>
                    <div>
                      <div className="text-lg font-bold">{activeTrack.title}</div>
                      <div className="text-xs text-slate-400">{activeTrack.artist} · {streamingApp}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={onPrevMedia} className="p-3 rounded-xl border border-slate-700">
                      <SkipBack className="w-5 h-5" />
                    </button>
                    <button
                      onClick={onTogglePlayMedia}
                      className="w-14 h-14 rounded-full bg-sky-600 text-white flex items-center justify-center"
                    >
                      {isPlayingMedia ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                    </button>
                    <button onClick={onNextMedia} className="p-3 rounded-xl border border-slate-700">
                      <SkipForward className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 100% PHONE FULL SCREEN */}
        {fullScreenItem === 'phone' && (
          <div className="flex-1 flex items-center justify-center">
            <div className={`w-full max-w-md rounded-2xl p-6 border text-center ${tileBase}`}>
              <div className="w-16 h-16 rounded-full bg-sky-600 text-white font-gauge font-bold text-xl flex items-center justify-center mx-auto mb-3">
                {activeContact.initials}
              </div>
              <div className="text-lg font-bold">{activeContact.name}</div>
              <div className="text-xs font-mono-telemetry text-slate-400 mt-1">
                {isCallActive ? `IN CALL · ${formatDuration(callSeconds)}` : `${activeContact.number} · ${projection.deviceModel}`}
              </div>
              <div className="grid grid-cols-2 gap-3 mt-6">
                <button
                  onClick={() => setIsCallMuted(!isCallMuted)}
                  className="py-3 rounded-xl border border-slate-700 text-xs font-gauge font-bold flex items-center justify-center gap-2"
                >
                  {isCallMuted ? <MicOff className="w-4 h-4 text-amber-500" /> : <Mic className="w-4 h-4" />}
                  <span>{isCallMuted ? 'UNMUTE' : 'MUTE'}</span>
                </button>
                <button
                  onClick={() => {
                    if (isCallActive) {
                      setIsCallActive(false);
                    } else {
                      setCallSeconds(0);
                      setIsCallActive(true);
                    }
                  }}
                  className={`py-3 rounded-xl text-xs font-gauge font-bold text-white flex items-center justify-center gap-2 ${
                    isCallActive ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                >
                  {isCallActive ? <PhoneOff className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                  <span>{isCallActive ? 'END CALL' : 'CALL'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 100% TEMP FULL SCREEN */}
        {fullScreenItem === 'temp' && (
          <div className="flex-1 grid grid-cols-4 gap-3 my-4 items-center">
            {[
              { label: 'OUTSIDE', val: `${vehicleTrip.ambientTempC}°C` },
              { label: 'MOTOR (T1)', val: `${motorTelemetry.motorTempC}°C` },
              { label: 'BATTERY A', val: `${bms.packATempC}°C` },
              { label: 'BATTERY B', val: `${bms.packBTempC}°C` },
            ].map((item) => (
              <div key={item.label} className={`rounded-2xl p-5 border text-center ${tileBase}`}>
                <span className="text-xs font-gauge text-slate-400 block mb-2">{item.label}</span>
                <span className="font-gauge text-4xl font-bold tabular-nums">{item.val}</span>
              </div>
            ))}
          </div>
        )}

        {/* Bottom 3-Button Bar Navigation */}
        <div className="flex items-center justify-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={() => {
              setFullScreenItem('none');
              setCenterFocus('home');
            }}
            className="px-5 py-2 rounded-xl bg-sky-600 text-white text-xs font-gauge font-bold flex items-center gap-1.5"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </button>
          <button
            onClick={() => onNavigateTo('projection')}
            className={`px-5 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 ${tileBase}`}
          >
            <Smartphone className="w-4 h-4" />
            <span>CarPlay/AA</span>
          </button>
          <button
            onClick={() => onNavigateTo('telemetry')}
            className={`px-5 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 ${tileBase}`}
          >
            <Activity className="w-4 h-4" />
            <span>Telemetry</span>
          </button>
        </div>
      </div>
    );
  }

  // ================= MAIN 7-INCH IVI HOME GRID: 25% LEFT | 50% CENTER | 25% RIGHT =================
  return (
    <div
      className={`relative w-full h-full grid grid-cols-12 gap-2 p-2.5 select-none font-sans overflow-hidden transition-colors duration-200 ${
        isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b14] text-white'
      }`}
    >
      {/* ==================== LEFT 25% COLUMN (col-span-3): NAVIGATION | FM | PHONE ==================== */}
      <div className="col-span-3 flex flex-col gap-2 min-h-0">
        {/* 1. NAVIGATION (Top-Left) — Switches in place to Google Navigation (AA) or Apple Maps (CarPlay) when connected */}
        <div
          onClick={() => setCenterFocus('navigation')}
          className={`flex-[1.15] rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all min-h-0 ${
            centerFocus === 'navigation' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase truncate">
              {isAndroidAuto ? 'GOOGLE NAV' : isCarPlay ? 'APPLE MAPS' : 'NAV'}
            </span>
            <span
              className={`font-mono-telemetry text-[11px] font-bold tabular-nums shrink-0 ${
                isAndroidAuto ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-500'
              }`}
            >
              {isPhoneConnected ? activeAaRoute.dist : '500m'}
            </span>
          </div>

          <div
            className={`relative flex-1 my-1.5 rounded-xl overflow-hidden border ${
              isLight ? 'border-black bg-[#e8eceb]' : 'border-white bg-[#050912]'
            }`}
          >
            <svg viewBox="0 0 160 90" className="w-full h-full">
              <path
                d="M10 20 L150 35 M20 75 L140 60 M55 5 L65 85 M110 5 L115 85"
                stroke={isLight ? '#cbd5e1' : '#1e293b'}
                strokeWidth="2.5"
              />
              <path
                d="M60 85 L62 42 L130 28"
                stroke={isAndroidAuto ? '#10b981' : isLight ? '#0284c7' : '#06b6d4'}
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <div
              className={`absolute top-1/2 left-[38%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center shadow ${
                isAndroidAuto ? 'bg-emerald-600' : 'bg-sky-500'
              }`}
            >
              <Navigation className="w-3 h-3 text-white" />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-telemetry gap-1">
            <span className="font-semibold truncate">
              {isPhoneConnected ? activeAaRoute.turn : 'Turn Left'}
            </span>
            <span className="text-slate-400 tabular-nums shrink-0">
              {isPhoneConnected ? activeAaRoute.eta.split('·')[0].trim() : '2.5 km'}
            </span>
          </div>
        </div>

        {/* 2. FM (or Spotify/YMusic/Amazon/Gaana when AA/CarPlay connected) — NO HIDE BUTTON */}
        <div
          onClick={() => setCenterFocus('fm')}
          className={`flex-1 rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all min-h-0 ${
            centerFocus === 'fm' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {isPhoneConnected ? (
                <Music className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Radio className="w-3.5 h-3.5 text-sky-500" />
              )}
              <span className="text-[11px] font-gauge font-bold tracking-wider uppercase">
                {isPhoneConnected ? streamingApp : 'FM'}
              </span>
            </div>
            <span className="text-[10px] font-mono-telemetry text-slate-400">
              {isPlayingMedia ? 'PLAY' : 'PAUSE'}
            </span>
          </div>

          <div className="my-auto">
            {isPhoneConnected ? (
              <>
                <div className="text-xs font-bold truncate">{activeTrack.title}</div>
                <div className="text-[10px] text-slate-400 truncate">{activeTrack.artist}</div>
              </>
            ) : (
              <>
                <div className="font-gauge text-xl font-bold tabular-nums leading-none">
                  {activeFm.freqMhz} <span className="text-[10px] text-slate-400">MHz</span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{activeFm.name}</div>
              </>
            )}
          </div>

          {/* Direct Playable Controls on Side Tile */}
          <div
            className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onPrevMedia}
              className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800"
              title="Previous"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onTogglePlayMedia}
              className="w-7 h-7 rounded-full bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center"
              title={isPlayingMedia ? 'Pause' : 'Play'}
            >
              {isPlayingMedia ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <button
              onClick={onNextMedia}
              className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800"
              title="Next"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3. PHONE (Bottom-Left) — Blank until AA/CarPlay connected */}
        <div
          onClick={() => {
            if (isPhoneConnected) setCenterFocus('phone');
          }}
          className={`flex-[0.85] rounded-2xl p-2.5 border flex flex-col justify-between transition-all min-h-0 ${
            isPhoneConnected ? 'cursor-pointer' : 'cursor-default'
          } ${centerFocus === 'phone' ? tileActive : tileBase}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase">
              PHONE
            </span>
            {isPhoneConnected && (
              <PhoneCall className={`w-3.5 h-3.5 ${isCallActive ? 'text-emerald-500 animate-pulse' : 'text-sky-500'}`} />
            )}
          </div>

          {!isPhoneConnected ? (
            /* Blank until connected with AA / CarPlay */
            <div className="flex-1" />
          ) : (
            <>
              <div className="my-auto">
                <div className="text-xs font-bold truncate">{activeContact.name}</div>
                <div className="text-[10px] font-mono-telemetry text-slate-400 truncate">
                  {isCallActive ? formatDuration(callSeconds) : projection.deviceModel}
                </div>
              </div>
              <div
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => {
                    if (isCallActive) {
                      setIsCallActive(false);
                    } else {
                      setCallSeconds(0);
                      setIsCallActive(true);
                    }
                  }}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-gauge font-bold text-white flex items-center justify-center gap-1 ${
                    isCallActive ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                >
                  {isCallActive ? <PhoneOff className="w-3 h-3" /> : <Phone className="w-3 h-3" />}
                  <span>{isCallActive ? 'END' : 'CALL'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ==================== CENTER 50% COLUMN (col-span-6): TOP VOLUME | CENTER STAGE | BAR NAVIGATION ==================== */}
      <div className="col-span-6 flex flex-col gap-2 min-h-0">
        {/* TOP SPACE ALWAYS VISIBLE: Volume +, Volume Bar, -, Mute (NO Hide button) */}
        <div
          className={`px-3 py-1.5 rounded-2xl border flex items-center justify-between gap-2.5 ${tileBase}`}
        >
          <button
            onClick={() => onStepVolume(5)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-gauge font-bold ${
              isLight
                ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                : 'border-white hover:bg-sky-500/10'
            }`}
            title="Increase Volume"
          >
            <Volume2 className="w-3.5 h-3.5 text-sky-500" />
            <Plus className="w-3.5 h-3.5" />
          </button>

          <div className="flex-1 flex items-center gap-2">
            <span className="text-[10px] font-gauge font-bold uppercase text-slate-500">VOL</span>
            <div className={`flex-1 h-2 rounded-full overflow-hidden ${isLight ? 'bg-[#d8d7d0]' : 'bg-slate-800'}`}>
              <div
                className={`h-full rounded-full transition-all ${
                  isSystemMuted ? 'bg-rose-500' : 'bg-sky-500'
                }`}
                style={{ width: `${isSystemMuted ? 0 : systemVolume}%` }}
              />
            </div>
            <span className="font-mono-telemetry text-xs font-bold tabular-nums w-9 text-right">
              {isSystemMuted ? 'MUTE' : `${systemVolume}%`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onStepVolume(-5)}
              className={`p-1.5 rounded-xl border ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                  : 'border-white hover:bg-sky-500/10'
              }`}
              title="Decrease Volume"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleMute}
              className={`p-1.5 rounded-xl border transition-colors ${
                isSystemMuted
                  ? isLight
                    ? 'bg-rose-600 text-white border-black'
                    : 'bg-rose-600 text-white border-white'
                  : isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-rose-100'
                  : 'border-white hover:bg-rose-500/10'
              }`}
              title={isSystemMuted ? 'Unmute' : 'Mute'}
            >
              <VolumeX className="w-3.5 h-3.5" />
            </button>

            {/* IVI-Only Dark/Light Mode Button (Controls both IVI & Cluster displays) */}
            <button
              onClick={toggleTheme}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-gauge font-bold transition-all ml-1 ${
                isLight
                  ? 'bg-slate-900 text-amber-300 border-black hover:bg-slate-800'
                  : 'bg-[#f5f4ef] text-slate-900 border-white hover:bg-[#e8e7e1]'
              }`}
              title="Toggle Cluster & IVI Dark / Light Mode"
            >
              {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
              <span>{isLight ? 'DARK' : 'LIGHT'}</span>
            </button>
          </div>
        </div>

        {/* CENTER VIEWPORT (50% Area) — Dotted Square corner maximizes active item to 100% Full Screen */}
        <div
          className={`flex-1 rounded-2xl p-3 border relative flex flex-col justify-between overflow-hidden min-h-0 ${tileBase}`}
        >
          {/* Dotted Square Corner Button: Pushes Nav onto Cluster Car Image when Nav is open; otherwise expands Center View to 100% Full Screen */}
          <button
            onClick={handleExpandToFullScreen}
            title={
              centerFocus === 'navigation'
                ? clusterMapsEnabled
                  ? 'Turn OFF Navigation on Cluster Car Image'
                  : 'Push Navigation onto Cluster Center (over Car)'
                : 'Expand Center View to 100% Full Screen'
            }
            aria-label={
              centerFocus === 'navigation'
                ? 'Toggle Cluster Center Navigation Overlay'
                : 'Expand to Full Screen'
            }
            className={`absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-lg flex items-center justify-center border-2 border-dashed transition-all ${
              centerFocus === 'navigation' && clusterMapsEnabled
                ? isLight
                  ? 'bg-emerald-600/15 border-emerald-600 text-emerald-700 shadow-xs'
                  : 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                : isLight
                ? 'border-sky-600 text-sky-700 hover:bg-sky-50'
                : 'border-cyan-400 text-cyan-300 hover:bg-cyan-950/60'
            }`}
          >
            <span className="w-2.5 h-2.5 border border-dashed border-current rounded-[2px]" />
          </button>

          {/* 1. HOME DEFAULT (Ishmin Motors Brand Lockup + Numbers & Necessary Info Only) */}
          {centerFocus === 'home' && (
            <div
              onClick={() => onNavigateTo('telemetry')}
              className="flex-1 flex flex-col items-center justify-center cursor-pointer gap-2"
            >
              <img
                src={
                  isLight
                    ? '/assets/branding/ishmin-motors-logo-light.png'
                    : '/assets/branding/ishmin-motors-logo.png'
                }
                alt="Ishmin Motors"
                className="h-8 w-auto object-contain mb-1 select-none"
              />
              <div className="flex items-baseline gap-2">
                <span className="font-gauge text-6xl font-bold tabular-nums leading-none">
                  {Math.round(motorTelemetry.speedKmh)}
                </span>
                <span className="text-xs font-gauge font-bold text-slate-400">KM/H</span>
              </div>

              <div className="flex items-center gap-4 mt-2 font-mono-telemetry text-xs">
                <div className="px-3 py-1 rounded-lg bg-sky-600 text-white font-gauge font-bold text-sm">
                  {gear}
                </div>
                <div>
                  <span className="text-slate-400 mr-1">MODE</span>
                  <strong
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleDriveMode();
                    }}
                    className="text-sky-500 cursor-pointer"
                  >
                    {driveMode}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 mr-1">PWR</span>
                  <strong className="tabular-nums">{bms.packPowerKw.toFixed(1)} kW</strong>
                </div>
                <div>
                  <span className="text-slate-400 mr-1">ODO</span>
                  <strong className="tabular-nums">{Math.round(vehicleTrip.odometerKm)} km</strong>
                </div>
              </div>
            </div>
          )}

          {/* 2. NAVIGATION (60% Detail in Center — Google Navigation when AA active, Apple Maps when CarPlay active) */}
          {centerFocus === 'navigation' && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="flex items-center justify-between gap-2 pr-8">
                <div className="flex items-center gap-2 min-w-0">
                  <Navigation className={`w-4 h-4 shrink-0 ${isAndroidAuto ? 'text-emerald-500' : 'text-sky-500'}`} />
                  <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                    {isAndroidAuto
                      ? `GOOGLE MAPS · ${activeAaRoute.turn.toUpperCase()}`
                      : isCarPlay
                      ? `APPLE MAPS · ${activeAaRoute.turn.toUpperCase()}`
                      : 'NAVIGATION · 500M TURN LEFT'}
                  </span>
                </div>
                {isPhoneConnected && (
                  <button
                    onClick={() => setAaRouteIndex((idx) => (idx + 1) % AA_NAV_ROUTES.length)}
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-gauge font-bold shrink-0 ${
                      isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#080d17] border-white text-emerald-400'
                    }`}
                  >
                    NEXT DEST
                  </button>
                )}
              </div>

              <div
                onClick={() => onNavigateTo('navigation')}
                className={`relative flex-1 my-2 rounded-xl overflow-hidden border cursor-pointer ${
                  isLight ? 'border-black bg-[#e8eceb]' : 'border-white bg-[#050a14]'
                }`}
              >
                {isPhoneConnected && (
                  <div className="absolute top-2 left-2 z-10 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-gauge font-bold shadow">
                    {activeAaRoute.dest}
                  </div>
                )}

                <svg viewBox="0 0 360 180" className="w-full h-full">
                  <path
                    d="M15 35 L345 55 M20 120 L340 105 M80 10 L95 170 M180 10 L175 170 M270 10 L280 170"
                    stroke={isLight ? '#cbd5e1' : '#1e293b'}
                    strokeWidth="3"
                  />
                  <path
                    d="M175 170 L178 82 L295 45"
                    stroke={isAndroidAuto ? '#10b981' : '#0ea5e9'}
                    strokeWidth="5.5"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <circle cx="178" cy="100" r="8" fill={isAndroidAuto ? '#34d399' : '#06b6d4'} />
                </svg>

                {/* 2 Small Round Buttons inside Center Navigation (1: Enable Cluster Maps below Range, 2: Maximize Full Screen) */}
                <div
                  className="absolute bottom-2.5 right-2.5 flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={onToggleClusterMaps}
                    title={
                      clusterMapsEnabled
                        ? 'Disable Maps on Cluster below Range'
                        : 'Show Maps on Cluster below Range'
                    }
                    className={`w-9 h-9 rounded-full flex items-center justify-center border shadow-md transition-all ${
                      clusterMapsEnabled
                        ? isLight
                          ? 'bg-emerald-600 border-black text-white'
                          : 'bg-emerald-600 border-white text-white'
                        : isLight
                        ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e5e4dd]'
                        : 'bg-[#0d1424] border-white text-cyan-300 hover:bg-slate-800'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => onNavigateTo('navigation')}
                    title="Maximize Navigation to Full Screen"
                    className={`w-9 h-9 rounded-full flex items-center justify-center border shadow-md transition-all ${
                      isLight
                        ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e5e4dd]'
                        : 'bg-[#0d1424] border-white text-cyan-300 hover:bg-slate-800'
                    }`}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-mono-telemetry pr-8">
                <span className="font-bold">
                  {isPhoneConnected ? activeAaRoute.eta : 'ETA 11:05 AM'}
                </span>
                <span className="text-slate-500 tabular-nums">
                  {isPhoneConnected
                    ? `${projection.deviceModel}`
                    : `2.5 km · Cluster Map: ${clusterMapsEnabled ? 'ON' : 'OFF'}`}
                </span>
              </div>
            </div>
          )}

          {/* 3. BATTERY (60-70% Detail: Pack A & B SoC + SoH + Range) */}
          {centerFocus === 'battery' && (
            <div
              onClick={() => setFullScreenItem('battery')}
              className="flex-1 flex flex-col justify-between cursor-pointer pr-6"
            >
              <div className="flex items-center gap-2">
                <Battery className="w-4 h-4 text-emerald-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  BATTERY PACKS A & B
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-auto">
                <div className={`p-3 rounded-xl border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
                  <span className="text-[11px] font-gauge text-slate-500 block">PACK A</span>
                  <div className="font-gauge text-3xl font-bold tabular-nums text-emerald-600">
                    {bms.packASoc.toFixed(0)}%
                  </div>
                  <div className="text-xs font-mono-telemetry mt-1">
                    SoH: <strong>{bms.packASoh.toFixed(1)}%</strong>
                  </div>
                </div>

                <div className={`p-3 rounded-xl border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
                  <span className="text-[11px] font-gauge text-slate-500 block">PACK B</span>
                  <div className="font-gauge text-3xl font-bold tabular-nums text-cyan-600">
                    {bms.packBSoc.toFixed(0)}%
                  </div>
                  <div className="text-xs font-mono-telemetry mt-1">
                    SoH: <strong>{bms.packBSoh.toFixed(1)}%</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-mono-telemetry pt-2 border-t border-black/20 dark:border-slate-800">
                <span>DTE: <strong>{vehicleTrip.estimatedRangeKm} km</strong></span>
                <span>{bms.packVoltage.toFixed(1)} V · {bms.packCurrent.toFixed(1)} A</span>
              </div>
            </div>
          )}

          {/* 4. FM / STREAMING MUSIC (60% Detail) */}
          {centerFocus === 'fm' && (
            <div
              onClick={() => setFullScreenItem('fm')}
              className="flex-1 flex flex-col justify-between cursor-pointer pr-6"
            >
              <div className="flex items-center gap-2">
                {isPhoneConnected ? <Music className="w-4 h-4 text-emerald-500" /> : <Radio className="w-4 h-4 text-sky-500" />}
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  {isPhoneConnected ? streamingApp : 'FM RADIO'}
                </span>
              </div>

              {!isPhoneConnected ? (
                <div className="my-auto space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-gauge text-4xl font-bold tabular-nums">{activeFm.freqMhz}</span>
                    <span className="text-xs text-slate-400">MHz · {activeFm.name}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {INDIAN_FM_STATIONS.map((st, idx) => (
                      <button
                        key={st.freqMhz}
                        onClick={() => onSelectFmStation(idx)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono-telemetry border ${
                          idx === fmStationIndex
                            ? 'bg-sky-600 text-white border-sky-500 font-bold'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {st.freqMhz}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="my-auto space-y-3">
                  <div className="grid grid-cols-4 gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {STREAMING_APPS.map((app) => (
                      <button
                        key={app}
                        onClick={() => onSelectStreamingApp(app)}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-gauge font-bold border ${
                          streamingApp === app
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="text-sm font-bold">{activeTrack.title}</div>
                    <div className="text-xs text-slate-400">{activeTrack.artist}</div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-1" onClick={(e) => e.stopPropagation()}>
                <button onClick={onPrevMedia} className="p-2 rounded-lg border border-slate-300 dark:border-slate-700">
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={onTogglePlayMedia}
                  className="w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center"
                >
                  {isPlayingMedia ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button onClick={onNextMedia} className="p-2 rounded-lg border border-slate-300 dark:border-slate-700">
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* 5. PHONE (60% Detail — Blank/Locked if AA/CarPlay not connected) */}
          {centerFocus === 'phone' && (
            <div
              onClick={() => isPhoneConnected && setFullScreenItem('phone')}
              className="flex-1 flex flex-col justify-between pr-6"
            >
              <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                {isAndroidAuto ? 'ANDROID AUTO PHONE' : isCarPlay ? 'CARPLAY PHONE' : 'PHONE'}
              </span>
              {!isPhoneConnected ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
                  Connect AA / CarPlay to enable Phone
                </div>
              ) : (
                <div className="my-auto flex flex-col items-center gap-2 cursor-pointer">
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {PHONE_CONTACTS.map((c, idx) => (
                      <button
                        key={c.number}
                        onClick={() => setActiveContactIdx(idx)}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-gauge font-bold ${
                          idx === activeContactIdx
                            ? 'bg-sky-600 text-white border-sky-500'
                            : isLight
                            ? 'bg-[#eae9e3] border-black text-slate-800'
                            : 'bg-[#080d17] border-white text-slate-200'
                        }`}
                      >
                        {c.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <div className="text-base font-bold">{activeContact.name}</div>
                  <div className="text-xs font-mono-telemetry text-slate-400">
                    {isCallActive ? formatDuration(callSeconds) : `${activeContact.number} · ${projection.deviceModel}`}
                  </div>
                  <div className="flex items-center gap-2 mt-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setIsCallMuted(!isCallMuted)}
                      className={`px-4 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1 ${
                        isLight ? 'border-black bg-[#eae9e3]' : 'border-white bg-[#080d17]'
                      }`}
                    >
                      {isCallMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{isCallMuted ? 'MUTED' : 'MUTE'}</span>
                    </button>
                    <button
                      onClick={() => {
                        if (isCallActive) setIsCallActive(false);
                        else {
                          setCallSeconds(0);
                          setIsCallActive(true);
                        }
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-gauge font-bold text-white flex items-center gap-1 ${
                        isCallActive ? 'bg-rose-600' : 'bg-emerald-600'
                      }`}
                    >
                      {isCallActive ? <PhoneOff className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
                      <span>{isCallActive ? 'END' : 'CALL'}</span>
                    </button>
                  </div>
                </div>
              )}
              <div />
            </div>
          )}

          {/* 6. AA / CARPLAY (60% Quick Connect — Integrates directly into NAV, Media & Phone cards on Primary IVI) */}
          {centerFocus === 'projection' && (
            <div className="flex-1 flex flex-col justify-between pr-6">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  ANDROID AUTO / CARPLAY
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 my-auto">
                <button
                  onClick={() => {
                    onStartCarPlay();
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isCarPlay
                      ? 'border-sky-500 bg-sky-600/20'
                      : 'border-sky-500/40 bg-sky-600/10 hover:bg-sky-600/20'
                  }`}
                >
                  <div className="font-gauge font-bold text-sm">Apple CarPlay</div>
                  <div className="text-[11px] font-mono-telemetry text-slate-400">
                    {isCarPlay ? 'Active in IVI Cards' : 'Tap to Link'}
                  </div>
                </button>

                <button
                  onClick={() => {
                    try {
                      window.IshminNativeBridge?.scanUsbNow?.();
                    } catch {
                      // ignore
                    }
                    onStartAndroidAuto();
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isAndroidAuto
                      ? 'border-emerald-500 bg-emerald-600/20'
                      : 'border-emerald-500/40 bg-emerald-600/10 hover:bg-emerald-600/20'
                  }`}
                >
                  <div className="font-gauge font-bold text-sm">Android Auto</div>
                  <div className="text-[11px] font-mono-telemetry text-slate-400">
                    {isAndroidAuto ? 'Active in IVI Cards' : 'Tap to Link'}
                  </div>
                </button>
              </div>

              {isPhoneConnected ? (
                <button
                  onClick={onDisconnectProjection}
                  className="py-1.5 rounded-xl border border-rose-500/40 text-rose-500 text-xs font-gauge font-bold"
                >
                  Disconnect ({projection.deviceModel})
                </button>
              ) : (
                <div className="text-[11px] font-mono-telemetry text-slate-400">
                  Google Nav, Media &amp; Phone cards activate in place on USB link
                </div>
              )}
            </div>
          )}

          {/* 7. TEMP (60% Thermal Summary) */}
          {centerFocus === 'temp' && (
            <div
              onClick={() => setFullScreenItem('temp')}
              className="flex-1 flex flex-col justify-between cursor-pointer pr-6"
            >
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-amber-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">TEMPERATURE</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 my-auto">
                <div className={`p-3 rounded-xl border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
                  <span className="text-[10px] font-gauge text-slate-500 block">OUTSIDE</span>
                  <span className="font-gauge text-2xl font-bold tabular-nums">{vehicleTrip.ambientTempC}°C</span>
                </div>
                <div className={`p-3 rounded-xl border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
                  <span className="text-[10px] font-gauge text-slate-500 block">MOTOR (T1)</span>
                  <span className="font-gauge text-2xl font-bold tabular-nums text-amber-600">{motorTelemetry.motorTempC}°C</span>
                </div>
                <div className={`p-3 rounded-xl border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
                  <span className="text-[10px] font-gauge text-slate-500 block">BATT A / B</span>
                  <span className="font-gauge text-xl font-bold tabular-nums text-cyan-600">
                    {bms.packATempC}° / {bms.packBTempC}°
                  </span>
                </div>
              </div>

              <div className="text-[11px] font-mono-telemetry text-slate-500">
                Inverter: {motorTelemetry.inverterTempC}°C
              </div>
            </div>
          )}

          {/* 8. SETTINGS (60% Quick Controls) */}
          {centerFocus === 'settings' && (
            <div
              onClick={() => onNavigateTo('settings')}
              className="flex-1 flex flex-col justify-between cursor-pointer pr-6"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-sky-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">SETTINGS</span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-auto" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={onToggleDriveMode}
                  className={`p-3 rounded-xl border text-left ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}
                >
                  <span className="text-[10px] font-gauge text-slate-500 block">DRIVE MODE</span>
                  <span className="font-gauge text-lg font-bold text-sky-600 flex items-center gap-1">
                    <Zap className="w-4 h-4" />
                    {driveMode}
                  </span>
                </button>

                <button
                  onClick={toggleTheme}
                  className={`p-3 rounded-xl border text-left ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}
                >
                  <span className="text-[10px] font-gauge text-slate-500 block">DISPLAY THEME</span>
                  <span className="font-gauge text-lg font-bold flex items-center gap-1">
                    {isLight ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-cyan-400" />}
                    {isLight ? 'LIGHT' : 'DARK'}
                  </span>
                </button>
              </div>

              <div className="text-[11px] font-mono-telemetry text-slate-500">
                Tap dotted square for full Settings
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM BAR NAVIGATION INSIDE CENTER 50%: Home | CarPlay/AA | Telemetry ONLY */}
        <nav className={`px-2 py-1.5 rounded-2xl border grid grid-cols-3 gap-2 ${tileBase}`}>
          <button
            onClick={() => setCenterFocus('home')}
            className={`py-1.5 px-2 rounded-xl text-xs font-gauge font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              centerFocus === 'home'
                ? 'bg-sky-600 text-white shadow-xs'
                : isLight
                ? 'text-slate-600 hover:bg-slate-100'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          <button
            onClick={() => onNavigateTo('projection')}
            className={`py-1.5 px-2 rounded-xl text-xs font-gauge font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-sky-500" />
            <span>CarPlay/AA</span>
          </button>

          <button
            onClick={() => onNavigateTo('telemetry')}
            className={`py-1.5 px-2 rounded-xl text-xs font-gauge font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            <span>Telemetry</span>
          </button>
        </nav>
      </div>

      {/* ==================== RIGHT 25% COLUMN (col-span-3): BATTERY (A% B% + DTE/Range) | AA/CARPLAY | TEMP | T1 MOTOR & BATT A/B | SETTINGS ==================== */}
      <div className="col-span-3 flex flex-col gap-2 min-h-0">
        {/* 1. BATTERY TOP-RIGHT (A% | B% + DTE/Range) */}
        <div
          onClick={() => setCenterFocus('battery')}
          className={`rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all ${
            centerFocus === 'battery' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase">BATTERY</span>
            <Battery className="w-3.5 h-3.5 text-emerald-500" />
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-center">
            <div className={`py-1 rounded-lg border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
              <span className="text-[9px] font-gauge text-slate-500 block">A</span>
              <span className="font-gauge text-base font-bold tabular-nums text-emerald-600">
                {bms.packASoc.toFixed(0)}%
              </span>
            </div>
            <div className={`py-1 rounded-lg border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
              <span className="text-[9px] font-gauge text-slate-500 block">B</span>
              <span className="font-gauge text-base font-bold tabular-nums text-cyan-600">
                {bms.packBSoc.toFixed(0)}%
              </span>
            </div>
          </div>

          {/* DTE / Range right below Battery A% / B% */}
          <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-black/20 dark:border-white/30 text-[11px] font-mono-telemetry">
            <span className="text-slate-500">DTE / Range</span>
            <strong className="tabular-nums">{vehicleTrip.estimatedRangeKm} km</strong>
          </div>
        </div>

        {/* 2. AA / CARPLAY */}
        <div
          onClick={() => setCenterFocus('projection')}
          className={`rounded-2xl p-2.5 border flex items-center justify-between cursor-pointer transition-all ${
            centerFocus === 'projection' ? tileActive : tileBase
          }`}
        >
          <div className="min-w-0 pr-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase block">
              AA / CARPLAY
            </span>
            <span className="text-[10px] font-mono-telemetry text-slate-500 block truncate">
              {projection.activeType === 'CARPLAY'
                ? 'CarPlay Active'
                : projection.activeType === 'ANDROID_AUTO'
                ? 'Android Auto'
                : 'Tap to Link'}
            </span>
          </div>
          <Smartphone className={`w-4 h-4 shrink-0 ${isPhoneConnected ? 'text-emerald-500' : 'text-sky-500'}`} />
        </div>

        {/* 3 & 4. TEMP + T1 (Motor & Battery A / B) */}
        <div
          onClick={() => setCenterFocus('temp')}
          className={`flex-1 rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all min-h-0 ${
            centerFocus === 'temp' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase">TEMP</span>
            <span className="font-gauge text-sm font-bold tabular-nums">
              {vehicleTrip.ambientTempC}°C
            </span>
          </div>

          {/* T1 -> Motor | Battery A & B bars */}
          <div className="grid grid-cols-2 gap-1.5 my-auto pt-1">
            <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
              <span className="text-[9px] font-gauge text-slate-500 block">MOTOR</span>
              <span className="font-mono-telemetry text-xs font-bold tabular-nums text-amber-600">
                {motorTelemetry.motorTempC}°C
              </span>
            </div>
            <div className={`p-1.5 rounded-lg border ${isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'}`}>
              <span className="text-[9px] font-gauge text-slate-500 block">BATT A/B</span>
              <span className="font-mono-telemetry text-xs font-bold tabular-nums text-cyan-600">
                {bms.packATempC}°/{bms.packBTempC}°
              </span>
            </div>
          </div>
        </div>

        {/* 5. SETTINGS (Bottom-Right) */}
        <div
          onClick={() => setCenterFocus('settings')}
          className={`rounded-2xl p-2.5 border flex items-center justify-between cursor-pointer transition-all ${
            centerFocus === 'settings' ? tileActive : tileBase
          }`}
        >
          <div>
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase block">
              SETTINGS
            </span>
            <span className="text-[10px] font-mono-telemetry text-slate-400">
              {driveMode} · {isLight ? 'Light' : 'Dark'}
            </span>
          </div>
          <Settings className="w-4 h-4 text-slate-400" />
        </div>
      </div>
    </div>
  );
};
