/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - 7.9-inch Primary IVI Shell
 * Layout:
 *  - Left Pane (10%, always visible): Icons/numbers only — NAV, FM Small Player, Phone
 *  - Top Bar (always visible): Volume (+, bar, -, Mute), Icon-only Dark/Light button, Live Time & Date
 *  - Center Console (90% when Right Pane retracted / 80% when pinned): Expanded views for every pane item, Telemetry & Settings with Maximize
 *  - Bottom Bar (always visible): Home, CarPlay/AA (opens fullscreen AA/CP), Telemetry
 *  - Right Pane (10%, slide-in via edge handle or Home tap; configurable to Always Visible in Settings): Pack A %, Pack B %, Motor/Battery Temp °C, Settings icon
 */

import React, { useState, useEffect } from 'react';
import {
  BmsData,
  MotorTelemetry,
  VehicleTripData,
  Gear,
  DriveMode,
  RegenLevel,
  ProjectionStatus,
  StreamingMusicApp,
  CockpitClusterTheme,
  ClusterNavLayout,
  TelemetrySnapshot,
} from '../../types/telemetry';
import { INDIAN_FM_STATIONS, telemetryService } from '../../services/telemetrySimulator';
import { useTheme } from '../../context/ThemeContext';
import { SettingsScreen } from './SettingsScreen';
import { TelemetryScreen } from './TelemetryScreen';
import { PhoneDirectoryPanel } from './PhoneDirectoryPanel';
import { BatterySwapHub } from './BatterySwapHub';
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
  Disc3,
  Sun,
  Moon,
  Search,
  PanelTop,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface PhoneCallState {
  callState: 'IDLE' | 'RINGING' | 'DIALING' | 'ACTIVE';
  phoneNumber: string;
  phoneName: string;
}

export type CenterFocusItem =
  | 'home'
  | 'navigation'
  | 'fm'
  | 'phone'
  | 'battery'
  | 'temp'
  | 'telemetry'
  | 'settings'
  | 'swap';

interface IviDashboardProps {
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
  projection: ProjectionStatus;
  cockpitClusterTheme: CockpitClusterTheme;
  clusterNavLayout: ClusterNavLayout;
  clusterMapsEnabled: boolean;
  systemVolume: number;
  isSystemMuted: boolean;
  fmStationIndex: number;
  streamingApp: StreamingMusicApp;
  trackIndex: number;
  isPlayingMedia: boolean;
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

const STREAMING_APPS: StreamingMusicApp[] = [
  'YouTube Music',
  'Amazon Music',
  'JioSaavn',
  'Spotify',
];

function formatTopTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatTopDate(d: Date): string {
  return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

export const IviDashboard: React.FC<IviDashboardProps> = ({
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
  projection,
  cockpitClusterTheme,
  clusterNavLayout,
  systemVolume,
  isSystemMuted,
  fmStationIndex,
  streamingApp,
  trackIndex,
  isPlayingMedia,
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
  onNavigateTo,
  onToggleDriveMode,
}) => {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  const [centerFocus, setCenterFocus] = useState<CenterFocusItem>('home');
  const [swapInitialTab, setSwapInitialTab] = useState<'swap' | 'range_ext'>('swap');
  const [topBarOpen, setTopBarOpen] = useState<boolean>(false);
  const [leftPaneOpen, setLeftPaneOpen] = useState<boolean>(false);
  const [rightPaneOpen, setRightPaneOpen] = useState<boolean>(false);
  const [fullScreenItem, setFullScreenItem] = useState<'none' | 'battery' | 'fm' | 'phone' | 'temp'>('none');
  const [now, setNow] = useState<Date>(() => new Date());

  // Live clock for Top Bar (Time & Date)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Connected smartphone state
  const isPhoneConnected =
    projection.activeType !== 'NONE' && projection.projectionState === 'ACTIVE_STREAMING';
  const isAndroidAuto = isPhoneConnected && projection.activeType === 'ANDROID_AUTO';
  const isCarPlay = isPhoneConnected && projection.activeType === 'CARPLAY';
  const connectedPhoneName =
    projection.deviceModel && projection.deviceModel !== 'Not Connected'
      ? projection.deviceModel
      : isCarPlay
      ? 'Apple iPhone'
      : 'Android Phone';

  // Live Bluetooth HFP Call state (for Left Pane icon pulse)
  const [callState, setCallState] = useState<PhoneCallState>({
    callState: 'IDLE',
    phoneNumber: '',
    phoneName: '',
  });

  // Live Google Maps search query
  const [mapInput, setMapInput] = useState<string>('');
  const [mapQuery, setMapQuery] = useState<string>('India');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onCall = (e: Event) => {
      const detail = (e as CustomEvent<PhoneCallState>).detail;
      if (detail) {
        setCallState(detail);
        if (detail.callState === 'RINGING') {
          setCenterFocus('phone');
        }
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('ishmin-call-event', onCall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('ishmin-call-event', onCall);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
        setMapQuery((prev) => (prev === 'India' ? coords : prev));
      },
      () => {
        // Keep searchable Google Maps fallback
      },
      { timeout: 5000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (!isPhoneConnected) {
      setCallState({ callState: 'IDLE', phoneNumber: '', phoneName: '' });
    }
  }, [isPhoneConnected]);

  const selectCenterItem = (item: CenterFocusItem) => {
    setCenterFocus(item);
    if (!topBarAlwaysVisible) {
      setTopBarOpen(false);
    }
    if (!leftPaneAlwaysVisible) {
      setLeftPaneOpen(false);
    }
    if (!rightPaneAlwaysVisible) {
      setRightPaneOpen(false);
    }
  };

  const handleExpandCenterToFull = () => {
    switch (centerFocus) {
      case 'navigation':
        onNavigateTo('navigation');
        break;
      case 'telemetry':
        onNavigateTo('telemetry');
        break;
      case 'settings':
        onNavigateTo('settings');
        break;
      case 'battery':
        setFullScreenItem('battery');
        break;
      case 'fm':
        setFullScreenItem('fm');
        break;
      case 'phone':
        setFullScreenItem('phone');
        break;
      case 'temp':
        setFullScreenItem('temp');
        break;
      default:
        break;
    }
  };

  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${
    mapQuery === 'India' ? 5 : 14
  }&output=embed`;

  const activeFm = INDIAN_FM_STATIONS[fmStationIndex] || INDIAN_FM_STATIONS[0];
  void trackIndex;

  // Preserved IVI Theme Tokens (Silver Ice Light / Obsidian Cyber Dark)
  const tileBase = isLight
    ? 'bg-[#f5f4ef] border-black hover:border-black text-slate-900 shadow-xs'
    : 'bg-[#0d121c] border-white hover:border-white text-white shadow-md';

  const tileActive = isLight
    ? 'ring-2 ring-sky-600/40 border-black bg-[#e3e2da] text-slate-900 shadow-sm'
    : 'ring-2 ring-cyan-400/55 border-white bg-[#111b2e] text-white shadow-md';

  // ==================== 100% MAXIMIZED SUBVIEWS (Battery / FM / Phone / Temp) ====================
  if (fullScreenItem !== 'none') {
    return (
      <div
        className={`w-full h-full flex flex-col justify-between p-4 select-none font-sans ${
          isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b14] text-white'
        }`}
      >
        <div
          className={`flex items-center justify-between pb-3 border-b ${
            isLight ? 'border-black' : 'border-white'
          }`}
        >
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
            {fullScreenItem === 'fm' &&
              (isPhoneConnected ? `${streamingApp.toUpperCase()} PLAYER` : 'FM RADIO TUNER (INDIA)')}
            {fullScreenItem === 'phone' && 'HANDSFREE PHONE'}
            {fullScreenItem === 'temp' && 'THERMAL MONITOR — MOTOR & PACKS'}
          </span>

          <button
            onClick={() => {
              setFullScreenItem('none');
              onNavigateTo('telemetry');
            }}
            className="text-xs font-gauge font-bold text-sky-600 dark:text-cyan-400 hover:underline"
          >
            FULL TELEMETRY
          </button>
        </div>

        {fullScreenItem === 'battery' && (
          <div className="flex-1 grid grid-cols-12 gap-3 my-3">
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

            <div className={`col-span-4 rounded-2xl p-4 border flex flex-col justify-between ${tileBase}`}>
              <span className="font-gauge font-bold text-sm">COMBINED &amp; CELLS</span>
              <div className="space-y-2.5 font-mono-telemetry text-xs my-auto">
                <div className="flex justify-between">
                  <span className="text-slate-400">DTE / Range</span>
                  <strong className="text-base">{vehicleTrip.estimatedRangeKm} km</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Combined SoC / SoH</span>
                  <strong>
                    {bms.soc.toFixed(1)}% / {bms.soh.toFixed(1)}%
                  </strong>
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
                  <strong>
                    {bms.maxCellVoltage.toFixed(3)}V / {bms.minCellVoltage.toFixed(3)}V
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Max Cell Temp</span>
                  <strong>{bms.maxCellTemp}°C</strong>
                </div>
              </div>
            </div>
          </div>
        )}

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
                    <button
                      onClick={onPrevMedia}
                      className="p-3 rounded-xl border border-slate-700 hover:bg-slate-800/40"
                    >
                      <SkipBack className="w-5 h-5" />
                    </button>
                    <button
                      onClick={onTogglePlayMedia}
                      className="w-14 h-14 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-lg"
                    >
                      {isPlayingMedia ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                    </button>
                    <button
                      onClick={onNextMedia}
                      className="p-3 rounded-xl border border-slate-700 hover:bg-slate-800/40"
                    >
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
                      <Disc3
                        className={`w-8 h-8 ${isPlayingMedia ? 'animate-spin' : ''}`}
                        style={{ animationDuration: '4s' }}
                      />
                    </div>
                    <div>
                      <div className="text-lg font-bold">{streamingApp}</div>
                      <div className="text-xs text-slate-400">
                        {connectedPhoneName} · Bluetooth AVRCP Audio
                      </div>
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

        {fullScreenItem === 'phone' && (
          <div className="flex-1 min-h-0 my-2 flex flex-col">
            {!isPhoneConnected ? (
              <div className={`flex-1 rounded-2xl p-6 border flex flex-col items-center justify-center gap-3 text-center ${tileBase}`}>
                <Phone className="w-8 h-8 text-emerald-500" />
                <div className="font-gauge font-bold text-sm">No Phone Connected</div>
                <p className="text-xs opacity-75 max-w-sm">
                  Connect your smartphone via Android Auto or Apple CarPlay to view your synced
                  Recents, Favorites, and Contacts.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFullScreenItem('none');
                    onNavigateTo('projection');
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold"
                >
                  Open Android Auto / CarPlay
                </button>
              </div>
            ) : (
              <PhoneDirectoryPanel connectedPhoneName={connectedPhoneName} />
            )}
          </div>
        )}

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
            onClick={() => {
              setFullScreenItem('none');
              onNavigateTo('projection');
            }}
            className={`px-5 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 ${tileBase}`}
          >
            <Smartphone className="w-4 h-4" />
            <span>CarPlay/AA</span>
          </button>
          <button
            onClick={() => {
              setFullScreenItem('none');
              setCenterFocus('telemetry');
            }}
            className={`px-5 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 ${tileBase}`}
          >
            <Activity className="w-4 h-4" />
            <span>Telemetry</span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== REUSABLE 10% RIGHT PANE CONTENT (ICONS OR NUMBERS ONLY) ====================
  const renderRightPaneTiles = () => (
    <div className="w-full h-full flex flex-col gap-1.5 min-h-0">
      {/* 1. Battery Pack A % */}
      <button
        type="button"
        onClick={() => selectCenterItem('battery')}
        title="Battery Pack A Details"
        className={`flex-1 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 ${
          centerFocus === 'battery' ? tileActive : tileBase
        }`}
      >
        <span className="text-[10px] font-gauge font-bold opacity-75 leading-none">A</span>
        <span className="font-gauge text-base font-bold tabular-nums leading-none text-emerald-500">
          {Math.round(bms.packASoc)}%
        </span>
      </button>

      {/* 2. Battery Pack B % (Dual-Battery Mode) or + ADD (Single-Battery Mode) */}
      <button
        type="button"
        onClick={() => {
          if (bms.batteryBInstalled) {
            selectCenterItem('battery');
          } else {
            setSwapInitialTab('range_ext');
            selectCenterItem('swap');
          }
        }}
        title={
          bms.batteryBInstalled
            ? 'Battery Pack B Details'
            : 'Single-Battery Mode — Tap to Add Battery B (Range Extension)'
        }
        className={`flex-1 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 ${
          centerFocus === 'battery' ? tileActive : tileBase
        }`}
      >
        <span className="text-[10px] font-gauge font-bold opacity-75 leading-none">B</span>
        {bms.batteryBInstalled ? (
          <span className="font-gauge text-base font-bold tabular-nums leading-none text-cyan-500">
            {Math.round(bms.packBSoc)}%
          </span>
        ) : (
          <span className="font-gauge text-[10px] font-bold leading-none text-sky-500">
            + ADD
          </span>
        )}
      </button>

      {/* 3. Temperature: Motor & Battery A/B numbers */}
      <button
        type="button"
        onClick={() => selectCenterItem('temp')}
        title="Motor & Battery A/B Temperatures"
        className={`flex-[1.15] rounded-2xl border flex flex-col items-center justify-center gap-0.5 px-1 transition-all min-h-0 ${
          centerFocus === 'temp' ? tileActive : tileBase
        }`}
      >
        <Thermometer className="w-3.5 h-3.5 text-amber-500 shrink-0" />
        <span className="font-gauge text-xs font-bold tabular-nums leading-none">
          {motorTelemetry.motorTempC}°
        </span>
        <span className="font-mono-telemetry text-[9px] font-bold tabular-nums leading-none opacity-80">
          {bms.packATempC}°/{bms.packBTempC}°
        </span>
      </button>

      {/* 4. Quick Access: Port Nav (Project Navigation onto Cluster Center Card) */}
      <button
        type="button"
        onClick={onToggleClusterMaps}
        title={
          clusterNavLayout === 'Nav split'
            ? 'Stop projecting Navigation on Cluster Center Card'
            : 'Port Nav — Project Navigation onto Cluster Center Card'
        }
        aria-label="Port Nav to Cluster Center Card"
        className={`flex-1 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 ${
          clusterNavLayout === 'Nav split'
            ? isLight
              ? 'bg-[#a6e62e] border-black text-slate-950 shadow-sm'
              : 'bg-[#b8f23c] border-white text-slate-950 shadow-sm'
            : tileBase
        }`}
      >
        <MapPin
          className={`w-4 h-4 shrink-0 ${
            clusterNavLayout === 'Nav split'
              ? 'text-slate-950'
              : isLight
              ? 'text-sky-600'
              : 'text-cyan-400'
          }`}
        />
        <span className="text-[9px] font-gauge font-bold leading-none tracking-tight">
          PORT NAV
        </span>
      </button>

      {/* 5. Quick Access: Maximize (Expand Cluster Center Card to Full Extended Navigation) */}
      <button
        type="button"
        onClick={onToggleClusterNavFull}
        title={
          clusterNavLayout === 'Nav full'
            ? 'Exit Full Extended Navigation on Cluster'
            : 'Maximize Cluster Center Card to Full Screen'
        }
        aria-label="Maximize Cluster Navigation to Full Screen"
        className={`flex-1 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 ${
          clusterNavLayout === 'Nav full'
            ? isLight
              ? 'bg-[#a6e62e] border-black text-slate-950 shadow-sm'
              : 'bg-[#b8f23c] border-white text-slate-950 shadow-sm'
            : tileBase
        }`}
      >
        <Maximize2
          className={`w-4 h-4 shrink-0 ${
            clusterNavLayout === 'Nav full'
              ? 'text-slate-950'
              : isLight
              ? 'text-sky-600'
              : 'text-cyan-400'
          }`}
        />
        <span className="text-[9px] font-gauge font-bold leading-none tracking-tight">
          MAXIMIZE
        </span>
      </button>

      {/* 6. Settings (Icon Only) */}
      <button
        type="button"
        onClick={() => selectCenterItem('settings')}
        title="Settings"
        aria-label="Open Settings"
        className={`flex-1 rounded-2xl border flex items-center justify-center transition-all min-h-0 ${
          centerFocus === 'settings' ? tileActive : tileBase
        }`}
      >
        <Settings
          className={`w-5 h-5 ${
            centerFocus === 'settings'
              ? isLight
                ? 'text-sky-600'
                : 'text-cyan-400'
              : ''
          }`}
        />
      </button>
    </div>
  );

  // ==================== REUSABLE 10% LEFT PANE CONTENT (NAV / FM PLAYER / PHONE) ====================
  const renderLeftPaneTiles = () => (
    <div className="w-full h-full flex flex-col gap-2 min-h-0">
      {/* 1. NAV Button (Icon Only) */}
      <button
        type="button"
        onClick={() => selectCenterItem('navigation')}
        title={isAndroidAuto ? 'Google Maps (AA)' : isCarPlay ? 'Apple Maps (CarPlay)' : 'Navigation'}
        aria-label="Navigation"
        className={`relative flex-1 rounded-2xl border flex flex-col items-center justify-center transition-all min-h-0 ${
          centerFocus === 'navigation' ? tileActive : tileBase
        }`}
      >
        {isPhoneConnected && (
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        )}
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center ${
            isPhoneConnected
              ? 'bg-emerald-600 text-white'
              : isLight
              ? 'bg-sky-600 text-white'
              : 'bg-cyan-500 text-slate-950'
          }`}
        >
          <Navigation className="w-5 h-5" />
        </div>
      </button>

      {/* 2. FM / Small Player (Compact Icon + Frequency Number + Play/Pause Button) */}
      <div
        onClick={() => selectCenterItem('fm')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') selectCenterItem('fm');
        }}
        title={isPhoneConnected ? `${streamingApp} Player` : `FM ${activeFm.freqMhz} MHz`}
        className={`flex-[1.2] rounded-2xl border flex flex-col items-center justify-center gap-1.5 px-1 cursor-pointer transition-all min-h-0 ${
          centerFocus === 'fm' ? tileActive : tileBase
        }`}
      >
        {isPhoneConnected ? (
          <Music className="w-5 h-5 text-emerald-500 shrink-0" />
        ) : (
          <Radio className="w-5 h-5 text-sky-500 shrink-0" />
        )}
        {!isPhoneConnected && (
          <span className="font-gauge text-xs font-bold tabular-nums leading-none">
            {activeFm.freqMhz}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePlayMedia();
          }}
          aria-label={isPlayingMedia ? 'Pause audio' : 'Play audio'}
          className="w-7 h-7 rounded-full bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center shrink-0"
        >
          {isPlayingMedia ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" />
          )}
        </button>
      </div>

      {/* 3. Call / Phone Button (Icon Only) */}
      <button
        type="button"
        onClick={() => selectCenterItem('phone')}
        title={isPhoneConnected ? `Phone · ${connectedPhoneName}` : 'Phone'}
        aria-label="Phone"
        className={`relative flex-1 rounded-2xl border flex items-center justify-center transition-all min-h-0 ${
          centerFocus === 'phone' ? tileActive : tileBase
        }`}
      >
        {isPhoneConnected && (
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        )}
        <Phone
          className={`w-6 h-6 ${
            callState.callState !== 'IDLE'
              ? 'text-emerald-500 animate-bounce'
              : isPhoneConnected
              ? 'text-emerald-500'
              : ''
          }`}
        />
      </button>
    </div>
  );

  // ==================== REUSABLE TOP BAR (VOLUME + DARK/LIGHT + LIVE TIME & DATE) ====================
  const renderTopBar = () => (
    <header
      className={`px-3 py-1.5 rounded-2xl border flex flex-col gap-1 shrink-0 ${tileBase}`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onStepVolume(5)}
          className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-xs font-gauge font-bold shrink-0 ${
            isLight
              ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
              : 'border-white hover:bg-sky-500/10'
          }`}
          title="Increase Volume"
        >
          <Volume2 className="w-3.5 h-3.5 text-sky-500" />
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 flex items-center gap-2 min-w-0">
          <div
            className={`flex-1 h-2 rounded-full overflow-hidden ${
              isLight ? 'bg-[#d8d7d0]' : 'bg-slate-800'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all ${
                isSystemMuted ? 'bg-rose-500' : 'bg-sky-500'
              }`}
              style={{ width: `${isSystemMuted ? 0 : systemVolume}%` }}
            />
          </div>
          <span className="font-mono-telemetry text-[11px] font-bold tabular-nums w-9 text-right shrink-0">
            {isSystemMuted ? 'MUTE' : `${systemVolume}%`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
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
            type="button"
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

          {/* Rounded Icon-Only Dark / Light Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-all ml-0.5 ${
              isLight
                ? 'bg-slate-900 text-amber-300 border-black hover:bg-slate-800'
                : 'bg-[#f5f4ef] text-slate-900 border-white hover:bg-[#e8e7e1]'
            }`}
            title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {isLight ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-500" />
            )}
          </button>
        </div>
      </div>

      {/* Sub-row: Live Time (left) · Optional Connected Phone Pill (center) · Live Date (right) */}
      <div className="flex items-center justify-between text-[11px] font-mono-telemetry leading-none pt-0.5">
        <span className="font-bold tabular-nums">{formatTopTime(now)}</span>
        {isPhoneConnected ? (
          <button
            type="button"
            onClick={() => onNavigateTo('projection')}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-gauge font-bold truncate max-w-[55%] ${
              isLight
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-500'
                : 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/60'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="truncate">{connectedPhoneName} · Connected</span>
          </button>
        ) : (
          <span className="text-[10px] opacity-60 font-gauge tracking-wider">ISHMIN IVI</span>
        )}
        <span className="font-bold tabular-nums opacity-85">{formatTopDate(now)}</span>
      </div>
    </header>
  );

  // ==================== MAIN 7.9" IVI SHELL: TOP / LEFT / RIGHT SLIDERS OR PINNED ====================
  return (
    <div
      className={`relative w-full h-full flex gap-2 p-2 select-none font-sans overflow-hidden transition-colors duration-200 ${
        isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b14] text-white'
      }`}
    >
      {/* ==================== LEFT PANE (10% WIDTH): DOCKED ALWAYS VISIBLE OR SLIDE-IN DRAWER ==================== */}
      {centerFocus !== 'swap' &&
        (leftPaneAlwaysVisible ? (
          <aside className="w-[10%] min-w-[66px] max-w-[100px] shrink-0 min-h-0 z-20">
            {renderLeftPaneTiles()}
          </aside>
        ) : (
          <aside
            className={`absolute top-2 bottom-2 left-2 w-[10%] min-w-[68px] max-w-[104px] z-40 transition-transform duration-200 ease-out ${
              leftPaneOpen ? 'translate-x-0' : '-translate-x-[120%] pointer-events-none'
            }`}
          >
            {renderLeftPaneTiles()}
          </aside>
        ))}

      {/* Unified Click-Outside Backdrop when any Slide-In Pane or Top Bar is open */}
      {((!topBarAlwaysVisible && topBarOpen) ||
        (!leftPaneAlwaysVisible && leftPaneOpen && centerFocus !== 'swap') ||
        (!rightPaneAlwaysVisible && rightPaneOpen)) && (
        <div
          onClick={() => {
            setTopBarOpen(false);
            setLeftPaneOpen(false);
            setRightPaneOpen(false);
          }}
          className="absolute inset-0 bg-black/25 z-30 transition-opacity"
        />
      )}

      {/* ==================== CENTER COLUMN (COVERS LEFT + CENTER WHEN SWAP HUB OPEN) ==================== */}
      <div className="flex-1 min-w-0 flex flex-col gap-2 min-h-0 relative">
        {/* TOP BAR: DOCKED ALWAYS VISIBLE OR SLIDE-DOWN DRAWER */}
        {topBarAlwaysVisible ? (
          renderTopBar()
        ) : (
          <div
            className={`absolute top-0 left-0 right-0 z-40 transition-transform duration-200 ease-out ${
              topBarOpen ? 'translate-y-0' : '-translate-y-[130%] pointer-events-none'
            }`}
          >
            {renderTopBar()}
          </div>
        )}

        {/* CENTER CONSOLE VIEWPORT */}
        <section
          className={`flex-1 rounded-2xl border relative flex flex-col justify-between overflow-hidden min-h-0 ${
            centerFocus === 'settings' || centerFocus === 'telemetry' || centerFocus === 'swap'
              ? 'p-0'
              : 'p-3'
          } ${tileBase}`}
        >
          {/* Maximize Button for Expanded Center Views (Battery / FM / Phone / Temp / Navigation) */}
          {centerFocus !== 'home' &&
            centerFocus !== 'settings' &&
            centerFocus !== 'telemetry' &&
            centerFocus !== 'swap' && (
              <button
                type="button"
                onClick={handleExpandCenterToFull}
                title="Maximize to Full Screen"
                aria-label="Maximize to Full Screen"
                className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-xl flex items-center justify-center border transition-all ${
                  isLight
                    ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                    : 'bg-[#080d17] border-white text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}

          {/* 1. HOME SCREEN — Ishmin Logo + Speed (Tapping toggles minimized Slide-In Top/Side Bars) */}
          {centerFocus === 'home' && (
            <div
              onClick={() => {
                const anyMinimizedOpen =
                  (!topBarAlwaysVisible && topBarOpen) ||
                  (!leftPaneAlwaysVisible && leftPaneOpen) ||
                  (!rightPaneAlwaysVisible && rightPaneOpen);
                const nextOpen = !anyMinimizedOpen;
                if (!topBarAlwaysVisible) setTopBarOpen(nextOpen);
                if (!leftPaneAlwaysVisible) setLeftPaneOpen(nextOpen);
                if (!rightPaneAlwaysVisible) setRightPaneOpen(nextOpen);
              }}
              className="flex-1 flex flex-col items-center justify-center gap-2 cursor-pointer"
            >
              <img
                src={
                  isLight
                    ? '/assets/branding/ishmin-motors-logo-light.png'
                    : '/assets/branding/ishmin-motors-logo.png'
                }
                alt="Ishmin Motors"
                className="h-9 w-auto object-contain mb-1 select-none"
              />
              <div className="flex items-baseline gap-2">
                <span className="font-gauge text-6xl sm:text-7xl font-bold tabular-nums leading-none">
                  {Math.round(motorTelemetry.speedKmh)}
                </span>
                <span className="text-sm font-gauge font-bold text-slate-400">KM/H</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 mt-2 font-mono-telemetry text-xs">
                <div className="px-3 py-1 rounded-lg bg-sky-600 text-white font-gauge font-bold text-sm">
                  {gear}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCenterFocus('battery');
                  }}
                  title="View Battery Details"
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors ${
                    bms.soc < 20
                      ? 'border-rose-500/80 text-rose-500 bg-rose-500/10'
                      : isLight
                      ? 'border-emerald-600/70 text-emerald-700 bg-emerald-500/10 hover:bg-emerald-500/20'
                      : 'border-emerald-400/70 text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25'
                  }`}
                >
                  <Battery className="w-3.5 h-3.5 shrink-0" />
                  <strong className="tabular-nums font-gauge">{Math.round(bms.soc)}%</strong>
                  <span className="text-[10px] opacity-80">
                    {bms.batteryBInstalled ? 'A+B' : 'A'} · {Math.round(vehicleTrip.estimatedRangeKm)} km
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleDriveMode();
                  }}
                  className="hover:underline"
                >
                  <span className="text-slate-400 mr-1">MODE</span>
                  <strong className="text-sky-500">{driveMode}</strong>
                </button>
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

          {/* 2. EXPANDED NAVIGATION IN CENTER CONSOLE */}
          {centerFocus === 'navigation' && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="flex items-center justify-between gap-2 pr-10">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Navigation
                    className={`w-4 h-4 shrink-0 ${
                      isAndroidAuto ? 'text-emerald-500' : 'text-sky-500'
                    }`}
                  />
                  <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                    {isPhoneConnected
                      ? `GOOGLE MAPS · ${connectedPhoneName}`
                      : 'GOOGLE MAPS NAVIGATION'}
                  </span>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mapInput.trim()) setMapQuery(mapInput.trim());
                }}
                className={`mt-1.5 flex items-center gap-1.5 px-2.5 py-1 rounded-xl border ${
                  isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <input
                  type="text"
                  value={mapInput}
                  onChange={(e) => setMapInput(e.target.value)}
                  placeholder="Search destination on Google Maps..."
                  className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="px-2.5 py-0.5 rounded-lg bg-sky-600 text-white text-[10px] font-gauge font-bold shrink-0"
                >
                  GO
                </button>
              </form>

              <div
                className={`relative flex-1 my-1.5 rounded-xl overflow-hidden border ${
                  isLight ? 'border-black bg-[#e8eceb]' : 'border-white bg-[#050a14]'
                }`}
              >
                {isOnline ? (
                  <iframe
                    title="Google Maps Live Navigation"
                    src={googleMapsEmbedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2">
                    <Navigation className="w-7 h-7 text-sky-500" />
                    <div className="text-xs font-gauge font-bold">
                      CONNECT WI-FI FOR LIVE GOOGLE MAPS
                    </div>
                  </div>
                )}

                {/* Cluster Projection Controls: Port Nav (Split) + Maximize Cluster (Full Extended) */}
                <div className="absolute bottom-2 right-2 flex items-center gap-1.5 z-10">
                  <button
                    type="button"
                    onClick={onToggleClusterMaps}
                    title="Port Navigation to Cluster Center Card"
                    className={`h-8 px-2.5 rounded-full flex items-center justify-center gap-1 border shadow-md text-[10px] font-gauge font-bold transition-all whitespace-nowrap ${
                      clusterNavLayout === 'Nav split'
                        ? isLight
                          ? 'bg-[#a6e62e] border-black text-slate-950'
                          : 'bg-[#b8f23c] border-white text-slate-950'
                        : isLight
                        ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e5e4dd]'
                        : 'bg-[#0d1424] border-white text-cyan-300 hover:bg-slate-800'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>Port Nav</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleClusterNavFull}
                    title="Maximize Cluster Navigation to Full Extended View"
                    className={`h-8 px-2.5 rounded-full flex items-center justify-center gap-1 border shadow-md text-[10px] font-gauge font-bold transition-all whitespace-nowrap ${
                      clusterNavLayout === 'Nav full'
                        ? isLight
                          ? 'bg-[#a6e62e] border-black text-slate-950'
                          : 'bg-[#b8f23c] border-white text-slate-950'
                        : isLight
                        ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e5e4dd]'
                        : 'bg-[#0d1424] border-white text-cyan-300 hover:bg-slate-800'
                    }`}
                  >
                    <PanelTop className="w-3.5 h-3.5 shrink-0" />
                    <span>Cluster Full</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. EXPANDED FM / STREAMING PLAYER IN CENTER CONSOLE */}
          {centerFocus === 'fm' && (
            <div className="flex-1 flex flex-col justify-between pr-10 min-h-0">
              <div className="flex items-center gap-2">
                {isPhoneConnected ? (
                  <Music className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Radio className="w-4 h-4 text-sky-500" />
                )}
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  {isPhoneConnected ? streamingApp : 'FM RADIO TUNER'}
                </span>
              </div>

              {!isPhoneConnected ? (
                <div className="my-auto space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-gauge text-4xl font-bold tabular-nums text-sky-500">
                      {activeFm.freqMhz}
                    </span>
                    <span className="text-xs text-slate-400">MHz · {activeFm.name}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {INDIAN_FM_STATIONS.map((st, idx) => (
                      <button
                        type="button"
                        key={st.freqMhz}
                        onClick={() => onSelectFmStation(idx)}
                        className={`py-2 px-1 rounded-xl text-center border transition-all ${
                          idx === fmStationIndex
                            ? 'bg-sky-600 text-white border-black dark:border-white font-bold'
                            : isLight
                            ? 'bg-[#eae9e3] border-black text-slate-800'
                            : 'bg-[#080d17] border-white/60 text-slate-200'
                        }`}
                      >
                        <div className="font-gauge text-xs font-bold">{st.freqMhz}</div>
                        <div className="text-[9px] truncate opacity-80">{st.name}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="my-auto space-y-3">
                  <div className="grid grid-cols-4 gap-1.5">
                    {STREAMING_APPS.map((app) => (
                      <button
                        type="button"
                        key={app}
                        onClick={() => onSelectStreamingApp(app)}
                        className={`py-2 px-2 rounded-xl text-[10px] font-gauge font-bold border ${
                          streamingApp === app
                            ? 'bg-emerald-600 text-white border-black dark:border-white'
                            : isLight
                            ? 'bg-[#eae9e3] border-black text-slate-800'
                            : 'bg-[#080d17] border-white/60 text-slate-200'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="text-base font-bold">{streamingApp}</div>
                    <div className="text-xs text-slate-400">
                      {connectedPhoneName} · Bluetooth AVRCP Controls
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onPrevMedia}
                  className={`p-2 rounded-xl border ${
                    isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white/70'
                  }`}
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlayMedia}
                  className="w-10 h-10 rounded-full bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center"
                >
                  {isPlayingMedia ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNextMedia}
                  className={`p-2 rounded-xl border ${
                    isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white/70'
                  }`}
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* 4. EXPANDED PHONE DIRECTORY IN CENTER CONSOLE (RECENTS / FAVORITES / CONTACTS — NO DIALPAD) */}
          {centerFocus === 'phone' && (
            <div className="flex-1 flex flex-col gap-2 min-h-0 pr-10">
              <div className="flex items-center gap-2 shrink-0">
                <Phone className="w-4 h-4 text-emerald-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                  {isPhoneConnected ? `${connectedPhoneName} · Phone` : 'Handsfree Phone'}
                </span>
              </div>

              {!isPhoneConnected ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
                  <span className="text-xs opacity-75 max-w-xs">
                    Connect your smartphone via CarPlay / Android Auto to browse Recents, Favorites,
                    and Contacts.
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTo('projection')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-gauge font-bold"
                  >
                    Connect Phone (AA / CarPlay)
                  </button>
                </div>
              ) : (
                <div className="flex-1 min-h-0">
                  <PhoneDirectoryPanel connectedPhoneName={connectedPhoneName} compact />
                </div>
              )}
            </div>
          )}

          {/* 5. EXPANDED DUAL BATTERY PACK A & B IN CENTER CONSOLE */}
          {centerFocus === 'battery' && (
            <div className="flex-1 flex flex-col justify-between pr-10 min-h-0">
              <div className="flex items-center gap-2">
                <Battery className="w-4 h-4 text-emerald-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  DUAL BATTERY PACKS A &amp; B
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-auto">
                <div
                  className={`p-3 rounded-xl border ${
                    isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-gauge font-bold opacity-75">PACK A</span>
                    <span className="text-[10px] font-mono-telemetry text-emerald-500 font-bold">
                      SoH {bms.packASoh.toFixed(1)}%
                    </span>
                  </div>
                  <div className="font-gauge text-3xl font-bold tabular-nums text-emerald-500 my-1">
                    {bms.packASoc.toFixed(1)}%
                  </div>
                  <div className="text-[11px] font-mono-telemetry opacity-80">
                    {bms.packVoltage.toFixed(1)} V · {bms.packATempC}°C
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl border ${
                    isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-gauge font-bold opacity-75">PACK B</span>
                    <span className="text-[10px] font-mono-telemetry text-cyan-500 font-bold">
                      SoH {bms.packBSoh.toFixed(1)}%
                    </span>
                  </div>
                  <div className="font-gauge text-3xl font-bold tabular-nums text-cyan-500 my-1">
                    {bms.packBSoc.toFixed(1)}%
                  </div>
                  <div className="text-[11px] font-mono-telemetry opacity-80">
                    {(bms.packVoltage - 0.3).toFixed(1)} V · {bms.packBTempC}°C
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-mono-telemetry pt-2 border-t border-black/20 dark:border-slate-800">
                <span>
                  DTE: <strong>{vehicleTrip.estimatedRangeKm} km</strong>
                </span>
                <span>
                  {bms.packCurrent.toFixed(1)} A · {bms.packPowerKw.toFixed(2)} kW
                </span>
                <span>
                  Cells {bms.minCellVoltage.toFixed(2)}–{bms.maxCellVoltage.toFixed(2)}V
                </span>
              </div>
            </div>
          )}

          {/* 6. EXPANDED THERMAL MONITOR IN CENTER CONSOLE */}
          {centerFocus === 'temp' && (
            <div className="flex-1 flex flex-col justify-between pr-10 min-h-0">
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-amber-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">
                  MOTOR &amp; BATTERY THERMAL MONITOR
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-auto">
                {[
                  { label: 'MOTOR', val: `${motorTelemetry.motorTempC}°C`, accent: 'text-amber-500' },
                  { label: 'BATTERY A', val: `${bms.packATempC}°C`, accent: 'text-emerald-500' },
                  { label: 'BATTERY B', val: `${bms.packBTempC}°C`, accent: 'text-cyan-500' },
                  { label: 'AMBIENT', val: `${vehicleTrip.ambientTempC}°C`, accent: 'text-sky-500' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`p-3 rounded-xl border text-center ${
                      isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                    }`}
                  >
                    <span className="text-[10px] font-gauge opacity-75 block mb-1">{item.label}</span>
                    <span className={`font-gauge text-2xl font-bold tabular-nums ${item.accent}`}>
                      {item.val}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs font-mono-telemetry pt-2 border-t border-black/20 dark:border-slate-800">
                <span>
                  Inverter: <strong>{motorTelemetry.inverterTempC}°C</strong>
                </span>
                <span>
                  Max Cell Temp: <strong>{bms.maxCellTemp}°C</strong>
                </span>
              </div>
            </div>
          )}

          {/* 7. EMBEDDED TELEMETRY IN CENTER CONSOLE (with Maximize button) */}
          {centerFocus === 'telemetry' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <TelemetryScreen
                embedded
                bms={bms}
                motorTelemetry={motorTelemetry}
                vehicleTrip={vehicleTrip}
                history={history}
                onBack={() => setCenterFocus('home')}
                onMaximize={() => onNavigateTo('telemetry')}
                onResetTrip={onResetTrip}
              />
            </div>
          )}

          {/* 8. EMBEDDED SETTINGS IN CENTER CONSOLE (with Maximize button & Top/Left/Right Pane visibility toggles) */}
          {centerFocus === 'settings' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <SettingsScreen
                embedded
                driveMode={driveMode}
                regenLevel={regenLevel}
                cockpitClusterTheme={cockpitClusterTheme}
                headlightsOn={headlightsOn}
                autoHeadlightTheme={autoHeadlightTheme}
                topBarAlwaysVisible={topBarAlwaysVisible}
                leftPaneAlwaysVisible={leftPaneAlwaysVisible}
                rightPaneAlwaysVisible={rightPaneAlwaysVisible}
                onBack={() => setCenterFocus('home')}
                onMaximize={() => onNavigateTo('settings')}
                onSetDriveMode={onSetDriveMode}
                onSetRegenLevel={onSetRegenLevel}
                onSetCockpitClusterTheme={onSetCockpitClusterTheme}
                onToggleHeadlights={onToggleHeadlights}
                onToggleAutoHeadlightTheme={onToggleAutoHeadlightTheme}
                onToggleTopBarAlwaysVisible={onToggleTopBarAlwaysVisible}
                onToggleLeftPaneAlwaysVisible={onToggleLeftPaneAlwaysVisible}
                onToggleRightPaneAlwaysVisible={onToggleRightPaneAlwaysVisible}
              />
            </div>
          )}

          {/* 9. BATTERY SWAP & RANGE EXTENSION HUB (COVERS CENTER PANE + LEFT PANE) */}
          {centerFocus === 'swap' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <BatterySwapHub
                bms={bms}
                vehicleId={telemetryService.vehicleId}
                walletBalanceInr={telemetryService.walletBalanceInr}
                batteryBSubscription={telemetryService.batteryBSubscription}
                initialTab={swapInitialTab}
                onAbortToHome={() => setCenterFocus('home')}
              />
            </div>
          )}

          {/* Top-Edge Pull Handle for Slide-Down Top Bar (visible whenever Top Bar auto-hide mode is active) */}
          {!topBarAlwaysVisible && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTopBarOpen((prev) => !prev);
              }}
              aria-label={topBarOpen ? 'Hide Top Bar' : 'Open Top Bar'}
              title={topBarOpen ? 'Hide Top Bar' : 'Slide Down Top Bar'}
              className={`absolute top-0 left-1/2 -translate-x-1/2 z-30 w-16 h-5 rounded-b-xl border-x border-b flex items-center justify-center transition-all shadow-md ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                  : 'bg-[#0e1526] border-white text-cyan-300 hover:bg-slate-800'
              }`}
            >
              {topBarOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {/* Left-Edge Pull Handle for Slide-In Left Pane (visible whenever Left Pane auto-hide mode is active) */}
          {!leftPaneAlwaysVisible && centerFocus !== 'swap' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLeftPaneOpen((prev) => !prev);
              }}
              aria-label={leftPaneOpen ? 'Hide Left Pane' : 'Open Left Pane'}
              title={leftPaneOpen ? 'Hide Left Pane' : 'Slide In Left Pane'}
              className={`absolute left-0 top-1/2 -translate-y-1/2 z-30 h-16 w-5 rounded-r-xl border-y border-r flex items-center justify-center transition-all shadow-md ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                  : 'bg-[#0e1526] border-white text-cyan-300 hover:bg-slate-800'
              }`}
            >
              {leftPaneOpen ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {/* Right-Edge Pull Handle for Slide-In Right Pane (visible whenever auto-hide mode is active) */}
          {!rightPaneAlwaysVisible && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRightPaneOpen((prev) => !prev);
              }}
              aria-label={rightPaneOpen ? 'Hide Right Pane' : 'Open Right Pane'}
              title={rightPaneOpen ? 'Hide Right Pane' : 'Slide In Right Pane'}
              className={`absolute right-0 top-1/2 -translate-y-1/2 z-30 h-16 w-5 rounded-l-xl border-y border-l flex items-center justify-center transition-all shadow-md ${
                isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#dfded7]'
                  : 'bg-[#0e1526] border-white text-cyan-300 hover:bg-slate-800'
              }`}
            >
              {rightPaneOpen ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </section>

        {/* BOTTOM BAR (ALWAYS VISIBLE): Home | CarPlay / AA | Swap (Attached Icon) | Telemetry */}
        <nav
          className={`px-2 py-1.5 rounded-2xl border grid grid-cols-4 gap-1.5 shrink-0 ${tileBase}`}
        >
          <button
            type="button"
            onClick={() => selectCenterItem('home')}
            className={`py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
              centerFocus === 'home'
                ? 'bg-sky-600 text-white shadow-sm'
                : isLight
                ? 'hover:bg-[#e5e4dd] text-slate-800'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTo('projection')}
            className={`relative py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
              isPhoneConnected
                ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-500'
                : isLight
                ? 'hover:bg-[#e5e4dd] text-slate-800'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span className="truncate">CarPlay / AA</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSwapInitialTab('swap');
              selectCenterItem('swap');
            }}
            title="Battery Swap & Range Extension"
            aria-label="Open Battery Swap and Range Extension"
            className={`py-1 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
              centerFocus === 'swap'
                ? 'bg-emerald-600 text-white shadow-sm'
                : isLight
                ? 'hover:bg-[#e5e4dd] text-slate-800'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <img
              src="/assets/aistudio/image_1c0084df.png"
              alt="Swap"
              className="w-6 h-6 rounded-full object-cover shrink-0"
            />
            <span>Swap</span>
          </button>

          <button
            type="button"
            onClick={() => selectCenterItem('telemetry')}
            className={`py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
              centerFocus === 'telemetry'
                ? 'bg-sky-600 text-white shadow-sm'
                : isLight
                ? 'hover:bg-[#e5e4dd] text-slate-800'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" />
            <span>Telemetry</span>
          </button>
        </nav>
      </div>

      {/* ==================== RIGHT PANE (10% WIDTH): DOCKED ALWAYS VISIBLE OR SLIDE-IN DRAWER ==================== */}
      {rightPaneAlwaysVisible ? (
        <aside className="w-[10%] min-w-[66px] max-w-[100px] shrink-0 min-h-0 z-20">
          {renderRightPaneTiles()}
        </aside>
      ) : (
        <aside
          className={`absolute top-2 bottom-2 right-2 w-[10%] min-w-[68px] max-w-[104px] z-40 transition-transform duration-200 ease-out ${
            rightPaneOpen ? 'translate-x-0' : 'translate-x-[120%] pointer-events-none'
          }`}
        >
          {renderRightPaneTiles()}
        </aside>
      )}
    </div>
  );
};
