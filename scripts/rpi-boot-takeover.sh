#!/system/bin/sh
# Ishmin Motors EV Cockpit v0.3 - On-Device emteria.OS (Raspberry Pi 4B) Root Boot Takeover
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
else
  echo "  -> [WARN] /data/local/tmp/ishmin_bootanimation.zip not found"
fi

BOOT_DIR=""
TEMP_MOUNTED=0
for d in /boot /mnt/boot /mnt/vendor/boot; do
  if [ -f "$d/config.txt" ]; then
    BOOT_DIR="$d"
    break
  fi
done

if [ -z "$BOOT_DIR" ]; then
  TMP_BOOT=/data/local/tmp/ishmin_rpi_boot
  mkdir -p "$TMP_BOOT"
  for dev in /dev/block/mmcblk0p1 /dev/block/mmcblk1p1 /dev/block/by-name/boot /dev/block/platform/*/by-name/boot; do
    if [ -b "$dev" ]; then
      if mount -t vfat -o rw "$dev" "$TMP_BOOT" 2>/dev/null || mount -o rw "$dev" "$TMP_BOOT" 2>/dev/null; then
        if [ -f "$TMP_BOOT/config.txt" ]; then
          BOOT_DIR="$TMP_BOOT"
          TEMP_MOUNTED=1
          break
        fi
        umount "$TMP_BOOT" 2>/dev/null || true
      fi
    fi
  done
fi

if [ -n "$BOOT_DIR" ]; then
  mount -o remount,rw "$BOOT_DIR" 2>/dev/null || true
  CFG="$BOOT_DIR/config.txt"
  if [ -f "$CFG" ] && ! grep -Eq '^[[:space:]]*disable_splash=1' "$CFG"; then
    printf '\n# Ishmin Motors EV Cockpit - suppress RPi rainbow screen\ndisable_splash=1\navoid_warnings=1\n' >> "$CFG"
  fi
  CMD="$BOOT_DIR/cmdline.txt"
  if [ -f "$CMD" ]; then
    LINE=$(tr -d '\r\n' < "$CMD")
    CHANGED=0
    case " $LINE " in *" logo.nologo "*) ;; *) LINE="$LINE logo.nologo"; CHANGED=1 ;; esac
    case " $LINE " in *" consoleblank=1 "*) ;; *) LINE="$LINE consoleblank=1"; CHANGED=1 ;; esac
    if [ "$CHANGED" -eq 1 ]; then
      printf '%s\n' "$LINE" > "$CMD"
    fi
  fi
  sync
  echo "  -> [OK] Updated $CFG with disable_splash=1 and avoid_warnings=1"
  if [ "$TEMP_MOUNTED" -eq 1 ]; then
    umount "$BOOT_DIR" 2>/dev/null || true
  fi
else
  echo "  -> [WARN] Could not locate RPi /boot/config.txt on device."
fi

cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true
locksettings set-disabled true 2>/dev/null || true
settings put system screen_off_timeout 2147483647 2>/dev/null || true

# Lock RPi display orientation (180 deg / user_rotation 2, auto-rotate off) + auto-accept external HDMI prompt
settings put system accelerometer_rotation 0 2>/dev/null || true
settings put system user_rotation 2 2>/dev/null || true
wm user-rotation lock 2 2>/dev/null || true
setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true
settings put secure mirror_built_in_display 1 2>/dev/null || true
settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true
settings put global enable_freeform_support 0 2>/dev/null || true
appops set com.ishminmotors.evcockpit PROJECT_MEDIA allow 2>/dev/null || true
pm grant com.ishminmotors.evcockpit android.permission.BLUETOOTH_CONNECT 2>/dev/null || true

# Pre-grant Open Headunit (com.andrerinas.headunitrevived) Android Auto / CarPlay permissions if installed
if pm list packages 2>/dev/null | grep -q 'com.andrerinas.headunitrevived'; then
  pm grant com.andrerinas.headunitrevived android.permission.RECORD_AUDIO 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.ACCESS_FINE_LOCATION 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.ACCESS_COARSE_LOCATION 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.BLUETOOTH_CONNECT 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.BLUETOOTH_SCAN 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.BLUETOOTH_ADVERTISE 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.NEARBY_WIFI_DEVICES 2>/dev/null || true
  pm grant com.andrerinas.headunitrevived android.permission.READ_PHONE_STATE 2>/dev/null || true
  appops set com.andrerinas.headunitrevived SYSTEM_ALERT_WINDOW allow 2>/dev/null || true
  echo "  -> [OK] Pre-granted Open Headunit Android Auto receiver permissions"
fi

IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \([0-9][0-9]*\).*/\1/p')
for id in $IDS 1 2 3 4; do
  if [ "$id" != "0" ]; then
    cmd display enable-display "$id" 2>/dev/null || true
  fi
done

# Install EARLIEST-BOOT emteria.OS init script to apply 180-deg rotation before UI even appears
mkdir -p /data/init.d 2>/dev/null || true
cat << 'EARLYEOF' > /data/init.d/01-ishmin-rotate-early.sh
#!/system/bin/sh
### BEGIN INIT INFO
# Exec: init
### END INIT INFO
(
  for i in 1 2 3 4 5 6 7 8 9 10; do
    settings put system accelerometer_rotation 0 2>/dev/null
    settings put system user_rotation 2 2>/dev/null
    wm user-rotation lock 2 2>/dev/null && break
    sleep 1
  done
) &
EARLYEOF
chmod 755 /data/init.d/01-ishmin-rotate-early.sh 2>/dev/null || true
chown root:root /data/init.d/01-ishmin-rotate-early.sh 2>/dev/null || true

# Install persistent emteria.OS /data/init.d root script to keep rotation & auto-enable external HDMI on every boot
cat << 'INITEOF' > /data/init.d/99-ishmin-auto-display.sh
#!/system/bin/sh
### BEGIN INIT INFO
# Exec: ready
### END INIT INFO
settings put system accelerometer_rotation 0 2>/dev/null || true
settings put system user_rotation 2 2>/dev/null || true
wm user-rotation lock 2 2>/dev/null || true
setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true
settings put secure mirror_built_in_display 1 2>/dev/null || true
settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true
settings put global enable_freeform_support 0 2>/dev/null || true
appops set com.ishminmotors.evcockpit PROJECT_MEDIA allow 2>/dev/null || true
for attempt in 1 2 3; do
  settings put system accelerometer_rotation 0 2>/dev/null || true
  settings put system user_rotation 2 2>/dev/null || true
  wm user-rotation lock 2 2>/dev/null || true
  IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \([0-9][0-9]*\).*/\1/p')
  for id in $IDS 1 2 3 4; do
    if [ "$id" != "0" ]; then
      cmd display enable-display "$id" 2>/dev/null || true
    fi
  done
  sleep 2
done
INITEOF
chmod 755 /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true
chown root:root /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true

sync
echo "  -> [OK] Early 180-deg rotation lock, default HOME launcher, & external display auto-yes applied."
