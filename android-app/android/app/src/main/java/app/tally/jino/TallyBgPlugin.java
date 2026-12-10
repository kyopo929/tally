package app.tally.jino;

import android.content.Context;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;

/**
 * Reminders added on another device reach the phone without opening Tally (Dec 2026).
 * Tally hands this its private reminders link; about every 15 minutes Android runs ReminderWorker, which asks the
 * server for the next 14 days of reminders and gives Android any new ones. Android bundles these checks with other apps' work, so it costs little battery.
 */
@CapacitorPlugin(name = "TallyBg")
public class TallyBgPlugin extends Plugin {
    static final String WORK = "tally-reminder-check";

    static void start(Context c) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(ReminderWorker.class, 15, TimeUnit.MINUTES).setConstraints(net).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req);
    }

    @PluginMethod
    public void configure(PluginCall call) {
        Context c = getContext().getApplicationContext();
        String url = call.getString("url", "");
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", true)) && url != null && url.startsWith("https://");
        ReminderWorker.prefs(c).edit().putString("url", on ? url : "").putBoolean("on", on).apply();
        if (on) start(c); else WorkManager.getInstance(c).cancelUniqueWork(WORK);
        JSObject o = new JSObject();
        o.put("on", on);
        o.put("lastRun", ReminderWorker.prefs(c).getLong("lastRun", 0));
        o.put("lastError", ReminderWorker.prefs(c).getString("lastError", ""));
        call.resolve(o);
    }

    /** One check right away (for testing from Tally). */
    @PluginMethod
    public void checkNow(PluginCall call) {
        Context c = getContext().getApplicationContext();
        WorkManager.getInstance(c).enqueue(new OneTimeWorkRequest.Builder(ReminderWorker.class).build());
        call.resolve();
    }
}
