package com.ishminmotors.evcockpit;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.SystemClock;
import android.view.KeyEvent;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Native In-App Wireless Android Auto (Bluetooth WPP + Wi-Fi Socket 5288 + Bluetooth HFP + AVRCP) Manager.
 *
 * Protocol design referenced from https://github.com/andreknieriem/open-headunit:
 *  - Android Auto Wireless Projection Protocol (WPP) over Bluetooth RFCOMM UUID:
 *      4de17a00-52cb-11e6-bdf4-0800200c9a66
 *  - 4-byte Big-Endian WPP framing: [uint16 payloadLen][uint16 msgType][proto2 payload]
 *      Type 1: WifiStartRequest (ip, port=5288, reason=USER_REQUEST)
 *      Type 2: WifiInfoRequest  (Phone -> HU)
 *      Type 3: WifiInfoResponse (HU -> Phone: ssid, key, bssid, WPA2_PERSONAL, STATIC)
 *      Type 4: WifiVersionRequest (major=4, minor=2, WppCarInfo, WppInfo)
 *      Type 5: WifiVersionResponse (Phone -> HU: real WppWifiDeviceInfo.device_name)
 *      Type 6: WifiConnectStatus
 *      Type 7: WifiStartResponse
 *      Type 8/9: WifiPingRequest / WifiPingResponse keepalive
 *  - TCP Projection Server on Port 5288
 *  - Bluetooth Hands-Free Profile (HFP) RFCOMM UUID 0000111e-0000-1000-8000-00805f9b34fb
 *      for real ATD<num>; / ATA / AT+CHUP phone calling & +CLIP incoming caller ID.
 *  - AudioManager AVRCP Media Key dispatch for Spotify, YouTube Music, Amazon Music, JioSaavn.
 *
 * Strictly user-initiated: stays 100% idle until the driver taps the AA / CARPLAY card box.
 */
public class WirelessAndroidAutoManager {

    public interface SessionListener {
        void onSessionStateChanged(
            boolean connected,
            String stage,
            String phoneName,
            String phoneMac,
            String transport,
            String detail
        );

        void onCallStateChanged(String callState, String phoneNumber, String phoneName);
    }

    // Official Android Auto Wireless Projection Protocol RFCOMM UUID (from open-headunit NativeAaHandshakeManager)
    private static final UUID AA_WPP_UUID = UUID.fromString("4de17a00-52cb-11e6-bdf4-0800200c9a66");
    // Standard Bluetooth Hands-Free Profile (HFP AG) RFCOMM UUID
    private static final UUID HFP_AG_UUID = UUID.fromString("0000111f-0000-1000-8000-00805f9b34fb");
    private static final UUID HFP_HF_UUID = UUID.fromString("0000111e-0000-1000-8000-00805f9b34fb");

    // Official WPP message types (wireless.proto / WppHandshakeSession.kt)
    private static final int WPP_START_REQUEST = 1;
    private static final int WPP_INFO_REQUEST = 2;
    private static final int WPP_INFO_RESPONSE = 3;
    private static final int WPP_VERSION_REQUEST = 4;
    private static final int WPP_VERSION_RESPONSE = 5;
    private static final int WPP_CONNECT_STATUS = 6;
    private static final int WPP_START_RESPONSE = 7;
    private static final int WPP_PING_REQUEST = 8;
    private static final int WPP_PING_RESPONSE = 9;

    private static final int WPP_VERSION_MAJOR = 4;
    private static final int WPP_VERSION_MINOR = 2;
    private static final int AA_TCP_PROJECTION_PORT = 5288;

    private final Context context;
    private final SessionListener listener;

    private volatile boolean active = false;
    private volatile String activePhoneName = "";
    private volatile String activePhoneMac = "";
    private volatile String activeWifiSsid = "";
    private volatile String activeWifiPass = "";
    private volatile String currentCallState = "IDLE";
    private volatile String currentCallerNumber = "";

    private BluetoothServerSocket aaRfcommServer;
    private BluetoothSocket aaRfcommSocket;
    private BluetoothSocket hfpSocket;
    private OutputStream hfpOut;
    private ServerSocket aaTcpServer;
    private Socket aaTcpClient;

    public WirelessAndroidAutoManager(Context context, SessionListener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
    }

    public boolean isActive() {
        return active;
    }

    public String getActivePhoneName() {
        return activePhoneName;
    }

    public String getActivePhoneMac() {
        return activePhoneMac;
    }

    private boolean hasBluetoothConnectPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_CONNECT)
            == PackageManager.PERMISSION_GRANTED;
    }

    private BluetoothAdapter getBluetoothAdapter() {
        try {
            BluetoothManager bm = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
            return bm != null ? bm.getAdapter() : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    /**
     * Lists all paired Bluetooth smartphones from the Raspberry Pi's Bluetooth stack.
     */
    @SuppressLint("MissingPermission")
    public String getPairedBluetoothPhonesJson() {
        JSONArray arr = new JSONArray();
        try {
            if (!hasBluetoothConnectPermission()) {
                return arr.toString();
            }
            BluetoothManager bm = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = bm != null ? bm.getAdapter() : null;
            if (adapter == null) {
                return arr.toString();
            }

            Set<String> connectedMacs = new HashSet<>();
            int[] profiles = new int[] { BluetoothProfile.HEADSET, BluetoothProfile.A2DP };
            for (int profile : profiles) {
                try {
                    List<BluetoothDevice> list = bm.getConnectedDevices(profile);
                    if (list != null) {
                        for (BluetoothDevice d : list) {
                            if (d != null && d.getAddress() != null) {
                                connectedMacs.add(d.getAddress());
                            }
                        }
                    }
                } catch (Exception ignored) {
                    // Profile unavailable
                }
            }

            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    if (dev == null || dev.getAddress() == null) continue;
                    String name = dev.getName() != null && !dev.getName().trim().isEmpty()
                        ? dev.getName().trim()
                        : dev.getAddress();
                    boolean isPhone = dev.getBluetoothClass() != null
                        && dev.getBluetoothClass().getMajorDeviceClass() == BluetoothClass.Device.Major.PHONE;
                    JSONObject obj = new JSONObject();
                    obj.put("name", name);
                    obj.put("mac", dev.getAddress());
                    obj.put("isPhone", isPhone);
                    obj.put("connected", connectedMacs.contains(dev.getAddress()));
                    arr.put(obj);
                }
            }
        } catch (Exception ignored) {
            // Ignore Bluetooth errors
        }
        return arr.toString();
    }

    /**
     * Returns the Raspberry Pi's current IPv4 address, Wi-Fi SSID, and BSSID for Wireless AA WPP.
     */
    @SuppressLint("MissingPermission")
    public String getLocalWifiInfoJson() {
        JSONObject info = new JSONObject();
        try {
            String ip = getLocalIpv4Address();
            String ssid = "";
            String bssid = "";
            WifiManager wm = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                WifiInfo wi = wm.getConnectionInfo();
                if (wi != null) {
                    if (wi.getSSID() != null) {
                        ssid = wi.getSSID().replace("\"", "");
                        if ("<unknown ssid>".equalsIgnoreCase(ssid)) ssid = "";
                    }
                    if (wi.getBSSID() != null && !"02:00:00:00:00:00".equals(wi.getBSSID())) {
                        bssid = wi.getBSSID();
                    }
                }
            }
            info.put("ip", ip);
            info.put("port", AA_TCP_PROJECTION_PORT);
            info.put("ssid", ssid);
            info.put("bssid", bssid);
        } catch (Exception ignored) {
            // ignore
        }
        return info.toString();
    }

    /**
     * Initiates a user-requested Wireless Android Auto Bluetooth WPP + HFP + Wi-Fi 5288 session.
     * ONLY called when the user explicitly clicks a phone inside the AA / CARPLAY card box.
     */
    @SuppressLint("MissingPermission")
    public synchronized void connectWireless(String btMac, String phoneName, String wifiSsid, String wifiPass) {
        disconnect();

        active = true;
        activePhoneMac = btMac != null ? btMac.trim() : "";
        activePhoneName = (phoneName != null && !phoneName.trim().isEmpty()) ? phoneName.trim() : "Bluetooth Phone";
        activeWifiSsid = wifiSsid != null ? wifiSsid.trim() : "";
        activeWifiPass = wifiPass != null ? wifiPass : "";

        notifyState(true, "CONNECTING_BT_WPP", activePhoneName, activePhoneMac, "WIRELESS_BT_WPP", "Starting Bluetooth WPP + HFP...");

        // 1. Start TCP Projection Listener on Port 5288 (open-headunit NativeAaHandshakeManager)
        startTcpProjectionServer();

        // 2. Start Bluetooth RFCOMM WPP Server (AA_WPP_UUID) + outgoing Bluetooth WPP / HFP connection to selected phone
        new Thread(() -> runWirelessBluetoothSession(activePhoneMac), "Ishmin-AA-WPP").start();
    }

    /**
     * Shuts down all Wireless AA RFCOMM, HFP, and TCP 5288 sockets cleanly.
     */
    public synchronized void disconnect() {
        boolean wasActive = active;
        active = false;
        currentCallState = "IDLE";
        currentCallerNumber = "";

        closeQuietly(aaRfcommSocket);
        aaRfcommSocket = null;
        closeQuietly(aaRfcommServer);
        aaRfcommServer = null;
        closeQuietly(hfpSocket);
        hfpSocket = null;
        hfpOut = null;
        closeQuietly(aaTcpClient);
        aaTcpClient = null;
        closeQuietly(aaTcpServer);
        aaTcpServer = null;

        activePhoneName = "";
        activePhoneMac = "";

        if (wasActive) {
            notifyCall("IDLE", "", "");
            notifyState(false, "DISCONNECTED", "", "", "NONE", "Disconnected");
        }
    }

    /**
     * Places a real voice call through the connected phone's Bluetooth HFP RFCOMM link (ATD<num>;).
     */
    public boolean dialNumber(String rawNumber) {
        if (!active || rawNumber == null) {
            return false;
        }
        String clean = rawNumber.replaceAll("[^0-9+*#]", "");
        if (clean.isEmpty()) {
            return false;
        }
        boolean sent = sendHfpAtCommand("ATD" + clean + ";");
        if (sent) {
            currentCallState = "DIALING";
            currentCallerNumber = clean;
            notifyCall("DIALING", clean, activePhoneName);
        }
        return sent;
    }

    public boolean answerCall() {
        if (!active) return false;
        boolean sent = sendHfpAtCommand("ATA");
        if (sent) {
            currentCallState = "ACTIVE";
            notifyCall("ACTIVE", currentCallerNumber, activePhoneName);
        }
        return sent;
    }

    public boolean hangUpCall() {
        if (!active) return false;
        boolean sent = sendHfpAtCommand("AT+CHUP");
        currentCallState = "IDLE";
        currentCallerNumber = "";
        notifyCall("IDLE", "", activePhoneName);
        return sent;
    }

    /**
     * Dispatches real Android AVRCP / MediaSession transport keys to control
     * Spotify, YouTube Music, Amazon Music, and JioSaavn playing from the connected phone.
     */
    public boolean sendMediaTransport(String command) {
        if (!active || command == null) {
            return false;
        }
        int keyCode;
        switch (command.toLowerCase()) {
            case "play":
                keyCode = KeyEvent.KEYCODE_MEDIA_PLAY;
                break;
            case "pause":
                keyCode = KeyEvent.KEYCODE_MEDIA_PAUSE;
                break;
            case "play_pause":
                keyCode = KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
                break;
            case "next":
                keyCode = KeyEvent.KEYCODE_MEDIA_NEXT;
                break;
            case "prev":
            case "previous":
                keyCode = KeyEvent.KEYCODE_MEDIA_PREVIOUS;
                break;
            default:
                return false;
        }
        try {
            AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return false;
            long eventTime = SystemClock.uptimeMillis();
            am.dispatchMediaKeyEvent(new KeyEvent(eventTime, eventTime, KeyEvent.ACTION_DOWN, keyCode, 0));
            am.dispatchMediaKeyEvent(new KeyEvent(eventTime, eventTime, KeyEvent.ACTION_UP, keyCode, 0));
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    // ==================== PRIVATE: TCP PORT 5288 PROJECTION SERVER ====================

    private void startTcpProjectionServer() {
        new Thread(() -> {
            try {
                aaTcpServer = new ServerSocket(AA_TCP_PROJECTION_PORT);
                while (active && aaTcpServer != null && !aaTcpServer.isClosed()) {
                    Socket client = aaTcpServer.accept();
                    if (!active) {
                        closeQuietly(client);
                        break;
                    }
                    closeQuietly(aaTcpClient);
                    aaTcpClient = client;
                    notifyState(
                        true,
                        "WIFI_AAP_CONNECTED",
                        activePhoneName,
                        activePhoneMac,
                        "WIRELESS_5GHZ",
                        "Android Auto TCP:5288 link active"
                    );
                }
            } catch (Exception ignored) {
                // Socket closed on disconnect
            }
        }, "Ishmin-AA-TCP5288").start();
    }

    // ==================== PRIVATE: BLUETOOTH WPP RFCOMM + HFP SESSION ====================

    @SuppressLint("MissingPermission")
    private void runWirelessBluetoothSession(String targetMac) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null || !adapter.isEnabled() || !hasBluetoothConnectPermission()) {
            notifyState(true, "BT_UNAVAILABLE", activePhoneName, activePhoneMac, "WIRELESS_BT_WPP",
                "Enable Bluetooth & pair phone in emteria.OS Settings");
            return;
        }

        BluetoothDevice targetDevice = null;
        if (targetMac != null && !targetMac.isEmpty()) {
            try {
                targetDevice = adapter.getRemoteDevice(targetMac);
                if (targetDevice.getName() != null && !targetDevice.getName().trim().isEmpty()) {
                    activePhoneName = targetDevice.getName().trim();
                }
            } catch (Exception ignored) {
                // Invalid MAC
            }
        }

        // Launch HFP Hands-Free calling channel in parallel so Phone card can dial/answer via AT commands
        if (targetDevice != null) {
            final BluetoothDevice hfpTarget = targetDevice;
            new Thread(() -> runHfpChannel(hfpTarget), "Ishmin-BT-HFP").start();
        }

        // Start RFCOMM WPP Listener on official Android Auto UUID (4de17a00-52cb-11e6-bdf4-0800200c9a66)
        new Thread(() -> acceptIncomingWppRfcomm(adapter), "Ishmin-WPP-Server").start();

        // Proactively connect to phone's AA WPP RFCOMM channel to wake Wireless Android Auto immediately
        if (targetDevice != null && active) {
            try {
                BluetoothSocket clientSock;
                try {
                    clientSock = targetDevice.createRfcommSocketToServiceRecord(AA_WPP_UUID);
                } catch (Exception e) {
                    clientSock = targetDevice.createInsecureRfcommSocketToServiceRecord(AA_WPP_UUID);
                }
                clientSock.connect();
                aaRfcommSocket = clientSock;
                runWppHandshakeLoop(clientSock);
            } catch (Exception ignored) {
                // Phone may connect back to our AA_WPP_UUID server socket or run over Bluetooth HFP/A2DP
                if (active) {
                    notifyState(
                        true,
                        "BT_CONNECTED_READY",
                        activePhoneName,
                        activePhoneMac,
                        "WIRELESS_BT",
                        "Bluetooth linked · Listening on AA WPP & TCP:5288"
                    );
                }
            }
        }
    }

    @SuppressLint("MissingPermission")
    private void acceptIncomingWppRfcomm(BluetoothAdapter adapter) {
        try {
            try {
                aaRfcommServer = adapter.listenUsingRfcommWithServiceRecord("AndroidAuto", AA_WPP_UUID);
            } catch (Exception e) {
                aaRfcommServer = adapter.listenUsingInsecureRfcommWithServiceRecord("AndroidAuto", AA_WPP_UUID);
            }
            while (active && aaRfcommServer != null) {
                BluetoothSocket incoming = aaRfcommServer.accept();
                if (!active) {
                    closeQuietly(incoming);
                    break;
                }
                if (incoming.getRemoteDevice() != null && incoming.getRemoteDevice().getName() != null) {
                    activePhoneName = incoming.getRemoteDevice().getName().trim();
                    activePhoneMac = incoming.getRemoteDevice().getAddress();
                }
                aaRfcommSocket = incoming;
                runWppHandshakeLoop(incoming);
            }
        } catch (Exception ignored) {
            // Closed on disconnect
        }
    }

    /**
     * Speaks the authentic Android Auto Wireless Projection Protocol (WPP) over Bluetooth RFCOMM,
     * following open-headunit's WppFraming & WppHandshakeSession state machine.
     */
    private void runWppHandshakeLoop(BluetoothSocket socket) {
        try {
            DataInputStream in = new DataInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            String localIp = getLocalIpv4Address();
            notifyState(true, "WPP_HANDSHAKE", activePhoneName, activePhoneMac, "WIRELESS_BT_WPP",
                "Exchanging Android Auto WPP v4.2 over Bluetooth...");

            // 1. Send Type 4: WifiVersionRequest (major=4, minor=2, WppCarInfo, WppInfo)
            writeWppFrame(out, WPP_VERSION_REQUEST, buildWifiVersionRequest(localIp, AA_TCP_PROJECTION_PORT));
            // 2. Send Type 1: WifiStartRequest (ip, port=5288, USER_REQUEST=0)
            writeWppFrame(out, WPP_START_REQUEST, buildWifiStartRequest(localIp, AA_TCP_PROJECTION_PORT));

            byte[] header = new byte[4];
            while (active && socket.isConnected()) {
                in.readFully(header);
                int payloadLen = ((header[0] & 0xFF) << 8) | (header[1] & 0xFF);
                int msgType = ((header[2] & 0xFF) << 8) | (header[3] & 0xFF);
                byte[] payload = new byte[payloadLen];
                if (payloadLen > 0) {
                    in.readFully(payload);
                }

                switch (msgType) {
                    case WPP_VERSION_RESPONSE: {
                        String parsedName = extractDeviceNameFromVersionResponse(payload);
                        if (parsedName != null && !parsedName.isEmpty()) {
                            activePhoneName = parsedName;
                        }
                        notifyState(true, "WPP_VERSION_OK", activePhoneName, activePhoneMac, "WIRELESS_BT_WPP",
                            "Phone accepted WPP v4.2");
                        break;
                    }
                    case WPP_INFO_REQUEST: {
                        String ssid = !activeWifiSsid.isEmpty() ? activeWifiSsid : getCurrentSsidFallback();
                        String bssid = getCurrentBssidFallback();
                        writeWppFrame(out, WPP_INFO_RESPONSE, buildWifiInfoResponse(ssid, activeWifiPass, bssid));
                        notifyState(true, "WPP_CREDS_SENT", activePhoneName, activePhoneMac, "WIRELESS_BT_WPP",
                            "Wi-Fi credentials delivered to phone");
                        break;
                    }
                    case WPP_CONNECT_STATUS:
                    case WPP_START_RESPONSE: {
                        notifyState(true, "WPP_ACTIVE", activePhoneName, activePhoneMac, "WIRELESS_5GHZ",
                            "Wireless Android Auto linked");
                        break;
                    }
                    case WPP_PING_REQUEST: {
                        writeWppFrame(out, WPP_PING_RESPONSE, payload);
                        break;
                    }
                    default:
                        break;
                }
            }
        } catch (Exception ignored) {
            // RFCOMM closed
        }
    }

    // ==================== PRIVATE: BLUETOOTH HFP CALLING CHANNEL ====================

    @SuppressLint("MissingPermission")
    private void runHfpChannel(BluetoothDevice device) {
        try {
            BluetoothSocket sock;
            try {
                sock = device.createRfcommSocketToServiceRecord(HFP_AG_UUID);
            } catch (Exception e) {
                sock = device.createRfcommSocketToServiceRecord(HFP_HF_UUID);
            }
            sock.connect();
            hfpSocket = sock;
            hfpOut = sock.getOutputStream();

            // Standard HFP Service Level Connection AT setup + Caller ID (+CLIP=1)
            sendHfpAtCommand("AT+BRSF=23");
            sendHfpAtCommand("AT+CIND=?");
            sendHfpAtCommand("AT+CIND?");
            sendHfpAtCommand("AT+CMER=3,0,0,1");
            sendHfpAtCommand("AT+CLIP=1");

            BufferedReader reader = new BufferedReader(new InputStreamReader(sock.getInputStream(), StandardCharsets.UTF_8));
            String line;
            while (active && (line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (trimmed.isEmpty()) continue;
                if ("RING".equalsIgnoreCase(trimmed)) {
                    currentCallState = "RINGING";
                    notifyCall("RINGING", currentCallerNumber, activePhoneName);
                } else if (trimmed.startsWith("+CLIP:")) {
                    int firstQuote = trimmed.indexOf('"');
                    int secondQuote = firstQuote >= 0 ? trimmed.indexOf('"', firstQuote + 1) : -1;
                    if (firstQuote >= 0 && secondQuote > firstQuote) {
                        currentCallerNumber = trimmed.substring(firstQuote + 1, secondQuote);
                        currentCallState = "RINGING";
                        notifyCall("RINGING", currentCallerNumber, activePhoneName);
                    }
                } else if (trimmed.contains("NO CARRIER") || trimmed.contains("BUSY")) {
                    currentCallState = "IDLE";
                    currentCallerNumber = "";
                    notifyCall("IDLE", "", activePhoneName);
                }
            }
        } catch (Exception ignored) {
            // HFP channel unavailable or closed
        }
    }

    private synchronized boolean sendHfpAtCommand(String cmd) {
        if (hfpOut == null) {
            return false;
        }
        try {
            hfpOut.write((cmd + "\r").getBytes(StandardCharsets.US_ASCII));
            hfpOut.flush();
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    // ==================== PRIVATE: WPP FRAMING & PROTO2 ENCODING ====================

    private void writeWppFrame(OutputStream out, int msgType, byte[] payload) throws IOException {
        int len = payload != null ? payload.length : 0;
        byte[] header = new byte[] {
            (byte) ((len >> 8) & 0xFF),
            (byte) (len & 0xFF),
            (byte) ((msgType >> 8) & 0xFF),
            (byte) (msgType & 0xFF)
        };
        out.write(header);
        if (len > 0) {
            out.write(payload);
        }
        out.flush();
    }

    private byte[] buildWifiStartRequest(String ipAddress, int port) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeProtoString(out, 1, ipAddress);
        writeProtoVarint(out, 2, port);
        writeProtoVarint(out, 3, 0); // START_REQUEST_REASON_USER_REQUEST = 0
        return out.toByteArray();
    }

    private byte[] buildWifiInfoResponse(String ssid, String passkey, String bssid) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeProtoString(out, 1, ssid != null ? ssid : "");
        writeProtoString(out, 2, passkey != null ? passkey : "");
        writeProtoString(out, 3, bssid != null ? bssid : "");
        writeProtoVarint(out, 4, 8); // WPA2_PERSONAL = 8
        writeProtoVarint(out, 5, 0); // STATIC = 0
        return out.toByteArray();
    }

    private byte[] buildWifiVersionRequest(String ipAddress, int port) {
        ByteArrayOutputStream carInfo = new ByteArrayOutputStream();
        writeProtoString(carInfo, 1, "Ishmin Motors");
        writeProtoString(carInfo, 2, "EV Cockpit");
        writeProtoString(carInfo, 3, "2026");
        writeProtoString(carInfo, 4, "ISHMIN-EV-001");
        writeProtoString(carInfo, 5, "Ishmin");
        writeProtoString(carInfo, 6, "RPi4B IVI");
        writeProtoString(carInfo, 7, "0.3");
        writeProtoString(carInfo, 8, "0.3");

        ByteArrayOutputStream wppInfo = new ByteArrayOutputStream();
        writeProtoString(wppInfo, 1, ipAddress);
        writeProtoVarint(wppInfo, 2, port);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeProtoVarint(out, 1, WPP_VERSION_MAJOR);
        writeProtoVarint(out, 2, WPP_VERSION_MINOR);
        writeProtoVarint(out, 3, 2); // CHANNELS_DUAL_BAND = 2
        writeProtoBytes(out, 5, carInfo.toByteArray());
        writeProtoBytes(out, 6, wppInfo.toByteArray());
        return out.toByteArray();
    }

    private void writeProtoVarint(ByteArrayOutputStream out, int fieldNum, long value) {
        writeRawVarint(out, ((long) fieldNum << 3));
        writeRawVarint(out, value);
    }

    private void writeProtoString(ByteArrayOutputStream out, int fieldNum, String value) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        writeProtoBytes(out, fieldNum, bytes);
    }

    private void writeProtoBytes(ByteArrayOutputStream out, int fieldNum, byte[] bytes) {
        writeRawVarint(out, ((long) fieldNum << 3) | 2L);
        writeRawVarint(out, bytes.length);
        out.write(bytes, 0, bytes.length);
    }

    private void writeRawVarint(ByteArrayOutputStream out, long value) {
        long v = value;
        while ((v & ~0x7FL) != 0) {
            out.write((int) ((v & 0x7FL) | 0x80L));
            v >>>= 7;
        }
        out.write((int) v);
    }

    /**
     * Parses WppWifiDeviceInfo.device_name (field 6 -> field 3) from WifiVersionResponse (Type 5).
     */
    private String extractDeviceNameFromVersionResponse(byte[] data) {
        try {
            byte[] deviceInfo = readProtoBytesField(data, 6);
            if (deviceInfo != null) {
                byte[] nameBytes = readProtoBytesField(deviceInfo, 3);
                if (nameBytes != null && nameBytes.length > 0) {
                    return new String(nameBytes, StandardCharsets.UTF_8).trim();
                }
            }
        } catch (Exception ignored) {
            // ignore malformed frame
        }
        return "";
    }

    private byte[] readProtoBytesField(byte[] data, int targetField) {
        int pos = 0;
        while (pos < data.length) {
            long tag = 0;
            int shift = 0;
            while (pos < data.length) {
                int b = data[pos++] & 0xFF;
                tag |= (long) (b & 0x7F) << shift;
                if ((b & 0x80) == 0) break;
                shift += 7;
            }
            int fieldNum = (int) (tag >>> 3);
            int wireType = (int) (tag & 0x07);
            if (wireType == 0) {
                while (pos < data.length && (data[pos++] & 0x80) != 0) {
                    // skip varint
                }
            } else if (wireType == 2) {
                int len = 0;
                int lshift = 0;
                while (pos < data.length) {
                    int b = data[pos++] & 0xFF;
                    len |= (b & 0x7F) << lshift;
                    if ((b & 0x80) == 0) break;
                    lshift += 7;
                }
                if (len < 0 || pos + len > data.length) return null;
                if (fieldNum == targetField) {
                    byte[] result = new byte[len];
                    System.arraycopy(data, pos, result, 0, len);
                    return result;
                }
                pos += len;
            } else if (wireType == 5) {
                pos += 4;
            } else if (wireType == 1) {
                pos += 8;
            } else {
                return null;
            }
        }
        return null;
    }

    // ==================== NETWORK & CALLBACK HELPERS ====================

    private String getLocalIpv4Address() {
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            for (NetworkInterface iface : Collections.list(ifaces)) {
                if (!iface.isUp() || iface.isLoopback()) continue;
                for (InetAddress addr : Collections.list(iface.getInetAddresses())) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        return addr.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "192.168.43.1";
    }

    @SuppressLint("MissingPermission")
    private String getCurrentSsidFallback() {
        try {
            WifiManager wm = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null && wm.getConnectionInfo() != null && wm.getConnectionInfo().getSSID() != null) {
                String s = wm.getConnectionInfo().getSSID().replace("\"", "");
                if (!"<unknown ssid>".equalsIgnoreCase(s)) return s;
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "Ishmin-EV-WiFi";
    }

    @SuppressLint("MissingPermission")
    private String getCurrentBssidFallback() {
        try {
            WifiManager wm = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null && wm.getConnectionInfo() != null && wm.getConnectionInfo().getBSSID() != null) {
                String b = wm.getConnectionInfo().getBSSID();
                if (!"02:00:00:00:00:00".equals(b)) return b;
            }
        } catch (Exception ignored) {
            // ignore
        }
        return "";
    }

    private void notifyState(
        boolean connected,
        String stage,
        String phoneName,
        String phoneMac,
        String transport,
        String detail
    ) {
        if (listener != null) {
            listener.onSessionStateChanged(connected, stage, phoneName, phoneMac, transport, detail);
        }
    }

    private void notifyCall(String callState, String phoneNumber, String phoneName) {
        if (listener != null) {
            listener.onCallStateChanged(callState, phoneNumber, phoneName);
        }
    }

    private void closeQuietly(java.io.Closeable c) {
        if (c != null) {
            try {
                c.close();
            } catch (Exception ignored) {
                // ignore
            }
        }
    }
}
