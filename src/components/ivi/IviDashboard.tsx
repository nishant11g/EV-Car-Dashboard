/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - 7-inch IVI Home & Progressive Expansion Interface
 * Layout matches user 7" IVI sketch:
 *  - 25% Left: Navigation | FM (or YouTube Music/Amazon Music/JioSaavn/Spotify when AA/CarPlay connected) | Phone (blank until AA/CarPlay connected)
 *  - 50% Center: Top Always-Visible System Volume (+, level, -, Mute) | Center Stage (Numbers by default, 60% detail on side tap, Dotted-Square expands to 100% Full Screen) | Bottom Bar Navigation (Home, CarPlay/AA, Telemetry ONLY)
 *  - 25% Right: Battery (A% | B% + DTE/Range) | AA/CarPlay | Temp | Motor & Battery A/B Temp | Settings
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  BmsData,
  MotorTelemetry,
  VehicleTripData,
  Gear,
  DriveMode,
  ProjectionStatus,
  StreamingMusicApp,
  CockpitClusterTheme,
  ClusterNavLayout,
  COCKPIT_CLUSTER_THEMES,
} from '../../types/telemetry';
import { INDIAN_FM_STATIONS } from '../../services/telemetrySimulator';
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
  Search,
  Bluetooth,
  Wifi,
  Usb,
  RefreshCw,
  PanelTop,
} from 'lucide-react';

interface PairedBtPhone {
  name: string;
  mac: string;
  isPhone: boolean;
  connected: boolean;
}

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
  cockpitClusterTheme: CockpitClusterTheme;
  clusterNavLayout: ClusterNavLayout;
  clusterMapsEnabled: boolean;
  systemVolume: number;
  isSystemMuted: boolean;
  fmStationIndex: number;
  streamingApp: StreamingMusicApp;
  trackIndex: number;
  isPlayingMedia: boolean;
  onSetCockpitClusterTheme: (theme: CockpitClusterTheme) => void;
  onToggleClusterMaps: () => void;
  onToggleClusterNavFull: () => void;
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

const STREAMING_APPS: StreamingMusicApp[] = ['YouTube Music', 'Amazon Music', 'JioSaavn', 'Spotify'];

export const IviDashboard: React.FC<IviDashboardProps> = ({
  bms,
  motorTelemetry,
  vehicleTrip,
  gear,
  driveMode,
  projection,
  cockpitClusterTheme,
  clusterNavLayout,
  clusterMapsEnabled,
  systemVolume,
  isSystemMuted,
  fmStationIndex,
  streamingApp,
  trackIndex,
  isPlayingMedia,
  onSetCockpitClusterTheme,
  onToggleClusterMaps,
  onToggleClusterNavFull,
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

  // Real connected smartphone status (ONLY activated when user clicks AA / CARPLAY card box)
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

  const hasNativeBridge = typeof window !== 'undefined' && Boolean(window.IshminNativeBridge);

  // Native Wireless Bluetooth WPP + HFP + USB Phone inventory (strictly user-initiated)
  const [pairedPhones, setPairedPhones] = useState<PairedBtPhone[]>([]);
  const [availableUsbPhone, setAvailableUsbPhone] = useState<string>('');
  const [wifiSsid, setWifiSsid] = useState<string>('');
  const [wifiPass, setWifiPass] = useState<string>('');
  const [showWifiConfig, setShowWifiConfig] = useState<boolean>(false);
  const [aaSessionDetail, setAaSessionDetail] = useState<string>('');

  // Live Bluetooth HFP Call state + interactive Dialpad (zero dummy contacts)
  const [callState, setCallState] = useState<PhoneCallState>({
    callState: 'IDLE',
    phoneNumber: '',
    phoneName: '',
  });
  const [dialNumber, setDialNumber] = useState<string>('');
  const [dialStatusMsg, setDialStatusMsg] = useState<string>('');

  // Real interactive Google Maps query (uses live geolocation when available, zero fake routes)
  const [mapInput, setMapInput] = useState<string>('');
  const [mapQuery, setMapQuery] = useState<string>('India');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const refreshPairedPhones = useCallback(() => {
    try {
      window.IshminNativeBridge?.scanUsbNow?.();
      const rawPhones = window.IshminNativeBridge?.getPairedPhonesJson?.();
      if (rawPhones) {
        const parsed = JSON.parse(rawPhones);
        if (Array.isArray(parsed)) {
          setPairedPhones(parsed);
        }
      }
      const usbName = window.IshminNativeBridge?.getAvailableUsbPhoneName?.() || '';
      setAvailableUsbPhone(usbName);

      const rawWifi = window.IshminNativeBridge?.getDeviceWifiInfoJson?.();
      if (rawWifi) {
        const info = JSON.parse(rawWifi);
        if (info.ssid) {
          setWifiSsid((prev) => prev || info.ssid);
        }
      }
    } catch {
      // ignore in browser preview
    }
  }, []);

  useEffect(() => {
    refreshPairedPhones();
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onAvail = (e: Event) => {
      const detail = (e as CustomEvent<{ usbAvailable: boolean; usbPhoneName: string }>).detail;
      if (detail) setAvailableUsbPhone(detail.usbAvailable ? detail.usbPhoneName : '');
    };
    const onAaSession = (e: Event) => {
      const detail = (
        e as CustomEvent<{ connected: boolean; stage: string; detail: string }>
      ).detail;
      if (detail) {
        setAaSessionDetail(detail.detail || detail.stage || '');
      }
    };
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
    window.addEventListener('ishmin-available-devices', onAvail);
    window.addEventListener('ishmin-aa-session', onAaSession);
    window.addEventListener('ishmin-call-event', onCall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('ishmin-available-devices', onAvail);
      window.removeEventListener('ishmin-aa-session', onAaSession);
      window.removeEventListener('ishmin-call-event', onCall);
    };
  }, [refreshPairedPhones]);

  useEffect(() => {
    if (centerFocus === 'projection') {
      refreshPairedPhones();
    }
  }, [centerFocus, refreshPairedPhones]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
        setMapQuery((prev) => (prev === 'India' ? coords : prev));
      },
      () => {
        // Geolocation unavailable on device; keep user-searchable Google Maps
      },
      { timeout: 5000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (!isPhoneConnected) {
      setDialStatusMsg('');
      setCallState({ callState: 'IDLE', phoneNumber: '', phoneName: '' });
    }
  }, [isPhoneConnected]);

  const handleConnectWirelessBtPhone = (phone: PairedBtPhone) => {
    setAaSessionDetail(`Connecting Wireless AA (BT WPP + HFP) to ${phone.name}...`);
    try {
      if (window.IshminNativeBridge?.connectPhoneWireless?.(phone.mac, phone.name, wifiSsid, wifiPass)) {
        return;
      }
    } catch {
      // fallback below
    }
    onStartAndroidAuto();
  };

  const handleConnectUsbPhone = () => {
    setAaSessionDetail(`Starting USB AOA with ${availableUsbPhone || 'USB Phone'}...`);
    try {
      if (window.IshminNativeBridge?.connectPhoneUsb?.()) {
        return;
      }
    } catch {
      // fallback below
    }
    onStartAndroidAuto();
  };

  const handlePlaceCall = () => {
    const cleaned = dialNumber.trim();
    if (!cleaned) return;
    try {
      const handled = window.IshminNativeBridge?.dialPhoneNumber?.(cleaned);
      if (handled) {
        setDialStatusMsg(`Dialing ${cleaned} via ${connectedPhoneName}...`);
        return;
      }
    } catch {
      // ignore
    }
    setDialStatusMsg(`Pair ${connectedPhoneName} over Bluetooth HFP on Pi to place live calls`);
  };

  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${
    mapQuery === 'India' ? 5 : 14
  }&output=embed`;

  const activeFm = INDIAN_FM_STATIONS[fmStationIndex] || INDIAN_FM_STATIONS[0];
  void trackIndex;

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

        {/* 100% PHONE FULL SCREEN — Real Connected Phone + HFP Call Controls + Touch Dialpad */}
        {fullScreenItem === 'phone' && (
          <div className="flex-1 flex items-center justify-center my-2">
            <div className={`w-full max-w-md rounded-2xl p-5 border flex flex-col gap-3 ${tileBase}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="font-gauge font-bold text-sm truncate">{connectedPhoneName}</span>
                </div>
                <span className="text-[11px] font-mono-telemetry text-emerald-600 dark:text-emerald-400 font-bold">
                  HFP Connected
                </span>
              </div>

              {callState.callState !== 'IDLE' && (
                <div className="p-2.5 rounded-xl bg-emerald-600/15 border border-emerald-500 flex items-center justify-between gap-2">
                  <span className="text-xs font-gauge font-bold truncate">
                    {callState.callState}: {callState.phoneNumber || connectedPhoneName}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {callState.callState === 'RINGING' && (
                      <button
                        onClick={() => window.IshminNativeBridge?.answerPhoneCall?.()}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-gauge font-bold"
                      >
                        ANSWER
                      </button>
                    )}
                    <button
                      onClick={() => window.IshminNativeBridge?.hangUpPhoneCall?.()}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
                    >
                      <PhoneOff className="w-3.5 h-3.5" />
                      <span>{callState.callState === 'RINGING' ? 'DECLINE' : 'END'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`flex items-center justify-between px-3 py-2 rounded-xl border font-mono-telemetry text-lg font-bold ${
                  isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#070b14] border-white text-white'
                }`}
              >
                <span className="truncate">{dialNumber || 'Enter phone number'}</span>
                {dialNumber && (
                  <button
                    onClick={() => {
                      setDialNumber((d) => d.slice(0, -1));
                      setDialStatusMsg('');
                    }}
                    className="text-xs font-gauge font-bold px-2 py-1 rounded-lg bg-slate-500/20"
                  >
                    DEL
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      setDialNumber((d) => (d.length < 15 ? d + k : d));
                      setDialStatusMsg('');
                    }}
                    className={`py-2.5 rounded-xl border font-gauge text-base font-bold transition-all ${
                      isLight
                        ? 'bg-[#eae9e3] border-black text-slate-900 active:bg-[#d8d7cf]'
                        : 'bg-[#080d17] border-white text-white active:bg-slate-800'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>

              <button
                onClick={handlePlaceCall}
                disabled={!dialNumber.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-gauge font-bold flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                <span>CALL VIA {connectedPhoneName.toUpperCase()}</span>
              </button>

              {dialStatusMsg && (
                <div className="text-[11px] font-mono-telemetry text-center text-amber-600 dark:text-amber-400">
                  {dialStatusMsg}
                </div>
              )}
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
        {/* 1. NAVIGATION (Top-Left) — Switches in place to Google Maps (AA) or Apple Maps (CarPlay) when connected */}
        <div
          onClick={() => setCenterFocus('navigation')}
          className={`flex-[1.15] rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all min-h-0 ${
            centerFocus === 'navigation' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase truncate">
              {isAndroidAuto ? 'GOOGLE MAPS' : isCarPlay ? 'APPLE MAPS' : 'NAV'}
            </span>
            <span
              className={`font-mono-telemetry text-[10px] font-bold shrink-0 ${
                isPhoneConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-500'
              }`}
            >
              {isPhoneConnected ? 'LIVE' : 'MAP'}
            </span>
          </div>

          <div
            className={`relative flex-1 my-1.5 rounded-xl overflow-hidden border flex flex-col items-center justify-center gap-1 px-2 text-center ${
              isLight ? 'border-black bg-[#e8eceb]' : 'border-white bg-[#050912]'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center shadow ${
                isAndroidAuto ? 'bg-emerald-600' : 'bg-sky-500'
              }`}
            >
              <Navigation className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-[10px] font-gauge font-bold truncate max-w-full">
              {isPhoneConnected ? connectedPhoneName : 'Open Maps'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono-telemetry gap-1">
            <span className="font-semibold truncate">
              {isPhoneConnected ? 'Phone Navigation' : 'Tap to search'}
            </span>
            <span className="text-slate-400 shrink-0">
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* 2. FM (or YouTube Music / Amazon Music / JioSaavn / Spotify ONLY when AA/CarPlay connected) */}
        <div
          onClick={() => setCenterFocus('fm')}
          className={`flex-1 rounded-2xl p-2.5 border flex flex-col justify-between cursor-pointer transition-all min-h-0 ${
            centerFocus === 'fm' ? tileActive : tileBase
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              {isPhoneConnected ? (
                <Music className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <Radio className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              )}
              <span className="text-[11px] font-gauge font-bold tracking-wider uppercase truncate">
                {isPhoneConnected ? streamingApp : 'FM'}
              </span>
            </div>
            <span className="text-[10px] font-mono-telemetry text-slate-400 shrink-0">
              {isPlayingMedia ? 'PLAY' : 'PAUSE'}
            </span>
          </div>

          <div className="my-auto">
            {isPhoneConnected ? (
              <>
                <div className="text-xs font-bold truncate">{connectedPhoneName}</div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono-telemetry truncate">
                  {streamingApp} · Mobile Audio
                </div>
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

        {/* 3. PHONE (Bottom-Left) — Blank until AA/CarPlay connected; shows REAL phone name + dialer */}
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
              <PhoneCall className="w-3.5 h-3.5 text-emerald-500" />
            )}
          </div>

          {!isPhoneConnected ? (
            /* Blank until connected with AA / CarPlay */
            <div className="flex-1" />
          ) : (
            <>
              <div className="my-auto min-w-0">
                <div className="text-xs font-bold truncate">{connectedPhoneName}</div>
                <div className="text-[10px] font-mono-telemetry text-emerald-600 dark:text-emerald-400 font-bold truncate">
                  Connected
                </div>
              </div>
              <div
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setCenterFocus('phone')}
                  className="flex-1 py-1 rounded-lg text-[10px] font-gauge font-bold text-white bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  <span>DIALPAD</span>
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

            {/* Rounded Icon-Only Dark/Light Mode Button (Controls IVI, Cluster & Open Headunit Day/Night) */}
            <button
              onClick={toggleTheme}
              aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-all ml-1 ${
                isLight
                  ? 'bg-slate-900 text-amber-300 border-black hover:bg-slate-800'
                  : 'bg-[#f5f4ef] text-slate-900 border-white hover:bg-[#e8e7e1]'
              }`}
              title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-500" />}
            </button>
          </div>
        </div>

        {/* REAL CONNECTED SMARTPHONE BANNER — Appears on Primary IVI Display 0 ONLY when connected via AA / CARPLAY */}
        {isPhoneConnected && (
          <div
            onClick={() => setCenterFocus('phone')}
            className={`px-3 py-1 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-xs ${
              isLight
                ? 'bg-emerald-50 border-black text-slate-900'
                : 'bg-emerald-950/60 border-emerald-400/70 text-white'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-gauge font-bold truncate">{connectedPhoneName}</span>
              <span className="text-[11px] font-mono-telemetry text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
                · Connected
              </span>
            </div>
            <span className="text-[10px] font-mono-telemetry text-slate-500 dark:text-slate-300 shrink-0">
              {projection.connectionMode === 'USB_WIRED' ? 'USB-AOA' : isCarPlay ? 'CARPLAY' : 'WIRELESS AA'}
            </span>
          </div>
        )}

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

          {/* 2. NAVIGATION (60% Detail in Center — Live Google Maps on Display 0) */}
          {centerFocus === 'navigation' && (
            <div className="flex-1 flex flex-col justify-between min-h-0">
              <div className="flex items-center justify-between gap-2 pr-8">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Navigation className={`w-4 h-4 shrink-0 ${isAndroidAuto ? 'text-emerald-500' : 'text-sky-500'}`} />
                  <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                    {isPhoneConnected
                      ? `GOOGLE MAPS · ${connectedPhoneName}`
                      : 'GOOGLE MAPS NAVIGATION'}
                  </span>
                </div>
              </div>

              {/* Real Search Input for Google Maps */}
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
                  className="px-2 py-0.5 rounded-lg bg-sky-600 text-white text-[10px] font-gauge font-bold shrink-0"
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
                    <div className="text-xs font-gauge font-bold">CONNECT WI-FI FOR LIVE GOOGLE MAPS</div>
                    <div className="text-[11px] text-slate-400">
                      Connect Raspberry Pi Wi-Fi or your smartphone hotspot to load interactive Google Maps navigation.
                    </div>
                  </div>
                )}

                {/* Cluster Nav Controls (1: Split Overview on Cluster, 2: Full Extended on Cluster, 3: Maximize IVI) */}
                <div
                  className="absolute bottom-2 right-2 flex items-center gap-1.5 z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={onToggleClusterMaps}
                    title={
                      clusterNavLayout === 'Nav split'
                        ? 'Turn OFF Split Navigation on Cluster'
                        : 'Project Split Navigation onto Cluster'
                    }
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
                    <span>Split</span>
                  </button>

                  <button
                    onClick={onToggleClusterNavFull}
                    title={
                      clusterNavLayout === 'Nav full'
                        ? 'Turn OFF Full Extended Navigation on Cluster'
                        : 'Expand Navigation to Full Extended View on Cluster'
                    }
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
                    <span>Full</span>
                  </button>

                  <button
                    onClick={() => onNavigateTo('navigation')}
                    title="Maximize Navigation to Full Screen"
                    className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-md transition-all shrink-0 ${
                      isLight
                        ? 'bg-[#f5f4ef] border-black text-slate-800 hover:bg-[#e5e4dd]'
                        : 'bg-[#0d1424] border-white text-cyan-300 hover:bg-slate-800'
                    }`}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono-telemetry gap-2">
                <span className="truncate font-semibold">
                  {isPhoneConnected
                    ? `Phone Navigation Active (${connectedPhoneName}) · Cluster: ${clusterNavLayout}`
                    : `Cluster Nav: ${clusterNavLayout}`}
                </span>
                <span className="text-slate-500 shrink-0">
                  {isOnline ? 'LIVE MAP' : 'OFFLINE'}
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
                    <div className="text-sm font-bold">{streamingApp}</div>
                    <div className="text-xs text-slate-400">
                      {connectedPhoneName} · Bluetooth AVRCP Controls
                    </div>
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

          {/* 5. PHONE (60% Detail — Real Connected Phone + Live Bluetooth HFP Call Controls + Touch Dialpad) */}
          {centerFocus === 'phone' && (
            <div className="flex-1 flex flex-col justify-between min-h-0 pr-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                  {isPhoneConnected ? `${connectedPhoneName} · Connected` : 'PHONE'}
                </span>
              </div>

              {!isPhoneConnected ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center">
                  Tap the AA / CARPLAY card to connect your phone for Bluetooth HFP calls
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-between gap-1.5 my-1 min-h-0">
                  {callState.callState !== 'IDLE' && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-emerald-600/15 border border-emerald-500 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-gauge font-bold truncate">
                        {callState.callState}: {callState.phoneNumber || connectedPhoneName}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {callState.callState === 'RINGING' && (
                          <button
                            onClick={() => window.IshminNativeBridge?.answerPhoneCall?.()}
                            className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-gauge font-bold"
                          >
                            ANSWER
                          </button>
                        )}
                        <button
                          onClick={() => window.IshminNativeBridge?.hangUpPhoneCall?.()}
                          className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-gauge font-bold flex items-center gap-0.5"
                        >
                          <PhoneOff className="w-3 h-3" />
                          <span>{callState.callState === 'RINGING' ? 'DECLINE' : 'END'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div
                    className={`flex items-center justify-between px-2.5 py-1 rounded-xl border font-mono-telemetry text-sm font-bold ${
                      isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#070b14] border-white text-white'
                    }`}
                  >
                    <span className="truncate">{dialNumber || 'Dial number...'}</span>
                    {dialNumber && (
                      <button
                        onClick={() => {
                          setDialNumber((d) => d.slice(0, -1));
                          setDialStatusMsg('');
                        }}
                        className="text-[10px] font-gauge font-bold px-1.5 py-0.5 rounded bg-slate-500/20"
                      >
                        DEL
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          setDialNumber((d) => (d.length < 15 ? d + k : d));
                          setDialStatusMsg('');
                        }}
                        className={`py-1.5 rounded-lg border font-gauge text-xs font-bold ${
                          isLight
                            ? 'bg-[#eae9e3] border-black text-slate-900 active:bg-[#d8d7cf]'
                            : 'bg-[#080d17] border-white text-white active:bg-slate-800'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handlePlaceCall}
                    disabled={!dialNumber.trim()}
                    className="w-full py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-gauge font-bold flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>CALL</span>
                  </button>

                  {dialStatusMsg && (
                    <div className="text-[10px] font-mono-telemetry text-amber-600 dark:text-amber-400 truncate">
                      {dialStatusMsg}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 6. AA / CARPLAY (60% Native Wireless Bluetooth WPP + Wi-Fi 5288 & USB Connection Manager — Strictly User-Initiated) */}
          {centerFocus === 'projection' && (
            <div className="flex-1 flex flex-col justify-between gap-2 pr-6 min-h-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bluetooth className="w-4 h-4 text-sky-500 shrink-0" />
                  <span className="font-gauge font-bold text-xs uppercase tracking-wider truncate">
                    WIRELESS ANDROID AUTO · BLUETOOTH
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setShowWifiConfig((v) => !v)}
                    title="Wi-Fi Handoff Settings"
                    className={`px-2 py-1 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 ${
                      isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                    }`}
                  >
                    <Wifi className="w-3 h-3 text-emerald-500" />
                    <span>WI-FI</span>
                  </button>
                  <button
                    onClick={refreshPairedPhones}
                    title="Refresh Paired Phones"
                    className={`p-1 rounded-lg border ${
                      isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                  </button>
                </div>
              </div>

              {showWifiConfig && (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="Wi-Fi SSID (for WPP)"
                    className={`px-2 py-1 rounded-lg border text-[11px] focus:outline-none ${
                      isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#080d17] border-white text-white'
                    }`}
                  />
                  <input
                    type="password"
                    value={wifiPass}
                    onChange={(e) => setWifiPass(e.target.value)}
                    placeholder="Wi-Fi Password"
                    className={`px-2 py-1 rounded-lg border text-[11px] focus:outline-none ${
                      isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#080d17] border-white text-white'
                    }`}
                  />
                </div>
              )}

              {/* Paired Bluetooth Phones + Optional USB Phone */}
              <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0 pr-0.5">
                {pairedPhones.map((phone) => (
                  <button
                    key={phone.mac}
                    onClick={() => handleConnectWirelessBtPhone(phone)}
                    className={`w-full px-2.5 py-2 rounded-xl border flex items-center justify-between text-left transition-all ${
                      isPhoneConnected && connectedPhoneName === phone.name
                        ? 'border-emerald-500 bg-emerald-600/15'
                        : isLight
                        ? 'bg-[#eae9e3] border-black hover:bg-[#dfded7]'
                        : 'bg-[#080d17] border-white/60 hover:border-emerald-400'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-gauge text-xs font-bold truncate">{phone.name}</div>
                      <div className="text-[10px] font-mono-telemetry text-slate-500 truncate">
                        BT WPP + HFP · {phone.mac}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-gauge font-bold shrink-0">
                      {isPhoneConnected && connectedPhoneName === phone.name ? 'ACTIVE' : 'CONNECT'}
                    </span>
                  </button>
                ))}

                {availableUsbPhone && (
                  <button
                    onClick={handleConnectUsbPhone}
                    className={`w-full px-2.5 py-2 rounded-xl border flex items-center justify-between text-left ${
                      isLight
                        ? 'bg-amber-50 border-black hover:bg-amber-100'
                        : 'bg-amber-950/30 border-amber-500/70 hover:bg-amber-950/50'
                    }`}
                  >
                    <div className="min-w-0 pr-2 flex items-center gap-1.5">
                      <Usb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-gauge text-xs font-bold truncate">{availableUsbPhone}</div>
                        <div className="text-[10px] font-mono-telemetry text-slate-500">USB Cable Attached</div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-gauge font-bold shrink-0">
                      LINK USB
                    </span>
                  </button>
                )}

                {pairedPhones.length === 0 && !availableUsbPhone && (
                  <div className="h-full flex flex-col items-center justify-center text-center px-2 gap-1.5 py-2">
                    {hasNativeBridge ? (
                      <>
                        <div className="text-xs font-gauge font-bold">Pair Phone in emteria.OS Bluetooth</div>
                        <div className="text-[10px] text-slate-500">
                          Pair once in Android Settings → Bluetooth, then tap Refresh to connect Media, Navigation &amp; Calls.
                        </div>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 w-full">
                        <button
                          onClick={onStartAndroidAuto}
                          className="p-2.5 rounded-xl border border-emerald-500/50 bg-emerald-600/15 hover:bg-emerald-600/25 text-left"
                        >
                          <div className="font-gauge font-bold text-xs">Wireless Android Auto</div>
                          <div className="text-[10px] font-mono-telemetry text-slate-400">Preview BT WPP</div>
                        </button>
                        <button
                          onClick={onStartCarPlay}
                          className="p-2.5 rounded-xl border border-sky-500/50 bg-sky-600/15 hover:bg-sky-600/25 text-left"
                        >
                          <div className="font-gauge font-bold text-xs">Apple CarPlay</div>
                          <div className="text-[10px] font-mono-telemetry text-slate-400">Preview Link</div>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isPhoneConnected ? (
                <button
                  onClick={onDisconnectProjection}
                  className="py-1.5 rounded-xl border border-rose-500/60 bg-rose-600/10 text-rose-500 text-xs font-gauge font-bold shrink-0"
                >
                  Disconnect ({connectedPhoneName})
                </button>
              ) : (
                <div className="text-[10px] font-mono-telemetry text-slate-500 truncate shrink-0">
                  {aaSessionDetail || 'Connects Media, Maps & Calls ONLY when tapped · Display 0 only'}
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

          {/* 8. SETTINGS (60% Quick Controls + 5 Cockpit Display Themes) */}
          {centerFocus === 'settings' && (
            <div
              onClick={() => onNavigateTo('settings')}
              className="flex-1 flex flex-col justify-between cursor-pointer pr-6 min-h-0"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-sky-500" />
                <span className="font-gauge font-bold text-xs uppercase tracking-wider">SETTINGS</span>
              </div>

              <div className="my-auto space-y-2" onClick={(e) => e.stopPropagation()}>
                <div>
                  <span className="text-[10px] font-gauge text-slate-500 block mb-1 uppercase tracking-wider">
                    Cockpit Display Theme
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {COCKPIT_CLUSTER_THEMES.map((item) => {
                      const active = cockpitClusterTheme === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => onSetCockpitClusterTheme(item.id)}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-gauge font-bold transition-all whitespace-nowrap ${
                            active
                              ? isLight
                                ? 'bg-[#a6e62e] border-black text-slate-950'
                                : 'bg-[#b8f23c] border-white text-slate-950'
                              : isLight
                              ? 'bg-[#eae9e3] border-black text-slate-800 hover:bg-[#e1e0d9]'
                              : 'bg-[#080d17] border-white/70 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={onToggleDriveMode}
                    className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between ${
                      isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                    }`}
                  >
                    <span className="text-[10px] font-gauge text-slate-500">DRIVE MODE</span>
                    <span className="font-gauge text-xs font-bold text-sky-600 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      {driveMode}
                    </span>
                  </button>

                  <button
                    onClick={toggleTheme}
                    className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between ${
                      isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white'
                    }`}
                  >
                    <span className="text-[10px] font-gauge text-slate-500">MODE</span>
                    <span className="font-gauge text-xs font-bold flex items-center gap-1">
                      {isLight ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-cyan-400" />}
                      {isLight ? 'LIGHT' : 'DARK'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="text-[10px] font-mono-telemetry text-slate-500">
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

        {/* 2. AA / CARPLAY — Displays REAL connected phone name + Connected */}
        <div
          onClick={() => setCenterFocus('projection')}
          className={`rounded-2xl p-2.5 border flex items-center justify-between cursor-pointer transition-all ${
            centerFocus === 'projection' ? tileActive : tileBase
          }`}
        >
          <div className="min-w-0 pr-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase block truncate">
              {isPhoneConnected ? connectedPhoneName : 'AA / CARPLAY'}
            </span>
            <span
              className={`text-[10px] font-mono-telemetry block truncate ${
                isPhoneConnected ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500'
              }`}
            >
              {isPhoneConnected ? 'Connected' : 'Tap to Link'}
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
          <div className="min-w-0 pr-1">
            <span className="text-[11px] font-gauge font-bold tracking-wider uppercase block">
              SETTINGS
            </span>
            <span className="text-[10px] font-mono-telemetry text-slate-400 block truncate">
              {COCKPIT_CLUSTER_THEMES.find((t) => t.id === cockpitClusterTheme)?.label || 'Lime Pulse'} · {driveMode}
            </span>
          </div>
          <Settings className="w-4 h-4 text-slate-400 shrink-0" />
        </div>
      </div>
    </div>
  );
};
