package com.baksimha.siddur;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;

/**
 * Puts the phone on vibrate, or on Do Not Disturb, for a while (asked when a prayer is opened) and brings it back
 * afterwards, even if the app was closed in the meantime. It is restored only if it is still the way the app left it,
 * so a change the user made by hand is left alone.
 */
public class RingerReceiver extends BroadcastReceiver {
    private static final String PREFS = "ringer";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static PendingIntent restoreIntent(Context c) {
        Intent i = new Intent(c, RingerReceiver.class);
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** @return true when the phone is now on vibrate until the given time */
    static boolean vibrateFor(Context c, int minutes) {
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null || minutes <= 0) return false;
        int before = am.getRingerMode();
        SharedPreferences p = prefs(c);
        // keep the mode from before the first change, not a vibrate set by an earlier timer
        if (!p.contains("until")) p.edit().putInt("before", before).apply();
        try {
            am.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);
        } catch (SecurityException e) {
            return false;
        }
        long until = System.currentTimeMillis() + minutes * 60_000L;
        p.edit().putLong("until", until).apply();
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, restoreIntent(c));
        return am.getRingerMode() == AudioManager.RINGER_MODE_VIBRATE;
    }

    static boolean dndAllowed(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.isNotificationPolicyAccessGranted();
    }

    /** Do Not Disturb (priority only: alarms and whatever the user allowed still come through) for some minutes. */
    static boolean dndFor(Context c, int minutes) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || minutes <= 0 || !nm.isNotificationPolicyAccessGranted()) return false;
        SharedPreferences p = prefs(c);
        if (!p.contains("until")) p.edit().putInt("filter", nm.getCurrentInterruptionFilter()).apply();
        try {
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
        } catch (SecurityException e) {
            return false;
        }
        long until = System.currentTimeMillis() + minutes * 60_000L;
        p.edit().putLong("until", until).putBoolean("dnd", true).apply();
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, restoreIntent(c));
        return true;
    }

    static void restore(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.contains("until")) return;
        if (p.getBoolean("dnd", false)) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.isNotificationPolicyAccessGranted()
                    && nm.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
                try { nm.setInterruptionFilter(p.getInt("filter", NotificationManager.INTERRUPTION_FILTER_ALL)); } catch (SecurityException e) { /* leave it */ }
            }
            p.edit().remove("until").remove("dnd").remove("filter").apply();
            AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (alarms != null) alarms.cancel(restoreIntent(c));
            return;
        }
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am != null && am.getRingerMode() == AudioManager.RINGER_MODE_VIBRATE) {
            try { am.setRingerMode(p.getInt("before", AudioManager.RINGER_MODE_NORMAL)); } catch (SecurityException e) { /* leave it */ }
        }
        p.edit().remove("until").remove("before").apply();
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(restoreIntent(c));
    }

    /** milliseconds since 1970 until which the phone is on vibrate, or 0 */
    static long until(Context c) {
        long u = prefs(c).getLong("until", 0);
        if (u != 0 && u < System.currentTimeMillis()) { restore(c); return 0; }
        return u;
    }

    @Override public void onReceive(Context c, Intent i) { restore(c); }
}
