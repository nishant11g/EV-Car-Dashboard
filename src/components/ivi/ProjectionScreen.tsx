/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - Fullscreen Android Auto / Apple CarPlay Projection
 *  - Modeled after Google Maps Navigation SDK for Android Auto (NavigationTemplate):
 *      • RoutingInfo top-left turn-by-turn maneuver card
 *      • TravelEstimate bottom-left ETA / distance / arrival bar + destination search toggle
 *      • MapController right-edge action strip (Voice Guidance Audio, Recenter, Overview/Zoom)
 *      • Cluster Projection Controls: Port Nav (Nav split) & Maximize (Nav full)
 *  - Synced Phone (Recents / Favorites / Contacts — zero dialpad) & WhatsApp (Chats + Calls)
 *  - Bottom dock: Phone | WhatsApp | Home | Menu | Media
 *  - Respects existing Silver Ice Light & Obsidian Cyber Dark IVI theme tokens.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AaAppId,
  ClusterNavLayout,
  ProjectionStatus,
  StreamingMusicApp,
} from '../../types/telemetry';
import { telemetryService } from '../../services/telemetrySimulator';
import { phoneSyncService, ActiveCallSession } from '../../services/phoneSyncService';
import { PhoneDirectoryPanel } from './PhoneDirectoryPanel';
import { WhatsAppAutoPanel } from './WhatsAppAutoPanel';
import { useTheme } from '../../context/ThemeContext';
import {
  Usb,
  ArrowLeft,
  Navigation,
  Music,
  Phone,
  PhoneCall,
  PhoneOff,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Wifi,
  Bluetooth,
  RefreshCw,
  Unplug,
  Search,
  MessageCircle,
  Home,
  LayoutGrid,
  MapPin,
  Maximize2,
  Activity,
  CornerUpRight,
  Volume2,
  VolumeX,
  Crosshair,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';

interface PairedBtPhone {
  name: string;
  mac: string;
  isPhone: boolean;
  connected: boolean;
}

interface AaSessionDetail {
  connected: boolean;
  stage: string;
  phoneName: string;
  phoneMac: string;
  transport: string;
  detail: string;
}

interface ProjectionScreenProps {
  projection: ProjectionStatus;
  clusterNavLayout: ClusterNavLayout;
  vehicleSpeedKmh: number;
  activeApp: AaAppId;
  onChangeActiveApp: (app: AaAppId) => void;
  mapQuery: string;
  onChangeMapQuery: (query: string) => void;
  onBack: () => void;
  onToggleClusterMaps: () => void;
  onToggleClusterNavFull: () => void;
  onStartCarPlay: () => void;
  onStartAndroidAuto: () => void;
  onConnectUsbAndroidAuto?: () => void;
  onDisconnectProjection: () => void;
  onSetProjectionMode: (mode: 'WIRELESS_5GHZ' | 'USB_WIRED') => void;
  onNavigateToTelemetry: () => void;
}

const STREAMING_APPS: StreamingMusicApp[] = [
  'YouTube Music',
  'Amazon Music',
  'JioSaavn',
  'Spotify',
];

const QUICK_NAV_DESTINATIONS = [
  'Bengaluru Tech Park, India',
  'Kempegowda International Airport',
  'EV Fast Charging Hub, MG Road',
];

export const ProjectionScreen: React.FC<ProjectionScreenProps> = ({
  projection,
  clusterNavLayout,
  vehicleSpeedKmh,
  activeApp,
  onChangeActiveApp,
  mapQuery,
  onChangeMapQuery,
  onBack,
  onToggleClusterMaps,
  onToggleClusterNavFull,
  onStartCarPlay,
  onStartAndroidAuto,
  onDisconnectProjection,
  onNavigateToTelemetry,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const isConnected =
    projection.activeType !== 'NONE' && projection.projectionState === 'ACTIVE_STREAMING';
  const connectedPhoneName =
    projection.deviceModel && projection.deviceModel !== 'Not Connected'
      ? projection.deviceModel
      : projection.activeType === 'CARPLAY'
      ? 'Apple iPhone'
      : 'Android Phone';

  const hasNativeBridge = typeof window !== 'undefined' && Boolean(window.IshminNativeBridge);

  const [pairedPhones, setPairedPhones] = useState<PairedBtPhone[]>([]);
  const [usbPhoneName, setUsbPhoneName] = useState<string>('');
  const [wifiSsid, setWifiSsid] = useState<string>('');
  const [wifiPass, setWifiPass] = useState<string>('');
  const [piIp, setPiIp] = useState<string>('');
  const [sessionStatus, setSessionStatus] = useState<string>('');

  // Live synced Phone / WhatsApp call & unread status
  const [activeCall, setActiveCall] = useState<ActiveCallSession>(() =>
    phoneSyncService.getActiveCall()
  );
  const [unreadWhatsAppCount, setUnreadWhatsAppCount] = useState<number>(() =>
    phoneSyncService
      .getWhatsAppSnapshot()
      .chats.reduce((acc, c) => acc + c.unreadCount, 0)
  );

  // Google Maps Android Auto NavigationTemplate state (MapController + RoutingInfo + TravelEstimate)
  const [mapInput, setMapInput] = useState<string>('');
  const [showSearchDrawer, setShowSearchDrawer] = useState<boolean>(false);
  const [voiceGuidanceMuted, setVoiceGuidanceMuted] = useState<boolean>(false);
  const [mapZoom, setMapZoom] = useState<number>(15);
  const [isRecentered, setIsRecentered] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const refreshDevices = useCallback(() => {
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
      setUsbPhoneName(usbName);

      const rawWifi = window.IshminNativeBridge?.getDeviceWifiInfoJson?.();
      if (rawWifi) {
        const info = JSON.parse(rawWifi);
        if (info.ssid && !wifiSsid) setWifiSsid(info.ssid);
        if (info.ip) setPiIp(info.ip);
      }
    } catch {
      // ignore in web preview
    }
  }, [wifiSsid]);

  useEffect(() => {
    refreshDevices();
    phoneSyncService.refreshFromHardware();

    const unsubSync = phoneSyncService.subscribe(() => {
      const nextCall = phoneSyncService.getActiveCall();
      setActiveCall(nextCall);
      if (nextCall.callState === 'RINGING') {
        onChangeActiveApp(nextCall.source === 'WHATSAPP' ? 'whatsapp' : 'phone');
      }
      const waSnap = phoneSyncService.getWhatsAppSnapshot();
      setUnreadWhatsAppCount(waSnap.chats.reduce((sum, c) => sum + c.unreadCount, 0));
    });

    const onAvail = (e: Event) => {
      const detail = (e as CustomEvent<{ usbAvailable: boolean; usbPhoneName: string }>).detail;
      if (detail) setUsbPhoneName(detail.usbAvailable ? detail.usbPhoneName : '');
    };
    const onSession = (e: Event) => {
      const detail = (e as CustomEvent<AaSessionDetail>).detail;
      if (detail) {
        setSessionStatus(detail.detail || detail.stage || '');
      }
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('ishmin-available-devices', onAvail);
    window.addEventListener('ishmin-aa-session', onSession);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      unsubSync();
      window.removeEventListener('ishmin-available-devices', onAvail);
      window.removeEventListener('ishmin-aa-session', onSession);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshDevices, onChangeActiveApp]);

  const handleRecenterGps = useCallback(() => {
    setIsRecentered(true);
    setMapZoom(15);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
          onChangeMapQuery(coords);
        },
        () => {
          // Keep current active destination centered
        },
        { timeout: 4000, maximumAge: 30000 }
      );
    }
  }, [onChangeMapQuery]);

  const handleConnectWirelessPhone = (phone: PairedBtPhone) => {
    setSessionStatus(`Connecting Wireless AA (Bluetooth WPP + HFP) to ${phone.name}...`);
    try {
      if (
        window.IshminNativeBridge?.connectPhoneWireless?.(phone.mac, phone.name, wifiSsid, wifiPass)
      ) {
        return;
      }
    } catch {
      // ignore
    }
    telemetryService.connectUsbAndroidAuto(phone.name, 'WIRELESS_BT_WPP');
  };

  const handleConnectUsbPhone = () => {
    setSessionStatus(`Starting USB AOA handshake with ${usbPhoneName || 'USB Phone'}...`);
    try {
      if (window.IshminNativeBridge?.connectPhoneUsb?.()) {
        return;
      }
    } catch {
      // ignore
    }
    telemetryService.connectUsbAndroidAuto(usbPhoneName || 'Android Phone (USB)', 'USB_AOA');
  };

  const handleMediaCommand = (cmd: 'PLAY_PAUSE' | 'NEXT' | 'PREV') => {
    try {
      window.IshminNativeBridge?.sendMediaTransport?.(cmd);
    } catch {
      // ignore
    }
    if (cmd === 'PLAY_PAUSE') telemetryService.togglePlayMedia();
    else if (cmd === 'NEXT') telemetryService.nextMediaItem();
    else telemetryService.prevMediaItem();
  };

  // Dynamic TravelEstimate metrics synced with vehicle speed for the AA NavigationTemplate
  const navEstimate = useMemo(() => {
    const distanceKm = mapQuery.toLowerCase().includes('airport')
      ? 28.6
      : mapQuery.toLowerCase().includes('charging')
      ? 6.4
      : 12.4;
    const effectiveSpeed = Math.max(24, vehicleSpeedKmh || 42);
    const remainingMin = Math.max(3, Math.round((distanceKm / effectiveSpeed) * 60));
    const etaDate = new Date(Date.now() + remainingMin * 60_000);
    const arrivalTime = etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const nextTurnMeters = vehicleSpeedKmh > 60 ? 650 : vehicleSpeedKmh > 25 ? 450 : 220;
    const primaryRoad = mapQuery.includes(',') ? mapQuery.split(',')[0] : mapQuery;
    return {
      distanceKm: distanceKm.toFixed(1),
      remainingMin,
      arrivalTime,
      nextTurnMeters,
      primaryRoad: primaryRoad || 'Outer Ring Road',
    };
  }, [mapQuery, vehicleSpeedKmh]);

  const activeStreamingApp = telemetryService.streamingApp;
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    mapQuery || 'India'
  )}&z=${mapZoom}&output=embed`;

  const shellBg = isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b14] text-white';
  const surfaceCard = isLight
    ? 'bg-[#f5f4ef] border-black text-slate-900'
    : 'bg-[#0d121c] border-white text-white';
  const insetBox = isLight
    ? 'bg-[#eae9e3] border-black text-slate-900'
    : 'bg-[#080d17] border-white/70 text-white';

  // ==================== USER-INITIATED WIRELESS / USB CONNECTION PICKER ====================
  if (!isConnected) {
    return (
      <div
        className={`w-full h-full flex flex-col justify-between p-4 select-none font-sans overflow-hidden ${shellBg}`}
      >
        <div
          className={`flex items-center justify-between pb-3 border-b shrink-0 ${
            isLight ? 'border-black' : 'border-white'
          }`}
        >
          <button
            type="button"
            onClick={onBack}
            className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-gauge font-bold ${surfaceCard}`}
          >
            <ArrowLeft className="w-4 h-4 text-emerald-500" />
            <span>HOME</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-gauge font-bold tracking-wider">
            <Bluetooth className="w-4 h-4 text-sky-500" />
            <span>ANDROID AUTO / APPLE CARPLAY · CONNECT PHONE</span>
          </div>
          <button
            type="button"
            onClick={refreshDevices}
            className={`min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-gauge font-bold ${surfaceCard}`}
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
            <span>SCAN</span>
          </button>
        </div>

        <div className="flex-1 grid grid-cols-12 gap-3 my-3 min-h-0 overflow-hidden">
          <div className={`col-span-7 rounded-2xl border p-3.5 flex flex-col min-h-0 ${surfaceCard}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-gauge text-xs font-bold tracking-wider text-sky-500 uppercase">
                PAIRED BLUETOOTH PHONES
              </span>
              <span className="text-[10px] font-mono-telemetry opacity-70">
                WPP RFCOMM + HFP + PBAP
              </span>
            </div>

            {pairedPhones.length > 0 ? (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {pairedPhones.map((phone) => (
                  <button
                    type="button"
                    key={phone.mac}
                    onClick={() => handleConnectWirelessPhone(phone)}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-left transition-all ${insetBox}`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-gauge text-sm font-bold truncate">{phone.name}</div>
                      <div className="text-[10px] font-mono-telemetry opacity-70">
                        {phone.mac} · {phone.connected ? 'BT Linked' : 'Paired'}
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-gauge font-bold shrink-0">
                      CONNECT
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-2">
                <Bluetooth className="w-8 h-8 text-sky-500 opacity-85" />
                <div className="font-gauge text-xs font-bold">
                  {hasNativeBridge ? 'NO PAIRED PHONES FOUND' : 'INITIATE ANDROID AUTO / CARPLAY'}
                </div>
                <p className="text-[11px] opacity-75 max-w-sm">
                  {hasNativeBridge
                    ? 'Pair your smartphone securely in Settings → Bluetooth, then tap SCAN to launch fullscreen Android Auto Navigation.'
                    : 'Choose Wireless Android Auto or Apple CarPlay below to launch fullscreen Navigation with synced Phone & WhatsApp.'}
                </p>
                {!hasNativeBridge && (
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={onStartAndroidAuto}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold"
                    >
                      CONNECT ANDROID AUTO
                    </button>
                    <button
                      type="button"
                      onClick={onStartCarPlay}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold"
                    >
                      CONNECT CARPLAY
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="col-span-5 flex flex-col gap-3 min-h-0">
            <div className={`rounded-2xl border p-3.5 flex flex-col gap-2 ${surfaceCard}`}>
              <div className="flex items-center justify-between">
                <span className="font-gauge text-xs font-bold tracking-wider text-emerald-500 uppercase flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5" />
                  WI-FI HANDOFF (PORT 5288)
                </span>
                {piIp && <span className="text-[10px] font-mono-telemetry opacity-70">{piIp}</span>}
              </div>
              <input
                type="text"
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder="Wi-Fi SSID (auto-detected or hotspot)"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none ${insetBox}`}
              />
              <input
                type="password"
                value={wifiPass}
                onChange={(e) => setWifiPass(e.target.value)}
                placeholder="Wi-Fi Password"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none ${insetBox}`}
              />
            </div>

            <div className={`flex-1 rounded-2xl border p-3.5 flex flex-col justify-between ${surfaceCard}`}>
              <div className="flex items-center gap-1.5 font-gauge text-xs font-bold tracking-wider text-amber-500 uppercase">
                <Usb className="w-3.5 h-3.5" />
                <span>USB CABLE OPTION</span>
              </div>
              <p className="text-[11px] opacity-75 my-1">
                {usbPhoneName
                  ? `Detected on USB: ${usbPhoneName}. Tap below to link.`
                  : 'Or plug phone into Raspberry Pi USB port and tap Connect USB.'}
              </p>
              <button
                type="button"
                onClick={handleConnectUsbPhone}
                disabled={hasNativeBridge && !usbPhoneName}
                className="min-h-[44px] w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2"
              >
                <Usb className="w-4 h-4" />
                <span>
                  {usbPhoneName ? `CONNECT ${usbPhoneName.toUpperCase()}` : 'CONNECT USB PHONE'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div
          className={`pt-2 border-t flex items-center justify-between text-[11px] font-mono-telemetry opacity-75 shrink-0 ${
            isLight ? 'border-black' : 'border-white'
          }`}
        >
          <span className="truncate">
            {sessionStatus || 'Select a phone to launch Fullscreen Android Auto / CarPlay Navigation'}
          </span>
          <span className="shrink-0 ml-2">v0.3</span>
        </div>
      </div>
    );
  }

  // ==================== FULLSCREEN ANDROID AUTO / CARPLAY + 5-BUTTON BOTTOM DOCK ====================
  return (
    <div
      className={`w-full h-full flex flex-col justify-between p-2 gap-1.5 select-none font-sans overflow-hidden ${shellBg}`}
    >
      {/* Compact Connected Phone Top Strip */}
      <div
        className={`flex items-center justify-between px-3 py-1.5 rounded-xl border text-xs shrink-0 gap-2 ${surfaceCard}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-gauge font-bold truncate">{connectedPhoneName}</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-mono-telemetry text-[11px] font-bold shrink-0">
            · {projection.activeType === 'CARPLAY' ? 'CarPlay' : 'Android Auto'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeApp !== 'maps' && (
            <button
              type="button"
              onClick={() => onChangeActiveApp('maps')}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-gauge font-bold flex items-center gap-1"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Maps</span>
            </button>
          )}
          <span className="text-[10px] font-mono-telemetry opacity-70 hidden sm:inline">
            Cluster: {clusterNavLayout}
          </span>
          <button
            type="button"
            onClick={onDisconnectProjection}
            className="px-2.5 py-1 rounded-lg bg-rose-600/15 border border-rose-500 text-rose-600 dark:text-rose-300 hover:bg-rose-600/25 text-[10px] font-gauge font-bold flex items-center gap-1"
          >
            <Unplug className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>

      {/* Live Incoming / Active Call Strip (shown across Maps / Media / Menu whenever a call is active) */}
      {activeCall.callState !== 'IDLE' && activeApp !== 'phone' && (
        <div className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeActiveApp(activeCall.source === 'WHATSAPP' ? 'whatsapp' : 'phone')}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <PhoneCall className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="font-gauge text-xs font-bold truncate">
              {activeCall.source === 'WHATSAPP' ? 'WhatsApp' : 'Call'} ·{' '}
              {activeCall.contactName || activeCall.phoneNumber} ({activeCall.callState})
            </span>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeCall.callState === 'RINGING' && (
              <button
                type="button"
                onClick={() => phoneSyncService.answerActiveCall()}
                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-gauge font-bold"
              >
                Answer
              </button>
            )}
            <button
              type="button"
              onClick={() => phoneSyncService.hangUpCall()}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>{activeCall.callState === 'RINGING' ? 'Decline' : 'End'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== MAIN FULLSCREEN STAGE ==================== */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* 1. OFFICIAL GOOGLE MAPS ANDROID AUTO NAVIGATION TEMPLATE */}
        {activeApp === 'maps' && (
          <div
            className={`flex-1 relative rounded-2xl overflow-hidden border min-h-0 ${
              isLight ? 'border-black bg-[#e8eceb]' : 'border-white bg-[#050a14]'
            }`}
          >
            {isOnline ? (
              <iframe
                title="Google Maps Android Auto Navigation"
                src={mapsEmbedUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
                <Navigation className="w-9 h-9 text-emerald-500" />
                <div className="font-gauge text-sm font-bold">GOOGLE MAPS OFFLINE</div>
                <div className="text-xs opacity-75 max-w-md">
                  Connect Raspberry Pi Wi-Fi or your smartphone hotspot to load live Navigation.
                </div>
              </div>
            )}

            {/* A. GOOGLE MAPS AA NavigationTemplate: Top-Left RoutingInfo Maneuver Card */}
            <div className="absolute top-2.5 left-2.5 z-20 max-w-[270px] sm:max-w-[300px] rounded-2xl overflow-hidden shadow-xl border border-emerald-700/60 bg-[#0b4f3a]/95 text-white backdrop-blur-md">
              <div className="px-3 py-2 flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/25 border border-emerald-300/40 flex items-center justify-center shrink-0">
                  <CornerUpRight className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="font-gauge text-xl font-bold leading-none tabular-nums">
                    {navEstimate.nextTurnMeters} m
                  </div>
                  <div className="text-xs font-semibold text-emerald-50 truncate mt-0.5">
                    {navEstimate.primaryRoad}
                  </div>
                </div>
              </div>
              <div className="px-3 py-1 bg-[#083829]/95 text-[10px] font-mono-telemetry text-emerald-100/90 flex items-center justify-between gap-2">
                <span className="truncate">Then keep left · Express Lane</span>
                <span className="shrink-0 tabular-nums">
                  {voiceGuidanceMuted ? 'Audio Off' : 'Guidance On'}
                </span>
              </div>
            </div>

            {/* B. Optional Floating Destination Search Drawer (Triggered from TravelEstimate Bar) */}
            {showSearchDrawer && (
              <div
                className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-30 w-[90%] max-w-md rounded-2xl border p-2.5 shadow-2xl backdrop-blur-md ${
                  isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900'
                    : 'bg-[#0d1424]/95 border-white text-white'
                }`}
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (mapInput.trim()) {
                      onChangeMapQuery(mapInput.trim());
                      setMapInput('');
                      setShowSearchDrawer(false);
                      setIsRecentered(true);
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <Search className="w-4 h-4 opacity-60 shrink-0" />
                  <input
                    type="text"
                    value={mapInput}
                    onChange={(e) => setMapInput(e.target.value)}
                    placeholder="Search Google Maps destination..."
                    autoFocus
                    className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-gauge font-bold shrink-0"
                  >
                    Route
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSearchDrawer(false)}
                    aria-label="Close destination search"
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center opacity-75 hover:opacity-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex items-center gap-1.5 mt-2 overflow-x-auto">
                  {QUICK_NAV_DESTINATIONS.map((dest) => (
                    <button
                      type="button"
                      key={dest}
                      onClick={() => {
                        onChangeMapQuery(dest);
                        setShowSearchDrawer(false);
                        setIsRecentered(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-medium whitespace-nowrap shrink-0 ${insetBox}`}
                    >
                      {dest}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* C. GOOGLE MAPS AA NavigationTemplate: Bottom-Left TravelEstimate ETA Bar */}
            <div
              className={`absolute bottom-2.5 left-2.5 z-20 rounded-2xl border px-3 py-2 shadow-xl backdrop-blur-md flex items-center gap-3 max-w-[62%] ${
                isLight
                  ? 'bg-[#f5f4ef]/95 border-black text-slate-900'
                  : 'bg-[#0d1424]/95 border-white text-white'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-gauge text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums leading-none">
                    {navEstimate.remainingMin} min
                  </span>
                  <span className="text-xs font-mono-telemetry opacity-80 tabular-nums">
                    · {navEstimate.distanceKm} km · {navEstimate.arrivalTime}
                  </span>
                </div>
                <div className="text-[11px] opacity-75 truncate mt-0.5">
                  {mapQuery || 'Active Route'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSearchDrawer((prev) => !prev)}
                aria-label="Search destination"
                title="Search Google Maps destination"
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1 text-xs font-gauge font-bold shrink-0"
              >
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline">Search</span>
              </button>
            </div>

            {/* D. GOOGLE MAPS AA MapController Vertical Action Strip (Top-Right) */}
            <div className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setVoiceGuidanceMuted((m) => !m)}
                aria-label={voiceGuidanceMuted ? 'Unmute navigation voice' : 'Mute navigation voice'}
                title={voiceGuidanceMuted ? 'Unmute Voice Guidance' : 'Mute Voice Guidance'}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-lg transition-colors ${
                  voiceGuidanceMuted
                    ? 'bg-rose-600 border-rose-400 text-white'
                    : isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900 hover:bg-[#e5e4dd]'
                    : 'bg-[#0d1424]/95 border-white text-white hover:bg-slate-800'
                }`}
              >
                {voiceGuidanceMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-500" />
                )}
              </button>

              <button
                type="button"
                onClick={handleRecenterGps}
                aria-label="Recenter map"
                title="Recenter GPS"
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-lg transition-colors ${
                  isRecentered
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900 hover:bg-[#e5e4dd]'
                    : 'bg-[#0d1424]/95 border-white text-white hover:bg-slate-800'
                }`}
              >
                <Crosshair className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsRecentered(false);
                  setMapZoom((z) => (z >= 16 ? 12 : z + 2));
                }}
                aria-label={mapZoom >= 16 ? 'Route overview' : 'Zoom in'}
                title={mapZoom >= 16 ? 'Switch to Route Overview' : 'Zoom In'}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-lg transition-colors ${
                  isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900 hover:bg-[#e5e4dd]'
                    : 'bg-[#0d1424]/95 border-white text-white hover:bg-slate-800'
                }`}
              >
                {mapZoom >= 16 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
            </div>

            {/* E. Cluster Projection Controls (Bottom-Right): Port Nav (Cluster Center Card) + Maximize (Cluster Full Extended) */}
            <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleClusterMaps}
                title={
                  clusterNavLayout === 'Nav split'
                    ? 'Stop projecting Navigation on Cluster Center Card'
                    : 'Port Navigation onto Cluster Center Card (Split Overview)'
                }
                aria-label="Port Nav to Cluster Center Card"
                className={`min-h-[42px] px-3 rounded-2xl border flex items-center gap-1.5 shadow-lg font-gauge text-xs font-bold transition-all whitespace-nowrap ${
                  clusterNavLayout === 'Nav split'
                    ? isLight
                      ? 'bg-[#a6e62e] border-black text-slate-950'
                      : 'bg-[#b8f23c] border-white text-slate-950'
                    : isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900 hover:bg-[#e5e4dd]'
                    : 'bg-[#0d1424]/95 border-white text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Port Nav</span>
              </button>

              <button
                type="button"
                onClick={onToggleClusterNavFull}
                title={
                  clusterNavLayout === 'Nav full'
                    ? 'Exit Full Extended Navigation on Cluster'
                    : 'Maximize Cluster Center Card to Full Extended Navigation'
                }
                aria-label="Maximize Cluster Navigation to Full Screen"
                className={`min-h-[42px] px-3 rounded-2xl border flex items-center gap-1.5 shadow-lg font-gauge text-xs font-bold transition-all whitespace-nowrap ${
                  clusterNavLayout === 'Nav full'
                    ? isLight
                      ? 'bg-[#a6e62e] border-black text-slate-950'
                      : 'bg-[#b8f23c] border-white text-slate-950'
                    : isLight
                    ? 'bg-[#f5f4ef]/95 border-black text-slate-900 hover:bg-[#e5e4dd]'
                    : 'bg-[#0d1424]/95 border-white text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>Maximize</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. SYNCED PHONE DIRECTORY (RECENTS / FAVORITES / CONTACTS — ZERO DIALPAD) */}
        {activeApp === 'phone' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <PhoneDirectoryPanel connectedPhoneName={connectedPhoneName} />
          </div>
        )}

        {/* 3. SYNCED WHATSAPP (CHATS WITH READ ALOUD & QUICK/VOICE REPLY + CALLS) */}
        {activeApp === 'whatsapp' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <WhatsAppAutoPanel connectedPhoneName={connectedPhoneName} />
          </div>
        )}

        {/* 4. AA / CARPLAY APP LAUNCHER MENU */}
        {activeApp === 'menu' && (
          <div className="flex-1 flex items-center justify-center min-h-0">
            <div className="w-full max-w-2xl grid grid-cols-3 gap-3">
              {[
                {
                  id: 'maps',
                  label: 'Google Maps',
                  icon: Navigation,
                  color: 'bg-emerald-600',
                  action: () => onChangeActiveApp('maps'),
                },
                {
                  id: 'phone',
                  label: 'Phone',
                  icon: Phone,
                  color: 'bg-sky-600',
                  action: () => onChangeActiveApp('phone'),
                },
                {
                  id: 'whatsapp',
                  label: 'WhatsApp',
                  icon: MessageCircle,
                  color: 'bg-green-600',
                  action: () => onChangeActiveApp('whatsapp'),
                },
                {
                  id: 'media',
                  label: activeStreamingApp,
                  icon: Music,
                  color: 'bg-indigo-600',
                  action: () => onChangeActiveApp('media'),
                },
                {
                  id: 'telemetry',
                  label: 'EV Telemetry',
                  icon: Activity,
                  color: 'bg-amber-600',
                  action: onNavigateToTelemetry,
                },
                {
                  id: 'home',
                  label: 'Ishmin Home',
                  icon: Home,
                  color: 'bg-slate-700',
                  action: onBack,
                },
              ].map((app) => {
                const Icon = app.icon;
                return (
                  <button
                    type="button"
                    key={app.id}
                    onClick={app.action}
                    className={`min-h-[92px] p-4 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all hover:scale-[1.01] ${surfaceCard}`}
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl ${app.color} text-white flex items-center justify-center shadow-md`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="font-gauge text-xs font-bold">{app.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. MEDIA (BLUETOOTH AVRCP STREAMING CONTROLS) */}
        {activeApp === 'media' && (
          <div className={`flex-1 rounded-2xl border p-4 flex flex-col justify-between ${surfaceCard}`}>
            <div className="grid grid-cols-4 gap-2">
              {STREAMING_APPS.map((app) => (
                <button
                  type="button"
                  key={app}
                  onClick={() => telemetryService.setStreamingApp(app)}
                  className={`min-h-[42px] py-2.5 px-2 rounded-xl border text-[11px] font-gauge font-bold transition-all truncate ${
                    activeStreamingApp === app
                      ? 'bg-emerald-600 border-black dark:border-white text-white'
                      : insetBox
                  }`}
                >
                  {app}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between my-auto px-2">
              <div className="min-w-0 pr-3">
                <div className="text-xl font-bold truncate">{activeStreamingApp}</div>
                <div className="text-xs opacity-75 mt-0.5 truncate">
                  {connectedPhoneName} · Mobile Audio (Bluetooth AVRCP)
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMediaCommand('PREV')}
                  className={`min-h-[44px] min-w-[44px] p-3 rounded-xl border flex items-center justify-center ${insetBox}`}
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMediaCommand('PLAY_PAUSE')}
                  className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg"
                >
                  {telemetryService.isPlayingMedia ? (
                    <Pause className="w-6 h-6" />
                  ) : (
                    <Play className="w-6 h-6 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleMediaCommand('NEXT')}
                  className={`min-h-[44px] min-w-[44px] p-3 rounded-xl border flex items-center justify-center ${insetBox}`}
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono-telemetry opacity-75">
              {sessionStatus || `Connected: ${connectedPhoneName} · Primary Display 0 Only`}
            </div>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM DOCK (5 BUTTONS): PHONE | WHATSAPP | HOME | MENU | MEDIA ==================== */}
      <nav
        className={`px-2 py-1.5 rounded-2xl border grid grid-cols-5 gap-1.5 shrink-0 ${surfaceCard}`}
      >
        <button
          type="button"
          onClick={() => onChangeActiveApp('phone')}
          className={`min-h-[42px] py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
            activeApp === 'phone'
              ? 'bg-sky-600 text-white shadow-sm'
              : isLight
              ? 'hover:bg-[#e5e4dd] text-slate-800'
              : 'hover:bg-slate-800 text-slate-300'
          }`}
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Phone</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeActiveApp('whatsapp')}
          className={`min-h-[42px] py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
            activeApp === 'whatsapp'
              ? 'bg-emerald-600 text-white shadow-sm'
              : isLight
              ? 'hover:bg-[#e5e4dd] text-slate-800'
              : 'hover:bg-slate-800 text-slate-300'
          }`}
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">
            WhatsApp{unreadWhatsAppCount > 0 ? ` (${unreadWhatsAppCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={onBack}
          className={`min-h-[42px] py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
            isLight
              ? 'bg-[#eae9e3] hover:bg-[#deddd6] text-slate-900'
              : 'bg-[#080d17] hover:bg-slate-800 text-white'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeActiveApp(activeApp === 'menu' ? 'maps' : 'menu')}
          className={`min-h-[42px] py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
            activeApp === 'menu'
              ? 'bg-sky-600 text-white shadow-sm'
              : isLight
              ? 'hover:bg-[#e5e4dd] text-slate-800'
              : 'hover:bg-slate-800 text-slate-300'
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Menu</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeActiveApp('media')}
          className={`min-h-[42px] py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-gauge font-bold transition-all whitespace-nowrap ${
            activeApp === 'media'
              ? 'bg-indigo-600 text-white shadow-sm'
              : isLight
              ? 'hover:bg-[#e5e4dd] text-slate-800'
              : 'hover:bg-slate-800 text-slate-300'
          }`}
        >
          <Music className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Media</span>
        </button>
      </nav>
    </div>
  );
};
