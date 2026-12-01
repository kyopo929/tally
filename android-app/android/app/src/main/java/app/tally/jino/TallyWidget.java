package app.tally.jino;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Home-screen widget: today's and overdue tasks. Tap anywhere to open Tally. */
public class TallyWidget extends AppWidgetProvider {
    static final String PREFS = "tally_widget";
    static final String KEY = "items";
    private static final int[] LINES = { R.id.line0, R.id.line1, R.id.line2, R.id.line3, R.id.line4, R.id.line5 };

    static void refreshAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        int[] ids = m.getAppWidgetIds(new ComponentName(ctx, TallyWidget.class));
        for (int id : ids) draw(ctx, m, id);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(ctx, m, id);
    }

    private static void draw(Context ctx, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_tally);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        int shown = 0, total = 0;
        try {
            // items: [{"t": title, "d": "yyyy-MM-dd"}], overdue first. Filtered here so the list stays right after midnight.
            JSONArray a = new JSONArray(ctx.getSharedPreferences(PREFS, 0).getString(KEY, "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                String d = o.optString("d", "");
                if (d.isEmpty() || d.compareTo(today) > 0) continue;
                total++;
                if (shown < LINES.length) {
                    v.setTextViewText(LINES[shown], (d.compareTo(today) < 0 ? "! " : "• ") + o.optString("t", ""));
                    v.setViewVisibility(LINES[shown], View.VISIBLE);
                    shown++;
                }
            }
        } catch (Exception e) { /* nothing saved yet */ }
        for (int i = shown; i < LINES.length; i++) v.setViewVisibility(LINES[i], View.GONE);
        v.setTextViewText(R.id.count, total == 0 ? "All clear" : total > shown ? (total - shown) + " more" : "");
        v.setViewVisibility(R.id.empty, total == 0 ? View.VISIBLE : View.GONE);
        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.root, pi);
        m.updateAppWidget(id, v);
    }
}
