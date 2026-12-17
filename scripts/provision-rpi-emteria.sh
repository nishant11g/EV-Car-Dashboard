#!/usr/bin/env bash
# Ishmin Motors EV Cockpit v0.3 - Raspberry Pi 4B (emteria.OS Android 16) Provisioner
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APK_FILE="${SCRIPT_DIR}/Ishmin-EV-Cockpit-v0.3-release.apk"
OPEN_HU_APK="${SCRIPT_DIR}/OpenHeadunit-4.2.1.apk"
BOOTANIM_FILE="${SCRIPT_DIR}/bootanimation.zip"
TAKEOVER_SH="${SCRIPT_DIR}/rpi-boot-takeover.sh"

if [ ! -f "$APK_FILE" ]; then
  echo "[ERROR] Missing $APK_FILE"
  exit 1
fi

echo "[1/6] Installing / Upgrading Ishmin EV Cockpit v0.3 APK..."
if ! adb install -r "$APK_FILE"; then
  echo "[WARN] Signature mismatch with older build; reinstalling cleanly..."
  adb uninstall com.ishminmotors.evcockpit || true
  adb install "$APK_FILE"
fi

echo "[2/6] Installing / Upgrading Open Headunit Android Auto Receiver..."
if [ -f "$OPEN_HU_APK" ]; then
  adb install -r -g "$OPEN_HU_APK" || true
else
  echo "[INFO] OpenHeadunit-4.2.1.apk not found next to script; skipping."
fi

echo "[3/6] Pushing Fiery Run bootanimation.zip and takeover script..."
if [ -f "$BOOTANIM_FILE" ]; then
  adb push "$BOOTANIM_FILE" /data/local/tmp/ishmin_bootanimation.zip
fi
adb push "$TAKEOVER_SH" /data/local/tmp/ishmin_provision.sh
adb shell "sed -i 's/\r$//' /data/local/tmp/ishmin_provision.sh && chmod 755 /data/local/tmp/ishmin_provision.sh"

echo "[4/6] Applying Fiery Run boot animation, disable_splash=1, and HOME launcher..."
adb shell "if [ \$(id -u) = 0 ]; then sh /data/local/tmp/ishmin_provision.sh; elif command -v sushell >/dev/null 2>&1; then sushell < /data/local/tmp/ishmin_provision.sh; elif command -v su >/dev/null 2>&1; then su -c 'sh /data/local/tmp/ishmin_provision.sh'; else echo '[ERROR] Root shell not available. Enable Root in emteria.OS Settings.'; exit 1; fi"

echo "[5/6] Rebooting Raspberry Pi 4B..."
adb reboot
echo "[6/6] Done!"
