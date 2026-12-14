package com.baksimha.siddur;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Home-screen widget: today's Hebrew date, the prayer whose time it is now and the next zmanim.
 * The app works the times out and hands them over (widgetData); the widget only picks the ones still ahead.
 */
public class ZmanimWidget extends AppWidgetProvider {
    private static final String PREFS = "widget";

    /** Called by the page with {days:[{start, end, heb}], items:[[label, ms]], periods:[[name, from, to]]}. */
    static void save(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("data", json).apply();
        refresh(c);
        Ongoing.update(c);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, ZmanimWidget.class));
        if (ids != null && ids.length > 0) draw(c, m, ids);
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c, m, ids); }

    @Override public void onReceive(Context c, Intent intent) {
        if ("com.baksimha.siddur.WIDGET_TICK".equals(intent.getAction())) { refresh(c); return; }
        super.onReceive(c, intent);
    }

    // the reader's clock (24 or 12 hours), from the app's settings
    static boolean h12 = false;
    private static String hm(long ms) {
        SimpleDateFormat f = new SimpleDateFormat(h12 ? "h:mm a" : "HH:mm", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("Asia/Jerusalem"));
        return f.format(new Date(ms));
    }

    private static void draw(Context c, AppWidgetManager m, int[] ids) {
        long now = System.currentTimeMillis();
        String heb = "", current = "", next = "", after = "";
        String wNow = "עכשיו: ", wUntil = "עד ", wOpen = "פתחו את האפליקציה כדי לעדכן את הזמנים", wTitle = "זמני היום";
        long wake = 0;
        try {
            JSONObject d = new JSONObject(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
            JSONObject w = d.optJSONObject("words");
            h12 = d.optBoolean("h12");
            if (w != null) { wNow = w.optString("now", wNow); wUntil = w.optString("until", wUntil); wOpen = w.optString("open", wOpen); wTitle = w.optString("title", wTitle); }
            JSONArray days = d.optJSONArray("days");
            for (int i = 0; days != null && i < days.length(); i++) {
                JSONObject x = days.getJSONObject(i);
                if (now >= x.getLong("start") && now < x.getLong("end")) { heb = x.optString("heb"); wake = x.getLong("end"); }
            }
            JSONArray per = d.optJSONArray("periods");
            for (int i = 0; per != null && i < per.length(); i++) {
                JSONArray p = per.getJSONArray(i);
                if (now >= p.getLong(1) && now < p.getLong(2)) {
                    current = wNow + p.getString(0) + " (" + wUntil + hm(p.getLong(2)) + ")";
                    if (wake == 0 || p.getLong(2) < wake) wake = p.getLong(2);
                    break;
                }
            }
            JSONArray items = d.optJSONArray("items");
            int found = 0;
            StringBuilder more = new StringBuilder();
            for (int i = 0; items != null && i < items.length() && found < 3; i++) {
                JSONArray it = items.getJSONArray(i);
                long t = it.getLong(1);
                if (t <= now) continue;
                if (found == 0) { next = it.getString(0) + "  " + hm(t); if (wake == 0 || t < wake) wake = t; }
                else { if (more.length() > 0) more.append("   ·   "); more.append(it.getString(0)).append(" ").append(hm(t)); }
                found++;
            }
            after = more.toString();
        } catch (Exception e) { /* no data yet */ }
        if (next.isEmpty()) next = wOpen;

        Intent open = new Intent(c, MainActivity.class).putExtra("hash", "#zmanim")
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(c, 900, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_zmanim);
            v.setTextViewText(R.id.w_date, heb.isEmpty() ? wTitle : heb);
            v.setTextViewText(R.id.w_now, current);
            v.setViewVisibility(R.id.w_now, current.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
            v.setTextViewText(R.id.w_next, next);
            v.setTextViewText(R.id.w_more, after);
            v.setViewVisibility(R.id.w_more, after.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
            v.setOnClickPendingIntent(R.id.w_root, tap);
            m.updateAppWidget(id, v);
        }
        // draw again when the next time passes
        if (wake > now) {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            Intent tick = new Intent(c, ZmanimWidget.class).setAction("com.baksimha.siddur.WIDGET_TICK");
            PendingIntent pi = PendingIntent.getBroadcast(c, 901, tick, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (am != null) am.set(AlarmManager.RTC, wake + 1000, pi);
        }
    }
}
