package io.github.mrbanana7.verdanthorizons;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class PriceLogicTest {

    @Test
    public void topLevelQuoteWins() throws Exception {
        JSONObject book = new JSONObject("{\"Bid\":91.5,\"Ask\":99,\"BuyingOrders\":[{\"ItemCost\":80,\"ItemCount\":5}]}");
        assertEquals(91.5, PriceLogic.quote(book, "bid"), 1e-9);
        assertEquals(99, PriceLogic.quote(book, "ask"), 1e-9);
    }

    @Test
    public void fallsBackToTheOrderBook() throws Exception {
        JSONObject book = new JSONObject(
            "{\"Bid\":null,\"BuyingOrders\":[{\"ItemCost\":88,\"ItemCount\":5},{\"ItemCost\":90,\"ItemCount\":1},{\"ItemCost\":95,\"ItemCount\":0}]," +
            "\"SellingOrders\":[{\"ItemCost\":101,\"ItemCount\":3},{\"ItemCost\":97.2,\"ItemCount\":2}]}"
        );
        assertEquals(90, PriceLogic.quote(book, "bid"), 1e-9); // the empty order at 95 does not count
        assertEquals(97.2, PriceLogic.quote(book, "ask"), 1e-9);
        assertNull(PriceLogic.quote(new JSONObject("{}"), "ask"));
    }

    @Test
    public void thresholds() {
        assertTrue(PriceLogic.fires("bid", 92.5, 92.5));
        assertFalse(PriceLogic.fires("bid", 92.4, 92.5));
        assertTrue(PriceLogic.fires("ask", 50, 50.1));
        assertFalse(PriceLogic.fires("ask", 51, 50));
    }
}
