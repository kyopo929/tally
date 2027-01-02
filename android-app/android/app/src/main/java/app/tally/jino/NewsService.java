package app.tally.jino;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * News alerts (see TallyNewsPlugin): every few minutes asks Tally's server (api/_watchfeeds.js) for serious and keyword news and
 * notifies about anything new. The server does the sorting; this decides what rings and what arrives quietly.
 * Android's own background checks run every 15 minutes at best and stop while the phone sleeps, so this stays running, with
 * the small permanent notification Android requires for that.
 */
public class NewsService extends Service {
    static final String PREFS = "tally_news";
    static final String CH_STATUS = "news-status", CH_NEAR = "news-near", CH_ALARM = "news-alarm", CH_WORLD = "news-world", CH_WORD = "news-word", CH_QUIET = "news-quiet";
    static final int ID_STATUS = 7100001, ID_PROBLEM = 7100002, ID_TEST = 7100003;
    private static final long MIN = 60000L;
    // After one alert rings, more of the same kind within this time arrive without a sound
    private static final long GAP_NEAR = 10 * MIN, GAP_WORLD = 30 * MIN, GAP_WORD = 10 * MIN;
    private static final long PROBLEM_AFTER = 15 * MIN;

    private HandlerThread thread;
    private Handler handler;
    private PowerManager.WakeLock wake;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Starts it if it's switched on. Returns false if Android refused (then the next alarm or opening Tally tries again). */
    static boolean start(Context c) {
        if (!prefs(c).getBoolean("on", false)) return false;
        backstop(c);
        try {
            c.startForegroundService(new Intent(c, NewsService.class));
            return true;
        } catch (RuntimeException e) {
            prefs(c).edit().putString("lastError", "Android stopped the background check").apply();
            return false;
        }
    }

    static void stop(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(backstopIntent(c));
        c.stopService(new Intent(c, NewsService.class));
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(ID_STATUS);
        nm.cancel(ID_PROBLEM);
    }

    private static PendingIntent backstopIntent(Context c) {
        return PendingIntent.getBroadcast(c, 71, new Intent(c, NewsReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** If Android closes the service, this brings it back within about 15 minutes. */
    static void backstop(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 15 * MIN, backstopIntent(c));
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        channels(this);
        thread = new HandlerThread("tally-news");
        thread.start();
        handler = new Handler(thread.getLooper());
        wake = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tally:news");
        wake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            Notification n = status(this, "Watching the news");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(ID_STATUS, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(ID_STATUS, n);
        } catch (RuntimeException e) {
            prefs(this).edit().putString("lastError", "Android stopped the background check").apply();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!prefs(this).getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY; }
        wake.acquire();
        handler.removeCallbacks(loop);
        handler.post(loop);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (handler != null) handler.removeCallbacksAndMessages(null);
        if (thread != null) thread.quitSafely();
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }

    private final Runnable loop = new Runnable() {
        @Override
        public void run() {
            Context c = NewsService.this;
            if (!prefs(c).getBoolean("on", false)) { stopSelf(); return; }
            check(c);
            handler.removeCallbacks(this);
            handler.postDelayed(this, Math.max(2, prefs(c).getInt("every", 3)) * MIN);
        }
    };

    /* ---------- one check ---------- */
    private static void check(Context c) {
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        try {
            String cfg = p.getString("cfg", "{}");
            JSONObject r = ask(p.getString("url", ""), cfg);
            JSONArray src = r.getJSONArray("sources");
            int ok = 0;
            for (int i = 0; i < src.length(); i++) if (src.getJSONObject(i).optBoolean("ok")) ok++;
            handle(c, r.getJSONArray("items"), new JSONObject(cfg), now);
            p.edit().putLong("lastRun", now).putString("lastError", "").putInt("ok", ok).putInt("of", src.length()).putBoolean("told", false).apply();
            nm.cancel(ID_PROBLEM);
            nm.notify(ID_STATUS, status(c, "Checked " + clock(now) + " · " + ok + " of " + src.length() + " sources"));
        } catch (Exception e) {
            long last = Math.max(p.getLong("lastRun", 0), p.getLong("since", 0));
            p.edit().putString("lastError", String.valueOf(e.getMessage())).apply();
            nm.notify(ID_STATUS, status(c, "Can’t reach the news" + (p.getLong("lastRun", 0) > 0 ? " · last checked " + clock(p.getLong("lastRun", 0)) : "")));
            // Silence has to mean "no news", so say when it doesn't
            if (now - last > PROBLEM_AFTER && !p.getBoolean("told", false)) {
                nm.notify(ID_PROBLEM, base(c, CH_WORD, "News alerts aren’t getting through", "No news check has worked for 15 minutes. Check this phone’s internet. Official phone alerts don’t depend on Tally.", openTally(c)).build());
                p.edit().putBoolean("told", true).apply();
            }
        }
    }

    private static JSONObject ask(String url, String cfg) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(30000);
        h.setRequestMethod("POST");
        h.setRequestProperty("Content-Type", "application/json");
        h.setDoOutput(true);
        try {
            try (OutputStream o = h.getOutputStream()) { o.write(cfg.getBytes(StandardCharsets.UTF_8)); }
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

    private static void handle(Context c, JSONArray items, JSONObject cfg, long now) throws Exception {
        SharedPreferences p = prefs(c);
        JSONObject seen = new JSONObject(p.getString("seen", "{}")); // headline id → when, kept 2 days
        // What was already out when a place or keyword was added isn't news: mark it seen without a sound
        Set<String> known = new HashSet<>(p.getStringSet("known", new HashSet<>()));
        Set<String> current = new HashSet<>();
        JSONArray words = cfg.optJSONArray("words");
        if (words != null) for (int i = 0; i < words.length(); i++) current.add("w:" + words.getString(i));
        String places = "p:" + cfg.optJSONArray("places") + cfg.optBoolean("world", true);
        current.add(places);
        boolean placesNew = !known.contains(places);

        List<JSONObject> fresh = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.getJSONObject(i);
            JSONArray ids = it.getJSONArray("ids");
            // Danger near you has its own mark ("!"), so a story first seen as a keyword still rings once it turns out to be that
            String mark = "near".equals(it.getString("kind")) ? "!" : "";
            boolean had = false;
            for (int k = 0; k < ids.length(); k++) if (seen.has(mark + ids.getString(k)) || seen.has("!" + ids.getString(k))) had = true;
            for (int k = 0; k < ids.length(); k++) seen.put(mark + ids.getString(k), now);
            if (had) continue;
            boolean isNew;
            if ("word".equals(it.getString("kind"))) {
                isNew = false;
                JSONArray w = it.getJSONArray("words");
                for (int k = 0; k < w.length(); k++) if (known.contains("w:" + w.getString(k))) isNew = true;
            } else isNew = !placesNew;
            if (isNew) fresh.add(it);
        }
        List<String> old = new ArrayList<>();
        for (java.util.Iterator<String> ks = seen.keys(); ks.hasNext(); ) { String k = ks.next(); if (now - seen.optLong(k) > 2 * 24 * 60 * MIN) old.add(k); }
        for (String k : old) seen.remove(k);
        // Saved before notifying: after a crash it's better to miss a repeat than to ring again and again
        p.edit().putString("seen", seen.toString()).putStringSet("known", current).apply();
        for (int i = fresh.size() - 1; i >= 0; i--) notifyItem(c, fresh.get(i), now); // oldest first, so the newest is on top
    }

    private static void notifyItem(Context c, JSONObject it, long now) throws Exception {
        SharedPreferences p = prefs(c);
        String kind = it.getString("kind"), ch, label;
        long gap;
        if ("near".equals(kind)) { ch = p.getBoolean("loud", false) ? CH_ALARM : CH_NEAR; gap = GAP_NEAR; label = "Serious news near you"; }
        else if ("world".equals(kind)) { ch = CH_WORLD; gap = GAP_WORLD; label = "Major world news"; }
        else if ("calm".equals(kind)) { ch = CH_WORD; gap = 0; label = "Update near you"; }
        else {
            ch = CH_WORD; gap = GAP_WORD;
            JSONArray w = it.getJSONArray("words");
            label = "Keyword: " + (w.length() > 0 ? w.getString(0) : "");
        }
        if (gap > 0) {
            if (now - p.getLong("rang-" + kind, 0) < gap) ch = CH_QUIET;
            else p.edit().putLong("rang-" + kind, now).apply();
        }
        String src = it.optString("source", ""), url = it.optString("url", "");
        PendingIntent open = url.startsWith("https://")
            ? PendingIntent.getActivity(c, it.getString("id").hashCode(), new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
            : openTally(c);
        int n = it.optInt("n", 1);
        String body = it.getString("title") + "\n" + src + (n > 1 ? " and " + (n - 1) + " more" : "");
        Notification.Builder b = base(c, ch, label, body, open);
        b.setWhen(now).setShowWhen(true).setCategory("near".equals(kind) && CH_ALARM.equals(ch) ? Notification.CATEGORY_ALARM : Notification.CATEGORY_RECOMMENDATION);
        c.getSystemService(NotificationManager.class).notify("news-" + it.getString("id"), 1, b.build());
    }

    /** A test alert, sounding exactly like a real one near you. */
    static void test(Context c) {
        channels(c);
        String ch = prefs(c).getBoolean("loud", false) ? CH_ALARM : CH_NEAR;
        c.getSystemService(NotificationManager.class).notify(ID_TEST, base(c, ch, "TEST: news alert", "This is only a test. Serious news near you will look and sound like this.", openTally(c)).build());
    }

    /* ---------- notifications ---------- */
    private static String clock(long t) { return DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(t)); }

    private static PendingIntent openTally(Context c) {
        return PendingIntent.getActivity(c, 70, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Builder base(Context c, String ch, String title, String body, PendingIntent open) {
        return new Notification.Builder(c, ch).setSmallIcon(R.drawable.ic_news).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PUBLIC);
    }

    private static Notification status(Context c, String text) {
        return base(c, CH_STATUS, "News alerts are on", text, openTally(c)).setOngoing(true).setAutoCancel(false).setShowWhen(false).build();
    }

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        add(nm, CH_NEAR, "Serious news near you", NotificationManager.IMPORTANCE_HIGH);
        NotificationChannel alarm = new NotificationChannel(CH_ALARM, "Serious news near you (alarm sound)", NotificationManager.IMPORTANCE_HIGH);
        alarm.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[] { 0, 600, 300, 600, 300, 600 });
        nm.createNotificationChannel(alarm);
        add(nm, CH_WORLD, "Major world news", NotificationManager.IMPORTANCE_DEFAULT);
        add(nm, CH_WORD, "Keywords and updates", NotificationManager.IMPORTANCE_DEFAULT);
        add(nm, CH_QUIET, "More news (no sound)", NotificationManager.IMPORTANCE_LOW);
        add(nm, CH_STATUS, "News alerts are running", NotificationManager.IMPORTANCE_MIN);
    }

    private static void add(NotificationManager nm, String id, String name, int importance) {
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        if (importance == NotificationManager.IMPORTANCE_HIGH) ch.enableVibration(true);
        ch.setShowBadge(importance > NotificationManager.IMPORTANCE_MIN);
        nm.createNotificationChannel(ch);
    }
}
