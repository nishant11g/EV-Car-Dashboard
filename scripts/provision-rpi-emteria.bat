@echo off
setlocal

echo ==============================================================
echo  Ishmin Motors EV Cockpit v0.3 - Raspberry Pi 4B Provisioner
echo  emteria.OS Android 16 - APK + Fiery Run Boot + No Rainbow
echo ==============================================================
echo.

set "SCRIPT_DIR=%~dp0"
set "APK_FILE=%SCRIPT_DIR%Ishmin-EV-Cockpit-v0.3-release.apk"
set "OPEN_HU_APK=%SCRIPT_DIR%OpenHeadunit-4.2.1.apk"
set "BOOTANIM_FILE=%SCRIPT_DIR%bootanimation.zip"
set "TAKEOVER_SH=%SCRIPT_DIR%rpi-boot-takeover.sh"

if not exist "%APK_FILE%" (
    echo [ERROR] Missing "%APK_FILE%" in this folder.
    pause
    exit /b 1
)

echo [1/6] Checking ADB connection...
adb devices
echo.

echo [2/6] Installing / Upgrading Ishmin EV Cockpit v0.3 APK...
adb install -r "%APK_FILE%"
if errorlevel 1 (
    echo [WARN] In-place upgrade failed due to signature mismatch. Reinstalling cleanly...
    adb uninstall com.ishminmotors.evcockpit >nul 2>&1
    adb install "%APK_FILE%"
    if errorlevel 1 (
        echo [ERROR] APK install failed. Check ADB connection.
        pause
        exit /b 1
    )
)

echo.
echo [3/6] Installing / Upgrading Open Headunit Android Auto Receiver...
if exist "%OPEN_HU_APK%" (
    adb install -r -g "%OPEN_HU_APK%"
) else (
    echo [INFO] OpenHeadunit-4.2.1.apk not found in folder; skipping Open Headunit install.
)

echo.
echo [4/6] Pushing Fiery Run bootanimation.zip and takeover script to device...
if exist "%BOOTANIM_FILE%" (
    adb push "%BOOTANIM_FILE%" /data/local/tmp/ishmin_bootanimation.zip
) else (
    echo [WARN] bootanimation.zip not found next to this script; skipping push.
)

if not exist "%TAKEOVER_SH%" (
    echo [ERROR] Missing "%TAKEOVER_SH%" in this folder.
    pause
    exit /b 1
)

adb push "%TAKEOVER_SH%" /data/local/tmp/ishmin_provision.sh
adb shell "sed -i 's/\r$//' /data/local/tmp/ishmin_provision.sh && chmod 755 /data/local/tmp/ishmin_provision.sh"

echo.
echo [5/6] Applying root boot takeover without dropping Wi-Fi ADB...
adb shell "if [ $(id -u) = 0 ]; then sh /data/local/tmp/ishmin_provision.sh; elif command -v sushell >/dev/null 2>&1; then sushell < /data/local/tmp/ishmin_provision.sh; elif command -v su >/dev/null 2>&1; then su -c 'sh /data/local/tmp/ishmin_provision.sh'; else echo '[ERROR] Root shell not available. Enable Root in emteria.OS Settings.'; exit 1; fi"
if errorlevel 1 (
    echo.
    echo [WARN] Could not elevate via sushell/su. Check that Root access is enabled in emteria.OS Settings.
    pause
    exit /b 1
)

echo.
echo [6/6] Rebooting Raspberry Pi 4B to apply Fiery Run boot takeover...
adb reboot
echo.
echo Done! Your Raspberry Pi 4B will now boot straight into Ishmin EV Cockpit with Open Headunit ready.
pause
