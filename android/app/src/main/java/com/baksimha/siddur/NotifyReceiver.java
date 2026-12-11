package com.baksimha.siddur;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Reminders the page asks for (Mincha before sunset, the Omer, candle lighting, the yahrzeit).
 * The page sends the coming two weeks of reminders as a list; they are kept here so they survive a restart,
 * and each one opens the app at its page when tapped.
 */
public class NotifyReceiver extends BroadcastReceiver {
    static final String CHANNEL = "reminders";
    private static final String PREFS = "notify";

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static PendingIntent alarmIntent(Context c, int code, JSONObject item) {
        Intent i = new Intent(c, NotifyReceiver.class).setAction("com.baksimha.siddur.NOTIFY." + code);
        if (item != null) i.putExtra("item", item.toString());
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Replaces every scheduled reminder with this list: [{id, at (ms), title, text, hash}] */
    static void schedule(Context c, String json) {
        cancelAll(c);
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        JSONArray kept = new JSONArray();
        try {
            JSONArray list = new JSONArray(json);
            long now = System.currentTimeMillis();
            for (int k = 0; k < list.length(); k++) {
                JSONObject it = list.getJSONObject(k);
                long at = it.getLong("at");
                if (at <= now) continue;
                int code = it.getString("id").hashCode();
                if (alarms != null) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent(c, code, it));
                kept.put(it);
            }
        } catch (Exception e) { /* a bad list schedules nothing */ }
        prefs(c).edit().putString("list", kept.toString()).apply();
    }

    /** One reminder is no longer needed (e.g. the Omer was already counted tonight). */
    static void cancel(Context c, String id) {
        try {
            JSONArray list = new JSONArray(prefs(c).getString("list", "[]"));
            JSONArray kept = new JSONArray();
            for (int k = 0; k < list.length(); k++) {
                JSONObject it = list.getJSONObject(k);
                if (it.getString("id").equals(id)) {
                    AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
                    if (alarms != null) alarms.cancel(alarmIntent(c, id.hashCode(), null));
                } else kept.put(it);
            }
            prefs(c).edit().putString("list", kept.toString()).apply();
        } catch (Exception e) { /* nothing to cancel */ }
    }

    private static void cancelAll(Context c) {
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray list = new JSONArray(prefs(c).getString("list", "[]"));
            for (int k = 0; k < list.length(); k++) {
                if (alarms != null) alarms.cancel(alarmIntent(c, list.getJSONObject(k).getString("id").hashCode(), null));
            }
        } catch (Exception e) { /* none */ }
        prefs(c).edit().remove("list").apply();
    }

    static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "תזכורות", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("מנחה, ספירת העומר, הדלקת נרות ועוד");
            nm.createNotificationChannel(ch);
        }
    }

    // after an update from inside the app the app closes: a notification opens it again
    private static void updated(Context c) {
        android.content.SharedPreferences up = c.getSharedPreferences("upd", Context.MODE_PRIVATE);
        long at = up.getLong("at", 0);
        up.edit().remove("at").apply();
        if (at == 0 || System.currentTimeMillis() - at > 30 * 60000L) return;
        try {
            ensureChannel(c);
            PendingIntent tap = PendingIntent.getActivity(c, 7301, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String name = String.valueOf(c.getApplicationInfo().loadLabel(c.getPackageManager()));
            Notification n = new Notification.Builder(c, CHANNEL)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(name + " עודכן")
                    .setContentText("לחצו כאן לפתיחה")
                    .setContentIntent(tap)
                    .setAutoCancel(true)
                    .build();
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(7301, n);
        } catch (Exception e) { /* no notification */ }
    }

    @Override public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || "android.intent.action.MY_PACKAGE_REPLACED".equals(action)) {
            // alarms do not survive a restart: set the saved ones again
            schedule(c, prefs(c).getString("list", "[]"));
            Ongoing.update(c);
            if ("android.intent.action.MY_PACKAGE_REPLACED".equals(action)) updated(c);
            return;
        }
        try {
            JSONObject it = new JSONObject(intent.getStringExtra("item"));
            ensureChannel(c);
            Intent open = new Intent(c, MainActivity.class)
                    .putExtra("hash", it.optString("hash", ""))
                    .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int code = it.getString("id").hashCode();
            PendingIntent tap = PendingIntent.getActivity(c, code, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification n = new Notification.Builder(c, CHANNEL)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(it.optString("title"))
                    .setContentText(it.optString("text"))
                    .setStyle(new Notification.BigTextStyle().bigText(it.optString("text")))
                    .setContentIntent(tap)
                    .setAutoCancel(true)
                    .build();
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(code, n);
            cancel(c, it.getString("id"));
        } catch (Exception e) { /* nothing to show */ }
    }
}
