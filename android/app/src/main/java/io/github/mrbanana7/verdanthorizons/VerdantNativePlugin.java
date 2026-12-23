package io.github.mrbanana7.verdanthorizons;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.OutputStream;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * Bridge between the web app and Android: the FIO key in the Keystore, and the periodic
 * background check (queues and price alerts) that runs with the app closed.
 * Called from JavaScript with Capacitor.nativePromise("VerdantNative", method, options).
 */
@CapacitorPlugin(name = "VerdantNative")
public class VerdantNativePlugin extends Plugin {

    static final String PREFS = "verdant_background";
    static final String WORK = "verdant-background-check";
    private static final Pattern KEY_FORMAT = Pattern.compile("^[a-fA-F0-9-]{32,36}$");

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // Storage Access Framework: no broad storage permission and no silent WebView blob download.
    @PluginMethod
    public void saveExport(PluginCall call) {
        String name = call.getString("name", "");
        String mime = call.getString("mime", "application/octet-stream");
        String data = call.getString("data");
        if (name == null || name.trim().isEmpty() || name.length() > 255 ||
            name.contains("/") || name.contains("\\") || name.indexOf(0) >= 0 ||
            data == null || mime == null || !mime.matches("[a-zA-Z0-9.+_-]+/[a-zA-Z0-9.+_-]+")) {
            call.reject("File non valido");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mime);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "exportResult");
        } catch (Exception e) {
            call.reject("Selettore file non disponibile");
        }
    }

    @ActivityCallback
    private void exportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.reject("Destinazione non disponibile");
            return;
        }
        try {
            byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new java.io.IOException("Destinazione non scrivibile");
                out.write(bytes);
            }
            JSObject response = new JSObject();
            response.put("saved", true);
            call.resolve(response);
        } catch (Exception e) {
            call.reject("Scrittura file non riuscita");
        }
    }

    @PluginMethod
    public void saveKey(PluginCall call) {
        String user = call.getString("user", "");
        String key = call.getString("key", "");
        if (user == null || user.isEmpty() || user.length() > 80 || key == null || !KEY_FORMAT.matcher(key).matches()) {
            call.reject("Dati non validi");
            return;
        }
        try {
            SecureKeyStore.save(getContext(), user, key);
            call.resolve();
        } catch (Exception e) {
            call.reject("Salvataggio non riuscito: " + e.getMessage());
        }
    }

    @PluginMethod
    public void loadKey(PluginCall call) {
        JSObject r = new JSObject();
        String key = SecureKeyStore.load(getContext());
        r.put("user", key == null ? "" : SecureKeyStore.user(getContext()));
        r.put("key", key == null ? "" : key);
        call.resolve(r);
    }

    @PluginMethod
    public void deleteKey(PluginCall call) {
        SecureKeyStore.delete(getContext());
        call.resolve();
    }

    /**
     * Settings from the app: {enabled, intervalMin, username, leads[], queues, prices, alerts[],
     * scheduled[]}. Starts, changes or stops the periodic background check.
     */
    @PluginMethod
    public void configure(PluginCall call) {
        JSObject config = call.getObject("config", new JSObject());
        Context c = getContext();
        SharedPreferences p = prefs(c);
        int previous = p.getInt("intervalMin", 0);
        int interval = Math.max(15, config.optInt("intervalMin", 60)); // Android's minimum is 15 minutes
        boolean enabled = config.optBoolean("enabled", false);
        // Triggered alerts were read by the app, which sends back only the still armed ones.
        p.edit().putString("config", config.toString()).putInt("intervalMin", enabled ? interval : 0).remove("triggered").apply();
        WorkManager wm = WorkManager.getInstance(c);
        if (!enabled) {
            wm.cancelUniqueWork(WORK);
        } else {
            Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
            PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(BackgroundCheckWorker.class, interval, TimeUnit.MINUTES).setConstraints(net).build();
            wm.enqueueUniquePeriodicWork(WORK, previous == interval ? ExistingPeriodicWorkPolicy.KEEP : ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE, req);
        }
        call.resolve();
    }

    /** Runs the background check once, now (button "Controlla ora"). */
    @PluginMethod
    public void runNow(PluginCall call) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager.getInstance(getContext()).enqueue(new OneTimeWorkRequest.Builder(BackgroundCheckWorker.class).setConstraints(net).build());
        call.resolve();
    }

    /** What the background check found while the app was closed. */
    @PluginMethod
    public void getBackground(PluginCall call) {
        SharedPreferences p = prefs(getContext());
        JSObject r = new JSObject();
        r.put("lastRunAt", p.getLong("lastRunAt", 0));
        r.put("lastResult", p.getString("lastResult", ""));
        r.put("productionAt", p.getLong("productionAt", 0));
        r.put("productionUser", p.getString("productionUser", ""));
        r.put("production", p.getString("production", ""));
        r.put("triggered", p.getString("triggered", "[]"));
        call.resolve(r);
    }

    static JSONObject config(Context c) {
        try {
            return new JSONObject(prefs(c).getString("config", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }
}
