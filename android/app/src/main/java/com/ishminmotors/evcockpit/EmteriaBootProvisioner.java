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
 * Ishmin Motors EV Cockpit v0.3 — Automated emteria.OS (Raspberry Pi 4B) Root Boot Provisioner.
 * Runs silently on a background thread after APK install or update when root (su/sushell) is available:
 *   1. Installs bundled Fiery Run bootanimation.zip to /oem/media/bootanimation.zip (+ /data/local fallback).
 *   2. Adds disable_splash=1 to Raspberry Pi /boot/config.txt (and quiet consoleblank=1 logo.nologo to cmdline.txt)
 *      to suppress the GPU rainbow screen and kernel boot text on subsequent boots.
 *   3. Sets com.ishminmotors.evcockpit/.MainActivity as the persistent Android HOME launcher and disables lockscreen.
 */
public final class EmteriaBootProvisioner {

    private static final String TAG = "IshminBootProvisioner";
    private static final String PREFS_NAME = "ishmin_boot_provisioner";
    private static final String KEY_PROVISIONED_VERSION = "provisioned_version_code";
    private static final String ASSET_BOOTANIM_PATH = "boot/bootanimation.zip";

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private EmteriaBootProvisioner() {
        // Utility class
    }

    public static void provisionIfNeeded(Context context) {
        final Context appContext = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            try {
                long currentVersion = getAppVersionCode(appContext);
                SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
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
                if (cachedZip == null || !cachedZip.exists()) {
                    Log.e(TAG, "Failed to extract bundled bootanimation.zip from APK assets.");
                    return;
                }

                String script = buildProvisioningScript(cachedZip.getAbsolutePath());
                boolean ok = runRootScript(rootShell, script);
                if (ok) {
                    prefs.edit().putLong(KEY_PROVISIONED_VERSION, currentVersion).apply();
                    Log.i(TAG, "Successfully provisioned emteria.OS Fiery Run boot takeover for v" + currentVersion);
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
     * (emteria.OS) so the "Mirror to external display?" prompt is auto-accepted without manual taps.
     */
    public static void autoEnableExternalDisplays(Context context, Runnable onCompleted) {
        EXECUTOR.execute(() -> {
            try {
                String rootShell = findRootShellBinary();
                if (rootShell != null) {
                    String script = buildAutoEnableExternalDisplayScript();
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

    private static String buildAutoEnableExternalDisplayScript() {
        StringBuilder sb = new StringBuilder();
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation 2 2>/dev/null || true\n");
        sb.append("wm user-rotation lock 2 2>/dev/null || true\n");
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
            // Make readable by root shell regardless of app UID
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
        // Fallback to PATH lookup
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

    private static String buildProvisioningScript(String cachedZipPath) {
        StringBuilder sb = new StringBuilder();
        // 1. Install Fiery Run bootanimation.zip on emteria.OS (/data/local + /oem/media) with SELinux restorecon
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

        // 2. Disable Raspberry Pi 4B rainbow splash screen & boot logs in /boot/config.txt & cmdline.txt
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
        sb.append("  if [ -f \"$CFG\" ] && ! grep -Eq '^[[:space:]]*disable_splash=1' \"$CFG\"; then\n");
        sb.append("    printf '\\n# Ishmin Motors EV Cockpit - suppress RPi rainbow screen\\ndisable_splash=1\\navoid_warnings=1\\n' >> \"$CFG\"\n");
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

        // 3. Set Ishmin EV Cockpit as the persistent default Android HOME launcher & skip lockscreen
        sb.append("cmd package set-home-activity com.ishminmotors.evcockpit/.MainActivity 2>/dev/null || true\n");
        sb.append("locksettings set-disabled true 2>/dev/null || true\n");
        sb.append("settings put system screen_off_timeout 2147483647 2>/dev/null || true\n");

        // 4. Lock display orientation (accelerometer_rotation=0, user_rotation=2, wm lock 2), auto-accept external display prompt, and install /data/init.d boot scripts
        sb.append("settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("settings put system user_rotation 2 2>/dev/null || true\n");
        sb.append("wm user-rotation lock 2 2>/dev/null || true\n");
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
        sb.append("mkdir -p /data/init.d 2>/dev/null || true\n");
        sb.append("cat << 'EARLYEOF' > /data/init.d/01-ishmin-rotate-early.sh\n");
        sb.append("#!/system/bin/sh\n");
        sb.append("### BEGIN INIT INFO\n");
        sb.append("# Exec: init\n");
        sb.append("### END INIT INFO\n");
        sb.append("(\n");
        sb.append("  for i in 1 2 3 4 5 6 7 8 9 10; do\n");
        sb.append("    settings put system accelerometer_rotation 0 2>/dev/null\n");
        sb.append("    settings put system user_rotation 2 2>/dev/null\n");
        sb.append("    wm user-rotation lock 2 2>/dev/null && break\n");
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
        sb.append("settings put system user_rotation 2 2>/dev/null || true\n");
        sb.append("wm user-rotation lock 2 2>/dev/null || true\n");
        sb.append("setprop persist.sys.display.enable_on_connect 1 2>/dev/null || true\n");
        sb.append("settings put secure mirror_built_in_display 1 2>/dev/null || true\n");
        sb.append("settings put global force_desktop_mode_on_external_displays 0 2>/dev/null || true\n");
        sb.append("settings put global enable_freeform_support 0 2>/dev/null || true\n");
        sb.append("appops set com.ishminmotors.evcockpit PROJECT_MEDIA allow 2>/dev/null || true\n");
        sb.append("for attempt in 1 2 3; do\n");
        sb.append("  settings put system accelerometer_rotation 0 2>/dev/null || true\n");
        sb.append("  settings put system user_rotation 2 2>/dev/null || true\n");
        sb.append("  wm user-rotation lock 2 2>/dev/null || true\n");
        sb.append("  IDS=$(cmd display get-displays 2>/dev/null | sed -n 's/.*Display id \\([0-9][0-9]*\\).*/\\1/p')\n");
        sb.append("  for id in $IDS 1 2 3 4; do\n");
        sb.append("    if [ \"$id\" != \"0\" ]; then cmd display enable-display \"$id\" 2>/dev/null || true; fi\n");
        sb.append("  done\n");
        sb.append("  sleep 2\n");
        sb.append("done\n");
        sb.append("INITEOF\n");
        sb.append("chmod 755 /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true\n");
        sb.append("chown root:root /data/init.d/99-ishmin-auto-display.sh 2>/dev/null || true\n");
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
