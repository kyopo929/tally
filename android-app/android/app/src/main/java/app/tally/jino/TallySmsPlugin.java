package app.tally.jino;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Tally (the web app inside) talks to the phone's text reading through this: status, switch on with the private link, switch off. */
@CapacitorPlugin(
    name = "TallySms",
    permissions = {
        @Permission(alias = "sms", strings = { Manifest.permission.RECEIVE_SMS }),
        @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS })
    }
)
public class TallySmsPlugin extends Plugin {

    @Override
    public void load() {
        // texts that couldn't be sent earlier (no signal) go now
        final Context c = getContext().getApplicationContext();
        if (SmsBridge.isOn(c)) new Thread(() -> SmsBridge.flush(c), "tally-sms-flush").start();
    }

    private JSObject status() {
        Context c = getContext();
        SharedPreferences p = SmsBridge.prefs(c);
        JSObject o = new JSObject();
        o.put("available", true);
        o.put("version", BuildConfig.VERSION_NAME);
        o.put("sms", ContextCompat.checkSelfPermission(c, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED);
        o.put("contacts", ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED);
        o.put("on", p.getBoolean("on", false));
        o.put("linked", !p.getString("url", "").isEmpty());
        o.put("queued", SmsBridge.queue(c).length());
        o.put("lastSent", p.getLong("lastSent", 0));
        o.put("lastError", p.getString("lastError", ""));
        return o;
    }

    @PluginMethod
    public void getStatus(PluginCall call) { call.resolve(status()); }

    /** Keeps the private link current (Tally calls this each time it opens). Doesn't switch anything on. */
    @PluginMethod
    public void setLink(PluginCall call) {
        String url = call.getString("url", "");
        if (url != null && url.startsWith("https://")) SmsBridge.prefs(getContext()).edit().putString("url", url).apply();
        call.resolve(status());
    }

    /** Switch on: saves the link, then asks for the texts (and contacts, for names) permissions. */
    @PluginMethod
    public void enable(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) { call.reject("No link"); return; }
        SmsBridge.prefs(getContext()).edit().putString("url", url).putBoolean("on", true).apply();
        if (getPermissionState("sms") != PermissionState.GRANTED || getPermissionState("contacts") != PermissionState.GRANTED) {
            requestPermissionForAliases(new String[] { "sms", "contacts" }, call, "afterPermissions");
            return;
        }
        call.resolve(status());
    }

    @PermissionCallback
    private void afterPermissions(PluginCall call) { call.resolve(status()); }

    @PluginMethod
    public void disable(PluginCall call) {
        SmsBridge.prefs(getContext()).edit().putBoolean("on", false).apply();
        call.resolve(status());
    }
}
