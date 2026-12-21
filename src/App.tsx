/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Version 0.3 (Concept Prototype · Raspberry Pi 4B · emteria.OS Android 16)
 *  - Display 0 (7.0" DSI Ribbon Touch): Fullscreen IVI with zero top Dual/IVI/Cluster switcher buttons.
 *  - Display 1 (7.9" Micro-HDMI Non-Touch): Fullscreen Digital Instrument Cluster via ClusterPresentation (?mode=cluster_standalone).
 *  - Boot Overlay: Ishmin Fiery Run logo centered on pure black across both displays.
 *  - USB Laptop Admin Console: Unlocks automatically when a Laptop connects over USB.
 *  - Native Wireless Android Auto (Bluetooth WPP + HFP + AVRCP + TCP:5288) & USB AOA:
 *    Strictly user-initiated ONLY when clicking the AA / CARPLAY card box (Display 0 only; Cluster isolated).
 */

import React, { useState, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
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
import { BootSplashOverlay } from './components/common/BootSplashOverlay';
import { Flame, Laptop, Cloud, FileCode, X, Power, Zap } from 'lucide-react';
import { useTheme } from './context/ThemeContext';
import { AaAppId } from './types/telemetry';
import { devicePowerService, RpiDeviceState } from './services/devicePowerService';

type UserIviScreen = 'dashboard' | 'navigation' | 'telemetry' | 'settings' | 'camera' | 'projection';
type AdminToolScreen = 'none' | 'clouddb' | 'circuit';

interface IshminUsbEventDetail {
  type: 'LAPTOP_ADMIN' | 'PHONE_USB_AA';
  connected: boolean;
  deviceName?: string;
  protocol?: string;
}

interface IshminDisplayEventDetail {
  hasSecondaryDisplay: boolean;
  clusterReady: boolean;
}

declare global {
  interface Window {
    IshminNativeBridge?: {
      notifyIviReady: () => void;
      hasSecondaryDisplay: () => boolean;
      isClusterReady: () => boolean;
      scanUsbNow?: () => void;
      getPairedPhonesJson?: () => string;
      getAvailableUsbPhoneName?: () => string;
      getDeviceWifiInfoJson?: () => string;
      connectPhoneWireless?: (btMac: string, phoneName: string, wifiSsid: string, wifiPass: string) => boolean;
      connectPhoneUsb?: () => boolean;
      disconnectPhoneSession?: () => void;
      dialPhoneNumber?: (number: string) => boolean;
      answerPhoneCall?: () => boolean;
      hangUpPhoneCall?: () => boolean;
      sendMediaTransport?: (command: 'PLAY_PAUSE' | 'PLAY' | 'PAUSE' | 'NEXT' | 'PREV') => boolean;
      syncClusterDisplay?: (clusterTheme: string, navLayout: string, colorMode: string) => void;
      syncClusterBattery?: (batteryJson: string) => void;
      getWifiStateJson?: () => string;
      setWifiEnabled?: (enabled: boolean) => void;
      scanWifiNetworks?: () => void;
      connectWifiSecure?: (ssid: string, password: string, security: string) => void;
      disconnectWifi?: () => void;
      getBluetoothStateJson?: () => string;
      setBluetoothEnabled?: (enabled: boolean) => void;
      scanBluetoothDevices?: () => void;
      startBluetoothPairing?: (mac: string) => void;
      confirmBluetoothPairing?: (mac: string, approved: boolean, code: string) => void;
      unpairBluetoothDevice?: (mac: string) => void;
      getPhoneBookSnapshotJson?: () => string;
      requestPhoneBookSync?: () => void;
      getWhatsAppSnapshotJson?: () => string;
      replyWhatsAppChat?: (chatId: string, replyText: string) => boolean;
      readWhatsAppAloud?: (text: string) => boolean;
      answerWhatsAppCall?: (callId: string) => boolean;
      declineWhatsAppCall?: (callId: string) => boolean;
      isNotificationAccessEnabled?: () => boolean;
      openNotificationAccessSettings?: () => void;
      getRpiDeviceConfigJson?: () => string;
      setRpiScreenRotation?: (degrees: number) => boolean;
      reapplyInstantPowerOnConfig?: () => boolean;
      shutdownRaspberryPiDevice?: () => boolean;
    };
    IshminClusterBridge?: {
      notifyClusterReady: () => void;
    };
  }
}

export default function App() {
  const { theme, setTheme } = useTheme();
  const isLight = theme === 'light';
  const isNativeAndroid = Capacitor.isNativePlatform();

  // Standalone 7.9" Micro-HDMI Cluster mode (launched automatically on Display 1 by ClusterPresentation)
  const [isStandaloneCluster] = useState<boolean>(() => {
    return window.location.search.includes('mode=cluster_standalone');
  });

  // Readiness-driven boot splash overlay (Fiery Run logo dissolves automatically once IVI + Cluster finish loading)
  const [showBootSplash, setShowBootSplash] = useState<boolean>(true);
  const [isSelfLoaded, setIsSelfLoaded] = useState<boolean>(false);
  const [hasSecondaryDisplay, setHasSecondaryDisplay] = useState<boolean>(() => {
    try {
      return Boolean(window.IshminNativeBridge?.hasSecondaryDisplay?.());
    } catch {
      return false;
    }
  });
  const [isClusterLoaded, setIsClusterLoaded] = useState<boolean>(() => {
    try {
      return Boolean(window.IshminNativeBridge?.isClusterReady?.());
    } catch {
      return false;
    }
  });

  // USB Laptop Admin Console: automatically unlocked ONLY when a Laptop connects via USB (or ?admin=true)
  const [isLaptopUsbConnected, setIsLaptopUsbConnected] = useState<boolean>(() => {
    return (
      window.location.search.includes('admin=true') ||
      window.location.search.includes('laptop=true')
    );
  });
  const [laptopDeviceLabel, setLaptopDeviceLabel] = useState<string>('USB Laptop Host');
  const [adminScreen, setAdminScreen] = useState<AdminToolScreen>('none');

  // Active IVI Screen on Display 0 (7" DSI Ribbon)
  const [iviScreen, setIviScreen] = useState<UserIviScreen>('dashboard');
  // Preserves active IVI screen (e.g. 'projection' for AA/CarPlay) across Reverse Camera transitions
  const screenBeforeReverseRef = useRef<UserIviScreen>('dashboard');
  // Lifted Android Auto / CarPlay workspace tab & map query so Reverse Camera never resets AA state
  const [projectionActiveApp, setProjectionActiveApp] = useState<AaAppId>('maps');
  const [projectionMapQuery, setProjectionMapQuery] = useState<string>('Bengaluru Tech Park, India');

  // Re-render on telemetry updates
  const [, setTick] = useState<number>(0);
  const [rpiDevice, setRpiDevice] = useState<RpiDeviceState>(() => devicePowerService.getState());
  const [bootCycleKey, setBootCycleKey] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = telemetryService.subscribe(() => {
      setTick((prev) => prev + 1);
    });
    const unsubscribePower = devicePowerService.subscribe(() => {
      setRpiDevice(devicePowerService.getState());
    });
    const handlePowerRestored = () => {
      setIviScreen('dashboard');
      setBootCycleKey((prev) => prev + 1);
      setShowBootSplash(true);
    };
    window.addEventListener('ishmin-power-restored', handlePowerRestored);
    return () => {
      unsubscribe();
      unsubscribePower();
      window.removeEventListener('ishmin-power-restored', handlePowerRestored);
    };
  }, []);

  // Automatic Dark/Light theme switching from vehicle Headlights state (Headlights ON -> Dark, OFF -> Light)
  const headlightsOn = telemetryService.isHeadlightsOn();
  const autoHeadlightTheme = telemetryService.autoHeadlightTheme;
  const prevHeadlightsRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (isStandaloneCluster) return;
    if (!autoHeadlightTheme) {
      prevHeadlightsRef.current = null;
      return;
    }
    if (prevHeadlightsRef.current === headlightsOn) return;
    prevHeadlightsRef.current = headlightsOn;
    setTheme(headlightsOn ? 'dark' : 'light');
  }, [headlightsOn, autoHeadlightTheme, isStandaloneCluster, setTheme]);

  // Hardware CAN / GPIO headlight signal hook for Raspberry Pi / Android IVI
  useEffect(() => {
    const handleHeadlightsEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ headlightsOn?: boolean }>).detail;
      if (detail && typeof detail.headlightsOn === 'boolean') {
        telemetryService.setHeadlights(detail.headlightsOn);
      }
    };
    window.addEventListener('ishmin-headlights-event', handleHeadlightsEvent);
    return () => window.removeEventListener('ishmin-headlights-event', handleHeadlightsEvent);
  }, []);

  // Listen for native Android USB events from MainActivity.java (USB Laptop Admin & USB Phone Android Auto)
  useEffect(() => {
    const handleUsbEvent = (event: Event) => {
      const custom = event as CustomEvent<IshminUsbEventDetail>;
      const detail = custom.detail;
      if (!detail) return;

      if (detail.type === 'LAPTOP_ADMIN') {
        setIsLaptopUsbConnected(detail.connected);
        if (detail.connected) {
          setLaptopDeviceLabel(detail.deviceName || 'USB Laptop Host');
        } else {
          setAdminScreen('none');
        }
      } else if (detail.type === 'PHONE_USB_AA') {
        if (detail.connected) {
          telemetryService.connectUsbAndroidAuto(detail.deviceName, detail.protocol);
          setIviScreen('projection');
        } else {
          telemetryService.disconnectProjection();
          setIviScreen((prev) => (prev === 'projection' ? 'dashboard' : prev));
        }
      }
    };

    window.addEventListener('ishmin-usb-event', handleUsbEvent);
    return () => window.removeEventListener('ishmin-usb-event', handleUsbEvent);
  }, []);

  // Readiness handshake for seamless Fiery Run logo handoff across Display 0 (IVI) and Display 1 (Cluster)
  useEffect(() => {
    let cancelled = false;

    const markSelfReady = () => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          setIsSelfLoaded(true);
          if (isStandaloneCluster) {
            try {
              window.IshminClusterBridge?.notifyClusterReady?.();
              localStorage.setItem('ishmin_boot_cluster_ready', String(Date.now()));
            } catch {
              // ignore
            }
          } else {
            try {
              window.IshminNativeBridge?.notifyIviReady?.();
              window.IshminNativeBridge?.syncClusterDisplay?.(
                telemetryService.cockpitClusterTheme,
                telemetryService.clusterNavLayout,
                localStorage.getItem('ishmin_cockpit_theme') || 'light'
              );
              telemetryService.pushBatterySyncToCluster();
              setHasSecondaryDisplay(Boolean(window.IshminNativeBridge?.hasSecondaryDisplay?.()));
              if (window.IshminNativeBridge?.isClusterReady?.()) {
                setIsClusterLoaded(true);
              }
            } catch {
              // ignore
            }
          }
        });
      });
    };

    markSelfReady();

    const handleDisplayEvent = (event: Event) => {
      const detail = (event as CustomEvent<IshminDisplayEventDetail>).detail;
      if (!detail) return;
      setHasSecondaryDisplay(Boolean(detail.hasSecondaryDisplay));
      if (detail.clusterReady) {
        setIsClusterLoaded(true);
        if (!isStandaloneCluster) {
          telemetryService.pushBatterySyncToCluster();
        }
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'ishmin_boot_cluster_ready') {
        setIsClusterLoaded(true);
      }
    };

    window.addEventListener('ishmin-display-event', handleDisplayEvent);
    window.addEventListener('storage', handleStorage);

    return () => {
      cancelled = true;
      window.removeEventListener('ishmin-display-event', handleDisplayEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isStandaloneCluster]);

  // Boot splash dissolves automatically as soon as IVI + attached Cluster finish loading
  const isBootReady = isStandaloneCluster
    ? isSelfLoaded
    : isSelfLoaded && (!isNativeAndroid || !hasSecondaryDisplay || isClusterLoaded);

  // OEM-grade gear-shift IVI behavior:
  // - Shifting between P, N, and D NEVER exits Android Auto / CarPlay or any active screen.
  // - Shifting into R saves the currently active screen and overlays the Reverse Camera.
  // - Leaving R (to N, D, or P) restores the exact screen that was active prior to reversing.
  useEffect(() => {
    if (telemetryService.gear === 'R') {
      if (iviScreen !== 'camera') {
        screenBeforeReverseRef.current = iviScreen;
        setIviScreen('camera');
      }
    } else if (iviScreen === 'camera') {
      const restoreTarget =
        screenBeforeReverseRef.current === 'camera' ? 'dashboard' : screenBeforeReverseRef.current;
      setIviScreen(restoreTarget);
    }
  }, [telemetryService.gear, iviScreen]);

  const handleToggleDriveMode = () => {
    const nextMode =
      telemetryService.driveMode === 'ECO'
        ? 'NORMAL'
        : telemetryService.driveMode === 'NORMAL'
        ? 'SPORT'
        : 'ECO';
    telemetryService.setDriveMode(nextMode);
  };

  const isAnyPhoneConnected =
    telemetryService.projection.activeType !== 'NONE' &&
    telemetryService.projection.projectionState === 'ACTIVE_STREAMING';

  const handleTogglePlayMedia = () => {
    if (isAnyPhoneConnected) {
      try {
        window.IshminNativeBridge?.sendMediaTransport?.('PLAY_PAUSE');
      } catch {
        // ignore
      }
    }
    telemetryService.togglePlayMedia();
  };

  const handleNextMedia = () => {
    if (isAnyPhoneConnected) {
      try {
        window.IshminNativeBridge?.sendMediaTransport?.('NEXT');
      } catch {
        // ignore
      }
    }
    telemetryService.nextMediaItem();
  };

  const handlePrevMedia = () => {
    if (isAnyPhoneConnected) {
      try {
        window.IshminNativeBridge?.sendMediaTransport?.('PREV');
      } catch {
        // ignore
      }
    }
    telemetryService.prevMediaItem();
  };

  const handleDisconnectPhoneSession = () => {
    try {
      window.IshminNativeBridge?.disconnectPhoneSession?.();
    } catch {
      // ignore
    }
    telemetryService.disconnectProjection();
  };

  // ==================== DISPLAY 1: 7.9" NON-TOUCH MICRO-HDMI CLUSTER (PURE FULLSCREEN) ====================
  if (isStandaloneCluster) {
    return (
      <div className="w-screen h-screen bg-black overflow-hidden relative">
        {showBootSplash && (
          <BootSplashOverlay
            isReady={isBootReady}
            onComplete={() => setShowBootSplash(false)}
          />
        )}
        <InstrumentCluster
          telltales={telemetryService.telltales}
          bms={telemetryService.bms}
          motorTelemetry={telemetryService.motorTelemetry}
          vehicleTrip={telemetryService.vehicleTrip}
          gear={telemetryService.gear}
          driveMode={telemetryService.driveMode}
          isFlashing={telemetryService.getIndicatorFlash()}
          cockpitClusterTheme={telemetryService.cockpitClusterTheme}
          clusterNavLayout={telemetryService.clusterNavLayout}
          clusterMapsEnabled={telemetryService.clusterMapsEnabled}
        />
      </div>
    );
  }

  const isPhoneUsbActive =
    telemetryService.projection.activeType === 'ANDROID_AUTO' &&
    telemetryService.projection.connectionMode === 'USB_WIRED' &&
    telemetryService.projection.projectionState === 'ACTIVE_STREAMING';

  // Render active IVI screen (used directly full-screen on 7" DSI Ribbon on Android APK, or inside full-screen IVI subviews in web preview)
  const renderIviScreen = () => {
    if (telemetryService.isIviCrashed) {
      return (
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
      );
    }

    switch (iviScreen) {
      case 'navigation':
        return (
          <NavigationScreen
            onBack={() => setIviScreen('dashboard')}
            ambientTempC={telemetryService.vehicleTrip.ambientTempC}
            projection={telemetryService.projection}
            clusterNavLayout={telemetryService.clusterNavLayout}
            onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
            onToggleClusterNavFull={() => telemetryService.toggleClusterNavFull()}
          />
        );
      case 'telemetry':
        return (
          <TelemetryScreen
            bms={telemetryService.bms}
            motorTelemetry={telemetryService.motorTelemetry}
            vehicleTrip={telemetryService.vehicleTrip}
            history={telemetryService.history}
            onBack={() => setIviScreen('dashboard')}
            onResetTrip={() => telemetryService.resetTrip()}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            driveMode={telemetryService.driveMode}
            regenLevel={telemetryService.regenLevel}
            cockpitClusterTheme={telemetryService.cockpitClusterTheme}
            headlightsOn={headlightsOn}
            autoHeadlightTheme={autoHeadlightTheme}
            topBarAlwaysVisible={telemetryService.topBarAlwaysVisible}
            leftPaneAlwaysVisible={telemetryService.leftPaneAlwaysVisible}
            rightPaneAlwaysVisible={telemetryService.rightPaneAlwaysVisible}
            onBack={() => setIviScreen('dashboard')}
            onSetDriveMode={(m) => telemetryService.setDriveMode(m)}
            onSetRegenLevel={(lvl) => telemetryService.setRegenLevel(lvl)}
            onSetCockpitClusterTheme={(t) => telemetryService.setCockpitClusterTheme(t)}
            onToggleHeadlights={() => telemetryService.toggleHeadlights()}
            onToggleAutoHeadlightTheme={() =>
              telemetryService.setAutoHeadlightTheme(!telemetryService.autoHeadlightTheme)
            }
            onToggleTopBarAlwaysVisible={() =>
              telemetryService.setTopBarAlwaysVisible(!telemetryService.topBarAlwaysVisible)
            }
            onToggleLeftPaneAlwaysVisible={() =>
              telemetryService.setLeftPaneAlwaysVisible(!telemetryService.leftPaneAlwaysVisible)
            }
            onToggleRightPaneAlwaysVisible={() =>
              telemetryService.setRightPaneAlwaysVisible(!telemetryService.rightPaneAlwaysVisible)
            }
          />
        );
      case 'camera':
        return (
          <ReverseCameraScreen
            onClose={() => {
              const restoreTarget =
                screenBeforeReverseRef.current === 'camera'
                  ? 'dashboard'
                  : screenBeforeReverseRef.current;
              setIviScreen(restoreTarget);
            }}
          />
        );
      case 'projection':
        return (
          <ProjectionScreen
            projection={telemetryService.projection}
            clusterNavLayout={telemetryService.clusterNavLayout}
            vehicleSpeedKmh={telemetryService.motorTelemetry.speedKmh}
            activeApp={projectionActiveApp}
            onChangeActiveApp={setProjectionActiveApp}
            mapQuery={projectionMapQuery}
            onChangeMapQuery={setProjectionMapQuery}
            onBack={() => setIviScreen('dashboard')}
            onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
            onToggleClusterNavFull={() => telemetryService.toggleClusterNavFull()}
            onStartCarPlay={() => {
              setProjectionActiveApp('maps');
              telemetryService.startCarPlay();
            }}
            onStartAndroidAuto={() => {
              setProjectionActiveApp('maps');
              telemetryService.startAndroidAuto();
            }}
            onConnectUsbAndroidAuto={() => {
              setProjectionActiveApp('maps');
              telemetryService.connectUsbAndroidAuto('Android Smartphone (USB)');
            }}
            onDisconnectProjection={() => {
              handleDisconnectPhoneSession();
              setProjectionActiveApp('maps');
              setIviScreen('dashboard');
            }}
            onSetProjectionMode={(m) => telemetryService.setProjectionMode(m)}
            onNavigateToTelemetry={() => setIviScreen('telemetry')}
          />
        );
      default:
        return (
          <IviDashboard
            bms={telemetryService.bms}
            motorTelemetry={telemetryService.motorTelemetry}
            vehicleTrip={telemetryService.vehicleTrip}
            history={telemetryService.history}
            gear={telemetryService.gear}
            driveMode={telemetryService.driveMode}
            regenLevel={telemetryService.regenLevel}
            headlightsOn={headlightsOn}
            autoHeadlightTheme={autoHeadlightTheme}
            topBarAlwaysVisible={telemetryService.topBarAlwaysVisible}
            leftPaneAlwaysVisible={telemetryService.leftPaneAlwaysVisible}
            rightPaneAlwaysVisible={telemetryService.rightPaneAlwaysVisible}
            projection={telemetryService.projection}
            cockpitClusterTheme={telemetryService.cockpitClusterTheme}
            clusterNavLayout={telemetryService.clusterNavLayout}
            clusterMapsEnabled={telemetryService.clusterMapsEnabled}
            systemVolume={telemetryService.systemVolume}
            isSystemMuted={telemetryService.isSystemMuted}
            fmStationIndex={telemetryService.fmStationIndex}
            streamingApp={telemetryService.streamingApp}
            trackIndex={telemetryService.trackIndex}
            isPlayingMedia={telemetryService.isPlayingMedia}
            onSetDriveMode={(m) => telemetryService.setDriveMode(m)}
            onSetRegenLevel={(lvl) => telemetryService.setRegenLevel(lvl)}
            onSetCockpitClusterTheme={(t) => telemetryService.setCockpitClusterTheme(t)}
            onToggleHeadlights={() => telemetryService.toggleHeadlights()}
            onToggleAutoHeadlightTheme={() =>
              telemetryService.setAutoHeadlightTheme(!telemetryService.autoHeadlightTheme)
            }
            onToggleTopBarAlwaysVisible={() =>
              telemetryService.setTopBarAlwaysVisible(!telemetryService.topBarAlwaysVisible)
            }
            onToggleLeftPaneAlwaysVisible={() =>
              telemetryService.setLeftPaneAlwaysVisible(!telemetryService.leftPaneAlwaysVisible)
            }
            onToggleRightPaneAlwaysVisible={() =>
              telemetryService.setRightPaneAlwaysVisible(!telemetryService.rightPaneAlwaysVisible)
            }
            onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
            onToggleClusterNavFull={() => telemetryService.toggleClusterNavFull()}
            onStepVolume={(d) => telemetryService.stepSystemVolume(d)}
            onToggleMute={() => telemetryService.toggleSystemMute()}
            onTogglePlayMedia={handleTogglePlayMedia}
            onNextMedia={handleNextMedia}
            onPrevMedia={handlePrevMedia}
            onSelectFmStation={(i) => telemetryService.setFmStation(i)}
            onSelectStreamingApp={(a) => telemetryService.setStreamingApp(a)}
            onResetTrip={() => telemetryService.resetTrip()}
            onStartCarPlay={() => telemetryService.startCarPlay()}
            onStartAndroidAuto={() => telemetryService.startAndroidAuto()}
            onDisconnectProjection={handleDisconnectPhoneSession}
            onNavigateTo={(screen) => setIviScreen(screen)}
            onToggleDriveMode={handleToggleDriveMode}
          />
        );
    }
  };

  return (
    <div
      className={`w-screen h-screen flex flex-col justify-between overflow-hidden select-none font-sans transition-colors duration-300 ${
        isLight ? 'bg-[#ecebe6] text-slate-900' : 'bg-[#04060b] text-white'
      }`}
    >
      {/* Fiery Run Boot Overlay (v0.3 — auto-dismisses when IVI & Cluster finish loading) */}
      {showBootSplash && rpiDevice.powerState === 'RUNNING' && (
        <BootSplashOverlay
          key={bootCycleKey}
          isReady={isBootReady}
          onComplete={() => setShowBootSplash(false)}
        />
      )}

      {/* Device Clean Shutdown & Powered-Off Overlay */}
      {rpiDevice.powerState !== 'RUNNING' && (
        <div className="fixed inset-0 z-[10000] bg-black text-white flex flex-col items-center justify-center p-6 text-center select-none">
          {rpiDevice.powerState === 'SHUTTING_DOWN' ? (
            <div className="flex flex-col items-center gap-4 max-w-md">
              <div className="w-16 h-16 rounded-full border-2 border-rose-500/80 bg-rose-950/50 flex items-center justify-center animate-pulse">
                <Power className="w-8 h-8 text-rose-400" />
              </div>
              <div className="font-gauge text-lg font-bold tracking-wider text-white">
                SHUTTING DOWN DEVICE
              </div>
              <p className="text-xs font-mono-telemetry text-slate-400 leading-relaxed">
                Syncing storage and saving system state. Ishmin EV Cockpit will launch automatically
                as soon as power returns.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5 max-w-md">
              <div className="w-16 h-16 rounded-full border border-slate-800 bg-slate-950 flex items-center justify-center">
                <Power className="w-7 h-7 text-slate-600" />
              </div>
              <div className="space-y-1.5">
                <div className="font-gauge text-base font-bold tracking-widest text-slate-400">
                  DEVICE POWERED OFF
                </div>
                <p className="text-xs font-mono-telemetry text-slate-500 leading-relaxed">
                  System is safely powered off. Restore ignition power to boot and launch Ishmin EV
                  Cockpit instantly.
                </p>
              </div>
              {!isNativeAndroid && (
                <button
                  type="button"
                  onClick={() => devicePowerService.simulatePowerRestored()}
                  className="mt-2 min-h-[46px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/60 text-white font-gauge text-xs font-bold tracking-wider flex items-center gap-2 shadow-lg transition-all"
                >
                  <Zap className="w-4 h-4" />
                  <span>POWER ON · INSTANT BOOT</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* USB LAPTOP ADMIN CONSOLE BAR — Visible ONLY when a Laptop is connected via USB */}
      {isLaptopUsbConnected && (
        <div className="px-3 py-1.5 bg-[#0b101b] border-b border-amber-500/50 text-white flex items-center justify-between text-xs z-40 shrink-0">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-amber-400" />
            <span className="font-gauge font-bold tracking-wider text-amber-300">
              ADMIN CONSOLE · USB CONNECTED
            </span>
            <span className="text-[11px] font-mono-telemetry text-slate-400">
              ({laptopDeviceLabel} · v0.3)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setAdminScreen(adminScreen === 'clouddb' ? 'none' : 'clouddb')}
              className={`px-2.5 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1 ${
                adminScreen === 'clouddb'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 border border-slate-700 text-amber-300 hover:bg-slate-800'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>CLOUD SYNC</span>
            </button>
            <button
              onClick={() => setAdminScreen(adminScreen === 'circuit' ? 'none' : 'circuit')}
              className={`px-2.5 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1 ${
                adminScreen === 'circuit'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 border border-slate-700 text-amber-300 hover:bg-slate-800'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>CIRCUIT EDA</span>
            </button>
            <button
              onClick={() => {
                setIsLaptopUsbConnected(false);
                setAdminScreen('none');
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-rose-400"
              title="Close Admin Console"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= MAIN DISPLAY CANVAS (NO TOP DUAL/IVI/CLUSTER BUTTONS) ================= */}
      <main className="flex-1 w-full relative overflow-hidden flex flex-col min-h-0">
        {/* ADMIN / LAPTOP-ONLY WORKBENCH SCREENS */}
        {isLaptopUsbConnected && adminScreen === 'clouddb' && (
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

        {isLaptopUsbConnected && adminScreen === 'circuit' && (
          <CircuitLayoutScreen
            onBack={() => setAdminScreen('none')}
            onNavigateToBringUpDoc={() => setAdminScreen('none')}
          />
        )}

        {/* DEPLOYED NATIVE ANDROID APK (RPi 4B 7" DSI Ribbon Touch = Pure Fullscreen IVI; 7.9" Micro-HDMI = ClusterPresentation) */}
        {adminScreen === 'none' && isNativeAndroid && (
          <div className="w-full h-full relative overflow-hidden">{renderIviScreen()}</div>
        )}

        {/* WEB BROWSER PREVIEW: Always keep Cluster visible above IVI across ALL full-screen IVI views */}
        {adminScreen === 'none' && !isNativeAndroid && (
          <DualDisplayCockpit
            bms={telemetryService.bms}
            motorTelemetry={telemetryService.motorTelemetry}
            vehicleTrip={telemetryService.vehicleTrip}
            history={telemetryService.history}
            gear={telemetryService.gear}
            driveMode={telemetryService.driveMode}
            regenLevel={telemetryService.regenLevel}
            headlightsOn={headlightsOn}
            autoHeadlightTheme={autoHeadlightTheme}
            topBarAlwaysVisible={telemetryService.topBarAlwaysVisible}
            leftPaneAlwaysVisible={telemetryService.leftPaneAlwaysVisible}
            rightPaneAlwaysVisible={telemetryService.rightPaneAlwaysVisible}
            telltales={telemetryService.telltales}
            projection={telemetryService.projection}
            cockpitClusterTheme={telemetryService.cockpitClusterTheme}
            clusterNavLayout={telemetryService.clusterNavLayout}
            clusterMapsEnabled={telemetryService.clusterMapsEnabled}
            systemVolume={telemetryService.systemVolume}
            isSystemMuted={telemetryService.isSystemMuted}
            fmStationIndex={telemetryService.fmStationIndex}
            streamingApp={telemetryService.streamingApp}
            trackIndex={telemetryService.trackIndex}
            isFlashing={telemetryService.getIndicatorFlash()}
            isPlayingMedia={telemetryService.isPlayingMedia}
            isIviCrashed={telemetryService.isIviCrashed}
            onSetDriveMode={(m) => telemetryService.setDriveMode(m)}
            onSetRegenLevel={(lvl) => telemetryService.setRegenLevel(lvl)}
            onSetCockpitClusterTheme={(t) => telemetryService.setCockpitClusterTheme(t)}
            onToggleHeadlights={() => telemetryService.toggleHeadlights()}
            onToggleAutoHeadlightTheme={() =>
              telemetryService.setAutoHeadlightTheme(!telemetryService.autoHeadlightTheme)
            }
            onToggleTopBarAlwaysVisible={() =>
              telemetryService.setTopBarAlwaysVisible(!telemetryService.topBarAlwaysVisible)
            }
            onToggleLeftPaneAlwaysVisible={() =>
              telemetryService.setLeftPaneAlwaysVisible(!telemetryService.leftPaneAlwaysVisible)
            }
            onToggleRightPaneAlwaysVisible={() =>
              telemetryService.setRightPaneAlwaysVisible(!telemetryService.rightPaneAlwaysVisible)
            }
            onToggleClusterMaps={() => telemetryService.toggleClusterMaps()}
            onToggleClusterNavFull={() => telemetryService.toggleClusterNavFull()}
            onStepVolume={(d) => telemetryService.stepSystemVolume(d)}
            onToggleMute={() => telemetryService.toggleSystemMute()}
            onTogglePlayMedia={handleTogglePlayMedia}
            onNextMedia={handleNextMedia}
            onPrevMedia={handlePrevMedia}
            onSelectFmStation={(i) => telemetryService.setFmStation(i)}
            onSelectStreamingApp={(a) => telemetryService.setStreamingApp(a)}
            onResetTrip={() => telemetryService.resetTrip()}
            onStartCarPlay={() => telemetryService.startCarPlay()}
            onStartAndroidAuto={() => telemetryService.startAndroidAuto()}
            onDisconnectProjection={handleDisconnectPhoneSession}
            onNavigateToIviScreen={(screen) => setIviScreen(screen)}
            onToggleDriveMode={handleToggleDriveMode}
            onRecoverIvi={() => telemetryService.toggleIviCrash()}
            iviContent={renderIviScreen()}
            iviRotationDeg={rpiDevice.rotationDeg}
            onResetIviRotation={() => devicePowerService.setScreenRotation(0)}
            iviModeLabel={
              iviScreen === 'projection'
                ? 'ANDROID AUTO / CARPLAY · FULL IVI'
                : iviScreen === 'navigation'
                ? 'NAVIGATION · FULL IVI'
                : iviScreen === 'settings'
                ? 'SETTINGS · FULL IVI'
                : iviScreen === 'telemetry'
                ? 'TELEMETRY · FULL IVI'
                : iviScreen === 'camera'
                ? 'REVERSE CAMERA · FULL IVI'
                : undefined
            }
          />
        )}
      </main>

      {/* BENCH SIMULATOR BAR — Shown ONLY in Web Prototype Preview (never on deployed Android APK) */}
      {!isNativeAndroid && (
        <VehicleControlBar
          speed={telemetryService.targetSpeedKmh}
          gear={telemetryService.gear}
          driveMode={telemetryService.driveMode}
          telltales={telemetryService.telltales}
          isIviCrashed={telemetryService.isIviCrashed}
          isLaptopUsbConnected={isLaptopUsbConnected}
          isPhoneUsbConnected={isPhoneUsbActive}
          onSpeedChange={(s) => telemetryService.setTargetSpeed(s)}
          onGearChange={(g) => telemetryService.setGear(g)}
          onToggleLeftIndicator={() => telemetryService.toggleLeftIndicator()}
          onToggleRightIndicator={() => telemetryService.toggleRightIndicator()}
          onToggleHazards={() => telemetryService.toggleHazardLights()}
          onToggleHeadlights={() => telemetryService.toggleHeadlights()}
          onToggleHighBeam={() => telemetryService.toggleHighBeam()}
          onToggleFogLamps={() => telemetryService.toggleFogLamps()}
          onToggleSeatbelt={() => telemetryService.toggleSeatbelt()}
          onToggleDoorAjar={() => telemetryService.toggleDoorAjar()}
          onToggleCriticalFault={() => telemetryService.toggleCriticalFault()}
          onToggleIviCrash={() => telemetryService.toggleIviCrash()}
          onToggleLaptopUsb={() => {
            const next = !isLaptopUsbConnected;
            window.dispatchEvent(
              new CustomEvent('ishmin-usb-event', {
                detail: {
                  type: 'LAPTOP_ADMIN',
                  connected: next,
                  deviceName: next ? 'USB Laptop Host (Simulated)' : '',
                  protocol: 'USB_GADGET',
                },
              })
            );
          }}
          onTogglePhoneUsb={() => {
            const next = !isPhoneUsbActive;
            window.dispatchEvent(
              new CustomEvent('ishmin-usb-event', {
                detail: {
                  type: 'PHONE_USB_AA',
                  connected: next,
                  deviceName: next ? 'Pixel 8 Pro (USB-AOA)' : '',
                  protocol: 'USB_AOA',
                },
              })
            );
          }}
        />
      )}
    </div>
  );
}
