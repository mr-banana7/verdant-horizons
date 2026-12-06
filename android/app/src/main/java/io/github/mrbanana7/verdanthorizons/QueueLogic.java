package io.github.mrbanana7.verdanthorizons;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Production queues from FIO (GET /production/{user}), without any Android dependency so it can be
 * unit-tested. Mirrors scheduleLine() in js/queues.js: running orders end at CompletionEpochMs,
 * queued orders take the first building that frees up, halted orders are ignored.
 */
public final class QueueLogic {

    private static final Pattern TICKER = Pattern.compile("^[A-Z0-9]{2,3}$");
    private static final Pattern RECIPE_PREFIX = Pattern.compile("^([A-Z0-9]{2,4})[:@]");

    private QueueLogic() {}

    /** A moment to warn about: a line will run out of work at {@code deadline}. */
    public static final class Event {

        public final String key;
        public final String line;
        public final long at;
        public final long deadline;
        public final boolean wholeLine;

        Event(String key, String line, long at, long deadline, boolean wholeLine) {
            this.key = key;
            this.line = line;
            this.at = at;
            this.deadline = deadline;
            this.wholeLine = wholeLine;
        }
    }

    /** Result of scheduling one line. */
    public static final class Schedule {

        public long firstIdle; // a building runs out of work
        public long lastEnd; // the whole line runs out of work
        public boolean recurring;
    }

    /** Same key as js/queues.js, so the app and the background check do not warn twice. */
    public static String key(String building, int leadMinutes, long deadline) {
        return building + "|" + leadMinutes + "|" + (deadline / 60000L);
    }

    static boolean isSet(JSONObject o, String field) {
        return o.has(field) && !o.isNull(field);
    }

    static long num(JSONObject o, String field) {
        return isSet(o, field) ? (long) o.optDouble(field, 0) : 0L;
    }

    public static String building(JSONObject line) {
        String type = line.optString("Type", "").trim().toUpperCase();
        if (TICKER.matcher(type).matches()) return type;
        JSONArray orders = line.optJSONArray("Orders");
        if (orders != null) {
            for (int i = 0; i < orders.length(); i++) {
                JSONObject o = orders.optJSONObject(i);
                if (o == null) continue;
                Matcher m = RECIPE_PREFIX.matcher(o.optString("StandardRecipeName", ""));
                if (m.find()) return m.group(1);
            }
        }
        if (!type.isEmpty()) return type.length() > 12 ? type.substring(0, 12) : type;
        return "LINEA";
    }

    public static String planet(JSONObject line) {
        for (String f : new String[] { "PlanetName", "PlanetNaturalId", "PlanetIdentifier" }) {
            String v = line.optString(f, "");
            if (isSet(line, f) && !v.isEmpty()) return v;
        }
        return "";
    }

    public static Schedule schedule(JSONObject line, long now) {
        Schedule s = new Schedule();
        int capacity = (int) Math.max(1, Math.min(200, Math.floor(line.optDouble("Capacity", 1))));
        List<Long> ends = new ArrayList<>();
        List<Long> queued = new ArrayList<>();
        JSONArray orders = line.optJSONArray("Orders");
        int count = orders == null ? 0 : Math.min(orders.length(), 200);
        for (int i = 0; i < count; i++) {
            JSONObject o = orders.optJSONObject(i);
            if (o == null || o.optBoolean("IsHalted", false)) continue;
            long duration = num(o, "DurationMs");
            JSONArray outputs = o.optJSONArray("Outputs");
            if (duration <= 0 || outputs == null || outputs.length() == 0) continue;
            if (o.optBoolean("Recurring", false)) s.recurring = true;
            long started = num(o, "StartedEpochMs");
            if (started > 0) {
                long completion = num(o, "CompletionEpochMs");
                ends.add(completion > 0 ? completion : started + duration);
            } else {
                queued.add(duration);
            }
        }
        int slots = Math.max(Math.max(capacity, ends.size()), 1);
        while (ends.size() < slots) ends.add(now); // idle buildings
        for (long duration : queued) {
            int best = 0;
            for (int i = 1; i < ends.size(); i++) if (ends.get(i) < ends.get(best)) best = i;
            ends.set(best, ends.get(best) + duration);
        }
        s.firstIdle = Long.MAX_VALUE;
        s.lastEnd = Long.MIN_VALUE;
        for (long e : ends) {
            s.firstIdle = Math.min(s.firstIdle, e);
            s.lastEnd = Math.max(s.lastEnd, e);
        }
        return s;
    }

    /**
     * Warnings for every line and every lead time. Lines with recurring orders never run dry and
     * lines already idle need no warning.
     */
    public static List<Event> events(JSONArray production, int[] leadMinutes, long now) {
        List<Event> out = new ArrayList<>();
        if (production == null) return out;
        for (int i = 0; i < Math.min(production.length(), 200); i++) {
            JSONObject line = production.optJSONObject(i);
            if (line == null) continue;
            Schedule s = schedule(line, now);
            if (s.recurring || s.firstIdle <= now) continue;
            String building = building(line);
            String planet = planet(line);
            String name = building + (planet.isEmpty() ? "" : " · " + planet);
            for (int lead : leadMinutes) {
                out.add(new Event(key(building, lead, s.firstIdle), name, s.firstIdle - lead * 60000L, s.firstIdle, s.lastEnd <= s.firstIdle));
            }
        }
        return out;
    }
}
