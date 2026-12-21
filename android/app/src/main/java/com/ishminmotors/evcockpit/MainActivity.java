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
import android.speech.tts.TextToSpeech;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Ishmin Motors EV Cockpit v0.3 — Raspberry Pi 4B (emteria.OS Android 16) Host Activity.
 * - Display 0 (7.0" DSI Ribbon Touch, 180-deg reverseLandscape): Primary IVI fullscreen kiosk.
 * - Display 1 (7.9" Micro-HDMI Non-Touch): Automatic ClusterPresentation (?mode=cluster_standalone)
 *   isolated strictly from Android Auto / CarPlay phone connections.
 * - Built-In Wireless Android Auto (Bluetooth WPP RFCOMM + HFP + TCP:5288 + AVRCP Media) & USB AOA:
 *   STRICTLY USER-INITIATED — only connects when the driver explicitly taps the AA / CARPLAY card box!
 */
public class MainActivity extends BridgeActivity {

    private static final String ACTION_USB_PERMISSION = "com.ishminmotors.evcockpit.USB_PERMISSION";
    private static final String ACTION_USB_STATE = "android.hardware.usb.action.USB_STATE";
    private static final int AOA_VID_GOOGLE = 0x18D1;
    private static final int AOA_PID_MIN = 0x2D00;
    private static final int AOA_PID_MAX = 0x2D05;
    private static final long USB_POLL_INTERVAL_MS = 2500L;

    private DisplayManager displayManager;
    private ClusterPresentation clusterPresentation;
    private UsbManager usbManager;
    private WirelessAndroidAutoManager wirelessAaManager;
    private ConnectivitySettingsManager connectivitySettingsManager;
    private PhoneSyncManager phoneSyncManager;
    private TextToSpeech whatsappTts;
    private volatile boolean whatsappTtsReady = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private volatile boolean hasSecondaryDisplay = false;
    private volatile boolean isSecondaryClusterReady = false;
    private volatile String lastClusterSyncPayload = null;
    private volatile String lastClusterBatteryPayload = null;

    private boolean isLaptopUsbConnected = false;
    private String lastLaptopDeviceName = "";

    // USB phone availability is tracked passively; Android Auto ONLY activates when user clicks AA/CARPLAY card!
    private volatile boolean usbPhonePresent = false;
    private volatile String availableUsbPhoneName = "";
    private volatile boolean userActivatedUsbAa = false;
    private String cachedPreAoaPhoneName = "";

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
            runOnUiThread(() -> {
                if (displayId != Display.DEFAULT_DISPLAY) {
                    EmteriaBootProvisioner.syncDualDisplayRotationNow(
                        MainActivity.this,
                        new int[] { displayId },
                        () -> mainHandler.post(MainActivity.this::attachSecondaryClusterIfPresent)
                    );
                } else {
                    attachSecondaryClusterIfPresent();
                }
            });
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
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)
                || UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                scanConnectedUsbDevices();
            } else if (ACTION_USB_PERMISSION.equals(action)) {
                boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                UsbDevice device = getUsbDeviceFromIntent(intent);
                if (granted && userActivatedUsbAa && device != null && isPhoneUsbDevice(device)) {
                    initiateAndroidAutoAoaHandshake(device);
                }
            }
        }
    };

    @SuppressLint("AddJavascriptInterface")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Apply persisted Raspberry Pi 4B screen rotation (0° landscape or 180° reverseLandscape) before first frame
        applyActivityOrientationForDegrees(EmteriaBootProvisioner.getSavedScreenRotationDeg(this));

        super.onCreate(savedInstanceState);

        try {
            WebView.setWebContentsDebuggingEnabled(true);
        } catch (Exception ignored) {
            // Ignore if WebView debugging unavailable
        }

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        enableImmersiveMode();

        // Initialize native in-app Wireless Android Auto (Bluetooth WPP + HFP + TCP:5288) — stays IDLE until user taps AA/CARPLAY!
        wirelessAaManager = new WirelessAndroidAutoManager(this, new WirelessAndroidAutoManager.SessionListener() {
            @Override
            public void onSessionStateChanged(
                boolean connected,
                String stage,
                String phoneName,
                String phoneMac,
                String transport,
                String detail
            ) {
                dispatchUsbEvent("PHONE_USB_AA", connected, phoneName, transport + ":" + stage);
                dispatchPhoneSessionDetail(connected, stage, phoneName, phoneMac, transport, detail);
            }

            @Override
            public void onCallStateChanged(String callState, String phoneNumber, String phoneName) {
                dispatchPhoneCallEvent(callState, phoneNumber, phoneName);
            }
        });

        // Initialize secure Wi-Fi & Bluetooth Settings Manager (strict WPA2/WPA3 password & Bluetooth pair-code verification)
        connectivitySettingsManager = new ConnectivitySettingsManager(this, new ConnectivitySettingsManager.ConnectivityListener() {
            @Override
            public void onWifiStateUpdated(String wifiStateJson) {
                dispatchRawJsonEvent("ishmin-wifi-state", wifiStateJson);
            }

            @Override
            public void onBluetoothStateUpdated(String btStateJson) {
                dispatchRawJsonEvent("ishmin-bt-state", btStateJson);
            }

            @Override
            public void onBluetoothPairingRequest(String pairingJson) {
                dispatchRawJsonEvent("ishmin-bt-pairing-request", pairingJson);
            }

            @Override
            public void onConnectivityStatus(String channel, boolean ok, String message) {
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("channel", channel != null ? channel : "");
                    payload.put("ok", ok);
                    payload.put("message", message != null ? message : "");
                    dispatchJsEvent("ishmin-connectivity-status", payload);
                } catch (Exception ignored) {
                    // ignore
                }
            }
        });

        // Initialize native Phonebook (PBAP Contacts/Favorites/Call Logs) + WhatsApp Notification Listener + TTS
        phoneSyncManager = new PhoneSyncManager(this);
        WhatsAppBridgeService.setListener(snapshotJson -> dispatchRawJsonEvent("ishmin-whatsapp-update", snapshotJson));
        try {
            whatsappTts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS && whatsappTts != null) {
                    whatsappTts.setLanguage(Locale.getDefault());
                    whatsappTtsReady = true;
                }
            });
        } catch (Exception ignored) {
            whatsappTtsReady = false;
        }

        // Keep WebView background pure black to prevent any white flash during initial load
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView primaryWebView = getBridge().getWebView();
            primaryWebView.setBackgroundColor(Color.BLACK);
            primaryWebView.addJavascriptInterface(new IshminNativeBridge(), "IshminNativeBridge");
        }

        try {
            displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            if (displayManager != null) {
                displayManager.registerDisplayListener(displayListener, mainHandler);
            }
        } catch (Exception ignored) {
            // Never block UI startup
        }

        // Provision emteria.OS boot & immediately synchronize Display 0 (lock 0|2) + Display 2 & secondary displays (lock 1|3)
        try {
            int[] secondaryIds = getDetectedSecondaryDisplayIds();
            EmteriaBootProvisioner.provisionIfNeeded(this);
            EmteriaBootProvisioner.autoEnableExternalDisplays(
                this,
                secondaryIds,
                () -> mainHandler.post(this::attachSecondaryClusterIfPresent)
            );
            EmteriaBootProvisioner.syncDualDisplayRotationNow(this, secondaryIds, null);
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
        mainHandler.postDelayed(() -> {
            EmteriaBootProvisioner.syncDualDisplayRotationNow(this, getDetectedSecondaryDisplayIds(), null);
            attachSecondaryClusterIfPresent();
        }, 1200);
        mainHandler.postDelayed(this::attachSecondaryClusterIfPresent, 3500);
        mainHandler.postDelayed(this::attachSecondaryClusterIfPresent, 6500);

        // Broadcast display state after WebView finishes loading
        mainHandler.postDelayed(this::dispatchDisplayStatusEvent, 800);
        mainHandler.postDelayed(this::dispatchDisplayStatusEvent, 2000);

        // Passive USB scan (never auto-activates Android Auto until user clicks AA / CARPLAY card)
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
            mainHandler.post(() -> scanConnectedUsbDevices());
        }

        @JavascriptInterface
        public void syncClusterDisplay(String clusterTheme, String navLayout, String colorMode) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("clusterTheme", clusterTheme != null ? clusterTheme : "Main");
                payload.put("navLayout", navLayout != null ? navLayout : "Standard");
                payload.put("colorMode", colorMode != null ? colorMode : "light");
                String json = payload.toString();
                lastClusterSyncPayload = json;
                mainHandler.post(() -> {
                    if (clusterPresentation != null && clusterPresentation.isShowing()) {
                        clusterPresentation.applyClusterSync(json);
                    }
                });
            } catch (Exception ignored) {
                // ignore
            }
        }

        @JavascriptInterface
        public void syncClusterBattery(String batteryJson) {
            if (batteryJson == null || batteryJson.trim().isEmpty()) {
                return;
            }
            try {
                // Validate JSON structure before injecting into Cluster WebView
                JSONObject validated = new JSONObject(batteryJson);
                String safeJson = validated.toString();
                lastClusterBatteryPayload = safeJson;
                mainHandler.post(() -> {
                    if (clusterPresentation != null && clusterPresentation.isShowing()) {
                        clusterPresentation.applyBatterySync(safeJson);
                    }
                });
            } catch (Exception ignored) {
                // ignore malformed payload
            }
        }

        @JavascriptInterface
        public String getPairedPhonesJson() {
            return wirelessAaManager != null ? wirelessAaManager.getPairedBluetoothPhonesJson() : "[]";
        }

        @JavascriptInterface
        public String getAvailableUsbPhoneName() {
            return usbPhonePresent ? availableUsbPhoneName : "";
        }

        @JavascriptInterface
        public String getDeviceWifiInfoJson() {
            return wirelessAaManager != null ? wirelessAaManager.getLocalWifiInfoJson() : "{}";
        }

        /**
         * User explicitly clicked a phone inside the AA / CARPLAY card -> connect Wireless Bluetooth WPP + HFP + TCP:5288!
         */
        @JavascriptInterface
        public boolean connectPhoneWireless(String btMac, String phoneName, String wifiSsid, String wifiPass) {
            if (wirelessAaManager == null) {
                return false;
            }
            userActivatedUsbAa = false;
            mainHandler.post(() -> wirelessAaManager.connectWireless(btMac, phoneName, wifiSsid, wifiPass));
            return true;
        }

        /**
         * User explicitly clicked USB Android Auto inside the AA / CARPLAY card -> initiate USB AOA handshake!
         */
        @JavascriptInterface
        public boolean connectPhoneUsb() {
            UsbDevice phone = findAttachedUsbPhone();
            if (phone == null) {
                return false;
            }
            if (wirelessAaManager != null && wirelessAaManager.isActive()) {
                wirelessAaManager.disconnect();
            }
            userActivatedUsbAa = true;
            String label = resolveConnectedPhoneName(phone, isAndroidOpenAccessoryMode(phone));
            dispatchUsbEvent("PHONE_USB_AA", true, label, "USB_AOA_CONNECTING");
            mainHandler.post(() -> requestUsbPermissionAndHandshake(phone));
            return true;
        }

        /**
         * User explicitly clicked Disconnect -> cleanly stops Wireless Bluetooth/Wi-Fi & USB AA session!
         */
        @JavascriptInterface
        public void disconnectPhoneSession() {
            userActivatedUsbAa = false;
            if (wirelessAaManager != null) {
                wirelessAaManager.disconnect();
            }
            dispatchUsbEvent("PHONE_USB_AA", false, "", "DISCONNECTED");
            dispatchPhoneSessionDetail(false, "DISCONNECTED", "", "", "NONE", "Disconnected");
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
            // 1. Primary path: Native Bluetooth HFP ATD<number>; command over RFCOMM
            if (wirelessAaManager != null && wirelessAaManager.dialNumber(clean)) {
                return true;
            }
            // 2. Fallback: System dialer on Primary Display 0 ONLY
            Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(clean)));
            dialIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (dialIntent.resolveActivity(getPackageManager()) == null) {
                return false;
            }
            mainHandler.post(() -> {
                try {
                    startActivityOnPrimaryDisplay(dialIntent);
                } catch (Exception ignored) {
                    // ignore
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean answerPhoneCall() {
            return wirelessAaManager != null && wirelessAaManager.answerCall();
        }

        @JavascriptInterface
        public boolean hangUpPhoneCall() {
            return wirelessAaManager != null && wirelessAaManager.hangUpCall();
        }

        @JavascriptInterface
        public boolean sendMediaTransport(String command) {
            return wirelessAaManager != null && wirelessAaManager.sendMediaTransport(command);
        }

        // --- Secure Wi-Fi & Bluetooth Settings Controls ---

        @JavascriptInterface
        public String getWifiStateJson() {
            return connectivitySettingsManager != null ? connectivitySettingsManager.getWifiSnapshotJson() : "{}";
        }

        @JavascriptInterface
        public void setWifiEnabled(boolean enabled) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.setWifiEnabled(enabled);
            }
        }

        @JavascriptInterface
        public void scanWifiNetworks() {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.scanWifiNetworks();
            }
        }

        @JavascriptInterface
        public void connectWifiSecure(String ssid, String password, String security) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.connectWifiSecure(ssid, password, security);
            }
        }

        @JavascriptInterface
        public void disconnectWifi() {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.disconnectWifi();
            }
        }

        @JavascriptInterface
        public String getBluetoothStateJson() {
            return connectivitySettingsManager != null ? connectivitySettingsManager.getBluetoothSnapshotJson() : "{}";
        }

        @JavascriptInterface
        public void setBluetoothEnabled(boolean enabled) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.setBluetoothEnabled(enabled);
            }
        }

        @JavascriptInterface
        public void scanBluetoothDevices() {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.scanBluetoothDevices();
            }
        }

        @JavascriptInterface
        public void startBluetoothPairing(String mac) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.startBluetoothPairing(mac);
            }
        }

        @JavascriptInterface
        public void confirmBluetoothPairing(String mac, boolean approved, String code) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.confirmBluetoothPairing(mac, approved, code);
            }
        }

        @JavascriptInterface
        public void unpairBluetoothDevice(String mac) {
            if (connectivitySettingsManager != null) {
                connectivitySettingsManager.unpairBluetoothDevice(mac);
            }
        }

        // --- Synced Phone Directory (Recents, Favorites, Contacts via Bluetooth PBAP) ---

        @JavascriptInterface
        public String getPhoneBookSnapshotJson() {
            return phoneSyncManager != null ? phoneSyncManager.getPhoneBookSnapshotJson() : "{}";
        }

        @JavascriptInterface
        public void requestPhoneBookSync() {
            if (phoneSyncManager == null) return;
            mainHandler.post(() -> {
                if (!phoneSyncManager.hasPhonebookPermissions()) {
                    phoneSyncManager.requestPermissions(MainActivity.this);
                } else {
                    dispatchRawJsonEvent("ishmin-phonebook-update", phoneSyncManager.getPhoneBookSnapshotJson());
                }
            });
        }

        // --- WhatsApp Android Auto Bridge (Chats, Direct Reply, Read Aloud TTS, Calls) ---

        @JavascriptInterface
        public String getWhatsAppSnapshotJson() {
            return WhatsAppBridgeService.getSnapshotJson(MainActivity.this);
        }

        @JavascriptInterface
        public boolean replyWhatsAppChat(String chatId, String replyText) {
            return WhatsAppBridgeService.replyToChat(MainActivity.this, chatId, replyText);
        }

        @JavascriptInterface
        public boolean readWhatsAppAloud(String text) {
            if (text == null || text.trim().isEmpty() || whatsappTts == null || !whatsappTtsReady) {
                return false;
            }
            mainHandler.post(() -> {
                try {
                    whatsappTts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, "ishmin-wa-tts");
                } catch (Exception ignored) {
                    // ignore
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean answerWhatsAppCall(String callId) {
            return WhatsAppBridgeService.answerCall(MainActivity.this, callId);
        }

        @JavascriptInterface
        public boolean declineWhatsAppCall(String callId) {
            return WhatsAppBridgeService.declineCall(MainActivity.this, callId);
        }

        @JavascriptInterface
        public boolean isNotificationAccessEnabled() {
            return WhatsAppBridgeService.isNotificationListenerEnabled(MainActivity.this);
        }

        @JavascriptInterface
        public void openNotificationAccessSettings() {
            mainHandler.post(() -> WhatsAppBridgeService.openNotificationAccessSettings(MainActivity.this));
        }

        // --- Raspberry Pi 4B Screen Rotation (0° / 180°), Instant Power-On & Safe Shutdown ---

        @JavascriptInterface
        public String getRpiDeviceConfigJson() {
            return buildRpiDeviceConfigJson();
        }

        @JavascriptInterface
        public boolean setRpiScreenRotation(int degrees) {
            final int normalized = (degrees == 180) ? 180 : 0;
            mainHandler.post(() -> applyActivityOrientationForDegrees(normalized));
            EmteriaBootProvisioner.setScreenRotationDeg(
                MainActivity.this,
                normalized,
                getDetectedSecondaryDisplayIds(),
                () -> mainHandler.post(MainActivity.this::dispatchRpiDeviceConfigEvent)
            );
            return true;
        }

        @JavascriptInterface
        public boolean reapplyInstantPowerOnConfig() {
            EmteriaBootProvisioner.ensureInstantAutoLaunchOnPowerOn(
                MainActivity.this,
                () -> mainHandler.post(MainActivity.this::dispatchRpiDeviceConfigEvent)
            );
            return true;
        }

        @JavascriptInterface
        public boolean shutdownRaspberryPiDevice() {
            EmteriaBootProvisioner.shutdownDevice(MainActivity.this, () -> mainHandler.post(() -> {
                try {
                    Intent shutdownIntent = new Intent("com.android.internal.intent.action.REQUEST_SHUTDOWN");
                    shutdownIntent.putExtra("android.intent.extra.KEY_CONFIRM", false);
                    shutdownIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(shutdownIntent);
                } catch (Exception ignored) {
                    // Non-root/non-system device fallback handled gracefully
                }
            }));
            return true;
        }
    }

    private void applyActivityOrientationForDegrees(int degrees) {
        try {
            int targetOrientation = (degrees == 180)
                ? ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE
                : ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
            setRequestedOrientation(targetOrientation);
        } catch (Exception ignored) {
            // Ignore if orientation lock unsupported
        }
    }

    private int[] getDetectedSecondaryDisplayIds() {
        if (displayManager == null) {
            return new int[0];
        }
        try {
            Display[] allDisplays = displayManager.getDisplays();
            if (allDisplays == null || allDisplays.length == 0) {
                return new int[0];
            }
            int count = 0;
            for (Display d : allDisplays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY) {
                    count++;
                }
            }
            int[] ids = new int[count];
            int idx = 0;
            for (Display d : allDisplays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY) {
                    ids[idx++] = d.getDisplayId();
                }
            }
            return ids;
        } catch (Exception ignored) {
            return new int[0];
        }
    }

    private String buildRpiDeviceConfigJson() {
        try {
            int rotDeg = EmteriaBootProvisioner.getSavedScreenRotationDeg(this);
            JSONObject obj = new JSONObject();
            obj.put("isRaspberryPiAndroid", true);
            obj.put("rotationDeg", rotDeg);
            obj.put("primaryLock", EmteriaBootProvisioner.getPrimaryUserRotationLock(rotDeg));
            obj.put("secondaryLock", EmteriaBootProvisioner.getSecondaryUserRotationLock(rotDeg));
            obj.put("autoLaunchOnPowerOn", true);
            obj.put("deviceModel", "Ishmin Cockpit");
            obj.put("androidVersion", Build.VERSION.RELEASE != null ? Build.VERSION.RELEASE : "16");
            return obj.toString();
        } catch (Exception e) {
            return "{\"isRaspberryPiAndroid\":true,\"rotationDeg\":0,\"primaryLock\":0,\"secondaryLock\":1,\"autoLaunchOnPowerOn\":true}";
        }
    }

    private void dispatchRpiDeviceConfigEvent() {
        dispatchRawJsonEvent("ishmin-rpi-device-config", buildRpiDeviceConfigJson());
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PhoneSyncManager.REQ_PHONEBOOK_PERMS && phoneSyncManager != null) {
            dispatchRawJsonEvent("ishmin-phonebook-update", phoneSyncManager.getPhoneBookSnapshotJson());
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(intent.getAction())) {
            scanConnectedUsbDevices();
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
        if (wirelessAaManager != null) {
            wirelessAaManager.disconnect();
        }
        if (connectivitySettingsManager != null) {
            connectivitySettingsManager.destroy();
        }
        WhatsAppBridgeService.setListener(null);
        if (whatsappTts != null) {
            try {
                whatsappTts.stop();
                whatsappTts.shutdown();
            } catch (Exception ignored) {
                // ignore
            }
            whatsappTts = null;
        }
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

    private UsbDevice findAttachedUsbPhone() {
        if (usbManager == null) return null;
        HashMap<String, UsbDevice> devices = usbManager.getDeviceList();
        if (devices == null) return null;
        for (UsbDevice device : devices.values()) {
            if (isPhoneUsbDevice(device)) {
                return device;
            }
        }
        return null;
    }

    /**
     * Passively tracks connected USB Laptop Admin bridges and detects USB smartphone availability.
     * IMPORTANT: Does NOT auto-connect Android Auto when a phone is plugged in — Android Auto ONLY
     * activates when the driver explicitly clicks the AA / CARPLAY card box!
     */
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
            boolean changed = !usbPhonePresent || !phoneName.equals(availableUsbPhoneName);
            usbPhonePresent = true;
            availableUsbPhoneName = phoneName;
            if (changed) {
                dispatchAvailablePhoneUpdate(true, phoneName);
            }
            if (userActivatedUsbAa && isAoaMode) {
                dispatchUsbEvent("PHONE_USB_AA", true, phoneName, "USB_AOA_ACTIVE");
            }
        } else {
            if (usbPhonePresent) {
                usbPhonePresent = false;
                availableUsbPhoneName = "";
                cachedPreAoaPhoneName = "";
                dispatchAvailablePhoneUpdate(false, "");
            }
            if (userActivatedUsbAa) {
                userActivatedUsbAa = false;
                dispatchUsbEvent("PHONE_USB_AA", false, "", "USB_DISCONNECTED");
            }
        }
    }

    private void requestUsbPermissionAndHandshake(UsbDevice device) {
        if (usbManager == null || device == null) {
            return;
        }
        try {
            if (!usbManager.hasPermission(device)) {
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
            // Keep UI active
        }
    }

    private void initiateAndroidAutoAoaHandshake(UsbDevice device) {
        if (usbManager == null || device == null || !userActivatedUsbAa) {
            return;
        }
        if (isAndroidOpenAccessoryMode(device)) {
            String label = resolveConnectedPhoneName(device, true);
            dispatchUsbEvent("PHONE_USB_AA", true, label, "USB_AOA_ACTIVE");
            return;
        }

        String preAoaLabel = resolveConnectedPhoneName(device, false);
        if (preAoaLabel != null && !preAoaLabel.isEmpty()) {
            cachedPreAoaPhoneName = preAoaLabel;
        }

        new Thread(() -> {
            UsbDeviceConnection conn = null;
            try {
                conn = usbManager.openDevice(device);
                if (conn == null) return;

                byte[] buffer = new byte[2];
                int len = conn.controlTransfer(0xC0, 51, 0, 0, buffer, buffer.length, 600);
                int aoaVersion = len >= 2 ? ((buffer[1] & 0xFF) << 8) | (buffer[0] & 0xFF) : 0;

                if (aoaVersion >= 1) {
                    sendAoaString(conn, 0, "Android");
                    sendAoaString(conn, 1, "Android Auto");
                    sendAoaString(conn, 2, "Android Auto");
                    sendAoaString(conn, 3, "2.0.1");
                    sendAoaString(conn, 4, "https://play.google.com/store/apps/details?id=com.google.android.projection.gearhead");
                    sendAoaString(conn, 5, "ISHMIN-EV-001");

                    int startRes = conn.controlTransfer(0x40, 53, 0, 0, null, 0, 600);
                    String label = resolveConnectedPhoneName(device, false);
                    dispatchUsbEvent(
                        "PHONE_USB_AA",
                        true,
                        label,
                        startRes >= 0 ? ("USB_AOA_V" + aoaVersion) : "USB_AOA"
                    );
                    mainHandler.postDelayed(this::scanConnectedUsbDevices, 1500);
                }
            } catch (Exception ignored) {
                // ignore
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
        if (device == null) return false;
        int vid = device.getVendorId();
        int pid = device.getProductId();
        return vid == AOA_VID_GOOGLE && pid >= AOA_PID_MIN && pid <= AOA_PID_MAX;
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

    private boolean isLaptopAdminBridge(UsbDevice device) {
        if (device == null) return false;
        int vid = device.getVendorId();
        return vid == 0x0403 || vid == 0x10C4 || vid == 0x1A86 || vid == 0x067B;
    }

    private boolean isPhoneUsbDevice(UsbDevice device) {
        if (device == null) return false;
        int devClass = device.getDeviceClass();
        if (devClass == UsbConstants.USB_CLASS_HUB
            || devClass == UsbConstants.USB_CLASS_HID
            || devClass == UsbConstants.USB_CLASS_MASS_STORAGE
            || devClass == UsbConstants.USB_CLASS_AUDIO) {
            return false;
        }

        int vid = device.getVendorId();
        if (isAndroidOpenAccessoryMode(device)
            || vid == 0x18D1 || vid == 0x04E8 || vid == 0x2A70 || vid == 0x2717
            || vid == 0x22D9 || vid == 0x2D95 || vid == 0x22B8 || vid == 0x0FCE
            || vid == 0x12D1 || vid == 0x2970 || vid == 0x0B05 || vid == 0x1004
            || vid == 0x0BB4 || vid == 0x17EF || vid == 0x2E04 || vid == 0x05C6
            || vid == 0x0E8D || vid == 0x1782 || vid == 0x19D2 || vid == 0x05AC) {
            return true;
        }

        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface intf = device.getInterface(i);
            int cls = intf.getInterfaceClass();
            int sub = intf.getInterfaceSubclass();
            int proto = intf.getInterfaceProtocol();
            if (cls == UsbConstants.USB_CLASS_STILL_IMAGE) return true;
            if (cls == UsbConstants.USB_CLASS_VENDOR_SPEC && sub == 0x42 && proto == 0x01) return true;
            if (cls == UsbConstants.USB_CLASS_VENDOR_SPEC && sub == 0xFF && proto == 0x00) return true;
        }
        return false;
    }

    private String resolveConnectedPhoneName(UsbDevice device, boolean isAoaMode) {
        String btName = getConnectedBluetoothPhoneName();
        if (btName != null && !btName.isEmpty()) {
            if (!isAoaMode) cachedPreAoaPhoneName = btName;
            return btName;
        }
        String usbLabel = buildMeaningfulUsbPhoneLabel(device);
        if (usbLabel != null && !usbLabel.isEmpty()) {
            if (!isAoaMode) cachedPreAoaPhoneName = usbLabel;
            return usbLabel;
        }
        if (cachedPreAoaPhoneName != null && !cachedPreAoaPhoneName.isEmpty()) {
            return cachedPreAoaPhoneName;
        }
        String vendorBrand = getUsbVendorBrand(device != null ? device.getVendorId() : 0);
        return !vendorBrand.isEmpty() ? (vendorBrand + " Phone") : "Android Phone";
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
            if (btManager == null) return "";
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
                    // ignore
                }
            }
            BluetoothAdapter adapter = btManager.getAdapter();
            if (adapter != null && adapter.isEnabled()) {
                Set<BluetoothDevice> bonded = adapter.getBondedDevices();
                if (bonded != null) {
                    for (BluetoothDevice dev : bonded) {
                        if (dev != null
                            && dev.getBluetoothClass() != null
                            && dev.getBluetoothClass().getMajorDeviceClass() == BluetoothClass.Device.Major.PHONE
                            && dev.getName() != null && !dev.getName().trim().isEmpty()) {
                            return dev.getName().trim();
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "";
    }

    private String buildMeaningfulUsbPhoneLabel(UsbDevice device) {
        if (device == null) return "";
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
        if (mfgUseful) return manufacturer + " Phone";
        if (!vendorBrand.isEmpty() && !isAndroidOpenAccessoryMode(device)) return vendorBrand + " Phone";
        return "";
    }

    private boolean isGenericUsbName(String raw) {
        String lower = raw.trim().toLowerCase();
        return lower.isEmpty() || lower.equals("android") || lower.equals("android accessory")
            || lower.equals("android auto") || lower.equals("usb device") || lower.equals("smartphone")
            || lower.equals("mtp") || lower.equals("adb interface") || lower.equals("google") || lower.equals("qualcomm");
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

    private void dispatchJsEvent(String eventName, JSONObject payload) {
        dispatchRawJsonEvent(eventName, payload != null ? payload.toString() : "{}");
    }

    private void dispatchRawJsonEvent(String eventName, String jsonStr) {
        mainHandler.post(() -> {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            try {
                String safeJson = (jsonStr != null && !jsonStr.trim().isEmpty()) ? jsonStr : "{}";
                String js = "window.dispatchEvent(new CustomEvent('" + eventName + "', { detail: "
                    + safeJson + " }));";
                getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // ignore
            }
        });
    }

    private void dispatchUsbEvent(String type, boolean connected, String deviceName, String protocol) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("type", type);
            payload.put("connected", connected);
            payload.put("deviceName", deviceName != null ? deviceName : "");
            payload.put("protocol", protocol != null ? protocol : "WIRELESS");
            dispatchJsEvent("ishmin-usb-event", payload);
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void dispatchAvailablePhoneUpdate(boolean available, String usbPhoneName) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("usbAvailable", available);
            payload.put("usbPhoneName", usbPhoneName != null ? usbPhoneName : "");
            dispatchJsEvent("ishmin-available-devices", payload);
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void dispatchPhoneSessionDetail(
        boolean connected,
        String stage,
        String phoneName,
        String phoneMac,
        String transport,
        String detail
    ) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("connected", connected);
            payload.put("stage", stage);
            payload.put("phoneName", phoneName != null ? phoneName : "");
            payload.put("phoneMac", phoneMac != null ? phoneMac : "");
            payload.put("transport", transport != null ? transport : "");
            payload.put("detail", detail != null ? detail : "");
            dispatchJsEvent("ishmin-aa-session", payload);
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void dispatchPhoneCallEvent(String callState, String phoneNumber, String phoneName) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("callState", callState != null ? callState : "IDLE");
            payload.put("phoneNumber", phoneNumber != null ? phoneNumber : "");
            payload.put("phoneName", phoneName != null ? phoneName : "");
            dispatchJsEvent("ishmin-call-event", payload);
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void dispatchDisplayStatusEvent() {
        try {
            JSONObject payload = new JSONObject();
            payload.put("hasSecondaryDisplay", hasSecondaryDisplay);
            payload.put("clusterReady", isSecondaryClusterReady);
            dispatchJsEvent("ishmin-display-event", payload);
        } catch (Exception ignored) {
            // ignore
        }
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

    private Display findSecondaryClusterDisplay() {
        if (displayManager == null) return null;
        Display[] presentationDisplays =
            displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (presentationDisplays != null && presentationDisplays.length > 0) {
            for (Display d : presentationDisplays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY) return d;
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
        if (displayManager == null || isFinishing() || isDestroyed()) return;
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
        EmteriaBootProvisioner.syncDualDisplayRotationNow(
            this,
            new int[] { targetDisplay.getDisplayId() },
            null
        );
        try {
            clusterPresentation = new ClusterPresentation(
                this,
                targetDisplay,
                getBridge(),
                () -> {
                    isSecondaryClusterReady = true;
                    if (lastClusterSyncPayload != null && clusterPresentation != null) {
                        clusterPresentation.applyClusterSync(lastClusterSyncPayload);
                    }
                    if (lastClusterBatteryPayload != null && clusterPresentation != null) {
                        clusterPresentation.applyBatterySync(lastClusterBatteryPayload);
                    }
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
                // ignore
            }
            clusterPresentation = null;
        }
    }
}
