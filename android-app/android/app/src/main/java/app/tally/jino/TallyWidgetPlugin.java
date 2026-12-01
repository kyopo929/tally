package app.tally.jino;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Tally (the web page) hands over its open tasks; the home-screen widget shows them. */
@CapacitorPlugin(name = "TallyWidget")
public class TallyWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String items = call.getString("items", "[]");
        getContext().getSharedPreferences(TallyWidget.PREFS, 0).edit().putString(TallyWidget.KEY, items).apply();
        TallyWidget.refreshAll(getContext());
        call.resolve();
    }
}
