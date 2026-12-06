package io.github.mrbanana7.verdanthorizons;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Periodic check with the app closed (WorkManager, every 15 minutes or more as chosen in the app):
 * reads the production queues from FIO with the saved key and warns when a line is about to run
 * out of work; checks the armed price alerts on FIO's public order books.
 * A warning is posted when its moment has passed since the last check, so it can be late by at
 * most the chosen interval; warnings the open app already scheduled exactly are skipped.
 */
public class BackgroundCheckWorker extends Worker {

    private static final String ROOT = "https://rest.fnar.net";
    private static final String CHANNEL = "verdant_avvisi";
    private static final long KEEP_SENT_MS = 3L * 24 * 3600 * 1000;

    public BackgroundCheckWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        SharedPreferences p = VerdantNativePlugin.prefs(c);
        JSONObject config = VerdantNativePlugin.config(c);
        long now = System.currentTimeMillis();
        StringBuilder result = new StringBuilder();
        try {
            if (config.optBoolean("queues", true)) result.append(checkQueues(c, p, config, now));
            if (config.optBoolean("prices", true)) result.append(checkPrices(c, p, config, now));
        } catch (Exception e) {
            result.append("errore: ").append(e.getMessage());
        }
        p.edit().putLong("lastRunAt", now).putString("lastResult", result.toString().trim()).apply();
        return Result.success();
    }

    private String checkQueues(Context c, SharedPreferences p, JSONObject config, long now) throws Exception {
        String user = config.optString("username", "");
        String key = SecureKeyStore.load(c);
        if (user.isEmpty() || key == null || !user.equalsIgnoreCase(SecureKeyStore.user(c))) return "code: chiave FIO non salvata. ";
        String body = get("/production/" + URLEncoder.encode(user, "UTF-8"), key);
        if (body == null) return "code: FIO non ha risposto. ";
        JSONArray production = new JSONArray(body);
        p.edit().putString("production", body).putLong("productionAt", now).putString("productionUser", user).apply();

        JSONArray leadsJson = config.optJSONArray("leads");
        int n = leadsJson == null ? 0 : leadsJson.length();
        int[] leads = new int[n];
        for (int i = 0; i < n; i++) leads[i] = leadsJson.optInt(i, 15);
        Set<String> scheduled = strings(config.optJSONArray("scheduled"));
        Set<String> sent = strings(arrayOf(p.getString("sent", "[]")));
        List<QueueLogic.Event> events = QueueLogic.events(production, leads, now);
        int posted = 0;
        for (QueueLogic.Event e : events) {
            if (e.at > now || scheduled.contains(e.key) || sent.contains(e.key)) continue;
            String when = DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(e.deadline));
            String text = (e.wholeLine ? "La linea resta" : "Un edificio resta") + " senza lavoro fra " + span(e.deadline - now) + " (alle " + when + ").";
            notify(c, 20000 + Math.abs(e.key.hashCode() % 10000), "Coda in scadenza: " + e.line, text);
            sent.add(e.key);
            posted++;
        }
        // Forget keys whose deadline is long gone (the key ends with the deadline in minutes).
        JSONArray keep = new JSONArray();
        for (String k : sent) {
            try {
                long deadline = Long.parseLong(k.substring(k.lastIndexOf('|') + 1)) * 60000L;
                if (deadline > now - KEEP_SENT_MS) keep.put(k);
            } catch (Exception ignored) {}
        }
        p.edit().putString("sent", keep.toString()).apply();
        return "code: " + production.length() + " linee, " + posted + " avvisi. ";
    }

    private String checkPrices(Context c, SharedPreferences p, JSONObject config, long now) throws Exception {
        JSONArray alerts = config.optJSONArray("alerts");
        if (alerts == null || alerts.length() == 0) return "";
        JSONArray triggered = arrayOf(p.getString("triggered", "[]"));
        Set<String> done = new HashSet<>();
        for (int i = 0; i < triggered.length(); i++) done.add(String.valueOf(triggered.optJSONObject(i).optLong("id")));
        int fired = 0;
        for (int i = 0; i < Math.min(alerts.length(), 100); i++) {
            JSONObject a = alerts.optJSONObject(i);
            if (a == null || done.contains(String.valueOf(a.optLong("id")))) continue;
            String ticker = a.optString("ticker", "");
            String ex = a.optString("ex", "");
            String side = a.optString("side", "bid");
            if (!ticker.matches("[A-Z0-9]{1,16}") || !ex.matches("[A-Z0-9]{2,4}")) continue;
            String body = get("/exchange/" + ticker + "." + ex, null);
            Double value = body == null ? null : PriceLogic.quote(new JSONObject(body), side);
            if (value == null || !PriceLogic.fires(side, value, a.optDouble("price", Double.NaN))) continue;
            JSONObject t = new JSONObject();
            t.put("id", a.optLong("id"));
            t.put("value", value);
            t.put("at", now);
            triggered.put(t);
            String label = "bid".equals(side) ? "Bid sale a " : "Ask scende a ";
            notify(c, 30000 + (int) (Math.abs(a.optLong("id")) % 9999), "Alert prezzo: " + ticker + " su " + ex, label + String.format(java.util.Locale.ITALY, "%,.2f", value) + " (soglia " + String.format(java.util.Locale.ITALY, "%,.2f", a.optDouble("price")) + ").");
            fired++;
        }
        p.edit().putString("triggered", triggered.toString()).apply();
        return "prezzi: " + fired + " alert scattati.";
    }

    /** GET with a time limit; null when FIO does not answer with data. */
    private static String get(String path, String key) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(ROOT + path).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("Accept", "application/json");
            if (key != null) conn.setRequestProperty("Authorization", key);
            if (conn.getResponseCode() != 200) return null;
            try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int r;
                while ((r = in.read(buf)) != -1) out.write(buf, 0, r);
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void notify(Context c, int id, String title, String text) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Code e prezzi", NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent tap = open == null ? null : PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_verdant)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true);
        if (tap != null) b.setContentIntent(tap);
        NotificationManagerCompat.from(c).notify(id, b.build());
    }

    private static String span(long ms) {
        long min = Math.max(0, Math.round(ms / 60000.0));
        if (min < 60) return min + " min";
        long h = min / 60;
        if (h < 48) return h + " h " + (min % 60) + " min";
        return (h / 24) + " g " + (h % 24) + " h";
    }

    private static JSONArray arrayOf(String s) {
        try {
            return new JSONArray(s);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static Set<String> strings(JSONArray a) {
        Set<String> out = new HashSet<>();
        if (a != null) for (int i = 0; i < a.length(); i++) out.add(a.optString(i));
        return out;
    }
}
