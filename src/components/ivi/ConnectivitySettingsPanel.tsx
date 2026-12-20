/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Secure Wi-Fi & Bluetooth Connectivity Settings Panel
 *
 * Security Enforcement:
 *  - Wi-Fi: Password-protected WPA2 / WPA3 networks only (8-63 chars). Unsecured OPEN networks are strictly blocked.
 *  - Bluetooth: Non-discoverable by default; requires explicit 6-digit pairing passkey / PIN verification before pairing or connecting.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  Wifi,
  WifiOff,
  Bluetooth,
  BluetoothOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Eye,
  EyeOff,
  Smartphone,
  Headphones,
  Laptop,
  Cpu,
  Check,
  X,
  KeyRound,
  Unlink,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { telemetryService } from '../../services/telemetrySimulator';
import {
  WifiNetwork,
  BluetoothDeviceItem,
  BluetoothPairingRequest,
} from '../../types/telemetry';

interface NativeWifiSnapshot {
  enabled: boolean;
  connectedSsid: string;
  ipAddress: string;
  networks: WifiNetwork[];
}

interface NativeBluetoothSnapshot {
  enabled: boolean;
  scanning: boolean;
  strictPairingRequired: boolean;
  devices: BluetoothDeviceItem[];
}

interface ConnectivityStatusBanner {
  ok: boolean;
  message: string;
}

function generateSecure6DigitPasskey(): string {
  try {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(arr[0] % 1000000).padStart(6, '0');
  } catch {
    return String(Math.floor(100000 + Math.random() * 900000));
  }
}

function getSignalQualityLabel(dbm: number): { bars: number; label: string } {
  if (dbm >= -55) return { bars: 3, label: 'Strong' };
  if (dbm >= -70) return { bars: 2, label: 'Good' };
  return { bars: 1, label: 'Weak' };
}

export const ConnectivitySettingsPanel: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const hasNativeWifi =
    typeof window !== 'undefined' &&
    typeof window.IshminNativeBridge?.getWifiStateJson === 'function';
  const hasNativeBt =
    typeof window !== 'undefined' &&
    typeof window.IshminNativeBridge?.getBluetoothStateJson === 'function';

  // Local snapshot synced from either Native Android Bridge (RPi 4B) or telemetryService (Web Preview)
  const [wifiEnabled, setWifiEnabled] = useState<boolean>(telemetryService.wifiState.isEnabled);
  const [wifiConnectedSsid, setWifiConnectedSsid] = useState<string>(
    telemetryService.wifiState.connectedNetwork?.ssid || ''
  );
  const [wifiIpAddress, setWifiIpAddress] = useState<string>(
    telemetryService.wifiState.ipAddress || ''
  );
  const [wifiNetworks, setWifiNetworks] = useState<WifiNetwork[]>(
    telemetryService.availableWifiNetworks
  );
  const [wifiScanning, setWifiScanning] = useState<boolean>(false);

  const [btEnabled, setBtEnabled] = useState<boolean>(telemetryService.bluetoothState.isEnabled);
  const [btScanning, setBtScanning] = useState<boolean>(telemetryService.bluetoothState.isScanning);
  const [btDevices, setBtDevices] = useState<BluetoothDeviceItem[]>(
    telemetryService.bluetoothState.devices
  );

  // Wi-Fi password prompt state
  const [selectedWifi, setSelectedWifi] = useState<WifiNetwork | null>(null);
  const [wifiPassword, setWifiPassword] = useState<string>('');
  const [showWifiPassword, setShowWifiPassword] = useState<boolean>(false);
  const [wifiBanner, setWifiBanner] = useState<ConnectivityStatusBanner | null>(null);

  // Bluetooth pairing code verification state
  const [pairingReq, setPairingReq] = useState<BluetoothPairingRequest | null>(null);
  const [enteredPairCode, setEnteredPairCode] = useState<string>('');
  const [btBanner, setBtBanner] = useState<ConnectivityStatusBanner | null>(null);

  const syncFromPreviewService = useCallback(() => {
    if (!hasNativeWifi) {
      setWifiEnabled(telemetryService.wifiState.isEnabled);
      setWifiConnectedSsid(telemetryService.wifiState.connectedNetwork?.ssid || '');
      setWifiIpAddress(telemetryService.wifiState.ipAddress || '');
      setWifiNetworks([...telemetryService.availableWifiNetworks]);
    }
    if (!hasNativeBt) {
      setBtEnabled(telemetryService.bluetoothState.isEnabled);
      setBtScanning(telemetryService.bluetoothState.isScanning);
      setBtDevices([...telemetryService.bluetoothState.devices]);
    }
  }, [hasNativeWifi, hasNativeBt]);

  const applyNativeWifiSnapshot = useCallback((snap: NativeWifiSnapshot) => {
    setWifiEnabled(Boolean(snap.enabled));
    setWifiConnectedSsid(snap.connectedSsid || '');
    setWifiIpAddress(snap.ipAddress || '');
    setWifiNetworks(Array.isArray(snap.networks) ? snap.networks : []);
    setWifiScanning(false);
  }, []);

  const applyNativeBtSnapshot = useCallback((snap: NativeBluetoothSnapshot) => {
    setBtEnabled(Boolean(snap.enabled));
    setBtScanning(Boolean(snap.scanning));
    setBtDevices(Array.isArray(snap.devices) ? snap.devices : []);
  }, []);

  // Load initial native snapshots & subscribe to native events + preview telemetryService
  useEffect(() => {
    if (hasNativeWifi) {
      try {
        const raw = window.IshminNativeBridge?.getWifiStateJson?.();
        if (raw) applyNativeWifiSnapshot(JSON.parse(raw));
      } catch {
        // ignore parse errors
      }
    }
    if (hasNativeBt) {
      try {
        const raw = window.IshminNativeBridge?.getBluetoothStateJson?.();
        if (raw) applyNativeBtSnapshot(JSON.parse(raw));
      } catch {
        // ignore parse errors
      }
    }

    syncFromPreviewService();
    const unsub = telemetryService.subscribe(syncFromPreviewService);

    const handleWifiEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<NativeWifiSnapshot>).detail;
      if (detail) applyNativeWifiSnapshot(detail);
    };

    const handleBtEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<NativeBluetoothSnapshot>).detail;
      if (detail) applyNativeBtSnapshot(detail);
    };

    const handlePairingEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<BluetoothPairingRequest>).detail;
      if (detail && detail.mac) {
        setPairingReq(detail);
        setEnteredPairCode('');
        setBtBanner({
          ok: true,
          message: `Verify pairing code for ${detail.name} before approving connection.`,
        });
      }
    };

    const handleStatusEvent = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ channel?: string; ok?: boolean; message?: string }>
      ).detail;
      if (!detail || !detail.message) return;
      if (detail.channel === 'wifi') {
        setWifiBanner({ ok: Boolean(detail.ok), message: detail.message });
      } else if (detail.channel === 'bluetooth') {
        setBtBanner({ ok: Boolean(detail.ok), message: detail.message });
      }
    };

    window.addEventListener('ishmin-wifi-state', handleWifiEvent);
    window.addEventListener('ishmin-bt-state', handleBtEvent);
    window.addEventListener('ishmin-bt-pairing-request', handlePairingEvent);
    window.addEventListener('ishmin-connectivity-status', handleStatusEvent);

    return () => {
      unsub();
      window.removeEventListener('ishmin-wifi-state', handleWifiEvent);
      window.removeEventListener('ishmin-bt-state', handleBtEvent);
      window.removeEventListener('ishmin-bt-pairing-request', handlePairingEvent);
      window.removeEventListener('ishmin-connectivity-status', handleStatusEvent);
    };
  }, [hasNativeWifi, hasNativeBt, applyNativeWifiSnapshot, applyNativeBtSnapshot, syncFromPreviewService]);

  // ==================== WI-FI ACTIONS ====================
  const handleToggleWifi = () => {
    const next = !wifiEnabled;
    setSelectedWifi(null);
    setWifiPassword('');
    setWifiBanner(null);

    if (hasNativeWifi) {
      setWifiEnabled(next);
      window.IshminNativeBridge?.setWifiEnabled?.(next);
      if (next) {
        setWifiScanning(true);
        window.setTimeout(() => window.IshminNativeBridge?.scanWifiNetworks?.(), 900);
      }
    } else {
      telemetryService.setWifiEnabled(next);
    }
  };

  const handleScanWifi = () => {
    if (!wifiEnabled) return;
    setWifiScanning(true);
    setWifiBanner(null);
    if (hasNativeWifi) {
      window.IshminNativeBridge?.scanWifiNetworks?.();
      window.setTimeout(() => setWifiScanning(false), 1800);
    } else {
      telemetryService.scanWifiNetworks();
      window.setTimeout(() => setWifiScanning(false), 600);
    }
  };

  const handleSelectWifiNetwork = (net: WifiNetwork) => {
    if (net.security === 'OPEN') {
      setSelectedWifi(null);
      setWifiBanner({
        ok: false,
        message: `"${net.ssid}" is an OPEN network without encryption. Password-protected WPA2/WPA3 is required.`,
      });
      return;
    }
    if (net.isConnected || net.ssid === wifiConnectedSsid) {
      return;
    }
    setSelectedWifi(net);
    setWifiPassword('');
    setShowWifiPassword(false);
    setWifiBanner(null);
  };

  const handleSubmitWifiPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWifi) return;

    if (selectedWifi.security === 'OPEN') {
      setWifiBanner({
        ok: false,
        message: 'Unsecured OPEN networks are blocked. Use a WPA2/WPA3 password-protected network.',
      });
      return;
    }

    const pass = wifiPassword.trim();
    if (pass.length < 8 || pass.length > 63) {
      setWifiBanner({
        ok: false,
        message: 'Enter a valid Wi-Fi password (8 to 63 characters).',
      });
      return;
    }

    if (hasNativeWifi) {
      window.IshminNativeBridge?.connectWifiSecure?.(
        selectedWifi.ssid,
        pass,
        selectedWifi.security
      );
      setWifiBanner({
        ok: true,
        message: `Authenticating securely with ${selectedWifi.ssid}...`,
      });
      setSelectedWifi(null);
      setWifiPassword('');
    } else {
      const res = telemetryService.connectWifiWithPassword(selectedWifi.ssid, pass);
      setWifiBanner(res);
      if (res.ok) {
        setSelectedWifi(null);
        setWifiPassword('');
      }
    }
  };

  const handleDisconnectWifi = () => {
    setSelectedWifi(null);
    setWifiPassword('');
    if (hasNativeWifi) {
      window.IshminNativeBridge?.disconnectWifi?.();
      setWifiBanner({ ok: true, message: 'Disconnected from Wi-Fi network.' });
    } else {
      telemetryService.disconnectWifi();
      setWifiBanner({ ok: true, message: 'Disconnected from Wi-Fi network.' });
    }
  };

  // ==================== BLUETOOTH ACTIONS ====================
  const handleToggleBluetooth = () => {
    const next = !btEnabled;
    setPairingReq(null);
    setEnteredPairCode('');
    setBtBanner(null);

    if (hasNativeBt) {
      setBtEnabled(next);
      window.IshminNativeBridge?.setBluetoothEnabled?.(next);
    } else {
      telemetryService.setBluetoothEnabled(next);
    }
  };

  const handleScanBluetooth = () => {
    if (!btEnabled) return;
    setBtBanner(null);
    if (hasNativeBt) {
      setBtScanning(true);
      window.IshminNativeBridge?.scanBluetoothDevices?.();
    } else {
      telemetryService.scanBluetoothDevices();
    }
  };

  const handleStartBluetoothPair = (dev: BluetoothDeviceItem) => {
    setBtBanner(null);
    setEnteredPairCode('');
    if (hasNativeBt) {
      window.IshminNativeBridge?.startBluetoothPairing?.(dev.mac);
      setBtBanner({
        ok: true,
        message: `Pairing requested with ${dev.name}. Waiting for 6-digit passkey challenge...`,
      });
    } else {
      // Preview mode: generate a 6-digit pairing passkey challenge that driver must explicitly enter & verify
      const passkey = generateSecure6DigitPasskey();
      setPairingReq({
        mac: dev.mac,
        name: dev.name,
        variant: 'PASSKEY_CONFIRM',
        passkey,
      });
    }
  };

  const handleConfirmBluetoothPairing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingReq) return;

    const code = enteredPairCode.trim();
    if (pairingReq.variant === 'PASSKEY_CONFIRM') {
      if (code.length !== 6 || (pairingReq.passkey && code !== pairingReq.passkey)) {
        setBtBanner({
          ok: false,
          message: 'Pairing code mismatch. Connection blocked for security.',
        });
        return;
      }
    } else if (code.length < 4 || code.length > 16) {
      setBtBanner({
        ok: false,
        message: 'Enter a valid 4–16 digit pairing PIN to authorize connection.',
      });
      return;
    }

    if (hasNativeBt) {
      window.IshminNativeBridge?.confirmBluetoothPairing?.(pairingReq.mac, true, code);
      setPairingReq(null);
      setEnteredPairCode('');
    } else {
      const res = telemetryService.pairBluetoothDevice(pairingReq.mac, code, pairingReq.passkey);
      setBtBanner(res);
      if (res.ok) {
        setPairingReq(null);
        setEnteredPairCode('');
      }
    }
  };

  const handleRejectBluetoothPairing = () => {
    if (!pairingReq) return;
    if (hasNativeBt) {
      window.IshminNativeBridge?.confirmBluetoothPairing?.(pairingReq.mac, false, '');
    } else {
      setBtBanner({
        ok: false,
        message: `Rejected pairing request from ${pairingReq.name}.`,
      });
    }
    setPairingReq(null);
    setEnteredPairCode('');
  };

  const handleConnectPairedBt = (dev: BluetoothDeviceItem) => {
    if (!dev.paired) {
      handleStartBluetoothPair(dev);
      return;
    }
    if (!hasNativeBt) {
      const res = telemetryService.connectPairedBluetoothDevice(dev.mac);
      setBtBanner(res);
    } else {
      setBtBanner({
        ok: true,
        message: `${dev.name} is securely paired and authorized for HFP/A2DP & Wireless AA.`,
      });
    }
  };

  const handleDisconnectBt = (dev: BluetoothDeviceItem) => {
    if (!hasNativeBt) {
      telemetryService.disconnectBluetoothDevice(dev.mac);
      setBtBanner({ ok: true, message: `Disconnected ${dev.name}.` });
    }
  };

  const handleUnpairBt = (dev: BluetoothDeviceItem) => {
    if (hasNativeBt) {
      window.IshminNativeBridge?.unpairBluetoothDevice?.(dev.mac);
    } else {
      telemetryService.unpairBluetoothDevice(dev.mac);
      setBtBanner({ ok: true, message: `Unpaired ${dev.name}. Pairing code required to reconnect.` });
    }
  };

  const renderBtDeviceIcon = (type: BluetoothDeviceItem['deviceType']) => {
    switch (type) {
      case 'PHONE':
        return <Smartphone className="w-4 h-4 shrink-0" />;
      case 'AUDIO':
        return <Headphones className="w-4 h-4 shrink-0" />;
      case 'LAPTOP':
        return <Laptop className="w-4 h-4 shrink-0" />;
      default:
        return <Cpu className="w-4 h-4 shrink-0" />;
    }
  };

  const sortedWifiNetworks = [...wifiNetworks].sort((a, b) => {
    const aConn = a.isConnected || a.ssid === wifiConnectedSsid ? 1 : 0;
    const bConn = b.isConnected || b.ssid === wifiConnectedSsid ? 1 : 0;
    if (aConn !== bConn) return bConn - aConn;
    return b.signalStrengthDbm - a.signalStrengthDbm;
  });

  const pairedBtDevices = btDevices.filter((d) => d.paired);
  const availableBtDevices = btDevices.filter((d) => !d.paired);

  const cardSurface = isLight
    ? 'bg-[#f5f4ef] border-black'
    : 'bg-[#0b101c] border-white shadow-md';

  const rowSurface = isLight
    ? 'bg-[#eae9e3] border-black/80 text-slate-900'
    : 'bg-[#070b14] border-white/60 text-slate-100';

  return (
    <div className="col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
      {/* ==================== WI-FI CARD ==================== */}
      <div className={`p-4 rounded-2xl border shadow-sm transition-all flex flex-col ${cardSurface}`}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                wifiEnabled
                  ? isLight
                    ? 'bg-sky-600 text-white border-black'
                    : 'bg-cyan-500 text-slate-950 border-white'
                  : isLight
                  ? 'bg-[#eae9e3] text-slate-500 border-black'
                  : 'bg-slate-900 text-slate-500 border-white/50'
              }`}
            >
              {wifiEnabled ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                WI-FI CONNECTIVITY
              </div>
              <div
                className={`text-[10px] flex items-center gap-1 ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>WPA2 / WPA3 Password Required</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {wifiEnabled && (
              <button
                type="button"
                onClick={handleScanWifi}
                className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 transition-colors ${
                  isLight
                    ? 'bg-[#eae9e3] hover:bg-[#e1e0d9] border-black text-slate-800'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/70 text-slate-200'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${wifiScanning ? 'animate-spin' : ''}`} />
                <span>SCAN</span>
              </button>
            )}

            {/* Wi-Fi Enable / Disable Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={wifiEnabled}
              aria-label="Enable or disable Wi-Fi"
              onClick={handleToggleWifi}
              className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                wifiEnabled
                  ? isLight
                    ? 'bg-emerald-600 border-black'
                    : 'bg-[#b8f23c] border-white'
                  : isLight
                  ? 'bg-slate-300 border-black'
                  : 'bg-slate-800 border-white/60'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  wifiEnabled
                    ? isLight
                      ? 'translate-x-6 bg-white'
                      : 'translate-x-6 bg-slate-950'
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Wi-Fi Status / Error Banner */}
        {wifiBanner && (
          <div
            className={`mb-2.5 px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              wifiBanner.ok
                ? isLight
                  ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                  : 'bg-emerald-950/50 border-emerald-500 text-emerald-200'
                : isLight
                ? 'bg-rose-50 border-rose-600 text-rose-900'
                : 'bg-rose-950/60 border-rose-500 text-rose-200'
            }`}
          >
            <span className="leading-snug">{wifiBanner.message}</span>
            <button
              type="button"
              onClick={() => setWifiBanner(null)}
              className="p-0.5 opacity-75 hover:opacity-100 shrink-0"
              aria-label="Dismiss Wi-Fi message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!wifiEnabled ? (
          <div
            className={`flex-1 rounded-xl border p-4 flex flex-col items-center justify-center text-center min-h-[140px] ${rowSurface}`}
          >
            <WifiOff className="w-6 h-6 mb-1.5 opacity-50" />
            <div className="text-xs font-gauge font-bold">WI-FI IS DISABLED</div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Turn ON the switch above to scan and connect to password-protected networks.
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
            {sortedWifiNetworks.length === 0 ? (
              <div className={`rounded-xl border p-4 text-center text-xs ${rowSurface}`}>
                No Wi-Fi networks found yet. Tap SCAN to refresh.
              </div>
            ) : (
              sortedWifiNetworks.map((net) => {
                const isConnected = net.isConnected || net.ssid === wifiConnectedSsid;
                const isOpen = net.security === 'OPEN';
                const isPromptOpen = selectedWifi?.ssid === net.ssid;
                const sig = getSignalQualityLabel(net.signalStrengthDbm);

                return (
                  <div
                    key={`${net.ssid}-${net.bssid}`}
                    className={`rounded-xl border p-2.5 transition-all ${
                      isConnected
                        ? isLight
                          ? 'bg-emerald-50/90 border-emerald-700 text-slate-900'
                          : 'bg-emerald-950/40 border-emerald-400 text-white'
                        : rowSurface
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-gauge font-bold truncate">{net.ssid}</span>
                          <span
                            className={`text-[9px] font-mono-telemetry font-bold px-1.5 py-0.5 rounded border ${
                              isOpen
                                ? isLight
                                  ? 'bg-rose-100 text-rose-800 border-rose-400'
                                  : 'bg-rose-950 text-rose-300 border-rose-500'
                                : isLight
                                ? 'bg-sky-100 text-sky-900 border-sky-300'
                                : 'bg-slate-800 text-cyan-300 border-cyan-700'
                            }`}
                          >
                            {isOpen ? 'OPEN · BLOCKED' : net.security}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono-telemetry opacity-75 mt-0.5 flex items-center gap-2">
                          <span>{net.frequency}</span>
                          <span>·</span>
                          <span>
                            {sig.label} ({net.signalStrengthDbm} dBm)
                          </span>
                          {isConnected && wifiIpAddress && (
                            <>
                              <span>·</span>
                              <span>IP {wifiIpAddress}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        {isConnected ? (
                          <button
                            type="button"
                            onClick={handleDisconnectWifi}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold transition-colors ${
                              isLight
                                ? 'bg-white border-black text-rose-700 hover:bg-rose-50'
                                : 'bg-slate-900 border-white/70 text-rose-400 hover:bg-rose-950/60'
                            }`}
                          >
                            DISCONNECT
                          </button>
                        ) : isOpen ? (
                          <button
                            type="button"
                            onClick={() => handleSelectWifiNetwork(net)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 ${
                              isLight
                                ? 'bg-rose-100 border-rose-500 text-rose-800'
                                : 'bg-rose-950/60 border-rose-500 text-rose-300'
                            }`}
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>BLOCKED</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectWifiNetwork(net)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 transition-colors ${
                              isPromptOpen
                                ? isLight
                                  ? 'bg-sky-600 border-black text-white'
                                  : 'bg-cyan-500 border-white text-slate-950'
                                : isLight
                                ? 'bg-[#f5f4ef] hover:bg-sky-50 border-black text-slate-900'
                                : 'bg-slate-900 hover:bg-slate-800 border-white/70 text-cyan-300'
                            }`}
                          >
                            <Lock className="w-3 h-3" />
                            <span>CONNECT</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Password Prompt for Secured Wi-Fi Network */}
                    {isPromptOpen && !isOpen && (
                      <form
                        onSubmit={handleSubmitWifiPassword}
                        className={`mt-2.5 pt-2.5 border-t flex flex-col gap-2 ${
                          isLight ? 'border-black/25' : 'border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <div className="relative flex-1">
                            <input
                              type={showWifiPassword ? 'text' : 'password'}
                              value={wifiPassword}
                              onChange={(e) => setWifiPassword(e.target.value)}
                              placeholder={`Enter ${net.security} password (min 8 chars)`}
                              autoComplete="off"
                              className={`w-full pr-9 pl-3 py-2 rounded-lg border text-xs font-mono-telemetry focus:outline-none ${
                                isLight
                                  ? 'bg-white border-black text-slate-900 placeholder:text-slate-400'
                                  : 'bg-slate-950 border-white/70 text-white placeholder:text-slate-500'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowWifiPassword((prev) => !prev)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100"
                              aria-label={showWifiPassword ? 'Hide password' : 'Show password'}
                            >
                              {showWifiPassword ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <button
                            type="submit"
                            className={`px-3 py-2 rounded-lg border text-[10px] font-gauge font-bold shrink-0 ${
                              isLight
                                ? 'bg-[#a6e62e] border-black text-slate-950 hover:bg-[#95d61f]'
                                : 'bg-[#b8f23c] border-white text-slate-950 hover:bg-[#a6e62e]'
                            }`}
                          >
                            JOIN
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWifi(null);
                              setWifiPassword('');
                            }}
                            className={`px-2.5 py-2 rounded-lg border text-[10px] font-gauge font-bold shrink-0 ${
                              isLight
                                ? 'bg-[#f5f4ef] border-black text-slate-700'
                                : 'bg-slate-900 border-white/60 text-slate-300'
                            }`}
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* ==================== BLUETOOTH CARD ==================== */}
      <div className={`p-4 rounded-2xl border shadow-sm transition-all flex flex-col ${cardSurface}`}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                btEnabled
                  ? isLight
                    ? 'bg-indigo-600 text-white border-black'
                    : 'bg-sky-500 text-slate-950 border-white'
                  : isLight
                  ? 'bg-[#eae9e3] text-slate-500 border-black'
                  : 'bg-slate-900 text-slate-500 border-white/50'
              }`}
            >
              {btEnabled ? <Bluetooth className="w-4 h-4" /> : <BluetoothOff className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                BLUETOOTH PAIRING
              </div>
              <div
                className={`text-[10px] flex items-center gap-1 ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>Pair Code Required · Non-Discoverable</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {btEnabled && (
              <button
                type="button"
                onClick={handleScanBluetooth}
                className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 transition-colors ${
                  isLight
                    ? 'bg-[#eae9e3] hover:bg-[#e1e0d9] border-black text-slate-800'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/70 text-slate-200'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${btScanning ? 'animate-spin' : ''}`} />
                <span>{btScanning ? 'SCANNING' : 'SCAN'}</span>
              </button>
            )}

            {/* Bluetooth Enable / Disable Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={btEnabled}
              aria-label="Enable or disable Bluetooth"
              onClick={handleToggleBluetooth}
              className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                btEnabled
                  ? isLight
                    ? 'bg-emerald-600 border-black'
                    : 'bg-[#b8f23c] border-white'
                  : isLight
                  ? 'bg-slate-300 border-black'
                  : 'bg-slate-800 border-white/60'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  btEnabled
                    ? isLight
                      ? 'translate-x-6 bg-white'
                      : 'translate-x-6 bg-slate-950'
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Bluetooth Status / Error Banner */}
        {btBanner && (
          <div
            className={`mb-2.5 px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              btBanner.ok
                ? isLight
                  ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                  : 'bg-emerald-950/50 border-emerald-500 text-emerald-200'
                : isLight
                ? 'bg-rose-50 border-rose-600 text-rose-900'
                : 'bg-rose-950/60 border-rose-500 text-rose-200'
            }`}
          >
            <span className="leading-snug">{btBanner.message}</span>
            <button
              type="button"
              onClick={() => setBtBanner(null)}
              className="p-0.5 opacity-75 hover:opacity-100 shrink-0"
              aria-label="Dismiss Bluetooth message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active 6-Digit Pairing Passkey / PIN Verification Prompt */}
        {btEnabled && pairingReq && (
          <form
            onSubmit={handleConfirmBluetoothPairing}
            className={`mb-3 p-3 rounded-xl border space-y-2.5 ${
              isLight
                ? 'bg-amber-50 border-black text-slate-900'
                : 'bg-amber-950/40 border-amber-400 text-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-gauge font-bold truncate">
                    VERIFY PAIRING CODE · {pairingReq.name}
                  </div>
                  <div className="text-[10px] font-mono-telemetry opacity-75">
                    {pairingReq.mac}
                  </div>
                </div>
              </div>
              {pairingReq.passkey && (
                <div
                  className={`px-2.5 py-1 rounded-lg border font-mono-telemetry font-bold text-sm tracking-widest shrink-0 ${
                    isLight
                      ? 'bg-white border-black text-slate-950'
                      : 'bg-slate-950 border-amber-400 text-amber-300'
                  }`}
                >
                  {pairingReq.passkey}
                </div>
              )}
            </div>

            <div className="text-[10px] leading-snug opacity-85">
              {pairingReq.variant === 'PASSKEY_CONFIRM'
                ? 'Confirm the 6-digit passkey shown on your phone matches and type it below to authorize pairing.'
                : 'Enter the pairing PIN for this device to authorize secure connection.'}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={pairingReq.variant === 'PASSKEY_CONFIRM' ? 6 : 16}
                value={enteredPairCode}
                onChange={(e) => setEnteredPairCode(e.target.value.replace(/\s+/g, ''))}
                placeholder={
                  pairingReq.variant === 'PASSKEY_CONFIRM'
                    ? 'Enter 6-digit passkey'
                    : 'Enter pairing PIN'
                }
                autoComplete="off"
                className={`flex-1 px-3 py-2 rounded-lg border text-xs font-mono-telemetry tracking-wider focus:outline-none ${
                  isLight
                    ? 'bg-white border-black text-slate-900 placeholder:text-slate-400'
                    : 'bg-slate-950 border-white/70 text-white placeholder:text-slate-500'
                }`}
              />
              <button
                type="submit"
                className={`px-3 py-2 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 shrink-0 ${
                  isLight
                    ? 'bg-[#a6e62e] border-black text-slate-950 hover:bg-[#95d61f]'
                    : 'bg-[#b8f23c] border-white text-slate-950 hover:bg-[#a6e62e]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>VERIFY</span>
              </button>
              <button
                type="button"
                onClick={handleRejectBluetoothPairing}
                className={`px-2.5 py-2 rounded-lg border text-[10px] font-gauge font-bold shrink-0 ${
                  isLight
                    ? 'bg-rose-100 border-black text-rose-800 hover:bg-rose-200'
                    : 'bg-rose-950 border-rose-500 text-rose-300 hover:bg-rose-900'
                }`}
              >
                REJECT
              </button>
            </div>
          </form>
        )}

        {!btEnabled ? (
          <div
            className={`flex-1 rounded-xl border p-4 flex flex-col items-center justify-center text-center min-h-[140px] ${rowSurface}`}
          >
            <BluetoothOff className="w-6 h-6 mb-1.5 opacity-50" />
            <div className="text-xs font-gauge font-bold">BLUETOOTH IS DISABLED</div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Turn ON the switch above to discover devices and pair securely with a passkey.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-0.5">
            {/* Paired Devices Section */}
            {pairedBtDevices.length > 0 && (
              <div className="space-y-1.5">
                <div
                  className={`text-[10px] font-gauge font-bold uppercase tracking-wider ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  PAIRED DEVICES ({pairedBtDevices.length})
                </div>
                {pairedBtDevices.map((dev) => (
                  <div
                    key={dev.mac}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                      dev.connected
                        ? isLight
                          ? 'bg-emerald-50/90 border-emerald-700 text-slate-900'
                          : 'bg-emerald-950/40 border-emerald-400 text-white'
                        : rowSurface
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {renderBtDeviceIcon(dev.deviceType)}
                      <div className="min-w-0">
                        <div className="text-xs font-gauge font-bold truncate">{dev.name}</div>
                        <div className="text-[10px] font-mono-telemetry opacity-75">
                          {dev.connected ? 'Connected · Verified' : 'Paired'} · {dev.mac}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {dev.connected ? (
                        <button
                          type="button"
                          onClick={() => handleDisconnectBt(dev)}
                          className={`px-2 py-1.5 rounded-lg border text-[10px] font-gauge font-bold ${
                            isLight
                              ? 'bg-white border-black text-slate-800'
                              : 'bg-slate-900 border-white/70 text-slate-200'
                          }`}
                        >
                          DISCONNECT
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConnectPairedBt(dev)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold ${
                            isLight
                              ? 'bg-sky-600 border-black text-white'
                              : 'bg-cyan-500 border-white text-slate-950'
                          }`}
                        >
                          CONNECT
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUnpairBt(dev)}
                        title="Unpair device"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isLight
                            ? 'bg-[#f5f4ef] hover:bg-rose-100 border-black text-rose-700'
                            : 'bg-slate-900 hover:bg-rose-950 border-white/60 text-rose-400'
                        }`}
                      >
                        <Unlink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Available Devices Section */}
            <div className="space-y-1.5">
              <div
                className={`text-[10px] font-gauge font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                AVAILABLE DEVICES ({availableBtDevices.length})
              </div>
              {availableBtDevices.length === 0 ? (
                <div className={`rounded-xl border p-3 text-center text-xs ${rowSurface}`}>
                  No unpaired Bluetooth devices nearby. Tap SCAN to search.
                </div>
              ) : (
                availableBtDevices.map((dev) => {
                  const sig = getSignalQualityLabel(dev.rssi);
                  return (
                    <div
                      key={dev.mac}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${rowSurface}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderBtDeviceIcon(dev.deviceType)}
                        <div className="min-w-0">
                          <div className="text-xs font-gauge font-bold truncate">{dev.name}</div>
                          <div className="text-[10px] font-mono-telemetry opacity-75">
                            {dev.mac} · {sig.label}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartBluetoothPair(dev)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-gauge font-bold flex items-center gap-1 shrink-0 transition-colors ${
                          isLight
                            ? 'bg-[#f5f4ef] hover:bg-indigo-50 border-black text-indigo-800'
                            : 'bg-slate-900 hover:bg-slate-800 border-white/70 text-sky-300'
                        }`}
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>PAIR</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
