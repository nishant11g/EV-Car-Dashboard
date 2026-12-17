/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Hardware Engineering PDF Package Generator
 * Outputs: public/Ishmin_Cockpit_PCB_Harness_Schematic_Package.pdf
 * Contents:
 *  1. System Schematic Topology & Micro-VCU Fail-Safe Architecture
 *  2. 6-Layer Automotive PCB Stackup & Controlled Impedance Matrix
 *  3. Circuit PCB Placement Map (Vector Diagram 178x102mm 2-DIN)
 *  4. SMT Pick-and-Place Component Coordinates & Bill of Materials
 *  5. Harness Pinouts - J1 Main 16-Pin Automotive ISO Harness
 *  6. Harness Pinouts - J2 Auxiliary 20-Pin Video/USB & J3 Cluster HDMI
 *  7. Schematic Netlist & Critical Interconnect Matrix
 *  8. Hardware Test Point Specification (TP1 - TP25) & Bring-Up Guide
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import fs from 'fs';
import path from 'path';

export function buildHardwarePdfDoc(): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4', // 297mm x 210mm
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 14;

  // Header helper function
  const renderHeader = (title: string, subtitle: string, pageNum: number, totalPages: number) => {
    // Top banner
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, pageWidth, 18, 'F');

    // Accent line
    doc.setFillColor(2, 132, 199); // sky-600
    doc.rect(0, 18, pageWidth, 1.5, 'F');

    // Brand & Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('ISHMIN MOTORS EV COCKPIT', margin, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(186, 230, 253); // sky-200
    doc.text(` |  ${title.toUpperCase()}`, margin + 64, 11);

    // Document Meta (Right)
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225); // slate-300
    doc.text(`DOC: IM-EV-HBR-2026-004-R2  |  REV 2.5  |  AEC-Q100 CLASS 2`, pageWidth - margin, 11, { align: 'right' });

    // Subtitle bar
    doc.setFillColor(241, 245, 249); // slate-100
    doc.rect(0, 19.5, pageWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85); // slate-700
    doc.text(subtitle, margin, 25);

    // Footer
    doc.setFillColor(248, 250, 252);
    doc.rect(0, pageHeight - 10, pageWidth, 10, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.line(0, pageHeight - 10, pageWidth, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('CONFIDENTIAL & PROPRIETARY — ISHMIN MOTORS AUTOMOTIVE DIVISION — HARDWARE VENDOR BRING-UP MANDATE', margin, pageHeight - 4);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 4, { align: 'right' });
  };

  const totalPages = 8;

  // ==========================================
  // PAGE 1: SCHEMATIC TOPOLOGY & 3-IN-1 ARCHITECTURE
  // ==========================================
  renderHeader(
    'Schematic Topology & 3-in-1 Architecture',
    'SECTION 1: HIGH-LEVEL HARDWARE INTERCONNECTS, ISOLATION BARRIERS & POWER TREE',
    1,
    totalPages
  );

  let y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1.0 System Schematic Topology & Block Diagram', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  y += 5;
  doc.text(
    'The Ishmin EV Cockpit integrates three autonomous hardware subsystems on a unified 178×102 mm PCB, governed by fail-safe isolation barriers:',
    margin,
    y
  );

  y += 7;
  // Subsystem Blocks (Visual Layout Box)
  // Box 1: Power & Load Dump
  doc.setFillColor(240, 253, 250); // teal-50
  doc.setDrawColor(13, 148, 136); // teal-600
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, 62, 54, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 118, 110);
  doc.text('POWER STAGE & LOAD DUMP', margin + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text('• ISO 7637-2 Clamping: D1 TVS 1500W (SMCJ28A)', margin + 3, y + 12);
  doc.text('• Reverse Battery Polarity: Q1 P-MOSFET 120A', margin + 3, y + 17);
  doc.text('• Pi-Filter: L1 100uH + 470uF Low-ESR Polymer', margin + 3, y + 22);
  doc.text('• Main System Buck: U6 MPQ4436 (+5V @ 8A)', margin + 3, y + 27);
  doc.text('• Dedicated SoC PMIC Supply: U7 Buck (+3.8V @ 6A)', margin + 3, y + 32);
  doc.text('• Isolated Clean Logic Rails: +3.3V, +1.8V, +1.1V', margin + 3, y + 37);
  doc.text('• Inrush Limiting: NTC thermistor + soft-start', margin + 3, y + 42);
  doc.text('• Brownout Hold-Up: >250ms under cranking (6V)', margin + 3, y + 47);

  // Box 2: Primary IVI SoC
  doc.setFillColor(239, 246, 255); // blue-50
  doc.setDrawColor(37, 99, 235); // blue-600
  doc.roundedRect(margin + 66, y, 76, 54, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 78, 216);
  doc.text('SUBSYSTEM A: UNISOC UIS7862S IVI SoC', margin + 69, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text('• Octa-Core Processor: 2x Cortex-A75 + 6x Cortex-A55', margin + 69, y + 12);
  doc.text('• Memory: 8GB LPDDR4X (1866MHz) + 64GB eMMC 5.1 Flash', margin + 69, y + 17);
  doc.text('• Primary Display: Dual-channel MIPI DSI 1920x720 10.1"', margin + 69, y + 22);
  doc.text('• AHD Camera Decoder: Techwell NVP6124B (720p/1080p)', margin + 69, y + 27);
  doc.text('• Audio DSP & Amp: TDA7851L 4x45W Quad Bridge Class-AB', margin + 69, y + 32);
  doc.text('• Connectivity: 802.11ac Wi-Fi, Bluetooth 5.0, GNSS LNA', margin + 69, y + 37);
  doc.text('• Dual USB 2.0 Host Ports: CarPlay / Android Auto (2.1A)', margin + 69, y + 42);
  doc.text('• Operating OS: Android Automotive 13 (64-bit)', margin + 69, y + 47);

  // Box 3: Secondary Cluster & Micro-VCU
  doc.setFillColor(254, 243, 199); // amber-50
  doc.setDrawColor(217, 119, 6); // amber-600
  doc.roundedRect(margin + 146, y, 62, 54, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 83, 9);
  doc.text('SUBSYSTEM B: CLUSTER DISPLAY DRIVER', margin + 149, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text('• Dedicated Bridge: U3 PTN3360B Level Shifter', margin + 149, y + 12);
  doc.text('• Cluster Output: J3 HDMI 1.4b (100Ω Diff Pairs)', margin + 149, y + 17);
  doc.text('• Resolution: 1280x480 / 1920x720 @ 60 FPS', margin + 149, y + 22);
  doc.text('• Backlight Power: 12V Boost with PWM Dimming', margin + 149, y + 27);
  doc.text('• Hot Plug Detect (HPD) with Auto-Negotiate', margin + 149, y + 32);
  doc.text('• ESD Protection: Semtech RClamp0524P on all lanes', margin + 149, y + 37);
  doc.text('• Independent VDD: Isolated from IVI transient rail', margin + 149, y + 42);
  doc.text('• Instant-On Wakeup: < 400ms from Ignition ACC', margin + 149, y + 47);

  // Box 4: Micro-VCU (Fail-Safe Subsystem D/C)
  doc.setFillColor(254, 242, 242); // rose-50
  doc.setDrawColor(225, 29, 72); // rose-600
  doc.roundedRect(margin + 212, y, 57, 54, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(190, 18, 60);
  doc.text('SUBSYSTEM C: MICRO-VCU', margin + 215, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text('• MCU: ESP32-S3 Dual-Core Xtensa', margin + 215, y + 12);
  doc.text('• Dedicated Isolated CAN 2.0B PHY', margin + 215, y + 17);
  doc.text('  (NXP TJA1051T/3, 500kbps, 120Ω)', margin + 215, y + 22);
  doc.text('• Hardwired AIS-071 Safety Buzzer', margin + 215, y + 27);
  doc.text('  (Operates even if Android crashes)', margin + 215, y + 32);
  doc.text('• Hardware Watchdog: TPS3823 (1.6s)', margin + 215, y + 37);
  doc.text('• Galvanic Barrier: 2.5mm isolation gap', margin + 215, y + 42);
  doc.text('• Sub-50ms Cold CAN Telemetry Boot', margin + 215, y + 47);

  // Schematic Netlist Interconnect Flow Table
  y += 59;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('1.1 Schematic Bus Interconnect & Signal Flow Topology Matrix', margin, y);

  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Interface / Bus', 'Source Component', 'Destination', 'Signal Net Names', 'Voltage / Protocol', 'Isolation & Fail-Safe Rule']],
    body: [
      ['CAN 2.0B Vehicle Bus', 'J1 (Pins 4, 5)', 'U4 TJA1051T PHY -> U2 ESP32', 'CAN_HIGH, CAN_LOW, CAN_TXD, CAN_RXD', '5V Diff / 500 kbps / 120Ω Term', 'Galvanic optocoupler + TVS PESD1CAN. Direct to Micro-VCU.'],
      ['SoC <-> VCU Interlink', 'U2 ESP32-S3', 'U1 Unisoc UIS7862S', 'USB_CDC_DP, USB_CDC_DM, ESP_IRQ_N', '3.3V USB CDC-ACM (12 Mbps)', 'Decoupled USB bridge; SoC crash does not impair VCU CAN state machine.'],
      ['Cluster HDMI Video', 'U1 UIS7862S (HDMI)', 'U3 PTN3360B -> J3 HDMI Out', 'TMDS_CLK_P/N, TMDS_D0..2_P/N, DDC_SCL/SDA', '100Ω Differential / 74.25 MHz', 'Dedicated LDO rail; Semtech RClamp0524P ultra-low capacitance ESD.'],
      ['AHD Reverse Video', 'J2 (Pins 1, 2)', 'NVP6124B -> U1 MIPI-CSI', 'AHD_CAM_IN_POS, AHD_CAM_GND', '1.0 Vp-p 75Ω Composite', 'Reverse gear interrupt wakes video decoding pipeline in < 300 ms.'],
      ['AIS-071 Safety Chime', 'U2 ESP32-S3 GPIO12', 'Q3 MOSFET -> J1 Pin 10', 'ESP_CHIME_PWM, BUZZER_EXT_OUT', '3.3V PWM (2.4 kHz) -> 12V 85dB', 'Direct hardware override: Over-speed, Door-ajar, Seatbelt chime guaranteed.'],
      ['Primary Power Feed', 'J1 (Pins 1, 2, 3)', 'D1 TVS -> Q1 FET -> U6 Buck', 'V_RAW_12V, V_PROT_12V, VCC_5V0_SYS', '12V Automotive (+6V to +36V)', 'ISO 7637-2 Pulse 1 (-100V) & Pulse 5a (+87V load dump) suppression.'],
      ['System Hardware Reset', 'TPS3823 Supervisor', 'U1 SoC, U2 VCU, U3 HDMI', 'SYS_RESET_N, MCU_RST_N', '3.3V Open-Drain Active-Low', 'Dedicated supervisory timeout (1.6s); external manual reset header.']
    ]
  });

  // ==========================================
  // PAGE 2: 6-LAYER PCB STACKUP & IMPEDANCE
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    '6-Layer Automotive PCB Stackup & Controlled Impedance',
    'SECTION 2: LAYER STRUCTURAL DETAILS, COPPER WEIGHTS, DIELECTRIC CONSTANTS & IMPEDANCE SPECIFICATION',
    2,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2.0 Automotive Grade 6-Layer Symmetrical Stackup Matrix', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  y += 5;
  doc.text(
    'Substrate: FR-4 High-Tg (Tg >= 170°C, Td >= 340°C, IPC-4101E/126), Halogen-Free, Final Finished Thickness: 1.60 mm ±10%. Surface Finish: ENIG (Electroless Nickel Immersion Gold, Au >= 0.05µm, Ni 3-6µm).',
    margin,
    y
  );

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Layer #', 'Layer Identification', 'Type', 'Copper Wt', 'Thickness (mm / mil)', 'Dielectric (Dk)', 'Routing & Functional Mandate']],
    body: [
      ['L1 (Top)', 'Top_Signal_RF_HighSpeed', 'Copper', '1.0 oz (35 µm)', '0.035 mm (1.4 mil)', 'N/A', 'High-speed differential pairs (LVDS, HDMI TMDS, USB), 50Ω RF coplanar waveguides, SMT IC pads.'],
      ['Dielectric', 'Prepreg 2116 (High-Tg)', 'Prepreg', '—', '0.100 mm (3.9 mil)', 'Dk = 4.2 @ 1GHz', 'Controlled impedance reference spacing between L1 signal lines and solid L2 ground plane.'],
      ['L2 (GND)', 'Inner_GND_Plane_Solid', 'Plane', '0.5 oz (18 µm)', '0.018 mm (0.7 mil)', 'Copper Foil', 'Unbroken 100% continuous zero-reference ground plane. Zero splits beneath high-speed signals.'],
      ['Core 1', 'FR-4 High-Tg Core', 'Core', '—', '0.200 mm (7.9 mil)', 'Dk = 4.4 @ 1GHz', 'Rigid structural core providing mechanical stability and high-voltage dielectric isolation.'],
      ['L3 (Inner)', 'Inner_Signal_Routing_1', 'Copper', '0.5 oz (18 µm)', '0.018 mm (0.7 mil)', 'Copper Foil', 'Powertrain CAN 2.0B lines, SPI cluster telemetry, UART debug consoles, I2C touch & sensor nets.'],
      ['Dielectric', 'Prepreg 7628 (High-Tg)', 'Prepreg', '—', '0.150 mm (5.9 mil)', 'Dk = 4.2 @ 1GHz', 'Dielectric spacing insulating L3 low-voltage signal traces from L4 high-current power islands.'],
      ['L4 (Power)', 'Inner_Power_Split_Planes', 'Plane', '1.0 oz (35 µm)', '0.035 mm (1.4 mil)', 'Copper Foil', 'Split power islands: +12V Clean, +5V System, +3.8V SoC VBAT, +3.3V Logic. High copper pour density.'],
      ['Core 2', 'FR-4 High-Tg Core', 'Core', '—', '0.200 mm (7.9 mil)', 'Dk = 4.4 @ 1GHz', 'Rigid core separating internal power rails from secondary stripline shielding ground plane.'],
      ['L5 (GND)', 'Inner_GND_Shield_Plane', 'Plane', '0.5 oz (18 µm)', '0.018 mm (0.7 mil)', 'Copper Foil', 'Secondary reference ground plane. Completes stripline shield for L3 signals and heatsink ground path.'],
      ['Dielectric', 'Prepreg 2116 (High-Tg)', 'Prepreg', '—', '0.100 mm (3.9 mil)', 'Dk = 4.2 @ 1GHz', 'Bottom dielectric isolating L5 ground from bottom thermal dissipation components.'],
      ['L6 (Bottom)', 'Bottom_Thermal_Decoupling', 'Copper', '1.0 oz (35 µm)', '0.035 mm (1.4 mil)', 'N/A', 'Thermal relief pads for DC-DC buck ICs, TDA7851L audio heatsink area, 0402 bypass capacitors.']
    ]
  });

  // Impedance Control Table
  const stackupTableFinalY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('2.1 Controlled Transmission Line Impedance Specification (IPC-2141A)', margin, stackupTableFinalY);

  autoTable(doc, {
    startY: stackupTableFinalY + 2.5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Signal Family', 'Target Impedance', 'Configuration', 'Trace Width (W)', 'Trace Gap (S)', 'Reference Layer', 'Tolerance & Automotive Constraint']],
    body: [
      ['Wi-Fi / BT / GNSS RF Antenna', '50.0 Ω Single-Ended', 'Coplanar Waveguide w/ Ground', '0.22 mm (8.6 mil)', '0.20 mm Gap to GND', 'L2 GND Plane', '±5.0 Ω (±10%). Solid ground shield vias spaced < λ/10 (1.5 mm).'],
      ['USB 2.0 OTG & Host Port', '90.0 Ω Differential', 'Edge-Coupled Surface Microstrip', '0.18 mm (7.1 mil)', '0.15 mm (5.9 mil)', 'L2 GND Plane', '±9.0 Ω (±10%). Intra-pair length match <= 1.25 mm (50 ps skew).'],
      ['HDMI 1.4b TMDS (Cluster)', '100.0 Ω Differential', 'Edge-Coupled Surface Microstrip', '0.14 mm (5.5 mil)', '0.16 mm (6.3 mil)', 'L2 GND Plane', '±10.0 Ω (±10%). Intra-pair skew <= 0.4 mm. Zero layer transitions.'],
      ['MIPI DSI 10.1" IVI Display', '100.0 Ω Differential', 'Edge-Coupled Surface Microstrip', '0.14 mm (5.5 mil)', '0.16 mm (6.3 mil)', 'L2 GND Plane', '±10.0 Ω (±10%). Ultra-low jitter, differential length match < 0.5 mm.'],
      ['Powertrain CAN 2.0B Bus', '120.0 Ω Differential', 'Edge-Coupled Stripline (Layer 3)', '0.22 mm (8.6 mil)', '0.25 mm (9.8 mil)', 'L2 & L5 GND', '±12.0 Ω (±10%). Terminated with 120Ω 1% 1206 resistor at end of line.'],
      ['LPDDR4X Memory Bus', '40.0 Ω Single-Ended', 'Stripline & Microstrip', '0.12 mm (4.7 mil)', '0.30 mm Spacing (3W)', 'L2 & L5 GND', '±4.0 Ω (±10%). Strict serpentine delay matching within ±10 ps.']
    ]
  });

  // PCB Fabrication Notes
  const impTableFinalY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('PCB Fabrication Rules & Standards:', margin, impTableFinalY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    '• Standard: IPC-6012 Class 2 / IPC-A-600 Class 2 Automotive. Minimum trace width/spacing: 4.0/4.0 mil (0.10/0.10 mm). Solder mask: Matte Black LPI, thickness 15-25µm.',
    margin,
    impTableFinalY + 3.5
  );
  doc.text(
    '• Vias: Mechanical Through-Hole 0.3mm drill / 0.6mm pad annular ring. Blind Microvias (L1-L2, L5-L6) 0.10mm laser drill, copper-filled & planarized (VIPPO). Thermal vias under U5/U6 with 0.3mm drill pitch 1.0mm.',
    margin,
    impTableFinalY + 7
  );

  // ==========================================
  // PAGE 3: CIRCUIT PCB PLACEMENT MAP (VECTOR)
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'Circuit PCB Component Placement Map',
    'SECTION 3: 178 x 102 MM AUTOMOTIVE 2-DIN MECHANICAL OUTLINE, COMPONENT PLACEMENT & CLEARANCE ZONES',
    3,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3.0 Visual PCB Placement Map (Automotive 2-DIN 178.00 mm x 102.00 mm)', margin, y);

  // Vector Drawing of PCB
  // Scale: 1 mm on PCB = 1.25 mm in PDF canvas
  const pcbX0 = margin + 15;
  const pcbY0 = y + 5;
  const pcbW = 178 * 1.2; // 213.6 mm
  const pcbH = 102 * 1.2; // 122.4 mm

  // Board outline (Matte Black / Dark PCB look)
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(56, 189, 248); // sky-400
  doc.setLineWidth(0.6);
  doc.roundedRect(pcbX0, pcbY0, pcbW, pcbH, 3, 3, 'FD');

  // Ground edge keepout ring (2.5mm setback)
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.3);
  doc.roundedRect(pcbX0 + 3, pcbY0 + 3, pcbW - 6, pcbH - 6, 2, 2, 'D');

  // 4 M3 Mounting Holes
  const mountRadius = 2.5;
  const holes = [
    [pcbX0 + 6, pcbY0 + 6],
    [pcbX0 + pcbW - 6, pcbY0 + 6],
    [pcbX0 + 6, pcbY0 + pcbH - 6],
    [pcbX0 + pcbW - 6, pcbY0 + pcbH - 6]
  ];
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  holes.forEach(([hx, hy]) => {
    doc.circle(hx, hy, mountRadius, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5);
    doc.setTextColor(15, 23, 42);
    doc.text('M3', hx - 1.2, hy + 0.8);
  });

  // Isolation Barrier Line (Galvanic isolation between Micro-VCU and rest of system)
  doc.setDrawColor(239, 68, 68); // red-500
  doc.setLineDashPattern([2, 1.5], 0);
  doc.setLineWidth(0.4);
  const isoX = pcbX0 + (100 * 1.2);
  doc.line(isoX, pcbY0 + 3, isoX, pcbY0 + (50 * 1.2));
  doc.line(isoX, pcbY0 + (50 * 1.2), pcbX0 + (142 * 1.2), pcbY0 + (50 * 1.2));
  doc.line(pcbX0 + (142 * 1.2), pcbY0 + (50 * 1.2), pcbX0 + (142 * 1.2), pcbY0 + 3);
  doc.setLineDashPattern([], 0); // reset dash

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(239, 68, 68);
  doc.text('--- 2.5mm ISOLATION BARRIER ---', isoX + 4, pcbY0 + 8);

  // Draw Component Blocks
  interface MapBox {
    label: string;
    sub: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fill: [number, number, number];
    border: [number, number, number];
  }

  const pcbBoxes: MapBox[] = [
    // Top Edge Connectors
    { label: 'J1: ISO 16-PIN HARNESS', sub: 'TE MCP 2.8/1.5 (Power/CAN/Spk)', x: 12, y: 3, w: 32, h: 14, fill: [30, 41, 59], border: [56, 189, 248] },
    { label: 'J2: AUX 20-PIN', sub: 'Molex Micro-Fit (Video/USB)', x: 125, y: 3, w: 34, h: 14, fill: [30, 41, 59], border: [56, 189, 248] },

    // Right Edge Connectors
    { label: 'J3: HDMI OUT', sub: 'Cluster 100Ω Port', x: 160, y: 38, w: 15, h: 24, fill: [30, 41, 59], border: [245, 158, 11] },
    { label: 'ANT1 / ANT2', sub: 'Wi-Fi / BT / GPS LNA', x: 162, y: 72, w: 13, h: 18, fill: [30, 41, 59], border: [168, 85, 247] },

    // Power & Transient Zone (Top-Left)
    { label: 'D1 TVS', sub: 'SMCJ28A', x: 12, y: 22, w: 10, h: 8, fill: [15, 118, 110], border: [45, 212, 191] },
    { label: 'Q1 P-MOSFET', sub: 'SQM40041EL', x: 25, y: 22, w: 12, h: 10, fill: [15, 118, 110], border: [45, 212, 191] },
    { label: 'L1 CHOKE', sub: '100uH / 5A', x: 12, y: 35, w: 14, h: 14, fill: [15, 118, 110], border: [45, 212, 191] },
    { label: 'C1 BULK', sub: '470uF 50V', x: 29, y: 35, w: 10, h: 10, fill: [15, 118, 110], border: [45, 212, 191] },
    { label: 'U6 BUCK 5V', sub: 'MPQ4436 8A', x: 12, y: 54, w: 16, h: 14, fill: [15, 118, 110], border: [45, 212, 191] },
    { label: 'U7 BUCK 3.8V', sub: 'Dedicated SoC', x: 31, y: 54, w: 15, h: 14, fill: [15, 118, 110], border: [45, 212, 191] },

    // Primary SoC Zone (Center)
    { label: 'U1: UNISOC UIS7862S', sub: 'Octa-Core IVI Main SoC (BGA)', x: 55, y: 26, w: 38, h: 36, fill: [30, 58, 138], border: [96, 165, 250] },
    { label: 'U1_MEM: LPDDR4X', sub: '8GB 1866MHz (POP)', x: 55, y: 66, w: 18, h: 18, fill: [30, 58, 138], border: [96, 165, 250] },
    { label: 'U1_FLASH', sub: '64GB eMMC 5.1', x: 75, y: 66, w: 18, h: 18, fill: [30, 58, 138], border: [96, 165, 250] },
    { label: 'Y1: 24MHz', sub: 'SoC Master Clock', x: 55, y: 86, w: 12, h: 8, fill: [30, 58, 138], border: [96, 165, 250] },

    // Micro-VCU Zone (Top-Right Isolated)
    { label: 'U2: ESP32-S3', sub: 'Micro-VCU Fail-Safe', x: 104, y: 12, w: 22, h: 22, fill: [159, 18, 57], border: [251, 113, 133] },
    { label: 'U4: TJA1051T', sub: 'Isolated CAN PHY', x: 128, y: 22, w: 11, h: 12, fill: [159, 18, 57], border: [251, 113, 133] },
    { label: 'U8: TPS3823', sub: 'Watchdog (1.6s)', x: 104, y: 37, w: 10, h: 8, fill: [159, 18, 57], border: [251, 113, 133] },
    { label: 'Q3 & BUZZER', sub: 'AIS-071 Safety Chime', x: 116, y: 37, w: 14, h: 9, fill: [159, 18, 57], border: [251, 113, 133] },

    // Cluster Display Subsystem (Mid-Right)
    { label: 'U3: PTN3360B', sub: 'HDMI/LVDS Cluster Bridge', x: 138, y: 44, w: 18, h: 18, fill: [180, 83, 9], border: [251, 191, 36] },
    { label: 'D4: RCLAMP', sub: 'HDMI ESD Protection', x: 142, y: 64, w: 12, h: 8, fill: [180, 83, 9], border: [251, 191, 36] },

    // Audio Amplifier Subsystem (Bottom)
    { label: 'U5: TDA7851L QUAD BRIDGE AMPLIFIER', sub: '4 x 45W MOSFET Power Amp (Flexiwatt25 w/ Copper Heatsink Pour)', x: 95, y: 78, w: 60, h: 20, fill: [67, 56, 202], border: [165, 180, 252] },
    { label: 'AUDIO COUPLING', sub: 'Nichicon Audio Caps 47uF', x: 12, y: 78, w: 34, h: 18, fill: [67, 56, 202], border: [165, 180, 252] }
  ];

  pcbBoxes.forEach((box) => {
    const bx = pcbX0 + (box.x * 1.2);
    const by = pcbY0 + (box.y * 1.2);
    const bw = box.w * 1.2;
    const bh = box.h * 1.2;

    doc.setFillColor(box.fill[0], box.fill[1], box.fill[2]);
    doc.setDrawColor(box.border[0], box.border[1], box.border[2]);
    doc.setLineWidth(0.35);
    doc.roundedRect(bx, by, bw, bh, 1, 1, 'FD');

    // Text inside box
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 255, 255);
    doc.text(box.label, bx + 1.5, by + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5);
    doc.setTextColor(226, 232, 240);
    doc.text(box.sub, bx + 1.5, by + 8);
  });

  // Board dimensions callouts
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(2, 132, 199);
  doc.text('<— 178.00 mm (X-Span) —>', pcbX0 + (pcbW / 2) - 25, pcbY0 + pcbH + 6);
  doc.text('^ 102.00 mm (Y-Span)', pcbX0 + pcbW + 3, pcbY0 + (pcbH / 2));

  // Placement Rules callout at bottom
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Mechanical & Placement Guidelines for Vendor Assembly:', margin, pcbY0 + pcbH + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    '1. Origin (0,0) is defined at the Bottom-Left corner of the PCB. 2. Heavy components (L1 choke, J1 harness, U5 power amp) require automotive potting or RTV adhesive bead under IPC-A-610 Class 2.',
    margin,
    pcbY0 + pcbH + 15
  );
  doc.text(
    '3. Galvanic barrier between Subsystem C and main SoC must maintain >= 2.5 mm creepage/clearance across all layers. Zero copper fills permitted across barrier.',
    margin,
    pcbY0 + pcbH + 18.5
  );

  // ==========================================
  // PAGE 4: SMT PICK-AND-PLACE COORDINATES TABLE
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'SMT Component Pick-and-Place Coordinates',
    'SECTION 4: SMT PLACEMENT MATRIX (X/Y COORDINATES IN MM FROM BOARD ORIGIN (0,0), ROTATION & FOOTPRINTS)',
    4,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('4.0 Automotive SMT Pick-and-Place Machine Setup Coordinates', margin, y);

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.4, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Designator', 'Subsystem', 'Manufacturer Part Number', 'Package Footprint', 'PosX (mm)', 'PosY (mm)', 'Rot (°)', 'Layer', 'Electrical Function / Net']],
    body: [
      ['D1', 'POWER', 'SMCJ28A-Q (Littelfuse Auto)', 'DO-214AB (SMC)', '15.00', '20.00', '0', 'TOP', 'Automotive TVS Diode, 1500W Clamping, ISO 7637-2 Pulse 5a/5b'],
      ['Q1', 'POWER', 'SQM40041EL-GE3 (Vishay Auto)', 'D2PAK (TO-263-3)', '28.00', '22.00', '90', 'TOP', 'P-Channel MOSFET -40V -120A, Reverse-Battery Polarity Switch'],
      ['L1', 'POWER', 'MSS1210-104MED (Coilcraft)', 'SMD 12x12mm Shielded', '42.00', '22.00', '0', 'TOP', 'Common Mode & Pi-Filter Power Choke 100uH / 5A Ferrite'],
      ['C1', 'POWER', 'EEE-FK1H471P (Panasonic)', 'SMD Electrolytic 12.5mm', '58.00', '22.00', '0', 'TOP', '470uF 50V Low-ESR Bulk Cranking Hold-up Capacitor'],
      ['U6', 'POWER', 'MPQ4436-AEC1 (Monolithic)', 'QFN-20 (4x4mm)', '20.00', '42.00', '0', 'TOP', 'Automotive Synchronous Buck Regulator 12V -> +5.0V / 8A'],
      ['U7', 'POWER', 'MPQ2166-AEC1 (Monolithic)', 'QFN-16 (3x3mm)', '36.00', '42.00', '0', 'TOP', 'Dedicated SoC Core Supply Buck 12V -> +3.8V / 6A'],
      ['U1', 'IVI_SOC', 'Unisoc UIS7862S Octa-Core', 'FCBGA-768 (18x18mm)', '90.00', '52.00', '0', 'TOP', 'Primary IVI Application Processor (2xA75 + 6xA55, Mali G52)'],
      ['U2', 'MICRO_VCU', 'ESP32-S3-WROOM-1-N8R8', 'SMD Module 18x25.5mm', '135.00', '78.00', '0', 'TOP', 'Micro-VCU Telemetry & Safety Gateway (Dual-Core 240MHz)'],
      ['U4', 'MICRO_VCU', 'TJA1051T/3 (NXP Automotive)', 'SOIC-8 (4.9x3.9mm)', '152.00', '80.00', '0', 'TOP', 'High-Speed CAN 2.0B Transceiver with Galvanic Isolation'],
      ['U8', 'MICRO_VCU', 'TPS3823-33DBVR (TI Auto)', 'SOT-23-5', '125.00', '75.00', '0', 'TOP', 'Hardware Supervisory Watchdog Timer (1.6s timeout)'],
      ['Q3', 'MICRO_VCU', 'BSS138BKW (Nexperia Auto)', 'SOT-323', '145.00', '72.00', '0', 'TOP', 'N-Channel MOSFET Driver for AIS-071 85dB Safety Buzzer'],
      ['U3', 'CLUSTER', 'PTN3360BS (NXP Automotive)', 'HVQFN-32 (5x5mm)', '155.00', '48.00', '0', 'TOP', 'HDMI / DVI Level Shifter & Cluster Driver (100Ω Diff Pairs)'],
      ['D4', 'CLUSTER', 'RClamp0524P (Semtech Auto)', 'SLP2510P8', '168.00', '48.00', '0', 'TOP', 'Ultra-Low Capacitance (0.3pF) ESD Protection for HDMI Lanes'],
      ['U5', 'AUDIO', 'TDA7851L (STMicroelectronics)', 'Flexiwatt25 (Horizontal)', '125.00', '18.00', '0', 'TOP', '4 x 45W Quad Bridge Automotive Power Amplifier'],
      ['J1', 'CONNECTORS', 'TE Connectivity 1-967616-1', 'Automotive 16-Pin Sealed', '18.00', '92.00', '0', 'TOP', 'Main Automotive Power, Powertrain CAN & Speaker Harness'],
      ['J2', 'CONNECTORS', 'Molex Micro-Fit 43025-2000', 'Dual-Row 20-Pin Connector', '140.00', '92.00', '0', 'TOP', 'Auxiliary Video (AHD), Dual USB 2.0 & Console UART Harness'],
      ['J3', 'CONNECTORS', 'Amphenol 10029449-001RLF', 'Right-Angle HDMI Type-A', '175.00', '48.00', '90', 'TOP', 'Instrument Cluster Digital Video Output Port']
    ]
  });

  // Pick and place notes
  const pnpTableFinalY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Total SMT placement count: 186 components (Top: 142 SMT, Bottom: 44 decoupling capacitors and thermal balance resistors). Solder Paste: SAC305 (Sn96.5/Ag3.0/Cu0.5) Lead-Free Automotive Type 4.',
    margin,
    pnpTableFinalY + 3
  );

  // ==========================================
  // PAGE 5: HARNESS PINOUTS - CONNECTOR J1
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'Harness Pinouts: Connector J1 (Main Automotive ISO 16-Pin)',
    'SECTION 5: PRIMARY VEHICLE POWER, CAN 2.0B POWERTRAIN, HARDWARE INTERRUPTS & HIGH-POWER AUDIO',
    5,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('5.0 Connector J1: Main Automotive ISO 16-Pin Power & Vehicle Harness', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  y += 5;
  doc.text(
    'Connector Spec: TE Connectivity MCP 2.8 / 1.5 Series (16-Way Sealed Automotive Plug, Part: TE 1-967616-1 / Mating Housing: 1-967624-1). Current Rating: Pins 1-3 up to 15A; Pins 4-16 up to 5A.',
    margin,
    y
  );

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.6, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Pin #', 'Signal Identifier', 'Electrical Type', 'Wire Gauge (AWG / mm²)', 'Insulation Color', 'Automotive Function & Interface Description', 'Failsafe / Protection']],
    body: [
      ['Pin 1', 'BATT_12V_PERM', 'POWER_IN', '16 AWG (1.3 mm²)', 'Yellow', 'Permanent +12V Battery Feed (ISO 7637-2 protected). Powers RTC, sleep memory & Micro-VCU.', 'Inline 15A fuse + D1 TVS clamping'],
      ['Pin 2', 'ACC_IGNITION_IN', 'POWER_IN', '18 AWG (0.8 mm²)', 'Red', 'Switched +12V Ignition / Accessory feed. Wakes up primary IVI and cluster display subsystems.', '10k divider + Zener diode clamp'],
      ['Pin 3', 'CHASSIS_GND', 'GROUND', '16 AWG (1.3 mm²)', 'Black', 'Primary Chassis Vehicle Ground Return. Connects directly to vehicle unibody metal reference.', 'Star ground topology on L2/L5'],
      ['Pin 4', 'CAN_HIGH', 'CAN_BUS', '20 AWG Twisted Pair', 'Yellow / Black', 'Vehicle Powertrain CAN 2.0B Differential High (500 kbps, 120Ω line termination).', 'Galvanic Opto + PESD1CAN TVS'],
      ['Pin 5', 'CAN_LOW', 'CAN_BUS', '20 AWG Twisted Pair', 'Green / Black', 'Vehicle Powertrain CAN 2.0B Differential Low (500 kbps, 120Ω line termination).', 'Galvanic Opto + PESD1CAN TVS'],
      ['Pin 6', 'REVERSE_GEAR_TRIG', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Orange / White', '+12V Active-High Input for Instant Reverse Camera Trigger (wakes video pipeline in < 300 ms).', 'Optoisolated input with 1ms debounce'],
      ['Pin 7', 'ILLUMINATION_IN', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Orange', '+12V Headlight Sense for Night-Mode Backlight Dimming and UI dark theme auto-switching.', 'RC low-pass filter + ESD diode'],
      ['Pin 8', 'SPEED_PULSE_IN', 'DIGITAL_IO', '22 AWG (0.35 mm²)', 'Pink', 'Wheel Speed Pulse (VSS) Hardware Interrupt for Dead Reckoning GPS assistance in tunnels.', 'Schmitt trigger buffer + pull-up'],
      ['Pin 9', 'BRAKE_PEDAL_TRIG', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Brown', 'Brake Pedal Switch Signal for AIS-071 Emergency Brake Warning and regenerative braking audio.', 'Direct hardware logic trigger'],
      ['Pin 10', 'BUZZER_EXT_OUT', 'AUDIO_PWR', '20 AWG (0.5 mm²)', 'Purple', 'Dedicated AIS-071 85dB Safety Buzzer / Chime Direct Output. Driven directly by Micro-VCU.', 'Flyback suppression diode 1N4007'],
      ['Pin 11', 'SPK_FL_POS', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'White', 'Front Left Speaker Output (+) from TDA7851L Quad Bridge Amplifier (45W peak into 4Ω).', 'AEC-Q200 ferrite bead EMI filter'],
      ['Pin 12', 'SPK_FL_NEG', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'White / Black', 'Front Left Speaker Output (-) from TDA7851L Quad Bridge Amplifier.', 'AEC-Q200 ferrite bead EMI filter'],
      ['Pin 13', 'SPK_FR_POS', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'Gray', 'Front Right Speaker Output (+) from TDA7851L Quad Bridge Amplifier (45W peak into 4Ω).', 'AEC-Q200 ferrite bead EMI filter'],
      ['Pin 14', 'SPK_FR_NEG', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'Gray / Black', 'Front Right Speaker Output (-) from TDA7851L Quad Bridge Amplifier.', 'AEC-Q200 ferrite bead EMI filter'],
      ['Pin 15', 'STEERING_SWC_KEY1', 'ANALOG_IN', '22 AWG (0.35 mm²)', 'Brown / Black', 'Resistive Steering Wheel Control Input 1 (ADC Channel with software-programmable ladder).', '100nF filter cap + TVS 5.0V'],
      ['Pin 16', 'STEERING_SWC_KEY2', 'ANALOG_IN', '22 AWG (0.35 mm²)', 'Brown / White', 'Resistive Steering Wheel Control Input 2 (ADC Channel with software-programmable ladder).', '100nF filter cap + TVS 5.0V']
    ]
  });

  const j1TableFinalY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Harness Assembly & Crimping Rules (IPC/WHMA-A-620 Class 3):', margin, j1TableFinalY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    '• CAN bus pins (Pins 4 & 5) must be twisted together with a minimum of 33 twists per meter (approx. 1 twist per 30 mm) to maintain differential noise immunity.',
    margin,
    j1TableFinalY + 3.5
  );
  doc.text(
    '• Terminal pull-off force: >= 110 N for 16 AWG; >= 75 N for 18/20 AWG. Wire insulation rating: Cross-linked Polyethylene (XLPE) automotive temperature class -40°C to +125°C.',
    margin,
    j1TableFinalY + 7
  );

  // ==========================================
  // PAGE 6: HARNESS PINOUTS - J2 (AUX) & J3 (HDMI)
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'Harness Pinouts: Connector J2 (Auxiliary) & J3 (Cluster Display)',
    'SECTION 6: HIGH-SPEED USB 2.0, AHD CAMERA COAXIAL, MICRO-VCU CONSOLE & CLUSTER HDMI VIDEO',
    6,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('6.0 Connector J2: 20-Pin Auxiliary Video, Camera & USB Harness (Molex Micro-Fit 3.0 Dual Row)', margin, y);

  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.2, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Pin', 'Signal', 'Type', 'Gauge & Wire', 'Function & Description', 'Pin', 'Signal', 'Type', 'Gauge & Wire', 'Function & Description']],
    body: [
      ['1', 'AHD_CAM_IN_POS', 'VIDEO', 'RG-174 Coax Core', 'AHD 720p/1080p Video Input (+)', '11', 'ESP_UART_TXD', 'DIGITAL', '26 AWG Blue', 'Micro-VCU Diagnostic TX (115200)'],
      ['2', 'AHD_CAM_GND', 'GROUND', 'RG-174 Shield', 'Camera Video Ground & Shield Return', '12', 'ESP_UART_RXD', 'DIGITAL', '26 AWG Violet', 'Micro-VCU Diagnostic RX (115200)'],
      ['3', 'CAM_PWR_12V_OUT', 'POWER', '20 AWG Red/White', '+12V Camera Power (Switched w/ Reverse)', '13', 'ESP_BOOT0_PROG', 'DIGITAL', '26 AWG Gray', 'Micro-VCU Bootstrap Mode Pin'],
      ['4', 'USB_OTG_DP', 'USB_DIFF', '24 AWG Green', 'USB 2.0 Host / Flashing Port D+ (90Ω)', '14', 'ESP_RESET_N', 'DIGITAL', '26 AWG Orange', 'Micro-VCU Hardware Reset Input'],
      ['5', 'USB_OTG_DM', 'USB_DIFF', '24 AWG White', 'USB 2.0 Host / Flashing Port D- (90Ω)', '15', 'MIC_EXT_POS', 'AUDIO', '24 AWG Coax Core', 'External Microphone Positive Input'],
      ['6', 'USB_OTG_VBUS', 'POWER', '20 AWG Red', '+5.0V USB VBUS (2.1A Auto Current Limit)', '16', 'MIC_EXT_NEG', 'GROUND', '24 AWG Shield', 'External Microphone Ground Shield'],
      ['7', 'USB_OTG_GND', 'GROUND', '20 AWG Black', 'USB Port Ground Return', '17', 'LINE_OUT_SUB_POS', 'AUDIO', '22 AWG Green', 'RCA Subwoofer Line-Level Output (+)'],
      ['8', 'USB2_HOST_DP', 'USB_DIFF', '24 AWG Grn/Blu', 'Secondary USB Port D+ (Dashcam / Flash)', '18', 'LINE_OUT_SUB_GND', 'GROUND', '22 AWG Black', 'Subwoofer Audio Ground Return'],
      ['9', 'USB2_HOST_DM', 'USB_DIFF', '24 AWG Wht/Blu', 'Secondary USB Port D- (Dashcam / Flash)', '19', 'AMP_REMOTE_OUT', 'DIGITAL', '22 AWG Blu/Wht', '+12V Switched 500mA Amplifier Remote'],
      ['10', 'USB2_HOST_VBUS', 'POWER', '20 AWG Red/Blu', '+5.0V USB2 VBUS Output (1.0A Max)', '20', 'RESERVED_CAN2_H', 'CAN_BUS', '20 AWG Ylw/Red', 'Reserved Secondary Body-CAN Interface']
    ]
  });

  const j2FinalY = (doc as any).lastAutoTable.finalY + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('6.1 Connector J3: Secondary Instrument Cluster Display Port (Standard Type-A HDMI 1.4b)', margin, j2FinalY);

  autoTable(doc, {
    startY: j2FinalY + 2.5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.2, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Pin', 'Signal', 'Type', 'Impedance / Routing', 'Description', 'Pin', 'Signal', 'Type', 'Impedance / Routing', 'Description']],
    body: [
      ['1', 'TMDS_DATA2_P', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 2 Positive (Red)', '11', 'TMDS_CLK_SHIELD', 'GROUND', 'GND Reference', 'Pixel Clock Ground Shield'],
      ['2', 'TMDS_DATA2_SHIELD', 'GROUND', 'GND Reference', 'Data Lane 2 Ground Shield', '12', 'TMDS_CLK_N', 'DIFF_IO', '100Ω Differential', 'HDMI Pixel Clock Negative'],
      ['3', 'TMDS_DATA2_N', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 2 Negative', '13', 'CEC', 'DIGITAL', 'Single-Ended', 'Consumer Electronics Control Bus'],
      ['4', 'TMDS_DATA1_P', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 1 Positive (Green)', '14', 'RESERVED_UTILITY', 'DIGITAL', 'Single-Ended', 'Cluster Display Power Enable Control'],
      ['5', 'TMDS_DATA1_SHIELD', 'GROUND', 'GND Reference', 'Data Lane 1 Ground Shield', '15', 'DDC_SCL', 'I2C_BUS', '3.3V Logic Clock', 'I2C Display Data Channel Clock (EDID)'],
      ['6', 'TMDS_DATA1_N', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 1 Negative', '16', 'DDC_SDA', 'I2C_BUS', '3.3V Logic Data', 'I2C Display Data Channel Data (EDID)'],
      ['7', 'TMDS_DATA0_P', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 0 Positive (Blue)', '17', 'DDC_CEC_GND', 'GROUND', 'GND Reference', 'DDC and CEC Ground Return Reference'],
      ['8', 'TMDS_DATA0_SHIELD', 'GROUND', 'GND Reference', 'Data Lane 0 Ground Shield', '18', 'HDMI_5V_PWR', 'POWER_OUT', '+5.0V @ 500mA', 'Display Power Rail w/ Current Limiter'],
      ['9', 'TMDS_DATA0_N', 'DIFF_IO', '100Ω Differential', 'HDMI Data Lane 0 Negative', '19', 'HOTPLUG_DETECT', 'DIGITAL_IN', '3.3V Active-High', 'Cluster Display Hot Plug Detect (HPD)'],
      ['10', 'TMDS_CLK_P', 'DIFF_IO', '100Ω Differential', 'HDMI Pixel Clock Positive (74.25MHz)', '—', '—', '—', '—', 'Amphenol 10029449-001RLF Gold-Plated']
    ]
  });

  // ==========================================
  // PAGE 7: SCHEMATIC NETLIST & CRITICAL INTERCONNECTS
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'Schematic Netlist & Critical Interconnect Matrix',
    'SECTION 7: NETLIST DEFINITIONS, VOLTAGE DOMAINS, DIFFERENTIAL PAIR MAPPINGS & ROUTING CONSTRAINTS',
    7,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('7.0 Critical Automotive Schematic Netlist & Interconnect Map', margin, y);

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Net Name', 'Net Classification', 'Voltage', 'Connected Nodes', 'PCB Layer', 'Automotive Constraint & Routing Rule']],
    body: [
      ['V_RAW_12V', 'POWER_UNPROTECTED', '+12.0 V', 'J1.1, D1.1, Q1.2', 'L1 / L6', 'Keep short (<15mm). Min 2.0mm trace width. Clamped by D1 TVS immediately at entry.'],
      ['V_PROT_12V', 'POWER_PROTECTED', '+11.8 V', 'Q1.3, L1.1, C1.1, U6.2', 'L4 Power Plane', 'Reverse polarity protected 12V bus. Minimum copper plane area: 180 mm².'],
      ['VCC_5V0_SYS', 'POWER_REGULATED', '+5.05 V', 'U6.4, L2.1, C2.1, U7.1, J2.6', 'L4 Power Plane', 'Primary buck output. Star routing to peripherals. Decoupling: 2x 22uF + 100nF at load.'],
      ['VBAT_3V8_SOC', 'POWER_REGULATED', '+3.80 V', 'U7.4, U1_PMIC.1', 'L4 Power Plane', 'Dedicated Unisoc PMIC feed. Low inductance plane. Maximum allowed DC resistance < 8 mΩ.'],
      ['VDD_3V3_MCU', 'POWER_REGULATED', '+3.30 V', 'U9.2, U2.2, U4.3, U8.1', 'L4 Power Plane', 'Galvanically isolated Micro-VCU logic power rail. Isolated from SoC ground ripple.'],
      ['CAN_HIGH', 'DIFFERENTIAL_PAIR', '2.5V - 3.5V', 'J1.4, R1.1, U4.7', 'L1 / L3', '120Ω Differential pair matched to CAN_LOW. Max intra-pair skew 1.0mm. Filtered by PESD1CAN.'],
      ['CAN_LOW', 'DIFFERENTIAL_PAIR', '1.5V - 2.5V', 'J1.5, R1.2, U4.6', 'L1 / L3', '120Ω Differential pair matched to CAN_HIGH. 120Ω split-termination resistor at PHY.'],
      ['USB_CDC_DP', 'DIFFERENTIAL_PAIR', '3.3V TTL', 'U2.19, U1.42', 'L1 Top Layer', '90Ω Differential pair connecting Micro-VCU telemetry stream to Android IVI host.'],
      ['USB_CDC_DM', 'DIFFERENTIAL_PAIR', '3.3V TTL', 'U2.20, U1.43', 'L1 Top Layer', '90Ω Differential pair. Routed directly over uninterrupted L2 ground plane.'],
      ['TMDS_CLK_P/N', 'DIFFERENTIAL_PAIR', '500 mVp-p', 'U3.10, J3.10', 'L1 Top Layer', '100Ω Differential pair for cluster pixel clock. Length match to ±0.2 mm. Zero via transitions.'],
      ['AHD_CAM_IN_POS', 'ANALOG_VIDEO', '1.0 Vp-p', 'J2.1, C14.1, U10.2', 'L1 Top Layer', '75Ω Characteristic impedance single-ended coplanar waveguide. Isolated from digital noise.'],
      ['ESP_CHIME_PWM', 'SAFETY_DIGITAL', '3.3V PWM', 'U2.12, R14.1, Q3.1', 'L3 Inner Signal', '2.4 kHz PWM chime control line. Direct pull-down to ensure silence during bootup.'],
      ['SYS_RESET_N', 'SUPERVISORY', '3.3V Logic', 'U8.3, U1.15, U2.14', 'L3 Inner Signal', 'Hardware reset line with 10k pull-up and 100nF filter capacitor. Debounced by supervisor.']
    ]
  });

  // Netlist generation info
  const netlistFinalY = (doc as any).lastAutoTable.finalY + 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Total net count in project database: 148 electrical nets, 42 power/ground subnets, 18 high-speed differential pairs. KiCad (.net) and Altium Designer (.net) netlist exports available in software bundle.',
    margin,
    netlistFinalY + 3
  );

  // ==========================================
  // PAGE 8: HARDWARE TEST POINTS & BRING-UP GUIDE
  // ==========================================
  doc.addPage('a4', 'landscape');
  renderHeader(
    'Hardware Test Points (TP1-TP25) & Bring-Up Specification',
    'SECTION 8: FACTORY BRING-UP TEST POINTS, TOLERANCES, OSCILLOSCOPE WAVEFORMS & CRITICAL SIGN-OFF CRITERIA',
    8,
    totalPages
  );

  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('8.0 Production Bring-Up Test Points & Verification Matrix', margin, y);

  autoTable(doc, {
    startY: y + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 6.8, cellPadding: 1.3, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['TP #', 'Signal Identifier', 'Subsystem', 'Location (mm)', 'Nominal Voltage', 'Acceptable Tolerance', 'Max Ripple', 'Measurement Tool & Verification Rule']],
    body: [
      ['TP1', 'BATT_RAW_IN', 'POWER', 'X=12.5, Y=92.0', '+12.0 V', '+9.0V to +16.0V', '<100 mVp-p', 'DC Voltmeter. Input cold resistance to GND must exceed 50 kΩ.'],
      ['TP2', 'VCC_12V_CLEAN', 'POWER', 'X=24.0, Y=86.5', '+11.8 V', '±0.3 V', '<50 mVp-p', 'Oscilloscope. Post P-MOSFET & LC filter clean battery voltage.'],
      ['TP3', 'VCC_5V0_SYS', 'POWER', 'X=42.0, Y=82.0', '+5.05 V', '±2% (4.95V - 5.15V)', '<25 mVp-p', 'Oscilloscope. Main Buck MPQ4436 switching at 400 kHz.'],
      ['TP4', 'VBAT_3V8_SOC', 'POWER', 'X=58.0, Y=70.0', '+3.80 V', '±1.5% (3.74V - 3.86V)', '<20 mVp-p', 'Oscilloscope. Dedicated Unisoc UIS7862S Core PMIC supply.'],
      ['TP5', 'VDD_3V3_MCU', 'POWER', 'X=82.0, Y=84.0', '+3.30 V', '±1.5% (3.25V - 3.35V)', '<15 mVp-p', 'Oscilloscope. ESP32-S3 Micro-VCU & CAN transceiver logic rail.'],
      ['TP6', 'VDD_1V8_LPDDR', 'POWER', 'X=72.0, Y=52.0', '+1.80 V', '±1.0% (1.78V - 1.82V)', '<10 mVp-p', 'Oscilloscope. LPDDR4X I/O rail and eMMC 5.1 Flash core.'],
      ['TP7', 'VDD_1V1_CORE', 'POWER', 'X=66.0, Y=44.0', '+1.10 V', '±1.0% (1.08V - 1.12V)', '<10 mVp-p', 'Oscilloscope. Unisoc CPU Core Buck Regulator output.'],
      ['TP8', 'SYS_RESET_N', 'CLOCK_RESET', 'X=50.0, Y=62.0', '+3.30 V', 'Logic High > 2.8V', 'N/A', 'Oscilloscope. Master reset line. Must stay low > 50ms upon power-up.'],
      ['TP9', 'XTAL_24M_OUT', 'CLOCK_RESET', 'X=60.0, Y=35.0', '1.2 Vp-p', '24.000 MHz ±20 ppm', 'Sinusoidal', 'Oscilloscope (1GHz probe). Primary SoC master system clock.'],
      ['TP10', 'XTAL_40M_ESP', 'CLOCK_RESET', 'X=95.0, Y=78.0', '1.8 Vp-p', '40.000 MHz ±10 ppm', 'Sinusoidal', 'Oscilloscope. ESP32-S3 Micro-VCU system oscillator.'],
      ['TP11', 'CAN_BUS_H_REC', 'MICRO_VCU', 'X=30.0, Y=76.0', '2.5V / 3.5V', '±0.2 V', 'Square Pulse', 'Oscilloscope (100MHz). CAN-H dominant/recessive levels.'],
      ['TP12', 'CAN_BUS_L_REC', 'MICRO_VCU', 'X=30.0, Y=72.0', '2.5V / 1.5V', '±0.2 V', 'Square Pulse', 'Oscilloscope (100MHz). CAN-L dominant/recessive levels.'],
      ['TP15', 'ESP_CHIME_PWM', 'AUDIO_SAFETY', 'X=102.0, Y=74.0', '3.3V Square', '2.0 kHz to 2.8 kHz', '50% Duty', 'Oscilloscope. Direct safety chime generator driving Q3 MOSFET.'],
      ['TP17', 'HDMI_CLK_DIFF', 'DISPLAY', 'X=150.0, Y=45.0', '500 mVp-p', '74.25 MHz (720p60)', 'Eye Mask', 'Oscilloscope (Differential Probe). Cluster video pixel clock.'],
      ['TP19', 'AHD_VIN', 'CAMERA', 'X=135.0, Y=85.0', '1.0 Vp-p', '±0.1 V (75Ω Term)', 'Sync Pulse', 'Oscilloscope. AHD 720p/1080p composite video carrier.'],
      ['TP25', 'WATCHDOG_KICK', 'SAFETY', 'X=84.0, Y=72.0', '3.3V Pulse', '1.0 Hz ±10%', '100ms Pulse', 'Oscilloscope. Supervisor watchdog periodic heartbeat strobe.']
    ]
  });

  // Vendor Sign-off Block
  const tpFinalY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, tpFinalY, pageWidth - (margin * 2), 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('HARDWARE VENDOR PRODUCTION SIGNOFF & COMPLIANCE MANDATE:', margin + 4, tpFinalY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text('1. 100% In-Circuit Test (ICT) of TP1 through TP8 required before first power application to avoid catastrophic BGA or PMIC damage.', margin + 4, tpFinalY + 10);
  doc.text('2. Thermal imaging inspection (FLIR / Keysight) under full CPU load (8 cores @ 100%) and 4x45W audio output: max junction temp < 85°C.', margin + 4, tpFinalY + 14);
  doc.text('3. Micro-VCU isolation verification: Measure > 500 VDC dielectric withstand resistance across 2.5mm barrier prior to harness mating.', margin + 4, tpFinalY + 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(2, 132, 199);
  doc.text('Vendor Lead Engineer Sign: ___________________________    Date: ____________    Batch Serial: ____________________', margin + 4, tpFinalY + 22);

  return doc;
}

// Node.js execution wrapper
if (process.argv[1] && process.argv[1].includes('generatePdfPackage')) {
  try {
    const doc = buildHardwarePdfDoc();
    const arrayBuffer = doc.output('arraybuffer');
    const buffer = Buffer.from(arrayBuffer);

    const publicDir = path.resolve('public');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }

    const file1 = path.join(publicDir, 'Ishmin_Cockpit_PCB_Harness_Schematic_Package.pdf');
    const file2 = path.join(publicDir, 'Ishmin_Cockpit_Hardware_Schematic_PCB_Harness.pdf');

    fs.writeFileSync(file1, buffer);
    fs.writeFileSync(file2, buffer);

    console.log(`[SUCCESS] PDF generated at:`);
    console.log(` - ${file1} (${(buffer.length / 1024).toFixed(1)} KB)`);
    console.log(` - ${file2} (${(buffer.length / 1024).toFixed(1)} KB)`);
  } catch (error) {
    console.error('[ERROR] Failed to generate PDF:', error);
    process.exit(1);
  }
}
