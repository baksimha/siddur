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
        // a reminder that was tapped opens its page
        String hash = getIntent() != null ? getIntent().getStringExtra("hash") : null;
        if (savedInstanceState != null && !updated && (hash == null || hash.isEmpty())) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/www/index.html?v=" + vc + (hash != null && hash.startsWith("#") ? hash : ""));
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        String hash = intent.getStringExtra("hash");
        if (hash != null && hash.matches("#[A-Za-z0-9._-]+")) web.evaluateJavascript("location.hash='" + hash + "'", null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == 8) {
            boolean ok = results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (ok) locateNow(); else js("window.__loc && window.__loc(null, null, 'denied')");
            return;
        }
        web.evaluateJavascript("window.__notifPerm && window.__notifPerm()", null);
    }

    /* ---- backup file: save with the phone's own "save as", open with its file picker ---- */
    private String backupText;
    void backupSave(String name, String text) {
        backupText = text;
        runOnUiThread(() -> {
            android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(android.content.Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(android.content.Intent.EXTRA_TITLE, name);
            try { startActivityForResult(i, 31); } catch (Exception e) { js("window.__backupSaved && window.__backupSaved(false)"); }
        });
    }
    void backupOpen() {
        runOnUiThread(() -> {
            android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(android.content.Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(i, 32); } catch (Exception e) { /* no file picker */ }
        });
    }
    @Override
    protected void onActivityResult(int code, int result, android.content.Intent data) {
        super.onActivityResult(code, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) { if (code == 31) js("window.__backupSaved && window.__backupSaved(false)"); return; }
        try {
            if (code == 31 && backupText != null) {
                try (java.io.OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) { out.write(backupText.getBytes("UTF-8")); }
                backupText = null;
                js("window.__backupSaved && window.__backupSaved(true)");
            } else if (code == 32) {
                java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                try (java.io.InputStream in = getContentResolver().openInputStream(data.getData())) {
                    byte[] buf = new byte[8192]; int n; long total = 0;
                    while ((n = in.read(buf)) > 0) { b.write(buf, 0, n); total += n; if (total > 5_000_000) break; }
                }
                String text = b.toString("UTF-8");
                js("window.__restore && window.__restore(" + org.json.JSONObject.quote(text) + ")");
            }
        } catch (Exception e) { if (code == 31) js("window.__backupSaved && window.__backupSaved(false)"); else js("window.__restore && window.__restore('')"); }
    }

    void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

    /* ---- where the phone is: for zmanim and the prayer compass ---- */
    private android.location.LocationListener once;
    void locate() {
        if (checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            runOnUiThread(() -> requestPermissions(new String[]{"android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_FINE_LOCATION"}, 8));
            return;
        }
        locateNow();
    }
    @SuppressWarnings("MissingPermission")
    private void locateNow() {
        runOnUiThread(() -> {
            try {
                android.location.LocationManager lm = (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
                android.location.Location best = null;
                for (String pr : lm.getProviders(true)) {
                    android.location.Location l = lm.getLastKnownLocation(pr);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                }
                if (best != null && System.currentTimeMillis() - best.getTime() < 30 * 60000L) { sendLoc(best); return; }
                String pr = lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER) ? android.location.LocationManager.NETWORK_PROVIDER
                        : lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER) ? android.location.LocationManager.GPS_PROVIDER : null;
                if (pr == null) { if (best != null) sendLoc(best); else js("window.__loc && window.__loc(null, null, 'off')"); return; }
                final android.location.Location fallback = best;
                once = new android.location.LocationListener() {
                    @Override public void onLocationChanged(android.location.Location l) { lm.removeUpdates(this); sendLoc(l); }
                    @Override public void onStatusChanged(String p, int s, Bundle b) { }
                    @Override public void onProviderEnabled(String p) { }
                    @Override public void onProviderDisabled(String p) { }
                };
                lm.requestLocationUpdates(pr, 0, 0, once, android.os.Looper.getMainLooper());
                // give up after 20 seconds and use the last known place, if any
                web.postDelayed(() -> {
                    if (once != null) { lm.removeUpdates(once); once = null; if (fallback != null) sendLoc(fallback); else js("window.__loc && window.__loc(null, null, 'timeout')"); }
                }, 20000);
            } catch (Exception e) { js("window.__loc && window.__loc(null, null, 'error')"); }
        });
    }
    private void sendLoc(android.location.Location l) {
        once = null;
        js("window.__loc && window.__loc(" + l.getLatitude() + "," + l.getLongitude() + ")");
    }

    /* ---- the compass: which way the top of the phone points, in degrees from north ---- */
    private android.hardware.SensorEventListener compass;
    void compassStart() {
        runOnUiThread(() -> {
            android.hardware.SensorManager sm = (android.hardware.SensorManager) getSystemService(SENSOR_SERVICE);
            android.hardware.Sensor rv = sm == null ? null : sm.getDefaultSensor(android.hardware.Sensor.TYPE_ROTATION_VECTOR);
            if (rv == null) { js("window.__heading && window.__heading(null)"); return; }
            if (compass != null) return;
            compass = new android.hardware.SensorEventListener() {
                final float[] r = new float[9], o = new float[3];
                long last = 0;
                @Override public void onSensorChanged(android.hardware.SensorEvent e) {
                    long t = System.currentTimeMillis();
                    if (t - last < 80) return;
                    last = t;
                    android.hardware.SensorManager.getRotationMatrixFromVector(r, e.values);
                    android.hardware.SensorManager.getOrientation(r, o);
                    double deg = (Math.toDegrees(o[0]) + 360) % 360;
                    web.evaluateJavascript("window.__heading && window.__heading(" + Math.round(deg * 10) / 10.0 + ")", null);
                }
                @Override public void onAccuracyChanged(android.hardware.Sensor s, int acc) {
                    web.evaluateJavascript("window.__compassAcc && window.__compassAcc(" + acc + ")", null);
                }
            };
            sm.registerListener(compass, rv, android.hardware.SensorManager.SENSOR_DELAY_UI);
        });
    }
    void compassStop() {
        runOnUiThread(() -> {
            if (compass == null) return;
            android.hardware.SensorManager sm = (android.hardware.SensorManager) getSystemService(SENSOR_SERVICE);
            if (sm != null) sm.unregisterListener(compass);
            compass = null;
        });
    }

    @Override
    protected void onPause() {
        compassStop();
        // remember where the reader is; on return the page decides: same place within 3 minutes, otherwise home
        web.evaluateJavascript("window.__hide && window.__hide()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        Updater.resumed(this);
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
        /** Reminders for the coming days, as a JSON list [{id, at, title, text, hash}]; replaces the earlier list. */
        @JavascriptInterface public void schedule(String json) { NotifyReceiver.schedule(a, json); }
        /** Asks where the phone is; the answer comes to window.__loc(lat, lon) or window.__loc(null, null, reason). */
        @JavascriptInterface public void locate() { ((MainActivity) a).locate(); }
        /** Starts / stops sending the compass direction to window.__heading(degrees). */
        @JavascriptInterface public void compassStart() { ((MainActivity) a).compassStart(); }
        @JavascriptInterface public void compassStop() { ((MainActivity) a).compassStop(); }
        /** Downloads and installs a new version from inside the app (progress to window.__upd(percent)). */
        @JavascriptInterface public void installUpdate(String url) { Updater.start((MainActivity) a, url); }
        /** Saves a backup file where the user chooses; the answer comes to window.__backupSaved(ok). */
        @JavascriptInterface public void backupSave(String name, String text) { ((MainActivity) a).backupSave(name, text); }
        /** Lets the user pick a backup file; its text comes to window.__restore(text). */
        @JavascriptInterface public void backupOpen() { ((MainActivity) a).backupOpen(); }
        /** The coming days' zmanim for the home-screen widget. */
        @JavascriptInterface public void widgetData(String json) { ZmanimWidget.save(a, json); }
        /** Drops one scheduled reminder. */
        @JavascriptInterface public void cancelReminder(String id) { NotifyReceiver.cancel(a, id); }
        /** "granted", "denied" (asked and refused) or "ask" (not asked yet). */
        @JavascriptInterface public String notifPermission() {
            if (android.os.Build.VERSION.SDK_INT < 33) return "granted";
            if (a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == android.content.pm.PackageManager.PERMISSION_GRANTED) return "granted";
            return a.getSharedPreferences("app", android.content.Context.MODE_PRIVATE).getBoolean("askedNotif", false) ? "denied" : "ask";
        }
        /** Shows the phone's own question about notifications (Android 13 and up). */
        @JavascriptInterface public void askNotifPermission() {
            a.getSharedPreferences("app", android.content.Context.MODE_PRIVATE).edit().putBoolean("askedNotif", true).apply();
            a.runOnUiThread(() -> {
                if (android.os.Build.VERSION.SDK_INT >= 33) a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
            });
        }
        /** Opens the app's notification settings, for when the permission was refused. */
        @JavascriptInterface public void openNotifSettings() {
            a.runOnUiThread(() -> {
                try {
                    a.startActivity(new android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, a.getPackageName()));
                } catch (Exception e) { /* not on this phone */ }
            });
        }
        /** Opens the phone's map app with a search around a place (nearby synagogues). */
        @JavascriptInterface public void openMap(double lat, double lon, String q) {
            a.runOnUiThread(() -> {
                try {
                    a.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,
                            android.net.Uri.parse("geo:" + lat + "," + lon + "?q=" + android.net.Uri.encode(q))));
                } catch (Exception e) {
                    try { a.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://www.google.com/maps/search/" + android.net.Uri.encode(q) + "/@" + lat + "," + lon + ",15z"))); } catch (Exception x) { /* no maps */ }
                }
            });
        }
        /** Opens a web address in the phone's browser (used to download an update). */
        @JavascriptInterface public void openUrl(String url) {
            if (url == null || !url.startsWith("https://github.com/")) return;
            a.runOnUiThread(() -> {
                try { a.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))); } catch (Exception e) { /* no browser */ }
            });
        }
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
