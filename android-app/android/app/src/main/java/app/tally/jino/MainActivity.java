package app.tally.jino;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TallySmsPlugin.class); // reading texts
        registerPlugin(TallyBgPlugin.class); // reminders from other devices without opening Tally
        registerPlugin(TallySpeechPlugin.class); // Korean audio (the in-app browser has no speech of its own)
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
