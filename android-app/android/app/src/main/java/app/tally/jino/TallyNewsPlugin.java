package app.tally.jino;

import android.annotation.SuppressLint;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** News alerts on this phone: switched on and set up from Tally's News alerts page; NewsService does the checking. */
@CapacitorPlugin(name = "TallyNews")
public class TallyNewsPlugin extends Plugin {
    private Context ctx() { return getContext().getApplicationContext(); }

    private JSObject state() {
        Context c = ctx();
        SharedPreferences p = NewsService.prefs(c);
        JSObject o = new JSObject();
        o.put("on", p.getBoolean("on", false));
        o.put("loud", p.getBoolean("loud", false));
        o.put("every", p.getInt("every", 3));
        o.put("lastRun", p.getLong("lastRun", 0));
        o.put("lastError", p.getString("lastError", ""));
        o.put("ok", p.getInt("ok", 0));
        o.put("of", p.getInt("of", 0));
        o.put("battery", c.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName()));
        o.put("notif", c.getSystemService(NotificationManager.class).areNotificationsEnabled());
        return o;
    }

    @PluginMethod
    public void getStatus(PluginCall call) { call.resolve(state()); }

    /** { url, on, loud, every, places, words, world }: anything left out stays as it was. Starts or stops the checks. */
    @PluginMethod
    public void configure(PluginCall call) {
        Context c = ctx();
        SharedPreferences p = NewsService.prefs(c);
        SharedPreferences.Editor e = p.edit();
        boolean was = p.getBoolean("on", false);
        try {
            String url = call.getString("url");
            if (url != null && url.startsWith("https://")) e.putString("url", url);
            JSArray places = call.getArray("places"), words = call.getArray("words");
            if (places != null && words != null) {
                JSONObject cfg = new JSONObject();
                cfg.put("places", places).put("words", words).put("world", !Boolean.FALSE.equals(call.getBoolean("world", true)));
                e.putString("cfg", cfg.toString());
            }
            if (call.getBoolean("loud") != null) e.putBoolean("loud", Boolean.TRUE.equals(call.getBoolean("loud")));
            if (call.getInt("every") != null) e.putInt("every", Math.max(2, Math.min(30, call.getInt("every"))));
            if (call.getBoolean("on") != null) {
                boolean on = Boolean.TRUE.equals(call.getBoolean("on"));
                e.putBoolean("on", on);
                // Switched on again after a break: start from now instead of ringing for everything missed
                if (on && !was) e.putLong("since", System.currentTimeMillis()).putLong("lastRun", 0).putBoolean("told", false).remove("known").remove("lastError");
            }
        } catch (Exception x) {
            call.reject("Couldn’t save: " + x.getMessage());
            return;
        }
        e.apply();
        if (p.getBoolean("on", false)) NewsService.start(c);
        else if (was) NewsService.stop(c);
        call.resolve(state());
    }

    /** Asks Android to let the checks run while the phone sleeps. */
    @SuppressLint("BatteryLife")
    @PluginMethod
    public void battery(PluginCall call) {
        Uri me = Uri.parse("package:" + getContext().getPackageName());
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me));
        } catch (RuntimeException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
        call.resolve();
    }

    @PluginMethod
    public void notifSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
        call.resolve();
    }

    @PluginMethod
    public void test(PluginCall call) { NewsService.test(ctx()); call.resolve(); }
}
