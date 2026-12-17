/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Hardware Bring-Up Specification & Vendor Handover Engine
 * Reference: RFQ-IMPL-AUTO-2026-004-R2 (Section 2, 3, 4, 5, 6, 7 & Appendix)
 * Supports both Silver-Ice Light Theme and Obsidian Cyber Dark Theme
 */

import React, { useState, useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  BRING_UP_PHASES,
  HARDWARE_TEST_POINTS,
  CONNECTOR_PINOUTS,
  generateHardwareBringUpMarkdown,
  generateHardwareBringUpHtml
} from '../../data/hardwareBringUpDocData';
import {
  CIRCUIT_COMPONENTS,
  PCB_6LAYER_STACKUP,
  generateKiCadNetlist,
  generateBomCsv,
  generatePickAndPlaceCsv,
  generateAltiumNetlist
} from '../../data/circuitNetlist';
import { downloadHardwarePdf, STATIC_PDF_URL, PDF_FILENAME } from '../../utils/generateHardwarePdf';
import {
  Download,
  Printer,
  FileText,
  FileCode,
  Table,
  CheckCircle2,
  Circle,
  AlertTriangle,
  ArrowLeft,
  Cpu,
  Layers,
  Zap,
  ShieldCheck,
  Search,
  ExternalLink,
  ChevronRight,
  ListChecks,
  Sliders,
  Copy,
  Check,
  Package,
  Activity
} from 'lucide-react';

interface HardwareVendorBringUpDocProps {
  onBack: () => void;
  onNavigateToCircuit?: () => void;
  onNavigateToHardwareLayout?: () => void;
}

export const HardwareVendorBringUpDoc: React.FC<HardwareVendorBringUpDocProps> = ({
  onBack,
  onNavigateToCircuit,
  onNavigateToHardwareLayout
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  // Section Navigation
  const [activeSection, setActiveSection] = useState<
    'overview' | 'architecture' | 'stackup' | 'pinouts' | 'testpoints' | 'checklist' | 'bom' | 'signoff'
  >('overview');

  // Interactive Checklist State: map of "phaseId_stepNumber" -> boolean
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('ishmin_bringup_checked_steps');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Toggle checklist step
  const toggleStep = (stepKey: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [stepKey]: !prev[stepKey] };
      try {
        localStorage.setItem('ishmin_bringup_checked_steps', JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  // Calculate checklist progress
  const totalSteps = useMemo(() => {
    return BRING_UP_PHASES.reduce((acc, phase) => acc + phase.steps.length, 0);
  }, []);

  const completedStepsCount = useMemo(() => {
    return Object.values(checkedSteps).filter(Boolean).length;
  }, [checkedSteps]);

  const progressPercent = Math.round((completedStepsCount / totalSteps) * 100);

  // Download Trigger Helper
  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download entire bundle
  const handleDownloadFullBundle = () => {
    // 1. Download official Hardware Engineering PDF
    downloadHardwarePdf();

    // 2. Download Markdown Spec
    setTimeout(() => {
      triggerDownload(
        generateHardwareBringUpMarkdown(),
        'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Specification.md',
        'text/markdown;charset=utf-8'
      );
    }, 400);

    // 3. Download HTML package
    setTimeout(() => {
      triggerDownload(
        generateHardwareBringUpHtml(),
        'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Package.html',
        'text/html;charset=utf-8'
      );
    }, 800);

    // 4. Download BOM
    setTimeout(() => {
      triggerDownload(generateBomCsv(), 'Ishmin_Cockpit_Automotive_BOM.csv', 'text/csv;charset=utf-8');
    }, 1200);

    // 5. Download KiCad Netlist
    setTimeout(() => {
      triggerDownload(generateKiCadNetlist(), 'Ishmin_Cockpit_3in1_Schematic.net', 'text/plain;charset=utf-8');
    }, 1600);
  };

  const handleCopyClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(label);
    setTimeout(() => setCopyFeedback(null), 2000);
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none font-sans ${
        isLight ? 'bg-[#f4f7fb] text-slate-800' : 'bg-[#070b14] text-white'
      }`}
    >
      {/* ================= TOP CONTROL BAR ================= */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
          isLight
            ? 'bg-white/95 border-slate-200/80 shadow-xs'
            : 'bg-[#0b101d] border-slate-800/80'
        }`}
      >
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-gauge font-bold transition-all ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700 shadow-xs'
                : 'bg-[#121929] hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-500" />
            <span>BACK</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span
                className={`font-gauge font-bold text-sm tracking-wide ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                HARDWARE BRING-UP SPECIFICATION & VENDOR HANDOVER PACKAGE
              </span>
              <span
                className={`text-[10px] font-mono-telemetry px-2 py-0.5 rounded-md font-semibold border ${
                  isLight
                    ? 'bg-sky-100 text-sky-800 border-sky-300'
                    : 'bg-cyan-950/70 text-cyan-400 border-cyan-800/40'
                }`}
              >
                DOC: IM-EV-HBR-2026-004-R2 (REV 2.5)
              </span>
            </div>
            <span
              className={`text-[11px] block font-mono-telemetry ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              AEC-Q100 · 6-LAYER PCB · ISO 7637-2 · 9-PHASE BRING-UP PROCEDURE · HARNESS PINOUTS & BOM
            </span>
          </div>
        </div>

        {/* Right: Quick Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Progress Indicator */}
          <div
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono-telemetry ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-[#0f1728] border-slate-800 text-slate-300'
            }`}
          >
            <span>CHECKLIST:</span>
            <div className="w-20 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="font-bold text-emerald-500">{progressPercent}%</span>
            <span className="text-[10px] text-slate-400">({completedStepsCount}/{totalSteps})</span>
          </div>

          {/* Primary Action: Download Hardware Engineering PDF */}
          <button
            onClick={() => downloadHardwarePdf()}
            className="px-3.5 py-1.5 rounded-xl text-xs font-gauge font-bold flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md transition-all cursor-pointer"
            title="Download Official 8-Page PDF: PCB Placement Map, Harness Pinouts, 6-Layer Stackup, Schematic Topology"
          >
            <Download className="w-3.5 h-3.5 text-white animate-bounce" />
            <span>DOWNLOAD HARDWARE PDF</span>
          </button>

          {/* Download Markdown (.md) */}
          <button
            onClick={() =>
              triggerDownload(
                generateHardwareBringUpMarkdown(),
                'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Specification.md',
                'text/markdown;charset=utf-8'
              )
            }
            className={`px-3 py-1.5 rounded-xl text-xs font-gauge font-bold flex items-center gap-1.5 border transition-all ${
              isLight
                ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300 shadow-xs'
                : 'bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border-cyan-700/50'
            }`}
            title="Download full specification in Markdown format (.md)"
          >
            <FileText className="w-3.5 h-3.5 text-sky-500" />
            <span>DOWNLOAD .MD</span>
          </button>

          {/* Print / Save as PDF */}
          <button
            onClick={() => window.print()}
            className={`px-3 py-1.5 rounded-xl text-xs font-gauge font-bold flex items-center gap-1.5 border transition-all ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 shadow-xs'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
            }`}
            title="Open browser print dialog to save as PDF or print hard copy"
          >
            <Printer className="w-3.5 h-3.5 text-amber-500" />
            <span>PRINT / PDF</span>
          </button>

          {/* Download Full Bundle */}
          <button
            onClick={handleDownloadFullBundle}
            className="px-3.5 py-1.5 rounded-xl text-xs font-gauge font-bold flex items-center gap-1.5 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white shadow-md transition-all"
            title="Download Complete Vendor Package: Markdown Spec, Standalone HTML, BOM CSV, KiCad Netlist"
          >
            <Download className="w-3.5 h-3.5" />
            <span>DOWNLOAD FULL PACKAGE</span>
          </button>
        </div>
      </div>

      {/* ================= SECONDARY NAVIGATION & SECTION TABS ================= */}
      <div
        className={`px-4 py-2 border-b flex items-center justify-between overflow-x-auto text-xs font-gauge shrink-0 ${
          isLight
            ? 'bg-slate-100/90 border-slate-200 text-slate-600'
            : 'bg-[#090e1a] border-slate-800 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-1">
          {[
            { id: 'overview', label: '1. EXECUTIVE & SOW', icon: FileText },
            { id: 'architecture', label: '2. 3-IN-1 TOPOLOGY', icon: Cpu },
            { id: 'stackup', label: '3. 6-LAYER PCB', icon: Layers },
            { id: 'pinouts', label: '4. HARNESS PINOUTS', icon: Zap },
            { id: 'testpoints', label: '5. TEST POINTS', icon: Activity },
            { id: 'checklist', label: '6. 9-PHASE BRING-UP', icon: ListChecks },
            { id: 'bom', label: '7. BOM & SOURCING', icon: Package },
            { id: 'signoff', label: '8. VENDOR SIGN-OFF', icon: ShieldCheck }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  isActive
                    ? isLight
                      ? 'bg-white text-sky-700 shadow-xs border border-slate-200'
                      : 'bg-cyan-600 text-white shadow-md'
                    : isLight
                    ? 'hover:text-slate-900 hover:bg-slate-200/60'
                    : 'hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? (isLight ? 'text-sky-600' : 'text-cyan-200') : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* CAD Cross-links */}
        <div className="flex items-center gap-2 shrink-0 ml-4">
          {onNavigateToHardwareLayout && (
            <button
              onClick={onNavigateToHardwareLayout}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-700 hover:text-slate-900'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              PHYSICAL LAYOUT VIEW
            </button>
          )}
          {onNavigateToCircuit && (
            <button
              onClick={onNavigateToCircuit}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-950/70 hover:bg-purple-900 border border-purple-500/40 text-purple-200 transition-colors"
            >
              CIRCUIT CAD & NETLISTS
            </button>
          )}
        </div>
      </div>

      {/* ================= MAIN SCROLLABLE DOCUMENT BODY ================= */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        {/* ================= TAB 1: EXECUTIVE & SOW ================= */}
        {activeSection === 'overview' && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Primary Download Callout Banner */}
            <div
              className={`p-5 rounded-2xl border transition-all ${
                isLight
                  ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 border-emerald-300 shadow-sm'
                  : 'bg-gradient-to-r from-emerald-950/40 via-teal-950/30 to-sky-950/30 border-emerald-500/40 shadow-xl'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono-telemetry bg-emerald-600 text-white">
                      OFFICIAL VENDOR HANDOVER
                    </span>
                    <span className="text-xs font-bold font-mono-telemetry text-emerald-700 dark:text-emerald-400">
                      COMPLETE 8-PAGE HARDWARE ENGINEERING PDF
                    </span>
                  </div>
                  <h4 className="text-base font-gauge font-bold text-slate-900 dark:text-white">
                    PCB Placement Map, Harness Pinouts, 6-Layer Stackup & Schematic Topology
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Comprehensive automotive specification package containing CAD placement diagrams, SMT pick & place matrix, TE Connectivity & Molex pinouts, 6-layer stackup & controlled impedance rules.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => downloadHardwarePdf()}
                    className="px-4 py-2.5 rounded-xl font-gauge text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-white animate-bounce" />
                    <span>DOWNLOAD PDF (295 KB)</span>
                  </button>

                  <a
                    href={STATIC_PDF_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-3 py-2.5 rounded-xl font-gauge text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                      isLight
                        ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                    <span>OPEN PDF</span>
                  </a>
                </div>
              </div>

              {/* 4 Core Pillars Pills */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4 pt-3 border-t border-emerald-200/60 dark:border-emerald-800/40 text-[11px] font-mono-telemetry">
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>1. PCB Placement Map</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>2. Harness Pinouts (J1/J2/J3)</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>3. 6-Layer PCB Stackup</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>4. Schematic Topology</span>
                </div>
              </div>
            </div>

            <div
              className={`p-6 rounded-2xl border transition-all ${
                isLight
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-[#0c1220] border-slate-800 shadow-xl'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
                <div>
                  <h3 className="text-base font-gauge font-bold tracking-wide">
                    SECTION 1: EXECUTIVE SUMMARY & STATEMENT OF WORK (SOW)
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-telemetry">
                    RFQ-IMPL-AUTO-2026-004-R2 · EMS/ODM BINDING SPECIFICATION
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md text-[10px] font-bold font-mono-telemetry bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/30">
                    AEC-Q100 GRADE 2 APPROVED
                  </span>
                </div>
              </div>

              <div className="prose dark:prose-invert max-w-none text-xs leading-relaxed space-y-3">
                <p>
                  This specification governs the manufacturing, component procurement, SMT assembly, automated optical inspection (AOI), X-ray BGA inspection, flash programming, and stage-by-stage factory bring-up for the <strong>Ishmin Motors 3-in-1 EV Cockpit Computer</strong> (Part No. <code>IM-EV-CP-2026-004-R2</code>).
                </p>
                <p>
                  The hardware platform achieves automotive compliance by strictly decoupling safety-critical systems (Instrument Cluster display, AIS-071 regulatory telltales, CAN bus telemetry, and independent piezoceramic safety chime) from high-level Android Infotainment services on a monolithic 6-layer high-Tg automotive PCB.
                </p>
              </div>

              {/* Key Architecture Metrics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div
                  className={`p-3.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                  }`}
                >
                  <span className="text-[10px] font-gauge font-bold text-slate-400 uppercase block">PRIMARY IVI SOC</span>
                  <span className="text-sm font-gauge font-bold text-sky-600 dark:text-sky-400 block mt-1">Unisoc UIS7862S</span>
                  <span className="text-[11px] text-slate-500">Octa-Core (2xA75 + 6xA55) · 4GB + 64GB</span>
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                  }`}
                >
                  <span className="text-[10px] font-gauge font-bold text-slate-400 uppercase block">MICRO-VCU & CAN</span>
                  <span className="text-sm font-gauge font-bold text-purple-600 dark:text-purple-400 block mt-1">ESP32-S3 Dual-Core</span>
                  <span className="text-[11px] text-slate-500">240 MHz · Isolated TJA1051 · &lt;5ms Latency</span>
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                  }`}
                >
                  <span className="text-[10px] font-gauge font-bold text-slate-400 uppercase block">SECONDARY CLUSTER</span>
                  <span className="text-sm font-gauge font-bold text-emerald-600 dark:text-emerald-400 block mt-1">HDMI 1.4b / LVDS</span>
                  <span className="text-[11px] text-slate-500">1920x720@60Hz · Boot Frame &lt; 4.5s</span>
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                  }`}
                >
                  <span className="text-[10px] font-gauge font-bold text-slate-400 uppercase block">SAFETY COMPLIANCE</span>
                  <span className="text-sm font-gauge font-bold text-amber-600 dark:text-amber-400 block mt-1">AIS-071 & ISO 7637-2</span>
                  <span className="text-[11px] text-slate-500">85dB Chime · Suppressed Load Dump</span>
                </div>
              </div>
            </div>

            {/* Quick SOW Deliverables Table */}
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <h4 className="text-sm font-gauge font-bold uppercase tracking-wider mb-3">
                VENDOR CONTRACTUAL DELIVERABLES & SHIPMENT CRITERIA
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                      <th className="p-2.5 font-bold">Item</th>
                      <th className="p-2.5 font-bold">Deliverable</th>
                      <th className="p-2.5 font-bold">Quantity</th>
                      <th className="p-2.5 font-bold">Standard / Acceptance Criteria</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr>
                      <td className="p-2.5 font-bold">D1</td>
                      <td className="p-2.5">Prototype Batch A (Proto A) Assembled PCBs</td>
                      <td className="p-2.5">5 Units</td>
                      <td className="p-2.5">100% AOI & X-ray inspection; cold impedance checks verified</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-bold">D2</td>
                      <td className="p-2.5">Controlled Impedance Coupon TDR Report</td>
                      <td className="p-2.5">1 Report</td>
                      <td className="p-2.5">100Ω TMDS &plusmn;8%, 90Ω USB &plusmn;8%, 50Ω RF &plusmn;7% certified</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-bold">D3</td>
                      <td className="p-2.5">Flash Programming & Initial Power Bring-Up Log</td>
                      <td className="p-2.5">5 Logs</td>
                      <td className="p-2.5">Phases 1-4 completed; CAN loopback & 85dB buzzer confirmed</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-bold">D4</td>
                      <td className="p-2.5">Thermal Chamber Burn-In Test Logs</td>
                      <td className="p-2.5">1 Batch Log</td>
                      <td className="p-2.5">4-hour soak at +65&deg;C ambient under full graphics/audio load</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: ARCHITECTURE & BLOCK DIAGRAM ================= */}
        {activeSection === 'architecture' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-gauge font-bold tracking-wide">
                    SECTION 2: 3-IN-1 SYSTEM HARDWARE INTERCONNECT & POWER TOPOLOGY
                  </h3>
                  <span className="text-xs text-slate-500 font-mono-telemetry">
                    DECOUPLED POWER ISLANDS & FAIL-SAFE COMMUNICATION BUSES
                  </span>
                </div>
              </div>

              {/* Block Diagram SVG */}
              <div
                className={`p-4 rounded-xl border overflow-x-auto ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#060a14] border-slate-800'
                }`}
              >
                <svg viewBox="0 0 980 440" className="w-full min-w-[800px] h-auto font-sans">
                  {/* Vehicle Powertrain Box */}
                  <g transform="translate(20, 30)">
                    <rect x="0" y="0" width="160" height="100" rx="10" fill="#1c1917" stroke="#ea580c" strokeWidth="1.5" />
                    <text x="80" y="28" fill="#fdba74" fontSize="11" fontWeight="bold" textAnchor="middle">VEHICLE POWERTRAIN</text>
                    <text x="80" y="48" fill="#a8a29e" fontSize="9" textAnchor="middle">72V/96V Traction Battery</text>
                    <text x="80" y="65" fill="#a8a29e" fontSize="9" textAnchor="middle">Auxiliary 12V DC-DC</text>
                    <text x="80" y="85" fill="#38bdf8" fontSize="9" fontWeight="bold" textAnchor="middle">CAN 2.0B (500 kbps)</text>
                  </g>

                  {/* Micro-VCU Box */}
                  <g transform="translate(240, 20)">
                    <rect x="0" y="0" width="220" height="150" rx="12" fill="#1e1035" stroke="#9333ea" strokeWidth="2" />
                    <text x="110" y="24" fill="#e9d5ff" fontSize="12" fontWeight="bold" textAnchor="middle">ITEM D: MICRO-VCU BRIDGE</text>
                    <text x="110" y="42" fill="#c084fc" fontSize="10" textAnchor="middle">ESP32-S3 Dual-Core (240MHz)</text>
                    <rect x="15" y="55" width="190" height="34" rx="6" fill="#100722" stroke="#6b21a8" strokeWidth="1" />
                    <text x="110" y="70" fill="#d8b4fe" fontSize="9" textAnchor="middle">TJA1051T/3 Isolated CAN PHY</text>
                    <text x="110" y="83" fill="#a855f7" fontSize="8" textAnchor="middle">120Ω Term + ISO 7637-2 Clamp</text>
                    <rect x="15" y="96" width="90" height="42" rx="6" fill="#100722" stroke="#6b21a8" strokeWidth="1" />
                    <text x="60" y="112" fill="#e9d5ff" fontSize="8" textAnchor="middle">USB-CDC Bridge</text>
                    <text x="60" y="126" fill="#38bdf8" fontSize="8" fontWeight="bold" textAnchor="middle">&lt; 5ms Telemetry</text>
                    <rect x="115" y="96" width="90" height="42" rx="6" fill="#100722" stroke="#dc2626" strokeWidth="1" />
                    <text x="160" y="112" fill="#fca5a5" fontSize="8" textAnchor="middle">PWM Chime Out</text>
                    <text x="160" y="126" fill="#ef4444" fontSize="8" fontWeight="bold" textAnchor="middle">85dB Buzzer Pin</text>
                  </g>

                  {/* Safety Buzzer */}
                  <g transform="translate(240, 200)">
                    <rect x="30" y="0" width="160" height="60" rx="8" fill="#2d0606" stroke="#ef4444" strokeWidth="1.5" />
                    <text x="110" y="24" fill="#fca5a5" fontSize="11" fontWeight="bold" textAnchor="middle">ITEM C: SAFETY CHIME</text>
                    <text x="110" y="40" fill="#f87171" fontSize="9" textAnchor="middle">85dB Piezoceramic Buzzer</text>
                    <text x="110" y="52" fill="#a8a29e" fontSize="8" textAnchor="middle">Operates during OS freeze</text>
                  </g>
                  <path d="M 400 170 L 400 200" stroke="#ef4444" strokeWidth="2" strokeDasharray="3 3" />

                  {/* Lines */}
                  <path d="M 180 80 L 240 80" stroke="#0ea5e9" strokeWidth="2.5" />
                  <path d="M 460 70 L 520 70" stroke="#9333ea" strokeWidth="2.5" />
                  <text x="490" y="62" fill="#c084fc" fontSize="8" textAnchor="middle" fontWeight="bold">USB-CDC</text>

                  {/* IVI Processing Unit Box */}
                  <g transform="translate(520, 20)">
                    <rect x="0" y="0" width="440" height="220" rx="14" fill="#08172e" stroke="#0284c7" strokeWidth="2" />
                    <text x="220" y="26" fill="#38bdf8" fontSize="13" fontWeight="bold" textAnchor="middle">ITEM A: PRIMARY IVI PROCESSING UNIT</text>
                    <text x="220" y="44" fill="#7dd3fc" fontSize="10" textAnchor="middle">Unisoc UIS7862S Octa-Core (ARM A75 x 2 + A55 x 6)</text>
                    <g transform="translate(20, 56)">
                      <rect x="0" y="0" width="190" height="48" rx="6" fill="#040c1a" stroke="#0369a1" strokeWidth="1" />
                      <text x="95" y="20" fill="#e0f2fe" fontSize="10" fontWeight="bold" textAnchor="middle">4GB LPDDR4 + 64GB eMMC</text>
                      <text x="95" y="36" fill="#64748b" fontSize="8" textAnchor="middle">Encrypted SQLite Telematics Store</text>
                    </g>
                    <g transform="translate(230, 56)">
                      <rect x="0" y="0" width="190" height="48" rx="6" fill="#040c1a" stroke="#0369a1" strokeWidth="1" />
                      <text x="95" y="20" fill="#e0f2fe" fontSize="10" fontWeight="bold" textAnchor="middle">Wi-Fi 802.11ac + BT 5.0</text>
                      <text x="95" y="36" fill="#64748b" fontSize="8" textAnchor="middle">CarPlay / AA Wireless Projection</text>
                    </g>
                    <g transform="translate(20, 114)">
                      <rect x="0" y="0" width="190" height="46" rx="6" fill="#040c1a" stroke="#0369a1" strokeWidth="1" />
                      <text x="95" y="19" fill="#e0f2fe" fontSize="9" fontWeight="bold" textAnchor="middle">MIPI-DSI Video Controller</text>
                      <text x="95" y="34" fill="#38bdf8" fontSize="8" textAnchor="middle">10.1" Center Panel (1280x720)</text>
                    </g>
                    <g transform="translate(230, 114)">
                      <rect x="0" y="0" width="190" height="46" rx="6" fill="#040c1a" stroke="#0369a1" strokeWidth="1" />
                      <text x="95" y="19" fill="#e0f2fe" fontSize="9" fontWeight="bold" textAnchor="middle">AHD Video Interrupt Engine</text>
                      <text x="95" y="34" fill="#10b981" fontSize="8" textAnchor="middle">Reverse Gear Latency &lt; 300ms</text>
                    </g>
                    <g transform="translate(20, 170)">
                      <rect x="0" y="0" width="400" height="36" rx="6" fill="#020812" stroke="#38bdf8" strokeWidth="1" />
                      <text x="200" y="16" fill="#e0f2fe" fontSize="9" fontWeight="bold" textAnchor="middle">Secondary Display Output: Native HDMI 1.4b (1080p60 Capable)</text>
                      <text x="200" y="28" fill="#64748b" fontSize="8" textAnchor="middle">Extended Display Pipe for Digital Instrument Cluster</text>
                    </g>
                  </g>

                  {/* Display 0 Box */}
                  <g transform="translate(520, 270)">
                    <rect x="0" y="0" width="200" height="90" rx="10" fill="#041525" stroke="#0284c7" strokeWidth="1.5" />
                    <text x="100" y="28" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="middle">DISPLAY 0: 10.1" IVI</text>
                    <text x="100" y="46" fill="#94a3b8" fontSize="9" textAnchor="middle">1280x720 IPS &gt;500 nits</text>
                    <text x="100" y="62" fill="#94a3b8" fontSize="9" textAnchor="middle">Capacitive Multi-Touch</text>
                    <text x="100" y="78" fill="#38bdf8" fontSize="8" textAnchor="middle">Infotainment & Controls</text>
                  </g>
                  <path d="M 620 240 L 620 270" stroke="#0284c7" strokeWidth="2" />

                  {/* Display 1 Box (Cluster) */}
                  <g transform="translate(760, 270)">
                    <rect x="0" y="0" width="200" height="90" rx="10" fill="#031e15" stroke="#059669" strokeWidth="2" />
                    <text x="100" y="26" fill="#6ee7b7" fontSize="11" fontWeight="bold" textAnchor="middle">ITEM B: CLUSTER</text>
                    <text x="100" y="44" fill="#94a3b8" fontSize="9" textAnchor="middle">8.8"–12.3" Bar-Type IPS</text>
                    <text x="100" y="60" fill="#94a3b8" fontSize="9" textAnchor="middle">1920x720 @ 60Hz &gt;600 nits</text>
                    <text x="100" y="76" fill="#34d399" fontSize="8" fontWeight="bold" textAnchor="middle">Boot Telltales &lt; 4.5s</text>
                  </g>
                  <path d="M 860 240 L 860 270" stroke="#059669" strokeWidth="2" />
                </svg>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 6-LAYER PCB STACKUP ================= */}
        {activeSection === 'stackup' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <h3 className="text-base font-gauge font-bold tracking-wide mb-2">
                SECTION 3: 6-LAYER AUTOMOTIVE CONTROLLED-IMPEDANCE PCB STACKUP
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Total thickness: 1.6 mm &plusmn; 10% · Material: High-Tg FR-4 (Tg &ge; 170&deg;C, Dk=4.2-4.4) · ENIG Gold Finish
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                      <th className="p-2.5 font-bold">Layer</th>
                      <th className="p-2.5 font-bold">Name</th>
                      <th className="p-2.5 font-bold">Type</th>
                      <th className="p-2.5 font-bold">Thickness</th>
                      <th className="p-2.5 font-bold">Copper</th>
                      <th className="p-2.5 font-bold">Material</th>
                      <th className="p-2.5 font-bold">Design Rules & Function</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {PCB_6LAYER_STACKUP.map((layer, idx) => (
                      <tr
                        key={idx}
                        className={
                          layer.type === 'COPPER'
                            ? isLight
                              ? 'bg-sky-50/40 font-semibold'
                              : 'bg-sky-950/20 font-semibold text-sky-200'
                            : ''
                        }
                      >
                        <td className="p-2.5">{layer.layerNumber}</td>
                        <td className="p-2.5 font-mono text-[11px]">{layer.name}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              layer.type === 'COPPER'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {layer.type}
                          </span>
                        </td>
                        <td className="p-2.5">{layer.thicknessMm} mm</td>
                        <td className="p-2.5">{layer.copperWeightOz ? `${layer.copperWeightOz} oz` : '—'}</td>
                        <td className="p-2.5 text-[11px] text-slate-500">{layer.material}</td>
                        <td className="p-2.5 text-[11px]">{layer.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Impedance Rules Card */}
              <div
                className={`mt-6 p-4 rounded-xl border grid grid-cols-1 md:grid-cols-3 gap-4 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                }`}
              >
                <div>
                  <span className="font-bold text-sky-600 block mb-1">HDMI & MIPI DIFFERENTIAL</span>
                  <p className="text-slate-500 text-[11px]">
                    100 &Omega; &plusmn; 8% differential impedance referenced tightly to L2 GND. W = 0.12 mm, S = 0.15 mm on Layer 1. Max intra-pair skew &lt; 5 ps.
                  </p>
                </div>
                <div>
                  <span className="font-bold text-emerald-600 block mb-1">USB 2.0 DATA PAIRS</span>
                  <p className="text-slate-500 text-[11px]">
                    90 &Omega; &plusmn; 8% differential impedance. W = 0.15 mm, S = 0.18 mm on Layer 1. Length matching &lt; 1.0 mm between D+ and D-.
                  </p>
                </div>
                <div>
                  <span className="font-bold text-purple-600 block mb-1">RF 50&Omega; COPLANAR WAVEGUIDE</span>
                  <p className="text-slate-500 text-[11px]">
                    50 &Omega; &plusmn; 7% single-ended. W = 0.28 mm, G = 0.20 mm gap to ground flood with via shielding every 1.5 mm along trace edge.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: HARNESS PINOUTS ================= */}
        {activeSection === 'pinouts' && (
          <div className="max-w-5xl mx-auto space-y-6">
            {CONNECTOR_PINOUTS.map((conn, idx) => (
              <div
                key={idx}
                className={`p-6 rounded-2xl border ${
                  isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4 gap-2">
                  <div>
                    <h3 className="text-base font-gauge font-bold tracking-wide text-sky-600 dark:text-sky-400">
                      {conn.connectorName}
                    </h3>
                    <span className="text-xs text-slate-500 font-mono-telemetry">
                      {conn.connectorType} · Mating P/N: {conn.matingPartNumber}
                    </span>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-md font-mono-telemetry bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Location: {conn.location}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                        <th className="p-2 font-bold w-12">Pin</th>
                        <th className="p-2 font-bold">Signal Name</th>
                        <th className="p-2 font-bold">Type</th>
                        <th className="p-2 font-bold">Wire Gauge</th>
                        <th className="p-2 font-bold">Color</th>
                        <th className="p-2 font-bold">Function Description & Limits</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {conn.pins.map((pin) => (
                        <tr key={pin.pinNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-2 font-bold text-center">{pin.pinNumber}</td>
                          <td className="p-2 font-mono font-bold text-sky-600 dark:text-sky-300">{pin.pinName}</td>
                          <td className="p-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                pin.type === 'POWER'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : pin.type === 'GROUND'
                                  ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                                  : pin.type === 'CAN_BUS'
                                  ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                                  : pin.type === 'VIDEO'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : pin.type === 'AUDIO'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {pin.type}
                            </span>
                          </td>
                          <td className="p-2 text-[11px] text-slate-500">{pin.wireGauge}</td>
                          <td className="p-2 text-[11px] font-semibold">{pin.color}</td>
                          <td className="p-2 text-[11px]">{pin.functionDescription}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ================= TAB 5: TEST POINTS ================= */}
        {activeSection === 'testpoints' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4 gap-2">
                <div>
                  <h3 className="text-base font-gauge font-bold tracking-wide">
                    SECTION 5: HARDWARE TEST POINT (TP) REFERENCE MATRIX
                  </h3>
                  <span className="text-xs text-slate-500 font-mono-telemetry">
                    25 AUTOMOTIVE TEST PADS · VOLTAGE TOLERANCE & ACCEPTANCE CRITERIA
                  </span>
                </div>
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search signal, rail or TP#..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`pl-8 pr-3 py-1 rounded-xl text-xs border outline-none font-mono ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                      <th className="p-2.5 font-bold">TP #</th>
                      <th className="p-2.5 font-bold">Signal Name</th>
                      <th className="p-2.5 font-bold">Subsystem</th>
                      <th className="p-2.5 font-bold">Location</th>
                      <th className="p-2.5 font-bold">Nominal Level</th>
                      <th className="p-2.5 font-bold">Tolerance</th>
                      <th className="p-2.5 font-bold">Max Ripple</th>
                      <th className="p-2.5 font-bold">Pass/Fail Acceptance Criteria</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {HARDWARE_TEST_POINTS.filter(
                      (tp) =>
                        tp.tpNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        tp.signalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        tp.subsystem.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        tp.notes.toLowerCase().includes(searchQuery.toLowerCase())
                    ).map((tp) => (
                      <tr key={tp.tpNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono font-bold text-sky-600 dark:text-sky-400">{tp.tpNumber}</td>
                        <td className="p-2.5 font-mono font-semibold">{tp.signalName}</td>
                        <td className="p-2.5 text-[10px] text-slate-500 font-bold">{tp.subsystem}</td>
                        <td className="p-2.5 text-[10px] text-slate-400 font-mono">{tp.locationMm}</td>
                        <td className="p-2.5 font-mono font-bold">{tp.nominalVoltage}</td>
                        <td className="p-2.5 text-[11px] text-slate-500">{tp.tolerance}</td>
                        <td className="p-2.5 text-[11px] text-amber-600 dark:text-amber-400 font-mono">{tp.maxRipple}</td>
                        <td className="p-2.5 text-[11px]">{tp.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 6: 9-PHASE BRING-UP CHECKLIST ================= */}
        {activeSection === 'checklist' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4 gap-2">
                <div>
                  <h3 className="text-base font-gauge font-bold tracking-wide">
                    SECTION 6: STAGE-BY-STAGE HARDWARE BRING-UP PROCEDURE & INTERACTIVE CHECKLIST
                  </h3>
                  <span className="text-xs text-slate-500 font-mono-telemetry">
                    INTERACTIVE VERIFICATION TOOL · RECORD PASS/FAIL AT BENCH
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (confirm('Reset all checklist marks?')) {
                        setCheckedSteps({});
                        localStorage.removeItem('ishmin_bringup_checked_steps');
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-gauge font-bold border border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    RESET CHECKLIST
                  </button>
                </div>
              </div>

              {/* Phases */}
              <div className="space-y-6">
                {BRING_UP_PHASES.map((phase) => {
                  const phaseStepKeys = phase.steps.map((s) => `${phase.phaseId}_${s.stepNumber}`);
                  const completedInPhase = phaseStepKeys.filter((k) => checkedSteps[k]).length;
                  const isPhaseComplete = completedInPhase === phase.steps.length;

                  return (
                    <div
                      key={phase.phaseId}
                      className={`p-5 rounded-xl border transition-all ${
                        isPhaseComplete
                          ? isLight
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-emerald-950/20 border-emerald-800/40'
                          : isLight
                          ? 'bg-slate-50/70 border-slate-200'
                          : 'bg-[#080d18] border-slate-800'
                      }`}
                    >
                      {/* Phase Header */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                        <div className="flex items-center gap-2.5">
                          {isPhaseComplete ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                          )}
                          <div>
                            <h4 className="text-sm font-gauge font-bold text-slate-900 dark:text-white">
                              {phase.name}
                            </h4>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Prerequisites: {phase.prerequisites}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {completedInPhase}/{phase.steps.length} Verified
                          </span>
                        </div>
                      </div>

                      {/* Phase Steps */}
                      <div className="space-y-3">
                        {phase.steps.map((step) => {
                          const stepKey = `${phase.phaseId}_${step.stepNumber}`;
                          const isDone = !!checkedSteps[stepKey];

                          return (
                            <div
                              key={step.stepNumber}
                              onClick={() => toggleStep(stepKey)}
                              className={`p-3.5 rounded-lg border flex items-start gap-3 cursor-pointer transition-all ${
                                isDone
                                  ? isLight
                                    ? 'bg-white border-emerald-300 shadow-xs'
                                    : 'bg-[#0b1524] border-emerald-600/50'
                                  : isLight
                                  ? 'bg-white border-slate-200 hover:border-sky-300'
                                  : 'bg-[#0d1422] border-slate-800 hover:border-slate-700'
                              }`}
                            >
                              <div className="mt-0.5">
                                {isDone ? (
                                  <div className="w-4 h-4 rounded bg-emerald-500 text-white flex items-center justify-center">
                                    <Check className="w-3 h-3 stroke-3" />
                                  </div>
                                ) : (
                                  <div className="w-4 h-4 rounded border-2 border-slate-400 hover:border-sky-500" />
                                )}
                              </div>

                              <div className="flex-1 text-xs space-y-1">
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`font-semibold ${
                                      isDone
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-white'
                                    }`}
                                  >
                                    Step {step.stepNumber}: {step.title}
                                  </span>
                                  <span
                                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                                      isDone
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                    }`}
                                  >
                                    {isDone ? 'PASSED' : 'PENDING'}
                                  </span>
                                </div>

                                <p className="text-slate-600 dark:text-slate-300 text-[11.5px]">
                                  {step.instructions}
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px] font-mono">
                                  <div className="bg-sky-50 dark:bg-sky-950/30 p-1.5 rounded text-sky-800 dark:text-sky-300 border border-sky-200/50 dark:border-sky-800/30">
                                    <strong>Target:</strong> {step.expectedMeasurement}
                                  </div>
                                  <div className="bg-emerald-50 dark:bg-emerald-950/30 p-1.5 rounded text-emerald-800 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/30">
                                    <strong>Pass Rule:</strong> {step.passCondition}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 7: BOM & SOURCING ================= */}
        {activeSection === 'bom' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                <div>
                  <h3 className="text-base font-gauge font-bold tracking-wide">
                    SECTION 7: CRITICAL AUTOMOTIVE BILL OF MATERIALS (BOM) & SOURCING MATRIX
                  </h3>
                  <span className="text-xs text-slate-500 font-mono-telemetry">
                    AEC-Q100 / AEC-Q101 QUALIFIED AUTOMOTIVE GRADE COMPONENTS
                  </span>
                </div>
                <button
                  onClick={() => triggerDownload(generateBomCsv(), 'Ishmin_Cockpit_BOM.csv', 'text/csv')}
                  className="px-3 py-1.5 rounded-xl text-xs font-gauge font-bold flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT BOM (.CSV)</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                      <th className="p-2.5 font-bold">Ref</th>
                      <th className="p-2.5 font-bold">Description</th>
                      <th className="p-2.5 font-bold">Manufacturer Part Number (MPN)</th>
                      <th className="p-2.5 font-bold">Package</th>
                      <th className="p-2.5 font-bold">Subsystem</th>
                      <th className="p-2.5 font-bold">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {CIRCUIT_COMPONENTS.slice(0, 30).map((c) => (
                      <tr key={c.ref} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono font-bold text-sky-600 dark:text-sky-400">{c.ref}</td>
                        <td className="p-2.5">{c.description}</td>
                        <td className="p-2.5 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {c.manufacturerPartNumber}
                        </td>
                        <td className="p-2.5 font-mono text-[11px] text-slate-500">{c.package}</td>
                        <td className="p-2.5">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {c.subsystem}
                          </span>
                        </td>
                        <td className="p-2.5 font-mono text-slate-600 dark:text-slate-300">{c.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 8: VENDOR SIGN-OFF ================= */}
        {activeSection === 'signoff' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div
              className={`p-6 rounded-2xl border ${
                isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0c1220] border-slate-800'
              }`}
            >
              <h3 className="text-base font-gauge font-bold tracking-wide mb-2">
                SECTION 8: MANUFACTURING VENDOR QUALITY ACCEPTANCE & SIGN-OFF
              </h3>
              <p className="text-xs text-slate-500 mb-6">
                Formal milestone acceptance matrix. Each milestone must be counter-signed by the vendor quality manager and Ishmin Motors hardware lead prior to production release.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-slate-300'}>
                      <th className="p-3 font-bold">Milestone</th>
                      <th className="p-3 font-bold">Deliverable Scope</th>
                      <th className="p-3 font-bold">Target Date</th>
                      <th className="p-3 font-bold">Vendor Engineer</th>
                      <th className="p-3 font-bold">Ishmin Motors Lead</th>
                      <th className="p-3 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {[
                      { m: 'M1', title: 'DFM / DFA Review', desc: 'Gerber review, 6-layer stackup & impedance coupon validation', date: 'T + 5 Days' },
                      { m: 'M2', title: 'Proto A SMT Assembly', desc: '5 board samples, AOI & X-ray inspection of UIS7862S BGA', date: 'T + 15 Days' },
                      { m: 'M3', title: 'Power Bring-Up (Phase 1-3)', desc: 'Impedance checks pass, 12V quiescent < 180mA, DC rails ±1.5%', date: 'T + 18 Days' },
                      { m: 'M4', title: 'Micro-VCU & CAN (Phase 4)', desc: 'ESP32-S3 firmware flashed, 500k CAN frames ACKed, 85dB chime pass', date: 'T + 21 Days' },
                      { m: 'M5', title: 'Android & Displays (Phase 5-6)', desc: 'Android 14/15 booted, dual-display 60fps, cluster boot < 4.5s', date: 'T + 25 Days' },
                      { m: 'M6', title: 'AHD Camera & ISO 7637-2', desc: 'Reverse video < 300ms, Pulse 1 & 2a immunity pass, 4h burn-in', date: 'T + 28 Days' },
                      { m: 'M7', title: 'Final Handover Sign-Off', desc: 'ISIR report, golden samples released for pilot production', date: 'T + 30 Days' }
                    ].map((row) => (
                      <tr key={row.m} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-bold text-sky-600">{row.m}</td>
                        <td className="p-3">
                          <span className="font-bold block">{row.title}</span>
                          <span className="text-[11px] text-slate-500">{row.desc}</span>
                        </td>
                        <td className="p-3 font-mono font-semibold">{row.date}</td>
                        <td className="p-3 font-mono text-slate-400">________________________</td>
                        <td className="p-3 font-mono text-slate-400">________________________</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                            PENDING
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Sign-off box */}
              <div
                className={`mt-8 p-6 rounded-xl border grid grid-cols-1 md:grid-cols-2 gap-6 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#070b14] border-slate-800'
                }`}
              >
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase block mb-3">
                    ISHMIN MOTORS HARDWARE SIGN-OFF
                  </span>
                  <div className="space-y-3 font-mono text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">AUTHORIZED SIGNATURE:</span>
                      <div className="border-b border-slate-400 dark:border-slate-600 pt-6" />
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">PRINT NAME:</span>
                      <span className="font-bold">VP of Automotive Hardware Engineering</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">DATE:</span>
                      <span>____ / ____ / 2026</span>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase block mb-3">
                    MANUFACTURING PARTNER / ODM ACCEPTANCE
                  </span>
                  <div className="space-y-3 font-mono text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">AUTHORIZED SIGNATURE:</span>
                      <div className="border-b border-slate-400 dark:border-slate-600 pt-6" />
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">PRINT NAME:</span>
                      <span className="font-bold">Director of Automotive Engineering & Quality</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">DATE:</span>
                      <span>____ / ____ / 2026</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= BOTTOM PERSISTENT EXPORT BAR ================= */}
      <div
        className={`px-4 py-2.5 border-t flex flex-col md:flex-row items-center justify-between gap-3 text-xs shrink-0 ${
          isLight
            ? 'bg-white/95 border-slate-200/80 shadow-xs text-slate-700'
            : 'bg-[#080d19] border-slate-800 text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span className="font-gauge font-bold">
            CONFIDENTIAL SPECIFICATION · READY FOR DIRECT VENDOR HANDOVER
          </span>
          <span className="text-slate-400 font-mono-telemetry text-[11px] hidden md:inline">
            (Includes Schematics, Netlists, 6-Layer Stackup, Test Points, and Bring-Up Steps)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              triggerDownload(
                generateHardwareBringUpMarkdown(),
                'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Specification.md',
                'text/markdown;charset=utf-8'
              )
            }
            className={`px-2.5 py-1 rounded-lg border font-gauge font-bold flex items-center gap-1 transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-sky-500" />
            <span>.MD SPEC</span>
          </button>

          <button
            onClick={() =>
              triggerDownload(
                generateHardwareBringUpHtml(),
                'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Package.html',
                'text/html;charset=utf-8'
              )
            }
            className={`px-2.5 py-1 rounded-lg border font-gauge font-bold flex items-center gap-1 transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5 text-purple-500" />
            <span>STANDALONE .HTML</span>
          </button>

          <button
            onClick={() => triggerDownload(generateBomCsv(), 'Ishmin_Cockpit_Automotive_BOM.csv', 'text/csv')}
            className={`px-2.5 py-1 rounded-lg border font-gauge font-bold flex items-center gap-1 transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
            }`}
          >
            <Table className="w-3.5 h-3.5 text-emerald-500" />
            <span>BOM (.CSV)</span>
          </button>

          <button
            onClick={() =>
              triggerDownload(generateKiCadNetlist(), 'Ishmin_Cockpit_3in1_Schematic.net', 'text/plain')
            }
            className={`px-2.5 py-1 rounded-lg border font-gauge font-bold flex items-center gap-1 transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-amber-500" />
            <span>KICAD NETLIST</span>
          </button>

          <button
            onClick={handleDownloadFullBundle}
            className="px-3 py-1 rounded-lg font-gauge font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1 shadow-sm transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>FULL BUNDLE</span>
          </button>
        </div>
      </div>
    </div>
  );
};
