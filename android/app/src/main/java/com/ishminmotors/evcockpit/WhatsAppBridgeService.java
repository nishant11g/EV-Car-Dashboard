package com.ishminmotors.evcockpit;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Native Android NotificationListenerService bridging real WhatsApp (com.whatsapp / com.whatsapp.w4b)
 * Chats (with MessagingStyle + RemoteInput direct reply) and WhatsApp Voice Calls (Answer / Decline)
 * into the Ishmin Motors EV Cockpit Android Auto experience.
 */
public class WhatsAppBridgeService extends NotificationListenerService {

    private static final String PKG_WHATSAPP = "com.whatsapp";
    private static final String PKG_WHATSAPP_BUSINESS = "com.whatsapp.w4b";

    public interface WhatsAppListener {
        void onWhatsAppUpdated(String snapshotJson);
    }

    private static final class MessageEntry {
        final String id;
        final String sender;
        final String text;
        final String timestamp;
        final boolean fromMe;

        MessageEntry(String id, String sender, String text, String timestamp, boolean fromMe) {
            this.id = id;
            this.sender = sender;
            this.text = text;
            this.timestamp = timestamp;
            this.fromMe = fromMe;
        }
    }

    private static final class ChatEntry {
        final String id;
        String senderName;
        boolean isGroup;
        int unreadCount;
        String lastTimestamp;
        PendingIntent replyIntent;
        RemoteInput replyInput;
        final List<MessageEntry> messages = new ArrayList<>();

        ChatEntry(String id, String senderName) {
            this.id = id;
            this.senderName = senderName;
            this.lastTimestamp = formatTime(System.currentTimeMillis());
        }
    }

    private static final class CallEntry {
        final String id;
        String callerName;
        String direction;
        String status;
        String timestamp;
        int durationSec;
        PendingIntent answerIntent;
        PendingIntent declineIntent;

        CallEntry(String id, String callerName) {
            this.id = id;
            this.callerName = callerName;
            this.direction = "incoming";
            this.status = "ended";
            this.timestamp = formatTime(System.currentTimeMillis());
            this.durationSec = 0;
        }
    }

    private static final Object LOCK = new Object();
    private static final Map<String, ChatEntry> CHATS = new LinkedHashMap<>();
    private static final Map<String, CallEntry> CALLS = new LinkedHashMap<>();
    private static volatile WhatsAppListener listener;

    public static void setListener(WhatsAppListener l) {
        listener = l;
    }

    public static boolean isNotificationListenerEnabled(Context context) {
        if (context == null) return false;
        try {
            String flat = Settings.Secure.getString(
                context.getContentResolver(),
                "enabled_notification_listeners"
            );
            if (TextUtils.isEmpty(flat)) return false;
            ComponentName target = new ComponentName(context, WhatsAppBridgeService.class);
            String targetShort = target.flattenToShortString();
            String targetFull = target.flattenToString();
            return flat.contains(targetShort) || flat.contains(targetFull);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void openNotificationAccessSettings(Context context) {
        if (context == null) return;
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception ignored) {
            // ignore
        }
    }

    public static String getSnapshotJson(Context context) {
        JSONObject root = new JSONObject();
        JSONArray chatsArr = new JSONArray();
        JSONArray callsArr = new JSONArray();

        synchronized (LOCK) {
            try {
                for (ChatEntry chat : CHATS.values()) {
                    JSONObject c = new JSONObject();
                    c.put("id", chat.id);
                    c.put("senderName", chat.senderName);
                    c.put("isGroup", chat.isGroup);
                    c.put("unreadCount", chat.unreadCount);
                    c.put("canDirectReply", chat.replyIntent != null && chat.replyInput != null);
                    c.put("lastTimestamp", chat.lastTimestamp);

                    JSONArray msgs = new JSONArray();
                    for (MessageEntry m : chat.messages) {
                        JSONObject mo = new JSONObject();
                        mo.put("id", m.id);
                        mo.put("sender", m.sender);
                        mo.put("text", m.text);
                        mo.put("timestamp", m.timestamp);
                        mo.put("fromMe", m.fromMe);
                        msgs.put(mo);
                    }
                    c.put("messages", msgs);
                    chatsArr.put(c);
                }

                for (CallEntry call : CALLS.values()) {
                    JSONObject co = new JSONObject();
                    co.put("id", call.id);
                    co.put("callerName", call.callerName);
                    co.put("direction", call.direction);
                    co.put("status", call.status);
                    co.put("timestamp", call.timestamp);
                    co.put("durationSec", call.durationSec);
                    callsArr.put(co);
                }

                root.put("notificationAccessGranted", isNotificationListenerEnabled(context));
                root.put("source", "notification_listener");
                root.put("chats", chatsArr);
                root.put("calls", callsArr);
            } catch (Exception ignored) {
                // ignore
            }
        }
        return root.toString();
    }

    public static boolean replyToChat(Context context, String chatId, String replyText) {
        if (context == null || TextUtils.isEmpty(chatId) || TextUtils.isEmpty(replyText)) {
            return false;
        }
        PendingIntent pendingIntent;
        RemoteInput remoteInput;
        synchronized (LOCK) {
            ChatEntry chat = CHATS.get(chatId);
            if (chat == null || chat.replyIntent == null || chat.replyInput == null) {
                return false;
            }
            pendingIntent = chat.replyIntent;
            remoteInput = chat.replyInput;
            chat.unreadCount = 0;
            String nowTs = formatTime(System.currentTimeMillis());
            chat.lastTimestamp = nowTs;
            chat.messages.add(new MessageEntry(
                "me-" + System.currentTimeMillis(),
                "You",
                replyText.trim(),
                nowTs,
                true
            ));
        }

        try {
            Intent fillIn = new Intent();
            Bundle results = new Bundle();
            results.putCharSequence(remoteInput.getResultKey(), replyText.trim());
            RemoteInput.addResultsToIntent(new RemoteInput[] { remoteInput }, fillIn, results);
            pendingIntent.send(context, 0, fillIn);
            notifyListener(context);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static boolean answerCall(Context context, String callId) {
        PendingIntent intent;
        synchronized (LOCK) {
            CallEntry call = CALLS.get(callId);
            if (call == null || call.answerIntent == null) return false;
            intent = call.answerIntent;
            call.status = "active";
        }
        try {
            intent.send();
            notifyListener(context);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static boolean declineCall(Context context, String callId) {
        PendingIntent intent;
        synchronized (LOCK) {
            CallEntry call = CALLS.get(callId);
            if (call == null || call.declineIntent == null) return false;
            intent = call.declineIntent;
            call.status = "ended";
        }
        try {
            intent.send();
            notifyListener(context);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        try {
            StatusBarNotification[] active = getActiveNotifications();
            if (active != null) {
                for (StatusBarNotification sbn : active) {
                    processNotification(sbn);
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
        notifyListener(this);
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || !isWhatsAppPackage(sbn.getPackageName())) {
            return;
        }
        processNotification(sbn);
        notifyListener(this);
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        if (sbn == null || !isWhatsAppPackage(sbn.getPackageName())) {
            return;
        }
        String key = sbn.getKey();
        synchronized (LOCK) {
            CallEntry call = CALLS.get(key);
            if (call != null && !"ended".equals(call.status)) {
                call.status = "ended";
            }
        }
        notifyListener(this);
    }

    private boolean isWhatsAppPackage(String pkg) {
        return PKG_WHATSAPP.equals(pkg) || PKG_WHATSAPP_BUSINESS.equals(pkg);
    }

    private void processNotification(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null || !isWhatsAppPackage(sbn.getPackageName())) {
            return;
        }
        Notification notif = sbn.getNotification();
        if ((notif.flags & Notification.FLAG_GROUP_SUMMARY) != 0) {
            return;
        }

        Bundle extras = notif.extras;
        String title = extras != null ? charSeqToString(extras.getCharSequence(Notification.EXTRA_TITLE)) : "";
        String text = extras != null ? charSeqToString(extras.getCharSequence(Notification.EXTRA_TEXT)) : "";

        boolean isCall = Notification.CATEGORY_CALL.equals(notif.category)
            || text.toLowerCase(Locale.ROOT).contains("incoming voice call")
            || text.toLowerCase(Locale.ROOT).contains("incoming video call")
            || text.toLowerCase(Locale.ROOT).contains("ongoing voice call")
            || text.toLowerCase(Locale.ROOT).contains("missed voice call");

        if (isCall) {
            processWhatsAppCall(sbn, notif, title, text);
            return;
        }

        processWhatsAppChat(sbn, notif, title, text);
    }

    private void processWhatsAppCall(StatusBarNotification sbn, Notification notif, String title, String text) {
        String key = sbn.getKey();
        String lowerText = text.toLowerCase(Locale.ROOT);
        String caller = !title.isEmpty() ? title : "WhatsApp Caller";

        synchronized (LOCK) {
            CallEntry entry = CALLS.get(key);
            if (entry == null) {
                entry = new CallEntry(key, caller);
                CALLS.put(key, entry);
            }
            entry.callerName = caller;
            entry.timestamp = formatTime(sbn.getPostTime());

            if (lowerText.contains("missed")) {
                entry.direction = "missed";
                entry.status = "ended";
            } else if (lowerText.contains("ongoing")) {
                entry.status = "active";
            } else {
                entry.direction = "incoming";
                entry.status = "ringing";
            }

            int actionCount = NotificationCompat.getActionCount(notif);
            for (int i = 0; i < actionCount; i++) {
                NotificationCompat.Action action = NotificationCompat.getAction(notif, i);
                if (action == null || action.title == null || action.actionIntent == null) continue;
                String actionTitle = action.title.toString().toLowerCase(Locale.ROOT);
                if (actionTitle.contains("answer") || actionTitle.contains("accept")) {
                    entry.answerIntent = action.actionIntent;
                } else if (actionTitle.contains("decline") || actionTitle.contains("reject") || actionTitle.contains("hang")) {
                    entry.declineIntent = action.actionIntent;
                }
            }
        }
    }

    private void processWhatsAppChat(StatusBarNotification sbn, Notification notif, String title, String text) {
        if (title.isEmpty() && text.isEmpty()) return;
        String key = sbn.getKey();

        PendingIntent foundReplyIntent = null;
        RemoteInput foundRemoteInput = null;
        int actionCount = NotificationCompat.getActionCount(notif);
        for (int i = 0; i < actionCount; i++) {
            NotificationCompat.Action action = NotificationCompat.getAction(notif, i);
            if (action == null || action.getRemoteInputs() == null) continue;
            for (RemoteInput ri : action.getRemoteInputs()) {
                if (ri != null && action.actionIntent != null) {
                    foundReplyIntent = action.actionIntent;
                    foundRemoteInput = ri;
                    break;
                }
            }
            if (foundReplyIntent != null) break;
        }

        NotificationCompat.MessagingStyle style =
            NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(notif);

        synchronized (LOCK) {
            ChatEntry chat = CHATS.get(key);
            String resolvedTitle = (style != null && !TextUtils.isEmpty(style.getConversationTitle()))
                ? style.getConversationTitle().toString()
                : (!title.isEmpty() ? title : "WhatsApp Chat");

            if (chat == null) {
                chat = new ChatEntry(key, resolvedTitle);
                CHATS.put(key, chat);
            }
            chat.senderName = resolvedTitle;
            chat.isGroup = style != null && style.isGroupConversation();
            chat.lastTimestamp = formatTime(sbn.getPostTime());
            if (foundReplyIntent != null && foundRemoteInput != null) {
                chat.replyIntent = foundReplyIntent;
                chat.replyInput = foundRemoteInput;
            }

            if (style != null && style.getMessages() != null && !style.getMessages().isEmpty()) {
                chat.messages.clear();
                int idx = 0;
                for (NotificationCompat.MessagingStyle.Message msg : style.getMessages()) {
                    if (msg == null || msg.getText() == null) continue;
                    String sender = msg.getPerson() != null && msg.getPerson().getName() != null
                        ? msg.getPerson().getName().toString()
                        : resolvedTitle;
                    chat.messages.add(new MessageEntry(
                        key + "-" + idx,
                        sender,
                        msg.getText().toString(),
                        formatTime(msg.getTimestamp()),
                        false
                    ));
                    idx++;
                }
                chat.unreadCount = Math.max(1, chat.messages.size());
            } else if (!text.isEmpty()) {
                chat.messages.add(new MessageEntry(
                    key + "-" + sbn.getPostTime(),
                    resolvedTitle,
                    text,
                    formatTime(sbn.getPostTime()),
                    false
                ));
                chat.unreadCount = Math.max(1, chat.unreadCount + 1);
            }
        }
    }

    private static void notifyListener(Context context) {
        WhatsAppListener l = listener;
        if (l != null) {
            l.onWhatsAppUpdated(getSnapshotJson(context));
        }
    }

    private static String charSeqToString(CharSequence cs) {
        return cs != null ? cs.toString().trim() : "";
    }

    private static String formatTime(long ms) {
        return new SimpleDateFormat("hh:mm a", Locale.getDefault()).format(new Date(ms));
    }
}
