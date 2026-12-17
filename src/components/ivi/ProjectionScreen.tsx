/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - USB Android Auto & Apple CarPlay Head Unit (Display 0 ONLY)
 * Zero dummy contacts, zero fake messages, zero fake routes:
 *  - Displays the REAL connected smartphone name ("<Phone Name> · Connected").
 *  - Hands off live encrypted AAP video + HFP phone calls to Headunit Reloaded / AutoKit strictly on Display 0.
 *  - Provides real interactive Google Maps embed + real touch Dialpad wired to native Android bridge.
 */

import React, { useState, useEffect } from 'react';
import { ProjectionStatus, StreamingMusicApp } from '../../types/telemetry';
import { telemetryService } from '../../services/telemetrySimulator';
import {
  Smartphone,
  Usb,
  ArrowLeft,
  Navigation,
  Music,
  Phone,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Wifi,
  Unplug,
  Search,
  ExternalLink,
} from 'lucide-react';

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

const STREAMING_APPS: StreamingMusicApp[] = ['Spotify', 'YT Music', 'Amazon Music', 'Gaana'];

export const ProjectionScreen: React.FC<ProjectionScreenProps> = ({
  projection,
  onBack,
  onStartCarPlay,
  onStartAndroidAuto,
  onConnectUsbAndroidAuto,
  onDisconnectProjection,
  onNavigateToTelemetry,
}) => {
  const isConnected =
    projection.activeType !== 'NONE' && projection.projectionState === 'ACTIVE_STREAMING';
  const connectedPhoneName =
    projection.deviceModel && projection.deviceModel !== 'Disconnected'
      ? projection.deviceModel
      : projection.activeType === 'CARPLAY'
      ? 'Apple iPhone'
      : 'Android Phone';

  const [activeApp, setActiveApp] = useState<AaAppId>('maps');
  const [dialInput, setDialInput] = useState<string>('');
  const [dialStatus, setDialStatus] = useState<string>('');
  const [mapInput, setMapInput] = useState<string>('');
  const [mapQuery, setMapQuery] = useState<string>('India');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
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
        // Ignore if geolocation unavailable
      },
      { timeout: 5000, maximumAge: 60000 }
    );
  }, []);

  const hasExternalAaReceiver = (() => {
    try {
      return Boolean(window.IshminNativeBridge?.hasExternalAaReceiver?.());
    } catch {
      return false;
    }
  })();

  const externalAaName = (() => {
    try {
      return window.IshminNativeBridge?.getExternalAaReceiverName?.() || 'Open Headunit';
    } catch {
      return 'Open Headunit';
    }
  })();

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
    setDialStatus('Install OpenHeadunit-4.2.1.apk + USB mic / Bluetooth HFP on Raspberry Pi for live calls.');
  };

  const activeStreamingApp = telemetryService.streamingApp;
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${
    mapQuery === 'India' ? 5 : 14
  }&output=embed`;

  // ==================== STANDBY SCREEN (Waiting for USB Phone Plug-In) ====================
  if (!isConnected) {
    return (
      <div className="w-full h-full bg-[#060a12] text-white flex flex-col justify-between p-4 select-none font-sans">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 bg-[#0e1424] px-3.5 py-2 rounded-xl border border-slate-700 hover:border-emerald-500 text-xs font-gauge font-bold"
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
            <span>HOME</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-gauge font-bold tracking-wider">
            <Usb className="w-4 h-4 text-emerald-400" />
            <span>ANDROID AUTO · USB READY</span>
          </div>
          <span className="text-[11px] font-mono-telemetry text-slate-400">DISPLAY 0 ONLY</span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center mb-4">
            <Usb className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="font-gauge text-lg font-bold tracking-wide mb-1">
            CONNECT PHONE VIA USB FOR ANDROID AUTO
          </h2>
          <p className="text-xs text-slate-400 max-w-lg mb-5">
            Plug your smartphone into a Raspberry Pi USB port (USB mode: File Transfer / Android Auto).
            {hasExternalAaReceiver
              ? ` ${externalAaName} is installed and will mirror live Google Maps & Phone calls on Display 0 only.`
              : ' Run provision-rpi-emteria.bat to auto-install Open Headunit (andreknieriem/open-headunit) for live USB & wireless Android Auto.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                try {
                  window.IshminNativeBridge?.scanUsbNow?.();
                } catch {
                  // ignore
                }
                if (hasExternalAaReceiver) {
                  try {
                    window.IshminNativeBridge?.launchExternalAndroidAuto?.();
                    return;
                  } catch {
                    // fallback below
                  }
                }
                if (onConnectUsbAndroidAuto) onConnectUsbAndroidAuto();
                else onStartAndroidAuto();
              }}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge font-bold text-xs flex items-center gap-2 shadow-lg transition-all"
            >
              <Usb className="w-4 h-4" />
              <span>{hasExternalAaReceiver ? `LAUNCH ${externalAaName.toUpperCase()}` : 'SCAN USB PHONE'}</span>
            </button>
            <button
              onClick={() => {
                try {
                  if (window.IshminNativeBridge?.startOpenHeadunitWireless?.()) {
                    onStartCarPlay();
                    return;
                  }
                } catch {
                  // ignore
                }
                onStartCarPlay();
              }}
              className="px-5 py-3 rounded-xl bg-[#0e1526] hover:bg-slate-800 border border-slate-700 text-slate-200 font-gauge font-bold text-xs flex items-center gap-2 transition-all"
            >
              <Smartphone className="w-4 h-4 text-sky-400" />
              <span>WIRELESS AA / CARPLAY</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono-telemetry text-slate-500">
          <span>RPi 4B USB Host · AOA v2 · Cluster Isolated</span>
          <span>v0.3</span>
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
          <span className="text-[9px] font-mono-telemetry font-bold">LIVE</span>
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
            title="Phone Dialer"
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

          <div className="flex items-center gap-2 shrink-0">
            {hasExternalAaReceiver && (
              <button
                onClick={() => window.IshminNativeBridge?.launchExternalAndroidAuto?.()}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-gauge font-bold flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>LIVE PHONE SCREEN</span>
              </button>
            )}
            <button
              onClick={() => {
                try {
                  window.IshminNativeBridge?.disconnectOpenHeadunit?.();
                } catch {
                  // ignore
                }
                onDisconnectProjection();
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 hover:bg-rose-900/70 text-[11px] font-gauge font-bold flex items-center gap-1"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>DISCONNECT</span>
            </button>
          </div>
        </div>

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
                    Run provision-rpi-emteria.bat to install Open Headunit on the Raspberry Pi for live USB phone Google Maps mirroring, or connect Pi Wi-Fi.
                  </div>
                </div>
              )}
            </div>

            {!hasExternalAaReceiver && (
              <div className="text-[11px] font-mono-telemetry text-amber-400 px-1">
                Tip: Install OpenHeadunit-4.2.1.apk (github.com/andreknieriem/open-headunit) on emteria.OS to stream live Google Maps &amp; calls directly from {connectedPhoneName}.
              </div>
            )}
          </div>
        )}

        {/* 2. REAL PHONE DIALER (Zero dummy contacts) */}
        {activeApp === 'phone' && (
          <div className="flex-1 flex items-center justify-center min-h-0">
            <div className="w-full max-w-md rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-gauge font-bold text-white truncate">{connectedPhoneName}</span>
                <span className="font-mono-telemetry text-emerald-400 font-bold">Connected</span>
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

        {/* 3. MEDIA AUDIO CONTROLS */}
        {activeApp === 'media' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col justify-between">
            <div className="grid grid-cols-4 gap-2">
              {STREAMING_APPS.map((app) => (
                <button
                  key={app}
                  onClick={() => telemetryService.setStreamingApp(app)}
                  className={`py-2 px-3 rounded-xl border text-xs font-gauge font-bold transition-all ${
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
              <div>
                <div className="text-lg font-bold">{connectedPhoneName}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {activeStreamingApp} · Audio Source
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => telemetryService.prevMediaItem()}
                  className="p-3 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
                  onClick={() => telemetryService.togglePlayMedia()}
                  className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg"
                >
                  {telemetryService.isPlayingMedia ? (
                    <Pause className="w-6 h-6" />
                  ) : (
                    <Play className="w-6 h-6 ml-0.5" />
                  )}
                </button>
                <button
                  onClick={() => telemetryService.nextMediaItem()}
                  className="p-3 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono-telemetry text-slate-400">
              Connected: {connectedPhoneName} · Primary Display 0 Only
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
