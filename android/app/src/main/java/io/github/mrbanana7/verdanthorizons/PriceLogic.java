package io.github.mrbanana7.verdanthorizons;

import org.json.JSONArray;
import org.json.JSONObject;

/** Bid/Ask of a material from FIO's GET /exchange/{TICKER.EX}, without Android dependencies. */
public final class PriceLogic {

    private PriceLogic() {}

    /** Best Bid ("bid") or Ask ("ask"); null when FIO has neither a quote nor orders. */
    public static Double quote(JSONObject book, String side) {
        if (book == null) return null;
        String top = "bid".equals(side) ? "Bid" : "Ask";
        if (QueueLogic.isSet(book, top)) {
            double v = book.optDouble(top, Double.NaN);
            if (!Double.isNaN(v) && v > 0) return v;
        }
        JSONArray orders = book.optJSONArray("bid".equals(side) ? "BuyingOrders" : "SellingOrders");
        Double best = null;
        if (orders == null) return null;
        for (int i = 0; i < orders.length(); i++) {
            JSONObject o = orders.optJSONObject(i);
            if (o == null || o.optDouble("ItemCount", 0) <= 0) continue;
            double price = o.optDouble("ItemCost", Double.NaN);
            if (Double.isNaN(price)) continue;
            if (best == null || ("bid".equals(side) ? price > best : price < best)) best = price;
        }
        return best;
    }

    /** "bid": fires when Bid ≥ threshold; "ask": when Ask ≤ threshold. */
    public static boolean fires(String side, double value, double threshold) {
        return "bid".equals(side) ? value >= threshold : value <= threshold;
    }
}
