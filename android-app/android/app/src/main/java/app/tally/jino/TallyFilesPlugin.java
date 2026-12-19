package app.tally.jino;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import org.json.JSONObject;

/**
 * Download and Share for photos and PDFs (Dec 2026).
 * The app's built-in browser ignores web "download" links and has no share menu, so Download did nothing.
 * save: puts the file in the phone's Downloads folder. share: opens Android's own share menu (WhatsApp, Gmail, Drive…).
 */
@CapacitorPlugin(name = "TallyFiles")
public class TallyFilesPlugin extends Plugin {

    private static String clean(String name) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|]+", " ").trim();
        return n.isEmpty() ? "Tally file" : n;
    }

    @PluginMethod
    public void save(PluginCall call) {
        String name = clean(call.getString("name")), mime = call.getString("mime", "application/octet-stream"), data = call.getString("data");
        if (data == null) { call.reject("No file"); return; }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver cr = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("Couldn't make the file");
                try (OutputStream out = cr.openOutputStream(uri)) { out.write(bytes); }
            } else {
                // Android 9 and older: no Downloads access without a permission, so hand it to the share menu instead
                shareFiles(call, new byte[][] { bytes }, new String[] { name }, new String[] { mime }, name);
                return;
            }
            JSObject o = new JSObject();
            o.put("where", "Downloads");
            call.resolve(o);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Couldn't save" : e.getMessage());
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        JSArray files = call.getArray("files");
        if (files == null || files.length() == 0) { call.reject("No files"); return; }
        try {
            int n = files.length();
            byte[][] bytes = new byte[n][];
            String[] names = new String[n], mimes = new String[n];
            for (int i = 0; i < n; i++) {
                JSONObject f = files.getJSONObject(i);
                bytes[i] = Base64.decode(f.getString("data"), Base64.DEFAULT);
                names[i] = clean(f.optString("name"));
                mimes[i] = f.optString("mime", "application/octet-stream");
            }
            shareFiles(call, bytes, names, mimes, call.getString("title", ""));
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Couldn't share" : e.getMessage());
        }
    }

    private void shareFiles(PluginCall call, byte[][] bytes, String[] names, String[] mimes, String title) throws Exception {
        File dir = new File(getContext().getCacheDir(), "shared");
        if (dir.exists()) { File[] old = dir.listFiles(); if (old != null) for (File f : old) f.delete(); }
        dir.mkdirs();
        ArrayList<Uri> uris = new ArrayList<>();
        String auth = getContext().getPackageName() + ".fileprovider";
        boolean sameType = true;
        for (int i = 0; i < bytes.length; i++) {
            File f = new File(dir, names[i]);
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes[i]); }
            uris.add(FileProvider.getUriForFile(getContext(), auth, f));
            if (!mimes[i].equals(mimes[0])) sameType = false;
        }
        Intent send;
        if (uris.size() == 1) {
            send = new Intent(Intent.ACTION_SEND);
            send.putExtra(Intent.EXTRA_STREAM, uris.get(0));
        } else {
            send = new Intent(Intent.ACTION_SEND_MULTIPLE);
            send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        }
        send.setType(sameType ? mimes[0] : "*/*");
        if (title != null && !title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, null);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().runOnUiThread(() -> getActivity().startActivity(chooser));
        JSObject o = new JSObject();
        o.put("where", "share");
        call.resolve(o);
    }
}
