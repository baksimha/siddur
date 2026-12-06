package com.baksimha.siddur;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#3B82F6"));
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new AppStore(this, getSharedPreferences("place", MODE_PRIVATE)), "AppStore");
        setContentView(web);
        // after an app update, drop the WebView cache so the new app code is used, not the old cached one
        int vc = 0;
        try { vc = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { /* ignore */ }
        SharedPreferences prefs = getSharedPreferences("app", MODE_PRIVATE);
        boolean updated = prefs.getInt("versionCode", -1) != vc;
        if (updated) {
            web.clearCache(true);
            prefs.edit().putInt("versionCode", vc).apply();
        }
        if (savedInstanceState != null && !updated) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/www/index.html?v=" + vc);
    }

    @Override
    protected void onPause() {
        // remember where the reader is; on return the page decides: same place within 3 minutes, otherwise home
        web.evaluateJavascript("window.__hide && window.__hide()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.__resume && window.__resume()", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        // the page goes up one level (prayer -> list -> home); only on the home page does Back leave the app
        web.evaluateJavascript("window.__back ? window.__back() : 'exit'", (r) -> {
            if (r == null || r.contains("exit")) finish();
        });
    }

    /** Small key-value store for the page; commit() writes at once, so the place survives the app being closed. */
    static class AppStore {
        private final SharedPreferences p;
        private final Activity a;
        AppStore(Activity a, SharedPreferences p) { this.a = a; this.p = p; }
        /** Vibrate for a number of minutes (asked when a prayer is opened); false if the phone did not allow it. */
        @JavascriptInterface public boolean vibrateFor(int minutes) { return RingerReceiver.vibrateFor(a, minutes); }
        /** Do Not Disturb for a number of minutes; false if the user has not allowed the app to set it. */
        @JavascriptInterface public boolean dndFor(int minutes) { return RingerReceiver.dndFor(a, minutes); }
        /** Whether Do Not Disturb is on now (any mode other than "all notifications"). */
        @JavascriptInterface public boolean dndOn() {
            android.app.NotificationManager nm = (android.app.NotificationManager) a.getSystemService(android.content.Context.NOTIFICATION_SERVICE);
            return nm != null && nm.getCurrentInterruptionFilter() != android.app.NotificationManager.INTERRUPTION_FILTER_ALL;
        }
        /** Whether the user has allowed this app to turn Do Not Disturb on and off. */
        @JavascriptInterface public boolean dndAllowed() { return RingerReceiver.dndAllowed(a); }
        /** Opens the system screen where the user allows the app to use Do Not Disturb. */
        @JavascriptInterface public void askDndAccess() {
            a.runOnUiThread(() -> {
                try { a.startActivity(new android.content.Intent(android.provider.Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)); } catch (Exception e) { /* not on this phone */ }
            });
        }
        /** Ring again now, ending the vibrate time early. */
        @JavascriptInterface public void ringAgain() { RingerReceiver.restore(a); }
        /** Until when the phone is on vibrate by this app (ms since 1970), or 0. */
        @JavascriptInterface public String vibrateUntil() { return String.valueOf(RingerReceiver.until(a)); }
        /** The current ringer: 0 silent, 1 vibrate, 2 normal. */
        @JavascriptInterface public int ringerMode() {
            android.media.AudioManager am = (android.media.AudioManager) a.getSystemService(android.content.Context.AUDIO_SERVICE);
            return am == null ? 2 : am.getRingerMode();
        }
        /** The screen stays on while a prayer or a book is open (the page asks; it lets go on other pages). */
        @JavascriptInterface public void keepOn(boolean on) {
            a.runOnUiThread(() -> {
                if (on) a.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else a.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface public void set(String k, String v) { p.edit().putString(k, v).commit(); }
        @JavascriptInterface public String get(String k) { return p.getString(k, null); }
    }
}
