package com.ishminmotors.evcockpit;

import android.annotation.SuppressLint;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.Bridge;

/**
 * Secondary-display Presentation for the 8.9" Digital Instrument Cluster (Display ID 1).
 * Shares the same Capacitor local origin (https://localhost) as the primary 7" IVI display
 * so Dark/Light theme and localStorage state stay synchronized across both screens.
 */
public class ClusterPresentation extends Presentation {

    private final Bridge bridge;
    private WebView clusterWebView;

    public ClusterPresentation(Context outerContext, Display display, Bridge bridge) {
        super(outerContext, display);
        this.bridge = bridge;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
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
        clusterWebView.setBackgroundColor(Color.parseColor("#03060c"));

        WebSettings settings = clusterWebView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        clusterWebView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (bridge != null && bridge.getLocalServer() != null) {
                    return bridge.getLocalServer().shouldInterceptRequest(request);
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        setContentView(clusterWebView);

        String baseUrl = (bridge != null && bridge.getLocalUrl() != null)
            ? bridge.getLocalUrl()
            : "https://localhost";
        clusterWebView.loadUrl(baseUrl + "/?mode=cluster_standalone");
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (clusterWebView != null) {
            clusterWebView.destroy();
            clusterWebView = null;
        }
    }
}
