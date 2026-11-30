package io.github.simlab;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * SimLab shell: a full-screen WebView pointed at the GitHub Pages site.
 * All simulations live in the GitHub repo, so new sims appear without
 * reinstalling. This file only needs to change for shell-level features.
 */
public class MainActivity extends Activity {

    /** Bump together with versionCode in app/build.gradle. */
    static final int SHELL_VERSION = 1;

    private WebView web;
    private String homeHost;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#0b0d14"));
        w.setNavigationBarColor(Color.parseColor("#0b0d14"));

        homeHost = Uri.parse(BuildConfig.HOME_URL).getHost();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#05060a"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);
        s.setUserAgentString(s.getUserAgentString() + " SimLabShell/" + SHELL_VERSION);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                // Sims stay inside the app; everything else (e.g. APK update link) opens externally.
                if (homeHost.equals(u.getHost()) && !u.getPath().endsWith(".apk")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) {
                    view.loadUrl("file:///android_asset/offline.html");
                }
            }
        });

        if (state != null) web.restoreState(state);
        else web.loadUrl(BuildConfig.HOME_URL);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        String url = web.getUrl();
        if (url != null && url.startsWith("file:")) { web.loadUrl(BuildConfig.HOME_URL); return; }
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
