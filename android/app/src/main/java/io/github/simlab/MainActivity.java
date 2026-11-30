package io.github.simlab;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/**
 * SimLab shell. All simulations live in the GitHub repo under web/.
 * On launch the app asks GitHub for the newest commit, then serves every page
 * from raw.githubusercontent.com at that exact commit, caching files on the
 * phone so everything keeps working offline. New sims = push to the repo.
 */
public class MainActivity extends Activity {

    /** Bump together with versionCode in app/build.gradle. */
    static final int SHELL_VERSION = 2;

    static final String REPO = "hammondchristian07-sketch/simlab";
    static final String BRANCH = "main";
    /** Reserved Android host: never resolves on the internet, gives pages a stable https origin. */
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/";

    private WebView web;
    private SharedPreferences prefs;
    private volatile String sha;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#0b0d14"));
        w.setNavigationBarColor(Color.parseColor("#0b0d14"));
        prefs = getSharedPreferences("simlab", MODE_PRIVATE);
        sha = prefs.getString("sha", null);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#05060a"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE); // our own cache handles offline
        s.setSupportZoom(false);
        s.setUserAgentString(s.getUserAgentString() + " SimLabShell/" + SHELL_VERSION);
        web.addJavascriptInterface(new Bridge(), "SimLabShell");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                return serve(u.getPath());
            }
        });

        // Show cached content right away, then check GitHub for a newer commit.
        if (sha != null) web.loadUrl(HOME);
        checkForUpdates(false);
    }

    /** Ask GitHub for the newest commit; reload if it changed (or always, if forced). */
    private void checkForUpdates(boolean forceReload) {
        new Thread(() -> {
            String latest = fetchLatestSha();
            runOnUiThread(() -> {
                boolean changed = latest != null && !latest.equals(sha);
                if (changed) {
                    if (sha != null) prefs.edit().putString("prevSha", sha).apply();
                    sha = latest;
                    prefs.edit().putString("sha", sha).apply();
                }
                String url = web.getUrl();
                boolean onHome = url != null && url.contains(HOST);
                if (sha == null) web.loadUrl("file:///android_asset/offline.html");
                else if (!onHome) web.loadUrl(HOME);
                else if (changed || forceReload) web.reload();
            });
        }).start();
    }

    /** Resolve a path under web/ at the current commit, from disk cache or GitHub. */
    private WebResourceResponse serve(String path) {
        if (path == null || path.isEmpty()) path = "/";
        if (path.endsWith("/")) path = path + "index.html";
        path = path.replace("..", "");
        String cur = sha != null ? sha : BRANCH;
        byte[] data = readCache(cur, path);
        if (data == null) {
            data = download("https://raw.githubusercontent.com/" + REPO + "/" + cur + "/web" + path);
            if (data != null && sha != null) writeCache(cur, path, data);
        }
        if (data == null) {
            String prev = prefs.getString("prevSha", null);
            if (prev != null) data = readCache(prev, path);
        }
        if (data == null) {
            WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream("Not found".getBytes()));
            r.setStatusCodeAndReasonPhrase(404, "Not Found");
            return r;
        }
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "no-store");
        String mime = mime(path);
        boolean text = mime.startsWith("text") || mime.contains("json") || mime.contains("javascript") || mime.contains("svg");
        return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", h, new ByteArrayInputStream(data));
    }

    private static String mime(String p) {
        p = p.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        return "application/octet-stream";
    }

    private File cacheFile(String commit, String path) {
        return new File(new File(getFilesDir(), "web/" + commit), path);
    }

    private byte[] readCache(String commit, String path) {
        File f = cacheFile(commit, path);
        if (!f.exists()) return null;
        try (InputStream in = new FileInputStream(f)) { return readAll(in); } catch (Exception e) { return null; }
    }

    private void writeCache(String commit, String path, byte[] data) {
        try {
            File f = cacheFile(commit, path);
            f.getParentFile().mkdirs();
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
        } catch (Exception ignored) {}
    }

    private static byte[] download(String url) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) { return readAll(in); }
        } catch (Exception e) { return null; }
    }

    private static String fetchLatestSha() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + REPO + "/commits/" + BRANCH).openConnection();
            c.setRequestProperty("Accept", "application/vnd.github.sha");
            c.setConnectTimeout(6000); c.setReadTimeout(6000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                String s = new String(readAll(in)).trim();
                return s.matches("[0-9a-f]{40}") ? s : null;
            }
        } catch (Exception e) { return null; }
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384]; int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }

    /** Exposed to page JavaScript as window.SimLabShell. */
    class Bridge {
        @JavascriptInterface public int version() { return SHELL_VERSION; }
        @JavascriptInterface public String commit() { return sha == null ? "" : sha; }
        @JavascriptInterface public void checkForUpdates() { runOnUiThread(() -> MainActivity.this.checkForUpdates(true)); }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
