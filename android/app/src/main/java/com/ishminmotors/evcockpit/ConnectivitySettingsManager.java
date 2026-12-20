package com.ishminmotors.evcockpit;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.wifi.ScanResult;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.net.wifi.WifiNetworkSpecifier;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Native Wi-Fi & Bluetooth Connectivity Manager for Ishmin Motors EV Cockpit (Raspberry Pi 4B / emteria.OS).
 * Security Policy:
 *  - Wi-Fi: Strictly requires WPA2 / WPA3 passphrase (>= 8 chars). Unsecured OPEN networks are blocked.
 *  - Bluetooth: Adapter stays non-discoverable by default; every pairing request requires explicit
 *    6-digit passkey confirmation or PIN entry by the driver (zero silent "Just Works" auto-accept).
 */
public class ConnectivitySettingsManager {

    public interface ConnectivityListener {
        void onWifiStateUpdated(String wifiStateJson);
        void onBluetoothStateUpdated(String btStateJson);
        void onBluetoothPairingRequest(String pairingJson);
        void onConnectivityStatus(String channel, boolean ok, String message);
    }

    private final Context context;
    private final ConnectivityListener listener;
    private final WifiManager wifiManager;
    private final ConnectivityManager connectivityManager;
    private final BluetoothManager bluetoothManager;
    private final BluetoothAdapter bluetoothAdapter;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newCachedThreadPool();

    private final Map<String, JSONObject> discoveredBtDevices = new ConcurrentHashMap<>();
    private volatile boolean btScanning = false;
    private volatile boolean receiversRegistered = false;

    private volatile BluetoothDevice pendingPairingDevice = null;
    private volatile int pendingPairingVariant = -1;
    private volatile int pendingPairingPasskey = -1;

    private ConnectivityManager.NetworkCallback activeWifiNetworkCallback = null;

    private final BroadcastReceiver connectivityReceiver = new BroadcastReceiver() {
        @SuppressLint("MissingPermission")
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (intent == null || intent.getAction() == null) return;
            String action = intent.getAction();

            if (WifiManager.SCAN_RESULTS_AVAILABLE_ACTION.equals(action)
                || WifiManager.WIFI_STATE_CHANGED_ACTION.equals(action)
                || WifiManager.NETWORK_STATE_CHANGED_ACTION.equals(action)) {
                notifyWifiUpdated();
            } else if (BluetoothAdapter.ACTION_STATE_CHANGED.equals(action)
                || BluetoothAdapter.ACTION_DISCOVERY_STARTED.equals(action)
                || BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(action)) {
                if (BluetoothAdapter.ACTION_DISCOVERY_STARTED.equals(action)) {
                    btScanning = true;
                } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(action)) {
                    btScanning = false;
                }
                notifyBluetoothUpdated();
            } else if (BluetoothDevice.ACTION_FOUND.equals(action)) {
                BluetoothDevice device = getBtDeviceFromIntent(intent);
                if (device != null && device.getAddress() != null) {
                    int rssi = intent.getShortExtra(BluetoothDevice.EXTRA_RSSI, (short) -70);
                    recordDiscoveredBtDevice(device, rssi);
                    notifyBluetoothUpdated();
                }
            } else if (BluetoothDevice.ACTION_BOND_STATE_CHANGED.equals(action)) {
                BluetoothDevice device = getBtDeviceFromIntent(intent);
                int bondState = intent.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.BOND_NONE);
                if (device != null) {
                    String devName = safeDeviceName(device);
                    if (bondState == BluetoothDevice.BOND_BONDED) {
                        clearPendingPairing();
                        notifyStatus("bluetooth", true, "Paired securely with " + devName);
                    } else if (bondState == BluetoothDevice.BOND_NONE && pendingPairingDevice != null
                        && device.getAddress().equals(pendingPairingDevice.getAddress())) {
                        clearPendingPairing();
                        notifyStatus("bluetooth", false, "Pairing cancelled or rejected for " + devName);
                    }
                }
                notifyBluetoothUpdated();
            } else if (BluetoothDevice.ACTION_PAIRING_REQUEST.equals(action)) {
                handleIncomingPairingRequest(intent);
            }
        }
    };

    public ConnectivitySettingsManager(Context context, ConnectivityListener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        this.wifiManager = (WifiManager) this.context.getSystemService(Context.WIFI_SERVICE);
        this.connectivityManager = (ConnectivityManager) this.context.getSystemService(Context.CONNECTIVITY_SERVICE);
        this.bluetoothManager = (BluetoothManager) this.context.getSystemService(Context.BLUETOOTH_SERVICE);
        this.bluetoothAdapter = this.bluetoothManager != null ? this.bluetoothManager.getAdapter() : null;
        registerReceivers();
    }

    private void registerReceivers() {
        if (receiversRegistered) return;
        try {
            IntentFilter filter = new IntentFilter();
            filter.addAction(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION);
            filter.addAction(WifiManager.WIFI_STATE_CHANGED_ACTION);
            filter.addAction(WifiManager.NETWORK_STATE_CHANGED_ACTION);
            filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
            filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_STARTED);
            filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
            filter.addAction(BluetoothDevice.ACTION_FOUND);
            filter.addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED);
            filter.addAction(BluetoothDevice.ACTION_PAIRING_REQUEST);
            ContextCompat.registerReceiver(context, connectivityReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
            receiversRegistered = true;
        } catch (Exception ignored) {
            // Keep UI alive even if a broadcast registration is restricted
        }
    }

    public void destroy() {
        try {
            if (receiversRegistered) {
                context.unregisterReceiver(connectivityReceiver);
                receiversRegistered = false;
            }
        } catch (Exception ignored) {
            // ignore
        }
        releaseWifiNetworkCallback();
        executor.shutdownNow();
    }

    // =========================================================================
    // WI-FI CONTROLS (STRICT PASSWORD-ONLY WPA2/WPA3 SECURITY)
    // =========================================================================

    @SuppressLint("MissingPermission")
    public String getWifiSnapshotJson() {
        JSONObject root = new JSONObject();
        try {
            boolean enabled = wifiManager != null && wifiManager.isWifiEnabled();
            root.put("enabled", enabled);

            String connectedSsid = "";
            String ipAddress = "";
            if (enabled && wifiManager != null) {
                try {
                    WifiInfo info = wifiManager.getConnectionInfo();
                    if (info != null && info.getSSID() != null) {
                        String raw = info.getSSID().replace("\"", "").trim();
                        if (!raw.isEmpty() && !"<unknown ssid>".equalsIgnoreCase(raw)) {
                            connectedSsid = raw;
                        }
                        int ip = info.getIpAddress();
                        if (ip != 0) {
                            ipAddress = String.format(
                                Locale.US,
                                "%d.%d.%d.%d",
                                (ip & 0xff),
                                (ip >> 8 & 0xff),
                                (ip >> 16 & 0xff),
                                (ip >> 24 & 0xff)
                            );
                        }
                    }
                } catch (Exception ignored) {
                    // ignore
                }
            }
            root.put("connectedSsid", connectedSsid);
            root.put("ipAddress", ipAddress);

            JSONArray networksArr = new JSONArray();
            if (enabled && wifiManager != null && hasLocationOrWifiScanPermission()) {
                try {
                    List<ScanResult> results = wifiManager.getScanResults();
                    Map<String, ScanResult> bestBySsid = new LinkedHashMap<>();
                    if (results != null) {
                        for (ScanResult sr : results) {
                            if (sr == null || sr.SSID == null) continue;
                            String ssid = sr.SSID.trim();
                            if (ssid.isEmpty()) continue;
                            ScanResult existing = bestBySsid.get(ssid);
                            if (existing == null || sr.level > existing.level) {
                                bestBySsid.put(ssid, sr);
                            }
                        }
                    }
                    for (ScanResult sr : bestBySsid.values()) {
                        String ssid = sr.SSID.trim();
                        JSONObject item = new JSONObject();
                        item.put("ssid", ssid);
                        item.put("bssid", sr.BSSID != null ? sr.BSSID : "");
                        item.put("signalStrengthDbm", sr.level);
                        item.put("frequency", sr.frequency >= 4900 ? "5GHz" : "2.4GHz");
                        item.put("security", parseWifiSecurity(sr.capabilities));
                        item.put("isConnected", !connectedSsid.isEmpty() && ssid.equals(connectedSsid));
                        item.put("isKnown", !connectedSsid.isEmpty() && ssid.equals(connectedSsid));
                        networksArr.put(item);
                    }
                } catch (Exception ignored) {
                    // ignore
                }
            }
            root.put("networks", networksArr);
        } catch (Exception ignored) {
            // ignore
        }
        return root.toString();
    }

    @SuppressWarnings("deprecation")
    public void setWifiEnabled(boolean enabled) {
        executor.execute(() -> {
            boolean applied = false;
            try {
                if (wifiManager != null) {
                    applied = wifiManager.setWifiEnabled(enabled);
                }
            } catch (Exception ignored) {
                // Restricted on Android 10+; fallback to rooted emteria.OS shell command
            }
            if (!applied) {
                runRootCmd(new String[] {
                    "su", "-c", "cmd wifi set-wifi-enabled " + (enabled ? "enabled" : "disabled")
                });
            }
            mainHandler.postDelayed(this::notifyWifiUpdated, 650);
            mainHandler.postDelayed(this::notifyWifiUpdated, 1800);
        });
    }

    @SuppressWarnings("deprecation")
    public void scanWifiNetworks() {
        executor.execute(() -> {
            if (wifiManager != null && wifiManager.isWifiEnabled()) {
                try {
                    wifiManager.startScan();
                } catch (Exception ignored) {
                    // ignore throttled scan
                }
            }
            mainHandler.postDelayed(this::notifyWifiUpdated, 700);
        });
    }

    public void connectWifiSecure(String rawSsid, String password, String security) {
        String ssid = rawSsid != null ? rawSsid.trim() : "";
        String sec = security != null ? security.trim().toUpperCase(Locale.US) : "WPA2";

        // Strict security enforcement: block passwordless OPEN networks and weak/empty passphrases
        if (ssid.isEmpty()) {
            notifyStatus("wifi", false, "Invalid Wi-Fi network name.");
            return;
        }
        if ("OPEN".equals(sec)) {
            notifyStatus("wifi", false, "Unsecured OPEN networks are blocked. Password-protected WPA2/WPA3 required.");
            return;
        }
        if (password == null || password.length() < 8 || password.length() > 63) {
            notifyStatus("wifi", false, "WPA2/WPA3 password must be between 8 and 63 characters.");
            return;
        }

        executor.execute(() -> {
            // 1. Try rooted emteria.OS persistent system Wi-Fi connect (safe single-quoted args)
            String modeArg = "WPA3".equals(sec) ? "wpa3" : "wpa2";
            boolean rootOk = runRootCmd(new String[] {
                "su",
                "-c",
                "cmd wifi connect-network " + shellQuote(ssid) + " " + modeArg + " " + shellQuote(password)
            });

            // 2. Also bind via Android WifiNetworkSpecifier on API 29+ if root command wasn't available
            if (!rootOk && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && connectivityManager != null) {
                try {
                    WifiNetworkSpecifier.Builder specBuilder = new WifiNetworkSpecifier.Builder()
                        .setSsid(ssid);
                    if ("WPA3".equals(sec)) {
                        specBuilder.setWpa3Passphrase(password);
                    } else {
                        specBuilder.setWpa2Passphrase(password);
                    }
                    NetworkRequest req = new NetworkRequest.Builder()
                        .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                        .setNetworkSpecifier(specBuilder.build())
                        .build();

                    releaseWifiNetworkCallback();
                    activeWifiNetworkCallback = new ConnectivityManager.NetworkCallback() {
                        @Override
                        public void onAvailable(@NonNull Network network) {
                            connectivityManager.bindProcessToNetwork(network);
                            notifyStatus("wifi", true, "Connected securely to " + ssid);
                            notifyWifiUpdated();
                        }

                        @Override
                        public void onUnavailable() {
                            notifyStatus("wifi", false, "Authentication failed for " + ssid + ". Check password.");
                            notifyWifiUpdated();
                        }
                    };
                    connectivityManager.requestNetwork(req, activeWifiNetworkCallback);
                } catch (Exception e) {
                    notifyStatus("wifi", false, "Unable to initiate secure Wi-Fi connection.");
                }
            } else if (rootOk) {
                notifyStatus("wifi", true, "Connecting securely to " + ssid + "...");
                mainHandler.postDelayed(this::notifyWifiUpdated, 1600);
                mainHandler.postDelayed(this::notifyWifiUpdated, 3500);
            } else {
                notifyStatus("wifi", false, "Secure Wi-Fi connection requires WPA2/WPA3 credentials.");
            }
        });
    }

    public void disconnectWifi() {
        executor.execute(() -> {
            releaseWifiNetworkCallback();
            runRootCmd(new String[] { "su", "-c", "cmd wifi disconnect" });
            mainHandler.postDelayed(this::notifyWifiUpdated, 500);
        });
    }

    private void releaseWifiNetworkCallback() {
        if (connectivityManager != null && activeWifiNetworkCallback != null) {
            try {
                connectivityManager.bindProcessToNetwork(null);
                connectivityManager.unregisterNetworkCallback(activeWifiNetworkCallback);
            } catch (Exception ignored) {
                // ignore
            }
            activeWifiNetworkCallback = null;
        }
    }

    private String parseWifiSecurity(String capabilities) {
        if (capabilities == null) return "OPEN";
        String upper = capabilities.toUpperCase(Locale.US);
        if (upper.contains("SAE") || upper.contains("WPA3")) return "WPA3";
        if (upper.contains("WPA2") || upper.contains("RSN") || upper.contains("WPA") || upper.contains("WEP")) {
            return "WPA2";
        }
        return "OPEN";
    }

    // =========================================================================
    // BLUETOOTH CONTROLS (STRICT 6-DIGIT PASSKEY / PIN PAIRING LOCK)
    // =========================================================================

    @SuppressLint("MissingPermission")
    public String getBluetoothSnapshotJson() {
        JSONObject root = new JSONObject();
        try {
            boolean enabled = bluetoothAdapter != null && bluetoothAdapter.isEnabled();
            root.put("enabled", enabled);
            root.put("scanning", btScanning);
            root.put("strictPairingRequired", true);

            JSONArray devicesArr = new JSONArray();
            if (enabled && bluetoothAdapter != null && hasBluetoothConnectPermission()) {
                Map<String, JSONObject> merged = new LinkedHashMap<>();

                // Track actively connected profiles (Headset / A2DP)
                List<String> connectedMacs = new ArrayList<>();
                if (bluetoothManager != null) {
                    int[] profiles = new int[] { BluetoothProfile.HEADSET, BluetoothProfile.A2DP };
                    for (int p : profiles) {
                        try {
                            List<BluetoothDevice> list = bluetoothManager.getConnectedDevices(p);
                            if (list != null) {
                                for (BluetoothDevice d : list) {
                                    if (d != null && d.getAddress() != null) {
                                        connectedMacs.add(d.getAddress());
                                    }
                                }
                            }
                        } catch (Exception ignored) {
                            // ignore
                        }
                    }
                }

                // 1. Paired / bonded devices
                Set<BluetoothDevice> bonded = bluetoothAdapter.getBondedDevices();
                if (bonded != null) {
                    for (BluetoothDevice d : bonded) {
                        if (d == null || d.getAddress() == null) continue;
                        JSONObject obj = new JSONObject();
                        obj.put("name", safeDeviceName(d));
                        obj.put("mac", d.getAddress());
                        obj.put("rssi", -45);
                        obj.put("deviceType", classifyBtDevice(d));
                        obj.put("paired", true);
                        obj.put("connected", connectedMacs.contains(d.getAddress()));
                        merged.put(d.getAddress(), obj);
                    }
                }

                // 2. Discovered nearby devices (unpaired)
                for (Map.Entry<String, JSONObject> entry : discoveredBtDevices.entrySet()) {
                    if (!merged.containsKey(entry.getKey())) {
                        merged.put(entry.getKey(), entry.getValue());
                    }
                }

                for (JSONObject obj : merged.values()) {
                    devicesArr.put(obj);
                }
            }
            root.put("devices", devicesArr);
        } catch (Exception ignored) {
            // ignore
        }
        return root.toString();
    }

    @SuppressLint("MissingPermission")
    @SuppressWarnings("deprecation")
    public void setBluetoothEnabled(boolean enabled) {
        executor.execute(() -> {
            if (!enabled) {
                btScanning = false;
                discoveredBtDevices.clear();
                clearPendingPairing();
            }
            boolean applied = false;
            try {
                if (bluetoothAdapter != null && hasBluetoothConnectPermission()) {
                    applied = enabled ? bluetoothAdapter.enable() : bluetoothAdapter.disable();
                }
            } catch (Exception ignored) {
                // Restricted on Android 13+; fallback to emteria.OS root command
            }
            if (!applied) {
                runRootCmd(new String[] {
                    "su", "-c", "cmd bluetooth_manager " + (enabled ? "enable" : "disable")
                });
            }
            mainHandler.postDelayed(this::notifyBluetoothUpdated, 700);
            mainHandler.postDelayed(this::notifyBluetoothUpdated, 1800);
        });
    }

    @SuppressLint("MissingPermission")
    public void scanBluetoothDevices() {
        executor.execute(() -> {
            if (bluetoothAdapter == null || !bluetoothAdapter.isEnabled()) {
                notifyStatus("bluetooth", false, "Turn Bluetooth ON to scan nearby devices.");
                return;
            }
            if (!hasBluetoothScanPermission()) {
                notifyStatus("bluetooth", false, "Bluetooth scan permission required.");
                return;
            }
            try {
                discoveredBtDevices.clear();
                if (bluetoothAdapter.isDiscovering()) {
                    bluetoothAdapter.cancelDiscovery();
                }
                btScanning = bluetoothAdapter.startDiscovery();
                notifyBluetoothUpdated();
            } catch (Exception e) {
                btScanning = false;
                notifyStatus("bluetooth", false, "Bluetooth discovery unavailable.");
            }
        });
    }

    @SuppressLint("MissingPermission")
    public void startBluetoothPairing(String mac) {
        if (bluetoothAdapter == null || !bluetoothAdapter.isEnabled() || mac == null || mac.trim().isEmpty()) {
            notifyStatus("bluetooth", false, "Bluetooth must be ON to pair a device.");
            return;
        }
        if (!hasBluetoothConnectPermission()) {
            notifyStatus("bluetooth", false, "Bluetooth connect permission required.");
            return;
        }
        executor.execute(() -> {
            try {
                if (bluetoothAdapter.isDiscovering()) {
                    bluetoothAdapter.cancelDiscovery();
                }
                BluetoothDevice device = bluetoothAdapter.getRemoteDevice(mac.trim().toUpperCase(Locale.US));
                if (device.getBondState() == BluetoothDevice.BOND_BONDED) {
                    notifyStatus("bluetooth", true, safeDeviceName(device) + " is already securely paired.");
                    notifyBluetoothUpdated();
                    return;
                }
                boolean started = device.createBond();
                if (started) {
                    notifyStatus("bluetooth", true, "Initiated secure pairing with " + safeDeviceName(device) + "...");
                } else {
                    notifyStatus("bluetooth", false, "Could not start pairing with " + safeDeviceName(device));
                }
            } catch (Exception e) {
                notifyStatus("bluetooth", false, "Invalid Bluetooth address or pairing failed.");
            }
        });
    }

    @SuppressLint("MissingPermission")
    public void confirmBluetoothPairing(String mac, boolean approved, String enteredCode) {
        executor.execute(() -> {
            BluetoothDevice device = pendingPairingDevice;
            if (device == null || mac == null || !device.getAddress().equalsIgnoreCase(mac.trim())) {
                notifyStatus("bluetooth", false, "No active pairing request for this device.");
                return;
            }
            String devName = safeDeviceName(device);
            try {
                if (!approved) {
                    invokeHiddenBondMethod(device, "cancelBondProcess");
                    clearPendingPairing();
                    notifyStatus("bluetooth", false, "Rejected pairing request from " + devName);
                    notifyBluetoothUpdated();
                    return;
                }

                String cleanCode = enteredCode != null ? enteredCode.trim() : "";
                if (pendingPairingVariant == BluetoothDevice.PAIRING_VARIANT_PASSKEY_CONFIRMATION) {
                    String expected = String.format(Locale.US, "%06d", pendingPairingPasskey);
                    if (!expected.equals(cleanCode)) {
                        notifyStatus("bluetooth", false, "Passkey mismatch. Pairing blocked for security.");
                        return;
                    }
                    device.setPairingConfirmation(true);
                    notifyStatus("bluetooth", true, "Passkey verified for " + devName);
                } else if (pendingPairingVariant == BluetoothDevice.PAIRING_VARIANT_PIN) {
                    if (cleanCode.length() < 4 || cleanCode.length() > 16) {
                        notifyStatus("bluetooth", false, "Enter a valid 4–16 character pairing PIN.");
                        return;
                    }
                    device.setPin(cleanCode.getBytes(StandardCharsets.UTF_8));
                    notifyStatus("bluetooth", true, "Pairing PIN submitted for " + devName);
                } else {
                    // Reject unknown / unauthenticated Just Works variants without explicit confirmation
                    if (cleanCode.length() < 4) {
                        notifyStatus("bluetooth", false, "Pairing code required to authorize connection.");
                        return;
                    }
                    device.setPairingConfirmation(true);
                }
                clearPendingPairing();
                notifyBluetoothUpdated();
            } catch (Exception e) {
                notifyStatus("bluetooth", false, "Failed to verify pairing for " + devName);
            }
        });
    }

    @SuppressLint("MissingPermission")
    public void unpairBluetoothDevice(String mac) {
        if (bluetoothAdapter == null || mac == null || mac.trim().isEmpty()) return;
        executor.execute(() -> {
            try {
                BluetoothDevice device = bluetoothAdapter.getRemoteDevice(mac.trim().toUpperCase(Locale.US));
                invokeHiddenBondMethod(device, "removeBond");
                discoveredBtDevices.remove(device.getAddress());
                notifyStatus("bluetooth", true, "Unpaired " + safeDeviceName(device));
                mainHandler.postDelayed(this::notifyBluetoothUpdated, 500);
            } catch (Exception e) {
                notifyStatus("bluetooth", false, "Unable to unpair device.");
            }
        });
    }

    @SuppressLint("MissingPermission")
    private void handleIncomingPairingRequest(Intent intent) {
        BluetoothDevice device = getBtDeviceFromIntent(intent);
        if (device == null) return;

        int variant = intent.getIntExtra(BluetoothDevice.EXTRA_PAIRING_VARIANT, -1);
        int passkey = intent.getIntExtra(BluetoothDevice.EXTRA_PAIRING_KEY, -1);

        pendingPairingDevice = device;
        pendingPairingVariant = variant;
        pendingPairingPasskey = passkey;

        try {
            JSONObject req = new JSONObject();
            req.put("mac", device.getAddress());
            req.put("name", safeDeviceName(device));
            req.put("variant", variant == BluetoothDevice.PAIRING_VARIANT_PIN ? "PIN_ENTRY" : "PASSKEY_CONFIRM");
            req.put("passkey", passkey >= 0 ? String.format(Locale.US, "%06d", passkey) : "");
            if (listener != null) {
                listener.onBluetoothPairingRequest(req.toString());
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void clearPendingPairing() {
        pendingPairingDevice = null;
        pendingPairingVariant = -1;
        pendingPairingPasskey = -1;
    }

    @SuppressLint("MissingPermission")
    private void recordDiscoveredBtDevice(BluetoothDevice device, int rssi) {
        try {
            String name = safeDeviceName(device);
            JSONObject obj = new JSONObject();
            obj.put("name", name);
            obj.put("mac", device.getAddress());
            obj.put("rssi", rssi);
            obj.put("deviceType", classifyBtDevice(device));
            obj.put("paired", device.getBondState() == BluetoothDevice.BOND_BONDED);
            obj.put("connected", false);
            discoveredBtDevices.put(device.getAddress(), obj);
        } catch (Exception ignored) {
            // ignore
        }
    }

    @SuppressLint("MissingPermission")
    private String safeDeviceName(BluetoothDevice device) {
        try {
            String name = device.getName();
            if (name != null && !name.trim().isEmpty()) {
                return name.trim();
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "Bluetooth Device (" + device.getAddress() + ")";
    }

    @SuppressLint("MissingPermission")
    private String classifyBtDevice(BluetoothDevice device) {
        try {
            BluetoothClass btClass = device.getBluetoothClass();
            if (btClass != null) {
                int major = btClass.getMajorDeviceClass();
                if (major == BluetoothClass.Device.Major.PHONE) return "PHONE";
                if (major == BluetoothClass.Device.Major.AUDIO_VIDEO) return "AUDIO";
                if (major == BluetoothClass.Device.Major.COMPUTER) return "LAPTOP";
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "DEVICE";
    }

    @SuppressWarnings("deprecation")
    private BluetoothDevice getBtDeviceFromIntent(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice.class);
        }
        return intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
    }

    private void invokeHiddenBondMethod(BluetoothDevice device, String methodName) {
        try {
            Method m = device.getClass().getMethod(methodName);
            m.invoke(device);
        } catch (Exception ignored) {
            // ignore if OEM restricts hidden method
        }
    }

    private boolean hasLocationOrWifiScanPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.NEARBY_WIFI_DEVICES)
                == PackageManager.PERMISSION_GRANTED) {
                return true;
            }
        }
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasBluetoothConnectPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_CONNECT)
                == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private boolean hasBluetoothScanPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_SCAN)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private String shellQuote(String value) {
        return "'" + value.replace("'", "'\"'\"'") + "'";
    }

    private boolean runRootCmd(String[] cmd) {
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            int exit = p.waitFor();
            return exit == 0;
        } catch (Exception e) {
            return false;
        }
    }

    private void notifyWifiUpdated() {
        if (listener != null) {
            listener.onWifiStateUpdated(getWifiSnapshotJson());
        }
    }

    private void notifyBluetoothUpdated() {
        if (listener != null) {
            listener.onBluetoothStateUpdated(getBluetoothSnapshotJson());
        }
    }

    private void notifyStatus(String channel, boolean ok, String message) {
        if (listener != null) {
            listener.onConnectivityStatus(channel, ok, message);
        }
    }
}
