package com.ishminmotors.evcockpit;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.ActivityOptions;
import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.List;
import java.util.Set;

/**
 * Ishmin Motors EV Cockpit v0.3 — Raspberry Pi 4B (emteria.OS Android 16) Host Activity.
 * - Display 0 (7.0" DSI Ribbon Touch, 180-deg reverseLandscape): Primary IVI fullscreen kiosk.
 * - Display 1 (7.9" Micro-HDMI Non-Touch): Automatic ClusterPresentation (?mode=cluster_standalone)
 *   isolated strictly from USB/AOA Android Auto events.
 * - Root Boot Provisioner: Installs 180-deg pre-rotated Fiery Run bootanimation.zip, disables
 *   rainbow splash, applies early 180-deg rotation, and locks this app as persistent HOME launcher.
 * - USB Laptop Detection: Unlocks Admin Console automatically when a Laptop connects over USB.
 * - USB Phone Detection: Performs AOA v1/v2 handshake, resolves real USB/Bluetooth phone name,
 *   and hands off live AAP video/HFP calls strictly on Display 0 if Headunit Reloaded/AutoKit is installed.
 */
public class MainActivity extends BridgeActivity {

    private static final String ACTION_USB_PERMISSION = "com.ishminmotors.evcockpit.USB_PERMISSION";
    private static final String ACTION_USB_STATE = "android.hardware.usb.action.USB_STATE";
    private static final int AOA_VID_GOOGLE = 0x18D1;
    private static final int AOA_PID_MIN = 0x2D00;
    private static final int AOA_PID_MAX = 0x2D05;
    private static final long USB_POLL_INTERVAL_MS = 2000L;

    // Open Headunit (https://github.com/andreknieriem/open-headunit) official contract constants
    private static final String OPEN_HEADUNIT_PKG = "com.andrerinas.headunitrevived";
    private static final String OPEN_HEADUNIT_AUTOMATION_RECEIVER = "com.andrerinas.openheadunit.automation.AutomationReceiver";
    private static final String OPEN_HEADUNIT_ACTION_PREFIX = "com.andrerinas.openheadunit.";
    private static final String OPEN_HEADUNIT_SESSION_STATE_ACTION = "com.andrerinas.headunitrevived.SESSION_STATE";

    // Known real Android Auto / CarPlay Head Unit (AAP H.264 video + HFP audio) receiver packages
    private static final String[] EXTERNAL_AA_RECEIVER_PACKAGES = new String[] {
        OPEN_HEADUNIT_PKG,                       // Open Headunit (andreknieriem/open-headunit) — PRIMARY
        "gb.xxy.hr",                             // Headunit Reloaded (Full)
        "gb.xxy.trial",                          // Headunit Reloaded (Trial)
        "com.google.android.embedded.projection",// Google AA Receiver
        "cn.manstep.phonemirrorBox",             // AutoKit / CarLinkit
        "com.zjinnova.zlink"                     // ZLINK
    };

    private DisplayManager displayManager;
    private ClusterPresentation clusterPresentation;
    private UsbManager usbManager;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private volatile boolean hasSecondaryDisplay = false;
    private volatile boolean isSecondaryClusterReady = false;

    private boolean isLaptopUsbConnected = false;
    private boolean isPhoneUsbConnected = false;
    private String lastLaptopDeviceName = "";
    private String lastPhoneDeviceName = "";
    private String cachedPreAoaPhoneName = "";
    private String openHeadunitSessionState = "disconnected";
    private int lastAoaRequestedDeviceId = -1;
    private long lastExternalAaLaunchMs = 0L;

    private final Runnable usbPollRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isFinishing() && !isDestroyed()) {
                try {
                    scanConnectedUsbDevices();
                } catch (Exception ignored) {
                    // Keep polling alive
                }
                mainHandler.postDelayed(this, USB_POLL_INTERVAL_MS);
            }
        }
    };

    private final DisplayManager.DisplayListener displayListener = new DisplayManager.DisplayListener() {
        @Override
        public void onDisplayAdded(int displayId) {
            runOnUiThread(() -> attachSecondaryClusterIfPresent());
        }

        @Override
        public void onDisplayRemoved(int displayId) {
            runOnUiThread(() -> {
                if (clusterPresentation != null && clusterPresentation.getDisplay().getDisplayId() == displayId) {
                    dismissClusterPresentation();
                }
                attachSecondaryClusterIfPresent();
            });
        }

        @Override
        public void onDisplayChanged(int displayId) {
            runOnUiThread(() -> attachSecondaryClusterIfPresent());
        }
    };

    private final BroadcastReceiver usbReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent == null || intent.getAction() == null) {
                return;
            }
            String action = intent.getAction();
            if (ACTION_USB_STATE.equals(action)) {
                boolean connected = intent.getBooleanExtra("connected", false);
                boolean configured = intent.getBooleanExtra("configured", false);
                boolean adb = intent.getBooleanExtra("adb", false);
                boolean laptopActive = connected && (configured || adb);
                if (laptopActive != isLaptopUsbConnected) {
                    isLaptopUsbConnected = laptopActive;
                    lastLaptopDeviceName = laptopActive ? "USB-C Laptop Host (ADB/Data)" : "";
                    dispatchUsbEvent("LAPTOP_ADMIN", isLaptopUsbConnected, lastLaptopDeviceName, "USB_GADGET");
                }
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)) {
                UsbDevice device = getUsbDeviceFromIntent(intent);
                if (device != null) {
                    handleAttachedUsbDevice(device);
                } else {
                    scanConnectedUsbDevices();
                }
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                lastAoaRequestedDeviceId = -1;
                scanConnectedUsbDevices();
            } else if (ACTION_USB_PERMISSION.equals(action)) {
                boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                UsbDevice device = getUsbDeviceFromIntent(intent);
                if (granted && device != null && isPhoneUsbDevice(device)) {
                    initiateAndroidAutoAoaHandshake(device);
                }
            } else if (OPEN_HEADUNIT_SESSION_STATE_ACTION.equals(action)) {
                String state = intent.getStringExtra("state");
                String transport = intent.getStringExtra("transport");
                String reason = intent.getStringExtra("reason");
                handleOpenHeadunitSessionState(state, transport, reason);
            }
        }
    };

    @SuppressLint("AddJavascriptInterface")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Apply 180-degree reverse landscape immediately before first frame renders on the 7" DSI screen
        try {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE);
        } catch (Exception ignored) {
            // Ignore if orientation lock unsupported
        }

        super.onCreate(savedInstanceState);

        try {
            WebView.setWebContentsDebuggingEnabled(true);
        } catch (Exception ignored) {
            // Ignore if WebView debugging unavailable
        }

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        enableImmersiveMode();

        // Keep WebView background pure black to prevent any white flash during initial load
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView primaryWebView = getBridge().getWebView();
            primaryWebView.setBackgroundColor(Color.BLACK);
            primaryWebView.addJavascriptInterface(new IshminNativeBridge(), "IshminNativeBridge");
        }

        // Silently provision emteria.OS bootanimation.zip, disable_splash=1, early rotation, and HOME launcher via root
        try {
            EmteriaBootProvisioner.provisionIfNeeded(this);
            EmteriaBootProvisioner.autoEnableExternalDisplays(
                this,
                () -> mainHandler.post(this::attachSecondaryClusterIfPresent)
            );
        } catch (Exception ignored) {
            // Never block UI startup
        }

        try {
            displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            if (displayManager != null) {
                displayManager.registerDisplayListener(displayListener, mainHandler);
            }
        } catch (Exception ignored) {
            // Never block UI startup
        }

        try {
            usbManager = (UsbManager) getSystemService(Context.USB_SERVICE);
            registerUsbBroadcastReceiver();
        } catch (Exception ignored) {
            // Never block UI startup
        }

        // Attach secondary 7.9" Micro-HDMI Cluster immediately + cold-boot EDID retries
        attachSecondaryClusterIfPresent();
        mainHandler.postDelayed(this::attachSecondaryClusterIfPresent, 1200);
        mainHandler.postDelayed(this::attachSecondaryClusterIfPresent, 3500);
        mainHandler.postDelayed(this::attachSecondaryClusterIfPresent, 6500);

        // Broadcast display state after WebView finishes loading
        mainHandler.postDelayed(this::dispatchDisplayStatusEvent, 800);
        mainHandler.postDelayed(this::dispatchDisplayStatusEvent, 2000);

        // Check initial USB devices after WebView mounts and keep polling every 2s
        mainHandler.postDelayed(this::scanConnectedUsbDevices, 1200);
    }

    public class IshminNativeBridge {
        @JavascriptInterface
        public void notifyIviReady() {
            dispatchDisplayStatusEvent();
            mainHandler.post(() -> scanConnectedUsbDevices());
        }

        @JavascriptInterface
        public boolean hasSecondaryDisplay() {
            return hasSecondaryDisplay;
        }

        @JavascriptInterface
        public boolean isClusterReady() {
            return isSecondaryClusterReady;
        }

        @JavascriptInterface
        public void scanUsbNow() {
            mainHandler.post(() -> {
                lastAoaRequestedDeviceId = -1;
                scanConnectedUsbDevices();
            });
        }

        @JavascriptInterface
        public boolean hasExternalAaReceiver() {
            return findInstalledExternalAaReceiver() != null;
        }

        @JavascriptInterface
        public boolean isOpenHeadunitInstalled() {
            return isPackageInstalled(OPEN_HEADUNIT_PKG);
        }

        @JavascriptInterface
        public String getExternalAaReceiverName() {
            String pkg = findInstalledExternalAaReceiver();
            if (OPEN_HEADUNIT_PKG.equals(pkg)) return "Open Headunit";
            if ("gb.xxy.hr".equals(pkg)) return "Headunit Reloaded";
            if ("gb.xxy.trial".equals(pkg)) return "Headunit Reloaded Trial";
            if ("com.google.android.embedded.projection".equals(pkg)) return "Android Auto Receiver";
            if ("cn.manstep.phonemirrorBox".equals(pkg)) return "AutoKit Receiver";
            if ("com.zjinnova.zlink".equals(pkg)) return "ZLINK Receiver";
            return "";
        }

        @JavascriptInterface
        public boolean launchExternalAndroidAuto() {
            if (findInstalledExternalAaReceiver() == null) {
                return false;
            }
            mainHandler.post(() -> tryLaunchExternalAaReceiver(true));
            return true;
        }

        @JavascriptInterface
        public boolean startOpenHeadunitWireless() {
            if (!isPackageInstalled(OPEN_HEADUNIT_PKG)) {
                return false;
            }
            mainHandler.post(() -> {
                sendOpenHeadunitCommand("ACTION_START_WIRELESS", null, null);
                tryLaunchExternalAaReceiver(true);
            });
            return true;
        }

        @JavascriptInterface
        public void disconnectOpenHeadunit() {
            if (!isPackageInstalled(OPEN_HEADUNIT_PKG)) {
                return;
            }
            mainHandler.post(() -> sendOpenHeadunitCommand("ACTION_DISCONNECT", null, null));
        }

        @JavascriptInterface
        public void setOpenHeadunitNightMode(String mode) {
            if (!isPackageInstalled(OPEN_HEADUNIT_PKG)) {
                return;
            }
            final String safeMode = ("day".equals(mode) || "night".equals(mode) || "auto".equals(mode))
                ? mode
                : "auto";
            mainHandler.post(() -> sendOpenHeadunitCommand("ACTION_SET_NIGHT_MODE", "state", safeMode));
        }

        @JavascriptInterface
        public String getOpenHeadunitSessionState() {
            return openHeadunitSessionState;
        }

        @JavascriptInterface
        public boolean dialPhoneNumber(String rawNumber) {
            if (rawNumber == null) {
                return false;
            }
            String clean = rawNumber.replaceAll("[^0-9+*#]", "");
            if (clean.isEmpty()) {
                return false;
            }
            // If an external AAP receiver (Headunit Reloaded / AutoKit) is installed, launch it on Display 0
            if (findInstalledExternalAaReceiver() != null) {
                mainHandler.post(() -> tryLaunchExternalAaReceiver(true));
                return true;
            }
            // Otherwise hand off to Android system dialer / Bluetooth HFP dialer on Display 0 only
            Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(clean)));
            dialIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (dialIntent.resolveActivity(getPackageManager()) == null) {
                return false;
            }
            mainHandler.post(() -> {
                try {
                    startActivityOnPrimaryDisplay(dialIntent);
                } catch (Exception ignored) {
                    // No system dialer available
                }
            });
            return true;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(intent.getAction())) {
            UsbDevice device = getUsbDeviceFromIntent(intent);
            if (device != null) {
                handleAttachedUsbDevice(device);
            }
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        enableImmersiveMode();
        attachSecondaryClusterIfPresent();
        scanConnectedUsbDevices();
        mainHandler.removeCallbacks(usbPollRunnable);
        mainHandler.postDelayed(usbPollRunnable, USB_POLL_INTERVAL_MS);
    }

    @Override
    public void onPause() {
        mainHandler.removeCallbacks(usbPollRunnable);
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersiveMode();
        }
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        dismissClusterPresentation();
        if (displayManager != null) {
            displayManager.unregisterDisplayListener(displayListener);
        }
        try {
            unregisterReceiver(usbReceiver);
        } catch (Exception ignored) {
            // Already unregistered
        }
        super.onDestroy();
    }

    private void registerUsbBroadcastReceiver() {
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_USB_STATE);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        filter.addAction(ACTION_USB_PERMISSION);
        filter.addAction(OPEN_HEADUNIT_SESSION_STATE_ACTION);
        ContextCompat.registerReceiver(this, usbReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
    }

    @SuppressWarnings("deprecation")
    private UsbDevice getUsbDeviceFromIntent(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice.class);
        }
        return intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
    }

    private void scanConnectedUsbDevices() {
        if (usbManager == null) {
            return;
        }
        HashMap<String, UsbDevice> devices = usbManager.getDeviceList();
        boolean foundLaptopBridge = false;
        UsbDevice phoneDevice = null;
        String laptopName = "";

        if (devices != null) {
            for (UsbDevice device : devices.values()) {
                // Check smartphone FIRST so phones exposing CDC-ACM/Modem interfaces are never misclassified as laptops
                if (isPhoneUsbDevice(device)) {
                    phoneDevice = device;
                } else if (isLaptopAdminBridge(device)) {
                    foundLaptopBridge = true;
                    laptopName = buildDeviceLabel(device, "USB Laptop Admin Bridge");
                }
            }
        }

        if (foundLaptopBridge && !isLaptopUsbConnected) {
            isLaptopUsbConnected = true;
            lastLaptopDeviceName = laptopName;
            dispatchUsbEvent("LAPTOP_ADMIN", true, laptopName, "USB_HOST_BRIDGE");
        } else if (!foundLaptopBridge && isLaptopUsbConnected && !"USB-C Laptop Host (ADB/Data)".equals(lastLaptopDeviceName)) {
            isLaptopUsbConnected = false;
            lastLaptopDeviceName = "";
            dispatchUsbEvent("LAPTOP_ADMIN", false, "", "USB_HOST_BRIDGE");
        }

        if (phoneDevice != null) {
            boolean isAoaMode = isAndroidOpenAccessoryMode(phoneDevice);
            String phoneName = resolveConnectedPhoneName(phoneDevice, isAoaMode);
            boolean newlyConnected = !isPhoneUsbConnected || !phoneName.equals(lastPhoneDeviceName);

            if (newlyConnected) {
                isPhoneUsbConnected = true;
                lastPhoneDeviceName = phoneName;
                dispatchUsbEvent(
                    "PHONE_USB_AA",
                    true,
                    phoneName,
                    isAoaMode ? "USB_AOA_ACTIVE" : "USB_AOA_CONNECTING"
                );
            }

            if (isPackageInstalled(OPEN_HEADUNIT_PKG)) {
                // Hand off directly to Open Headunit (zero USB AOA race condition) strictly on Display 0
                if (newlyConnected || isAoaMode) {
                    triggerOpenHeadunitUsbSession(false);
                }
            } else if (isAoaMode) {
                // If another external AAP receiver is installed, hand off live AAP on Display 0 ONLY
                tryLaunchExternalAaReceiver(false);
            } else if (lastAoaRequestedDeviceId != phoneDevice.getDeviceId()) {
                lastAoaRequestedDeviceId = phoneDevice.getDeviceId();
                requestUsbPermissionAndHandshake(phoneDevice);
            }
        } else if (isPhoneUsbConnected) {
            isPhoneUsbConnected = false;
            lastPhoneDeviceName = "";
            cachedPreAoaPhoneName = "";
            lastAoaRequestedDeviceId = -1;
            dispatchUsbEvent("PHONE_USB_AA", false, "", "USB_AOA");
        }
    }

    private void handleAttachedUsbDevice(UsbDevice device) {
        if (isPhoneUsbDevice(device)) {
            boolean isAoaMode = isAndroidOpenAccessoryMode(device);
            isPhoneUsbConnected = true;
            lastPhoneDeviceName = resolveConnectedPhoneName(device, isAoaMode);

            dispatchUsbEvent(
                "PHONE_USB_AA",
                true,
                lastPhoneDeviceName,
                isAoaMode ? "USB_AOA_ACTIVE" : "USB_AOA_CONNECTING"
            );

            if (isPackageInstalled(OPEN_HEADUNIT_PKG)) {
                triggerOpenHeadunitUsbSession(false);
            } else if (isAoaMode) {
                tryLaunchExternalAaReceiver(false);
            } else {
                lastAoaRequestedDeviceId = device.getDeviceId();
                requestUsbPermissionAndHandshake(device);
            }
            return;
        }

        if (isLaptopAdminBridge(device)) {
            isLaptopUsbConnected = true;
            lastLaptopDeviceName = buildDeviceLabel(device, "USB Laptop Admin Bridge");
            dispatchUsbEvent("LAPTOP_ADMIN", true, lastLaptopDeviceName, "USB_HOST_BRIDGE");
        }
    }

    private void requestUsbPermissionAndHandshake(UsbDevice device) {
        if (usbManager == null || device == null) {
            return;
        }
        try {
            if (!usbManager.hasPermission(device)) {
                // Android 14/15/16 requires an EXPLICIT Intent when using PendingIntent.FLAG_MUTABLE
                Intent permIntent = new Intent(ACTION_USB_PERMISSION);
                permIntent.setPackage(getPackageName());
                int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                    : PendingIntent.FLAG_UPDATE_CURRENT;
                PendingIntent pi = PendingIntent.getBroadcast(this, device.getDeviceId(), permIntent, flags);
                usbManager.requestPermission(device, pi);
            } else {
                initiateAndroidAutoAoaHandshake(device);
            }
        } catch (Exception ignored) {
            // Keep built-in Android Auto UI active even if USB host permission prompt is unavailable
        }
    }

    /**
     * Performs the complete Google Android Open Accessory (AOA v1/v2) USB handshake so the connected
     * Android smartphone switches into genuine Android Auto USB Accessory mode (0x18D1:0x2D00/0x2D01).
     */
    private void initiateAndroidAutoAoaHandshake(UsbDevice device) {
        if (usbManager == null || device == null) {
            return;
        }
        if (isAndroidOpenAccessoryMode(device)) {
            String label = resolveConnectedPhoneName(device, true);
            lastPhoneDeviceName = label;
            dispatchUsbEvent("PHONE_USB_AA", true, label, "USB_AOA_ACTIVE");
            mainHandler.post(() -> tryLaunchExternalAaReceiver(false));
            return;
        }

        // Capture real phone name BEFORE AOA re-enumeration replaces USB strings with generic "Android"
        String preAoaLabel = resolveConnectedPhoneName(device, false);
        if (preAoaLabel != null && !preAoaLabel.isEmpty()) {
            cachedPreAoaPhoneName = preAoaLabel;
        }

        new Thread(() -> {
            UsbDeviceConnection conn = null;
            try {
                conn = usbManager.openDevice(device);
                if (conn == null) {
                    return;
                }

                // Step 1: AOA GET_PROTOCOL (0x33 / 51)
                byte[] buffer = new byte[2];
                int len = conn.controlTransfer(0xC0, 51, 0, 0, buffer, buffer.length, 600);
                int aoaVersion = len >= 2 ? ((buffer[1] & 0xFF) << 8) | (buffer[0] & 0xFF) : 0;

                if (aoaVersion >= 1) {
                    // Step 2: AOA SEND_STRING (0x34 / 52) with official Android Auto identification strings
                    sendAoaString(conn, 0, "Android");
                    sendAoaString(conn, 1, "Android Auto");
                    sendAoaString(conn, 2, "Android Auto");
                    sendAoaString(conn, 3, "2.0.1");
                    sendAoaString(conn, 4, "https://play.google.com/store/apps/details?id=com.google.android.projection.gearhead");
                    sendAoaString(conn, 5, "ISHMIN-EV-001");

                    // Step 3: AOA START (0x35 / 53) — switches smartphone into Android Auto USB Accessory mode
                    int startRes = conn.controlTransfer(0x40, 53, 0, 0, null, 0, 600);
                    String label = resolveConnectedPhoneName(device, false);
                    lastPhoneDeviceName = label;
                    dispatchUsbEvent(
                        "PHONE_USB_AA",
                        true,
                        label,
                        startRes >= 0 ? ("USB_AOA_V" + aoaVersion) : "USB_AOA"
                    );

                    // Re-scan after phone re-enumerates in AOA mode (0x18D1:0x2D00/0x2D01)
                    mainHandler.postDelayed(this::scanConnectedUsbDevices, 1500);
                    mainHandler.postDelayed(this::scanConnectedUsbDevices, 3500);
                }
            } catch (Exception ignored) {
                // Fallback gracefully to built-in Android Auto UI
            } finally {
                if (conn != null) {
                    try {
                        conn.close();
                    } catch (Exception ignored) {
                        // ignore
                    }
                }
            }
        }).start();
    }

    private void sendAoaString(UsbDeviceConnection conn, int index, String value) {
        byte[] strBytes = (value + "\0").getBytes(java.nio.charset.StandardCharsets.UTF_8);
        conn.controlTransfer(0x40, 52, 0, index, strBytes, strBytes.length, 500);
    }

    private boolean isAndroidOpenAccessoryMode(UsbDevice device) {
        if (device == null) {
            return false;
        }
        int vid = device.getVendorId();
        int pid = device.getProductId();
        return vid == AOA_VID_GOOGLE && pid >= AOA_PID_MIN && pid <= AOA_PID_MAX;
    }

    private boolean isPackageInstalled(String pkg) {
        if (pkg == null || pkg.isEmpty()) {
            return false;
        }
        try {
            return getPackageManager().getLaunchIntentForPackage(pkg) != null;
        } catch (Exception ignored) {
            return false;
        }
    }

    private String findInstalledExternalAaReceiver() {
        for (String pkg : EXTERNAL_AA_RECEIVER_PACKAGES) {
            if (isPackageInstalled(pkg)) {
                return pkg;
            }
        }
        return null;
    }

    /**
     * Sends an official automation command to Open Headunit's AutomationReceiver:
     * Package: com.andrerinas.headunitrevived
     * Receiver: com.andrerinas.openheadunit.automation.AutomationReceiver
     * Action prefix: com.andrerinas.openheadunit.
     */
    private void sendOpenHeadunitCommand(String actionName, String extraKey, String extraValue) {
        if (!isPackageInstalled(OPEN_HEADUNIT_PKG)) {
            return;
        }
        try {
            Intent cmd = new Intent(OPEN_HEADUNIT_ACTION_PREFIX + actionName);
            cmd.setComponent(new ComponentName(OPEN_HEADUNIT_PKG, OPEN_HEADUNIT_AUTOMATION_RECEIVER));
            if (extraKey != null && extraValue != null) {
                cmd.putExtra(extraKey, extraValue);
            }
            sendBroadcast(cmd);
        } catch (Exception ignored) {
            // Ignore if Open Headunit receiver unavailable
        }
    }

    private void triggerOpenHeadunitUsbSession(boolean force) {
        if (!isPackageInstalled(OPEN_HEADUNIT_PKG)) {
            return;
        }
        long now = System.currentTimeMillis();
        if (!force && (now - lastExternalAaLaunchMs) < 10000L) {
            return;
        }
        lastExternalAaLaunchMs = now;
        // 1. Trigger Open Headunit USB check & connect via its official AutomationReceiver
        sendOpenHeadunitCommand("ACTION_CHECK_USB", null, null);
        sendOpenHeadunitCommand("ACTION_CONNECT", null, null);
        // 2. Pin Open Headunit strictly to Display 0 (7" IVI) so Display 1 (7.9" Cluster) is untouched
        try {
            Intent launchIntent = getPackageManager().getLaunchIntentForPackage(OPEN_HEADUNIT_PKG);
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivityOnPrimaryDisplay(launchIntent);
            }
        } catch (Exception ignored) {
            // AutomationReceiver still runs session in foreground
        }
    }

    private void handleOpenHeadunitSessionState(String state, String transport, String reason) {
        if (state == null || state.isEmpty()) {
            return;
        }
        openHeadunitSessionState = state;
        String safeTransport = transport != null ? transport.toUpperCase() : "USB";
        if ("projecting".equals(state) || "connected".equals(state) || "connecting".equals(state)) {
            String phoneLabel = !lastPhoneDeviceName.isEmpty()
                ? lastPhoneDeviceName
                : (!cachedPreAoaPhoneName.isEmpty() ? cachedPreAoaPhoneName : "Android Phone");
            isPhoneUsbConnected = true;
            dispatchUsbEvent("PHONE_USB_AA", true, phoneLabel, "OPEN_HEADUNIT_" + safeTransport + "_" + state.toUpperCase());
        } else if ("disconnected".equals(state)) {
            if (!isPhoneUsbConnected) {
                dispatchUsbEvent("PHONE_USB_AA", false, "", "OPEN_HEADUNIT_DISCONNECTED");
            }
        }
    }

    private void startActivityOnPrimaryDisplay(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ActivityOptions options = ActivityOptions.makeBasic();
            options.setLaunchDisplayId(Display.DEFAULT_DISPLAY);
            startActivity(intent, options.toBundle());
        } else {
            startActivity(intent);
        }
    }

    private boolean tryLaunchExternalAaReceiver(boolean force) {
        String pkg = findInstalledExternalAaReceiver();
        if (pkg == null) {
            return false;
        }
        if (OPEN_HEADUNIT_PKG.equals(pkg)) {
            triggerOpenHeadunitUsbSession(force);
            return true;
        }
        long now = System.currentTimeMillis();
        if (!force && (now - lastExternalAaLaunchMs) < 12000L) {
            return false;
        }
        try {
            Intent launchIntent = getPackageManager().getLaunchIntentForPackage(pkg);
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                // Strictly pin live Android Auto to Display 0 (7" IVI) so Display 1 (7.9" Cluster) is untouched
                startActivityOnPrimaryDisplay(launchIntent);
                lastExternalAaLaunchMs = now;
                return true;
            }
        } catch (Exception ignored) {
            // Stay inside built-in Android Auto UI
        }
        return false;
    }

    private boolean isLaptopAdminBridge(UsbDevice device) {
        if (device == null) {
            return false;
        }
        int vid = device.getVendorId();
        // Genuine USB-to-Serial / Laptop Admin adapters only (FTDI, Silicon Labs CP210x, WCH CH340, Prolific)
        return vid == 0x0403 || vid == 0x10C4 || vid == 0x1A86 || vid == 0x067B;
    }

    private boolean isPhoneUsbDevice(UsbDevice device) {
        if (device == null) {
            return false;
        }
        // Never treat hubs, HID keyboards/mice/touchscreens, audio adapters, or USB flash drives as phones
        int devClass = device.getDeviceClass();
        if (devClass == UsbConstants.USB_CLASS_HUB
            || devClass == UsbConstants.USB_CLASS_HID
            || devClass == UsbConstants.USB_CLASS_MASS_STORAGE
            || devClass == UsbConstants.USB_CLASS_AUDIO) {
            return false;
        }

        int vid = device.getVendorId();
        if (isAndroidOpenAccessoryMode(device)
            || vid == 0x18D1 // Google / Pixel / AOA
            || vid == 0x04E8 // Samsung
            || vid == 0x2A70 // OnePlus
            || vid == 0x2717 // Xiaomi / Redmi / Poco
            || vid == 0x22D9 // OPPO / Realme
            || vid == 0x2D95 // Vivo / iQOO
            || vid == 0x22B8 // Motorola
            || vid == 0x0FCE // Sony
            || vid == 0x12D1 // Huawei / Honor
            || vid == 0x2970 // Nothing
            || vid == 0x0B05 // ASUS
            || vid == 0x1004 // LG
            || vid == 0x0BB4 // HTC
            || vid == 0x17EF // Lenovo
            || vid == 0x2E04 // Nokia / HMD
            || vid == 0x05C6 // Qualcomm Android
            || vid == 0x0E8D // MediaTek Android
            || vid == 0x1782 // Unisoc / Tecno / Infinix
            || vid == 0x19D2 // ZTE
            || vid == 0x05AC // Apple iPhone
        ) {
            return true;
        }

        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface intf = device.getInterface(i);
            int cls = intf.getInterfaceClass();
            int sub = intf.getInterfaceSubclass();
            int proto = intf.getInterfaceProtocol();
            // MTP / PTP Still Image interface (standard Android File Transfer / PTP)
            if (cls == UsbConstants.USB_CLASS_STILL_IMAGE) {
                return true;
            }
            // Android ADB interface (0xFF / 0x42 / 0x01) or Android MTP Vendor-Specific (0xFF / 0xFF / 0x00)
            if (cls == UsbConstants.USB_CLASS_VENDOR_SPEC && sub == 0x42 && proto == 0x01) {
                return true;
            }
            if (cls == UsbConstants.USB_CLASS_VENDOR_SPEC && sub == 0xFF && proto == 0x00) {
                return true;
            }
        }
        return false;
    }

    /**
     * Resolves the real user-visible smartphone name:
     * 1. Paired/connected Bluetooth phone name (e.g. "Nishant's Galaxy S24") if Bluetooth permission is granted.
     * 2. Real USB Manufacturer + Product model (e.g. "Samsung SM-S918B", "OnePlus CPH2447").
     * 3. Cached pre-AOA USB name (so AOA re-enumeration to 0x18D1:0x2D00 does not overwrite the real phone name).
     * 4. USB Vendor ID -> OEM Brand name fallback.
     */
    private String resolveConnectedPhoneName(UsbDevice device, boolean isAoaMode) {
        String btName = getConnectedBluetoothPhoneName();
        if (btName != null && !btName.isEmpty()) {
            if (!isAoaMode) {
                cachedPreAoaPhoneName = btName;
            }
            return btName;
        }

        String usbLabel = buildMeaningfulUsbPhoneLabel(device);
        if (usbLabel != null && !usbLabel.isEmpty()) {
            if (!isAoaMode) {
                cachedPreAoaPhoneName = usbLabel;
            }
            return usbLabel;
        }

        if (cachedPreAoaPhoneName != null && !cachedPreAoaPhoneName.isEmpty()) {
            return cachedPreAoaPhoneName;
        }

        String vendorBrand = getUsbVendorBrand(device != null ? device.getVendorId() : 0);
        if (!vendorBrand.isEmpty()) {
            return vendorBrand + " Phone";
        }
        return "Android Phone";
    }

    @SuppressLint("MissingPermission")
    private String getConnectedBluetoothPhoneName() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT)
                    != PackageManager.PERMISSION_GRANTED) {
                return "";
            }
            BluetoothManager btManager = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
            if (btManager == null) {
                return "";
            }
            // Prefer actively connected HFP / A2DP Bluetooth phone first
            int[] profiles = new int[] { BluetoothProfile.HEADSET, BluetoothProfile.A2DP };
            for (int profile : profiles) {
                try {
                    List<BluetoothDevice> connected = btManager.getConnectedDevices(profile);
                    if (connected != null) {
                        for (BluetoothDevice dev : connected) {
                            if (dev != null && dev.getName() != null && !dev.getName().trim().isEmpty()) {
                                return dev.getName().trim();
                            }
                        }
                    }
                } catch (Exception ignored) {
                    // Profile unavailable
                }
            }
            // Fallback: check bonded phone-class Bluetooth device if only one phone is paired
            BluetoothAdapter adapter = btManager.getAdapter();
            if (adapter != null && adapter.isEnabled()) {
                Set<BluetoothDevice> bonded = adapter.getBondedDevices();
                if (bonded != null) {
                    for (BluetoothDevice dev : bonded) {
                        if (dev != null
                            && dev.getBluetoothClass() != null
                            && dev.getBluetoothClass().getMajorDeviceClass() == BluetoothClass.Device.Major.PHONE
                            && dev.getName() != null
                            && !dev.getName().trim().isEmpty()) {
                            return dev.getName().trim();
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // Bluetooth unavailable or permission denied
        }
        return "";
    }

    private String buildMeaningfulUsbPhoneLabel(UsbDevice device) {
        if (device == null) {
            return "";
        }
        String manufacturer = device.getManufacturerName() != null ? device.getManufacturerName().trim() : "";
        String product = device.getProductName() != null ? device.getProductName().trim() : "";

        boolean prodUseful = !product.isEmpty() && !isGenericUsbName(product);
        boolean mfgUseful = !manufacturer.isEmpty() && !isGenericUsbName(manufacturer);

        if (prodUseful) {
            if (mfgUseful && !product.toLowerCase().contains(manufacturer.toLowerCase())) {
                return manufacturer + " " + product;
            }
            return product;
        }

        String vendorBrand = getUsbVendorBrand(device.getVendorId());
        if (mfgUseful) {
            return manufacturer + " Phone";
        }
        if (!vendorBrand.isEmpty() && !isAndroidOpenAccessoryMode(device)) {
            return vendorBrand + " Phone";
        }
        return "";
    }

    private boolean isGenericUsbName(String raw) {
        String lower = raw.trim().toLowerCase();
        return lower.isEmpty()
            || lower.equals("android")
            || lower.equals("android accessory")
            || lower.equals("android auto")
            || lower.equals("usb device")
            || lower.equals("smartphone")
            || lower.equals("mtp")
            || lower.equals("adb interface")
            || lower.equals("google")
            || lower.equals("qualcomm");
    }

    private String getUsbVendorBrand(int vid) {
        switch (vid) {
            case 0x04E8: return "Samsung";
            case 0x18D1: return "Google Pixel";
            case 0x2A70: return "OnePlus";
            case 0x2717: return "Xiaomi";
            case 0x22D9: return "OPPO / Realme";
            case 0x2D95: return "Vivo";
            case 0x22B8: return "Motorola";
            case 0x2970: return "Nothing";
            case 0x0FCE: return "Sony Xperia";
            case 0x12D1: return "Huawei / Honor";
            case 0x0B05: return "ASUS";
            case 0x1004: return "LG";
            case 0x2E04: return "Nokia";
            case 0x05AC: return "Apple iPhone";
            default: return "";
        }
    }

    private String buildDeviceLabel(UsbDevice device, String fallback) {
        String manufacturer = device.getManufacturerName();
        String product = device.getProductName();
        if (product != null && !product.trim().isEmpty()) {
            if (manufacturer != null && !manufacturer.trim().isEmpty()
                && !product.toLowerCase().contains(manufacturer.toLowerCase())) {
                return manufacturer.trim() + " " + product.trim();
            }
            return product.trim();
        }
        if (manufacturer != null && !manufacturer.trim().isEmpty()) {
            return manufacturer.trim() + " Device (USB)";
        }
        return fallback;
    }

    private void dispatchUsbEvent(String type, boolean connected, String deviceName, String protocol) {
        mainHandler.post(() -> {
            if (getBridge() == null) {
                return;
            }
            WebView webView = getBridge().getWebView();
            if (webView == null) {
                return;
            }
            try {
                JSONObject payload = new JSONObject();
                payload.put("type", type);
                payload.put("connected", connected);
                payload.put("deviceName", deviceName != null ? deviceName : "");
                payload.put("protocol", protocol != null ? protocol : "USB");
                String js = "window.dispatchEvent(new CustomEvent('ishmin-usb-event', { detail: "
                    + payload.toString() + " }));";
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // Ignore if WebView not yet initialized
            }
        });
    }

    private void dispatchDisplayStatusEvent() {
        mainHandler.post(() -> {
            if (getBridge() == null || getBridge().getWebView() == null) {
                return;
            }
            try {
                JSONObject payload = new JSONObject();
                payload.put("hasSecondaryDisplay", hasSecondaryDisplay);
                payload.put("clusterReady", isSecondaryClusterReady);
                String js = "window.dispatchEvent(new CustomEvent('ishmin-display-event', { detail: "
                    + payload.toString() + " }));";
                getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // Ignore if WebView not ready
            }
        });
    }

    private void enableImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }

    /**
     * Locates the secondary 7.9" Micro-HDMI Cluster display.
     * Checks DISPLAY_CATEGORY_PRESENTATION first, then falls back to any active non-default display
     * so Raspberry Pi 4B + emteria.OS Micro-HDMI screens bind reliably even without FLAG_PRESENTATION.
     */
    private Display findSecondaryClusterDisplay() {
        if (displayManager == null) {
            return null;
        }
        Display[] presentationDisplays =
            displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (presentationDisplays != null && presentationDisplays.length > 0) {
            for (Display d : presentationDisplays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY) {
                    return d;
                }
            }
        }

        Display[] allDisplays = displayManager.getDisplays();
        if (allDisplays != null) {
            for (Display d : allDisplays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY && d.getState() != Display.STATE_OFF) {
                    return d;
                }
            }
        }
        return null;
    }

    private void attachSecondaryClusterIfPresent() {
        if (displayManager == null || isFinishing() || isDestroyed()) {
            return;
        }
        Display targetDisplay = findSecondaryClusterDisplay();
        if (targetDisplay == null) {
            hasSecondaryDisplay = false;
            isSecondaryClusterReady = false;
            dismissClusterPresentation();
            dispatchDisplayStatusEvent();
            return;
        }

        hasSecondaryDisplay = true;

        if (clusterPresentation != null
            && clusterPresentation.isShowing()
            && clusterPresentation.getDisplay().getDisplayId() == targetDisplay.getDisplayId()) {
            dispatchDisplayStatusEvent();
            return;
        }

        dismissClusterPresentation();
        isSecondaryClusterReady = false;
        try {
            clusterPresentation = new ClusterPresentation(
                this,
                targetDisplay,
                getBridge(),
                () -> {
                    isSecondaryClusterReady = true;
                    dispatchDisplayStatusEvent();
                }
            );
            clusterPresentation.show();
            dispatchDisplayStatusEvent();
        } catch (WindowManager.InvalidDisplayException ignored) {
            clusterPresentation = null;
            hasSecondaryDisplay = false;
            isSecondaryClusterReady = false;
            dispatchDisplayStatusEvent();
        }
    }

    private void dismissClusterPresentation() {
        if (clusterPresentation != null) {
            try {
                clusterPresentation.dismiss();
            } catch (Exception ignored) {
                // Ignore if already detached
            }
            clusterPresentation = null;
        }
    }
}
