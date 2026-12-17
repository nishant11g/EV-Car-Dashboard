# ISHMIN MOTORS EV COCKPIT — HARDWARE BRING-UP SPECIFICATION & VENDOR REQUIREMENT DOCUMENT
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

```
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
```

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
- [ ] **Step 4.1**: Connect USB-to-UART adapter to J2 Pins 11-14. Pull ESP_BOOT0 to GND. Flash `micro_vcu_bringup_v2.5.bin`.
- [ ] **Step 4.2**: Verify console output at 115200 baud prints: `[MICRO-VCU-INIT] ISHMIN EV COCKPIT BRIDGE READY`.
- [ ] **Step 4.3**: Connect PCAN tool across J1 Pins 4 & 5. Measure CAN bus resistance with power OFF = 60.0 Ω ± 2.0 Ω. (Measured: ________ Ω)
- [ ] **Step 4.4**: Transmit test CAN frames (IDs 0x100 and 0x104) at 500 kbps. Verify zero frame errors and ACK generation.
- [ ] **Step 4.5**: Trigger GPIO4 safety chime. Confirm 85 dB SPL @ 1.0 meter sound level on piezoceramic buzzer. (Measured: ________ dB)

### Phase 5: Primary SoC (Unisoc UIS7862S) Flashing & Android Fastboot
- [ ] **Step 5.1**: Connect USB OTG cable to J2 Pins 4-7. Confirm enumeration of Unisoc VCOM Port (VID: 1782, PID: 4d00).
- [ ] **Step 5.2**: Flash `Ishmin_Cockpit_Android14_AOSP_v2.5.pac` using SPD ResearchDownload tool. Confirm 100% write verify.
- [ ] **Step 5.3**: Reboot board. Monitor ADB over USB. Confirm `adb devices` responds within 18 seconds cold boot.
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
| **M7: Final Handover & Sign-Off** | Initial Sample Inspection Report (ISIR), golden sample delivery, release to pilot build | Day T + 30 | ________________________ | ________________________ | [ ] PENDING |

**Approved By (Ishmin Motors VP of Hardware Engineering)**: _____________________________________  
**Date**: ________________________  
**Approved By (Manufacturing Partner Director of Engineering)**: ________________________________  
**Date**: ________________________
