package com.ishminmotors.evcockpit;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Auto-launches Ishmin EV Cockpit (with Fiery Run boot overlay) immediately on emteria.OS / Android 16 boot.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            EmteriaBootProvisioner.autoEnableExternalDisplays(context, null);
            Intent launch = new Intent(context, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            launch.putExtra("from_boot", true);
            try {
                context.startActivity(launch);
            } catch (Exception ignored) {
                // Handled by HOME launcher intent when set as default kiosk launcher on emteria.OS
            }
        }
    }
}
