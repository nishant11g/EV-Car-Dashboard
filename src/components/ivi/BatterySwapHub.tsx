/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Battery Swap & Range Extension Hub (Covers Center + Left Pane)
 * Implements:
 *  - Two primary tabs: Swap & Range Extension
 *  - Standard Primary Battery A Swap & Battery B Swap (Bundled Check, Wallet Gate, Map+List,
 *    Zero-Pack Fallback, Travel Time + 15 min Booking, Local Gate Token, 3-Min Warning + Chime,
 *    Expiry Handling, Automated Bay Execution, Differential Billing, Digital Receipt)
 *  - Range Extension On Demand (Battery B, 1–5 days, Independent by Default + Optional "+ Also Swap Primary Battery A",
 *    Dual-Bolt Map Filter, ₹500 Fee, Post-Exit Dual-Battery Mode)
 *  - On-Demand Uninstall of Battery B (Uninstall Only ₹0 bypassing wallet gate OR Combined with Battery A Swap,
 *    Empty Dock Filter & 0-Dock Fallback, Post-Exit Single-Battery Mode Revert)
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BmsData,
  BatteryBSubscription,
  SwapBooking,
  SwapFlowMode,
  SwapReceipt,
  SwapReceiptLineItem,
  SwapStation,
} from '../../types/telemetry';
import { telemetryService } from '../../services/telemetrySimulator';
import {
  SWAP_RATE_INR_PER_PERCENT,
  RANGE_EXTENSION_FEE_INR,
  getRequiredWalletThreshold,
  getFilteredStationsForMode,
  checkStationAvailability,
  computeDifferentialBilling,
  playBookingWarningChime,
  formatCountdownMmSs,
  addDaysFormatted,
} from '../../services/swapStationService';
import { useTheme } from '../../context/ThemeContext';
import {
  Zap,
  BatteryCharging,
  Battery,
  Wallet,
  MapPin,
  Navigation,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Trash2,
  PlusCircle,
  CornerUpRight,
  Receipt,
  Smartphone,
  X,
  Lock,
} from 'lucide-react';

interface BatterySwapHubProps {
  bms: BmsData;
  vehicleId: string;
  walletBalanceInr: number;
  batteryBSubscription: BatteryBSubscription;
  initialTab?: 'swap' | 'range_ext';
  onAbortToHome: () => void;
}

type HubTab = 'swap' | 'range_ext';
type FlowStage =
  | 'hub'
  | 'uninstall_config'
  | 'checking'
  | 'low_balance'
  | 'stations'
  | 'navigation'
  | 'expired'
  | 'bay'
  | 'receipt';

const MODE_TITLES: Record<SwapFlowMode, string> = {
  SWAP_A: 'Primary Battery A Swap',
  SWAP_B: 'Battery B Swap',
  RANGE_EXT_ONLY: 'Range Extension Only (Battery B)',
  RANGE_EXT_COMBINED: 'Range Extension + Primary Battery A Swap',
  UNINSTALL_B_ONLY: 'Uninstall Battery B Only',
  UNINSTALL_B_COMBINED: 'Swap Battery A + Uninstall Battery B',
};

export const BatterySwapHub: React.FC<BatterySwapHubProps> = ({
  bms,
  vehicleId,
  walletBalanceInr,
  batteryBSubscription,
  initialTab = 'swap',
  onAbortToHome,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [stage, setStage] = useState<FlowStage>('hub');
  const [flowMode, setFlowMode] = useState<SwapFlowMode>('SWAP_A');

  // Range Extension configuration (1–5 days, Independent by Default)
  const [rangeExtDays, setRangeExtDays] = useState<number>(3);
  const [alsoSwapPrimaryA, setAlsoSwapPrimaryA] = useState<boolean>(false);

  // Station Discovery & Zero-Pack / Full-Dock Fallback
  const [selectedStation, setSelectedStation] = useState<SwapStation | null>(null);
  const [stationFallbackError, setStationFallbackError] = useState<string>('');

  // Active Time-Bound Booking
  const [booking, setBooking] = useState<SwapBooking | null>(null);

  // Automated Bay Step Progress
  const [bayStepIndex, setBayStepIndex] = useState<number>(0);

  // Completed Digital Receipt
  const [receipt, setReceipt] = useState<SwapReceipt | null>(null);

  const prevWalletRef = useRef<number>(walletBalanceInr);
  const gpsCoordsLabel = '12.9716° N, 77.5946° E';

  // Auto-advance IVI from Low Balance waiting screen as soon as phone top-up increases wallet above threshold
  useEffect(() => {
    const required = getRequiredWalletThreshold(flowMode);
    if (stage === 'low_balance' && walletBalanceInr >= required && prevWalletRef.current < walletBalanceInr) {
      setSelectedStation(null);
      setStationFallbackError('');
      setStage('stations');
    }
    prevWalletRef.current = walletBalanceInr;
  }, [walletBalanceInr, stage, flowMode]);

  // Live Booking Countdown Ticker (1s interval) + 3-Minute Warning Chime + 00:00 Expiry
  useEffect(() => {
    if (stage !== 'navigation' || !booking) return;

    const timer = window.setInterval(() => {
      setBooking((prev) => {
        if (!prev || prev.expired) return prev;
        const nextSec = Math.max(0, prev.remainingSec - 1);
        const triggerWarning = nextSec <= 180 && !prev.threeMinWarningTriggered;
        if (triggerWarning) {
          playBookingWarningChime();
        }
        if (nextSec === 0) {
          setStage('expired');
          return {
            ...prev,
            remainingSec: 0,
            threeMinWarningTriggered: true,
            expired: true,
          };
        }
        return {
          ...prev,
          remainingSec: nextSec,
          threeMinWarningTriggered: prev.threeMinWarningTriggered || triggerWarning,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [stage, booking]);

  // Automated Bay Sequence Execution -> Differential Billing -> Digital Receipt
  useEffect(() => {
    if (stage !== 'bay' || !booking) return;

    setBayStepIndex(0);
    const t1 = window.setTimeout(() => setBayStepIndex(1), 900);
    const t2 = window.setTimeout(() => setBayStepIndex(2), 1900);
    const t3 = window.setTimeout(() => setBayStepIndex(3), 2900);
    const t4 = window.setTimeout(() => {
      finalizeBayTransaction(booking);
    }, 3800);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const initiateBundledFlow = (mode: SwapFlowMode) => {
    setFlowMode(mode);
    setSelectedStation(null);
    setStationFallbackError('');
    setBooking(null);
    setReceipt(null);

    // Uninstall Battery B Only = ₹0 fee; bypasses wallet top-up check immediately
    if (mode === 'UNINSTALL_B_ONLY') {
      setStage('stations');
      return;
    }

    setStage('checking');
    const required = getRequiredWalletThreshold(mode);
    window.setTimeout(() => {
      if (telemetryService.walletBalanceInr >= required) {
        setStage('stations');
      } else {
        setStage('low_balance');
      }
    }, 650);
  };

  const handleSelectStation = (station: SwapStation) => {
    const check = checkStationAvailability(station, flowMode);
    setSelectedStation(station);
    if (!check.available) {
      setStationFallbackError(check.fallbackMessage);
    } else {
      setStationFallbackError('');
    }
  };

  const handleConfirmBooking = () => {
    if (!selectedStation) return;
    const check = checkStationAvailability(selectedStation, flowMode);
    if (!check.available) {
      setStationFallbackError(check.fallbackMessage);
      return;
    }

    // Expiry Formula: Estimated Travel Time (from current GPS to station) + 15 Minutes
    const totalMinutes = selectedStation.travelTimeMin + 15;
    const totalSec = totalMinutes * 60;
    const randSuffix = Math.floor(1000 + Math.random() * 9000);

    const needsA =
      flowMode === 'SWAP_A' ||
      flowMode === 'RANGE_EXT_COMBINED' ||
      flowMode === 'UNINSTALL_B_COMBINED';
    const needsB =
      flowMode === 'SWAP_B' ||
      flowMode === 'RANGE_EXT_ONLY' ||
      flowMode === 'RANGE_EXT_COMBINED';
    const needsDock =
      flowMode === 'UNINSTALL_B_ONLY' || flowMode === 'UNINSTALL_B_COMBINED';

    const newBooking: SwapBooking = {
      bookingId: `BK-${randSuffix}`,
      vehicleId,
      mode: flowMode,
      station: selectedStation,
      reservedBatteryAId: needsA ? `ISH-BATA-${Math.floor(200 + Math.random() * 799)}` : null,
      reservedBatteryBId: needsB ? `ISH-BATB-${Math.floor(500 + Math.random() * 499)}` : null,
      reservedDockId: needsDock ? `DOCK-0${Math.floor(1 + Math.random() * 6)}` : null,
      rangeExtensionDays: rangeExtDays,
      totalCountdownSec: totalSec,
      remainingSec: totalSec,
      threeMinWarningTriggered: false,
      expired: false,
    };

    setBooking(newBooking);
    setStage('navigation');
  };

  const handleSimulateThreeMinWarning = () => {
    if (!booking) return;
    playBookingWarningChime();
    setBooking({
      ...booking,
      remainingSec: 180,
      threeMinWarningTriggered: true,
    });
  };

  const handleSimulateExpiry = () => {
    if (!booking) return;
    setBooking({
      ...booking,
      remainingSec: 0,
      threeMinWarningTriggered: true,
      expired: true,
    });
    setStage('expired');
  };

  const finalizeBayTransaction = (activeBooking: SwapBooking) => {
    const mode = activeBooking.mode;
    const stationSoc = Math.max(95, activeBooking.station.batterySocPercent || 97);
    const oldSocA = Math.round(telemetryService.bms.packASoc);
    const oldSocB = Math.round(telemetryService.bms.packBSoc);
    const oldBatAId = telemetryService.bms.batteryAId;
    const oldBatBId = telemetryService.bms.batteryBId || 'ISH-BATB-402';

    const lineItems: SwapReceiptLineItem[] = [];
    let totalDeducted = 0;

    let newBatteryAId: string | undefined;
    let newSocA: number | undefined;
    let billableA: number | undefined;

    let installBPayload:
      | { batteryId: string; soc: number; days: number; returnDueDate: string }
      | undefined;
    let swapBPayload: { batteryId: string; soc: number } | undefined;
    let billableB: number | undefined;
    let uninstallB = false;
    let returnDueDate: string | undefined;
    let daysUsedB: number | undefined;
    let finalSocB: number | undefined;

    // 1. Primary Battery A Swap calculation (Differential Billing)
    if (
      mode === 'SWAP_A' ||
      mode === 'RANGE_EXT_COMBINED' ||
      mode === 'UNINSTALL_B_COMBINED'
    ) {
      newBatteryAId = activeBooking.reservedBatteryAId || 'ISH-BATA-804';
      newSocA = stationSoc;
      const diffA = computeDifferentialBilling(oldSocA, newSocA);
      billableA = diffA.billablePercent;
      totalDeducted += diffA.amountInr;
      lineItems.push({
        label: 'Primary Battery A Swap (Differential)',
        detail: `${newSocA}% − ${oldSocA}% = ${diffA.billablePercent}% × ₹${SWAP_RATE_INR_PER_PERCENT.toFixed(2)}`,
        amountInr: diffA.amountInr,
      });
    }

    // 2. Standalone Battery B Swap (Differential Billing)
    if (mode === 'SWAP_B') {
      const nextBId = activeBooking.reservedBatteryBId || 'ISH-BATB-618';
      const diffB = computeDifferentialBilling(oldSocB, stationSoc);
      billableB = diffB.billablePercent;
      swapBPayload = { batteryId: nextBId, soc: stationSoc };
      totalDeducted += diffB.amountInr;
      lineItems.push({
        label: 'Add-On Battery B Swap (Differential)',
        detail: `${stationSoc}% − ${oldSocB}% = ${diffB.billablePercent}% × ₹${SWAP_RATE_INR_PER_PERCENT.toFixed(2)}`,
        amountInr: diffB.amountInr,
      });
    }

    // 3. Range Extension Installation (Battery B, ₹500 flat fee)
    if (mode === 'RANGE_EXT_ONLY' || mode === 'RANGE_EXT_COMBINED') {
      const nextBId = activeBooking.reservedBatteryBId || 'ISH-BATB-740';
      returnDueDate = addDaysFormatted(activeBooking.rangeExtensionDays);
      installBPayload = {
        batteryId: nextBId,
        soc: stationSoc,
        days: activeBooking.rangeExtensionDays,
        returnDueDate,
      };
      totalDeducted += RANGE_EXTENSION_FEE_INR;
      lineItems.push({
        label: `Range Extension · Battery B (${activeBooking.rangeExtensionDays} Day${
          activeBooking.rangeExtensionDays > 1 ? 's' : ''
        })`,
        detail: `Install ${nextBId} (${stationSoc}% SoC) · Return by ${returnDueDate}`,
        amountInr: RANGE_EXTENSION_FEE_INR,
      });
    }

    // 4. Uninstall Battery B (₹0 fee)
    if (mode === 'UNINSTALL_B_ONLY' || mode === 'UNINSTALL_B_COMBINED') {
      uninstallB = true;
      daysUsedB = telemetryService.batteryBSubscription.daysUsed;
      finalSocB = oldSocB;
      lineItems.push({
        label: 'Uninstall & Dock Battery B',
        detail: `${oldBatBId} docked at ${activeBooking.reservedDockId || 'DOCK-01'} · Final ${finalSocB}% SoC · ${daysUsedB}d used`,
        amountInr: 0,
      });
    }

    const updatedBalance = Math.max(0, Math.round(telemetryService.walletBalanceInr - totalDeducted));
    const builtReceipt: SwapReceipt = {
      transactionId: `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      bookingId: activeBooking.bookingId,
      vehicleId,
      stationName: activeBooking.station.name,
      mode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      oldBatteryAId: newBatteryAId ? oldBatAId : undefined,
      newBatteryAId,
      oldSocA: newBatteryAId ? oldSocA : undefined,
      newSocA,
      billableChargePercentA: billableA,
      oldBatteryBId: swapBPayload || uninstallB ? oldBatBId : undefined,
      newBatteryBId: installBPayload?.batteryId || swapBPayload?.batteryId,
      oldSocB: swapBPayload ? oldSocB : undefined,
      newSocB: installBPayload?.soc || swapBPayload?.soc,
      billableChargePercentB: billableB,
      returnDueDate,
      daysUsedB,
      finalSocB,
      lineItems,
      totalDeductedInr: totalDeducted,
      updatedWalletBalanceInr: updatedBalance,
    };

    telemetryService.applyBatterySwapOutcome({
      newBatteryAId,
      newSocA,
      installBatteryB: installBPayload,
      swapBatteryB: swapBPayload,
      uninstallBatteryB: uninstallB,
      deductAmountInr: totalDeducted,
      receipt: builtReceipt,
    });

    setReceipt(builtReceipt);
    setStage('receipt');
  };

  const resetToHub = () => {
    setStage('hub');
    setSelectedStation(null);
    setStationFallbackError('');
    setBooking(null);
    setReceipt(null);
  };

  const stations = useMemo(() => getFilteredStationsForMode(flowMode), [flowMode]);
  const requiredWallet = getRequiredWalletThreshold(flowMode);

  const surfaceCard = isLight
    ? 'bg-[#f5f4ef] border-black text-slate-900'
    : 'bg-[#0d121c] border-white text-white';

  const insetCard = isLight
    ? 'bg-[#eae9e3] border-black/80 text-slate-900'
    : 'bg-[#080d17] border-white/60 text-white';

  const baySteps = useMemo(() => {
    if (!booking) return [];
    const m = booking.mode;
    return [
      {
        title: 'Local Gate Verification',
        detail: `${booking.vehicleId} · Token ${booking.bookingId} verified locally — Bay door opened automatically`,
      },
      {
        title:
          m === 'RANGE_EXT_ONLY'
            ? 'Skipping Primary Battery A'
            : m === 'UNINSTALL_B_ONLY'
            ? 'Extracting Add-On Battery B'
            : 'Automated Bay Extraction',
        detail:
          m === 'RANGE_EXT_ONLY'
            ? 'Primary Battery A untouched · Preparing Add-On Bay B'
            : m === 'UNINSTALL_B_ONLY'
            ? `Extracting ${bms.batteryBId || 'Battery B'} (${Math.round(bms.packBSoc)}% SoC) into ${booking.reservedDockId}`
            : `Extracting depleted pack · Reading Old SoC (${Math.round(
                m === 'SWAP_B' ? bms.packBSoc : bms.packASoc
              )}%)`,
      },
      {
        title:
          m === 'UNINSTALL_B_ONLY'
            ? 'Docking & Safety Lock Check'
            : 'Installing & Locking Charged Pack',
        detail:
          m === 'UNINSTALL_B_ONLY'
            ? `Battery B secured in ${booking.reservedDockId} · Reverting BMS to Single-Battery Mode`
            : `Locking charged pack (${booking.station.batterySocPercent}% SoC · ${booking.station.batteryVoltageV}V)`,
      },
      {
        title: 'Pre-Exit Differential Billing & Exit Gate',
        detail: 'Deducting exact wallet charge, pushing Digital Receipt to IVI & Mobile App, opening exit gate...',
      },
    ];
  }, [booking, bms]);

  return (
    <div
      className={`w-full h-full rounded-2xl border p-2.5 flex flex-col gap-2 min-h-0 overflow-hidden ${surfaceCard}`}
    >
      {/* ==================== TOP HEADER BAR: TABS / BACK + WALLET + MODE ==================== */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-black/15 dark:border-white/15 shrink-0 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {stage !== 'hub' ? (
            <button
              type="button"
              onClick={() => {
                if (stage === 'stations' && (flowMode === 'UNINSTALL_B_ONLY' || flowMode === 'UNINSTALL_B_COMBINED')) {
                  setStage('uninstall_config');
                } else {
                  resetToHub();
                }
              }}
              className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-gauge font-bold flex items-center gap-1 shrink-0 ${insetCard}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" />
              <span>Back</span>
            </button>
          ) : (
            <img
              src="/assets/aistudio/image_1c0084df.png"
              alt="Swap Hub"
              className="w-7 h-7 rounded-full object-cover shrink-0"
            />
          )}

          {stage === 'hub' ? (
            <div
              className={`flex items-center gap-1 p-0.5 rounded-xl border ${
                isLight ? 'bg-[#eae9e3] border-black' : 'bg-[#080d17] border-white/60'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTab('swap')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  activeTab === 'swap'
                    ? 'bg-emerald-600 text-white'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('range_ext')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-gauge font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  activeTab === 'range_ext'
                    ? 'bg-sky-600 text-white'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Range Extension</span>
              </button>
            </div>
          ) : (
            <div className="min-w-0">
              <div className="font-gauge text-xs font-bold truncate">
                {stage === 'uninstall_config'
                  ? 'Uninstall Battery B'
                  : stage === 'receipt'
                  ? 'Digital Receipt · Exit Gate Open'
                  : MODE_TITLES[flowMode]}
              </div>
              <div className="text-[10px] font-mono-telemetry opacity-70 truncate">
                {vehicleId} · {bms.batteryBInstalled ? 'Dual-Battery Mode' : 'Single-Battery Mode'}
              </div>
            </div>
          )}
        </div>

        {/* Right Header Info: Live Wallet + Quick Preview Wallet Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono-telemetry opacity-75 hidden md:inline">
            {bms.batteryBInstalled ? 'Dual-Battery' : 'Single-Battery'}
          </span>
          <div
            className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 text-xs font-mono-telemetry font-bold tabular-nums ${insetCard}`}
          >
            <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>₹{walletBalanceInr}</span>
          </div>
          {stage === 'hub' && (
            <button
              type="button"
              onClick={() =>
                telemetryService.setWalletBalance(walletBalanceInr < 250 ? 850 : 120)
              }
              title="Toggle low/sufficient wallet balance to test Wallet Gate"
              className={`min-h-[32px] px-2 py-1 rounded-lg border text-[10px] font-gauge font-bold whitespace-nowrap ${insetCard}`}
            >
              {walletBalanceInr < 250 ? '+₹730 Sim' : 'Test Low ₹'}
            </button>
          )}
        </div>
      </div>

      {/* ==================== STAGE 1: MAIN HUB (SWAP TAB & RANGE EXTENSION TAB) ==================== */}
      {stage === 'hub' && activeTab === 'swap' && (
        <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0 overflow-y-auto pr-0.5">
          {/* Primary Battery A Card */}
          <div className={`col-span-12 sm:col-span-6 rounded-2xl border p-3 flex flex-col justify-between gap-2 ${insetCard}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <BatteryCharging className="w-4 h-4 text-emerald-500" />
                  <span className="font-gauge text-xs font-bold">PRIMARY BATTERY A</span>
                </div>
                <span className="text-[10px] font-mono-telemetry opacity-75">{bms.batteryAId}</span>
              </div>

              <div className="flex items-baseline justify-between mt-2">
                <span className="font-gauge text-4xl font-bold tabular-nums text-emerald-500 leading-none">
                  {Math.round(bms.packASoc)}%
                </span>
                <span className="text-[11px] font-mono-telemetry opacity-80 tabular-nums">
                  {bms.packVoltage.toFixed(1)}V · {bms.packATempC}°C · SoH {bms.packASoh.toFixed(0)}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-300 dark:bg-slate-800 mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, bms.packASoc))}%` }}
                />
              </div>

              <p className="text-[11px] opacity-75 mt-2">
                Automated drive-in bay swap billed strictly on differential charge (New SoC % − Old SoC %).
              </p>
            </div>

            <button
              type="button"
              onClick={() => initiateBundledFlow('SWAP_A')}
              className="min-h-[44px] w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <Zap className="w-4 h-4" />
              <span>Find Swap Station</span>
            </button>
          </div>

          {/* Add-On Battery B Card (Dynamic: Installed Controls vs Range Extension CTA) */}
          <div className={`col-span-12 sm:col-span-6 rounded-2xl border p-3 flex flex-col justify-between gap-2 ${insetCard}`}>
            {bms.batteryBInstalled ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Battery className="w-4 h-4 text-cyan-500" />
                      <span className="font-gauge text-xs font-bold">ADD-ON BATTERY B</span>
                    </div>
                    <span className="text-[10px] font-mono-telemetry opacity-75">
                      {bms.batteryBId || batteryBSubscription.batteryId}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-gauge text-4xl font-bold tabular-nums text-cyan-500 leading-none">
                      {Math.round(bms.packBSoc)}%
                    </span>
                    <span className="text-[11px] font-mono-telemetry opacity-80 tabular-nums">
                      Used {batteryBSubscription.daysUsed}/{batteryBSubscription.bookedDays}d · Due{' '}
                      {batteryBSubscription.returnDueDateIso || 'Soon'}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-slate-300 dark:bg-slate-800 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-cyan-500 rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, bms.packBSoc))}%` }}
                    />
                  </div>

                  <p className="text-[11px] opacity-75 mt-2">
                    Dual-Battery Mode active. Swap Battery B for a fresh pack or uninstall anytime within your 1–5 day window.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => initiateBundledFlow('SWAP_B')}
                    className="min-h-[44px] py-2 px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Swap Battery B</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage('uninstall_config')}
                    className="min-h-[44px] py-2 px-2.5 rounded-xl bg-rose-600/15 border border-rose-500 text-rose-600 dark:text-rose-300 hover:bg-rose-600/25 font-gauge text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Uninstall Battery B</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Battery className="w-4 h-4 opacity-60" />
                      <span className="font-gauge text-xs font-bold">ADD-ON BATTERY B</span>
                    </div>
                    <span className="text-[10px] font-mono-telemetry opacity-70">Not Installed</span>
                  </div>

                  <div className="mt-3 text-sm font-bold">Single-Battery Mode Active</div>
                  <p className="text-xs opacity-75 mt-1 leading-relaxed">
                    Add a standalone Battery B pack on demand for 1–5 days (₹{RANGE_EXTENSION_FEE_INR})
                    to nearly double your driving range without touching Primary Battery A.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('range_ext')}
                  className="min-h-[44px] w-full py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Range Extension (1–5 Days)</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== STAGE 1B: RANGE EXTENSION TAB ==================== */}
      {stage === 'hub' && activeTab === 'range_ext' && (
        <div className="flex-1 flex flex-col justify-between gap-2 min-h-0 overflow-y-auto pr-0.5">
          {bms.batteryBInstalled ? (
            <div className={`flex-1 rounded-2xl border p-4 flex flex-col justify-between gap-3 ${insetCard}`}>
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-gauge text-sm font-bold text-cyan-500">
                    RANGE EXTENSION ACTIVE · BATTERY B INSTALLED
                  </span>
                  <span className="text-xs font-mono-telemetry opacity-80">
                    {bms.batteryBId || batteryBSubscription.batteryId}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 mt-3">
                  <div className={`p-2.5 rounded-xl border ${surfaceCard}`}>
                    <div className="text-[10px] opacity-70">Current SoC</div>
                    <div className="font-gauge text-2xl font-bold tabular-nums text-cyan-500">
                      {Math.round(bms.packBSoc)}%
                    </div>
                  </div>
                  <div className={`p-2.5 rounded-xl border ${surfaceCard}`}>
                    <div className="text-[10px] opacity-70">Installed On</div>
                    <div className="font-mono-telemetry text-xs font-bold mt-1">
                      {batteryBSubscription.installedDateIso || 'Today'}
                    </div>
                  </div>
                  <div className={`p-2.5 rounded-xl border ${surfaceCard}`}>
                    <div className="text-[10px] opacity-70">Return Due</div>
                    <div className="font-mono-telemetry text-xs font-bold mt-1">
                      {batteryBSubscription.returnDueDateIso || 'In 3 Days'}
                    </div>
                  </div>
                </div>
                <p className="text-xs opacity-75 mt-2.5">
                  You can swap Battery B for a fully charged pack or uninstall it on demand (₹0 uninstall fee) to revert to Single-Battery Mode.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => initiateBundledFlow('SWAP_B')}
                  className="min-h-[44px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Swap Battery B</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('uninstall_config')}
                  className="min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Uninstall Battery B</span>
                </button>
              </div>
            </div>
          ) : (
            <div className={`flex-1 rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${insetCard}`}>
              <div className="grid grid-cols-12 gap-3">
                {/* Left: Duration Picker (1–5 Days) */}
                <div className="col-span-12 sm:col-span-6 space-y-2">
                  <div className="text-xs font-gauge font-bold">
                    1. SELECT EXTENSION DURATION (1–5 DAYS)
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((d) => (
                      <button
                        type="button"
                        key={d}
                        onClick={() => setRangeExtDays(d)}
                        className={`min-h-[42px] rounded-xl border font-gauge text-sm font-bold transition-colors ${
                          rangeExtDays === d
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : surfaceCard
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] font-mono-telemetry opacity-80">
                    Flat Fee: <strong>₹{RANGE_EXTENSION_FEE_INR}</strong> · Return Due:{' '}
                    <strong>{addDaysFormatted(rangeExtDays)}</strong>
                  </div>
                </div>

                {/* Right: Service Mode (Independent by Default + Optional Toggle) */}
                <div className="col-span-12 sm:col-span-6 space-y-2">
                  <div className="text-xs font-gauge font-bold">2. SERVICE MODE</div>
                  <div className={`p-2.5 rounded-xl border text-xs ${surfaceCard}`}>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      Range Extension Only (Default)
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5">
                      Installs Add-On Battery B without touching Primary Battery A.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAlsoSwapPrimaryA((v) => !v)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                      alsoSwapPrimaryA
                        ? 'bg-emerald-600/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : surfaceCard
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">+ Also Swap Primary Battery A</div>
                      <div className="text-[10px] opacity-75">
                        Combine Battery A differential swap + Battery B install in one visit
                      </div>
                    </div>
                    <span
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        alsoSwapPrimaryA ? 'bg-emerald-600 justify-end' : 'bg-slate-400/50 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  initiateBundledFlow(alsoSwapPrimaryA ? 'RANGE_EXT_COMBINED' : 'RANGE_EXT_ONLY')
                }
                className="min-h-[44px] w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <Zap className="w-4 h-4" />
                <span>
                  {alsoSwapPrimaryA
                    ? 'Find Dual-Bolt Station (Battery B + Swap A)'
                    : 'Find Range Extension Station (Battery B Only)'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== STAGE 2: ON-DEMAND UNINSTALL BATTERY B CONFIG ==================== */}
      {stage === 'uninstall_config' && (
        <div className="flex-1 flex flex-col justify-between gap-2.5 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-4 gap-2 shrink-0">
            {[
              { label: 'Battery B ID', val: bms.batteryBId || batteryBSubscription.batteryId || 'ISH-BATB-402' },
              { label: 'Current SoC', val: `${Math.round(bms.packBSoc)}%` },
              { label: 'Installed Date', val: batteryBSubscription.installedDateIso || 'Today' },
              { label: 'Days Used', val: `${batteryBSubscription.daysUsed} / ${batteryBSubscription.bookedDays}d` },
            ].map((item) => (
              <div key={item.label} className={`p-2.5 rounded-xl border ${insetCard}`}>
                <div className="text-[10px] opacity-70">{item.label}</div>
                <div className="font-mono-telemetry text-xs font-bold tabular-nums mt-0.5 truncate">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 min-h-0">
            <button
              type="button"
              onClick={() => initiateBundledFlow('UNINSTALL_B_ONLY')}
              className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-colors hover:border-emerald-500 ${insetCard}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-gauge text-xs font-bold">Uninstall Battery B Only</span>
                  <span className="font-mono-telemetry text-xs font-bold text-emerald-500">₹0 Fee</span>
                </div>
                <p className="text-[11px] opacity-75 mt-1.5">
                  Bypasses wallet top-up check. Reserves 1 empty storage dock, removes Battery B, and reverts cockpit to Single-Battery Mode.
                </p>
              </div>
              <span className="min-h-[38px] w-full py-2 rounded-xl bg-emerald-600 text-white font-gauge text-xs font-bold flex items-center justify-center">
                Select Uninstall Only (₹0)
              </span>
            </button>

            <button
              type="button"
              onClick={() => initiateBundledFlow('UNINSTALL_B_COMBINED')}
              className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-colors hover:border-sky-500 ${insetCard}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-gauge text-xs font-bold">Swap Battery A + Uninstall B</span>
                  <span className="font-mono-telemetry text-xs font-bold text-sky-500">Diff. Billing</span>
                </div>
                <p className="text-[11px] opacity-75 mt-1.5">
                  Runs standard wallet balance check for Primary Battery A differential swap while docking Battery B in the same bay visit.
                </p>
              </div>
              <span className="min-h-[38px] w-full py-2 rounded-xl bg-sky-600 text-white font-gauge text-xs font-bold flex items-center justify-center">
                Select Combined Visit
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 3A: BUNDLED CLOUD SAAS VERIFICATION ==================== */}
      {stage === 'checking' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 p-4">
          <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
          <div className="font-gauge text-sm font-bold">
            Verifying Wallet Balance &amp; Fetching Nearby Stations...
          </div>
          <div className="text-[11px] font-mono-telemetry opacity-75">
            Bundled SaaS Request · Vehicle: {vehicleId} · GPS: {gpsCoordsLabel} · SoC:{' '}
            {Math.round(bms.soc)}%
          </div>
        </div>
      )}

      {/* ==================== STAGE 3B: WALLET BALANCE GATE (INSUFFICIENT BALANCE) ==================== */}
      {stage === 'low_balance' && (
        <div className={`flex-1 rounded-2xl border p-4 flex flex-col items-center justify-center text-center gap-2.5 ${insetCard}`}>
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500 text-amber-500 flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="font-gauge text-base font-bold text-amber-600 dark:text-amber-400">
            Low Balance — Top Up on Mobile App to Continue
          </div>
          <div className="text-xs font-mono-telemetry tabular-nums opacity-85">
            Current Wallet: <strong>₹{walletBalanceInr}</strong> · Minimum Required:{' '}
            <strong>₹{requiredWallet}</strong>
          </div>
          <div className="flex items-center gap-2 text-[11px] opacity-80">
            <Smartphone className="w-4 h-4 text-sky-500 animate-pulse" />
            <span>
              Live-syncing with Ishmin Mobile App (PayU webhook) — auto-advances immediately upon top-up.
            </span>
          </div>

          <div className="flex items-center gap-2.5 mt-2 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => telemetryService.topUpWallet(1000)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Simulate Mobile PayU Top-Up (+₹1,000)</span>
            </button>
            <button
              type="button"
              onClick={onAbortToHome}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600/15 border border-rose-500 text-rose-600 dark:text-rose-300 hover:bg-rose-600/25 font-gauge text-xs font-bold flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>Cancel &amp; Return Home</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 4: STATION DISCOVERY (INTERACTIVE MAP + LIST + FALLBACK) ==================== */}
      {stage === 'stations' && (
        <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0 overflow-hidden">
          {/* Left: Interactive Station Vector Map */}
          <div
            className={`col-span-5 rounded-2xl border relative overflow-hidden flex flex-col justify-between p-2 ${
              isLight ? 'bg-[#e3ece7] border-black' : 'bg-[#06111c] border-white/70'
            }`}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
              {/* Road Grid */}
              <path
                d="M 0 35 L 100 35 M 0 65 L 100 65 M 30 0 L 30 100 M 65 0 L 65 100"
                stroke={isLight ? 'rgba(15,23,42,0.14)' : 'rgba(148,163,184,0.16)'}
                strokeWidth="1.2"
              />
              <circle
                cx="50"
                cy="50"
                r="26"
                fill="none"
                stroke={isLight ? 'rgba(2,132,199,0.22)' : 'rgba(56,189,248,0.2)'}
                strokeDasharray="2 2"
                strokeWidth="0.7"
              />
              {selectedStation && (
                <line
                  x1="50"
                  y1="50"
                  x2={selectedStation.mapX}
                  y2={selectedStation.mapY}
                  stroke="#10b981"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                />
              )}
              {/* Current EV GPS Pin */}
              <circle cx="50" cy="50" r="3.6" fill="#0284c7" stroke="#ffffff" strokeWidth="1.2" />
            </svg>

            {/* Interactive Station Map Pins */}
            {stations.map((stn) => {
              const avail = checkStationAvailability(stn, flowMode).available;
              const isSelected = selectedStation?.id === stn.id;
              return (
                <button
                  type="button"
                  key={stn.id}
                  onClick={() => handleSelectStation(stn)}
                  style={{ left: `${stn.mapX}%`, top: `${stn.mapY}%` }}
                  title={`${stn.name} (${stn.distanceKm} km)`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 min-w-[34px] h-[34px] px-1.5 rounded-full border-2 flex items-center justify-center text-[10px] font-gauge font-bold shadow-md transition-transform ${
                    isSelected ? 'scale-115 ring-2 ring-amber-400' : 'hover:scale-105'
                  } ${
                    !avail
                      ? 'bg-rose-600 border-white text-white'
                      : stn.supportsRangeExtension &&
                        (flowMode === 'RANGE_EXT_ONLY' || flowMode === 'RANGE_EXT_COMBINED')
                      ? 'bg-sky-600 border-white text-white'
                      : 'bg-emerald-600 border-white text-white'
                  }`}
                >
                  {stn.supportsRangeExtension &&
                  (flowMode === 'RANGE_EXT_ONLY' || flowMode === 'RANGE_EXT_COMBINED')
                    ? '⚡⚡'
                    : flowMode === 'UNINSTALL_B_ONLY' || flowMode === 'UNINSTALL_B_COMBINED'
                    ? `D${stn.emptyStorageDocks}`
                    : `⚡${stn.availableBatteryA}`}
                </button>
              );
            })}

            <div className="relative z-10 flex items-center justify-between text-[10px] font-mono-telemetry px-1.5 py-0.5 rounded-lg bg-black/55 text-white">
              <span>
                {flowMode === 'RANGE_EXT_ONLY' || flowMode === 'RANGE_EXT_COMBINED'
                  ? '⚡⚡ Range Ext. Ready'
                  : flowMode === 'UNINSTALL_B_ONLY' || flowMode === 'UNINSTALL_B_COMBINED'
                  ? 'D# Empty Docks'
                  : '⚡ Charged Packs'}
              </span>
              <span>GPS Live</span>
            </div>

            <div className="relative z-10 text-[10px] font-mono-telemetry px-1.5 py-0.5 rounded-lg bg-black/55 text-white truncate">
              {selectedStation ? selectedStation.name : 'Tap any pin or station row'}
            </div>
          </div>

          {/* Right: Station List OR Zero-Pack / Full-Dock Fallback Alert */}
          <div className="col-span-7 flex flex-col gap-2 min-h-0 overflow-hidden">
            {stationFallbackError && selectedStation ? (
              <div className="flex-1 rounded-2xl border border-rose-500 bg-rose-500/10 p-4 flex flex-col items-center justify-center text-center gap-2.5">
                <AlertTriangle className="w-8 h-8 text-rose-500" />
                <div className="font-gauge text-sm font-bold text-rose-600 dark:text-rose-400">
                  {selectedStation.name}
                </div>
                <p className="text-xs font-semibold max-w-sm">{stationFallbackError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStation(null);
                    setStationFallbackError('');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold"
                >
                  Back to Station List
                </button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
                  {stations.map((stn) => {
                    const avail = checkStationAvailability(stn, flowMode).available;
                    const isSelected = selectedStation?.id === stn.id;
                    return (
                      <button
                        type="button"
                        key={stn.id}
                        onClick={() => handleSelectStation(stn)}
                        className={`w-full min-h-[58px] p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                          isSelected
                            ? isLight
                              ? 'bg-emerald-600/15 border-emerald-600 text-slate-950'
                              : 'bg-emerald-600/20 border-emerald-400 text-white'
                            : insetCard
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate flex items-center gap-1.5">
                            <span className="truncate">{stn.name}</span>
                            {stn.supportsRangeExtension && (
                              <span className="text-[10px] font-mono-telemetry text-sky-500 shrink-0">
                                ⚡⚡
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono-telemetry opacity-80 tabular-nums mt-0.5 truncate">
                            {stn.id} · {stn.distanceKm} km · {stn.travelTimeMin} min ·{' '}
                            {stn.batterySocPercent > 0
                              ? `${stn.batteryVoltageV}V / ${stn.batterySocPercent}%`
                              : '0% Charged'}
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono-telemetry text-[10px] tabular-nums">
                          <div className={avail ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                            {flowMode === 'UNINSTALL_B_ONLY'
                              ? `${stn.emptyStorageDocks} Empty Docks`
                              : flowMode === 'UNINSTALL_B_COMBINED'
                              ? `A:${stn.availableBatteryA} · D:${stn.emptyStorageDocks}`
                              : flowMode === 'RANGE_EXT_ONLY' || flowMode === 'SWAP_B'
                              ? `${stn.availableBatteryB} Pack B`
                              : flowMode === 'RANGE_EXT_COMBINED'
                              ? `A:${stn.availableBatteryA} · B:${stn.availableBatteryB}`
                              : `${stn.availableBatteryA} Charged`}
                          </div>
                          <div className="opacity-70">ETA {stn.travelTimeMin}m</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Book CTA Bar */}
                {selectedStation && !stationFallbackError && (
                  <div className={`p-2 rounded-xl border flex items-center justify-between gap-2 shrink-0 ${insetCard}`}>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{selectedStation.name}</div>
                      <div className="text-[10px] font-mono-telemetry opacity-75 tabular-nums">
                        Booking Hold: {selectedStation.travelTimeMin}m travel + 15m ={' '}
                        {selectedStation.travelTimeMin + 15} mins
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmBooking}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      {flowMode === 'UNINSTALL_B_ONLY'
                        ? 'Book 1 Empty Dock'
                        : flowMode === 'RANGE_EXT_COMBINED'
                        ? 'Book Pack A + Pack B'
                        : flowMode === 'UNINSTALL_B_COMBINED'
                        ? 'Book Pack A + Dock'
                        : 'Book 1 Battery'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== STAGE 5: BOOKING NAVIGATION + 3-MIN WARNING + LOCAL GATE TOKEN ==================== */}
      {stage === 'navigation' && booking && (
        <div className="flex-1 flex flex-col justify-between gap-2 min-h-0 overflow-hidden">
          {/* 3-Minute Amber Alert Banner */}
          {booking.threeMinWarningTriggered && (
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500 text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs font-gauge font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>3 minutes remaining before your booking expires.</span>
              </div>
              <span className="font-mono-telemetry text-xs font-bold tabular-nums shrink-0">
                {formatCountdownMmSs(booking.remainingSec)}
              </span>
            </div>
          )}

          <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0">
            {/* Turn-by-Turn Navigation Card */}
            <div className="col-span-7 rounded-2xl overflow-hidden border border-emerald-600/60 bg-[#0b4f3a] text-white flex flex-col justify-between p-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/25 border border-emerald-300/40 flex items-center justify-center shrink-0">
                  <CornerUpRight className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-telemetry text-emerald-200 uppercase">
                    Turn-by-Turn Navigation · IVI &amp; Mobile Synced
                  </div>
                  <div className="font-gauge text-base font-bold truncate">
                    {booking.station.nextTurnHint}
                  </div>
                  <div className="text-xs text-emerald-100 truncate">
                    Destination: {booking.station.name} ({booking.station.distanceKm} km ·{' '}
                    {booking.station.travelTimeMin} min)
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] font-mono-telemetry">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-300" />
                  Local Gate Token: <strong>{booking.bookingId}</strong>
                </span>
                <span>
                  {booking.reservedBatteryAId || booking.reservedBatteryBId || booking.reservedDockId}
                </span>
              </div>
            </div>

            {/* Countdown Timer & Pre-Auth Card */}
            <div className={`col-span-5 rounded-2xl border p-3 flex flex-col justify-between ${insetCard}`}>
              <div>
                <div className="flex items-center justify-between text-[11px] opacity-75">
                  <span className="flex items-center gap-1 font-gauge font-bold">
                    <Clock className="w-3.5 h-3.5 text-sky-500" />
                    BOOKING EXPIRY
                  </span>
                  <span className="font-mono-telemetry">ETA + 15m</span>
                </div>
                <div
                  className={`font-gauge text-4xl font-bold tabular-nums mt-1 leading-none ${
                    booking.remainingSec <= 180 ? 'text-amber-500' : 'text-emerald-500'
                  }`}
                >
                  {formatCountdownMmSs(booking.remainingSec)}
                </div>
              </div>

              <div className="text-[10px] font-mono-telemetry opacity-80 space-y-0.5 mt-2">
                <div>Vehicle: {booking.vehicleId}</div>
                {booking.reservedBatteryAId && <div>Reserved A: {booking.reservedBatteryAId}</div>}
                {booking.reservedBatteryBId && <div>Reserved B: {booking.reservedBatteryBId}</div>}
                {booking.reservedDockId && <div>Reserved Dock: {booking.reservedDockId}</div>}
              </div>
            </div>
          </div>

          {/* Driver & Test Controls */}
          <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSimulateThreeMinWarning}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-gauge font-bold ${insetCard}`}
              >
                Test 03:00 Warning
              </button>
              <button
                type="button"
                onClick={handleSimulateExpiry}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-gauge font-bold ${insetCard}`}
              >
                Test Expiry
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStage('bay')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Navigation className="w-4 h-4" />
              <span>Arrive at Station Entrance</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 5B: BOOKING EXPIRED (00:00) ==================== */}
      {stage === 'expired' && (
        <div className={`flex-1 rounded-2xl border p-5 flex flex-col items-center justify-center text-center gap-2.5 ${insetCard}`}>
          <AlertTriangle className="w-9 h-9 text-rose-500" />
          <div className="font-gauge text-base font-bold text-rose-500">
            Booking Expired (00:00)
          </div>
          <p className="text-xs opacity-80 max-w-md">
            Your reservation expired and the station has released the reserved battery / dock back into available inventory. Please restart the booking flow.
          </p>
          <button
            type="button"
            onClick={resetToHub}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-gauge text-xs font-bold mt-1"
          >
            Restart Booking Flow
          </button>
        </div>
      )}

      {/* ==================== STAGE 6: AUTOMATED BAY EXECUTION (DRIVER STAYS SEATED) ==================== */}
      {stage === 'bay' && booking && (
        <div className={`flex-1 rounded-2xl border p-3.5 flex flex-col justify-between gap-2 min-h-0 ${insetCard}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <span className="font-gauge text-xs font-bold">
                AUTOMATED SWAP BAY · PLEASE STAY SEATED
              </span>
            </div>
            <span className="text-[11px] font-mono-telemetry text-emerald-500 font-bold">
              {booking.station.name}
            </span>
          </div>

          <div className="space-y-1.5 my-auto">
            {baySteps.map((step, idx) => {
              const done = idx < bayStepIndex;
              const current = idx === bayStepIndex;
              return (
                <div
                  key={step.title}
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                    current
                      ? 'bg-emerald-600/15 border-emerald-500'
                      : done
                      ? surfaceCard
                      : 'opacity-50 ' + surfaceCard
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{step.title}</div>
                    <div className="text-[11px] opacity-75 truncate">{step.detail}</div>
                  </div>
                  <div className="shrink-0">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : current ? (
                      <RefreshCw className="w-4 h-4 text-emerald-500 animate-spin" />
                    ) : (
                      <Clock className="w-4 h-4 opacity-50" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== STAGE 7: PRE-EXIT DIGITAL RECEIPT & EXIT GATE ==================== */}
      {stage === 'receipt' && receipt && (
        <div className={`flex-1 rounded-2xl border p-3 flex flex-col justify-between gap-2 min-h-0 overflow-y-auto ${insetCard}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-emerald-500 shrink-0" />
              <div>
                <div className="font-gauge text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  EXIT GATE OPEN · DIGITAL RECEIPT PUSHED TO IVI &amp; MOBILE APP
                </div>
                <div className="text-[10px] font-mono-telemetry opacity-75">
                  {receipt.transactionId} · {receipt.stationName} · {receipt.timestamp}
                </div>
              </div>
            </div>
            <span className="font-mono-telemetry text-xs font-bold tabular-nums">
              Balance: ₹{receipt.updatedWalletBalanceInr}
            </span>
          </div>

          <div className="grid grid-cols-12 gap-2.5 my-auto">
            {/* Itemized Charges */}
            <div className={`col-span-7 rounded-xl border p-2.5 space-y-1.5 ${surfaceCard}`}>
              {receipt.lineItems.map((item) => (
                <div key={item.label} className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{item.label}</div>
                    <div className="text-[10px] font-mono-telemetry opacity-75 truncate">
                      {item.detail}
                    </div>
                  </div>
                  <span className="font-mono-telemetry font-bold tabular-nums shrink-0">
                    ₹{item.amountInr}
                  </span>
                </div>
              ))}

              <div className="pt-1.5 border-t border-black/15 dark:border-white/15 flex items-center justify-between text-xs font-bold">
                <span>Total Deducted</span>
                <span className="font-mono-telemetry text-base text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ₹{receipt.totalDeductedInr}
                </span>
              </div>
            </div>

            {/* Battery IDs & Post-Exit Mode Summary */}
            <div className={`col-span-5 rounded-xl border p-2.5 text-[11px] font-mono-telemetry space-y-1 ${surfaceCard}`}>
              {receipt.oldBatteryAId && receipt.newBatteryAId && (
                <div>
                  Pack A: <strong>{receipt.oldBatteryAId}</strong> →{' '}
                  <strong className="text-emerald-500">{receipt.newBatteryAId}</strong>
                </div>
              )}
              {receipt.newBatteryBId && (
                <div>
                  Pack B: <strong className="text-cyan-500">{receipt.newBatteryBId}</strong> (
                  {receipt.newSocB}% SoC)
                </div>
              )}
              {receipt.returnDueDate && (
                <div>
                  Return Due: <strong>{receipt.returnDueDate}</strong>
                </div>
              )}
              {receipt.finalSocB !== undefined && (
                <div>
                  Docked B: <strong>{receipt.oldBatteryBId}</strong> ({receipt.finalSocB}% ·{' '}
                  {receipt.daysUsedB}d used)
                </div>
              )}
              <div className="pt-1 font-gauge font-bold text-sky-500">
                Active Mode: {bms.batteryBInstalled ? 'Dual-Battery Mode' : 'Single-Battery Mode'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={resetToHub}
            className="min-h-[42px] w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-gauge text-xs font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <MapPin className="w-4 h-4" />
            <span>Exit Bay &amp; Done</span>
          </button>
        </div>
      )}
    </div>
  );
};
