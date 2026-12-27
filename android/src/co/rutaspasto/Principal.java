package co.rutaspasto;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/** Muestra la app guardada en assets/. El origen https://app.rutaspasto.invalid es interno: nunca sale a la red. */
public class Principal extends Activity {
  private static final String ORIGEN = "https://app.rutaspasto.invalid/";
  private WebView web;
  private GeolocationPermissions.Callback pendiente;
  private String origenPendiente;

  @Override protected void onCreate(Bundle estado) {
    super.onCreate(estado);
    web = new WebView(this);
    web.setBackgroundColor(0xFF222A2A);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setGeolocationEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!u.toString().startsWith(ORIGEN)) return vacia();
        String ruta = u.getPath() == null || u.getPath().equals("/") ? "index.html" : u.getPath().substring(1);
        try {
          InputStream in = getAssets().open(ruta);
          return new WebResourceResponse(tipo(ruta), "utf-8", in);
        } catch (IOException e) { return vacia(); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (u.toString().startsWith(ORIGEN)) return false;
        String esquema = u.getScheme();
        if ("tel".equals(esquema) || "mailto".equals(esquema)) {
          try { startActivity(new Intent("tel".equals(esquema) ? Intent.ACTION_DIAL : Intent.ACTION_SENDTO, u)); } catch (Exception e) { /* no hay app para abrirlo */ }
        }
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onGeolocationPermissionsShowPrompt(String origen, GeolocationPermissions.Callback cb) {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) { cb.invoke(origen, true, false); return; }
        pendiente = cb; origenPendiente = origen;
        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
      }
    });
    setContentView(web);
    if (Build.VERSION.SDK_INT >= 30) {
      web.setOnApplyWindowInsetsListener((v, i) -> {
        Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        ((android.view.ViewGroup.MarginLayoutParams) v.getLayoutParams()).setMargins(b.left, b.top, b.right, b.bottom);
        v.requestLayout();
        return WindowInsets.CONSUMED;
      });
    }
    getWindow().getDecorView().setBackgroundColor(0xFF1A2121);
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::atras);
    if (estado != null) web.restoreState(estado); else web.loadUrl(ORIGEN + "index.html");
  }
  private void atras() { if (web.canGoBack()) web.goBack(); else finish(); }
  @Override public void onBackPressed() { atras(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
    if (pendiente == null) return;
    boolean ok = false; for (int x : r) ok |= x == PackageManager.PERMISSION_GRANTED;
    pendiente.invoke(origenPendiente, ok, false); pendiente = null;
  }
  private static WebResourceResponse vacia() {
    return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", Collections.<String, String>emptyMap(), new java.io.ByteArrayInputStream(new byte[0]));
  }
  private static String tipo(String r) {
    if (r.endsWith(".html")) return "text/html"; if (r.endsWith(".js")) return "text/javascript"; if (r.endsWith(".css")) return "text/css";
    if (r.endsWith(".png")) return "image/png"; if (r.endsWith(".woff2")) return "font/woff2"; if (r.endsWith(".webmanifest")) return "application/manifest+json";
    return "application/octet-stream";
  }
}
