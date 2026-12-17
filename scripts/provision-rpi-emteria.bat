@echo off
setlocal enabledelayedexpansion

echo ==============================================================
echo  Ishmin Motors EV Cockpit v0.3 - Raspberry Pi 4B Provisioner
echo  (emteria.OS Android 16 - APK + Fiery Run Boot + No Rainbow)
echo ==============================================================
echo.

set "SCRIPT_DIR=%~dp0"
set "APK_FILE=%SCRIPT_DIR%Ishmin-EV-Cockpit-v0.3-release.apk"
set "BOOTANIM_FILE=%SCRIPT_DIR%bootanimation.zip"

if not exist "%APK_FILE%" (
    echo [ERROR] Missing "%APK_FILE%" in this folder.
    pause
    exit /b 1
)

echo [1/5] Checking ADB connection...
adb devices
echo.

echo [2/5] Installing / Upgrading Ishmin EV Cockpit v0.3 APK...
adb install -r "%APK_FILE%"
if errorlevel 1 (
    echo [WARN] In-place upgrade failed (signature mismatch with an older build). Reinstalling cleanly...
    adb uninstall com.ishminmotors.evcockpit >nul 2>&1
    adb install "%APK_FILE%"
    if errorlevel 1 (
        echo [ERROR] APK install failed. Check ADB connection.
        pause
        exit /b 1
    )
)

echo.
echo [3/5] Pushing Fiery Run bootanimation.zip to device...
if exist "%BOOTANIM_FILE%" (
    adb push "%BOOTANIM_FILE%" /data/local/tmp/ishmin_bootanimation.zip
) else (
    echo [WARN] bootanimation.zip not found next to this script; skipping push.
)

echo.
echo [4/5] Applying root boot takeover (hide Rainbow + emteria logo + set default HOME)...
adb root >nul 2>&1
timeout /t 2 /nobreak >nul

set "REMOTE_SCRIPT=/data/local/tmp/ishmin_provision.sh"

(
echo #!/system/bin/sh
echo echo "  -> Running as: $(id)"
echo if [ -f /data/local/tmp/ishmin_bootanimation.zip ]; then
echo   mkdir -p /data/local
echo   cat /data/local/tmp/ishmin_bootanimation.zip ^> /data/local/bootanimation.zip
echo   chmod 644 /data/local/bootanimation.zip
echo   chown root:root /data/local/bootanimation.zip 2^>/dev/null ^|^| true
echo   restorecon /data/local/bootanimation.zip 2^>/dev/null ^|^| true
echo   mount -o remount,rw /oem 2^>/dev/null ^|^| true
echo   mkdir -p /oem/media 2^>/dev/null ^|^| true
echo   cat /data/local/tmp/ishmin_bootanimation.zip ^> /oem/media/bootanimation.zip 2^>/dev/null ^|^| true
echo   chmod 755 /oem/media 2^>/dev/null ^|^| true
echo   chmod 644 /oem/media/bootanimation.zip 2^>/dev/null ^|^| true
echo   chown root:root /oem/media/bootanimation.zip 2^>/dev/null ^|^| true
echo   restorecon -R /oem/media 2^>/dev/null ^|^| true
echo   echo "  -> [OK] Installed Fiery Run bootanimation.zip"
echo fi
echo BOOT_DIR=""
echo TEMP_MOUNTED=0
echo for d in /boot /mnt/boot /mnt/vendor/boot; do
echo   if [ -f "$d/config.txt" ]; then BOOT_DIR="$d"; break; fi
echo done
echo if [ -z "$BOOT_DIR" ]; then
echo   TMP_BOOT=/data/local/tmp/ishmin_rpi_boot
echo   mkdir -p "$TMP_BOOT"
echo   for dev in /dev/block/mmcblk0p1 /dev/block/mmcblk1p1 /dev/block/by-name/boot /dev/block/platform/*/by-name/boot; do
echo     if [ -b "$dev" ]; then
echo       if mount -t vfat -o rw "$dev" "$TMP_BOOT" 2^>/dev/null ^|^| mount -o rw "$dev" "$TMP_BOOT" 2^>/dev/null; then
echo         if [ -f "$TMP_BOOT/config.txt" ]; then BOOT_DIR="$TMP_BOOT"; TEMP_MOUNTED=1; break; fi
echo         umount "$TMP_BOOT" 2^>/dev/null ^|^| true
echo       fi
echo     fi
echo   done
echo fi
echo if [ -n "$BOOT_DIR" ]; then
echo   mount -o remount,rw "$BOOT_DIR" 2^>/dev/null ^|^| true
echo   CFG="$BOOT_DIR/config.txt"
echo   if [ -f "$CFG" ] ^&^& ! grep -Eq '^[[:space:]]*disable_splash=1' "$CFG"; then
echo     printf '\n# Ishmin Motors EV Cockpit - suppress RPi rainbow screen\ndisable_splash=1\navoid_warnings=1\n' ^>^> "$CFG"
echo   fi
echo   CMD="$BOOT_DIR/cmdline.txt"
echo   if [ -f "$CMD" ]; then
echo     LINE=$(tr -d '\r\n' ^< "$CMD")
echo     CHANGED=0
echo     case " $LINE " in *" logo.nologo "*) ;; *) LINE="$LINE logo.nologo"; CHANGED=1 ;; esac
echo     case " $LINE " in *" consoleblank=1 "*) ;; *) LINE="$LINE consoleblank=1"; CHANGED=1 ;; esac
echo     if [ "$CHANGED" -eq 1 ]; then printf '%s\n' "$LINE" ^> "$CMD"; fi
echo   fi
echo   sync
echo   echo "  -> [OK] Updated $CFG (disable_splash=1)"
echo   if [ "$TEMP_MOUNTED" -eq 1 ]; then umount "$BOOT_DIR" 2^>/dev/null ^|^| true; fi
echo else
echo   echo "  -> [WARN] Could not locate RPi /boot/config.txt on device."
echo fi
echo cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2^>/dev/null ^|^| true
echo locksettings set-disabled true 2^>/dev/null ^|^| true
echo settings put system screen_off_timeout 2147483647 2^>/dev/null ^|^| true
echo sync
echo echo "  -> [OK] Default HOME launcher locked to Ishmin EV Cockpit."
) > "%TEMP%\ishmin_provision.sh"

adb push "%TEMP%\ishmin_provision.sh" %REMOTE_SCRIPT% >nul
adb shell "sed -i 's/\r$//' %REMOTE_SCRIPT% && chmod 755 %REMOTE_SCRIPT%"

adb shell "if [ $(id -u) = 0 ]; then sh %REMOTE_SCRIPT%; elif command -v sushell >/dev/null 2>&1; then sushell < %REMOTE_SCRIPT%; elif command -v su >/dev/null 2>&1; then su -c 'sh %REMOTE_SCRIPT%'; else echo '[ERROR] Root shell not available via ADB. Enable Root in emteria.OS Settings.'; exit 1; fi"

echo.
echo [5/5] Rebooting Raspberry Pi 4B to apply Fiery Run boot takeover...
adb reboot
echo.
echo Done! Your Raspberry Pi 4B will now boot straight into Ishmin EV Cockpit.
pause
