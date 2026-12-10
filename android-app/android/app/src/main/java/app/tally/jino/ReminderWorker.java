package app.tally.jino;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.capacitorjs.plugins.localnotifications.TimedNotificationPublisher;
import com.getcapacitor.CapConfig;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Background check (see TallyBgPlugin): gets the next 14 days of reminders from Tally's server and hands new or changed
 * ones to Android through the same notification system the app itself uses (same ids, so nothing doubles up and
 * Done / Snooze work as usual). Reminders deleted or finished on another device are taken back off the phone.
 */
public class ReminderWorker extends Worker {
    static final String PREFS = "tally_bg";

    public ReminderWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        SharedPreferences p = prefs(c);
        String url = p.getString("url", "");
        if (!p.getBoolean("on", false) || url.isEmpty()) return Result.success();
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return Result.success();
        try {
            JSONArray list = fetch(url).getJSONArray("reminders");
            apply(c, list);
            p.edit().putLong("lastRun", System.currentTimeMillis()).putString("lastError", "").apply();
            return Result.success();
        } catch (Exception e) {
            p.edit().putString("lastError", String.valueOf(e.getMessage())).apply();
            return Result.success(); // tried again at the next check
        }
    }

    private static JSONObject fetch(String url) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(20000);
        h.setRequestProperty("Accept", "application/json");
        try {
            int code = h.getResponseCode();
            if (code != 200) throw new Exception("Server said " + code);
            try (InputStream in = h.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            h.disconnect();
        }
    }

    private static void apply(Context c, JSONArray list) throws Exception {
        NotificationStorage storage = new NotificationStorage(c);
        long now = System.currentTimeMillis();
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));

        Set<String> wanted = new HashSet<>();
        List<LocalNotification> add = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject r = list.getJSONObject(i);
            long at = r.getLong("at");
            if (at <= now) continue;
            String id = String.valueOf(r.getInt("id"));
            wanted.add(id);
            JSObject n = new JSObject();
            n.put("id", r.getInt("id"));
            n.put("title", r.optString("title", "Tally"));
            n.put("body", r.optString("body", "Reminder"));
            JSObject sched = new JSObject();
            sched.put("at", iso.format(new Date(at)));
            sched.put("allowWhileIdle", true);
            n.put("schedule", sched);
            n.put("actionTypeId", r.optBoolean("other", false) ? "tally-other" : "tally-task");
            n.put("autoCancel", true);
            JSObject extra = new JSObject();
            extra.put("id", r.optString("task", ""));
            n.put("extra", extra);
            // Already waiting in Android with the same time and words: leave it (scheduling again would just redo it)
            LocalNotification have = storage.getSavedNotification(id);
            if (have != null && have.getSchedule() != null && have.getSchedule().getAt() != null
                && have.getSchedule().getAt().getTime() / 1000 == at / 1000
                && n.getString("title").equals(have.getTitle()) && n.getString("body").equals(have.getBody())) continue;
            add.add(LocalNotification.Companion.buildNotificationFromJSObject(n));
        }

        // Still waiting on the phone but no longer wanted (finished, deleted or moved on another device): take it off
        for (String id : storage.getSavedNotificationIds()) {
            if (wanted.contains(id)) continue;
            LocalNotification have = storage.getSavedNotification(id);
            if (have == null || have.getSchedule() == null || have.getSchedule().getAt() == null) continue;
            if (have.getSchedule().getAt().getTime() <= now + 60000) continue; // due now: let it show
            int nid;
            try { nid = Integer.parseInt(id); } catch (NumberFormatException e) { continue; }
            cancelTimer(c, nid);
            storage.deleteNotification(id);
        }

        if (!add.isEmpty()) {
            // Same order as the notification plugin's own schedule(): set the alarms, then remember them
            if (new LocalNotificationManager(storage, null, c, CapConfig.loadDefault(c)).schedule(null, add) != null) storage.appendNotifications(add);
        }
    }

    // Same alarm the notification system set (LocalNotificationManager.cancelTimerForNotification)
    private static void cancelTimer(Context c, int id) {
        Intent intent = new Intent(c, TimedNotificationPublisher.class);
        int flags = PendingIntent.FLAG_NO_CREATE;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(c, id, intent, flags);
        if (pi != null) {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) am.cancel(pi);
            pi.cancel();
        }
    }
}
