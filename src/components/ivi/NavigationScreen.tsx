/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Fullscreen Live Google Maps Navigation Interface
 * Zero hardcoded dummy routes; displays real interactive Google Maps on Display 0 (Cluster isolated).
 */

import React, { useState, useEffect } from 'react';
import {
  Navigation,
  Search,
  ArrowLeft,
  Smartphone,
  LocateFixed,
  MapPin,
  PanelTop,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ClusterNavLayout, ProjectionStatus } from '../../types/telemetry';

interface NavigationScreenProps {
  onBack: () => void;
  ambientTempC: number;
  projection?: ProjectionStatus;
  clusterNavLayout?: ClusterNavLayout;
  onToggleClusterMaps?: () => void;
  onToggleClusterNavFull?: () => void;
}

export const NavigationScreen: React.FC<NavigationScreenProps> = ({
  onBack,
  projection,
  clusterNavLayout = 'Standard',
  onToggleClusterMaps,
  onToggleClusterNavFull,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const isPhoneConnected =
    Boolean(projection) &&
    projection!.activeType !== 'NONE' &&
    projection!.projectionState === 'ACTIVE_STREAMING';
  const connectedPhoneName =
    projection?.deviceModel && projection.deviceModel !== 'Not Connected'
      ? projection.deviceModel
      : 'Android Phone';

  const [searchInput, setSearchInput] = useState('');
  const [mapQuery, setMapQuery] = useState('India');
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

  const locateCurrentPosition = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapQuery(`${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        // Ignore if GPS permission denied
      },
      { timeout: 6000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    locateCurrentPosition();
  }, []);

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${
    mapQuery === 'India' ? 5 : 14
  }&output=embed`;

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none font-sans transition-colors duration-300 ${
        isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#070b12] text-white'
      }`}
    >
      {/* Top Control Bar */}
      <div
        className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 shrink-0 ${
          isLight ? 'bg-[#f5f4ef] border-black' : 'bg-[#0c1322] border-white'
        }`}
      >
        <button
          onClick={onBack}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-gauge font-bold shrink-0 ${
            isLight
              ? 'bg-[#eae9e3] border-black hover:bg-[#deddd6] text-slate-900'
              : 'bg-[#070b14] border-white hover:bg-slate-800 text-slate-200'
          }`}
        >
          <ArrowLeft className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
          <span>BACK</span>
        </button>

        {/* Live Google Maps Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (searchInput.trim()) setMapQuery(searchInput.trim());
          }}
          className={`flex-1 max-w-lg flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
            isLight ? 'bg-[#eae9e3] border-black text-slate-900' : 'bg-[#070b14] border-white text-white'
          }`}
        >
          <Search className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            type="text"
            placeholder="Search destination or EV charger on Google Maps..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full bg-transparent text-xs focus:outline-none"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-gauge font-bold shrink-0"
          >
            SEARCH
          </button>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          {isPhoneConnected && (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-600/15 border border-emerald-500/60 text-xs font-gauge font-bold">
              <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
              <span className="truncate max-w-[150px]">{connectedPhoneName}</span>
            </div>
          )}

          {onToggleClusterMaps && (
            <button
              onClick={onToggleClusterMaps}
              title="Project Split Navigation onto Cluster"
              className={`px-3 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                clusterNavLayout === 'Nav split'
                  ? isLight
                    ? 'bg-[#a6e62e] border-black text-slate-950'
                    : 'bg-[#b8f23c] border-white text-slate-950'
                  : isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#deddd6]'
                  : 'bg-[#070b14] border-white text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
          )}

          {onToggleClusterNavFull && (
            <button
              onClick={onToggleClusterNavFull}
              title="Expand Navigation to Full Extended View on Cluster"
              className={`px-3 py-2 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                clusterNavLayout === 'Nav full'
                  ? isLight
                    ? 'bg-[#a6e62e] border-black text-slate-950'
                    : 'bg-[#b8f23c] border-white text-slate-950'
                  : isLight
                  ? 'bg-[#eae9e3] border-black text-slate-900 hover:bg-[#deddd6]'
                  : 'bg-[#070b14] border-white text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <PanelTop className="w-3.5 h-3.5" />
              <span>Full</span>
            </button>
          )}

          <button
            onClick={locateCurrentPosition}
            title="Center on Current Location"
            className={`p-2 rounded-xl border ${
              isLight ? 'bg-[#eae9e3] border-black text-sky-700' : 'bg-[#070b14] border-white text-cyan-400'
            }`}
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Interactive Google Maps Viewport */}
      <div className="flex-1 relative min-h-0">
        {isOnline ? (
          <iframe
            title="Google Maps Fullscreen Navigation"
            src={embedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
            <Navigation className="w-10 h-10 text-sky-500" />
            <h2 className="font-gauge text-base font-bold">GOOGLE MAPS OFFLINE</h2>
            <p className="text-xs text-slate-400 max-w-md">
              Connect Raspberry Pi Wi-Fi or your smartphone hotspot to load live Google Maps navigation on Display 0.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
