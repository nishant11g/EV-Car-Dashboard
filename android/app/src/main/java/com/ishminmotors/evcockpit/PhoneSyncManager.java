package com.ishminmotors.evcockpit;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.CallLog;
import android.provider.ContactsContract;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Syncs real phone Contacts, Starred Favorites, and Recent Call Logs synced to the
 * Raspberry Pi / emteria.OS head unit (e.g. via Bluetooth PBAP or local phone account).
 * Never injects placeholder or dummy records on native Android hardware.
 */
public class PhoneSyncManager {

    public static final int REQ_PHONEBOOK_PERMS = 4410;

    private final Context context;

    public PhoneSyncManager(Context context) {
        this.context = context.getApplicationContext();
    }

    public boolean hasPhonebookPermissions() {
        boolean contactsOk = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS)
            == PackageManager.PERMISSION_GRANTED;
        boolean callLogOk = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG)
            == PackageManager.PERMISSION_GRANTED;
        return contactsOk && callLogOk;
    }

    public void requestPermissions(Activity activity) {
        if (activity == null) return;
        ActivityCompat.requestPermissions(
            activity,
            new String[] {
                Manifest.permission.READ_CONTACTS,
                Manifest.permission.READ_CALL_LOG
            },
            REQ_PHONEBOOK_PERMS
        );
    }

    public String getPhoneBookSnapshotJson() {
        JSONObject root = new JSONObject();
        JSONArray recents = new JSONArray();
        JSONArray favorites = new JSONArray();
        JSONArray contacts = new JSONArray();

        boolean hasContacts = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS)
            == PackageManager.PERMISSION_GRANTED;
        boolean hasCallLog = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG)
            == PackageManager.PERMISSION_GRANTED;

        try {
            if (hasContacts) {
                loadContactsAndFavorites(contacts, favorites);
            }
            if (hasCallLog) {
                loadRecentCalls(recents);
            }

            SimpleDateFormat fmt = new SimpleDateFormat("hh:mm a", Locale.getDefault());
            root.put("permissionGranted", hasContacts && hasCallLog);
            root.put("lastSyncedAt", fmt.format(new Date()));
            root.put("source", "pbap");
            root.put("recents", recents);
            root.put("favorites", favorites);
            root.put("contacts", contacts);
        } catch (Exception ignored) {
            // Return valid empty snapshot on failure
        }
        return root.toString();
    }

    private void loadContactsAndFavorites(JSONArray contactsOut, JSONArray favoritesOut) {
        ContentResolver resolver = context.getContentResolver();
        String[] projection = new String[] {
            ContactsContract.CommonDataKinds.Phone._ID,
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
            ContactsContract.CommonDataKinds.Phone.TYPE,
            ContactsContract.CommonDataKinds.Phone.STARRED
        };

        Set<String> seenKeys = new HashSet<>();
        Cursor cursor = null;
        try {
            cursor = resolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                projection,
                null,
                null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
            );
            if (cursor == null) return;

            int idxId = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone._ID);
            int idxName = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
            int idxNum = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
            int idxType = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.TYPE);
            int idxStar = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.STARRED);

            int count = 0;
            while (cursor.moveToNext() && count < 200) {
                String name = idxName >= 0 ? cursor.getString(idxName) : "";
                String number = idxNum >= 0 ? cursor.getString(idxNum) : "";
                if (number == null || number.trim().isEmpty()) continue;

                String normalized = number.replaceAll("[^0-9+]", "");
                String dedupKey = (name != null ? name.trim().toLowerCase(Locale.ROOT) : "") + "|" + normalized;
                if (seenKeys.contains(dedupKey)) continue;
                seenKeys.add(dedupKey);

                String displayName = (name != null && !name.trim().isEmpty()) ? name.trim() : number.trim();
                int type = idxType >= 0 ? cursor.getInt(idxType) : ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE;
                boolean starred = idxStar >= 0 && cursor.getInt(idxStar) == 1;
                String id = idxId >= 0 ? String.valueOf(cursor.getLong(idxId)) : ("c-" + count);

                JSONObject item = new JSONObject();
                item.put("id", id);
                item.put("name", displayName);
                item.put("number", number.trim());
                item.put("label", mapPhoneTypeLabel(type));
                item.put("isFavorite", starred);
                item.put("initials", buildInitials(displayName));

                contactsOut.put(item);
                if (starred) {
                    favoritesOut.put(item);
                }
                count++;
            }
        } catch (Exception ignored) {
            // Keep partial results safely
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Exception ignored) {
                    // ignore
                }
            }
        }
    }

    private void loadRecentCalls(JSONArray recentsOut) {
        ContentResolver resolver = context.getContentResolver();
        String[] projection = new String[] {
            CallLog.Calls._ID,
            CallLog.Calls.CACHED_NAME,
            CallLog.Calls.NUMBER,
            CallLog.Calls.TYPE,
            CallLog.Calls.DATE,
            CallLog.Calls.DURATION
        };

        SimpleDateFormat timeFmt = new SimpleDateFormat("hh:mm a", Locale.getDefault());
        SimpleDateFormat dateFmt = new SimpleDateFormat("dd MMM", Locale.getDefault());
        long nowMs = System.currentTimeMillis();

        Cursor cursor = null;
        try {
            cursor = resolver.query(
                CallLog.Calls.CONTENT_URI,
                projection,
                null,
                null,
                CallLog.Calls.DATE + " DESC"
            );
            if (cursor == null) return;

            int idxId = cursor.getColumnIndex(CallLog.Calls._ID);
            int idxName = cursor.getColumnIndex(CallLog.Calls.CACHED_NAME);
            int idxNum = cursor.getColumnIndex(CallLog.Calls.NUMBER);
            int idxType = cursor.getColumnIndex(CallLog.Calls.TYPE);
            int idxDate = cursor.getColumnIndex(CallLog.Calls.DATE);
            int idxDur = cursor.getColumnIndex(CallLog.Calls.DURATION);

            int count = 0;
            while (cursor.moveToNext() && count < 40) {
                String number = idxNum >= 0 ? cursor.getString(idxNum) : "";
                if (number == null || number.trim().isEmpty()) continue;
                String cachedName = idxName >= 0 ? cursor.getString(idxName) : "";
                String displayName = (cachedName != null && !cachedName.trim().isEmpty())
                    ? cachedName.trim()
                    : number.trim();
                int type = idxType >= 0 ? cursor.getInt(idxType) : CallLog.Calls.OUTGOING_TYPE;
                long dateMs = idxDate >= 0 ? cursor.getLong(idxDate) : nowMs;
                int duration = idxDur >= 0 ? cursor.getInt(idxDur) : 0;
                String id = idxId >= 0 ? String.valueOf(cursor.getLong(idxId)) : ("r-" + count);

                String callType = "outgoing";
                if (type == CallLog.Calls.INCOMING_TYPE) {
                    callType = "incoming";
                } else if (type == CallLog.Calls.MISSED_TYPE || type == CallLog.Calls.REJECTED_TYPE) {
                    callType = "missed";
                }

                String ts = (nowMs - dateMs) < 86_400_000L
                    ? timeFmt.format(new Date(dateMs))
                    : dateFmt.format(new Date(dateMs));

                JSONObject item = new JSONObject();
                item.put("id", id);
                item.put("name", displayName);
                item.put("number", number.trim());
                item.put("callType", callType);
                item.put("timestamp", ts);
                item.put("durationSec", Math.max(0, duration));
                recentsOut.put(item);
                count++;
            }
        } catch (Exception ignored) {
            // Keep partial results safely
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Exception ignored) {
                    // ignore
                }
            }
        }
    }

    private String mapPhoneTypeLabel(int type) {
        switch (type) {
            case ContactsContract.CommonDataKinds.Phone.TYPE_HOME:
                return "Home";
            case ContactsContract.CommonDataKinds.Phone.TYPE_WORK:
                return "Work";
            case ContactsContract.CommonDataKinds.Phone.TYPE_MAIN:
                return "Main";
            default:
                return "Mobile";
        }
    }

    private String buildInitials(String name) {
        if (name == null || name.trim().isEmpty()) return "?";
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase(Locale.ROOT);
        }
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase(Locale.ROOT);
    }
}
