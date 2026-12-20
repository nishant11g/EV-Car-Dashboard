package com.ishminmotors.evcockpit;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Auto-launches Ishmin EV Cockpit (with Fiery Run boot overlay) instantaneously on Raspberry Pi 4B
 * power restoration via Direct Boot (LOCKED_BOOT_COMPLETED) and standard BOOT_COMPLETED.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        boolean isBootAction = Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_BOOT_COMPLETED.equals(action)
            || "android.intent.action.QUICKBOOT_POWERON".equals(action)
            || "com.htc.intent.action.QUICKBOOT_POWERON".equals(action);

        if (isBootAction) {
            EmteriaBootProvisioner.autoEnableExternalDisplays(context, null);
            Intent launch = new Intent(context, MainActivity.class);
            launch.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
            );
            launch.putExtra("from_boot", true);
            try {
                context.startActivity(launch);
            } catch (Exception ignored) {
                // Handled immediately by HOME kiosk launcher intent on emteria.OS
            }
        }
    }
}
