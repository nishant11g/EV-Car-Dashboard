/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Hardware Engineering PDF Downloader & Client Generator
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const STATIC_PDF_URL = '/Ishmin_Cockpit_PCB_Harness_Schematic_Package.pdf';
export const PDF_FILENAME = 'Ishmin_Cockpit_PCB_Harness_Schematic_Package.pdf';

/**
 * Initiates direct browser download of the engineering PDF document
 */
export async function downloadHardwarePdf(): Promise<void> {
  try {
    // Attempt direct download of pre-generated static PDF
    const response = await fetch(STATIC_PDF_URL, { method: 'HEAD' });
    if (response.ok) {
      const link = document.createElement('a');
      link.href = STATIC_PDF_URL;
      link.download = PDF_FILENAME;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
  } catch (e) {
    console.warn('Direct static PDF fetch failed, falling back to client-side generation', e);
  }

  // Fallback: Client-side jsPDF generation
  generateClientSideHardwarePdf();
}

/**
 * Generates the full 8-page hardware engineering document on the client
 */
export function generateClientSideHardwarePdf(): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 14;

  const renderHeader = (title: string, subtitle: string, pageNum: number, totalPages: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 18, 'F');

    doc.setFillColor(2, 132, 199);
    doc.rect(0, 18, pageWidth, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('ISHMIN MOTORS EV COCKPIT', margin, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(186, 230, 253);
    doc.text(` |  ${title.toUpperCase()}`, margin + 64, 11);

    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`DOC: IM-EV-HBR-2026-004-R2  |  REV 2.5  |  AEC-Q100 CLASS 2`, pageWidth - margin, 11, { align: 'right' });

    doc.setFillColor(241, 245, 249);
    doc.rect(0, 19.5, pageWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(subtitle, margin, 25);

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

  // PAGE 1: SCHEMATIC TOPOLOGY
  renderHeader('Schematic Topology & 3-in-1 Architecture', 'SECTION 1: HIGH-LEVEL HARDWARE INTERCONNECTS & FAIL-SAFE ISOLATION', 1, totalPages);
  let y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1.0 System Schematic Topology & Block Diagram', margin, y);

  autoTable(doc, {
    startY: y + 5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Interface / Bus', 'Source Component', 'Destination', 'Signal Net Names', 'Voltage / Protocol', 'Isolation & Fail-Safe Rule']],
    body: [
      ['CAN 2.0B Vehicle Bus', 'J1 (Pins 4, 5)', 'U4 TJA1051T PHY -> U2 ESP32', 'CAN_HIGH, CAN_LOW, CAN_TXD, CAN_RXD', '5V Diff / 500 kbps / 120Ω Term', 'Galvanic optocoupler + TVS PESD1CAN. Direct to Micro-VCU.'],
      ['Low-SoC Warning System', 'BMS CAN 0x100', 'U2 ESP32-S3 -> BZ1 & Android', 'BMS_SOC_CAN_ALERT, ESP_CHIME_PWM', '3.3V INTR (<10ms) -> 85dB Chime', '15% SoC HighPriorityAlert, 2% drop alerts, <9% UI dismiss lockout.'],
      ['Snap Station Telematics', 'U13 Quectel EC25-E', 'U1 Unisoc SoC & Active GNSS', 'RF_GNSS_LNA_IN, LTE_MODEM_UART', '4G Cat-4 + GPS/GLO 3.3V Bias', 'Retrofit Coroutine API for station locator; U14 IMU dead reckoning fallback.'],
      ['Battery Swap Interlock', 'J2 Pin 20 Dock Latch', 'U15 TLP2362 Opto -> U2 ESP32', 'SWAP_LATCH_SENSE_IN, SWAP_DETECT', '0V/12V Active Low (10ms debounce)', '2500V RMS isolated mechanical latch detect; resets low-battery alert flags.'],
      ['Audio Auto-Ducking', 'U1 SoC / Voice Call', 'Q4 2N7002K -> U7 TDA7851L', 'AUDIO_DUCK_MUTE_CTRL, AMP_MUTE_N', '3.3V Gate -> Fast Mute (<35ms)', 'Ducks Level 2 Music by -20dB during Level 3 Phone Calls and Safety Chimes.'],
      ['SoC <-> VCU Interlink', 'U2 ESP32-S3', 'U1 Unisoc UIS7862S', 'USB_CDC_DP, USB_CDC_DM, ESP_IRQ_N', '3.3V USB CDC-ACM (12 Mbps)', 'Decoupled USB bridge; SoC crash does not impair VCU CAN state machine.'],
      ['Cluster HDMI Video', 'U1 UIS7862S (HDMI)', 'U3 PTN3360B -> J3 HDMI Out', 'TMDS_CLK_P/N, TMDS_D0..2_P/N, DDC_SCL/SDA', '100Ω Differential / 74.25 MHz', 'Dedicated LDO rail; Semtech RClamp0524P ultra-low capacitance ESD.'],
      ['AHD Reverse Video', 'J2 (Pins 1, 2)', 'NVP6124B -> U1 MIPI-CSI', 'AHD_CAM_IN_POS, AHD_CAM_GND', '1.0 Vp-p 75Ω Composite', 'Reverse gear interrupt wakes video decoding pipeline in < 300 ms.'],
      ['AIS-071 Safety Chime', 'U2 ESP32-S3 GPIO12', 'Q3 MOSFET -> J1 Pin 10', 'ESP_CHIME_PWM, BUZZER_EXT_OUT', '3.3V PWM (2.4 kHz) -> 12V 85dB', 'Direct hardware override: Over-speed, Door-ajar, Seatbelt chime guaranteed.'],
      ['Primary Power Feed', 'J1 (Pins 1, 2, 3)', 'D1 TVS -> Q1 FET -> U6 Buck', 'V_RAW_12V, V_PROT_12V, VCC_5V0_SYS', '12V Automotive (+6V to +36V)', 'ISO 7637-2 Pulse 1 (-100V) & Pulse 5a (+87V load dump) suppression.']
    ]
  });

  // PAGE 2: 6-LAYER STACKUP
  doc.addPage('a4', 'landscape');
  renderHeader('6-Layer Automotive PCB Stackup & Controlled Impedance', 'SECTION 2: LAYER STRUCTURAL DETAILS, COPPER WEIGHTS & IMPEDANCE SPECIFICATION', 2, totalPages);
  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2.0 Automotive Grade 6-Layer Symmetrical Stackup Matrix', margin, y);

  autoTable(doc, {
    startY: y + 5,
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

  // PAGE 3: PCB PLACEMENT MAP
  doc.addPage('a4', 'landscape');
  renderHeader('Circuit PCB Component Placement Map', 'SECTION 3: 178 x 102 MM AUTOMOTIVE 2-DIN MECHANICAL OUTLINE & SMT ZONES', 3, totalPages);
  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3.0 Visual PCB Placement Map (178.00 mm x 102.00 mm Standard 2-DIN)', margin, y);

  const pcbX0 = margin + 15;
  const pcbY0 = y + 5;
  const pcbW = 178 * 1.2;
  const pcbH = 102 * 1.2;

  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(56, 189, 248);
  doc.setLineWidth(0.6);
  doc.roundedRect(pcbX0, pcbY0, pcbW, pcbH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('ISHMIN MOTORS 2-DIN AUTOMOTIVE PCB (178mm x 102mm)', pcbX0 + 10, pcbY0 + 12);

  // PAGE 5: HARNESS J1
  doc.addPage('a4', 'landscape');
  renderHeader('Harness Pinouts: Connector J1 (Main Automotive ISO 16-Pin)', 'SECTION 5: PRIMARY VEHICLE POWER, CAN 2.0B POWERTRAIN, HARDWARE INTERRUPTS & AUDIO', 5, totalPages);
  y = 33;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('5.0 Connector J1: Main Automotive ISO 16-Pin Power & Vehicle Harness (TE 1-967616-1)', margin, y);

  autoTable(doc, {
    startY: y + 4,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.6, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Pin #', 'Signal Identifier', 'Electrical Type', 'Wire Gauge (AWG / mm²)', 'Insulation Color', 'Automotive Function & Interface Description']],
    body: [
      ['Pin 1', 'BATT_12V_PERM', 'POWER_IN', '16 AWG (1.3 mm²)', 'Yellow', 'Permanent +12V Battery Feed (ISO 7637-2 protected). Powers RTC, sleep memory & Micro-VCU.'],
      ['Pin 2', 'ACC_IGNITION_IN', 'POWER_IN', '18 AWG (0.8 mm²)', 'Red', 'Switched +12V Ignition / Accessory feed. Wakes up primary IVI and cluster display subsystems.'],
      ['Pin 3', 'CHASSIS_GND', 'GROUND', '16 AWG (1.3 mm²)', 'Black', 'Primary Chassis Vehicle Ground Return. Connects directly to vehicle unibody metal reference.'],
      ['Pin 4', 'CAN_HIGH', 'CAN_BUS', '20 AWG Twisted Pair', 'Yellow / Black', 'Vehicle Powertrain CAN 2.0B Differential High (500 kbps, 120Ω line termination).'],
      ['Pin 5', 'CAN_LOW', 'CAN_BUS', '20 AWG Twisted Pair', 'Green / Black', 'Vehicle Powertrain CAN 2.0B Differential Low (500 kbps, 120Ω line termination).'],
      ['Pin 6', 'REVERSE_GEAR_TRIG', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Orange / White', '+12V Active-High Input for Instant Reverse Camera Trigger (wakes video pipeline in < 300 ms).'],
      ['Pin 7', 'ILLUMINATION_IN', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Orange', '+12V Headlight Sense for Night-Mode Backlight Dimming and UI dark theme auto-switching.'],
      ['Pin 8', 'SPEED_PULSE_IN', 'DIGITAL_IO', '22 AWG (0.35 mm²)', 'Pink', 'Wheel Speed Pulse (VSS) Hardware Interrupt for Dead Reckoning GPS assistance in tunnels.'],
      ['Pin 9', 'BRAKE_PEDAL_TRIG', 'DIGITAL_IO', '20 AWG (0.5 mm²)', 'Brown', 'Brake Pedal Switch Signal for AIS-071 Emergency Brake Warning and regenerative braking audio.'],
      ['Pin 10', 'BUZZER_EXT_OUT', 'AUDIO_PWR', '20 AWG (0.5 mm²)', 'Purple', 'Dedicated AIS-071 85dB Safety Buzzer / Chime Direct Output. Driven directly by Micro-VCU.'],
      ['Pin 11', 'SPK_FL_POS', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'White', 'Front Left Speaker Output (+) from TDA7851L Quad Bridge Amplifier (45W peak into 4Ω).'],
      ['Pin 12', 'SPK_FL_NEG', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'White / Black', 'Front Left Speaker Output (-) from TDA7851L Quad Bridge Amplifier.'],
      ['Pin 13', 'SPK_FR_POS', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'Gray', 'Front Right Speaker Output (+) from TDA7851L Quad Bridge Amplifier (45W peak into 4Ω).'],
      ['Pin 14', 'SPK_FR_NEG', 'AUDIO_OUT', '18 AWG (0.8 mm²)', 'Gray / Black', 'Front Right Speaker Output (-) from TDA7851L Quad Bridge Amplifier.'],
      ['Pin 15', 'STEERING_SWC_KEY1', 'ANALOG_IN', '22 AWG (0.35 mm²)', 'Brown / Black', 'Resistive Steering Wheel Control Input 1 (ADC Channel with software-programmable ladder).'],
      ['Pin 16', 'STEERING_SWC_KEY2', 'ANALOG_IN', '22 AWG (0.35 mm²)', 'Brown / White', 'Resistive Steering Wheel Control Input 2 (ADC Channel with software-programmable ladder).']
    ]
  });

  doc.save(PDF_FILENAME);
}
