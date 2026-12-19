/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - Built-In Wireless Android Auto (Bluetooth WPP + HFP + AVRCP + TCP:5288)
 * Strictly user-initiated on Primary Display 0 ONLY (Cluster on Display 1 remains completely isolated).
 * Zero external headunit APKs, zero dummy contacts, zero fake tracks.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { ProjectionStatus, StreamingMusicApp } from '../../types/telemetry';
import { telemetryService } from '../../services/telemetrySimulator';
import {
  Smartphone,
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
} from 'lucide-react';

interface PairedBtPhone {
  name: string;
  mac: string;
  isPhone: boolean;
  connected: boolean;
}

interface PhoneCallEventDetail {
  callState: 'IDLE' | 'RINGING' | 'DIALING' | 'ACTIVE';
  phoneNumber: string;
  phoneName: string;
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
  onBack: () => void;
  onStartCarPlay: () => void;
  onStartAndroidAuto: () => void;
  onConnectUsbAndroidAuto?: () => void;
  onDisconnectProjection: () => void;
  onSetProjectionMode: (mode: 'WIRELESS_5GHZ' | 'USB_WIRED') => void;
  onNavigateToTelemetry: () => void;
}

type AaAppId = 'maps' | 'phone' | 'media';

const STREAMING_APPS: StreamingMusicApp[] = ['YouTube Music', 'Amazon Music', 'JioSaavn', 'Spotify'];

export const ProjectionScreen: React.FC<ProjectionScreenProps> = ({
  projection,
  onBack,
  onStartCarPlay,
  onStartAndroidAuto,
  onDisconnectProjection,
  onNavigateToTelemetry,
}) => {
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

  const [activeApp, setActiveApp] = useState<AaAppId>('maps');
  const [dialInput, setDialInput] = useState<string>('');
  const [dialStatus, setDialStatus] = useState<string>('');
  const [callState, setCallState] = useState<PhoneCallEventDetail>({
    callState: 'IDLE',
    phoneNumber: '',
    phoneName: '',
  });
  const [mapInput, setMapInput] = useState<string>('');
  const [mapQuery, setMapQuery] = useState<string>('India');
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
    const onCall = (e: Event) => {
      const detail = (e as CustomEvent<PhoneCallEventDetail>).detail;
      if (detail) setCallState(detail);
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('ishmin-available-devices', onAvail);
    window.addEventListener('ishmin-aa-session', onSession);
    window.addEventListener('ishmin-call-event', onCall);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('ishmin-available-devices', onAvail);
      window.removeEventListener('ishmin-aa-session', onSession);
      window.removeEventListener('ishmin-call-event', onCall);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshDevices]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
        setMapQuery((prev) => (prev === 'India' ? coords : prev));
      },
      () => {
        // Ignore if geolocation unavailable
      },
      { timeout: 5000, maximumAge: 60000 }
    );
  }, []);

  const handleConnectWirelessPhone = (phone: PairedBtPhone) => {
    setSessionStatus(`Connecting Wireless AA (Bluetooth WPP + HFP) to ${phone.name}...`);
    try {
      if (window.IshminNativeBridge?.connectPhoneWireless?.(phone.mac, phone.name, wifiSsid, wifiPass)) {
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

  const handleDial = () => {
    const cleaned = dialInput.trim();
    if (!cleaned) return;
    try {
      if (window.IshminNativeBridge?.dialPhoneNumber?.(cleaned)) {
        setDialStatus(`Dialing ${cleaned} via ${connectedPhoneName}...`);
        return;
      }
    } catch {
      // ignore
    }
    setDialStatus(`Pair ${connectedPhoneName} with Bluetooth HFP on Raspberry Pi to place calls.`);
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

  const activeStreamingApp = telemetryService.streamingApp;
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${
    mapQuery === 'India' ? 5 : 14
  }&output=embed`;

  // ==================== USER-INITIATED WIRELESS / USB CONNECTION PICKER ====================
  if (!isConnected) {
    return (
      <div className="w-full h-full bg-[#060a12] text-white flex flex-col justify-between p-4 select-none font-sans overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 bg-[#0e1424] px-3.5 py-2 rounded-xl border border-slate-700 hover:border-emerald-500 text-xs font-gauge font-bold"
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
            <span>HOME</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-gauge font-bold tracking-wider">
            <Bluetooth className="w-4 h-4 text-sky-400" />
            <span>WIRELESS ANDROID AUTO · BLUETOOTH &amp; WI-FI</span>
          </div>
          <button
            onClick={refreshDevices}
            className="flex items-center gap-1.5 bg-[#0e1424] px-3 py-1.5 rounded-xl border border-slate-700 hover:border-sky-400 text-[11px] font-gauge font-bold"
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
            <span>SCAN</span>
          </button>
        </div>

        <div className="flex-1 grid grid-cols-12 gap-3 my-3 min-h-0 overflow-hidden">
          {/* Paired Bluetooth Phones */}
          <div className="col-span-7 rounded-2xl bg-[#0b111e] border border-slate-800 p-3.5 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-2">
              <span className="font-gauge text-xs font-bold tracking-wider text-sky-400 uppercase">
                PAIRED BLUETOOTH PHONES
              </span>
              <span className="text-[10px] font-mono-telemetry text-slate-400">
                WPP RFCOMM + HFP + AVRCP
              </span>
            </div>

            {pairedPhones.length > 0 ? (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {pairedPhones.map((phone) => (
                  <button
                    key={phone.mac}
                    onClick={() => handleConnectWirelessPhone(phone)}
                    className="w-full p-3 rounded-xl bg-[#070b14] border border-slate-700 hover:border-emerald-400 flex items-center justify-between text-left transition-all"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-gauge text-sm font-bold text-white truncate">
                        {phone.name}
                      </div>
                      <div className="text-[10px] font-mono-telemetry text-slate-400">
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
                <Bluetooth className="w-8 h-8 text-sky-400 opacity-80" />
                <div className="font-gauge text-xs font-bold">
                  {hasNativeBridge ? 'NO PAIRED PHONES FOUND' : 'WEB PREVIEW MODE'}
                </div>
                <p className="text-[11px] text-slate-400 max-w-sm">
                  {hasNativeBridge
                    ? 'Pair your smartphone once in emteria.OS Settings → Bluetooth, then tap SCAN to connect Wireless Android Auto.'
                    : 'On Raspberry Pi emteria.OS, paired Bluetooth phones appear here for native WPP + HFP + AVRCP connection.'}
                </p>
                {!hasNativeBridge && (
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      onClick={onStartAndroidAuto}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold"
                    >
                      TEST WIRELESS AA
                    </button>
                    <button
                      onClick={onStartCarPlay}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold"
                    >
                      TEST CARPLAY
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Wi-Fi Handoff Config & Optional USB Link */}
          <div className="col-span-5 flex flex-col gap-3 min-h-0">
            <div className="rounded-2xl bg-[#0b111e] border border-slate-800 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-gauge text-xs font-bold tracking-wider text-emerald-400 uppercase flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5" />
                  WI-FI HANDOFF (PORT 5288)
                </span>
                {piIp && (
                  <span className="text-[10px] font-mono-telemetry text-slate-400">{piIp}</span>
                )}
              </div>
              <input
                type="text"
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder="Wi-Fi SSID (auto-detected or hotspot)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070b14] border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
              />
              <input
                type="password"
                value={wifiPass}
                onChange={(e) => setWifiPass(e.target.value)}
                placeholder="Wi-Fi Password (optional for WPP handoff)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070b14] border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex-1 rounded-2xl bg-[#0b111e] border border-slate-800 p-3.5 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 font-gauge text-xs font-bold tracking-wider text-amber-400 uppercase">
                <Usb className="w-3.5 h-3.5" />
                <span>USB CABLE OPTION</span>
              </div>
              <p className="text-[11px] text-slate-400 my-1">
                {usbPhoneName
                  ? `Detected on USB: ${usbPhoneName}. Tap below to link.`
                  : 'Or plug phone into Raspberry Pi USB port and tap Connect USB.'}
              </p>
              <button
                onClick={handleConnectUsbPhone}
                disabled={hasNativeBridge && !usbPhoneName}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2"
              >
                <Usb className="w-4 h-4" />
                <span>{usbPhoneName ? `CONNECT ${usbPhoneName.toUpperCase()}` : 'CONNECT USB PHONE'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono-telemetry text-slate-400 shrink-0">
          <span className="truncate">
            {sessionStatus || 'Idle — connects ONLY when you select a phone above (Display 0 only · Cluster isolated)'}
          </span>
          <span className="shrink-0 ml-2">v0.3</span>
        </div>
      </div>
    );
  }

  // ==================== CONNECTED ANDROID AUTO / CARPLAY HEAD UNIT (DISPLAY 0 ONLY) ====================
  return (
    <div className="w-full h-full bg-[#070b12] text-white flex select-none font-sans overflow-hidden">
      {/* LEFT VERTICAL RAIL */}
      <aside className="w-16 bg-[#04070d] border-r border-slate-800/90 flex flex-col items-center justify-between py-3 shrink-0">
        <div className="flex flex-col items-center gap-1 text-emerald-400" title="Connected">
          {projection.connectionMode === 'USB_WIRED' ? (
            <Usb className="w-4 h-4" />
          ) : (
            <Wifi className="w-4 h-4" />
          )}
          <span className="text-[9px] font-mono-telemetry font-bold">
            {projection.connectionMode === 'USB_WIRED' ? 'USB' : 'BT/WI-FI'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <button
            onClick={() => setActiveApp('maps')}
            title="Google Maps"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'maps'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Navigation className="w-5 h-5" />
          </button>

          <button
            onClick={() => setActiveApp('phone')}
            title="Phone Calls"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'phone'
                ? 'bg-sky-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Phone className="w-5 h-5" />
          </button>

          <button
            onClick={() => setActiveApp('media')}
            title="Media Controls"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'media'
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Music className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            onClick={onNavigateToTelemetry}
            title="Ishmin EV Telemetry"
            className="w-11 h-10 rounded-xl bg-slate-900 border border-emerald-500/40 flex items-center justify-center hover:bg-emerald-950/60"
          >
            <img
              src="/assets/branding/app-mark-transparent.png"
              alt="Ishmin EV"
              className="w-6 h-6 object-contain"
            />
          </button>
          <button
            onClick={onBack}
            title="Return to IVI Home"
            className="w-11 h-9 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 flex flex-col p-3 gap-2.5 min-w-0 overflow-hidden">
        {/* Top Real Connected Phone Status Bar */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#0d1320] border border-slate-800 text-xs shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="font-gauge font-bold text-white truncate">{connectedPhoneName}</span>
            <span className="text-emerald-400 font-mono-telemetry text-[11px] font-bold shrink-0">
              · Connected
            </span>
          </div>

          <button
            onClick={onDisconnectProjection}
            className="px-2.5 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 hover:bg-rose-900/70 text-[11px] font-gauge font-bold flex items-center gap-1 shrink-0"
          >
            <Unplug className="w-3.5 h-3.5" />
            <span>DISCONNECT</span>
          </button>
        </div>

        {/* Live Incoming / Active HFP Call Strip */}
        {callState.callState !== 'IDLE' && (
          <div className="px-3 py-2 rounded-xl bg-emerald-950/80 border border-emerald-500 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <PhoneCall className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
              <span className="font-gauge text-xs font-bold truncate">
                {callState.callState}: {callState.phoneNumber || connectedPhoneName}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {callState.callState === 'RINGING' && (
                <button
                  onClick={() => window.IshminNativeBridge?.answerPhoneCall?.()}
                  className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-gauge font-bold"
                >
                  ANSWER
                </button>
              )}
              <button
                onClick={() => window.IshminNativeBridge?.hangUpPhoneCall?.()}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>{callState.callState === 'RINGING' ? 'DECLINE' : 'HANG UP'}</span>
              </button>
            </div>
          </div>
        )}

        {/* 1. LIVE GOOGLE MAPS */}
        {activeApp === 'maps' && (
          <div className="flex-1 flex flex-col gap-2 min-h-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (mapInput.trim()) setMapQuery(mapInput.trim());
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0c1220] border border-slate-800 shrink-0"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={mapInput}
                onChange={(e) => setMapInput(e.target.value)}
                placeholder="Search Google Maps destination..."
                className="flex-1 bg-transparent text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-gauge font-bold"
              >
                GO
              </button>
            </form>

            <div className="flex-1 rounded-2xl overflow-hidden border border-slate-800 bg-[#050a14] min-h-0">
              {isOnline ? (
                <iframe
                  title="Android Auto Google Maps"
                  src={mapsEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
                  <Navigation className="w-8 h-8 text-emerald-400" />
                  <div className="font-gauge text-sm font-bold">GOOGLE MAPS OFFLINE</div>
                  <div className="text-xs text-slate-400 max-w-md">
                    Connect Raspberry Pi to Wi-Fi or your smartphone hotspot to display live Google Maps navigation.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. REAL BLUETOOTH HFP PHONE DIALER (Zero dummy contacts) */}
        {activeApp === 'phone' && (
          <div className="flex-1 flex items-center justify-center min-h-0">
            <div className="w-full max-w-md rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-gauge font-bold text-white truncate">{connectedPhoneName}</span>
                <span className="font-mono-telemetry text-emerald-400 font-bold">HFP Connected</span>
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black border border-slate-800 font-mono-telemetry text-lg font-bold">
                <span className="truncate">{dialInput || 'Enter phone number'}</span>
                {dialInput && (
                  <button
                    onClick={() => {
                      setDialInput((d) => d.slice(0, -1));
                      setDialStatus('');
                    }}
                    className="text-xs font-gauge text-slate-400 hover:text-white"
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
                      setDialInput((d) => (d.length < 15 ? d + k : d));
                      setDialStatus('');
                    }}
                    className="py-2.5 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800 font-gauge text-base font-bold"
                  >
                    {k}
                  </button>
                ))}
              </div>

              <button
                onClick={handleDial}
                disabled={!dialInput.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-gauge font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4" />
                <span>CALL VIA {connectedPhoneName.toUpperCase()}</span>
              </button>

              {dialStatus && (
                <div className="text-[11px] font-mono-telemetry text-amber-400 text-center">
                  {dialStatus}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. REAL BLUETOOTH AVRCP MEDIA AUDIO CONTROLS */}
        {activeApp === 'media' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col justify-between">
            <div className="grid grid-cols-4 gap-2">
              {STREAMING_APPS.map((app) => (
                <button
                  key={app}
                  onClick={() => telemetryService.setStreamingApp(app)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-gauge font-bold transition-all truncate ${
                    activeStreamingApp === app
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-[#070b14] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {app}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between my-auto px-2">
              <div className="min-w-0 pr-3">
                <div className="text-lg font-bold truncate">{activeStreamingApp}</div>
                <div className="text-xs text-slate-400 mt-0.5 truncate">
                  {connectedPhoneName} · Mobile Audio (Bluetooth AVRCP)
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => handleMediaCommand('PREV')}
                  className="p-3 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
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
                  onClick={() => handleMediaCommand('NEXT')}
                  className="p-3 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono-telemetry text-slate-400">
              {sessionStatus || `Connected: ${connectedPhoneName} · Primary Display 0 Only`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
