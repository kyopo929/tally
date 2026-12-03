package app.tally.jino;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.LinkedHashMap;
import java.util.Map;

/** Every incoming text, even when Tally is closed. Long texts arrive in parts: joined back per sender. */
public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        final Context app = context.getApplicationContext();
        if (!SmsBridge.isOn(app)) return;
        SmsMessage[] parts;
        try { parts = Telephony.Sms.Intents.getMessagesFromIntent(intent); } catch (Exception e) { return; }
        if (parts == null || parts.length == 0) return;
        final Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        for (SmsMessage p : parts) {
            if (p == null) continue;
            String from = p.getDisplayOriginatingAddress();
            if (from == null) from = "";
            StringBuilder sb = bySender.get(from);
            if (sb == null) { sb = new StringBuilder(); bySender.put(from, sb); }
            String body = p.getDisplayMessageBody();
            if (body != null) sb.append(body);
        }
        final PendingResult done = goAsync();
        new Thread(() -> {
            try {
                for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) SmsBridge.handle(app, e.getKey(), e.getValue().toString());
            } finally {
                done.finish();
            }
        }, "tally-sms").start();
    }
}
