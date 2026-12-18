package tr.local.gnotakip;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** Tek ekranlı kabuk: internet izni, servis ve alıcı yok; arka planda iş yapmaz. */
public class MainActivity extends Activity {
    private static final int PICK = 1, CREATE = 2, MAX_BYTES = 1024 * 1024;
    private static final int BG = Color.rgb(14, 13, 18);

    private WebView web;
    private String pendingExport;
    private volatile String insets = "0,0";

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null) pendingExport = saved.getString("export");

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // uygulama dışına hiçbir sayfa açılmaz
            }
        });

        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets w) {
                int top, bottom, left, right, keyboard = 0;
                if (Build.VERSION.SDK_INT >= 30) {
                    Insets bars = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    top = bars.top; bottom = bars.bottom; left = bars.left; right = bars.right;
                    keyboard = w.getInsets(WindowInsets.Type.ime()).bottom;
                } else {
                    top = w.getSystemWindowInsetTop(); bottom = w.getSystemWindowInsetBottom();
                    left = w.getSystemWindowInsetLeft(); right = w.getSystemWindowInsetRight();
                }
                v.setPadding(left, 0, right, keyboard);
                float d = getResources().getDisplayMetrics().density;
                int t = Math.round(top / d), b = keyboard > 0 ? 0 : Math.round(bottom / d);
                insets = t + "," + b;
                js("window.app&&app.setInsets(" + insets + ")");
                return w;
            }
        });

        setContentView(root);
        web.loadUrl("file:///android_asset/index.html");
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    private final class Bridge {
        @JavascriptInterface
        public String getInsets() {
            return insets;
        }

        @JavascriptInterface
        public void copyText(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ClipboardManager c = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    c.setPrimaryClip(ClipData.newPlainText("GNO Takip", text));
                }
            });
        }

        @JavascriptInterface
        public void pickImport() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                    try { startActivityForResult(i, PICK); }
                    catch (ActivityNotFoundException e) { js("app.importFailed()"); }
                }
            });
        }

        @JavascriptInterface
        public void exportFile(final String name, final String content) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingExport = content;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                            .putExtra(Intent.EXTRA_TITLE, name);
                    try { startActivityForResult(i, CREATE); }
                    catch (ActivityNotFoundException e) { js("app.exportDone(false)"); }
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (request == PICK) {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > MAX_BYTES) throw new IllegalStateException("too big");
                }
                js("app.importText(" + JSONObject.quote(out.toString("UTF-8")) + ")");
            } catch (Exception e) {
                js("app.importFailed()");
            }
        } else if (request == CREATE && pendingExport != null) {
            boolean ok = false;
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                out.write(pendingExport.getBytes("UTF-8"));
                ok = true;
            } catch (Exception e) {
                ok = false;
            }
            pendingExport = null;
            js("app.exportDone(" + ok + ")");
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("export", pendingExport);
    }

    // Ekrandan çıkınca WebView tamamen durur: zamanlayıcı ve animasyon çalışmaz.
    @Override
    protected void onPause() {
        web.onPause();
        web.pauseTimers();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.app?app.back():false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finishAndRemoveTask(); // ana ekranda geri = tamamen kapat
            }
        });
    }

    @Override
    protected void onDestroy() {
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
