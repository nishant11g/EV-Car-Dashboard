package com.ishminmotors.evcockpit;

import android.annotation.SuppressLint;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.Bridge;

/**
 * Secondary-display Presentation for the 7.9" Micro-HDMI Non-Touch Instrument Cluster (Display 1).
 * Shares the same Capacitor local origin (https://localhost) as the primary 7.0" DSI IVI display
 * so Dark/Light theme, Cluster Map toggle, and boot readiness stay synchronized across both screens.
 */
public class ClusterPresentation extends Presentation {

    private final Bridge bridge;
    private final Runnable onClusterReadyCallback;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView clusterWebView;
    private boolean readyNotified = false;

    public ClusterPresentation(Context outerContext, Display display, Bridge bridge, Runnable onClusterReadyCallback) {
        super(outerContext, display);
        this.bridge = bridge;
        this.onClusterReadyCallback = onClusterReadyCallback;
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            window.getDecorView().setBackgroundColor(Color.BLACK);
            window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            );
        }

        clusterWebView = new WebView(getContext());
        clusterWebView.setBackgroundColor(Color.BLACK);

        WebSettings settings = clusterWebView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        clusterWebView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void notifyClusterReady() {
                signalReadyOnce();
            }
        }, "IshminClusterBridge");

        clusterWebView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (bridge != null && bridge.getLocalServer() != null) {
                    return bridge.getLocalServer().shouldInterceptRequest(request);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // Failsafe signal if JS bridge callback hasn't fired yet
                handler.postDelayed(ClusterPresentation.this::signalReadyOnce, 900);
            }
        });

        setContentView(clusterWebView);

        String baseUrl = (bridge != null && bridge.getLocalUrl() != null)
            ? bridge.getLocalUrl()
            : "https://localhost";
        clusterWebView.loadUrl(baseUrl + "/?mode=cluster_standalone");
    }

    public void applyClusterSync(String payloadJson) {
        handler.post(() -> {
            if (clusterWebView == null || payloadJson == null) {
                return;
            }
            try {
                String js = "(function(){var d=" + payloadJson + ";"
                    + "try{if(d.clusterTheme)localStorage.setItem('ishmin_cockpit_cluster_theme',d.clusterTheme);"
                    + "if(d.navLayout)localStorage.setItem('ishmin_cluster_nav_layout',d.navLayout);"
                    + "if(d.colorMode)localStorage.setItem('ishmin_cockpit_theme',d.colorMode);}catch(e){}"
                    + "window.dispatchEvent(new CustomEvent('ishmin-cluster-sync',{detail:d}));})();";
                clusterWebView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // ignore if WebView is mid-teardown
            }
        });
    }

    public void applyBatterySync(String payloadJson) {
        handler.post(() -> {
            if (clusterWebView == null || payloadJson == null) {
                return;
            }
            try {
                String js = "(function(){var d=" + payloadJson + ";"
                    + "try{localStorage.setItem('ishmin_bms_sync_snapshot',JSON.stringify(d));}catch(e){}"
                    + "window.dispatchEvent(new CustomEvent('ishmin-battery-sync',{detail:d}));})();";
                clusterWebView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // ignore if WebView is mid-teardown
            }
        });
    }

    private void signalReadyOnce() {
        if (readyNotified) {
            return;
        }
        readyNotified = true;
        if (onClusterReadyCallback != null) {
            handler.post(onClusterReadyCallback);
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        handler.removeCallbacksAndMessages(null);
        if (clusterWebView != null) {
            clusterWebView.destroy();
            clusterWebView = null;
        }
    }
}
