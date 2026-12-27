package io.github.kavesh;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Shows the game, which is packed inside the app. No page from the internet is ever loaded into this
 * window: requests are answered from the app's own files, and everything else is refused.
 */
public class MainActivity extends Activity {
  // A name Google reserves for apps' own files; it does not exist on the internet.
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final String CSP = "default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline';"
      + " font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob: mediastream:; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-src 'none';"
      + " connect-src 'self' data: blob: wss://broker.emqx.io:8084 wss://broker.hivemq.com:8884 wss://test.mosquitto.org:8081";
  static final int ASK_CAMERA = 1;
  WebView web;
  PermissionRequest waiting;
  static long lastCrash = -60000;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    WebView.setWebContentsDebuggingEnabled(false);
    web = new WebView(this);
    web.setBackgroundColor(0xFFF6ECD8);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setGeolocationEnabled(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setSupportZoom(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "KavEshApp");
    web.setWebViewClient(new Files());
    web.setWebChromeClient(new Camera());
    setContentView(web);
    web.loadUrl(address(getIntent()));
  }

  /** The start page, plus a game code when the app was opened from an invitation link. */
  static String address(Intent i) {
    Uri u = i == null ? null : i.getData();
    if (u == null || !u.isHierarchical()) return HOME;
    String r = u.getQueryParameter("r"), b = u.getQueryParameter("b");
    if (r == null || !r.matches("[A-Za-z0-9]{4,6}")) return HOME;
    return HOME + "?r=" + r + (b != null && b.matches("[0-2]") ? "&b=" + b : "");
  }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    String a = address(i);
    if (!a.equals(HOME)) web.loadUrl(a);
  }

  static boolean ours(Uri u) { return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort() == -1; }

  class Files extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
      Uri u = q.getUrl();
      String p = u.getPath();
      if (!ours(u) || p == null || p.contains("..")) return refuse();
      if (p.equals("/")) p = "/index.html";
      try {
        Map<String, String> h = new HashMap<>();
        h.put("Content-Security-Policy", CSP);
        h.put("X-Content-Type-Options", "nosniff");
        h.put("Referrer-Policy", "no-referrer");
        h.put("Cache-Control", "no-cache");
        String t = type(p);
        return new WebResourceResponse(t, t.startsWith("text/") ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p));
      } catch (IOException e) { return refuse(); }
    }
    WebResourceResponse refuse() {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }
    String type(String p) {
      if (p.endsWith(".html")) return "text/html";
      if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
      if (p.endsWith(".css")) return "text/css";
      if (p.endsWith(".wasm")) return "application/wasm";
      if (p.endsWith(".png")) return "image/png";
      if (p.endsWith(".woff2")) return "font/woff2";
      if (p.endsWith(".webmanifest")) return "application/manifest+json";
      return "application/octet-stream";
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return !ours(q.getUrl()); }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      // the page's process was killed (usually low memory): start it again, but never in an endless loop
      long t = SystemClock.elapsedRealtime();
      if (t - lastCrash < 20000) finish(); else recreate();
      lastCrash = t;
      return true;
    }
  }

  class Camera extends WebChromeClient {
    @Override public void onPermissionRequest(PermissionRequest q) {
      String[] r = q.getResources();
      if (!ours(q.getOrigin()) || r.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r[0])) { q.deny(); return; }
      if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { q.grant(r); return; }
      if (waiting != null) waiting.deny();
      waiting = q;
      requestPermissions(new String[] { Manifest.permission.CAMERA }, ASK_CAMERA);
    }
    @Override public void onPermissionRequestCanceled(PermissionRequest q) { if (waiting == q) waiting = null; }
  }

  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    PermissionRequest q = waiting;
    waiting = null;
    if (code != ASK_CAMERA || q == null) return;
    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) q.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
    else q.deny();
  }

  /** The only two things the game can ask of the phone through the app. */
  class Bridge {
    @JavascriptInterface public void share(String text) {
      if (text == null || text.length() > 500) return;
      runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
    }
    @JavascriptInterface public void landscape(boolean on) {
      runOnUiThread(() -> setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED));
    }
  }

  @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }

  @SuppressWarnings("deprecation") void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getInsetsController();
      if (c == null) return;
      c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      c.hide(WindowInsets.Type.systemBars());
    } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @SuppressWarnings("deprecation") @Override public void onBackPressed() {
    web.evaluateJavascript("window.kaBack ? kaBack() : false", v -> { if (!"true".equals(v)) finish(); });
  }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() {
    if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
    web.destroy();
    super.onDestroy();
  }
}
