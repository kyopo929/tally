package app.tally.jino;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.core.content.ContextCompat;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** Sends a text to Tally's server (the same /api/msg link MacroDroid used). Texts that can't be sent wait in a queue. */
final class SmsBridge {
    static final String PREFS = "tally_sms";
    private static final int MAX_QUEUE = 200;
    private static final Object LOCK = new Object();

    // One-time codes never leave the phone (same rule as api/_msg.js)
    private static final Pattern CODEWORD = Pattern.compile(
        "\\b(otp|one[\\s-]?time|verification|verify|passcode|pass code|password|pwd|pin|security code|auth(?:entication|orization)? code|log[\\s-]?in|sign[\\s-]?in|confirmation code|access code|code)\\b|رمز|كلمة (?:المرور|السر)|인증|비밀번호",
        Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern DIGITS = Pattern.compile("(^|\\D)\\d{4,8}(\\D|$)");

    static boolean isCode(String text) {
        String t = text == null ? "" : text;
        return CODEWORD.matcher(t).find() && DIGITS.matcher(t.replaceAll("(\\d)[\\s-](?=\\d)", "$1")).find();
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static boolean isOn(Context c) { SharedPreferences p = prefs(c); return p.getBoolean("on", false) && !p.getString("url", "").isEmpty(); }

    static String contactName(Context c, String number) {
        if (number == null || number.isEmpty()) return "";
        if (ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return "";
        Uri uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number));
        try (Cursor cur = c.getContentResolver().query(uri, new String[] { ContactsContract.PhoneLookup.DISPLAY_NAME }, null, null, null)) {
            if (cur != null && cur.moveToFirst()) { String n = cur.getString(0); return n == null ? "" : n; }
        } catch (Exception e) { /* no name */ }
        return "";
    }

    /** Called off the main thread. Queues the text first, then tries to send everything waiting. */
    static void handle(Context c, String from, String text) {
        if (!isOn(c) || text == null || text.trim().isEmpty() || isCode(text)) return;
        try {
            JSONObject m = new JSONObject();
            m.put("src", "sms");
            m.put("from", from == null ? "" : from);
            m.put("name", contactName(c, from));
            m.put("text", text);
            m.put("at", System.currentTimeMillis());
            synchronized (LOCK) {
                JSONArray q = queue(c);
                q.put(m);
                while (q.length() > MAX_QUEUE) q.remove(0);
                saveQueue(c, q);
            }
        } catch (Exception e) { return; }
        flush(c);
    }

    /** Sends queued texts, oldest first. Stops at the first failure (no signal) and tries again next time. */
    static void flush(Context c) {
        String url = prefs(c).getString("url", "");
        if (url.isEmpty()) return;
        synchronized (LOCK) {
            JSONArray q = queue(c);
            int sent = 0;
            String err = null;
            for (int i = 0; i < q.length(); i++) {
                JSONObject m = q.optJSONObject(i);
                if (m == null) { sent++; continue; }
                int code = post(url, m);
                if (code >= 200 && code < 300) { sent++; continue; }
                if (code == 404) { err = "link"; sent = q.length(); break; } // the link was reset: drop the queue, Tally sends the new one on open
                err = code < 0 ? "offline" : "server " + code;
                break;
            }
            JSONArray left = new JSONArray();
            for (int i = sent; i < q.length(); i++) left.put(q.opt(i));
            saveQueue(c, left);
            SharedPreferences.Editor e = prefs(c).edit();
            if (sent > 0 && err == null) e.putLong("lastSent", System.currentTimeMillis());
            e.putString("lastError", err == null ? "" : err).apply();
        }
    }

    private static int post(String url, JSONObject m) {
        HttpURLConnection h = null;
        try {
            JSONObject body = new JSONObject();
            body.put("src", m.optString("src", "sms"));
            body.put("from", m.optString("from"));
            body.put("name", m.optString("name"));
            body.put("text", m.optString("text"));
            byte[] b = body.toString().getBytes(StandardCharsets.UTF_8);
            h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(8000);
            h.setReadTimeout(8000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = h.getOutputStream()) { o.write(b); }
            int code = h.getResponseCode();
            try (InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream()) { if (in != null) while (in.read() != -1) { } } catch (Exception ignored) { }
            return code;
        } catch (Exception e) {
            return -1;
        } finally {
            if (h != null) h.disconnect();
        }
    }

    static JSONArray queue(Context c) {
        try { return new JSONArray(prefs(c).getString("queue", "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    private static void saveQueue(Context c, JSONArray q) { prefs(c).edit().putString("queue", q.toString()).apply(); }

    private SmsBridge() { }
}
