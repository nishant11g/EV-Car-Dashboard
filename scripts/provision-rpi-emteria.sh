#!/usr/bin/env bash
# Ishmin Motors EV Cockpit v0.3 - Raspberry Pi 4B (emteria.OS Android 16) Provisioner
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APK_FILE="${SCRIPT_DIR}/Ishmin-EV-Cockpit-v0.3-release.apk"
BOOTANIM_FILE="${SCRIPT_DIR}/bootanimation.zip"

if [ ! -f "$APK_FILE" ]; then
  echo "[ERROR] Missing $APK_FILE"
  exit 1
fi

echo "[1/5] Installing / Upgrading Ishmin EV Cockpit v0.3 APK..."
if ! adb install -r "$APK_FILE"; then
  echo "[WARN] Signature mismatch with older build; reinstalling cleanly..."
  adb uninstall com.ishminmotors.evcockpit || true
  adb install "$APK_FILE"
fi

echo "[2/5] Pushing Fiery Run bootanimation.zip..."
if [ -f "$BOOTANIM_FILE" ]; then
  adb push "$BOOTANIM_FILE" /data/local/tmp/ishmin_bootanimation.zip
fi

echo "[3/5] Elevating ADB / root shell..."
adb root >/dev/null 2>&1 || true
sleep 2

echo "[4/5] Applying Fiery Run boot animation, disable_splash=1, and HOME launcher..."
adb shell 'cat << "EOF" > /data/local/tmp/ishmin_provision.sh
#!/system/bin/sh
echo "  -> Running as: $(id)"
if [ -f /data/local/tmp/ishmin_bootanimation.zip ]; then
  mkdir -p /data/local
  cat /data/local/tmp/ishmin_bootanimation.zip > /data/local/bootanimation.zip
  chmod 644 /data/local/bootanimation.zip
  chown root:root /data/local/bootanimation.zip 2>/dev/null || true
  restorecon /data/local/bootanimation.zip 2>/dev/null || true
  mount -o remount,rw /oem 2>/dev/null || true
  mkdir -p /oem/media 2>/dev/null || true
  cat /data/local/tmp/ishmin_bootanimation.zip > /oem/media/bootanimation.zip 2>/dev/null || true
  chmod 755 /oem/media 2>/dev/null || true
  chmod 644 /oem/media/bootanimation.zip 2>/dev/null || true
  chown root:root /oem/media/bootanimation.zip 2>/dev/null || true
  restorecon -R /oem/media 2>/dev/null || true
  echo "  -> [OK] Installed Fiery Run bootanimation.zip"
fi
BOOT_DIR=""
TEMP_MOUNTED=0
for d in /boot /mnt/boot /mnt/vendor/boot; do
  if [ -f "$d/config.txt" ]; then BOOT_DIR="$d"; break; fi
done
if [ -z "$BOOT_DIR" ]; then
  TMP_BOOT=/data/local/tmp/ishmin_rpi_boot
  mkdir -p "$TMP_BOOT"
  for dev in /dev/block/mmcblk0p1 /dev/block/mmcblk1p1 /dev/block/by-name/boot /dev/block/platform/*/by-name/boot; do
    if [ -b "$dev" ]; then
      if mount -t vfat -o rw "$dev" "$TMP_BOOT" 2>/dev/null || mount -o rw "$dev" "$TMP_BOOT" 2>/dev/null; then
        if [ -f "$TMP_BOOT/config.txt" ]; then BOOT_DIR="$TMP_BOOT"; TEMP_MOUNTED=1; break; fi
        umount "$TMP_BOOT" 2>/dev/null || true
      fi
    fi
  done
fi
if [ -n "$BOOT_DIR" ]; then
  mount -o remount,rw "$BOOT_DIR" 2>/dev/null || true
  CFG="$BOOT_DIR/config.txt"
  if [ -f "$CFG" ] && ! grep -Eq "^[[:space:]]*disable_splash=1" "$CFG"; then
    printf "\n# Ishmin Motors EV Cockpit - suppress RPi rainbow screen\ndisable_splash=1\navoid_warnings=1\n" >> "$CFG"
  fi
  CMD="$BOOT_DIR/cmdline.txt"
  if [ -f "$CMD" ]; then
    LINE=$(tr -d "\r\n" < "$CMD")
    CHANGED=0
    case " $LINE " in *" logo.nologo "*) ;; *) LINE="$LINE logo.nologo"; CHANGED=1 ;; esac
    case " $LINE " in *" consoleblank=1 "*) ;; *) LINE="$LINE consoleblank=1"; CHANGED=1 ;; esac
    if [ "$CHANGED" -eq 1 ]; then printf "%s\n" "$LINE" > "$CMD"; fi
  fi
  sync
  echo "  -> [OK] Updated $CFG (disable_splash=1)"
  if [ "$TEMP_MOUNTED" -eq 1 ]; then umount "$BOOT_DIR" 2>/dev/null || true; fi
else
  echo "  -> [WARN] Could not locate RPi /boot/config.txt on device."
fi
cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true
locksettings set-disabled true 2>/dev/null || true
settings put system screen_off_timeout 2147483647 2>/dev/null || true
sync
echo "  -> [OK] Default HOME launcher locked to Ishmin EV Cockpit."
EOF
chmod 755 /data/local/tmp/ishmin_provision.sh
if [ "$(id -u)" = "0" ]; then
  sh /data/local/tmp/ishmin_provision.sh
elif command -v sushell >/dev/null 2>&1; then
  sushell < /data/local/tmp/ishmin_provision.sh
elif command -v su >/dev/null 2>&1; then
  su -c "sh /data/local/tmp/ishmin_provision.sh"
else
  echo "[ERROR] Root shell not available via ADB. Enable Root in emteria.OS Settings."
  exit 1
fi'

echo "[5/5] Rebooting Raspberry Pi 4B..."
adb reboot
echo "Done!"
