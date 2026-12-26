package pl.marcin.stado;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;

/** Stado – ewidencja stada bydła mlecznego. Interfejs w assets/stado.html. */
public class MainActivity extends Activity {

    private static final int REQ_FILE = 11;
    private static final int REQ_CAM = 12;
    private File camFile;
    private static final int REQ_PERM = 12;
    private WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> fileCb;
    private String pendName, pendText;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(0xFF24482D);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        if (Build.VERSION.SDK_INT >= 21) s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                if (pendingCow != null) { openCow(pendingCow); pendingCow = null; }
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { /* brak */ }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb; camFile = null;
                String[] acc = p.getAcceptTypes();
                boolean img = acc != null && acc.length > 0 && acc[0] != null && acc[0].startsWith("image");
                if (img && p.isCaptureEnabled()) {
                    try {
                        File dir = new File(getCacheDir(), "foto"); dir.mkdirs();
                        camFile = new File(dir, "foto_" + System.currentTimeMillis() + ".jpg");
                        Uri out = Uri.parse("content://" + getPackageName() + ".foto/" + camFile.getName());
                        Intent c = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                        c.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, out);
                        c.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        c.setClipData(android.content.ClipData.newRawUri("foto", out));
                        startActivityForResult(c, REQ_CAM);
                        return true;
                    } catch (Exception e) { camFile = null; /* brak aparatu – otwórz galerię */ }
                }
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(img ? "image/*" : "*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, img ? "Wybierz zdjęcie" : "Wybierz plik"), REQ_FILE);
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        Alerty.kanal(this);
        web.loadUrl("file:///android_asset/stado.html");
        pendingCow = getIntent() != null ? getIntent().getStringExtra("cow") : null;
    }

    private String pendingCow;

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        String cow = it.getStringExtra("cow");
        if (cow != null) openCow(cow);
    }

    private void openCow(final String id) {
        main.postDelayed(new Runnable() { @Override public void run() {
            web.evaluateJavascript("window.openCow && window.openCow(" + org.json.JSONObject.quote(id) + ")", null);
        } }, 400);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_CREATE) {
            if (res == RESULT_OK && data != null && data.getData() != null) writeTo(data.getData());
            else { pendName = null; pendText = null; }
            return;
        }
        if (req == REQ_CAM && fileCb != null) {
            Uri[] r = null;
            if (res == RESULT_OK && camFile != null && camFile.exists() && camFile.length() > 0) r = new Uri[]{Uri.fromFile(camFile)};
            fileCb.onReceiveValue(r);
            fileCb = null;
            return;
        }
        if (req == REQ_FILE && fileCb != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null && data.getData() != null) r = new Uri[]{data.getData()};
            fileCb.onReceiveValue(r);
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack && window.onBack()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if (!"true".equals(v)) MainActivity.super.onBackPressed();
            }
        });
    }

    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }

    // ---------- zapis pliku: systemowe okno „Zapisz jako” (działa na każdym Androidzie) ----------
    private static final int REQ_CREATE = 13;
    private void saveFile(String name, String text) {
        pendName = name; pendText = text;
        if (Build.VERSION.SDK_INT >= 19) {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(name.endsWith(".json") ? "application/json" : "text/csv");
            i.putExtra(Intent.EXTRA_TITLE, name);
            try { startActivityForResult(i, REQ_CREATE); return; } catch (Exception e) { /* brak – stara metoda */ }
        }
        saveLegacy(name, text);
    }

    private void writeTo(Uri uri) {
        try {
            OutputStream os = getContentResolver().openOutputStream(uri);
            OutputStreamWriter w = new OutputStreamWriter(os, "UTF-8");
            w.write("\ufeff");
            w.write(pendText);
            w.close();
            toast("Zapisano: " + pendName);
        } catch (Exception e) {
            toast("Nie udało się zapisać pliku");
        }
        pendName = null; pendText = null;
    }

    private void saveLegacy(String name, String text) {
        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT <= 28
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_PERM);
            return;
        }
        try {
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, name);
            OutputStreamWriter w = new OutputStreamWriter(new FileOutputStream(f), "UTF-8");
            w.write("\ufeff");
            w.write(text);
            w.close();
            toast("Zapisano w Pobrane: " + name);
        } catch (Exception e) {
            toast("Nie udało się zapisać pliku");
        }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        if (req == REQ_PERM && pendName != null) {
            String n = pendName, t = pendText; pendName = null; pendText = null;
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) saveLegacy(n, t);
            else toast("Brak zgody na zapis plików");
        }
    }

    private void toast(final String m) {
        main.post(new Runnable() { @Override public void run() { Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show(); } });
    }

    private class Bridge {
        @JavascriptInterface
        public void shareText(final String name, final String text, String mime) {
            main.post(new Runnable() { @Override public void run() { saveFile(name, text); } });
        }

        @JavascriptInterface
        public void print(final String title) {
            main.post(new Runnable() { @Override public void run() {
                try {
                    android.print.PrintManager pm = (android.print.PrintManager) getSystemService(PRINT_SERVICE);
                    pm.print(title, web.createPrintDocumentAdapter(title), null);
                } catch (Exception e) { toast("Drukowanie niedostępne"); }
            } });
        }

        @JavascriptInterface
        public void scheduleAlerts(String json) {
            Alerty.zaplanuj(MainActivity.this, json);
        }

        @JavascriptInterface
        public void setKeepScreenOn(final boolean on) {
            main.post(new Runnable() {
                @Override public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }
    }
}
