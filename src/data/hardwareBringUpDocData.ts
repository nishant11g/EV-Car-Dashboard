/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Hardware Bring-Up Specification & Requirement Generator
 * Reference: RFQ-IMPL-AUTO-2026-004-R2 (Section 2, 3, 4, 5, 6, 7 & Appendix)
 * Automotive Standard: AEC-Q100, IPC-A-610 Class 2, ISO 7637-2, ISO 16750-2, AIS-071
 */

import { CIRCUIT_COMPONENTS, CIRCUIT_NETS, PCB_6LAYER_STACKUP, generateKiCadNetlist, generateBomCsv, generatePickAndPlaceCsv } from './circuitNetlist';
import { DISPLAY_HARDWARE_SPECS } from './displayHardwareConfig';

export interface BringUpPhase {
  phaseId: string;
  name: string;
  category: 'SAFETY_CHECK' | 'POWER_STAGE' | 'CLOCK_RESET' | 'MICRO_VCU' | 'SOC_FLASH' | 'DISPLAY_VIDEO' | 'AHD_CAMERA' | 'AUDIO_SAFETY' | 'RF_WIRELESS' | 'THERMAL_STRESS';
  prerequisites: string;
  toolsRequired: string[];
  durationMinutes: number;
  steps: {
    stepNumber: number;
    title: string;
    instructions: string;
    expectedMeasurement: string;
    passCondition: string;
    failAction: string;
  }[];
}

export interface HardwareTestPoint {
  tpNumber: string;
  signalName: string;
  subsystem: string;
  locationMm: string;
  nominalVoltage: string;
  tolerance: string;
  maxRipple: string;
  measurementType: 'DC_VOLTMETER' | 'OSCILLOSCOPE' | 'LOGIC_ANALYZER' | 'SPECTRUM_ANALYZER';
  notes: string;
}

export interface ConnectorPinout {
  connectorName: string;
  connectorType: string;
  matingPartNumber: string;
  location: string;
  pins: {
    pinNumber: number;
    pinName: string;
    type: 'POWER' | 'GROUND' | 'ANALOG' | 'CAN_BUS' | 'DIGITAL_IO' | 'AUDIO' | 'VIDEO' | 'RF';
    wireGauge: string;
    color: string;
    functionDescription: string;
  }[];
}

export const CONNECTOR_PINOUTS: ConnectorPinout[] = [
  {
    connectorName: 'J1: Main Automotive ISO 16-Pin Power & Vehicle Harness',
    connectorType: 'TE Connectivity MCP 2.8 / 1.5 Series (16-Way Sealed Automotive Plug)',
    matingPartNumber: 'TE 1-967616-1 / Housing 1-967624-1',
    location: 'Rear PCB Edge, Top-Left (X=15mm, Y=90mm)',
    pins: [
      { pinNumber: 1, pinName: 'BATT_12V_PERM', type: 'POWER', wireGauge: '16 AWG (1.3 mm²)', color: 'Yellow', functionDescription: 'Continuous Unswitched 12V Battery Feed (ISO 7637-2 protected)' },
      { pinNumber: 2, pinName: 'ACC_IGNITION_IN', type: 'POWER', wireGauge: '18 AWG (0.8 mm²)', color: 'Red', functionDescription: 'Switched 12V Ignition / Accessory Line (Triggers Power Sequence)' },
      { pinNumber: 3, pinName: 'CHASSIS_GND', type: 'GROUND', wireGauge: '16 AWG (1.3 mm²)', color: 'Black', functionDescription: 'Primary Chassis Vehicle Ground Return' },
      { pinNumber: 4, pinName: 'CAN_HIGH', type: 'CAN_BUS', wireGauge: '20 AWG Twisted Pair', color: 'Yellow/Black', functionDescription: 'Vehicle Powertrain CAN 2.0B Differential High (500 kbps, 120Ω)' },
      { pinNumber: 5, pinName: 'CAN_LOW', type: 'CAN_BUS', wireGauge: '20 AWG Twisted Pair', color: 'Green/Black', functionDescription: 'Vehicle Powertrain CAN 2.0B Differential Low (500 kbps, 120Ω)' },
      { pinNumber: 6, pinName: 'REVERSE_GEAR_TRIG', type: 'DIGITAL_IO', wireGauge: '20 AWG (0.5 mm²)', color: 'Orange/White', functionDescription: '+12V Active-High Input for Instant Reverse Camera Trigger (<300ms)' },
      { pinNumber: 7, pinName: 'ILLUMINATION_IN', type: 'DIGITAL_IO', wireGauge: '20 AWG (0.5 mm²)', color: 'Orange', functionDescription: '+12V Headlight Sense for Night-Mode Backlight Dimming' },
      { pinNumber: 8, pinName: 'SPEED_PULSE_IN', type: 'DIGITAL_IO', wireGauge: '22 AWG (0.35 mm²)', color: 'Pink', functionDescription: 'Wheel Speed Pulse (VSS) Hardware Interrupt for Dead Reckoning' },
      { pinNumber: 9, pinName: 'BRAKE_PEDAL_TRIG', type: 'DIGITAL_IO', wireGauge: '20 AWG (0.5 mm²)', color: 'Brown', functionDescription: 'Brake Switch Signal for AIS-071 Emergency Brake Override' },
      { pinNumber: 10, pinName: 'BUZZER_EXT_OUT', type: 'AUDIO', wireGauge: '20 AWG (0.5 mm²)', color: 'Purple', functionDescription: 'Dedicated AIS-071 85dB Safety Buzzer / Chime Direct Output' },
      { pinNumber: 11, pinName: 'SPK_FL_POS', type: 'AUDIO', wireGauge: '18 AWG (0.8 mm²)', color: 'White', functionDescription: 'Front Left Speaker Output (+) from TDA7851L Amplifier' },
      { pinNumber: 12, pinName: 'SPK_FL_NEG', type: 'AUDIO', wireGauge: '18 AWG (0.8 mm²)', color: 'White/Black', functionDescription: 'Front Left Speaker Output (-) from TDA7851L Amplifier' },
      { pinNumber: 13, pinName: 'SPK_FR_POS', type: 'AUDIO', wireGauge: '18 AWG (0.8 mm²)', color: 'Gray', functionDescription: 'Front Right Speaker Output (+) from TDA7851L Amplifier' },
      { pinNumber: 14, pinName: 'SPK_FR_NEG', type: 'AUDIO', wireGauge: '18 AWG (0.8 mm²)', color: 'Gray/Black', functionDescription: 'Front Right Speaker Output (-) from TDA7851L Amplifier' },
      { pinNumber: 15, pinName: 'STEERING_SWC_KEY1', type: 'ANALOG', wireGauge: '22 AWG (0.35 mm²)', color: 'Brown/Black', functionDescription: 'Resistive Steering Wheel Control Input 1 (ADC Channel)' },
      { pinNumber: 16, pinName: 'STEERING_SWC_KEY2', type: 'ANALOG', wireGauge: '22 AWG (0.35 mm²)', color: 'Brown/White', functionDescription: 'Resistive Steering Wheel Control Input 2 (ADC Channel)' },
    ]
  },
  {
    connectorName: 'J2: 20-Pin Auxiliary Video, Camera & USB Harness',
    connectorType: 'Molex Micro-Fit 3.0 Dual Row 20-Circuit Automotive Connector',
    matingPartNumber: 'Molex 43025-2000 / Pins 43030-0001',
    location: 'Rear PCB Edge, Top-Right (X=140mm, Y=90mm)',
    pins: [
      { pinNumber: 1, pinName: 'AHD_CAM_IN_POS', type: 'VIDEO', wireGauge: 'RG-174 Coaxial Core', color: 'Yellow Coax', functionDescription: 'Analog High Definition (AHD 720p/1080p) Video Input (+)' },
      { pinNumber: 2, pinName: 'AHD_CAM_GND', type: 'GROUND', wireGauge: 'RG-174 Shield', color: 'Shield Braid', functionDescription: 'Camera Video Ground & Coaxial Shield Return' },
      { pinNumber: 3, pinName: 'CAM_PWR_12V_OUT', type: 'POWER', wireGauge: '20 AWG (0.5 mm²)', color: 'Red/White', functionDescription: 'Filtered +12V Camera Power Output (Switched with Reverse Gear)' },
      { pinNumber: 4, pinName: 'USB_OTG_DP', type: 'DIGITAL_IO', wireGauge: '24 AWG Shielded Pair', color: 'Green', functionDescription: 'USB 2.0 Host / Flashing Port D+ (90Ω Differential)' },
      { pinNumber: 5, pinName: 'USB_OTG_DM', type: 'DIGITAL_IO', wireGauge: '24 AWG Shielded Pair', color: 'White', functionDescription: 'USB 2.0 Host / Flashing Port D- (90Ω Differential)' },
      { pinNumber: 6, pinName: 'USB_OTG_VBUS', type: 'POWER', wireGauge: '20 AWG (0.5 mm²)', color: 'Red', functionDescription: '+5.0V USB VBUS (Current Limited to 2.1A for CarPlay/AA Phone Charging)' },
      { pinNumber: 7, pinName: 'USB_OTG_GND', type: 'GROUND', wireGauge: '20 AWG (0.5 mm²)', color: 'Black', functionDescription: 'USB Port Ground Return' },
      { pinNumber: 8, pinName: 'USB2_HOST_DP', type: 'DIGITAL_IO', wireGauge: '24 AWG Shielded Pair', color: 'Green/Blue', functionDescription: 'Secondary USB 2.0 Port D+ for Telemetry Flash Drive / Dashcam' },
      { pinNumber: 9, pinName: 'USB2_HOST_DM', type: 'DIGITAL_IO', wireGauge: '24 AWG Shielded Pair', color: 'White/Blue', functionDescription: 'Secondary USB 2.0 Port D- for Telemetry Flash Drive / Dashcam' },
      { pinNumber: 10, pinName: 'USB2_HOST_VBUS', type: 'POWER', wireGauge: '20 AWG (0.5 mm²)', color: 'Red/Blue', functionDescription: '+5.0V USB2 VBUS Output (1.0A Max)' },
      { pinNumber: 11, pinName: 'ESP_UART_TXD', type: 'DIGITAL_IO', wireGauge: '26 AWG', color: 'Blue', functionDescription: 'Micro-VCU Diagnostic Console TX (115200 Baud, 3.3V Logic)' },
      { pinNumber: 12, pinName: 'ESP_UART_RXD', type: 'DIGITAL_IO', wireGauge: '26 AWG', color: 'Violet', functionDescription: 'Micro-VCU Diagnostic Console RX (115200 Baud, 3.3V Logic)' },
      { pinNumber: 13, pinName: 'ESP_BOOT0_PROG', type: 'DIGITAL_IO', wireGauge: '26 AWG', color: 'Gray', functionDescription: 'Micro-VCU Bootstrap Mode Pin (Low = UART Download / Bootloader)' },
      { pinNumber: 14, pinName: 'ESP_RESET_N', type: 'DIGITAL_IO', wireGauge: '26 AWG', color: 'Orange', functionDescription: 'Micro-VCU Hardware Reset Input (Active Low with 10k Pull-Up)' },
      { pinNumber: 15, pinName: 'MIC_EXT_POS', type: 'AUDIO', wireGauge: '24 AWG Shielded Core', color: 'Black Coax', functionDescription: 'External Handsfree Microphone Positive Input (with 2.5V Bias)' },
      { pinNumber: 16, pinName: 'MIC_EXT_NEG', type: 'AUDIO', wireGauge: '24 AWG Shield Return', color: 'Braid Shield', functionDescription: 'External Handsfree Microphone Ground Return' },
      { pinNumber: 17, pinName: 'LINE_OUT_SUB_POS', type: 'AUDIO', wireGauge: '22 AWG', color: 'Green', functionDescription: 'RCA Subwoofer Low-Pass Line Level Pre-Amp Output (+)' },
      { pinNumber: 18, pinName: 'LINE_OUT_SUB_GND', type: 'GROUND', wireGauge: '22 AWG', color: 'Black', functionDescription: 'Subwoofer Audio Signal Ground Return' },
      { pinNumber: 19, pinName: 'AMP_REMOTE_OUT', type: 'DIGITAL_IO', wireGauge: '22 AWG', color: 'Blue/White', functionDescription: '+12V Switched 500mA Trigger to Wake External Audio Amplifier' },
      { pinNumber: 20, pinName: 'BATT_SWAP_SENSE_IN', type: 'DIGITAL_IO', wireGauge: '20 AWG (0.5 mm²)', color: 'Yellow/Red', functionDescription: 'Swappable Battery Pack Mechanical Dock Interlock Switch (Optoisolated, triggers swap reset)' }
    ]
  },
  {
    connectorName: 'J3: Secondary Instrument Cluster Display Video & Backlight Port',
    connectorType: 'Standard Type-A HDMI 1.4b Female Connector with Gold Plating (or 40-Pin 0.5mm FFC)',
    matingPartNumber: 'Amphenol 10029449-001RLF / Molex 502585-4070',
    location: 'Right PCB Edge (X=175mm, Y=45mm)',
    pins: [
      { pinNumber: 1, pinName: 'TMDS_DATA2_P', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 2 Positive (Cluster Red Channel)' },
      { pinNumber: 2, pinName: 'TMDS_DATA2_SHIELD', type: 'GROUND', wireGauge: 'Plane', color: 'Internal', functionDescription: 'Data Lane 2 Shield Ground' },
      { pinNumber: 3, pinName: 'TMDS_DATA2_N', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 2 Negative' },
      { pinNumber: 4, pinName: 'TMDS_DATA1_P', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 1 Positive (Cluster Green Channel)' },
      { pinNumber: 5, pinName: 'TMDS_DATA1_SHIELD', type: 'GROUND', wireGauge: 'Plane', color: 'Internal', functionDescription: 'Data Lane 1 Shield Ground' },
      { pinNumber: 6, pinName: 'TMDS_DATA1_N', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 1 Negative' },
      { pinNumber: 7, pinName: 'TMDS_DATA0_P', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 0 Positive (Cluster Blue Channel)' },
      { pinNumber: 8, pinName: 'TMDS_DATA0_SHIELD', type: 'GROUND', wireGauge: 'Plane', color: 'Internal', functionDescription: 'Data Lane 0 Shield Ground' },
      { pinNumber: 9, pinName: 'TMDS_DATA0_N', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Data Lane 0 Negative' },
      { pinNumber: 10, pinName: 'TMDS_CLK_P', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Pixel Clock Positive (74.25 MHz for 720p60)' },
      { pinNumber: 11, pinName: 'TMDS_CLK_SHIELD', type: 'GROUND', wireGauge: 'Plane', color: 'Internal', functionDescription: 'Pixel Clock Shield Ground' },
      { pinNumber: 12, pinName: 'TMDS_CLK_N', type: 'VIDEO', wireGauge: '100Ω Differential', color: 'Internal', functionDescription: 'HDMI Pixel Clock Negative' },
      { pinNumber: 13, pinName: 'CEC', type: 'DIGITAL_IO', wireGauge: 'Single Ended', color: 'Internal', functionDescription: 'Consumer Electronics Control Single-Wire Bus' },
      { pinNumber: 14, pinName: 'RESERVED_UTILITY', type: 'DIGITAL_IO', wireGauge: 'Single Ended', color: 'Internal', functionDescription: 'Utility Line / Display Power Control' },
      { pinNumber: 15, pinName: 'DDC_SCL', type: 'DIGITAL_IO', wireGauge: 'I2C Clock', color: 'Internal', functionDescription: 'Display Data Channel I2C Clock for EDID Read' },
      { pinNumber: 16, pinName: 'DDC_SDA', type: 'DIGITAL_IO', wireGauge: 'I2C Data', color: 'Internal', functionDescription: 'Display Data Channel I2C Data for EDID Read' },
      { pinNumber: 17, pinName: 'DDC_CEC_GND', type: 'GROUND', wireGauge: 'Ground', color: 'Internal', functionDescription: 'Ground Reference for DDC and CEC' },
      { pinNumber: 18, pinName: 'HDMI_5V_PWR', type: 'POWER', wireGauge: 'Power Rail', color: 'Internal', functionDescription: '+5.0V Current-Limited Display Power (500mA)' },
      { pinNumber: 19, pinName: 'HOTPLUG_DETECT', type: 'DIGITAL_IO', wireGauge: 'Active High', color: 'Internal', functionDescription: 'Hot Plug Detect (HPD) Input from Cluster LCD Controller' }
    ]
  }
];

export const HARDWARE_TEST_POINTS: HardwareTestPoint[] = [
  { tpNumber: 'TP1', signalName: 'BATT_RAW_IN', subsystem: 'POWER', locationMm: 'X=12.5, Y=92.0', nominalVoltage: '+12.0 V', tolerance: '9.0V to 16.0V', maxRipple: '<100 mVp-p', measurementType: 'DC_VOLTMETER', notes: 'Vehicle battery input before TVS suppression' },
  { tpNumber: 'TP2', signalName: 'VCC_12V_CLEAN', subsystem: 'POWER', locationMm: 'X=24.0, Y=86.5', nominalVoltage: '+11.8 V', tolerance: '±0.3 V', maxRipple: '<50 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'Post P-MOSFET reverse protection & LC filter' },
  { tpNumber: 'TP3', signalName: 'VCC_5V0_SYS', subsystem: 'POWER', locationMm: 'X=42.0, Y=82.0', nominalVoltage: '+5.05 V', tolerance: '±2% (4.95V - 5.15V)', maxRipple: '<25 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'Main Buck Converter MPQ4436 output (8A continuous)' },
  { tpNumber: 'TP4', signalName: 'VBAT_3V8_SOC', subsystem: 'POWER', locationMm: 'X=58.0, Y=70.0', nominalVoltage: '+3.80 V', tolerance: '±1.5% (3.74V - 3.86V)', maxRipple: '<20 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'Dedicated Unisoc UIS7862S Core PMIC supply' },
  { tpNumber: 'TP5', signalName: 'VDD_3V3_MCU', subsystem: 'POWER', locationMm: 'X=82.0, Y=84.0', nominalVoltage: '+3.30 V', tolerance: '±1.5% (3.25V - 3.35V)', maxRipple: '<15 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'ESP32-S3 Micro-VCU & CAN Transceiver logic rail' },
  { tpNumber: 'TP6', signalName: 'VDD_1V8_LPDDR', subsystem: 'POWER', locationMm: 'X=72.0, Y=52.0', nominalVoltage: '+1.80 V', tolerance: '±1.0% (1.78V - 1.82V)', maxRipple: '<10 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'LPDDR4X I/O rail and eMMC 5.1 Flash core' },
  { tpNumber: 'TP7', signalName: 'VDD_1V1_CORE', subsystem: 'POWER', locationMm: 'X=66.0, Y=44.0', nominalVoltage: '+1.10 V', tolerance: '±1.0% (1.08V - 1.12V)', maxRipple: '<10 mVp-p', measurementType: 'OSCILLOSCOPE', notes: 'Unisoc CPU Core Buck Regulator output' },
  { tpNumber: 'TP8', signalName: 'SYS_RESET_N', subsystem: 'CLOCK_RESET', locationMm: 'X=50.0, Y=62.0', nominalVoltage: '+3.30 V', tolerance: 'Logic High > 2.8V', maxRipple: 'N/A', measurementType: 'OSCILLOSCOPE', notes: 'Master hardware reset line. Must stay low > 50ms upon power-up' },
  { tpNumber: 'TP9', signalName: 'XTAL_24M_OUT', subsystem: 'CLOCK_RESET', locationMm: 'X=60.0, Y=35.0', nominalVoltage: '1.2 Vp-p', tolerance: '24.000 MHz ±20 ppm', maxRipple: 'Sinusoidal', measurementType: 'OSCILLOSCOPE', notes: 'Primary SoC master system clock oscillator' },
  { tpNumber: 'TP10', signalName: 'XTAL_40M_ESP', subsystem: 'CLOCK_RESET', locationMm: 'X=95.0, Y=78.0', nominalVoltage: '1.8 Vp-p', tolerance: '40.000 MHz ±10 ppm', maxRipple: 'Sinusoidal', measurementType: 'OSCILLOSCOPE', notes: 'ESP32-S3 Micro-VCU system oscillator' },
  { tpNumber: 'TP11', signalName: 'CAN_BUS_H_REC', subsystem: 'MICRO_VCU', locationMm: 'X=30.0, Y=76.0', nominalVoltage: '2.5V (Recessive) / 3.5V (Dom)', tolerance: '±0.2 V', maxRipple: 'Square Pulse', measurementType: 'OSCILLOSCOPE', notes: 'Differential CAN-H bus line with 120Ω termination' },
  { tpNumber: 'TP12', signalName: 'CAN_BUS_L_REC', subsystem: 'MICRO_VCU', locationMm: 'X=30.0, Y=72.0', nominalVoltage: '2.5V (Recessive) / 1.5V (Dom)', tolerance: '±0.2 V', maxRipple: 'Square Pulse', measurementType: 'OSCILLOSCOPE', notes: 'Differential CAN-L bus line with 120Ω termination' },
  { tpNumber: 'TP13', signalName: 'CAN_TXD_MCU', subsystem: 'MICRO_VCU', locationMm: 'X=88.0, Y=80.0', nominalVoltage: '3.3V TTL', tolerance: '0V to 3.3V', maxRipple: '<5ns rise/fall', measurementType: 'LOGIC_ANALYZER', notes: 'ESP32-S3 TWAI CAN controller transmit line' },
  { tpNumber: 'TP14', signalName: 'CAN_RXD_MCU', subsystem: 'MICRO_VCU', locationMm: 'X=88.0, Y=82.0', nominalVoltage: '3.3V TTL', tolerance: '0V to 3.3V', maxRipple: '<5ns rise/fall', measurementType: 'LOGIC_ANALYZER', notes: 'ESP32-S3 TWAI CAN controller receive line from TJA1051' },
  { tpNumber: 'TP15', signalName: 'ESP_CHIME_PWM', subsystem: 'AUDIO_SAFETY', locationMm: 'X=102.0, Y=74.0', nominalVoltage: '3.3V Square', tolerance: '2.0 kHz to 2.8 kHz', maxRipple: '50% Duty Cycle', measurementType: 'OSCILLOSCOPE', notes: 'Direct safety chime generator driving Q3 MOSFET buzzer' },
  { tpNumber: 'TP16', signalName: 'USB_CDC_DP', subsystem: 'MICRO_VCU', locationMm: 'X=76.0, Y=65.0', nominalVoltage: '3.3V Differential', tolerance: '±0.2 V', maxRipple: 'Eye Diagram', measurementType: 'OSCILLOSCOPE', notes: 'High-speed serial telemetry stream bridge to Android host' },
  { tpNumber: 'TP17', signalName: 'HDMI_CLK_DIFF', subsystem: 'DISPLAY_VIDEO', locationMm: 'X=150.0, Y=45.0', nominalVoltage: '500 mVp-p', tolerance: '74.25 MHz (720p60)', maxRipple: 'Clean Eye Mask', measurementType: 'OSCILLOSCOPE', notes: 'Cluster secondary video pixel clock differential pair' },
  { tpNumber: 'TP18', signalName: 'MIPI_CLK_DIFF', subsystem: 'DISPLAY_VIDEO', locationMm: 'X=115.0, Y=25.0', nominalVoltage: '200 mVp-p', tolerance: '480 Mbps/lane', maxRipple: 'D-PHY Spec', measurementType: 'OSCILLOSCOPE', notes: 'Primary 10.1" IVI touchscreen MIPI D-PHY differential clock' },
  { tpNumber: 'TP19', signalName: 'AHD_VIN_COMPOSITE', subsystem: 'AHD_CAMERA', locationMm: 'X=135.0, Y=85.0', nominalVoltage: '1.0 Vp-p (75Ω)', tolerance: '±0.1 V', maxRipple: 'AHD Sync Pulse', measurementType: 'OSCILLOSCOPE', notes: 'AHD 720p/1080p camera video carrier into decoder IC' },
  { tpNumber: 'TP20', signalName: 'REV_GEAR_SENSE', subsystem: 'AHD_CAMERA', locationMm: 'X=128.0, Y=78.0', nominalVoltage: '+12.0 V / 0.0 V', tolerance: '>8.0V for Active', maxRipple: 'Debounced', measurementType: 'DC_VOLTMETER', notes: 'Reverse trigger sensing line going to hardware interrupt GPIO' },
  { tpNumber: 'TP21', signalName: 'AUDIO_AMP_MUTE_N', subsystem: 'AUDIO_SAFETY', locationMm: 'X=160.0, Y=15.0', nominalVoltage: '+3.30 V', tolerance: 'Logic High (Unmuted)', maxRipple: 'N/A', measurementType: 'DC_VOLTMETER', notes: 'TDA7851L hardware mute/standby pin' },
  { tpNumber: 'TP22', signalName: 'WIFI_RF_ANT1', subsystem: 'RF_WIRELESS', locationMm: 'X=165.0, Y=85.0', nominalVoltage: '50Ω Impedance', tolerance: '2.4G & 5.0G Band', maxRipple: '< -10 dB Return Loss', measurementType: 'SPECTRUM_ANALYZER', notes: 'Wi-Fi 802.11ac / Bluetooth antenna port 1' },
  { tpNumber: 'TP23', signalName: 'GPS_LNA_RF_IN', subsystem: 'RF_WIRELESS', locationMm: 'X=165.0, Y=70.0', nominalVoltage: '+3.3V Phantom Pwr', tolerance: '1575.42 MHz', maxRipple: '< 2.0 dB NF', measurementType: 'SPECTRUM_ANALYZER', notes: 'Active GNSS antenna port with 3.3V bias-T injection' },
  { tpNumber: 'TP24', signalName: 'EMMC_CLK', subsystem: 'SOC_FLASH', locationMm: 'X=68.0, Y=58.0', nominalVoltage: '1.8V Square', tolerance: '200 MHz (HS400)', maxRipple: '<1ns Jitter', measurementType: 'OSCILLOSCOPE', notes: '64GB eMMC 5.1 high-speed storage clock line' },
  { tpNumber: 'TP25', signalName: 'WATCHDOG_KICK', subsystem: 'SAFETY_CHECK', locationMm: 'X=84.0, Y=72.0', nominalVoltage: '3.3V Pulse', tolerance: '1.0 Hz ±10%', maxRipple: '100ms Pulse Width', measurementType: 'OSCILLOSCOPE', notes: 'Hardware supervisor watchdog periodic heartbeat strobe' },
  { tpNumber: 'TP26', signalName: 'BATT_SWAP_LATCH', subsystem: 'MICRO_VCU', locationMm: 'X=22.0, Y=82.0', nominalVoltage: '0.0V / 3.3V', tolerance: 'Active Low (<0.4V)', maxRipple: 'Debounced', measurementType: 'DC_VOLTMETER', notes: 'Optocoupled Battery Swapping Latch Sensor line (resets SoC alert flags)' },
  { tpNumber: 'TP27', signalName: 'BMS_SOC_CAN_INTR', subsystem: 'MICRO_VCU', locationMm: 'X=90.0, Y=76.0', nominalVoltage: '3.3V Pulse', tolerance: '0V to 3.3V', maxRipple: '<5ns edge', measurementType: 'LOGIC_ANALYZER', notes: 'Low-Battery hardware interrupt strobe on 15% HighPriorityAlert & 2% drop alerts' },
  { tpNumber: 'TP28', signalName: 'MIC_DIFF_AUDIO', subsystem: 'AUDIO_SAFETY', locationMm: 'X=122.0, Y=92.0', nominalVoltage: '1.2 Vp-p', tolerance: '20Hz - 20kHz', maxRipple: 'Low Noise', measurementType: 'OSCILLOSCOPE', notes: 'Differential Handsfree microphone pre-amp output to baseband voice codec' },
  { tpNumber: 'TP29', signalName: 'AMP_MUTE_DUCK', subsystem: 'AUDIO_SAFETY', locationMm: 'X=138.0, Y=86.0', nominalVoltage: '3.3V / 0.0V', tolerance: 'Active Low (<0.4V)', maxRipple: 'Fast Mute', measurementType: 'DC_VOLTMETER', notes: 'Hardware System Volume Mute & Call Auto-Ducking gate on MOSFET Q4' },
  { tpNumber: 'TP30', signalName: 'LTE_GNSS_SYNC', subsystem: 'RF_WIRELESS', locationMm: 'X=65.0, Y=28.0', nominalVoltage: '1.8V Pulse', tolerance: '1PPS ±10ns', maxRipple: '<2ns Jitter', measurementType: 'OSCILLOSCOPE', notes: '4G LTE Modem GNSS 1PPS Timing Strobe for Snap Station Cloud Navigation' }
];

export const BRING_UP_PHASES: BringUpPhase[] = [
  {
    phaseId: 'PHASE_1',
    name: 'Phase 1: Unpowered Inspection & Cold Rail Impedance Checks',
    category: 'SAFETY_CHECK',
    prerequisites: 'Assembled PCB received from SMT line; microscopic visual inspection completed; no visible solder bridges or tombstoned 0402 passes.',
    toolsRequired: ['Digital Multimeter (Keysight 34461A or Fluke 87V)', 'Microscope (10x-40x stereo zoom)', 'Bench ESD mat and wrist strap'],
    durationMinutes: 20,
    steps: [
      {
        stepNumber: 1,
        title: 'BATT_12V Power Input Short-Circuit Check',
        instructions: 'Measure DC resistance between TP1 (BATT_RAW_IN) and Chassis Ground (TP GND).',
        expectedMeasurement: 'Resistance > 100 kΩ (typically > 500 kΩ once bulk input capacitors charge).',
        passCondition: 'R > 50 kΩ. No short to ground.',
        failAction: 'Inspect TVS diode D1 (5.0SMDJ36CA), reverse protection P-MOS Q1 (AOD4184A), and filter caps C1-C4 for solder shorts.'
      },
      {
        stepNumber: 2,
        title: '+5.0V Buck Output Impedance Check',
        instructions: 'Measure DC resistance between TP3 (VCC_5V0_SYS) and Ground.',
        expectedMeasurement: 'Resistance > 2.0 kΩ.',
        passCondition: 'R > 1.0 kΩ.',
        failAction: 'Check U1 buck converter output inductors L1, capacitor bank C8-C12, and TDA7851L standby rail.'
      },
      {
        stepNumber: 3,
        title: '+3.8V SoC VBAT Rail Impedance Check',
        instructions: 'Measure DC resistance between TP4 (VBAT_3V8_SOC) and Ground.',
        expectedMeasurement: 'Resistance > 500 Ω.',
        passCondition: 'R > 250 Ω.',
        failAction: 'Check Unisoc PMIC input pins and decoupling caps C15-C20.'
      },
      {
        stepNumber: 4,
        title: '+3.3V MCU / Logic Rail Impedance Check',
        instructions: 'Measure DC resistance between TP5 (VDD_3V3_MCU) and Ground.',
        expectedMeasurement: 'Resistance > 1.5 kΩ.',
        passCondition: 'R > 800 Ω.',
        failAction: 'Check ESP32-S3 module, CAN transceiver U4, and level shifters.'
      },
      {
        stepNumber: 5,
        title: '+1.8V LPDDR4X and +1.1V Core Rail Impedance Check',
        instructions: 'Measure DC resistance on TP6 (+1.8V) and TP7 (+1.1V Core).',
        expectedMeasurement: '+1.8V > 200 Ω; +1.1V Core typically 15 Ω to 50 Ω (normal for high-density modern SoC cores).',
        passCondition: '+1.8V > 100 Ω; +1.1V > 10 Ω (must not be a 0.0Ω dead short).',
        failAction: 'Inspect BGA ball grid array under X-ray inspection for solder bridging between adjacent VDD_CORE balls.'
      }
    ]
  },
  {
    phaseId: 'PHASE_2',
    name: 'Phase 2: Controlled Current-Limited Power-Up & DC Rail Sequencing',
    category: 'POWER_STAGE',
    prerequisites: 'Phase 1 cold checks passed; DC bench power supply set to 12.0V with current clamp set to 500mA limit.',
    toolsRequired: ['Programmable DC Power Supply (0-30V, 5A)', '4-Channel Digital Storage Oscilloscope (≥200 MHz)', 'Thermal Imaging Camera (FLIR / Seek Thermal)'],
    durationMinutes: 25,
    steps: [
      {
        stepNumber: 1,
        title: 'Initial Power Switch On (Smoke Test)',
        instructions: 'Connect 12.0V supply to J1 Pin 1 (BATT) and Pin 2 (ACC). Turn on supply with 500mA current limit.',
        expectedMeasurement: 'Quiescent current draw should settle between 80mA and 180mA prior to SoC boot.',
        passCondition: 'Current < 350mA; no thermal hot spots > 45°C on FLIR camera.',
        failAction: 'Immediately shut off power if current hits 500mA clamp. Locate hot spot using thermal camera.'
      },
      {
        stepNumber: 2,
        title: 'Validate +5.0V System Rail Voltage & Ripple',
        instructions: 'Connect scope probe to TP3 (VCC_5V0_SYS) with AC coupling for ripple and DC coupling for mean voltage.',
        expectedMeasurement: '5.05 V ± 0.10 V; switching frequency 400 kHz ± 10%; ripple < 25 mVp-p.',
        passCondition: '4.95V ≤ V ≤ 5.15V, ripple < 40 mVp-p.',
        failAction: 'Verify feedback resistor divider R4/R5 values and compensation network on MPQ4436.'
      },
      {
        stepNumber: 3,
        title: 'Validate +3.8V SoC Supply Rail',
        instructions: 'Measure voltage and ripple on TP4 (VBAT_3V8_SOC).',
        expectedMeasurement: '3.80 V ± 0.05 V; ripple < 20 mVp-p.',
        passCondition: '3.72V ≤ V ≤ 3.88V, ripple < 30 mVp-p.',
        failAction: 'Inspect step-down regulator U2 and inductor L2.'
      },
      {
        stepNumber: 4,
        title: 'Validate +3.3V Logic Rail & Power-On Reset (PGOOD)',
        instructions: 'Measure TP5 (VDD_3V3_MCU) and verify PGOOD signal delay on TP8 (SYS_RESET_N).',
        expectedMeasurement: '3.30 V ± 0.05 V. Reset line should transition from 0V to 3.3V exactly 80ms ± 20ms after 3.3V rail stabilizes.',
        passCondition: 'PGOOD delay between 50ms and 120ms with monotonic rising edge.',
        failAction: 'Check reset supervisor IC U6 (TPS3823) and pull-up resistor R10.'
      }
    ]
  },
  {
    phaseId: 'PHASE_3',
    name: 'Phase 3: Clock Generation & System Oscillators Bring-Up',
    category: 'CLOCK_RESET',
    prerequisites: 'Phase 2 DC power rails verified and within strict tolerances.',
    toolsRequired: ['Oscilloscope with active 10:1 low-capacitance probes (<1pF probe load)', 'Frequency Counter'],
    durationMinutes: 15,
    steps: [
      {
        stepNumber: 1,
        title: 'Verify 24.000 MHz Master SoC Crystal Oscillator',
        instructions: 'Probe TP9 (XTAL_24M_OUT) with 10:1 probe to minimize capacitive detuning.',
        expectedMeasurement: '24.000 MHz fundamental frequency; peak-to-peak amplitude > 800 mV; sinusoidal waveform.',
        passCondition: 'Frequency 24.000 MHz ± 50 ppm, stable oscillation without jitter.',
        failAction: 'Verify 12pF loading capacitors C25/C26 and crystal soldering.'
      },
      {
        stepNumber: 2,
        title: 'Verify 40.000 MHz ESP32-S3 Micro-VCU Oscillator',
        instructions: 'Probe TP10 (XTAL_40M_ESP) near ESP32-S3.',
        expectedMeasurement: '40.000 MHz sinusoidal or clipped sine; amplitude > 1.2 Vp-p.',
        passCondition: 'Frequency 40.000 MHz ± 20 ppm.',
        failAction: 'Replace 40MHz SMD crystal Y2 or verify ESP32 VDD_A rail.'
      },
      {
        stepNumber: 3,
        title: 'Verify 32.768 kHz RTC Sleep Crystal',
        instructions: 'Probe RTC_XTAL test pad for real-time clock oscillator.',
        expectedMeasurement: '32.768 kHz clean sine wave; amplitude ~400 mVp-p.',
        passCondition: '32.768 kHz ± 20 ppm.',
        failAction: 'Check 32.768kHz crystal Y3 and 15pF load caps.'
      }
    ]
  },
  {
    phaseId: 'PHASE_4',
    name: 'Phase 4: Micro-VCU (ESP32-S3) Firmware Flashing & CAN 2.0B Hardware Bring-Up',
    category: 'MICRO_VCU',
    prerequisites: 'Clock and 3.3V logic confirmed; USB-UART adapter connected to J2 Pin 11 (TX) and Pin 12 (RX).',
    toolsRequired: ['Vector CANoe / PEAK PCAN-USB Pro FD tool', 'ESP-IDF / esptool.py flash utility', '120Ω CAN Bus terminator fixture'],
    durationMinutes: 30,
    steps: [
      {
        stepNumber: 1,
        title: 'Flash Micro-VCU Bring-Up Firmware via esptool.py',
        instructions: 'Pull J2 Pin 13 (ESP_BOOT0) to GND, pulse J2 Pin 14 (RESET), run command: `esptool.py --port /dev/ttyUSB0 write_flash 0x0 micro_vcu_bringup_v2.5.bin`. Release BOOT0 and reboot.',
        expectedMeasurement: 'esptool completes writing flash at 921600 baud with MD5 verification pass; boot output prints banner on UART console at 115200 baud.',
        passCondition: 'UART console prints: `[MICRO-VCU-INIT] ISHMIN EV COCKPIT BRIDGE READY - TWAI CAN INITIALIZED 500KBPS`.',
        failAction: 'Verify 3.3V on ESP32-S3, check UART RX/TX cross-connection, inspect strapping pins GPIO0 and GPIO46.'
      },
      {
        stepNumber: 2,
        title: 'Test CAN Bus Recessive & Dominant Voltages',
        instructions: 'With PCAN tool connected across J1 Pin 4 (CAN_H) and Pin 5 (CAN_L), measure DC voltage with no traffic, then transmit test CAN frames.',
        expectedMeasurement: 'Recessive: CAN_H = 2.50V, CAN_L = 2.50V (Diff = 0.0V). Dominant: CAN_H = 3.50V, CAN_L = 1.50V (Diff = 2.00V).',
        passCondition: 'Recessive diff < 50mV; Dominant diff between 1.5V and 2.5V; termination resistance = 60Ω (two 120Ω resistors in parallel across harness).',
        failAction: 'Verify TJA1051T/3 CAN transceiver U4, check 120Ω onboard resistor R12, and verify ADuM1201 digital isolator supply.'
      },
      {
        stepNumber: 3,
        title: 'Transmit & Receive Test CAN Frames at 500 kbps',
        instructions: 'Inject CAN ID 0x100 (Battery Telemetry: 72.4V, 45.2A, 88% SOC) and CAN ID 0x104 (Motor Speed: 4200 RPM, 62 km/h) from PCAN at 100 Hz.',
        expectedMeasurement: 'Zero frame errors; Micro-VCU sends ACK bit on bus within 2µs; console prints decoded telemetry JSON stream.',
        passCondition: 'CAN error passive counter = 0; bus load 12% without bit stuffing errors.',
        failAction: 'Check CAN transceiver timing registers, sample point (must be 80% at 500 kbps), and crystal ppm tolerance.'
      },
      {
        stepNumber: 4,
        title: 'Test AIS-071 Independent Safety Chime Buzzer',
        instructions: 'Send command over console or assert GPIO4 to trigger 2.4 kHz PWM chime for turn signal ticking and fault warning.',
        expectedMeasurement: '85 dB SPL measured at 1 meter distance using sound level meter; clean 2.4 kHz square wave across buzzer terminal.',
        passCondition: 'Sound pressure level ≥ 85 dB(A) @ 1.0 m; buzzer functions even if USB host is completely disconnected.',
        failAction: 'Check buzzer drive transistor Q3 (BSS138), flyback diode D4, and buzzer +12V supply pin.'
      }
    ]
  },
  {
    phaseId: 'PHASE_5',
    name: 'Phase 5: Primary SoC (Unisoc UIS7862S) Flashing & Android Fastboot',
    category: 'SOC_FLASH',
    prerequisites: 'Phase 2 & 3 power and clocks verified; USB OTG cable connected from host PC to J2 Pins 4-7.',
    toolsRequired: ['Unisoc SPD ResearchDownload Tool / Fastboot utility', 'Android Platform Tools (ADB/Fastboot)', 'Host Linux / Windows PC with Unisoc USB VCOM driver'],
    durationMinutes: 35,
    steps: [
      {
        stepNumber: 1,
        title: 'Enter ROM Bootloader / Download Mode',
        instructions: 'Hold hardware recovery button SW1 or connect USB with testpad TP_VCOM pulled high to 1.8V. Connect USB OTG cable.',
        expectedMeasurement: 'Host PC USB device manager enumerates: `Unisoc SPRD U2S High Speed VCOM Port (VID: 1782, PID: 4d00)`.',
        passCondition: 'USB device recognized without driver exclamation mark.',
        failAction: 'Check USB differential pair routing D+/D-, ESD suppression diode array D2, and 1.8V VBUS detect divider.'
      },
      {
        stepNumber: 2,
        title: 'Flash Android 14/15 Automotive OS Pac Image',
        instructions: 'Load `Ishmin_Cockpit_Android14_AOSP_v2.5.pac` into ResearchDownload tool. Click Start and apply 12V power.',
        expectedMeasurement: 'Tool flashes SPL, u-boot, boot.img, dtbo.img, super.img (system/vendor/product), and user partitions in < 180 seconds.',
        passCondition: 'Download tool displays green "PASSED" banner with eMMC write verification.',
        failAction: 'Check eMMC VCC (3.3V) and VCCQ (1.8V), verify CMD and CLK series 22Ω damping resistors R20/R21.'
      },
      {
        stepNumber: 3,
        title: 'First Android Cold Boot & ADB Shell Enumeration',
        instructions: 'Disconnect flash jumper, reboot board. Monitor ADB over USB OTG port.',
        expectedMeasurement: 'Device boots into Android in < 18 seconds (subsequent warm boots < 4.5 seconds for cluster). ADB shell becomes responsive.',
        passCondition: '`adb devices` lists device serial number; `adb shell getprop ro.build.version.release` returns `14` or `15`.',
        failAction: 'Connect USB serial debug UART to view kernel dmesg log and identify driver or PMIC regulator hang.'
      }
    ]
  },
  {
    phaseId: 'PHASE_6',
    name: 'Phase 6: Dual-Display Interfaces (10.1" IVI Touch + HDMI Cluster Panel)',
    category: 'DISPLAY_VIDEO',
    prerequisites: 'Android OS successfully booted; 10.1" MIPI panel connected to J4; 8.8" or 12.3" cluster connected to J3 HDMI port.',
    toolsRequired: ['10.1" IPS Touch Display Panel (1280x720 MIPI-DSI)', '8.8"/12.3" Bar-Type IPS Cluster Display (HDMI 1.4b)', 'Colorimeter / Optical Lux Meter'],
    durationMinutes: 25,
    steps: [
      {
        stepNumber: 1,
        title: 'Verify Primary MIPI-DSI 10.1" Display & Backlight',
        instructions: 'Inspect 10.1" center display on power-on.',
        expectedMeasurement: 'Vibrant boot logo displays within 2.5 seconds; screen backlight illuminates at >500 nits; zero visual artifacts or flickers.',
        passCondition: 'Uniform brightness, 1280x720 native resolution, 60 fps refresh rate.',
        failAction: 'Verify MIPI D-PHY lanes 0-3 differential polarity; check LED backlight driver IC U8 (+24V boost output).'
      },
      {
        stepNumber: 2,
        title: 'Verify I2C Capacitive Multi-Touch Screen (Goodix GT911 / FocalTech)',
        instructions: 'Perform 5-point simultaneous multi-touch test across all four corners and center of panel.',
        expectedMeasurement: 'Touch response latency < 15ms; coordinates map 1:1 without inversion or dead zones.',
        passCondition: '100% active touch area responsive, gesture recognition functional.',
        failAction: 'Check I2C pull-up resistors R30/R31 (2.2 kΩ to 3.3V) and touch interrupt INT/RST timing.'
      },
      {
        stepNumber: 3,
        title: 'Verify Secondary Instrument Cluster Display (HDMI / VirtualDisplay)',
        instructions: 'Connect cluster display to J3 HDMI connector. Verify Android Presentation API secondary display rendering.',
        expectedMeasurement: 'Cluster renders speedometer, telltale warning icons, and power arcs at 1920x720 @ 60Hz.',
        passCondition: 'Secondary display activates in < 4.5 seconds from cold ACC-ON; zero tearing; telltales render with correct AIS-071 colors.',
        failAction: 'Verify TMDS clock and data differential impedance (must be 100Ω ± 10%); check hot-plug detect (HPD) pin 19 voltage (must be 3.3V-5V).'
      }
    ]
  },
  {
    phaseId: 'PHASE_7',
    name: 'Phase 7: AHD Reverse Camera & High-Power Audio Amplifier Bring-Up',
    category: 'AHD_CAMERA',
    prerequisites: 'Displays verified; 720p/1080p AHD camera connected to J2 Pins 1-3; 4-channel 4Ω speakers connected to J1.',
    toolsRequired: ['AHD 720p/1080p Camera Module', 'Audio Signal Generator & 4x 4Ω 100W Dummy Load Resistors', 'Digital Storage Oscilloscope with Stopwatch'],
    durationMinutes: 20,
    steps: [
      {
        stepNumber: 1,
        title: 'Verify Reverse Gear Video Hardware Trigger Latency (<300ms)',
        instructions: 'Apply +12V to J1 Pin 6 (REVERSE_GEAR_TRIG) and measure time from rising edge to live camera display on 10.1" screen.',
        expectedMeasurement: 'Hardware video decoder interrupt bypasses Android compositor and activates rear video feed in 180ms to 240ms.',
        passCondition: 'Latency strictly < 300 ms (meets automotive safety regulation target).',
        failAction: 'Verify hardware interrupt routing directly to video input mux; ensure camera bypass path is not waiting for Android OS surfaceflinger.'
      },
      {
        stepNumber: 2,
        title: 'Verify Dynamic Parking Trajectory Guidelines & Video Quality',
        instructions: 'Observe camera feed clarity, noise immunity with vehicle simulated motor running.',
        expectedMeasurement: 'Crystal clear video; zero horizontal rolling noise bands; guideline overlay responds to steering angle.',
        passCondition: 'SNR > 48 dB; zero flicker under 50Hz/60Hz AC ambient lighting.',
        failAction: 'Verify 75Ω coaxial termination resistor R40 and ground isolation bead on camera input.'
      },
      {
        stepNumber: 3,
        title: 'Verify TDA7851L 4x50W Audio Amplifier Output',
        instructions: 'Play 1.0 kHz reference audio tone from Android media player into 4Ω dummy loads. Probe speaker outputs.',
        expectedMeasurement: 'Clean undistorted sine wave; max clean output power > 45W per channel @ 14.4V; THD < 0.1%.',
        passCondition: 'All 4 channels (FL, FR, RL, RR) operational with zero audible pop/thump during power on/off transitions.',
        failAction: 'Check amplifier mute/standby pin sequencing (must unmute 200ms after power is stable) and 10,000µF reservoir capacitor.'
      }
    ]
  },
  {
    phaseId: 'PHASE_8',
    name: 'Phase 8: RF Wireless (Wi-Fi 802.11ac, Bluetooth 5.0, GNSS Navigation)',
    category: 'RF_WIRELESS',
    prerequisites: 'Dual 2.4/5GHz external antennas connected to SMA ports; active GNSS antenna placed with clear view of sky.',
    toolsRequired: ['RF Spectrum Analyzer / Rohde & Schwarz CMW500 Wireless Tester', 'Active GNSS antenna with 3.3V bias'],
    durationMinutes: 20,
    steps: [
      {
        stepNumber: 1,
        title: 'Wi-Fi 802.11ac Conducted TX Power & Receiver Sensitivity',
        instructions: 'Connect spectrum analyzer to J_WIFI SMA port. Measure conducted power at 2412 MHz (Ch 1) and 5180 MHz (Ch 36).',
        expectedMeasurement: 'TX Power: +17 dBm ± 1.5 dB @ 2.4GHz (802.11n); +14 dBm ± 1.5 dB @ 5GHz (802.11ac VHT80).',
        passCondition: 'EVM < -32 dB for 256-QAM; conducted power within regulatory FCC/CE mask.',
        failAction: 'Check 50Ω coplanar waveguide with ground layout on Layer 1; verify RF matching components L10/C35.'
      },
      {
        stepNumber: 2,
        title: 'Wireless Apple CarPlay & Android Auto 5GHz Projection Test',
        instructions: 'Pair test smartphone over Bluetooth 5.0 and establish wireless 5GHz projection session.',
        expectedMeasurement: 'Projection handshake establishes in < 12 seconds; smooth 60 fps screen mirroring with audio latency < 120ms.',
        passCondition: 'Zero packet dropouts over 15-minute continuous test.',
        failAction: 'Check 5GHz antenna isolation (must be > 20 dB isolation between Wi-Fi and Bluetooth antennas).'
      },
      {
        stepNumber: 3,
        title: 'GNSS Cold Start Time-To-First-Fix (TTFF) & Sensitivity',
        instructions: 'Connect active GNSS antenna. Clear ephemeris data and perform cold start.',
        expectedMeasurement: 'TTFF < 35 seconds under open sky; tracks ≥ 12 satellites (GPS + GLONASS + BeiDou); Carrier-to-Noise Ratio (C/N0) > 42 dB-Hz.',
        passCondition: 'Position fix accuracy < 2.5 meters CEP.',
        failAction: 'Check 3.3V active antenna bias voltage on center pin of SMA connector; verify LNA SAW filter orientation.'
      }
    ]
  },
  {
    phaseId: 'PHASE_9',
    name: 'Phase 9: ISO 7637-2 / ISO 16750-2 Automotive Reliability & 4-Hour Burn-In',
    category: 'THERMAL_STRESS',
    prerequisites: 'All previous functional phases passed. Board mounted inside cast aluminum 2-DIN chassis with thermal pads.',
    toolsRequired: ['Automotive Transient Pulse Generator (EM Test / AMETEK)', 'Environmental Thermal Chamber (-20°C to +70°C)', 'Thermal Data Logger with K-type thermocouples'],
    durationMinutes: 240,
    steps: [
      {
        stepNumber: 1,
        title: 'ISO 7637-2 Transient Pulse 1 & Pulse 2a Immunity Test',
        instructions: 'Inject ISO 7637-2 Pulse 1 (-100V, 2ms, 10Ω) and Pulse 2a (+50V, 50µs, 2Ω) onto 12V battery power supply line.',
        expectedMeasurement: 'Bidirectional TVS clamp D1 limits transient voltage to < 36V; system continues operating without reboot or memory corruption.',
        passCondition: 'Meets ISO 7637-2 Class A (normal operation during and after test).',
        failAction: 'Inspect clamping voltage of TVS diode D1 and voltage rating of input ceramic filter capacitors.'
      },
      {
        stepNumber: 2,
        title: 'ISO 16750-2 Suppressed Load Dump Test (+35V, 400ms)',
        instructions: 'Inject simulated alternator load dump pulse (Vs = +35V, duration = 400ms) with 0.5Ω source impedance.',
        expectedMeasurement: 'System maintains regulated output voltages; buck converters do not trigger over-voltage shutdown.',
        passCondition: 'Class A continuous operation; zero resets.',
        failAction: 'Check maximum input voltage rating of buck converter ICs (MPQ4436 is rated to 45V).'
      },
      {
        stepNumber: 3,
        title: '4-Hour Thermal Chamber Burn-In Soak (+65°C Ambient)',
        instructions: 'Operate board at full electrical load (both displays at 100% brightness, audio playing at 50% power, 500 kbps CAN traffic active) for 4 hours at +65°C.',
        expectedMeasurement: 'Unisoc UIS7862S SoC junction temperature stabilizes at < 85°C (thermal throttling trip point is 105°C); zero software watchdog reboots.',
        passCondition: 'No crashes, no graphical corruption, all CAN telemetry logs recorded without corruption.',
        failAction: 'Inspect thermal gap pad thickness (must be 1.5mm 6.0 W/m-K pad) between SoC heat spreader and chassis aluminum wall.'
      }
    ]
  },
  {
    phaseId: 'PHASE_10',
    name: 'Phase 10: EV Use-Case Validation — Low-Battery Telemetry, Snap Station Swapping, Cloud Routing & Audio Ducking',
    category: 'SAFETY_CHECK',
    prerequisites: 'All previous functional phases passed; CAN bus simulator connected; active GNSS antenna connected; 4G SIM inserted; dummy speaker load connected.',
    toolsRequired: ['CANoe / PEAK PCAN-USB Pro FD tool', 'Active GNSS antenna with 3.3V bias', '4G LTE Cellular Call Tester', 'Audio Distortion Analyzer'],
    durationMinutes: 30,
    steps: [
      {
        stepNumber: 1,
        title: 'BMS 15% SoC High Priority & 2% Recurring Drop Alert Verification',
        instructions: 'Inject CAN ID 0x100 with battery SoC transitioning 16% -> 15% -> 13% -> 11% -> 9% -> 7%. Verify Micro-VCU interrupt on TP27 and USB-CDC event emission.',
        expectedMeasurement: 'At exactly 15% SoC: HighPriorityAlert fires within <10ms; at 13%, 11%, 9%: CriticalDropAlert emitted; at <9%: safety lockout asserted (UI dismiss disabled, hardware chime persists).',
        passCondition: '100% event detection accuracy with zero missed drop alerts; hardware chime triggers with expected AIS-071 audio cadence.',
        failAction: 'Verify CAN message ID filter in ESP32 TWAI driver and USB CDC serialization packet buffer.'
      },
      {
        stepNumber: 2,
        title: 'Ishmin Snap Station Cloud API Fetching & Offline Dead-Reckoning Fallback',
        instructions: 'Simulate HighPriorityAlert trigger; monitor 4G LTE Retrofit Coroutine API call to cloud station locator; then disconnect RF cable to simulate network loss.',
        expectedMeasurement: 'Online: Returns nearest Snap Station GPS coordinates in <1.2s and launches AAOS navigation Intent. Offline: Seamlessly falls back to local eMMC SQLite cache and dead reckons via VSS Speed Pulse (J1 Pin 8) and IMU U14.',
        passCondition: 'Station routing successfully initiated under both live cellular and offline dead-reckoning conditions.',
        failAction: 'Check LTE modem UART baud rate (921600 baud) and verify IMU I2C communication on U14.'
      },
      {
        stepNumber: 3,
        title: 'Swappable Battery Pack Mechanical Latch & Alert Reset Validation',
        instructions: 'Assert J2 Pin 20 (BATT_SWAP_SENSE_IN) low for >200ms to simulate battery pack release, followed by high with SoC jumping to >15% (e.g. 95%).',
        expectedMeasurement: 'Optocoupler U15 transitions state cleanly on TP26; Micro-VCU detects swap latch and SoC jump; alert state machine resets all critical flags.',
        passCondition: 'BMS tracking state machine resets cleanly; low battery warning banner auto-dismisses on IVI and cluster displays.',
        failAction: 'Verify optocoupler pull-up resistor and debounce capacitor on U15 input.'
      },
      {
        stepNumber: 4,
        title: 'Cockpit 3-Level Audio Alignment & Call Auto-Ducking Verification',
        instructions: 'Play media track on Level 2 Music Player; initiate incoming phone call on Level 3 Handsfree Phone; monitor speaker output and TP29.',
        expectedMeasurement: 'Q4 gate asserts TP29 high, pulling AMP_MUTE_N to attenuate/duck music track by -20 dB; handsfree voice audio routed to front speakers without clipping; unmuting restores smoothly.',
        passCondition: 'Audio ducking response latency < 35ms; zero pop/click noise during mute transition.',
        failAction: 'Check MOSFET Q4 pull-down resistor and audio codec differential mixer registers.'
      }
    ]
  }
];

/**
 * Generate full, authoritative Markdown Document for Vendor Handover
 */
export function generateHardwareBringUpMarkdown(): string {
  return `# ISHMIN MOTORS EV COCKPIT — HARDWARE BRING-UP SPECIFICATION & VENDOR REQUIREMENT DOCUMENT
**Document Control Number**: IM-EV-HBR-2026-004-R2  
**Revision**: 2.5 (Automotive AEC-Q100 / IPC-A-610 Class 2)  
**Date**: October 2026  
**Classification**: Proprietary & Confidential — For Authorized Manufacturing & Bring-Up Partners Only  
**Target Hardware Platform**: 3-in-1 Integrated Automotive Cockpit Computer (Unisoc UIS7862S + ESP32-S3 Micro-VCU + Dual Display Driver)

---

## 1. EXECUTIVE SUMMARY & STATEMENT OF WORK (SOW)

### 1.1 Purpose
This specification defines the complete electrical, mechanical, assembly, test point, firmware flashing, and hardware bring-up requirements for the **Ishmin Motors 3-in-1 EV Cockpit System**. It is the formal binding handover specification for the Electronics Manufacturing Services (EMS) / Original Design Manufacturer (ODM) partner responsible for PCB fabrication, Surface Mount Technology (SMT) assembly, automated optical inspection (AOI), X-ray inspection, initial board bring-up, and functional factory acceptance testing (FAT).

### 1.2 System Overview
The Ishmin Motors Cockpit Computer integrates three previously separate vehicle electronic control units (ECUs) onto a single high-reliability 6-layer automotive PCB:
1. **Primary In-Vehicle Infotainment (IVI) Unit (Item A)**: High-performance Unisoc UIS7862S octa-core automotive SoC running Android 14/15 Automotive OS, driving a 10.1" multi-touch IPS display (1280x720), dual-band Wi-Fi 802.11ac, Bluetooth 5.0, and wireless phone projection (Apple CarPlay & Android Auto).
2. **Dedicated Instrument Cluster Driver (Item B)**: Independent ultra-wide bar-type digital cluster (1920x720 or 1280x480) driven via native HDMI 1.4b / LVDS video bridge with ultra-fast cold boot frame buffer (<4.5s) and guaranteed AIS-071 regulatory safety telltales.
3. **Decoupled Micro-VCU & Safety Controller (Item C/D)**: Automotive-grade ESP32-S3 / STM32F4 dual-core microcontroller with galvanically isolated CAN 2.0B bus transceiver (500 kbps / 250 kbps, 120Ω termination), hardware watchdog, and an independent 85dB safety chime buzzer operating outside the Android OS stack.
4. **Automotive Power & Transient Suppression (Item E)**: Direct 12V/24V nominal battery connection with comprehensive ISO 7637-2 pulse 1, 2a, 3a/b and ISO 16750-2 load dump protection.

---

## 2. SYSTEM ARCHITECTURE & 3-IN-1 HARDWARE INTERCONNECT

\`\`\`
+---------------------------------------------------------------------------------------------------+
|                               ISHMIN MOTORS 3-IN-1 AUTOMOTIVE COCKPIT                             |
|                                                                                                   |
|  +--------------------+        ISO 11898 Isolated        +-------------------------------------+  |
|  | VEHICLE POWERTRAIN |  <===  CAN 2.0B (500 kbps)  ===> |       ITEM D: MICRO-VCU BRIDGE      |  |
|  | - 72V/96V Battery  |        (TJA1051 + 120 Ohm)       |       - ESP32-S3 Dual-Core Xtensa   |  |
|  | - Traction Inverter|                                  |       - Hardware Watchdog Supervisor|  |
|  | - 12V Aux DC-DC    |                                  +------------------+------------------+  |
|  +--------------------+                                                     |                     |
|                                                              High-Speed USB | PWM Safety Chime    |
|                                                                 CDC Stream  | (Decoupled Output)  |
|                                                                   (<5ms)    |                     |
|                                                                             v                     |
|  +-------------------------------------------------------+     +------------+------------------+  |
|  |         ITEM A: PRIMARY IVI PROCESSING UNIT           |     |    ITEM C: SAFETY CHIME       |  |
|  | - Unisoc UIS7862S Octa-Core (ARM A75 x 2 + A55 x 6)   |     |    - 85dB Piezoceramic Chime  |  |
|  | - 4 GB LPDDR4X RAM + 64 GB eMMC 5.1 Storage           |     |    - AIS-071 Telltale Chime   |  |
|  | - Android 14 / 15 Automotive OS                       |     |    - Operates during OS crash |  |
|  | - Wi-Fi 802.11ac Dual-Band + Bluetooth 5.0            |     +-------------------------------+  |
|  +------------+----------------------------+-------------+                                        |
|               |                            |                                                      |
|     MIPI-DSI  |                  HDMI 1.4b | Extended Video Pipe                                  |
|   Video Link  |                 1080p60 Capable                                                   |
|               v                            v                                                      |
|  +------------+-------------+  +-----------+---------------------------------------------------+  |
|  |   DISPLAY 0: 10.1" IVI   |  |            ITEM B: DEDICATED DIGITAL CLUSTER                  |  |
|  | - 1280 x 720 Native IPS  |  | - 8.8" to 12.3" Ultra-Wide Bar IPS Panel (1920x720 / 1280x480) |  |
|  | - Capacitive Multi-Touch |  | - Cold-Boot Telltale & Speedometer Readiness < 4.5 Seconds     |  |
|  | - Center Console Infotain|  | - Sunlight Readable (>600 nits, Anti-Glare Optical Bond)       |  |
|  +--------------------------+  +---------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
\`\`\`

---

## 3. 6-LAYER AUTOMOTIVE PCB FABRICATION SPECIFICATION

| Layer # | Layer Name | Type | Thickness (mm) | Copper Weight | Material | Functional Description & Design Rules |
|:---:|:---|:---:|:---:|:---:|:---|:---|
| **L1** | **L1_Top_Signal_RF** | COPPER | 0.035 mm | 1.0 oz (35 µm) | ED Copper | High-speed differential pairs (LVDS, HDMI 100Ω, USB 90Ω), RF 50Ω coplanar waveguides, SMT component pads |
| **D1** | Dielectric_Prepreg_1 | DIELECTRIC | 0.100 mm | — | Prepreg 2116 | High-Tg FR-4 (Tg ≥ 170°C, Dk = 4.2). Provides tightly coupled reference for L1 to L2 ground plane |
| **L2** | **L2_GND_Plane** | COPPER | 0.018 mm | 0.5 oz (18 µm) | Solid Copper | Continuous, uninterrupted zero-impedance ground reference plane. Strictly NO splits under high-speed traces |
| **D2** | Dielectric_Core_1 | CORE | 0.200 mm | — | FR-4 Core (Dk = 4.4)| Rigid structural core isolating L2 ground plane from internal signal routing |
| **L3** | **L3_Inner_Signal_1**| COPPER | 0.018 mm | 0.5 oz (18 µm) | ED Copper | Internal CAN bus lines, UART diagnostic traces, SPI, I2C touch routing, general-purpose I/O |
| **D3** | Dielectric_Prepreg_2 | DIELECTRIC | 0.150 mm | — | Prepreg 7628 | High-Tg Prepreg isolating internal signal routing from power plane |
| **L4** | **L4_Power_Plane** | COPPER | 0.035 mm | 1.0 oz (35 µm) | Split Plane | Split power islands: +12V Filtered, +5.0V System, +3.8V SoC VBAT, +3.3V Logic. Star topology from power ICs |
| **D4** | Dielectric_Core_2 | CORE | 0.200 mm | — | FR-4 Core (Dk = 4.4)| Rigid structural core isolating power plane from secondary ground plane |
| **L5** | **L5_GND_Shield** | COPPER | 0.018 mm | 0.5 oz (18 µm) | Solid Copper | Secondary continuous ground plane providing stripline shielding for L3 and return paths for L4/L6 |
| **D5** | Dielectric_Prepreg_3 | DIELECTRIC | 0.100 mm | — | Prepreg 2116 | High-Tg Prepreg isolating bottom layer from ground shield |
| **L6** | **L6_Bottom_Power_Thermal** | COPPER | 0.035 mm | 1.0 oz (35 µm) | ED Copper | Thermal dissipation copper flood, DC-DC buck IC thermal relief vias, audio amplifier heat spreader pads |

### 3.1 Fabrication Parameters
- **Board Dimensions**: 180.0 mm (W) x 104.0 mm (H) x 1.6 mm (±10% total finished thickness). Fits standard automotive 2-DIN chassis.
- **Base Laminate**: Shengyi S1000-2M or ITEQ IT-180A High-Tg FR-4 (Glass transition temperature Tg ≥ 170°C, Decomposition temperature Td ≥ 345°C, Comparative Tracking Index CTI ≥ 600V).
- **Surface Finish**: Electroless Nickel Immersion Gold (ENIG) — Ni: 3.0–6.0 µm, Au: ≥ 0.05 µm.
- **Minimum Trace / Space**: 0.10 mm / 0.10 mm (4 mil / 4 mil) for outer layers; 0.125 mm / 0.125 mm for inner layers.
- **Controlled Impedance Requirements**:
  - Single-Ended RF Traces: 50 Ω ± 7%
  - HDMI TMDS Differential Pairs: 100 Ω ± 8%
  - MIPI-DSI Differential Pairs: 100 Ω ± 8%
  - USB 2.0 Differential Pairs: 90 Ω ± 8%
  - CAN Bus Differential Pairs: 120 Ω ± 10%

---

## 4. AUTOMOTIVE WIRING HARNESS & CONNECTOR PINOUTS

### 4.1 Connector J1: Main 16-Pin Automotive ISO/Quadlock Harness
**Connector Part Number**: TE Connectivity 1-967616-1 (Mating Housing: 1-967624-1)  
**Location**: Rear Board Edge, X=15mm, Y=90mm

| Pin # | Signal Name | Type | Wire Spec | Wire Color | Functional Description & Electrical Limits |
|:---:|:---|:---:|:---:|:---:|:---|
| 1 | **BATT_12V_PERM** | POWER | 16 AWG (1.3 mm²) | Yellow | Continuous +12V battery feed; fused at 15A; ISO 7637-2 protected |
| 2 | **ACC_IGNITION_IN**| POWER | 18 AWG (0.8 mm²) | Red | Switched +12V ignition sense; triggers system power sequencing |
| 3 | **CHASSIS_GND** | GROUND | 16 AWG (1.3 mm²) | Black | Primary vehicle power ground return |
| 4 | **CAN_HIGH** | CAN_BUS| 20 AWG Twisted Pair| Yellow/Black| High-speed CAN 2.0B differential high (500 kbps, 120Ω terminated)|
| 5 | **CAN_LOW** | CAN_BUS| 20 AWG Twisted Pair| Green/Black | High-speed CAN 2.0B differential low (500 kbps, 120Ω terminated) |
| 6 | **REVERSE_GEAR_TRIG**| DIGITAL | 20 AWG (0.5 mm²) | Orange/White| +12V active-high trigger; hardware interrupt switches camera in <300ms |
| 7 | **ILLUMINATION_IN** | DIGITAL | 20 AWG (0.5 mm²) | Orange | +12V headlights active signal for night-mode display dimming |
| 8 | **SPEED_PULSE_IN** | DIGITAL | 22 AWG (0.35 mm²) | Pink | Vehicle speed sensor (VSS) square-wave pulse for dead-reckoning |
| 9 | **BRAKE_PEDAL_TRIG**| DIGITAL | 20 AWG (0.5 mm²) | Brown | Foot-brake switch signal for AIS-071 emergency brake indicator |
| 10| **BUZZER_EXT_OUT** | AUDIO | 20 AWG (0.5 mm²) | Purple | Dedicated line driving external 85dB piezoceramic safety chime |
| 11| **SPK_FL_POS** | AUDIO | 18 AWG (0.8 mm²) | White | Front-Left Speaker positive output from TDA7851L amplifier |
| 12| **SPK_FL_NEG** | AUDIO | 18 AWG (0.8 mm²) | White/Black | Front-Left Speaker negative output from TDA7851L amplifier |
| 13| **SPK_FR_POS** | AUDIO | 18 AWG (0.8 mm²) | Gray | Front-Right Speaker positive output from TDA7851L amplifier |
| 14| **SPK_FR_NEG** | AUDIO | 18 AWG (0.8 mm²) | Gray/Black | Front-Right Speaker negative output from TDA7851L amplifier |
| 15| **STEERING_SWC_KEY1**| ANALOG | 22 AWG (0.35 mm²) | Brown/Black | Resistive steering wheel control channel 1 (ADC voltage divider)|
| 16| **STEERING_SWC_KEY2**| ANALOG | 22 AWG (0.35 mm²) | Brown/White | Resistive steering wheel control channel 2 (ADC voltage divider)|

### 4.2 Connector J2: 20-Pin Auxiliary Video, Camera & USB Harness
**Connector Part Number**: Molex Micro-Fit 3.0 Dual Row 43025-2000 (Mating Pins: 43030-0001)  
**Location**: Rear Board Edge, X=140mm, Y=90mm

| Pin # | Signal Name | Type | Wire Spec | Function Description |
|:---:|:---|:---:|:---:|:---|
| 1 | **AHD_CAM_IN_POS** | VIDEO | RG-174 75Ω Coax | AHD 720p/1080p composite video center pin input |
| 2 | **AHD_CAM_GND** | GROUND| RG-174 Shield | Video reference ground and coaxial shield |
| 3 | **CAM_PWR_12V_OUT**| POWER | 20 AWG | Switched +12V power output (up to 1.0A) to power reverse camera |
| 4 | **USB_OTG_DP** | USB | 24 AWG Shielded Pair| USB 2.0 Host / Fastboot flash data plus (90Ω differential) |
| 5 | **USB_OTG_DM** | USB | 24 AWG Shielded Pair| USB 2.0 Host / Fastboot flash data minus (90Ω differential)|
| 6 | **USB_OTG_VBUS** | POWER | 20 AWG | +5.0V VBUS power output (2.1A current limited for phone charging)|
| 7 | **USB_OTG_GND** | GROUND| 20 AWG | USB port ground return |
| 8 | **USB2_HOST_DP** | USB | 24 AWG Shielded Pair| Secondary USB 2.0 port data plus (for telematics flash drive) |
| 9 | **USB2_HOST_DM** | USB | 24 AWG Shielded Pair| Secondary USB 2.0 port data minus |
| 10| **USB2_HOST_VBUS** | POWER | 20 AWG | +5.0V USB2 VBUS power output (1.0A current limited) |
| 11| **ESP_UART_TXD** | UART | 26 AWG | Micro-VCU diagnostic console TX (115200 baud, 3.3V logic) |
| 12| **ESP_UART_RXD** | UART | 26 AWG | Micro-VCU diagnostic console RX (115200 baud, 3.3V logic) |
| 13| **ESP_BOOT0_PROG**| DIGITAL | 26 AWG | Micro-VCU bootstrap pin (pull LOW to enter UART flash mode) |
| 14| **ESP_RESET_N** | DIGITAL | 26 AWG | Micro-VCU hardware reset input (active LOW with pull-up) |
| 15| **MIC_EXT_POS** | AUDIO | 24 AWG Shielded Core| Handsfree microphone positive audio input (2.5V phantom bias)|
| 16| **MIC_EXT_NEG** | GROUND| 24 AWG Shield Return| Microphone audio ground shield return |
| 17| **LINE_OUT_SUB_POS**| AUDIO | 22 AWG | Subwoofer pre-amp line out positive |
| 18| **LINE_OUT_SUB_GND**| GROUND| 22 AWG | Subwoofer audio signal ground |
| 19| **AMP_REMOTE_OUT** | DIGITAL | 22 AWG | +12V switched remote turn-on trigger for external power amp |
| 20| **RESERVED_CAN2_H** | CAN_BUS| 20 AWG Twisted Pair| Reserved secondary body-network CAN interface |

### 4.3 Connector J3: Secondary Instrument Cluster HDMI Video Output
**Connector Part Number**: Amphenol 10029449-001RLF (Standard Type-A HDMI 1.4b Female, Gold Plated)  
**Location**: Right Board Edge, X=175mm, Y=45mm  
- Pins 1, 3: TMDS Data 2 (+/-) (Red Channel)
- Pins 4, 6: TMDS Data 1 (+/-) (Green Channel)
- Pins 7, 9: TMDS Data 0 (+/-) (Blue Channel)
- Pins 10, 12: TMDS Clock (+/-) (74.25 MHz for 720p60 / 148.5 MHz for 1080p60)
- Pin 15, 16: DDC SCL / SDA (I2C EDID query channel)
- Pin 18: +5.0V Current-Limited Display Power (500mA)
- Pin 19: Hot Plug Detect (HPD) active high input

---

## 5. HARDWARE TEST POINT (TP) REFERENCE MATRIX

| TP # | Signal Name | Subsystem | PCB Location | Nominal Level | Tolerance | Max Ripple | Measurement Tool | Acceptance Pass/Fail Criteria |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---|
| **TP1** | BATT_RAW_IN | POWER | X=12.5, Y=92.0 | +12.0 V | 9.0V to 16.0V | < 100 mVp-p | DC Voltmeter | Must measure 12.0V ± 0.2V on 12V bench supply |
| **TP2** | VCC_12V_CLEAN | POWER | X=24.0, Y=86.5 | +11.8 V | ± 0.3 V | < 50 mVp-p | Oscilloscope | Post reverse-polarity P-MOS; drops ≤ 0.2V across Q1 |
| **TP3** | VCC_5V0_SYS | POWER | X=42.0, Y=82.0 | +5.05 V | ± 2% (4.95V - 5.15V) | < 25 mVp-p | Oscilloscope | Primary MPQ4436 buck output; switching freq 400 kHz |
| **TP4** | VBAT_3V8_SOC | POWER | X=58.0, Y=70.0 | +3.80 V | ± 1.5% (3.74V - 3.86V)| < 20 mVp-p | Oscilloscope | Dedicated Unisoc PMIC input supply rail |
| **TP5** | VDD_3V3_MCU | POWER | X=82.0, Y=84.0 | +3.30 V | ± 1.5% (3.25V - 3.35V)| < 15 mVp-p | Oscilloscope | Micro-VCU & CAN transceiver logic supply |
| **TP6** | VDD_1V8_LPDDR | POWER | X=72.0, Y=52.0 | +1.80 V | ± 1.0% (1.78V - 1.82V)| < 10 mVp-p | Oscilloscope | LPDDR4X memory & eMMC 5.1 core rail |
| **TP7** | VDD_1V1_CORE | POWER | X=66.0, Y=44.0 | +1.10 V | ± 1.0% (1.08V - 1.12V)| < 10 mVp-p | Oscilloscope | Unisoc Octa-Core CPU supply rail |
| **TP8** | SYS_RESET_N | RESET | X=50.0, Y=62.0 | +3.30 V | Logic High > 2.8V | N/A | Oscilloscope | Active LOW reset; delay 80ms ± 20ms post 3.3V rise |
| **TP9** | XTAL_24M_OUT | CLOCK | X=60.0, Y=35.0 | 1.2 Vp-p | 24.000 MHz ± 20 ppm | Sinusoidal | High-Z Scope Probe| Clean sine wave without amplitude clipping |
| **TP10**| XTAL_40M_ESP | CLOCK | X=95.0, Y=78.0 | 1.8 Vp-p | 40.000 MHz ± 10 ppm | Sinusoidal | High-Z Scope Probe| Clean sine wave driving ESP32-S3 |
| **TP11**| CAN_BUS_H | CAN | X=30.0, Y=76.0 | 2.5V Rec / 3.5V Dom| ± 0.2 V | Differential | Oscilloscope | Meets ISO 11898-2 differential specifications |
| **TP12**| CAN_BUS_L | CAN | X=30.0, Y=72.0 | 2.5V Rec / 1.5V Dom| ± 0.2 V | Differential | Oscilloscope | Meets ISO 11898-2 differential specifications |
| **TP13**| CAN_TXD_MCU | CAN | X=88.0, Y=80.0 | 3.3V TTL | 0V to 3.3V | Rise < 5ns | Logic Analyzer | Micro-VCU TWAI CAN transmit pin |
| **TP14**| CAN_RXD_MCU | CAN | X=88.0, Y=82.0 | 3.3V TTL | 0V to 3.3V | Fall < 5ns | Logic Analyzer | Micro-VCU TWAI CAN receive pin |
| **TP15**| ESP_CHIME_PWM | AUDIO | X=102.0, Y=74.0 | 3.3V Square | 2.4 kHz ± 10% | 50% Duty | Oscilloscope | Safety chime square wave driving Q3 buzzer |
| **TP16**| USB_CDC_DP | COMM | X=76.0, Y=65.0 | 3.3V Diff | Eye Diagram | USB 2.0 Spec | High-Speed Scope | Micro-VCU to Android USB telemetry stream |
| **TP17**| HDMI_CLK_DIFF| VIDEO | X=150.0, Y=45.0 | 500 mVp-p | 74.25 MHz (720p60) | Clean Eye Mask| Differential Probe| Instrument cluster video clock |
| **TP18**| MIPI_CLK_DIFF| VIDEO | X=115.0, Y=25.0 | 200 mVp-p | 480 Mbps/lane | D-PHY Spec | Differential Probe| 10.1" IVI touchscreen MIPI D-PHY clock |
| **TP19**| AHD_VIN | VIDEO | X=135.0, Y=85.0 | 1.0 Vp-p (75Ω) | ± 0.1 V | AHD Carrier | Oscilloscope | Reverse camera composite video input |
| **TP20**| REV_GEAR_SENSE| SENSE | X=128.0, Y=78.0 | +12.0 V / 0.0 V | > 8.0V for Active | Debounced | DC Voltmeter | Reverse trigger hardware sense input |
| **TP21**| AMP_MUTE_N | AUDIO | X=160.0, Y=15.0 | +3.30 V | Logic High | N/A | DC Voltmeter | TDA7851L amplifier unmuted state |
| **TP22**| WIFI_RF_ANT1 | RF | X=165.0, Y=85.0 | 50Ω Coaxial | 2.4G & 5.0G Bands | Return Loss < -10dB| Spectrum Analyzer| Wi-Fi 802.11ac / Bluetooth antenna port 1 |
| **TP23**| GPS_LNA_RF_IN| RF | X=165.0, Y=70.0 | +3.3V Phantom | 1575.42 MHz | Noise Fig < 2.0dB | Spectrum Analyzer| GNSS antenna port with 3.3V bias |
| **TP24**| EMMC_CLK | FLASH | X=68.0, Y=58.0 | 1.8V Square | 200 MHz (HS400) | Jitter < 1ns | High-Speed Scope | 64GB eMMC storage interface clock |
| **TP25**| WATCHDOG_KICK| SAFETY | X=84.0, Y=72.0 | 3.3V Pulse | 1.0 Hz periodic | 100ms Pulse | Oscilloscope | Hardware supervisor watchdog strobe |

---

## 6. PHASE-BY-PHASE HARDWARE BRING-UP CHECKLIST

### Phase 1: Unpowered Inspection & Cold Rail Impedance Checks
- [ ] **Step 1.1**: Measure resistance between TP1 (BATT_RAW_IN) and GND. Must be > 100 kΩ. (Measured: ________ kΩ)
- [ ] **Step 1.2**: Measure resistance between TP3 (+5.0V) and GND. Must be > 1.0 kΩ. (Measured: ________ kΩ)
- [ ] **Step 1.3**: Measure resistance between TP4 (+3.8V SoC) and GND. Must be > 250 Ω. (Measured: ________ Ω)
- [ ] **Step 1.4**: Measure resistance between TP5 (+3.3V MCU) and GND. Must be > 800 Ω. (Measured: ________ Ω)
- [ ] **Step 1.5**: Measure resistance between TP6 (+1.8V) and GND. Must be > 100 Ω. (Measured: ________ Ω)
- [ ] **Step 1.6**: Measure resistance between TP7 (+1.1V Core) and GND. Must be > 10 Ω. (Measured: ________ Ω)
- [ ] **Step 1.7**: Confirm zero solder bridges under stereo microscope across QFN and BGA footprints.

### Phase 2: Controlled Current-Limited Power-Up & DC Rail Sequencing
- [ ] **Step 2.1**: Set DC bench power supply to 12.0V with current limit clamped at 500mA. Apply power.
- [ ] **Step 2.2**: Verify quiescent current settles between 80mA and 180mA prior to OS boot. (Measured: ________ mA)
- [ ] **Step 2.3**: Verify TP3 (+5.0V System Rail) = 5.05V ± 0.10V, ripple < 25 mVp-p. (Measured: ________ V)
- [ ] **Step 2.4**: Verify TP4 (+3.8V SoC Rail) = 3.80V ± 0.05V, ripple < 20 mVp-p. (Measured: ________ V)
- [ ] **Step 2.5**: Verify TP5 (+3.3V MCU Rail) = 3.30V ± 0.05V, ripple < 15 mVp-p. (Measured: ________ V)
- [ ] **Step 2.6**: Verify Power-On Reset line TP8 (SYS_RESET_N) rises to 3.3V with 80ms ± 20ms delay. (Measured: ________ ms)
- [ ] **Step 2.7**: Scan board with FLIR thermal camera. Confirm no component exceeds 45°C in standby.

### Phase 3: Clock Generation & System Oscillators Bring-Up
- [ ] **Step 3.1**: Measure TP9 (24.000 MHz SoC Crystal). Frequency must be 24.000 MHz ± 20 ppm. (Measured: ________ MHz)
- [ ] **Step 3.2**: Measure TP10 (40.000 MHz ESP32-S3 Crystal). Frequency must be 40.000 MHz ± 10 ppm. (Measured: ________ MHz)
- [ ] **Step 3.3**: Measure 32.768 kHz RTC Sleep Crystal. Frequency must be 32.768 kHz ± 20 ppm. (Measured: ________ kHz)

### Phase 4: Micro-VCU (ESP32-S3) Firmware Flashing & CAN 2.0B Bring-Up
- [ ] **Step 4.1**: Connect USB-to-UART adapter to J2 Pins 11-14. Pull ESP_BOOT0 to GND. Flash \`micro_vcu_bringup_v2.5.bin\`.
- [ ] **Step 4.2**: Verify console output at 115200 baud prints: \`[MICRO-VCU-INIT] ISHMIN EV COCKPIT BRIDGE READY\`.
- [ ] **Step 4.3**: Connect PCAN tool across J1 Pins 4 & 5. Measure CAN bus resistance with power OFF = 60.0 Ω ± 2.0 Ω. (Measured: ________ Ω)
- [ ] **Step 4.4**: Transmit test CAN frames (IDs 0x100 and 0x104) at 500 kbps. Verify zero frame errors and ACK generation.
- [ ] **Step 4.5**: Trigger GPIO4 safety chime. Confirm 85 dB SPL @ 1.0 meter sound level on piezoceramic buzzer. (Measured: ________ dB)

### Phase 5: Primary SoC (Unisoc UIS7862S) Flashing & Android Fastboot
- [ ] **Step 5.1**: Connect USB OTG cable to J2 Pins 4-7. Confirm enumeration of Unisoc VCOM Port (VID: 1782, PID: 4d00).
- [ ] **Step 5.2**: Flash \`Ishmin_Cockpit_Android14_AOSP_v2.5.pac\` using SPD ResearchDownload tool. Confirm 100% write verify.
- [ ] **Step 5.3**: Reboot board. Monitor ADB over USB. Confirm \`adb devices\` responds within 18 seconds cold boot.
- [ ] **Step 5.4**: Confirm warm-boot readiness in < 4.5 seconds for instant telltale and gauge rendering. (Measured: ________ s)

### Phase 6: Dual-Display Interfaces (10.1" IVI Touch + HDMI Cluster Panel)
- [ ] **Step 6.1**: Verify 10.1" MIPI-DSI panel initializes at 1280x720 native resolution with backlight > 500 nits.
- [ ] **Step 6.2**: Test 5-point capacitive multi-touch across all four screen quadrants. Confirm latency < 15ms.
- [ ] **Step 6.3**: Connect secondary cluster to J3 HDMI port. Verify 1920x720 @ 60Hz secondary display activates without tearing.
- [ ] **Step 6.4**: Verify AIS-071 regulatory telltale icons (Brake, Seatbelt, High Beam, Warning triangle) render accurately.

### Phase 7: AHD Reverse Camera & High-Power Audio Amplifier Bring-Up
- [ ] **Step 7.1**: Apply +12V to J1 Pin 6 (REVERSE_GEAR_TRIG). Measure time to live camera feed. Must be < 300 ms. (Measured: ________ ms)
- [ ] **Step 7.2**: Verify dynamic trajectory lines and camera video SNR > 48 dB with no horizontal rolling noise.
- [ ] **Step 7.3**: Play 1.0 kHz reference audio tone through TDA7851L amplifier into 4Ω dummy load. Verify clean 45W/channel output.

### Phase 8: RF Wireless (Wi-Fi 802.11ac, Bluetooth 5.0, GNSS Navigation)
- [ ] **Step 8.1**: Measure conducted Wi-Fi TX power: +17 dBm ± 1.5 dB @ 2.4GHz; +14 dBm ± 1.5 dB @ 5GHz. (Measured: ________ dBm)
- [ ] **Step 8.2**: Pair smartphone and verify Apple CarPlay & Android Auto 5GHz wireless projection session stability.
- [ ] **Step 8.3**: Connect active GNSS antenna. Confirm Cold Start TTFF < 35 seconds and tracks ≥ 12 satellites. (Measured: ________ s)

### Phase 9: ISO 7637-2 / ISO 16750-2 Automotive Reliability & 4-Hour Burn-In
- [ ] **Step 9.1**: Inject ISO 7637-2 Pulse 1 (-100V) and Pulse 2a (+50V). Confirm Class A continuous operation without reboot.
- [ ] **Step 9.2**: Inject ISO 16750-2 Suppressed Load Dump (+35V, 400ms). Confirm zero component damage or reset.
- [ ] **Step 9.3**: Run 4-hour thermal soak at +65°C ambient under full graphics and audio load. Confirm SoC temp < 85°C. (Peak: ________ °C)

### Phase 10: EV Use-Case Validation — Low-Battery Telemetry, Snap Station Swapping & Audio Ducking
- [ ] **Step 10.1**: Inject CAN 0x100 battery SoC steps (16% → 15% → 13% → 11% → 9% → 7%). Confirm HighPriorityAlert at exactly 15% SoC (<10ms interrupt latency on TP27), CriticalDropAlert on 2% recurring drops, and UI dismiss lockout below 9% with continuous 85dB chime.
- [ ] **Step 10.2**: Trigger Snap Station routing request. Confirm 4G LTE Retrofit Coroutine API returns station coordinates in <1.2s and launches AAOS Maps Intent. Disconnect RF cable and confirm seamless dead-reckoning fallback via U14 (LSM6DSOX IMU) and J1 Pin 12 (VSS Wheel Speed Pulse).
- [ ] **Step 10.3**: Assert J2 Pin 20 (BATT_SWAP_SENSE_IN) low for >200ms and simulate SoC jump >15%. Confirm optocoupler U15 transitions state cleanly on TP26 and resets low-battery alert flags.
- [ ] **Step 10.4**: Test 3-Level IVI audio alignment: verify Q4 (2N7002K) pulls AMP_MUTE_N on TP29 to duck Level 2 Music Player by -20 dB during active Level 3 Handsfree Voice Calls and safety chimes.

---

## 7. CRITICAL COMPONENT BILL OF MATERIALS (BOM) & SECOND-SOURCE MATRIX

| Ref Des | Description | Manufacturer Part Number (MPN) | Manufacturer | Package / Footprint | AEC-Q Qualification | Second-Source Alternative |
|:---|:---|:---|:---|:---|:---:|:---|
| **U1** | 8A 45V Synchronous Step-Down Converter | MPQ4436GRE-AEC1-Z | Monolithic Power Systems (MPS) | QFN-20 (4x4 mm) | AEC-Q100 Grade 1 | TI TPS548B22 / ADI LTM4644 |
| **U2** | 4A 36V Synchronous Step-Down (3.8V SoC) | MPQ4430GRE-AEC1-Z | Monolithic Power Systems (MPS) | QFN-16 (3x3 mm) | AEC-Q100 Grade 1 | TI LMR33630AQRNXRQ1 |
| **U3** | Primary Octa-Core Automotive SoC | Unisoc UIS7862S / UIS7870 | UNISOC Technologies | FCBGA-654 (15x15 mm)| Automotive Grade 2 | UIS7870 (Pin-Compatible Octa-Core) |
| **U4** | High-Speed Galvanically Isolated CAN PHY | TJA1051T/3 / ADuM1201 | NXP Semiconductors / ADI | SOIC-8 (150 mil) | AEC-Q100 Grade 1 | TI TCAN1042V / Infineon TLE9251V |
| **U5** | Dual-Core 240MHz Wireless Micro-VCU | ESP32-S3-WROOM-1-N16R8 | Espressif Systems | SMD Module (18x25.5 mm)| Industrial (-40°C to +105°C)| STM32F413RHT6 (Automotive) |
| **U6** | Automotive Microprocessor Supervisory IC | TPS3823-33QDBVRQ1 | Texas Instruments | SOT-23-5 | AEC-Q100 Grade 1 | Maxim MAX6381XR31D3+T |
| **U7** | 4 x 50W MOSFET Quad Bridge Audio Amp | TDA7851L | STMicroelectronics | Flexiwatt-25 | Automotive Grade 1 | ST TDA7850 / Toshiba TCB001HQ |
| **U8** | WLED White LED Backlight Step-Up Driver | MPQ3326GRE-AEC1-Z | Monolithic Power Systems (MPS) | QFN-24 (4x4 mm) | AEC-Q100 Grade 1 | TI LP8860-Q1 |
| **U13** | 4G LTE Cat-4 & Multi-GNSS Telematics Module| EC25EFA-512-STD | Quectel Wireless | LCC-80 (29x32 mm) | Automotive Grade | Telit LE910C4 / SimCom SIM7600 |
| **U14** | Automotive 6-Axis Inertial Measurement Unit| LSM6DSOXTR | STMicroelectronics | LGA-14 (2.5x3.0 mm) | AEC-Q100 Grade 1 | Bosch BMI088 / TDK IAM-20680 |
| **U15** | 10MBd Optocoupler for Battery Swap Latch | TLP2362(V4,E(T | Toshiba Automotive | SO-6 (3.7x7.0 mm) | AEC-Q100 Grade 1 | Broadcom ACPL-M61L |
| **Q4** | 60V 300mA Audio Mute / Ducking MOSFET | 2N7002K-7 | Diodes Incorporated | SOT-23-3 | AEC-Q101 | ON Semi 2N7002 |
| **MIC1** | Low-Noise Handsfree Mic Preamp with AGC | MAX9814ETD+ | Analog Devices | DFN-14 (3x3 mm) | AEC-Q100 Grade 2 | TI TLV320AIC3104 |
| **D1** | 5000W Bidirectional TVS Clamping Diode | 5.0SMDJ36CA | Littelfuse | DO-214AB (SMC) | AEC-Q101 | Vishay SM5S36A |
| **Q1** | 40V 50A P-Channel Reverse Protection FET | AOD4184A | Alpha & Omega Semiconductor | TO-252 (DPAK) | AEC-Q101 | Infineon IPD50P04P4-13 |
| **Q3** | 60V 300mA N-Channel Safety Buzzer FET | BSS138BK-TP | Micro Commercial Components | SOT-23-3 | AEC-Q101 | ON Semi 2N7002K |
| **BZ1** | 85dB Automotive 2.4kHz Piezoceramic Chime| PKM22EPPH4007-B0 | Murata Manufacturing | Radial Pin (22mm Dia)| AEC-Q200 | CUI Devices CMT-2207-85T |
| **J1** | 16-Pin Sealed Automotive Power & CAN Plug | 1-967616-1 | TE Connectivity | 16-Way MCP 2.8/1.5 | Automotive Grade | Yazaki 7283-8854-30 |
| **J2** | 20-Pin Micro-Fit Dual-Row Video/USB Plug | 43025-2000 | Molex | Dual Row 3.0mm Pitch | UL94V-0 / Automotive | Amphenol Minitek 10044403 |
| **J3** | HDMI 1.4b Female Gold-Plated SMT Socket | 10029449-001RLF | Amphenol ICC | SMT Right-Angle | Automotive Grade | Molex 47151-0001 |

---

## 8. MANUFACTURING VENDOR SIGN-OFF & ACCEPTANCE SHEET

| Milestone | Deliverable Specification | Target Date | Vendor Engineer Signature | Ishmin Motors Lead Signature | Status |
|:---|:---|:---:|:---:|:---:|:---:|
| **M1: DFM / DFA Review** | PCB layout Gerber files, panelization scheme, stencil aperture review, stackup validation | Day T + 5 | ________________________ | ________________________ | [ ] PENDING |
| **M2: SMT Assembly (5x Proto A)**| 5 complete board assemblies, AOI report, X-ray inspection of UIS7862S BGA & eMMC | Day T + 15 | ________________________ | ________________________ | [ ] PENDING |
| **M3: Phase 1-3 Power Bring-Up** | Cold rail impedance verification, 12V current consumption < 180mA, all DC rails ±1.5% | Day T + 18 | ________________________ | ________________________ | [ ] PENDING |
| **M4: Micro-VCU & CAN Validation**| ESP32-S3 firmware flashed, 500 kbps CAN loopback, 85dB safety buzzer test passed | Day T + 21 | ________________________ | ________________________ | [ ] PENDING |
| **M5: Android OS & Dual Display** | Android 14/15 booted, MIPI 10.1" touch responsive, secondary cluster HDMI 1920x720 active | Day T + 25 | ________________________ | ________________________ | [ ] PENDING |
| **M6: AHD Video & ISO 7637-2** | Reverse camera latency < 300ms, ISO 7637-2 pulse 1 & 2a immunity pass, 4h burn-in pass | Day T + 28 | ________________________ | ________________________ | [ ] PENDING |
| **M7: EV Use Cases & Audio Ducking**| Low-SoC alerts (15% & 2% drops), Snap Station routing, battery swap interlock, audio ducking | Day T + 30 | ________________________ | ________________________ | [ ] PENDING |
| **M8: Final Handover & Sign-Off** | Initial Sample Inspection Report (ISIR), golden sample delivery, release to pilot build | Day T + 32 | ________________________ | ________________________ | [ ] PENDING |

**Approved By (Ishmin Motors VP of Hardware Engineering)**: _____________________________________  
**Date**: ________________________  
**Approved By (Manufacturing Partner Director of Engineering)**: ________________________________  
**Date**: ________________________
`;
}

/**
 * Generate self-contained, print-to-PDF ready standalone HTML Document
 */
export function generateHardwareBringUpHtml(): string {
  const mdContent = generateHardwareBringUpMarkdown();
  
  // Format tables, checklists and headings for print-ready executive styling
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ishmin Motors EV Cockpit - Hardware Bring-Up Specification & Requirement Package (RFQ-IMPL-AUTO-2026-004-R2)</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap');
    
    :root {
      --primary: #0284c7;
      --primary-dark: #0369a1;
      --secondary: #0f172a;
      --accent: #0ea5e9;
      --success: #10b981;
      --warning: #f59e0b;
      --danger: #ef4444;
      --bg: #f8fafc;
      --card-bg: #ffffff;
      --text: #0f172a;
      --text-muted: #64748b;
      --border: #e2e8f0;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.6;
      font-size: 13.5px;
      padding: 24px;
    }

    .doc-container {
      max-width: 1080px;
      margin: 0 auto;
      background: var(--card-bg);
      padding: 48px;
      border-radius: 16px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
      border: 1px solid var(--border);
    }

    /* Floating Action Bar (Screen Only) */
    .action-bar {
      position: sticky;
      top: 16px;
      z-index: 100;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0f172a;
      color: white;
      padding: 14px 24px;
      border-radius: 12px;
      margin-bottom: 32px;
      box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3);
    }

    .action-bar h1 {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #38bdf8;
      margin: 0;
    }

    .action-btn-group {
      display: flex;
      gap: 10px;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.2s ease;
    }

    .btn-primary {
      background: #0284c7;
      color: white;
    }
    .btn-primary:hover {
      background: #0369a1;
    }

    .btn-outline {
      background: transparent;
      color: #94a3b8;
      border-color: #334155;
    }
    .btn-outline:hover {
      background: #1e293b;
      color: white;
      border-color: #475569;
    }

    .btn-emerald {
      background: #059669;
      color: white;
    }
    .btn-emerald:hover {
      background: #047857;
    }

    /* Document Header */
    .doc-header {
      border-bottom: 2px solid var(--primary);
      padding-bottom: 24px;
      margin-bottom: 32px;
    }

    .doc-badge {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      padding: 4px 12px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }

    .doc-title {
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.25;
      margin-bottom: 12px;
    }

    .doc-meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      background: #f8fafc;
      padding: 16px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 11.5px;
    }

    .doc-meta-item strong {
      display: block;
      color: #64748b;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 2px;
    }

    /* Section Typography */
    h2 {
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
      border-left: 4px solid var(--primary);
      padding-left: 12px;
      margin-top: 36px;
      margin-bottom: 16px;
    }

    h3 {
      font-size: 14px;
      font-weight: 600;
      color: #1e293b;
      margin-top: 24px;
      margin-bottom: 10px;
    }

    p {
      margin-bottom: 14px;
      color: #334155;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 18px 0 24px 0;
      font-size: 12px;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--border);
    }

    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 10px 12px;
      border-bottom: 1px solid #cbd5e1;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    td {
      padding: 9px 12px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: top;
    }

    tr:nth-child(even) td {
      background: #f8fafc;
    }

    tr:hover td {
      background: #f0f9ff;
    }

    code, pre {
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
      font-size: 11.5px;
    }

    pre {
      background: #090e17;
      color: #38bdf8;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      margin: 16px 0;
      border: 1px solid #1e293b;
    }

    /* Phase Checklist Cards */
    .phase-card {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }

    .phase-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }

    .phase-title {
      font-size: 14px;
      font-weight: 700;
      color: #0284c7;
    }

    .phase-time {
      font-size: 11px;
      background: #e2e8f0;
      color: #475569;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 600;
    }

    .step-item {
      display: flex;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px dashed #e2e8f0;
    }

    .step-item:last-child {
      border-bottom: none;
    }

    .step-checkbox {
      width: 18px;
      height: 18px;
      margin-top: 2px;
      border: 2px solid #94a3b8;
      border-radius: 4px;
      flex-shrink: 0;
    }

    .step-content {
      flex: 1;
    }

    .step-title {
      font-weight: 600;
      color: #0f172a;
      margin-bottom: 2px;
    }

    .step-desc {
      color: #475569;
      font-size: 12px;
      margin-bottom: 6px;
    }

    .step-meta {
      display: flex;
      gap: 16px;
      font-size: 11px;
      color: #0369a1;
      background: #f0f9ff;
      padding: 6px 10px;
      border-radius: 6px;
    }

    /* Print Specific Rules */
    @media print {
      body {
        background: white;
        padding: 0;
        font-size: 11px;
      }
      .action-bar {
        display: none !important;
      }
      .doc-container {
        padding: 0;
        box-shadow: none;
        border: none;
        max-width: 100%;
      }
      h2 {
        break-before: page;
        margin-top: 20px;
      }
      .phase-card {
        break-inside: avoid;
      }
      table {
        break-inside: auto;
      }
      tr {
        break-inside: avoid;
        break-after: auto;
      }
    }
  </style>
</head>
<body>

  <div class="doc-container">
    <!-- Floating Control Header for Browser View -->
    <div class="action-bar">
      <div>
        <h1>ISHMIN MOTORS · AUTOMOTIVE HARDWARE SPECIFICATION</h1>
        <span style="font-size: 11px; color: #94a3b8;">Document No: IM-EV-HBR-2026-004-R2 (AEC-Q100 / ISO 7637-2)</span>
      </div>
      <div class="action-btn-group">
        <button class="btn btn-outline" onclick="window.print()">🖨️ Print / Save as PDF</button>
        <button class="btn btn-primary" onclick="downloadMarkdown()">📄 Download .md File</button>
        <button class="btn btn-emerald" onclick="downloadKiCadNetlist()">📦 KiCad Netlist</button>
      </div>
    </div>

    <!-- Official Header -->
    <div class="doc-header">
      <div class="doc-badge">AEC-Q100 / IPC-A-610 Class 2 Automotive Specification</div>
      <h1 class="doc-title">3-in-1 EV Cockpit System: Hardware Architecture, Wiring Pinouts & Factory Bring-Up Specification</h1>
      <p style="color: #64748b; font-size: 13px;">
        Comprehensive requirement specification for EMS/ODM manufacturing partners, hardware bring-up engineers, and quality assurance inspectors.
      </p>

      <div class="doc-meta-grid">
        <div class="doc-meta-item">
          <strong>Document ID</strong>
          IM-EV-HBR-2026-004-R2
        </div>
        <div class="doc-meta-item">
          <strong>Revision & Release</strong>
          Rev 2.5 (Production Final)
        </div>
        <div class="doc-meta-item">
          <strong>Core SoC & MCU</strong>
          Unisoc UIS7862S + ESP32-S3
        </div>
        <div class="doc-meta-item">
          <strong>Safety Standard</strong>
          AIS-071 / ISO 7637-2 / ISO 16750-2
        </div>
      </div>
    </div>

    <!-- Section 1 -->
    <h2>1. Executive Summary & Statement of Work (SOW)</h2>
    <p>
      This document governs the full manufacturing, SMT assembly, circuit validation, and stage-by-stage hardware bring-up of the <strong>Ishmin Motors 3-in-1 EV Cockpit Computer</strong>. It decouples high-safety automotive functions (digital instrument cluster, telltales, CAN bus telemetry, independent audio chime) from consumer infotainment (Android 14/15 OS, Apple CarPlay, Android Auto, Wi-Fi 802.11ac, Bluetooth 5.0) on a single high-grade 6-layer automotive PCB.
    </p>

    <!-- Architecture ASCII Diagram -->
    <h3>1.1 High-Level Interconnect Topology</h3>
    <pre>
+---------------------------------------------------------------------------------------------------+
|                               ISHMIN MOTORS 3-IN-1 AUTOMOTIVE COCKPIT                             |
|                                                                                                   |
|  +--------------------+        ISO 11898 Isolated        +-------------------------------------+  |
|  | VEHICLE POWERTRAIN |  <===  CAN 2.0B (500 kbps)  ===> |       ITEM D: MICRO-VCU BRIDGE      |  |
|  | - 72V/96V Battery  |        (TJA1051 + 120 Ohm)       |       - ESP32-S3 Dual-Core Xtensa   |  |
|  | - Traction Inverter|                                  |       - Hardware Watchdog Supervisor|  |
|  | - 12V Aux DC-DC    |                                  +------------------+------------------+  |
|  +--------------------+                                                     |                     |
|                                                              High-Speed USB | PWM Safety Chime    |
|                                                                 CDC Stream  | (Decoupled Output)  |
|                                                                   (&lt;5ms)    |                     |
|                                                                             v                     |
|  +-------------------------------------------------------+     +------------+------------------+  |
|  |         ITEM A: PRIMARY IVI PROCESSING UNIT           |     |    ITEM C: SAFETY CHIME       |  |
|  | - Unisoc UIS7862S Octa-Core (ARM A75 x 2 + A55 x 6)   |     |    - 85dB Piezoceramic Chime  |  |
|  | - 4 GB LPDDR4X RAM + 64 GB eMMC 5.1 Storage           |     |    - AIS-071 Telltale Chime   |  |
|  | - Android 14 / 15 Automotive OS                       |     |    - Operates during OS crash |  |
|  | - Wi-Fi 802.11ac Dual-Band + Bluetooth 5.0            |     +-------------------------------+  |
|  +------------+----------------------------+-------------+                                        |
|               |                            |                                                      |
|     MIPI-DSI  |                  HDMI 1.4b | Extended Video Pipe                                  |
|   Video Link  |                 1080p60 Capable                                                   |
|               v                            v                                                      |
|  +------------+-------------+  +-----------+---------------------------------------------------+  |
|  |   DISPLAY 0: 10.1" IVI   |  |            ITEM B: DEDICATED DIGITAL CLUSTER                  |  |
|  | - 1280 x 720 Native IPS  |  | - 8.8" to 12.3" Ultra-Wide Bar IPS Panel (1920x720 / 1280x480) |  |
|  | - Capacitive Multi-Touch |  | - Cold-Boot Telltale & Speedometer Readiness &lt; 4.5 Seconds     |  |
|  | - Center Console Infotain|  | - Sunlight Readable (&gt;600 nits, Anti-Glare Optical Bond)       |  |
|  +--------------------------+  +---------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
    </pre>

    <!-- Section 2 -->
    <h2>2. 6-Layer Automotive PCB Stackup Specification</h2>
    <p>
      The printed circuit board shall be manufactured in accordance with IPC-6012 Class 2 and IPC-A-610 Class 2 Automotive. Base material: Shengyi S1000-2M or ITEQ IT-180A High-Tg FR-4 (Tg &ge; 170&deg;C, CTI &ge; 600V). Total finished thickness: 1.6 mm &plusmn; 10%. Surface finish: ENIG (Electroless Nickel Immersion Gold).
    </p>

    <table>
      <thead>
        <tr>
          <th>Layer #</th>
          <th>Layer Name</th>
          <th>Type</th>
          <th>Thickness</th>
          <th>Copper Wt</th>
          <th>Material</th>
          <th>Design Rules & Function</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>L1</strong></td>
          <td><strong>L1_Top_Signal_RF</strong></td>
          <td>COPPER</td>
          <td>0.035 mm</td>
          <td>1.0 oz (35 &micro;m)</td>
          <td>ED Copper</td>
          <td>High-speed diff pairs (HDMI 100&Omega;, USB 90&Omega;, LVDS), 50&Omega; RF microstrips, SMT pads</td>
        </tr>
        <tr>
          <td>D1</td>
          <td>Dielectric_Prepreg_1</td>
          <td>DIELECTRIC</td>
          <td>0.100 mm</td>
          <td>&mdash;</td>
          <td>Prepreg 2116</td>
          <td>High-Tg FR-4 (Dk=4.2). Tight coupling to L2 GND for low EMI loop area</td>
        </tr>
        <tr>
          <td><strong>L2</strong></td>
          <td><strong>L2_GND_Plane</strong></td>
          <td>COPPER</td>
          <td>0.018 mm</td>
          <td>0.5 oz (18 &micro;m)</td>
          <td>Solid Copper</td>
          <td>Continuous solid ground reference. Strictly zero splits under high-speed traces</td>
        </tr>
        <tr>
          <td>D2</td>
          <td>Dielectric_Core_1</td>
          <td>CORE</td>
          <td>0.200 mm</td>
          <td>&mdash;</td>
          <td>FR-4 Core (Dk=4.4)</td>
          <td>Rigid core isolating ground plane from internal signal routing</td>
        </tr>
        <tr>
          <td><strong>L3</strong></td>
          <td><strong>L3_Inner_Signal_1</strong></td>
          <td>COPPER</td>
          <td>0.018 mm</td>
          <td>0.5 oz (18 &micro;m)</td>
          <td>ED Copper</td>
          <td>Internal CAN bus lines, UART/SPI, I2C touch routing, general-purpose I/O</td>
        </tr>
        <tr>
          <td>D3</td>
          <td>Dielectric_Prepreg_2</td>
          <td>DIELECTRIC</td>
          <td>0.150 mm</td>
          <td>&mdash;</td>
          <td>Prepreg 7628</td>
          <td>Prepreg isolating signal layer from power plane</td>
        </tr>
        <tr>
          <td><strong>L4</strong></td>
          <td><strong>L4_Power_Plane</strong></td>
          <td>COPPER</td>
          <td>0.035 mm</td>
          <td>1.0 oz (35 &micro;m)</td>
          <td>Split Plane</td>
          <td>Power islands: +12V Clean, +5.0V Sys, +3.8V SoC VBAT, +3.3V Logic</td>
        </tr>
        <tr>
          <td>D4</td>
          <td>Dielectric_Core_2</td>
          <td>CORE</td>
          <td>0.200 mm</td>
          <td>&mdash;</td>
          <td>FR-4 Core</td>
          <td>Rigid structural core isolating power plane from secondary ground plane</td>
        </tr>
        <tr>
          <td><strong>L5</strong></td>
          <td><strong>L5_GND_Shield</strong></td>
          <td>COPPER</td>
          <td>0.018 mm</td>
          <td>0.5 oz (18 &micro;m)</td>
          <td>Solid Copper</td>
          <td>Secondary continuous ground reference plane providing stripline shielding</td>
        </tr>
        <tr>
          <td>D5</td>
          <td>Dielectric_Prepreg_3</td>
          <td>DIELECTRIC</td>
          <td>0.100 mm</td>
          <td>&mdash;</td>
          <td>Prepreg 2116</td>
          <td>Prepreg isolating bottom layer from ground shield</td>
        </tr>
        <tr>
          <td><strong>L6</strong></td>
          <td><strong>L6_Bottom_Power_Thermal</strong></td>
          <td>COPPER</td>
          <td>0.035 mm</td>
          <td>1.0 oz (35 &micro;m)</td>
          <td>ED Copper</td>
          <td>Thermal dissipation copper flood, buck regulator thermal relief, audio amp heat pad</td>
        </tr>
      </tbody>
    </table>

    <!-- Section 3 -->
    <h2>3. Automotive Wiring Harness & Connector Pinouts</h2>

    <h3>3.1 Connector J1: Main 16-Pin Sealed Automotive ISO Harness</h3>
    <p><strong>Part Number:</strong> TE Connectivity 1-967616-1 (Mating Housing: 1-967624-1) &middot; Location: X=15mm, Y=90mm</p>
    <table>
      <thead>
        <tr>
          <th>Pin</th>
          <th>Signal Name</th>
          <th>Type</th>
          <th>Wire Gauge</th>
          <th>Color</th>
          <th>Function & Electrical Limits</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>1</td><td><strong>BATT_12V_PERM</strong></td><td>POWER</td><td>16 AWG</td><td>Yellow</td><td>Continuous +12V unswitched battery feed; fused at 15A</td></tr>
        <tr><td>2</td><td><strong>ACC_IGNITION_IN</strong></td><td>POWER</td><td>18 AWG</td><td>Red</td><td>Switched +12V ignition sense; triggers system power sequencing</td></tr>
        <tr><td>3</td><td><strong>CHASSIS_GND</strong></td><td>GROUND</td><td>16 AWG</td><td>Black</td><td>Primary vehicle chassis power ground return</td></tr>
        <tr><td>4</td><td><strong>CAN_HIGH</strong></td><td>CAN_BUS</td><td>20 AWG TP</td><td>Yellow/Black</td><td>High-speed CAN 2.0B differential high (500 kbps, 120&Omega;)</td></tr>
        <tr><td>5</td><td><strong>CAN_LOW</strong></td><td>CAN_BUS</td><td>20 AWG TP</td><td>Green/Black</td><td>High-speed CAN 2.0B differential low (500 kbps, 120&Omega;)</td></tr>
        <tr><td>6</td><td><strong>REVERSE_GEAR_TRIG</strong></td><td>DIGITAL</td><td>20 AWG</td><td>Orange/White</td><td>+12V active-high trigger; hardware interrupt switches camera &lt;300ms</td></tr>
        <tr><td>7</td><td><strong>ILLUMINATION_IN</strong></td><td>DIGITAL</td><td>20 AWG</td><td>Orange</td><td>+12V headlight sense line for night-mode display dimming</td></tr>
        <tr><td>8</td><td><strong>SPEED_PULSE_IN</strong></td><td>DIGITAL</td><td>22 AWG</td><td>Pink</td><td>Wheel speed sensor (VSS) pulse for dead-reckoning navigation</td></tr>
        <tr><td>9</td><td><strong>BRAKE_PEDAL_TRIG</strong></td><td>DIGITAL</td><td>20 AWG</td><td>Brown</td><td>Brake switch input for AIS-071 emergency braking telltale</td></tr>
        <tr><td>10</td><td><strong>BUZZER_EXT_OUT</strong></td><td>AUDIO</td><td>20 AWG</td><td>Purple</td><td>Dedicated line driving external 85dB piezoceramic safety chime</td></tr>
        <tr><td>11</td><td><strong>SPK_FL_POS</strong></td><td>AUDIO</td><td>18 AWG</td><td>White</td><td>Front Left Speaker positive output (+) from TDA7851L amplifier</td></tr>
        <tr><td>12</td><td><strong>SPK_FL_NEG</strong></td><td>AUDIO</td><td>18 AWG</td><td>White/Black</td><td>Front Left Speaker negative output (-) from TDA7851L amplifier</td></tr>
        <tr><td>13</td><td><strong>SPK_FR_POS</strong></td><td>AUDIO</td><td>18 AWG</td><td>Gray</td><td>Front Right Speaker positive output (+) from TDA7851L amplifier</td></tr>
        <tr><td>14</td><td><strong>SPK_FR_NEG</strong></td><td>AUDIO</td><td>18 AWG</td><td>Gray/Black</td><td>Front Right Speaker negative output (-) from TDA7851L amplifier</td></tr>
        <tr><td>15</td><td><strong>STEERING_SWC_KEY1</strong></td><td>ANALOG</td><td>22 AWG</td><td>Brown/Black</td><td>Resistive steering wheel control channel 1 (ADC voltage divider)</td></tr>
        <tr><td>16</td><td><strong>STEERING_SWC_KEY2</strong></td><td>ANALOG</td><td>22 AWG</td><td>Brown/White</td><td>Resistive steering wheel control channel 2 (ADC voltage divider)</td></tr>
      </tbody>
    </table>

    <h3>3.2 Connector J2: 20-Pin Auxiliary Video, Camera & USB Harness</h3>
    <p><strong>Part Number:</strong> Molex Micro-Fit 3.0 Dual Row 43025-2000 &middot; Location: X=140mm, Y=90mm</p>
    <table>
      <thead>
        <tr>
          <th>Pin</th>
          <th>Signal Name</th>
          <th>Type</th>
          <th>Wire Spec</th>
          <th>Function Description</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>1</td><td><strong>AHD_CAM_IN_POS</strong></td><td>VIDEO</td><td>RG-174 Coax</td><td>AHD 720p/1080p camera composite video center pin input</td></tr>
        <tr><td>2</td><td><strong>AHD_CAM_GND</strong></td><td>GROUND</td><td>Shield Braid</td><td>Video ground return and coaxial outer shield</td></tr>
        <tr><td>3</td><td><strong>CAM_PWR_12V_OUT</strong></td><td>POWER</td><td>20 AWG</td><td>Switched +12V power output (up to 1.0A) to power reverse camera</td></tr>
        <tr><td>4</td><td><strong>USB_OTG_DP</strong></td><td>USB</td><td>24 AWG Shielded</td><td>USB 2.0 Host / Fastboot flash data plus (90&Omega; differential)</td></tr>
        <tr><td>5</td><td><strong>USB_OTG_DM</strong></td><td>USB</td><td>24 AWG Shielded</td><td>USB 2.0 Host / Fastboot flash data minus (90&Omega; differential)</td></tr>
        <tr><td>6</td><td><strong>USB_OTG_VBUS</strong></td><td>POWER</td><td>20 AWG</td><td>+5.0V VBUS power output (2.1A current-limited for phone charging)</td></tr>
        <tr><td>7</td><td><strong>USB_OTG_GND</strong></td><td>GROUND</td><td>20 AWG</td><td>USB port ground return</td></tr>
        <tr><td>8-10</td><td><strong>USB2_HOST</strong></td><td>USB</td><td>24 AWG Shielded</td><td>Secondary USB 2.0 port for dashcam / offline telemetry flash drive</td></tr>
        <tr><td>11-14</td><td><strong>ESP_PROGRAMMING</strong></td><td>UART</td><td>26 AWG</td><td>ESP32-S3 Micro-VCU UART TX, RX, BOOT0, and RESET programming pins</td></tr>
        <tr><td>15-16</td><td><strong>MIC_EXT</strong></td><td>AUDIO</td><td>24 AWG Shielded</td><td>Handsfree external microphone with 2.5V phantom bias</td></tr>
        <tr><td>17-18</td><td><strong>LINE_OUT_SUB</strong></td><td>AUDIO</td><td>22 AWG</td><td>Subwoofer RCA line-level pre-amp output</td></tr>
        <tr><td>19</td><td><strong>AMP_REMOTE_OUT</strong></td><td>DIGITAL</td><td>22 AWG</td><td>+12V switched remote turn-on trigger for external amplifier</td></tr>
        <tr><td>20</td><td><strong>RESERVED_CAN2</strong></td><td>CAN_BUS</td><td>20 AWG TP</td><td>Reserved secondary vehicle body-CAN interface</td></tr>
      </tbody>
    </table>

    <!-- Section 4 -->
    <h2>4. Hardware Test Point (TP) Reference Matrix</h2>
    <table>
      <thead>
        <tr>
          <th>TP #</th>
          <th>Signal Name</th>
          <th>Subsystem</th>
          <th>PCB Location</th>
          <th>Nominal Level</th>
          <th>Tolerance</th>
          <th>Max Ripple</th>
          <th>Acceptance Criteria</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>TP1</strong></td><td>BATT_RAW_IN</td><td>POWER</td><td>X=12.5, Y=92.0</td><td>+12.0 V</td><td>9.0V to 16.0V</td><td>&lt;100 mVp-p</td><td>Must read 12.0V &plusmn; 0.2V on 12V bench supply</td></tr>
        <tr><td><strong>TP2</strong></td><td>VCC_12V_CLEAN</td><td>POWER</td><td>X=24.0, Y=86.5</td><td>+11.8 V</td><td>&plusmn;0.3 V</td><td>&lt;50 mVp-p</td><td>Post P-MOS; voltage drop &le; 0.2V across Q1</td></tr>
        <tr><td><strong>TP3</strong></td><td>VCC_5V0_SYS</td><td>POWER</td><td>X=42.0, Y=82.0</td><td>+5.05 V</td><td>&plusmn;2% (4.95V - 5.15V)</td><td>&lt;25 mVp-p</td><td>Primary MPQ4436 buck output; 400 kHz switching</td></tr>
        <tr><td><strong>TP4</strong></td><td>VBAT_3V8_SOC</td><td>POWER</td><td>X=58.0, Y=70.0</td><td>+3.80 V</td><td>&plusmn;1.5% (3.74V - 3.86V)</td><td>&lt;20 mVp-p</td><td>Dedicated Unisoc PMIC input supply rail</td></tr>
        <tr><td><strong>TP5</strong></td><td>VDD_3V3_MCU</td><td>POWER</td><td>X=82.0, Y=84.0</td><td>+3.30 V</td><td>&plusmn;1.5% (3.25V - 3.35V)</td><td>&lt;15 mVp-p</td><td>Micro-VCU & CAN transceiver logic supply</td></tr>
        <tr><td><strong>TP6</strong></td><td>VDD_1V8_LPDDR</td><td>POWER</td><td>X=72.0, Y=52.0</td><td>+1.80 V</td><td>&plusmn;1.0% (1.78V - 1.82V)</td><td>&lt;10 mVp-p</td><td>LPDDR4X memory & eMMC 5.1 core rail</td></tr>
        <tr><td><strong>TP7</strong></td><td>VDD_1V1_CORE</td><td>POWER</td><td>X=66.0, Y=44.0</td><td>+1.10 V</td><td>&plusmn;1.0% (1.08V - 1.12V)</td><td>&lt;10 mVp-p</td><td>Unisoc Octa-Core CPU supply rail</td></tr>
        <tr><td><strong>TP8</strong></td><td>SYS_RESET_N</td><td>RESET</td><td>X=50.0, Y=62.0</td><td>+3.30 V</td><td>Logic High &gt; 2.8V</td><td>N/A</td><td>Active LOW reset; delay 80ms &plusmn; 20ms post 3.3V rise</td></tr>
        <tr><td><strong>TP9</strong></td><td>XTAL_24M_OUT</td><td>CLOCK</td><td>X=60.0, Y=35.0</td><td>1.2 Vp-p</td><td>24.000 MHz &plusmn; 20 ppm</td><td>Sinusoidal</td><td>Clean sine wave without amplitude clipping</td></tr>
        <tr><td><strong>TP10</strong></td><td>XTAL_40M_ESP</td><td>CLOCK</td><td>X=95.0, Y=78.0</td><td>1.8 Vp-p</td><td>40.000 MHz &plusmn; 10 ppm</td><td>Sinusoidal</td><td>Clean sine wave driving ESP32-S3</td></tr>
        <tr><td><strong>TP11-12</strong></td><td>CAN_BUS_H/L</td><td>CAN</td><td>X=30.0, Y=76.0</td><td>2.5V Rec / Diff 2.0V Dom</td><td>&plusmn;0.2 V</td><td>Differential</td><td>Meets ISO 11898-2 differential specifications</td></tr>
        <tr><td><strong>TP15</strong></td><td>ESP_CHIME_PWM</td><td>AUDIO</td><td>X=102.0, Y=74.0</td><td>3.3V Square</td><td>2.4 kHz &plusmn; 10%</td><td>50% Duty</td><td>Safety chime square wave driving Q3 buzzer (85dB)</td></tr>
        <tr><td><strong>TP17</strong></td><td>HDMI_CLK_DIFF</td><td>VIDEO</td><td>X=150.0, Y=45.0</td><td>500 mVp-p</td><td>74.25 MHz (720p60)</td><td>Clean Eye Mask</td><td>Instrument cluster secondary video clock</td></tr>
        <tr><td><strong>TP20</strong></td><td>REV_GEAR_SENSE</td><td>SENSE</td><td>X=128.0, Y=78.0</td><td>+12.0 V / 0.0 V</td><td>&gt;8.0V for Active</td><td>Debounced</td><td>Reverse trigger hardware sense input (&lt;300ms)</td></tr>
      </tbody>
    </table>

    <!-- Section 5 -->
    <h2>5. Stage-by-Stage Hardware Bring-Up Procedure & Checklist</h2>

    <div class="phase-card">
      <div class="phase-header">
        <span class="phase-title">Phase 1: Unpowered Inspection & Cold Rail Impedance Checks</span>
        <span class="phase-time">Est. 20 min</span>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 1.1: BATT_12V Power Input Short-Circuit Check</div>
          <div class="step-desc">Measure DC resistance between TP1 (BATT_RAW_IN) and GND. Must be &gt; 100 k&Omega;.</div>
          <div class="step-meta"><span>Pass: R &gt; 50 k&Omega;</span> <span>Measured: ____________ k&Omega;</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 1.2: +5.0V Buck Output Impedance Check</div>
          <div class="step-desc">Measure DC resistance between TP3 (VCC_5V0_SYS) and Ground. Must be &gt; 1.0 k&Omega;.</div>
          <div class="step-meta"><span>Pass: R &gt; 1.0 k&Omega;</span> <span>Measured: ____________ k&Omega;</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 1.3: +3.8V SoC VBAT Rail Impedance Check</div>
          <div class="step-desc">Measure DC resistance between TP4 (VBAT_3V8_SOC) and Ground. Must be &gt; 250 &Omega;.</div>
          <div class="step-meta"><span>Pass: R &gt; 250 &Omega;</span> <span>Measured: ____________ &Omega;</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 1.4: +1.8V Memory & +1.1V Core Rail Impedance Checks</div>
          <div class="step-desc">Measure resistance on TP6 (+1.8V) and TP7 (+1.1V Core). +1.1V Core normally reads 15&Omega; to 50&Omega; (must not be 0.0&Omega; short).</div>
          <div class="step-meta"><span>Pass: +1.8V &gt; 100&Omega;, +1.1V &gt; 10&Omega;</span> <span>Core: ____________ &Omega;</span></div>
        </div>
      </div>
    </div>

    <div class="phase-card">
      <div class="phase-header">
        <span class="phase-title">Phase 2: Controlled Current-Limited Power-Up & DC Rail Sequencing</span>
        <span class="phase-time">Est. 25 min</span>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 2.1: Bench Power Supply Initial On (Smoke Test)</div>
          <div class="step-desc">Set DC bench power supply to 12.0V with current limit clamped at 500mA. Apply power. Standby current must settle &lt; 180mA.</div>
          <div class="step-meta"><span>Pass: Current &lt; 350mA; No thermal hot spots &gt; 45&deg;C</span> <span>Measured: ____________ mA</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 2.2: Validate +5.0V System Rail Voltage & Ripple</div>
          <div class="step-desc">Connect oscilloscope probe to TP3 (VCC_5V0_SYS). Verify 5.05V &plusmn; 0.10V and ripple &lt; 25 mVp-p.</div>
          <div class="step-meta"><span>Pass: 4.95V &le; V &le; 5.15V, Ripple &lt; 40 mVp-p</span> <span>Measured: ____________ V</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 2.3: Validate Power-On Reset Delay (TP8 SYS_RESET_N)</div>
          <div class="step-desc">Observe TP8 reset line transition on scope. Must rise monotonically 80ms &plusmn; 20ms after +3.3V rail stabilizes.</div>
          <div class="step-meta"><span>Pass: Delay between 50ms and 120ms</span> <span>Measured: ____________ ms</span></div>
        </div>
      </div>
    </div>

    <div class="phase-card">
      <div class="phase-header">
        <span class="phase-title">Phase 4: Micro-VCU (ESP32-S3) Firmware & CAN 2.0B Validation</span>
        <span class="phase-time">Est. 30 min</span>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 4.1: Flash Micro-VCU Firmware via esptool.py</div>
          <div class="step-desc">Connect UART adapter to J2 Pins 11-14. Pull ESP_BOOT0 to GND. Flash micro_vcu_bringup_v2.5.bin at 921600 baud.</div>
          <div class="step-meta"><span>Pass: Console outputs '[MICRO-VCU-INIT] ISHMIN EV COCKPIT BRIDGE READY'</span> <span>Status: [ ] PASS</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 4.2: CAN Bus Loopback & Frame Ingestion at 500 kbps</div>
          <div class="step-desc">Transmit test CAN frames (IDs 0x100 and 0x104) from PCAN. Verify ACK bit and zero bus passive errors.</div>
          <div class="step-meta"><span>Pass: Zero CAN error frames; bus load 12%</span> <span>Error Count: ____________</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 4.3: Independent 85dB Safety Chime Buzzer Test</div>
          <div class="step-desc">Trigger GPIO4 2.4 kHz PWM chime. Measure sound pressure level at 1.0 meter using sound meter.</div>
          <div class="step-meta"><span>Pass: SPL &ge; 85 dB(A) @ 1.0 m</span> <span>Measured: ____________ dB(A)</span></div>
        </div>
      </div>
    </div>

    <div class="phase-card">
      <div class="phase-header">
        <span class="phase-title">Phase 5 & 6: Android OS Flashing & Dual Display Validation</span>
        <span class="phase-time">Est. 50 min</span>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 5.1: Flash Android 14/15 Automotive OS Pac Image</div>
          <div class="step-desc">Connect USB OTG to J2. Open Unisoc SPD ResearchDownload tool and flash Ishmin_Cockpit_Android14_AOSP_v2.5.pac.</div>
          <div class="step-meta"><span>Pass: Green 'PASSED' banner in &lt; 180s</span> <span>Flash Time: ____________ s</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 5.2: Fast-Boot Cluster Readiness Verification (&lt; 4.5 seconds)</div>
          <div class="step-desc">Cold-power the board and measure time until secondary instrument cluster renders speedometer and telltales.</div>
          <div class="step-meta"><span>Pass: Boot time &lt; 4.5 seconds</span> <span>Measured: ____________ s</span></div>
        </div>
      </div>
      <div class="step-item">
        <input type="checkbox" class="step-checkbox">
        <div class="step-content">
          <div class="step-title">Step 6.1: Reverse Camera Hardware Interrupt Latency (&lt; 300 ms)</div>
          <div class="step-desc">Apply +12V to J1 Pin 6 (REVERSE_GEAR_TRIG). Measure time from rising edge to live video on 10.1" screen.</div>
          <div class="step-meta"><span>Pass: Latency strictly &lt; 300 ms</span> <span>Measured: ____________ ms</span></div>
        </div>
      </div>
    </div>

    <!-- Section 6: Sign-off -->
    <h2>6. Vendor Manufacturing & Bring-Up Sign-Off</h2>
    <table style="margin-top: 16px;">
      <thead>
        <tr>
          <th>Milestone</th>
          <th>Deliverable</th>
          <th>Vendor Sign-Off</th>
          <th>Ishmin Motors Lead</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>DFM Review</strong></td>
          <td>Gerber review, 6-layer stackup validation, panelization</td>
          <td>___________________________</td>
          <td>___________________________</td>
          <td>____/____/2026</td>
        </tr>
        <tr>
          <td><strong>SMT Assembly</strong></td>
          <td>5x Proto A board samples, AOI & X-ray inspection report</td>
          <td>___________________________</td>
          <td>___________________________</td>
          <td>____/____/2026</td>
        </tr>
        <tr>
          <td><strong>Phase 1-4 Bring-Up</strong></td>
          <td>DC rails within &plusmn;1.5%, CAN 500k functional, 85dB chime pass</td>
          <td>___________________________</td>
          <td>___________________________</td>
          <td>____/____/2026</td>
        </tr>
        <tr>
          <td><strong>Phase 5-8 Functional</strong></td>
          <td>Android 14/15 booted, dual-display 60fps, reverse camera &lt;300ms</td>
          <td>___________________________</td>
          <td>___________________________</td>
          <td>____/____/2026</td>
        </tr>
        <tr>
          <td><strong>ISO 7637-2 / Burn-In</strong></td>
          <td>Pulse 1 & 2a immunity pass, 4-hour +65&deg;C thermal soak pass</td>
          <td>___________________________</td>
          <td>___________________________</td>
          <td>____/____/2026</td>
        </tr>
      </tbody>
    </table>

    <div style="margin-top: 48px; padding: 20px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; font-size: 11.5px;">
      <p style="margin: 0; color: #475569;">
        <strong>CONFIDENTIALITY & INTELLECTUAL PROPERTY NOTICE:</strong> This specification contains proprietary and trade secret technical information of Ishmin Motors Corp. Possession or receipt of this document does not convey any rights to reproduce or disclose its contents or to manufacture any product disclosed herein without specific written authorization.
      </p>
    </div>
  </div>

  <script>
    function downloadMarkdown() {
      const text = ${JSON.stringify(mdContent)};
      const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Ishmin_Motors_EV_Cockpit_Hardware_BringUp_Specification.md';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    function downloadKiCadNetlist() {
      const kicadText = ${JSON.stringify(generateKiCadNetlist())};
      const blob = new Blob([kicadText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Ishmin_Cockpit_3in1_KiCad.net';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  </script>
</body>
</html>`;
}
