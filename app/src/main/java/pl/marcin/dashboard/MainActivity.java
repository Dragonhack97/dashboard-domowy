package pl.marcin.dashboard;

import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothProfile;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Set;

/**
 * Dashboard Domowy – pełnoekranowa przeglądarka dla dashboardu na tablet.
 * Dashboard (assets/dashboard.html) woła metody obiektu window.Android.
 */
public class MainActivity extends Activity {

    private static final String YT_PKG = "com.google.android.youtube";
    private WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file:")) return false;
                openExternal(url);
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("file:///android_asset/dashboard.html");
        hideSystemBars();
    }

    // ---------- pełny ekran ----------

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 19) {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); web.resumeTimers(); }
        hideSystemBars();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        // Tryb kiosku: przycisk Wstecz nic nie robi. Wyjście: ⚙ → „Zamknij aplikację”.
    }

    // ---------- pomocnicze ----------

    private void js(final String code) {
        main.post(new Runnable() {
            @Override public void run() {
                if (Build.VERSION.SDK_INT >= 19) web.evaluateJavascript(code, null);
                else web.loadUrl("javascript:" + code);
            }
        });
    }

    private void report(boolean ok, String msg) {
        js("window.onSoundbarResult && window.onSoundbarResult(" + ok + "," + JSONObject.quote(msg) + ")");
    }

    private void openExternal(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
            else i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            // brak aplikacji do otwarcia – ignorujemy
        }
    }

    // ---------- Bluetooth: łączenie z soundbarem (A2DP) ----------

    private void connectA2dp(final String address) {
        final BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
        if (ad == null) { report(false, "Ten tablet nie ma Bluetooth"); return; }
        if (address == null || address.length() < 11) { report(false, "Nie wybrano soundbara (⚙ → Soundbar)"); return; }

        if (!ad.isEnabled()) {
            report(true, "Włączam Bluetooth…");
            ad.enable();
            waitForBluetooth(ad, address, 0);
            return;
        }
        doConnect(ad, address);
    }

    private void waitForBluetooth(final BluetoothAdapter ad, final String address, final int tries) {
        main.postDelayed(new Runnable() {
            @Override public void run() {
                if (ad.getState() == BluetoothAdapter.STATE_ON) doConnect(ad, address);
                else if (tries < 20) waitForBluetooth(ad, address, tries + 1);
                else report(false, "Nie udało się włączyć Bluetooth");
            }
        }, 500);
    }

    private void doConnect(final BluetoothAdapter ad, final String address) {
        final BluetoothDevice dev;
        try {
            dev = ad.getRemoteDevice(address);
        } catch (Exception e) {
            report(false, "Błędny adres urządzenia"); return;
        }
        ad.cancelDiscovery();
        boolean started = ad.getProfileProxy(this, new BluetoothProfile.ServiceListener() {
            @Override
            public void onServiceConnected(int profile, final BluetoothProfile proxy) {
                try {
                    List<BluetoothDevice> connected = proxy.getConnectedDevices();
                    if (connected.contains(dev)) {
                        report(true, "Soundbar już połączony 🔊");
                        ad.closeProfileProxy(BluetoothProfile.A2DP, proxy);
                        return;
                    }
                    // rozłącz inne głośniki, żeby dźwięk poszedł na soundbar
                    Method disc = proxy.getClass().getMethod("disconnect", BluetoothDevice.class);
                    for (BluetoothDevice other : connected) disc.invoke(proxy, other);

                    Method m = proxy.getClass().getMethod("connect", BluetoothDevice.class);
                    Object r = m.invoke(proxy, dev);
                    if (r instanceof Boolean && !((Boolean) r)) {
                        report(false, "Soundbar odrzucił połączenie – czy jest włączony?");
                        ad.closeProfileProxy(BluetoothProfile.A2DP, proxy);
                        return;
                    }
                    report(true, "Łączę z soundbarem…");
                    checkConnected(ad, proxy, dev, 0);
                } catch (Exception e) {
                    report(false, "Nie mogę połączyć: " + e.getClass().getSimpleName());
                    ad.closeProfileProxy(BluetoothProfile.A2DP, proxy);
                }
            }

            @Override
            public void onServiceDisconnected(int profile) { }
        }, BluetoothProfile.A2DP);
        if (!started) report(false, "Usługa audio Bluetooth niedostępna");
    }

    private void checkConnected(final BluetoothAdapter ad, final BluetoothProfile proxy,
                                final BluetoothDevice dev, final int tries) {
        main.postDelayed(new Runnable() {
            @Override public void run() {
                int st = proxy.getConnectionState(dev);
                if (st == BluetoothProfile.STATE_CONNECTED) {
                    report(true, "Połączono z soundbarem 🔊");
                    ad.closeProfileProxy(BluetoothProfile.A2DP, proxy);
                } else if (tries < 12) {
                    checkConnected(ad, proxy, dev, tries + 1);
                } else {
                    report(false, "Brak połączenia – włącz soundbar i spróbuj ponownie");
                    ad.closeProfileProxy(BluetoothProfile.A2DP, proxy);
                }
            }
        }, 1000);
    }

    // ---------- most JavaScript ↔ Android ----------

    private class Bridge {

        @JavascriptInterface
        public String version() { return "1.0"; }

        @JavascriptInterface
        public String getPairedDevices() {
            JSONArray arr = new JSONArray();
            try {
                BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                if (ad == null) return "[]";
                Set<BluetoothDevice> set = ad.getBondedDevices();
                if (set == null) return "[]";
                for (BluetoothDevice d : set) {
                    JSONObject o = new JSONObject();
                    o.put("name", d.getName() == null ? d.getAddress() : d.getName());
                    o.put("address", d.getAddress());
                    BluetoothClass c = d.getBluetoothClass();
                    o.put("audio", c != null && c.getMajorDeviceClass() == BluetoothClass.Device.Major.AUDIO_VIDEO);
                    arr.put(o);
                }
            } catch (Exception e) {
                return "[]";
            }
            return arr.toString();
        }

        @JavascriptInterface
        public boolean isBluetoothOn() {
            BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
            return ad != null && ad.isEnabled();
        }

        @JavascriptInterface
        public void connectSoundbar(final String address) {
            main.post(new Runnable() { @Override public void run() { connectA2dp(address); } });
        }

        @JavascriptInterface
        public void openBluetoothSettings() {
            try {
                Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (ActivityNotFoundException e) { /* brak */ }
        }

        @JavascriptInterface
        public void openYouTube() {
            Intent i = getPackageManager().getLaunchIntentForPackage(YT_PKG);
            if (i != null) {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } else {
                openExternal("https://m.youtube.com");
            }
        }

        @JavascriptInterface
        public void setBrightness(final float value) {
            // value: 0.0–1.0, albo ujemne = jasność systemowa
            main.post(new Runnable() {
                @Override public void run() {
                    WindowManager.LayoutParams lp = getWindow().getAttributes();
                    lp.screenBrightness = value < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : value;
                    getWindow().setAttributes(lp);
                }
            });
        }

        @JavascriptInterface
        public void reload() {
            main.post(new Runnable() { @Override public void run() { web.reload(); } });
        }

        @JavascriptInterface
        public void exitApp() {
            main.post(new Runnable() { @Override public void run() { finishAndRemoveTaskCompat(); } });
        }
    }

    private void finishAndRemoveTaskCompat() {
        if (Build.VERSION.SDK_INT >= 21) finishAndRemoveTask();
        else finish();
    }
}
