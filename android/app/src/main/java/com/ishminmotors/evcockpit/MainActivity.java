package com.ishminmotors.evcockpit;

import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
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

/**
 * Ishmin Motors EV Cockpit v0.3 — Raspberry Pi 4B (emteria.OS Android 16) Host Activity.
 * - Display 0 (7.0" DSI Ribbon Touch): Primary IVI fullscreen kiosk.
 * - Display 1 (7.9" Micro-HDMI Non-Touch): Automatic ClusterPresentation (?mode=cluster_standalone)
 *   with presentation + non-default display fallback and cold-boot EDID retries.
 * - Root Boot Provisioner: Automatically installs Fiery Run bootanimation.zip, disables the RPi
 *   rainbow splash screen in /boot/config.txt, and locks this app as the persistent HOME launcher.
 * - Seamless Splash Handoff: Renders Fiery Run logo from instant launch through WebView mount,
 *   dissolving automatically once both IVI and Cluster finish rendering.
 * - USB Laptop Detection: Unlocks Admin Console automatically when a Laptop connects over USB.
 * - USB Phone Detection: Triggers Android Auto USB-AOA projection when a Smartphone connects over USB.
 */
public class MainActivity extends BridgeActivity {

    private static final String ACTION_USB_PERMISSION = "com.ishminmotors.evcockpit.USB_PERMISSION";
    private static final String ACTION_USB_STATE = "android.hardware.usb.action.USB_STATE";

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
                scanConnectedUsbDevices();
            } else if (ACTION_USB_PERMISSION.equals(action)) {
                boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                UsbDevice device = getUsbDeviceFromIntent(intent);
                if (granted && device != null && isPhoneUsbDevice(device)) {
                    probeAndroidOpenAccessory(device);
                }
            }
        }
    };

    @SuppressLint("AddJavascriptInterface")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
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

        // Silently provision emteria.OS bootanimation.zip, disable_splash=1, and HOME launcher via root
        try {
            EmteriaBootProvisioner.provisionIfNeeded(this);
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

        // Check initial USB devices after WebView mounts
        mainHandler.postDelayed(this::scanConnectedUsbDevices, 2000);
    }

    public class IshminNativeBridge {
        @JavascriptInterface
        public void notifyIviReady() {
            dispatchDisplayStatusEvent();
        }

        @JavascriptInterface
        public boolean hasSecondaryDisplay() {
            return hasSecondaryDisplay;
        }

        @JavascriptInterface
        public boolean isClusterReady() {
            return isSecondaryClusterReady;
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
        boolean foundPhone = false;
        String laptopName = "";
        String phoneName = "";

        if (devices != null) {
            for (UsbDevice device : devices.values()) {
                if (isLaptopAdminBridge(device)) {
                    foundLaptopBridge = true;
                    laptopName = buildDeviceLabel(device, "USB Laptop Admin Bridge");
                } else if (isPhoneUsbDevice(device)) {
                    foundPhone = true;
                    phoneName = buildDeviceLabel(device, "Android Smartphone (USB)");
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

        if (foundPhone && !isPhoneUsbConnected) {
            isPhoneUsbConnected = true;
            lastPhoneDeviceName = phoneName;
            dispatchUsbEvent("PHONE_USB_AA", true, phoneName, "USB_AOA");
        } else if (!foundPhone && isPhoneUsbConnected) {
            isPhoneUsbConnected = false;
            lastPhoneDeviceName = "";
            dispatchUsbEvent("PHONE_USB_AA", false, "", "USB_AOA");
        }
    }

    private void handleAttachedUsbDevice(UsbDevice device) {
        if (isLaptopAdminBridge(device)) {
            isLaptopUsbConnected = true;
            lastLaptopDeviceName = buildDeviceLabel(device, "USB Laptop Admin Bridge");
            dispatchUsbEvent("LAPTOP_ADMIN", true, lastLaptopDeviceName, "USB_HOST_BRIDGE");
            return;
        }

        if (isPhoneUsbDevice(device)) {
            isPhoneUsbConnected = true;
            lastPhoneDeviceName = buildDeviceLabel(device, "Android Smartphone (USB)");
            if (usbManager != null && !usbManager.hasPermission(device)) {
                int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? PendingIntent.FLAG_MUTABLE
                    : 0;
                PendingIntent pi = PendingIntent.getBroadcast(
                    this,
                    0,
                    new Intent(ACTION_USB_PERMISSION),
                    flags
                );
                usbManager.requestPermission(device, pi);
            } else {
                probeAndroidOpenAccessory(device);
            }
            dispatchUsbEvent("PHONE_USB_AA", true, lastPhoneDeviceName, "USB_AOA");
        }
    }

    private void probeAndroidOpenAccessory(UsbDevice device) {
        if (usbManager == null) {
            return;
        }
        try {
            UsbDeviceConnection conn = usbManager.openDevice(device);
            if (conn != null) {
                byte[] buffer = new byte[2];
                // AOA GET_PROTOCOL (0x33 / 51)
                int len = conn.controlTransfer(0xC0, 51, 0, 0, buffer, buffer.length, 500);
                int aoaVersion = len >= 2 ? ((buffer[1] & 0xFF) << 8) | (buffer[0] & 0xFF) : 0;
                conn.close();
                if (aoaVersion > 0) {
                    dispatchUsbEvent(
                        "PHONE_USB_AA",
                        true,
                        buildDeviceLabel(device, "Android Smartphone (USB AOA v" + aoaVersion + ")"),
                        "USB_AOA_V" + aoaVersion
                    );
                }
            }
        } catch (Exception ignored) {
            // Fallback gracefully to built-in Android Auto UI
        }
    }

    private boolean isLaptopAdminBridge(UsbDevice device) {
        int vid = device.getVendorId();
        if (vid == 0x0403 || vid == 0x10C4 || vid == 0x1A86 || vid == 0x067B) {
            return true;
        }
        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface intf = device.getInterface(i);
            if (intf.getInterfaceClass() == UsbConstants.USB_CLASS_COMM) {
                return true;
            }
        }
        return false;
    }

    private boolean isPhoneUsbDevice(UsbDevice device) {
        int vid = device.getVendorId();
        if (vid == 0x18D1 || vid == 0x04E8 || vid == 0x2A70 || vid == 0x2717
            || vid == 0x22D9 || vid == 0x2D95 || vid == 0x22B8 || vid == 0x0FCE
            || vid == 0x12D1 || vid == 0x3056 || vid == 0x05AC) {
            return true;
        }
        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface intf = device.getInterface(i);
            int cls = intf.getInterfaceClass();
            if (cls == UsbConstants.USB_CLASS_STILL_IMAGE) {
                return true;
            }
        }
        return false;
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
