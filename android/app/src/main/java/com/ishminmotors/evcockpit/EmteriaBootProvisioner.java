package com.ishminmotors.evcockpit;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.util.Log;

import java.io.BufferedReader;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Ishmin Motors EV Cockpit v0.3 — Automated emteria.OS (Raspberry Pi 4B) Root Boot, Rotation & Power Provisioner.
 * Runs silently on a background thread when root (su/sushell) is available:
 *   1. Installs bundled Fiery Run bootanimation.zip to /oem/media/bootanimation.zip (+ /data/local fallback).
 *   2. Configures Raspberry Pi /boot/config.txt (disable_splash=1, avoid_warnings=1, boot_delay=0, initial_turbo=30,
 *      lcd_rotate=0|2) and cmdline.txt for instant power-on boot with zero rainbow/console delay.
 *   3. Sets com.ishminmotors.evcockpit/.MainActivity as the persistent Android HOME kiosk launcher,
 *      disables lockscreen, and installs /data/init.d scripts to launch immediately upon power restoration.
 *   4. Applies live & persistent 0° / 180° Raspberry Pi 4B screen rotation (wm user-rotation + user_rotation + lcd_rotate).
 *   5. Executes safe microSD-synced Raspberry Pi 4B shutdown (`sync` + `svc power shutdown` / `poweroff`).
 */
public final class EmteriaBootProvisioner {

    private static final String TAG = "IshminBootProvisioner";
    private static final String PREFS_NAME = "ishmin_boot_provisioner";
    private static final String KEY_PROVISIONED_VERSION = "provisioned_version_code";
    private static final String KEY_SCREEN_ROTATION_DEG = "rpi_screen_rotation_deg";
    private static final String ASSET_BOOTANIM_PATH = "boot/bootanimation.zip";

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private EmteriaBootProvisioner() {
        // Utility class
    }

    /**
     * Uses Device-Protected Storage on Android N+ so saved 0°/180° rotation is readable immediately
     * during Direct Boot (LOCKED_BOOT_COMPLETED) the instant Raspberry Pi 4B powers on.
     */
    private static SharedPreferences getDevicePrefs(Context context) {
        Context appContext = context.getApplicationContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            Context dpContext = appContext.createDeviceProtectedStorageContext();
            return dpContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        }
        return appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static int getSavedScreenRotationDeg(Context context) {
        try {
            int deg = getDevicePrefs(context).getInt(KEY_SCREEN_ROTATION_DEG, 0);
            return deg == 180 ? 180 : 0;
        } catch (Exception e) {
            return 0;
        }
    }

    public static void setScreenRotationDeg(Context context, int degrees, Runnable onCompleted) {
        final int normalized = (degrees == 180) ? 180 : 0;
        final int androidUserRotation = (normalized == 180) ? 2 : 0;
        try {
            getDevicePrefs(context).edit().putInt(KEY_SCREEN_ROTATION_DEG, normalized).commit();
        } catch (Exception e) {
            Log.w(TAG, "Unable to persist screen rotation preference: " + e.getMessage());
        }

        EXECUTOR.execute(() -> {
            try {
                String rootShell = findRootShellBinary();
                if (rootShell != null) {
                    String script = buildApplyRotationScript(androidUserRotation);
                    runRootScript(rootShell, script);
                }
            } catch (Exception e) {
                Log.w(TAG, "Root screen rotation update skipped: " + e.getMessage());
            } finally {
                if (onCompleted != null) {
                    onCompleted.run();
                }
            }
        });
    }

    public static void ensureInstantAutoLaunchOnPowerOn(Context context, Runnable onCompleted) {
        final Context appContext = context.getApplicationContext();
        final int androidUserRotation = getSavedScreenRotationDeg(appContext) == 180 ? 2 : 0;
        EXECUTOR.execute(() -> {
            try {
                String rootShell = findRootShellBinary();
                if (rootShell != null) {
                    File cachedZip = extractBundledBootAnimation(appContext);
                    String zipPath = (cachedZip != null && cachedZip.exists())
                        ? cachedZip.getAbsolutePath()
                        : "";
                    String script = buildProvisioningScript(zipPath, androidUserRotation);
                    runRootScript(rootShell, script);
                }
            } catch (Exception e) {
                Log.w(TAG, "Instant power-on provisioning skipped: " + e.getMessage());
            } finally {
                if (onCompleted != null) {
                    onCompleted.run();
                }
            }
        });
    }

    /**
     * Cleanly flushes Raspberry Pi microSD filesystems and shuts down emteria.OS / Android 16.
     * When 5V power is restored to the Raspberry Pi 4B, it boots automatically and launches
     * Ishmin EV Cockpit immediately via HOME kiosk launcher + Direct Boot BootReceiver.
     */
    public static void shutdownDevice(Context context, Runnable onFallbackNeeded) {
        final Context appContext = context.getApplicationContext();
        final int androidUserRotation = getSavedScreenRotationDeg(appContext) == 180 ? 2 : 0;
        EXECUTOR.execute(() -> {
            boolean executed = false;
            try {
                String rootShell = findRootShellBinary();
                if (rootShell != null) {
                    String script = buildShutdownScript(androidUserRotation);
                    executed = runRootScript(rootShell, script);
                }
            } catch (Exception e) {
                Log.e(TAG, "Root shutdown failed: " + e.getMessage());
            }
            if (!executed && onFallbackNeeded != null) {
                onFallbackNeeded.run();
            }
        });
    }

    public static void provisionIfNeeded(Context context) {
        final Context appContext = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            try {
                long currentVersion = getAppVersionCode(appContext);
                SharedPreferences prefs = getDevicePrefs(appContext);
                long provisionedVersion = prefs.getLong(KEY_PROVISIONED_VERSION, -1L);
                boolean oemZipExists = new File("/oem/media/bootanimation.zip").exists();

                if (provisionedVersion == currentVersion && oemZipExists) {
                    Log.i(TAG, "emteria.OS boot already provisioned for versionCode=" + currentVersion);
                    return;
                }

                String rootShell = findRootShellBinary();
                if (rootShell == null) {
                    Log.w(TAG, "No root shell (su/sushell) detected; skipping automatic OS boot provisioning.");
                    return;
                }

                File cachedZip = extractBundledBootAnimation(appContext);
                String zipPath = (cachedZip != null && cachedZip.exists())
                    ? cachedZip.getAbsolutePath()
                    : "";

                int androidUserRotation = getSavedScreenRotationDeg(appContext) == 180 ? 2 : 0;
                String script = buildProvisioningScript(zipPath, androidUserRotation);
                boolean ok = runRootScript(rootShell, script);
                if (ok) {
                    prefs.edit().putLong(KEY_PROVISIONED_VERSION, currentVersion).apply();
                    Log.i(TAG, "Successfully provisioned emteria.OS boot & instant power-on for v" + currentVersion);
                } else {
                    Log.w(TAG, "Root boot provisioning script returned non-zero exit code.");
                }
            } catch (Exception e) {
                Log.w(TAG, "Automatic emteria.OS boot provisioning skipped: " + e.getMessage());
            }
        });
    }

    /**
     * Automatically approves/enables any connected secondary Micro-HDMI display on Android 15/16
     * (emteria.OS) and applies the persisted 0°/180° screen rotation.
     */
    public static void autoEnableExternalDisplays(Context context, Runnable onCompleted) {
        final int androidUserRotation = getSavedScreenRotationDeg(context) == 180 ? 2 : 0;
        EXECUTOR.execute(() -> {
            try {
                String rootShell = findRootShellBinary();
                if (rootShell != null) {
                    String script = buildAutoEnableExternalDisplayScript(androidUserRotation);
                    runRootScript(rootShell, script);
                }
            } catch (Exception e) {
                Log.d(TAG, "Auto-enable external display skipped: " + e.getMessage());
            } finally {
                if (onCompleted != null) {
                    onCompleted.run();
                }
            }
        });
    }

    private static String buildAutoEnableExternalDisplayScript(int userRotation) {
        StringBuilder sb = new StringBuilder();
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation -d 0 lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true\n");
        sb.append("settings put secure mirror_built_in_display 1 2>/dev/null || true\n");
        sb.append("settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true\n");
        sb.append("settings put global enable_freeform_support 0 2>/dev/null || true\n");
        sb.append("IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \\([0-9][0-9]*\\).*/\\1/p')\n");
        sb.append("for id in $IDS 1 2 3 4; do\n");
        sb.append("  if [ \"$id\" != \"0\" ]; then\n");
        sb.append("    cmd display enable-display \"$id\" 2>/dev/null || true\n");
        sb.append("  fi\n");
        sb.append("done\n");
        sb.append("exit 0\n");
        return sb.toString();
    }

    private static String buildApplyRotationScript(int userRotation) {
        StringBuilder sb = new StringBuilder();
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation -d 0 lock ").append(userRotation).append(" 2>/dev/null || true\n");
        appendBootConfigUpdate(sb, userRotation);
        appendInitScriptsUpdate(sb, userRotation);
        sb.append("sync\n");
        sb.append("exit 0\n");
        return sb.toString();
    }

    private static String buildShutdownScript(int userRotation) {
        StringBuilder sb = new StringBuilder();
        // Guarantee instant HOME launcher & saved rotation before powering down
        sb.append("cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true\n");
        sb.append("locksettings set-disabled true 2>/dev/null || true\n");
        sb.append("settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("sync\n");
        sb.append("sync\n");
        // Clean Android PowerManager shutdown first, falling back to Linux poweroff
        sb.append("svc power shutdown 2>/dev/null || ");
        sb.append("am start -a com.android.internal.intent.action.REQUEST_SHUTDOWN --ez android.intent.extra.KEY_CONFIRM false 2>/dev/null || ");
        sb.append("setprop sys.powerctl shutdown,userrequested 2>/dev/null || ");
        sb.append("reboot -p 2>/dev/null || ");
        sb.append("poweroff 2>/dev/null || true\n");
        sb.append("exit 0\n");
        return sb.toString();
    }

    private static long getAppVersionCode(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            @SuppressWarnings("deprecation")
            long code = info.versionCode;
            return code;
        } catch (Exception e) {
            return 3L;
        }
    }

    private static File extractBundledBootAnimation(Context context) {
        File outFile = new File(context.getCacheDir(), "ishmin_bootanimation.zip");
        try (InputStream in = context.getAssets().open(ASSET_BOOTANIM_PATH);
             FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buf = new byte[16384];
            int read;
            while ((read = in.read(buf)) != -1) {
                out.write(buf, 0, read);
            }
            out.flush();
            //noinspection ResultOfMethodCallIgnored
            outFile.setReadable(true, false);
            return outFile;
        } catch (Exception e) {
            Log.e(TAG, "Asset extraction error: " + e.getMessage());
            return null;
        }
    }

    private static String findRootShellBinary() {
        String[] candidates = new String[] {
            "/system/xbin/su",
            "/system/bin/su",
            "/sbin/su",
            "/vendor/bin/su",
            "/system/bin/sushell",
            "/system/xbin/sushell"
        };
        for (String path : candidates) {
            File f = new File(path);
            if (f.exists() && f.canExecute()) {
                return path;
            }
        }
        if (canInvokeShell("su")) {
            return "su";
        }
        if (canInvokeShell("sushell")) {
            return "sushell";
        }
        return null;
    }

    private static boolean canInvokeShell(String cmd) {
        Process proc = null;
        try {
            proc = new ProcessBuilder(cmd, "-c", "id").redirectErrorStream(true).start();
            int exit = proc.waitFor();
            return exit == 0;
        } catch (Exception ignored) {
            return false;
        } finally {
            if (proc != null) {
                proc.destroy();
            }
        }
    }

    private static void appendBootConfigUpdate(StringBuilder sb, int userRotation) {
        sb.append("BOOT_DIR=\"\"\n");
        sb.append("TEMP_MOUNTED=0\n");
        sb.append("for d in /boot /mnt/boot /mnt/vendor/boot; do\n");
        sb.append("  if [ -f \"$d/config.txt\" ]; then BOOT_DIR=\"$d\"; break; fi\n");
        sb.append("done\n");
        sb.append("if [ -z \"$BOOT_DIR\" ]; then\n");
        sb.append("  TMP_BOOT=/data/local/tmp/ishmin_rpi_boot\n");
        sb.append("  mkdir -p \"$TMP_BOOT\"\n");
        sb.append("  for dev in /dev/block/mmcblk0p1 /dev/block/mmcblk1p1 /dev/block/by-name/boot /dev/block/platform/*/by-name/boot; do\n");
        sb.append("    if [ -b \"$dev\" ]; then\n");
        sb.append("      if mount -t vfat -o rw \"$dev\" \"$TMP_BOOT\" 2>/dev/null || mount -o rw \"$dev\" \"$TMP_BOOT\" 2>/dev/null; then\n");
        sb.append("        if [ -f \"$TMP_BOOT/config.txt\" ]; then BOOT_DIR=\"$TMP_BOOT\"; TEMP_MOUNTED=1; break; fi\n");
        sb.append("        umount \"$TMP_BOOT\" 2>/dev/null || true\n");
        sb.append("      fi\n");
        sb.append("    fi\n");
        sb.append("  done\n");
        sb.append("fi\n");
        sb.append("if [ -n \"$BOOT_DIR\" ]; then\n");
        sb.append("  mount -o remount,rw \"$BOOT_DIR\" 2>/dev/null || true\n");
        sb.append("  CFG=\"$BOOT_DIR/config.txt\"\n");
        sb.append("  if [ -f \"$CFG\" ]; then\n");
        sb.append("    if ! grep -Eq '^[[:space:]]*disable_splash=1' \"$CFG\"; then\n");
        sb.append("      printf '\\n# Ishmin Motors EV Cockpit - instant power-on boot\\ndisable_splash=1\\navoid_warnings=1\\n' >> \"$CFG\"\n");
        sb.append("    fi\n");
        sb.append("    if ! grep -Eq '^[[:space:]]*boot_delay=0' \"$CFG\"; then\n");
        sb.append("      printf 'boot_delay=0\\ninitial_turbo=30\\n' >> \"$CFG\"\n");
        sb.append("    fi\n");
        sb.append("    if grep -Eq '^[[:space:]]*lcd_rotate=' \"$CFG\"; then\n");
        sb.append("      sed -i 's/^[[:space:]]*lcd_rotate=.*/lcd_rotate=").append(userRotation).append("/' \"$CFG\" 2>/dev/null || true\n");
        sb.append("    else\n");
        sb.append("      printf 'lcd_rotate=").append(userRotation).append("\\n' >> \"$CFG\"\n");
        sb.append("    fi\n");
        sb.append("  fi\n");
        sb.append("  CMD=\"$BOOT_DIR/cmdline.txt\"\n");
        sb.append("  if [ -f \"$CMD\" ]; then\n");
        sb.append("    LINE=$(tr -d '\\r\\n' < \"$CMD\")\n");
        sb.append("    CHANGED=0\n");
        sb.append("    case \" $LINE \" in *\" logo.nologo \"*) ;; *) LINE=\"$LINE logo.nologo\"; CHANGED=1 ;; esac\n");
        sb.append("    case \" $LINE \" in *\" consoleblank=1 \"*) ;; *) LINE=\"$LINE consoleblank=1\"; CHANGED=1 ;; esac\n");
        sb.append("    if [ \"$CHANGED\" -eq 1 ]; then printf '%s\\n' \"$LINE\" > \"$CMD\"; fi\n");
        sb.append("  fi\n");
        sb.append("  sync\n");
        sb.append("  if [ \"$TEMP_MOUNTED\" -eq 1 ]; then umount \"$BOOT_DIR\" 2>/dev/null || true; fi\n");
        sb.append("fi\n");
    }

    private static void appendInitScriptsUpdate(StringBuilder sb, int userRotation) {
        sb.append("mkdir -p /data/init.d 2>/dev/null || true\n");
        sb.append("cat << 'EARLYEOF' > /data/init.d/01-ishmin-rotate-early.sh\n");
        sb.append("#!/system/bin/sh\n");
        sb.append("### BEGIN INIT INFO\n");
        sb.append("# Exec: init\n");
        sb.append("### END INIT INFO\n");
        sb.append("(\n");
        sb.append("  for i in 1 2 3 4 5 6 7 8 9 10; do\n");
        sb.append("    settings put system accelerometer_rotation 0 2>/dev/null\n");
        sb.append("    settings put system user_rotation ").append(userRotation).append(" 2>/dev/null\n");
        sb.append("    wm user-rotation lock ").append(userRotation).append(" 2>/dev/null && break\n");
        sb.append("    sleep 1\n");
        sb.append("  done\n");
        sb.append(") &\n");
        sb.append("EARLYEOF\n");
        sb.append("chmod 755 /data/init.d/01-ishmin-rotate-early.sh 2>/dev/null || true\n");
        sb.append("chown root:root /data/init.d/01-ishmin-rotate-early.sh 2>/dev/null || true\n");

        sb.append("cat << 'INITEOF' > /data/init.d/99-ishmin-auto-display.sh\n");
        sb.append("#!/system/bin/sh\n");
        sb.append("### BEGIN INIT INFO\n");
        sb.append("# Exec: ready\n");
        sb.append("### END INIT INFO\n");
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation -d 0 lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true\n");
        sb.append("settings put secure mirror_built_in_display 1 2>/dev/null || true\n");
        sb.append("settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true\n");
        sb.append("settings put global enable_freeform_support 0 2>/dev/null || true\n");
        sb.append("appops set com.ishminmotors.evcockpit PROJECT_MEDIA allow 2>/dev/null || true\n");
        sb.append("cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true\n");
        sb.append("am start -n com.ishminmotors.evcockpit/.MainActivity --ez from_boot true 2>/dev/null || true\n");
        sb.append("for attempt in 1 2 3; do\n");
        sb.append("  settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("  settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("  wm user-rotation lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("  IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \\([0-9][0-9]*\\).*/\\1/p')\n");
        sb.append("  for id in $IDS 1 2 3 4; do\n");
        sb.append("    if [ \"$id\" != \"0\" ]; then cmd display enable-display \"$id\" 2>/dev/null || true; fi\n");
        sb.append("  done\n");
        sb.append("  sleep 2\n");
        sb.append("done\n");
        sb.append("INITEOF\n");
        sb.append("chmod 755 /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true\n");
        sb.append("chown root:root /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true\n");
    }

    private static String buildProvisioningScript(String cachedZipPath, int userRotation) {
        StringBuilder sb = new StringBuilder();
        // 1. Install Fiery Run bootanimation.zip on emteria.OS (/data/local + /oem/media) with SELinux restorecon
        if (cachedZipPath != null && !cachedZipPath.isEmpty()) {
            sb.append("mkdir -p /data/local 2>/dev/null || true\n");
            sb.append("cat '").append(cachedZipPath).append("' > /data/local/bootanimation.zip 2>/dev/null || true\n");
            sb.append("chmod 644 /data/local/bootanimation.zip 2>/dev/null || true\n");
            sb.append("chown root:root /data/local/bootanimation.zip 2>/dev/null || true\n");
            sb.append("restorecon /data/local/bootanimation.zip 2>/dev/null || true\n");

            sb.append("mount -o remount,rw /oem 2>/dev/null || true\n");
            sb.append("mkdir -p /oem/media 2>/dev/null || true\n");
            sb.append("cat '").append(cachedZipPath).append("' > /oem/media/bootanimation.zip 2>/dev/null || true\n");
            sb.append("chmod 755 /oem/media 2>/dev/null || true\n");
            sb.append("chmod 644 /oem/media/bootanimation.zip 2>/dev/null || true\n");
            sb.append("chown root:root /oem/media/bootanimation.zip 2>/dev/null || true\n");
            sb.append("restorecon -R /oem/media 2>/dev/null || true\n");
        }

        // 2. Configure Raspberry Pi 4B /boot/config.txt & cmdline.txt for instant boot & saved rotation
        appendBootConfigUpdate(sb, userRotation);

        // 3. Set Ishmin EV Cockpit as the persistent default Android HOME kiosk launcher & skip lockscreen
        sb.append("cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true\n");
        sb.append("locksettings set-disabled true 2>/dev/null || true\n");
        sb.append("settings put system screen_off_timeout 2147483647 2>/dev/null || true\n");

        // 4. Lock display orientation to saved userRotation (0 or 2=180°), auto-enable external display, and install /data/init.d boot scripts
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("wm user-rotation -d 0 lock ").append(userRotation).append(" 2>/dev/null || true\n");
        sb.append("setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true\n");
        sb.append("settings put secure mirror_built_in_display 1 2>/dev/null || true\n");
        sb.append("settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true\n");
        sb.append("settings put global enable_freeform_support 0 2>/dev/null || true\n");
        sb.append("appops set com.ishminmotors.evcockpit PROJECT_MEDIA allow 2>/dev/null || true\n");
        sb.append("pm grant com.ishminmotors.evcockpit android.permission.BLUETOOTH_CONNECT 2>/dev/null || true\n");
        sb.append("IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \\([0-9][0-9]*\\).*/\\1/p')\n");
        sb.append("for id in $IDS 1 2 3 4; do\n");
        sb.append("  if [ \"$id\" != \"0\" ]; then cmd display enable-display \"$id\" 2>/dev/null || true; fi\n");
        sb.append("done\n");
        appendInitScriptsUpdate(sb, userRotation);
        sb.append("sync\n");
        sb.append("exit 0\n");
        return sb.toString();
    }

    private static boolean runRootScript(String rootShell, String script) {
        Process process = null;
        try {
            process = new ProcessBuilder(rootShell).redirectErrorStream(true).start();
            try (DataOutputStream os = new DataOutputStream(process.getOutputStream())) {
                os.write(script.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }

            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    Log.d(TAG, "su: " + line);
                }
            }

            int exitCode = process.waitFor();
            return exitCode == 0;
        } catch (Exception e) {
            Log.e(TAG, "Root script execution failed: " + e.getMessage());
            return false;
        } finally {
            if (process != null) {
                process.destroy();
            }
        }
    }
}
