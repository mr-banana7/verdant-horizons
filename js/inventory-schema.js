import { isTicker } from "./ticker.js";

// M78/M80: local hypothetical plans and reserves belong to their company.
// Restored plans never become active until manually revalidated on a fresh snapshot.
export function cleanInventory(raw) {
  const id=v=>typeof v==="string"&&v.length>0&&v.length<=120?v:null;
  const amount=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1e12;
  const reserves=(Array.isArray(raw?.reserves)?raw.reserves:[]).slice(0,1000).filter(x=>x&&typeof x.ticker==="string"&&isTicker(x.ticker)&&amount(x.amount)&&(x.siteId===""||id(x.siteId))).map(x=>({siteId:x.siteId,ticker:x.ticker,amount:x.amount}));
  const plans=(Array.isArray(raw?.plans)?raw.plans:[]).slice(0,100).filter(x=>x&&id(x.id)&&id(x.siteId)&&id(x.storeId)&&id(x.shipId)&&["load","unload"].includes(x.direction)&&typeof x.ticker==="string"&&isTicker(x.ticker)&&amount(x.amount)&&x.amount>0&&Number.isFinite(x.at)&&x.at>0&&x.at<=8640000000000000).map(x=>({id:x.id,siteId:x.siteId,storeId:x.storeId,shipId:x.shipId,direction:x.direction,ticker:x.ticker,amount:x.amount,at:x.at,snapshot:id(x.snapshot)||null}));
  return {reserves:[...new Map(reserves.map(x=>[JSON.stringify([x.siteId,x.ticker]),x])).values()],plans:[...new Map(plans.map(x=>[x.id,x])).values()]};
}
