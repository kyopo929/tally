package app.tally.jino;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Starts news alerts again after the phone restarts, after an update, and every 15 minutes in case Android closed them. */
public class NewsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        NewsService.start(c.getApplicationContext());
    }
}
