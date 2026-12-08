package app.tally.jino;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Korean audio in the Android app. Android's in-app browser has no speech, so the Korean cards were silent;
 * this speaks through the phone's own text-to-speech (Settings → Text-to-speech, e.g. Google with Korean installed).
 */
@CapacitorPlugin(name = "TallySpeech")
public class TallySpeechPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private final List<PluginCall> waiting = new ArrayList<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext().getApplicationContext(), status -> {
            synchronized (waiting) {
                ready = status == TextToSpeech.SUCCESS;
                for (PluginCall c : waiting) run(c);
                waiting.clear();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
    }

    private void later(PluginCall call) {
        synchronized (waiting) {
            if (ready || tts == null) { run(call); return; }
            waiting.add(call);
        }
    }

    private void run(PluginCall call) {
        String m = call.getMethodName();
        if ("voices".equals(m)) voicesNow(call);
        else speakNow(call);
    }

    /** speak({ text, lang: "ko-KR", voice: optional name }) */
    @PluginMethod
    public void speak(PluginCall call) { later(call); }

    private void speakNow(PluginCall call) {
        if (!ready || tts == null) { call.reject("No text-to-speech on this phone"); return; }
        String text = call.getString("text", "");
        Locale loc = Locale.forLanguageTag(call.getString("lang", "ko-KR"));
        String want = call.getString("voice", "");
        int ok = tts.setLanguage(loc);
        if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) {
            call.reject("No Korean voice installed"); return;
        }
        if (want != null && !want.isEmpty()) {
            try { for (Voice v : tts.getVoices()) if (v.getName().equals(want)) { tts.setVoice(v); break; } } catch (Exception e) { }
        }
        tts.stop();
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), "tally");
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    /** voices({ lang: "ko" }) → { voices: [{ name, lang }] } (installed ones only) */
    @PluginMethod
    public void voices(PluginCall call) { later(call); }

    private void voicesNow(PluginCall call) {
        JSArray out = new JSArray();
        String lang = call.getString("lang", "ko");
        if (ready && tts != null) {
            try {
                for (Voice v : tts.getVoices()) {
                    if (!v.getLocale().getLanguage().equals(lang)) continue;
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    JSObject o = new JSObject();
                    o.put("name", v.getName());
                    o.put("lang", v.getLocale().toLanguageTag());
                    o.put("network", v.isNetworkConnectionRequired());
                    out.put(o);
                }
            } catch (Exception e) { }
        }
        JSObject r = new JSObject();
        r.put("voices", out);
        call.resolve(r);
    }
}
