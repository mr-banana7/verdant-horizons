package io.github.mrbanana7.verdanthorizons;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/** Same scenario as the web tests (harness/fixtures.py), so Java and JavaScript must agree. */
public class QueueLogicTest {

    static final long NOW = 1_795_000_000_000L;
    static final long H = 3_600_000L;

    static String order(String recipe, double hours, Long started, Long completion, boolean recurring, boolean halted) {
        return "{\"StandardRecipeName\":\"" + recipe + "\",\"Inputs\":[],\"Outputs\":[{\"MaterialTicker\":\"X\",\"MaterialAmount\":1}]," +
            "\"DurationMs\":" + (long) (hours * H) + ",\"StartedEpochMs\":" + started + ",\"CompletionEpochMs\":" + completion +
            ",\"Recurring\":" + recurring + ",\"IsHalted\":" + halted + "}";
    }

    static JSONArray production() throws Exception {
        return new JSONArray(
            "[" +
            "{\"SiteId\":\"s1\",\"PlanetName\":\"Promitor\",\"Type\":\"FRM\",\"Capacity\":2,\"Orders\":[" +
            order("FRM:4xH2O=>12xBEA", 15, NOW - 3 * H, NOW + 12 * H, false, false) + "," +
            order("FRM:1xH2O=>4xGRN", 12, NOW - (long) (11.3 * H), NOW + (long) (0.7 * H), false, false) + "," +
            order("FRM:1xH2O=>4xGRN", 12, null, null, false, false) + "]}," +
            "{\"SiteId\":\"s1\",\"PlanetName\":\"Promitor\",\"Type\":\"RIG\",\"Capacity\":1,\"Orders\":[" +
            order("RIG:=>40xH2O", 4, NOW - H, NOW + 3 * H, true, false) + "]}," +
            "{\"SiteId\":\"s1\",\"PlanetName\":\"Promitor\",\"Type\":\"FP\",\"Capacity\":1,\"Orders\":[" +
            order("FP:1xBEA=>10xRAT", 6, NOW - (long) (5.5 * H), NOW + H / 2, false, false) + "]}" +
            "]"
        );
    }

    @Test
    public void scheduleMatchesTheWebApp() throws Exception {
        JSONArray p = production();
        QueueLogic.Schedule frm = QueueLogic.schedule(p.getJSONObject(0), NOW);
        // GRN ends at +0.7 h, the queued GRN takes that building until +12.7 h; BEA ends at +12 h.
        assertEquals(NOW + 12 * H, frm.firstIdle);
        assertEquals(NOW + (long) (0.7 * H) + 12 * H, frm.lastEnd);
        assertFalse(frm.recurring);
        assertTrue(QueueLogic.schedule(p.getJSONObject(1), NOW).recurring);
        assertEquals(NOW + H / 2, QueueLogic.schedule(p.getJSONObject(2), NOW).firstIdle);
    }

    @Test
    public void eventsForEveryLeadSkippingRecurringLines() throws Exception {
        List<QueueLogic.Event> ev = QueueLogic.events(production(), new int[] { 15, 1440 }, NOW);
        assertEquals(4, ev.size()); // FRM and FP × 2 leads; RIG is recurring
        QueueLogic.Event fp = ev.get(2);
        assertEquals("FP · Promitor", fp.line);
        assertEquals(NOW + H / 2 - 15 * 60_000L, fp.at);
        assertEquals("FP|15|" + ((NOW + H / 2) / 60_000L), fp.key);
        assertTrue(fp.wholeLine);
        assertFalse(ev.get(0).wholeLine); // FRM: one building frees up before the other
        assertEquals(NOW + 12 * H - 1440 * 60_000L, ev.get(1).at);
    }

    @Test
    public void idleAndHaltedLines() throws Exception {
        JSONArray p = new JSONArray(
            "[{\"Type\":\"farm\",\"PlanetNaturalId\":\"UV-351a\",\"Capacity\":1,\"Orders\":[" +
            order("FRM:1xH2O=>4xGRN", 12, NOW - 20 * H, NOW - 8 * H, false, false) + "," +
            order("FRM:1xH2O=>4xGRN", 12, null, null, false, true) + "]}]"
        );
        JSONObject line = p.getJSONObject(0);
        assertEquals("FRM", QueueLogic.building(line)); // Type not a ticker: taken from the recipe
        assertEquals("UV-351a", QueueLogic.planet(line));
        assertEquals(NOW - 8 * H, QueueLogic.schedule(line, NOW).firstIdle);
        assertTrue(QueueLogic.events(p, new int[] { 0 }, NOW).isEmpty()); // already idle: no warning
    }

    @Test
    public void emptyLineIsIdleNow() throws Exception {
        JSONObject line = new JSONObject("{\"Type\":\"FP\",\"Capacity\":2,\"Orders\":[]}");
        assertEquals(NOW, QueueLogic.schedule(line, NOW).firstIdle);
        assertNull(PriceLogic.quote(null, "bid"));
    }
}
