package com.baksimha.siddur;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * A standing, quiet notification with the next zman and a live countdown to it.
 * It uses the times the app saved for the widget, and goes away from candle lighting until Shabbat or the festival is out.
 */
public class Ongoing extends BroadcastReceiver {
    private static final int ID = 4242;
    private static final String CH = "ongoing";
    private static final long SHOW_BEFORE = 6 * 3600 * 1000L;

    @Override public void onReceive(Context c, Intent i) { update(c); }

    static void update(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        long now = System.currentTimeMillis();
        long wake = 0;
        String label = null;
        String left = "הזמן שנשאר";
        long at = 0;
        boolean h12 = false;
        try {
            JSONObject d = new JSONObject(c.getSharedPreferences("widget", Context.MODE_PRIVATE).getString("data", "{}"));
            if (!d.optBoolean("ongoing")) { nm.cancel(ID); return; }
            JSONObject w = d.optJSONObject("words");
            if (w != null) left = w.optString("left", left);
            h12 = d.optBoolean("h12");
            JSONArray q = d.optJSONArray("quiet");
            for (int k = 0; q != null && k < q.length(); k++) {
                JSONArray p = q.getJSONArray(k);
                if (now >= p.getLong(0) && now < p.getLong(1)) { nm.cancel(ID); schedule(c, p.getLong(1) + 1000); return; }
                if (p.getLong(0) > now && (wake == 0 || p.getLong(0) < wake)) wake = p.getLong(0);
            }
            JSONArray o = d.optJSONArray("ong");
            for (int k = 0; o != null && k < o.length(); k++) {
                JSONArray it = o.getJSONArray(k);
                if (it.getLong(1) > now) { label = it.getString(0); at = it.getLong(1); break; }
            }
        } catch (Exception e) { nm.cancel(ID); return; }
        if (label == null) { nm.cancel(ID); return; }
        // only when the next zman is near: at night (after nightfall) the next one is tomorrow morning, many hours away,
        // so the notification goes away and comes back six hours before it
        long near = at - SHOW_BEFORE;
        if (now < near) {
            nm.cancel(ID);
            schedule(c, (wake != 0 && wake < near ? wake : near) + 1000);
            return;
        }
        if (wake == 0 || at < wake) wake = at;
        if (nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "הזמן הבא", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("התראה קבועה עם הזמן הבא של היום");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        SimpleDateFormat f = new SimpleDateFormat(h12 ? "h:mm a" : "HH:mm", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("Asia/Jerusalem"));
        Intent open = new Intent(c, MainActivity.class).putExtra("hash", "#zmanim").setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new Notification.Builder(c, CH)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(label + " · " + f.format(new Date(at)))
                .setContentText(left)
                .setWhen(at).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
                .setOngoing(true).setOnlyAlertOnce(true)
                .setContentIntent(PendingIntent.getActivity(c, 902, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .build();
        try { nm.notify(ID, n); } catch (Exception e) { /* notifications not allowed */ }
        schedule(c, wake + 1000);
    }

    private static void schedule(Context c, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(c, 903, new Intent(c, Ongoing.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (am != null) am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi);
    }
}
