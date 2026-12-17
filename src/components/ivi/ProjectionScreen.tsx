/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - USB Android Auto & Apple CarPlay Head Unit
 * Automatically launches full-screen when a smartphone connects via Raspberry Pi 4B USB port (USB-AOA),
 * providing touch access to Maps, Phone/Dialer, Music (Spotify/YT Music/Amazon/Gaana), Messages, Calendar, Podcasts & Weather.
 */

import React, { useState, useEffect } from 'react';
import { ProjectionStatus, StreamingMusicApp } from '../../types/telemetry';
import { telemetryService, STREAMING_TRACKS } from '../../services/telemetrySimulator';
import {
  Smartphone,
  Usb,
  ArrowLeft,
  Navigation,
  Music,
  Phone,
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  MessageSquare,
  Calendar,
  CloudSun,
  Headphones,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Grid,
  Home,
  Send,
  Wifi,
  MapPin,
  Unplug,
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

type AaAppId = 'dashboard' | 'launcher' | 'maps' | 'phone' | 'music' | 'messages' | 'calendar' | 'podcasts' | 'weather';

const ROUTE_PRESETS = [
  { name: 'Ishmin Motors R&D Hub', eta: '14 min', dist: '6.8 km', next: 'In 500m turn left on 100ft Rd' },
  { name: 'MG Road Metro', eta: '18 min', dist: '9.2 km', next: 'Continue straight on Trinity Cir' },
  { name: 'Electronic City Phase 1', eta: '34 min', dist: '19.4 km', next: 'Take Hosur Elevated Flyover' },
  { name: 'Kempegowda Airport', eta: '52 min', dist: '34.1 km', next: 'Merge onto NH-44 North' },
];

const CONTACTS = [
  { name: 'Sarah Jenkins', number: '+91 98450 11223', role: 'Engineering' },
  { name: 'Arjun Mehta', number: '+91 98451 44556', role: 'VCU Lead' },
  { name: 'Priya Nair', number: '+91 99002 77889', role: 'Operations' },
  { name: 'Home', number: '+91 98801 33445', role: 'Favorite' },
];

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

  const [activeApp, setActiveApp] = useState<AaAppId>('dashboard');
  const [selectedRouteIdx, setSelectedRouteIdx] = useState<number>(0);

  // Phone / Dialer state
  const [dialInput, setDialInput] = useState<string>('');
  const [activeCaller, setActiveCaller] = useState<string | null>(null);
  const [callMuted, setCallMuted] = useState<boolean>(false);
  const [callSec, setCallSec] = useState<number>(0);

  // Messages state
  const [messages, setMessages] = useState([
    { from: 'Arjun Mehta', app: 'WhatsApp', text: 'VCU CAN telemetry logs look clean on Pi 4B.', time: '10:41', replied: false },
    { from: 'Sarah Jenkins', app: 'Messages', text: 'Are you reaching the track by 11:30?', time: '10:36', replied: false },
  ]);

  useEffect(() => {
    if (!activeCaller) return;
    const t = setInterval(() => setCallSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [activeCaller]);

  const formatSecs = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const route = ROUTE_PRESETS[selectedRouteIdx];
  const activeStreamingApp = telemetryService.streamingApp;
  const tracks = STREAMING_TRACKS[activeStreamingApp];
  const activeTrack = tracks[telemetryService.trackIndex % tracks.length];

  const startCall = (label: string) => {
    setCallSec(0);
    setCallMuted(false);
    setActiveCaller(label);
  };

  const hasExternalAaReceiver = (() => {
    try {
      return Boolean(window.IshminNativeBridge?.hasExternalAaReceiver?.());
    } catch {
      return false;
    }
  })();

  const externalAaName = (() => {
    try {
      return window.IshminNativeBridge?.getExternalAaReceiverName?.() || 'Live AA Receiver';
    } catch {
      return 'Live AA Receiver';
    }
  })();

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
          <span className="text-[11px] font-mono-telemetry text-slate-400">USB-AOA</span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center mb-4">
            <Usb className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="font-gauge text-lg font-bold tracking-wide mb-1">
            CONNECT PHONE VIA USB FOR ANDROID AUTO
          </h2>
          <p className="text-xs text-slate-400 max-w-md mb-5">
            Plug your Android smartphone into any Raspberry Pi USB port (set USB mode to File Transfer / Android Auto) to start Android Auto automatically.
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
              <span>{hasExternalAaReceiver ? `LAUNCH ${externalAaName.toUpperCase()}` : 'CONNECT USB ANDROID AUTO'}</span>
            </button>
            <button
              onClick={onStartCarPlay}
              className="px-5 py-3 rounded-xl bg-[#0e1526] hover:bg-slate-800 border border-slate-700 text-slate-200 font-gauge font-bold text-xs flex items-center gap-2 transition-all"
            >
              <Smartphone className="w-4 h-4 text-sky-400" />
              <span>APPLE CARPLAY</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono-telemetry text-slate-500">
          <span>RPi 4B USB Host · AOA v2 Ready</span>
          <span>v0.3</span>
        </div>
      </div>
    );
  }

  // ==================== CONNECTED FULL-SCREEN ANDROID AUTO / CARPLAY HEAD UNIT ====================
  return (
    <div className="w-full h-full bg-[#070b12] text-white flex select-none font-sans overflow-hidden">
      {/* LEFT VERTICAL ANDROID AUTO RAIL (Coolwalk 7-inch Optimized) */}
      <aside className="w-16 bg-[#04070d] border-r border-slate-800/90 flex flex-col items-center justify-between py-2.5 shrink-0">
        {/* Top Status: Time & Signal */}
        <div className="flex flex-col items-center gap-1">
          <span className="font-mono-telemetry text-xs font-bold text-white">10:45</span>
          <div className="flex items-center gap-1 text-emerald-400" title="USB Connected">
            {projection.connectionMode === 'USB_WIRED' ? (
              <Usb className="w-3.5 h-3.5" />
            ) : (
              <Wifi className="w-3.5 h-3.5" />
            )}
          </div>
        </div>

        {/* Quick App Shortcuts */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => setActiveApp('maps')}
            title="Google Maps"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'maps' || activeApp === 'dashboard'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Navigation className="w-5 h-5" />
          </button>

          <button
            onClick={() => setActiveApp('music')}
            title="Music Apps"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'music'
                ? 'bg-green-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Music className="w-5 h-5" />
          </button>

          <button
            onClick={() => setActiveApp('phone')}
            title="Phone & Dialer"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center relative transition-all ${
              activeApp === 'phone'
                ? 'bg-sky-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Phone className="w-5 h-5" />
            {activeCaller && (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveApp('messages')}
            title="Messages / WhatsApp"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
              activeApp === 'messages'
                ? 'bg-teal-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom: App Drawer / Split Home / Back to Ishmin IVI */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => setActiveApp(activeApp === 'launcher' ? 'dashboard' : 'launcher')}
            title="All Mobile Apps"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center border transition-all ${
              activeApp === 'launcher'
                ? 'bg-white text-slate-950 border-white'
                : 'bg-slate-900 text-white border-slate-700 hover:border-emerald-400'
            }`}
          >
            {activeApp === 'launcher' ? <Home className="w-5 h-5" /> : <Grid className="w-5 h-5" />}
          </button>

          <button
            onClick={onBack}
            title="Return to Ishmin EV IVI"
            className="w-11 h-9 rounded-xl bg-slate-900 border border-emerald-500/40 flex items-center justify-center hover:bg-emerald-950/60"
          >
            <img
              src="/assets/branding/app-mark-transparent.png"
              alt="Ishmin IVI"
              className="w-5 h-5 object-contain"
            />
          </button>
        </div>
      </aside>

      {/* MAIN ANDROID AUTO VIEWPORT */}
      <div className="flex-1 flex flex-col p-3 gap-2.5 min-w-0 overflow-hidden">
        {/* Compact Top Device & Connection Bar */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#0d1320] border border-slate-800 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="font-gauge font-bold text-white truncate">
              {projection.activeType === 'CARPLAY' ? 'CARPLAY' : 'ANDROID AUTO'}
            </span>
            <span className="text-slate-400 font-mono-telemetry text-[11px] truncate">
              · {projection.deviceModel} ({projection.connectionMode === 'USB_WIRED' ? 'USB-AOA' : 'WIRELESS'})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasExternalAaReceiver && (
              <button
                onClick={() => window.IshminNativeBridge?.launchExternalAndroidAuto?.()}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-gauge font-bold"
              >
                LIVE PHONE SCREEN
              </button>
            )}
            {activeApp !== 'dashboard' && (
              <button
                onClick={() => setActiveApp('dashboard')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-gauge font-bold"
              >
                SPLIT VIEW
              </button>
            )}
            <button
              onClick={onDisconnectProjection}
              className="px-2.5 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 hover:bg-rose-900/70 text-[11px] font-gauge font-bold flex items-center gap-1"
              title="Disconnect Phone"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>DISCONNECT</span>
            </button>
          </div>
        </div>

        {/* 1. COOLWALK SPLIT DASHBOARD (Default when Phone plugs into USB) */}
        {activeApp === 'dashboard' && (
          <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0">
            {/* Left 7 cols: Live Google Maps Card */}
            <div
              onClick={() => setActiveApp('maps')}
              className="col-span-7 rounded-2xl bg-[#0e1524] border border-slate-800 p-3 flex flex-col justify-between cursor-pointer hover:border-emerald-500/50 transition-all relative overflow-hidden"
            >
              <div className="flex items-center justify-between z-10">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                  <Navigation className="w-3.5 h-3.5 rotate-45" />
                  <span>{route.next}</span>
                </div>
                <span className="font-mono-telemetry text-xs text-emerald-300 bg-black/70 px-2 py-1 rounded-lg">
                  {route.eta} · {route.dist}
                </span>
              </div>

              <svg viewBox="0 0 360 180" className="w-full flex-1 my-1">
                <path
                  d="M10 35 L350 45 M20 115 L345 105 M85 10 L95 175 M180 10 L175 175 M275 10 L285 175"
                  stroke="#1e293b"
                  strokeWidth="3"
                />
                <path
                  d="M175 170 L178 88 L285 52"
                  stroke="#10b981"
                  strokeWidth="6"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="178" cy="108" r="9" fill="#38bdf8" />
              </svg>

              <div className="flex items-center justify-between text-xs bg-black/60 px-3 py-1.5 rounded-xl border border-slate-800">
                <span className="font-semibold truncate">{route.name}</span>
                <span className="text-emerald-400 font-gauge text-[11px]">GOOGLE MAPS</span>
              </div>
            </div>

            {/* Right 5 cols: Music Player + Quick Phone/Message Card */}
            <div className="col-span-5 flex flex-col gap-2.5 min-h-0">
              {/* Music Streaming Card */}
              <div
                onClick={() => setActiveApp('music')}
                className="flex-1 rounded-2xl bg-gradient-to-br from-[#121c2e] to-[#0b101c] border border-slate-800 p-3 flex flex-col justify-between cursor-pointer hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-gauge font-bold text-emerald-400 uppercase">
                    {activeStreamingApp}
                  </span>
                  <Music className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="my-auto">
                  <div className="text-sm font-bold truncate">{activeTrack.title}</div>
                  <div className="text-xs text-slate-400 truncate">{activeTrack.artist}</div>
                </div>
                <div
                  className="flex items-center justify-around pt-2 border-t border-slate-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => telemetryService.prevMediaItem()}
                    className="p-2 rounded-xl hover:bg-slate-800"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => telemetryService.togglePlayMedia()}
                    className="w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center"
                  >
                    {telemetryService.isPlayingMedia ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5" />
                    )}
                  </button>
                  <button
                    onClick={() => telemetryService.nextMediaItem()}
                    className="p-2 rounded-xl hover:bg-slate-800"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Messages / Phone Status Card */}
              <div
                onClick={() => setActiveApp(activeCaller ? 'phone' : 'messages')}
                className="rounded-2xl bg-[#0e1524] border border-slate-800 p-3 flex items-center justify-between cursor-pointer hover:border-sky-500/40"
              >
                <div className="min-w-0 pr-2">
                  <span className="text-[10px] font-gauge font-bold text-sky-400 block">
                    {activeCaller ? `IN CALL · ${formatSecs(callSec)}` : `${messages[0].app} · ${messages[0].from}`}
                  </span>
                  <span className="text-xs text-slate-200 block truncate">
                    {activeCaller ? activeCaller : messages[0].text}
                  </span>
                </div>
                {activeCaller ? (
                  <PhoneCall className="w-5 h-5 text-emerald-400 animate-pulse shrink-0" />
                ) : (
                  <MessageSquare className="w-5 h-5 text-sky-400 shrink-0" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. ALL MOBILE APPS LAUNCHER GRID */}
        {activeApp === 'launcher' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-4 grid grid-cols-4 gap-3 content-center">
            {[
              { id: 'maps' as AaAppId, label: 'Google Maps', icon: Navigation, color: 'from-emerald-600 to-teal-500' },
              { id: 'phone' as AaAppId, label: 'Phone', icon: Phone, color: 'from-sky-600 to-blue-500' },
              { id: 'music' as AaAppId, label: activeStreamingApp, icon: Music, color: 'from-green-600 to-emerald-500' },
              { id: 'messages' as AaAppId, label: 'WhatsApp', icon: MessageSquare, color: 'from-teal-600 to-green-500' },
              { id: 'calendar' as AaAppId, label: 'Calendar', icon: Calendar, color: 'from-indigo-600 to-blue-500' },
              { id: 'podcasts' as AaAppId, label: 'Podcasts', icon: Headphones, color: 'from-purple-600 to-fuchsia-500' },
              { id: 'weather' as AaAppId, label: 'Weather', icon: CloudSun, color: 'from-amber-500 to-orange-500' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveApp(item.id)}
                  className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-800/70 transition-all"
                >
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-tr ${item.color} flex items-center justify-center text-white shadow-lg`}>
                    <Icon className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-medium text-slate-200">{item.label}</span>
                </button>
              );
            })}

            {/* Ishmin EV OEM App Tile */}
            <button
              onClick={onNavigateToTelemetry}
              className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-800/70 transition-all"
            >
              <div className="w-14 h-14 rounded-2xl bg-black border border-emerald-500/60 flex items-center justify-center shadow-lg">
                <img
                  src="/assets/branding/app-mark-transparent.png"
                  alt="Ishmin EV"
                  className="w-9 h-9 object-contain"
                />
              </div>
              <span className="text-xs font-gauge font-bold text-emerald-400">Ishmin EV</span>
            </button>
          </div>
        )}

        {/* 3. GOOGLE MAPS FULL APP */}
        {activeApp === 'maps' && (
          <div className="flex-1 grid grid-cols-12 gap-3 min-h-0">
            <div className="col-span-8 rounded-2xl bg-[#0c1422] border border-slate-800 p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-xl bg-emerald-600 text-xs font-bold flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 rotate-45" />
                  {route.next}
                </span>
                <span className="font-mono-telemetry text-xs text-emerald-400">
                  {route.eta} · {route.dist}
                </span>
              </div>
              <svg viewBox="0 0 360 180" className="w-full flex-1 my-1">
                <path
                  d="M10 30 L350 50 M15 120 L345 100 M80 10 L90 175 M180 10 L175 175 M270 10 L280 175"
                  stroke="#1e293b"
                  strokeWidth="3"
                />
                <path
                  d="M175 172 L178 85 L295 45"
                  stroke="#10b981"
                  strokeWidth="6"
                  fill="none"
                  strokeLinecap="round"
                />
                <circle cx="178" cy="105" r="9" fill="#38bdf8" />
              </svg>
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                Destination: {route.name}
              </div>
            </div>

            <div className="col-span-4 rounded-2xl bg-[#0c1220] border border-slate-800 p-3 flex flex-col gap-2 overflow-y-auto">
              <span className="text-[11px] font-gauge font-bold text-slate-400 uppercase">DESTINATIONS</span>
              {ROUTE_PRESETS.map((r, idx) => (
                <button
                  key={r.name}
                  onClick={() => setSelectedRouteIdx(idx)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    idx === selectedRouteIdx
                      ? 'bg-emerald-950/60 border-emerald-500 text-white'
                      : 'bg-[#070b14] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{r.name}</div>
                  <div className="text-[10px] font-mono-telemetry text-slate-400">
                    {r.eta} · {r.dist}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. PHONE & DIALER APP */}
        {activeApp === 'phone' && (
          <div className="flex-1 grid grid-cols-12 gap-3 min-h-0">
            <div className="col-span-6 rounded-2xl bg-[#0c1220] border border-slate-800 p-3 flex flex-col gap-2 overflow-y-auto">
              <span className="text-[11px] font-gauge font-bold text-slate-400 uppercase">CONTACTS</span>
              {CONTACTS.map((c) => (
                <button
                  key={c.number}
                  onClick={() => startCall(c.name)}
                  className="p-2.5 rounded-xl bg-[#070b14] border border-slate-800 hover:border-emerald-500 flex items-center justify-between text-left"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{c.name}</div>
                    <div className="text-[10px] font-mono-telemetry text-slate-400">{c.number}</div>
                  </div>
                  <Phone className="w-4 h-4 text-emerald-400" />
                </button>
              ))}
            </div>

            <div className="col-span-6 rounded-2xl bg-[#0c1220] border border-slate-800 p-3 flex flex-col justify-between">
              {activeCaller ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-emerald-600/20 border border-emerald-400 flex items-center justify-center">
                    <PhoneCall className="w-7 h-7 text-emerald-400 animate-pulse" />
                  </div>
                  <div className="text-base font-bold">{activeCaller}</div>
                  <div className="font-mono-telemetry text-xs text-emerald-400">{formatSecs(callSec)}</div>
                  <div className="flex items-center gap-3 mt-2">
                    <button
                      onClick={() => setCallMuted(!callMuted)}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-gauge font-bold flex items-center gap-1.5"
                    >
                      {callMuted ? <MicOff className="w-4 h-4 text-amber-400" /> : <Mic className="w-4 h-4" />}
                      <span>{callMuted ? 'UNMUTE' : 'MUTE'}</span>
                    </button>
                    <button
                      onClick={() => setActiveCaller(null)}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-gauge font-bold flex items-center gap-1.5"
                    >
                      <PhoneOff className="w-4 h-4" />
                      <span>END</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-black border border-slate-800 font-mono-telemetry text-sm">
                    <span className="truncate">{dialInput || 'Dial number...'}</span>
                    {dialInput && (
                      <button
                        onClick={() => setDialInput((d) => d.slice(0, -1))}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        DEL
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 my-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                      <button
                        key={k}
                        onClick={() => setDialInput((d) => (d.length < 14 ? d + k : d))}
                        className="py-2 rounded-xl bg-[#070b14] border border-slate-800 hover:bg-slate-800 font-gauge text-sm font-bold"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => dialInput && startCall(dialInput)}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    <span>CALL</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* 5. STREAMING MUSIC APPS (Spotify, YT Music, Amazon Music, Gaana) */}
        {activeApp === 'music' && (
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
                <div className="text-xl font-bold">{activeTrack.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {activeTrack.artist} · {activeStreamingApp}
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

            <div className="text-[11px] font-mono-telemetry text-slate-500">
              Audio routed via USB-AOA · Steering controls synced
            </div>
          </div>
        )}

        {/* 6. WHATSAPP / MESSAGES */}
        {activeApp === 'messages' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-3 flex flex-col gap-2.5 overflow-y-auto">
            <span className="text-[11px] font-gauge font-bold text-slate-400 uppercase">
              WHATSAPP &amp; SMS (DRIVER SAFE)
            </span>
            {messages.map((m, i) => (
              <div key={i} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    {m.from} <span className="text-emerald-400 font-normal">· {m.app} · {m.time}</span>
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">{m.text}</div>
                </div>
                <button
                  onClick={() =>
                    setMessages((prev) =>
                      prev.map((item, idx) => (idx === i ? { ...item, replied: true } : item))
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-gauge font-bold shrink-0 flex items-center gap-1 ${
                    m.replied
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                      : 'bg-sky-600 hover:bg-sky-500 text-white'
                  }`}
                >
                  <Send className="w-3 h-3" />
                  <span>{m.replied ? 'SENT' : 'ON MY WAY'}</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 7. CALENDAR */}
        {activeApp === 'calendar' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col gap-2.5">
            <span className="text-[11px] font-gauge font-bold text-slate-400 uppercase">TODAY&apos;S SCHEDULE</span>
            {[
              { time: '11:30 AM', title: 'EV Track Test — RPi 4B Prototype', loc: 'Ishmin Motors R&D Hub' },
              { time: '02:00 PM', title: 'VCU CAN Calibration Review', loc: 'Electronic City Phase 1' },
            ].map((ev, idx) => (
              <div key={ev.title} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">{ev.title}</div>
                  <div className="text-[11px] font-mono-telemetry text-slate-400">{ev.time} · {ev.loc}</div>
                </div>
                <button
                  onClick={() => {
                    setSelectedRouteIdx(idx === 0 ? 0 : 2);
                    setActiveApp('maps');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-gauge font-bold"
                >
                  NAVIGATE
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 8. PODCASTS */}
        {activeApp === 'podcasts' && (
          <div className="flex-1 rounded-2xl bg-[#0c1220] border border-slate-800 p-4 flex flex-col gap-2.5">
            <span className="text-[11px] font-gauge font-bold text-slate-400 uppercase">PODCASTS</span>
            {[
              { title: 'Future of Indian EVs — Episode 42', show: 'AutoTech India', len: '28 min left' },
              { title: 'Battery Pack Thermal Engineering', show: 'EV Systems Daily', len: '19 min left' },
            ].map((p) => (
              <div key={p.title} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">{p.title}</div>
                  <div className="text-[11px] text-slate-400">{p.show} · {p.len}</div>
                </div>
                <button
                  onClick={() => telemetryService.togglePlayMedia()}
                  className="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center"
                >
                  <Play className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 9. WEATHER */}
        {activeApp === 'weather' && (
          <div className="flex-1 rounded-2xl bg-gradient-to-br from-[#0f1b30] to-[#08101c] border border-slate-800 p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-gauge text-sky-400 uppercase">BENGALURU · LIVE</div>
              <div className="font-gauge text-5xl font-bold mt-1">28°C</div>
              <div className="text-xs text-slate-300 mt-1">Partly Cloudy · UV Index Moderate</div>
            </div>
            <CloudSun className="w-20 h-20 text-amber-400" />
          </div>
        )}
      </div>
    </div>
  );
};
