package com.baksimha.siddur;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Installs a new version from inside the app: downloads the APK from the project's GitHub releases
 * straight into the phone's package installer. Android still shows its own "Install" question; the
 * new version must be signed with the same key, or the phone refuses it.
 */
public class Updater extends BroadcastReceiver {
    static MainActivity live;            // the open screen, to report progress to
    static String pending;               // waiting for "allow installing from this app"

    static boolean allowed(String url) { return url != null && url.startsWith("https://github.com/baksimha/siddur/releases/download/") && url.endsWith(".apk"); }

    static void start(MainActivity a, String url) {
        live = a;
        if (!allowed(url)) { a.js("window.__updErr && window.__updErr('bad')"); return; }
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            // first time: the phone asks once to allow this app to install updates
            pending = url;
            a.js("window.__updErr && window.__updErr('perm')");
            a.runOnUiThread(() -> {
                try {
                    a.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
                } catch (Exception e) { /* not on this phone */ }
            });
            return;
        }
        pending = null;
        new Thread(() -> run(a, url)).start();
    }

    /** Back from the settings screen: carry on if the permission was given. */
    static void resumed(MainActivity a) {
        live = a;
        if (pending != null && a.getPackageManager().canRequestPackageInstalls()) {
            String u = pending; pending = null;
            a.js("window.__updResume && window.__updResume()");
            new Thread(() -> run(a, u)).start();
        }
    }

    private static void run(MainActivity a, String url) {
        PackageInstaller.Session session = null;
        try {
            HttpURLConnection c = null;
            String u = url;
            for (int hop = 0; hop < 5; hop++) {        // GitHub sends the file from another address
                c = (HttpURLConnection) new URL(u).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                int code = c.getResponseCode();
                if (code >= 300 && code < 400) { u = c.getHeaderField("Location"); c.disconnect(); if (u == null || !u.startsWith("https://")) throw new Exception("redirect"); continue; }
                if (code != 200) throw new Exception("http " + code);
                break;
            }
            long total = c.getContentLengthLong();
            PackageInstaller pi = a.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(a.getPackageName());
            // Android 12 and later: an app may update itself without the "install?" question,
            // once it was the one that installed the current version (Play Protect may still check it)
            if (android.os.Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            if (total > 0) params.setSize(total);
            int id = pi.createSession(params);
            session = pi.openSession(id);
            long done = 0;
            int lastPct = -1;
            try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("update.apk", 0, total > 0 ? total : -1)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : -1;
                    if (pct != lastPct) { lastPct = pct; a.js("window.__upd && window.__upd(" + pct + ")"); }
                }
                session.fsync(out);
            }
            Intent done2 = new Intent(a, Updater.class).setAction("com.baksimha.siddur.INSTALLED");
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent sender = PendingIntent.getBroadcast(a, 77, done2, flags);
            a.getSharedPreferences("upd", Context.MODE_PRIVATE).edit().putLong("at", System.currentTimeMillis()).apply();
            session.commit(sender.getIntentSender());
            session.close();
            a.js("window.__upd && window.__upd(100)");
        } catch (Exception e) {
            if (session != null) { try { session.abandon(); } catch (Exception x) { /* gone */ } }
            a.js("window.__updErr && window.__updErr('net')");
        }
    }

    /** The installer's answer: show its "Install" question, or report a failure. */
    @Override public void onReceive(Context c, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); c.startActivity(confirm); }
        } else if (status != PackageInstaller.STATUS_SUCCESS && live != null) {
            live.js("window.__updErr && window.__updErr('install', " + status + ")");
        }
    }
}
