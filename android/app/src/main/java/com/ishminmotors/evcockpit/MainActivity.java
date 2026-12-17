package com.ishminmotors.evcockpit;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.view.Display;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * Primary Activity for the Ishmin Motors EV Cockpit Android Board.
 * - Keeps display awake and enables fullscreen immersive mode.
 * - Automatically attaches ClusterPresentation when a secondary Display (8.9" Cluster) is connected.
 */
public class MainActivity extends BridgeActivity {

    private DisplayManager displayManager;
    private ClusterPresentation clusterPresentation;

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
            // No-op
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        enableImmersiveMode();

        displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        if (displayManager != null) {
            displayManager.registerDisplayListener(displayListener, null);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        enableImmersiveMode();
        attachSecondaryClusterIfPresent();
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
        dismissClusterPresentation();
        if (displayManager != null) {
            displayManager.unregisterDisplayListener(displayListener);
        }
        super.onDestroy();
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

    private void attachSecondaryClusterIfPresent() {
        if (displayManager == null) {
            return;
        }
        Display[] presentationDisplays =
            displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (presentationDisplays == null || presentationDisplays.length == 0) {
            dismissClusterPresentation();
            return;
        }

        Display targetDisplay = presentationDisplays[0];
        if (clusterPresentation != null
            && clusterPresentation.isShowing()
            && clusterPresentation.getDisplay().getDisplayId() == targetDisplay.getDisplayId()) {
            return;
        }

        dismissClusterPresentation();
        try {
            clusterPresentation = new ClusterPresentation(this, targetDisplay, getBridge());
            clusterPresentation.show();
        } catch (WindowManager.InvalidDisplayException ignored) {
            clusterPresentation = null;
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
