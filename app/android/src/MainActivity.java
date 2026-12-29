package mx.malla.prueba;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Muestra la PWA incluida en el APK: sus archivos salen de assets/, no de internet. */
public class MainActivity extends Activity {
    /** Dominio que Google reserva para servir archivos locales; nunca sale a internet. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final int LOCATION_REQUEST = 1;
    private static final int PHOTO_REQUEST = 2;
    private static final int NOTICE_REQUEST = 3;
    /** Pantalla que abre una notificación. */
    static final String ROUTE = "route";

    private WebView web;
    private String locationOrigin;
    private GeolocationPermissions.Callback locationCallback;
    private ValueCallback<Uri[]> photoCallback;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        web = new WebView(this);
        root.addView(web);
        setContentView(root);
        keepClearOfSystemBars(root);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        // Solo lo ve la app incluida: los enlaces externos se abren fuera de este WebView.
        web.addJavascriptInterface(new Bridge(), "MallaAndroid");

        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return localFile(request.getUrl());
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return localFile(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (HOST.equals(request.getUrl().getHost())) return false;
                // Afuera solo páginas web: nada de enlaces que abran partes internas del teléfono.
                if (!"https".equals(request.getUrl().getScheme())) return true;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                } catch (ActivityNotFoundException ignored) {
                    // No hay app para abrir ese enlace.
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (photoCallback != null) photoCallback.onReceiveValue(null);
                photoCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("image/*");
                try {
                    startActivityForResult(pick, PHOTO_REQUEST);
                } catch (ActivityNotFoundException missing) {
                    photoCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(
                    String origin, GeolocationPermissions.Callback callback) {
                if (!HOST.equals(Uri.parse(origin).getHost())) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocation()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                locationOrigin = origin;
                locationCallback = callback;
                requestPermissions(
                        new String[] {
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                        },
                        LOCATION_REQUEST);
            }
        });

        NoticeJob.keepGoing(this);
        if (openLogin(getIntent()) || openRoute(getIntent())) return;
        if (state == null || web.restoreState(state) == null) {
            web.loadUrl("https://" + HOST + "/");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!openLogin(intent)) openRoute(intent);
    }

    /**
     * Le pasa a la app web la respuesta de Google. El código solo sirve junto con la clave que
     * guardó este mismo WebView, así que otra app no gana nada con interceptarlo.
     */
    private boolean openLogin(Intent intent) {
        Uri link = intent.getData();
        if (link == null || !"mx.malla.prueba".equals(link.getScheme())) return false;
        // Si Android recrea la pantalla no se vuelve a usar el mismo código.
        intent.setData(null);
        String query = link.getEncodedQuery();
        web.loadUrl("https://" + HOST + "/" + (query == null ? "" : "?" + query));
        return true;
    }

    /** Otras apps también pueden abrir esta pantalla: solo se aceptan direcciones internas de Malla. */
    private boolean openRoute(Intent intent) {
        String route = intent.getStringExtra(ROUTE);
        if (route == null) return false;
        intent.removeExtra(ROUTE);
        if (!route.matches("#/[a-z-]{1,30}(/[A-Za-z0-9._-]{1,60})?")) return false;
        web.loadUrl("https://" + HOST + "/" + route);
        return true;
    }

    @Override
    protected void onStart() {
        super.onStart();
        NoticeJob.appVisible = true;
    }

    @Override
    protected void onStop() {
        NoticeJob.appVisible = false;
        super.onStop();
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PHOTO_REQUEST || photoCallback == null) return;
        photoCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        photoCallback = null;
    }

    private final class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND)
                    .setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }

        /** "off", "blocked" (Android no deja mostrarlos) u "on". */
        @JavascriptInterface
        public String notices() {
            if (!NoticeJob.isOn(MainActivity.this)) return "off";
            return NoticeJob.isAllowed(MainActivity.this) ? "on" : "blocked";
        }

        @JavascriptInterface
        public void startNotices(String server, String key, String device) {
            if (!server.startsWith("https://")) return;
            NoticeJob.start(MainActivity.this, server, key, device);
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && !NoticeJob.isAllowed(MainActivity.this)) {
                    requestPermissions(
                            new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTICE_REQUEST);
                }
            });
        }

        /** Regresa la clave que tenía, para que el servidor también la olvide. */
        @JavascriptInterface
        public String stopNotices() {
            String device = NoticeJob.saved(MainActivity.this).getString("device", "");
            NoticeJob.stop(MainActivity.this);
            return device;
        }

        @JavascriptInterface
        public void clearNotices() {
            NoticeJob.clear(MainActivity.this);
        }

        @JavascriptInterface
        public void openNoticeSettings() {
            Intent settings = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            runOnUiThread(() -> startActivity(settings));
        }
    }

    private boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == NOTICE_REQUEST) {
            // La pantalla de avisos vuelve a preguntar cómo quedó.
            web.evaluateJavascript("window.dispatchEvent(new Event('malla-avisos'))", null);
        }
        if (code != LOCATION_REQUEST || locationCallback == null) return;
        locationCallback.invoke(locationOrigin, hasLocation(), false);
        locationCallback = null;
    }

    private void keepClearOfSystemBars(View root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars()
                            | WindowInsets.Type.displayCutout()
                            | WindowInsets.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
        int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        getWindow().getDecorView().getWindowInsetsController().setSystemBarsAppearance(light, light);
    }

    /** null deja pasar la petición a internet (mosaicos del mapa). */
    private WebResourceResponse localFile(Uri url) {
        if (!HOST.equals(url.getHost())) return null;
        String path = url.getPath();
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        try {
            return new WebResourceResponse(mimeOf(path), null, 200, "OK",
                    Collections.singletonMap("Cache-Control", "no-cache"),
                    getAssets().open("www" + path));
        } catch (IOException missing) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String mimeOf(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js":
            case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "webp": return "image/webp";
            case "woff2": return "font/woff2";
            default: return "text/plain";
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
