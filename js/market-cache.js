import { code, dateValue, tickerOf, validNum } from "./data-values.js";
import { KEYS } from "./storage-keys.js";
import { readJSON, writeJSON } from "./storage-json.js";

export const prevKey = (ticker, ex) => ticker + "." + ex;

export const utcDay = t => { const d = new Date(t); return Number.isFinite(d.getTime()) ? d.toISOString().slice(0,10) : ""; };
export function rememberQuotes(days, rows, at) {
  const day=utcDay(at);
  if (!day) return days;
  const previous=utcDay(new Date(at).getTime()-86400e3);
  const old=days[day];
  if (old && Date.parse(old.at)>Date.parse(at)) return days;
  const quotes={...old?.quotes};
  const seen=new Set();
  for(const r of rows){
    const ticker=tickerOf(r), ex=code(r.ExchangeCode);
    if(!ticker||!ex)continue;
    const key=prevKey(ticker,ex);
    const number=v=>typeof v==="number"||typeof v==="string"&&v.trim()!==""?validNum(v):null;
    quotes[key]=seen.has(key)?{bid:null,ask:null}:{bid:number(r.Bid),ask:number(r.Ask)};
    seen.add(key);
  }
  return {...(days[previous]?{[previous]:days[previous]}:{}),[day]:{at,quotes}};
}
export function dailyDelta(row,side,days,at,now=Date.now()) {
  const day=utcDay(now);
  if (!day || utcDay(at)!==day) return null;
  const oldDay=utcDay(now-86400e3);
  const entry=days?.[oldDay];
  if (!entry || utcDay(entry.at)!==oldDay) return null;
  const old=entry.quotes?.[prevKey(row.ticker,row.exchange)]?.[side];
  const value=row[side];
  if (!Number.isFinite(old)||old<=0||!Number.isFinite(value)||value<=0) return null;
  const pct=(value-old)/old*100;
  return Number.isFinite(pct)?pct:null;
}
export function saveMarketCache(market, selected, exchanges, quoteDays) {
  const keep = ["MaterialTicker", "FullTicker", "ExchangeCode", "Bid", "Ask", "Demand", "Supply", "Timestamp"];
  writeJSON(KEYS.marketCache, {
    savedAt: market.downloaded,
    selected,
    exchanges,
    materials: [...market.materials],
    all: market.all.map((x) => Object.fromEntries(keep.filter((k) => x[k] !== undefined).map((k) => [k, x[k]]))),
    quoteDays,
    previousAt: market.previousAt || "",
    previous: market.previous ? [...market.previous].map(([k, v]) => [k, v.bid]) : [],
  });
}

export function readMarketCache() {
  const c = readJSON(KEYS.marketCache, null);
  if (!c || !Array.isArray(c.all) || !c.all.length || !Array.isArray(c.exchanges) || !dateValue(c.savedAt)) return;
  const all = c.all.filter((x) => x && typeof x === "object" && code(x.ExchangeCode) && tickerOf(x));
  const codes = [...new Set(all.map((x) => code(x.ExchangeCode)))].sort();
  const labels = new Map(c.exchanges.filter((o) => Array.isArray(o) && codes.includes(o[0])).map((o) => [o[0], String(o[1])]));
  // Labels saved by v41 and earlier read "Name · CODE": show the code first.
  const label = (id) => {
    const l = labels.get(id) || id;
    return l.endsWith(" · " + id) ? id + " · " + l.slice(0, -(id.length + 3)) : l;
  };
  return { c, all, codes, options: codes.map(id => [id, label(id)]), selected: codes.includes(c.selected) ? c.selected : codes.includes("IC1") ? "IC1" : codes[0] };
}

export function applyMarketCache(market, { c, all, codes }) {
  market.all = all;
  market.materials = new Map((Array.isArray(c.materials) ? c.materials : []).filter((m) => Array.isArray(m) && typeof m[1] === "string"));
  market.availableCodes = new Set(codes);
  market.downloaded = dateValue(c.savedAt);
  let quoteDays = c.quoteDays && typeof c.quoteDays==="object" ? c.quoteDays : {};
  quoteDays = rememberQuotes(quoteDays,all,market.downloaded);
  if (Array.isArray(c.previous) && c.previous.length) {
    market.previous = new Map(c.previous.filter((e) => Array.isArray(e) && typeof e[0] === "string").map(([k, bid]) => [k, { bid: validNum(bid) }]));
    market.previousAt = dateValue(c.previousAt);
  }
  return quoteDays;
}
