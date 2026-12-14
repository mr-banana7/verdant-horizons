/**
 * Workers of one site from FIO /workforce (fields checked on a real response, 7 Dec 2026):
 * Workforces[] {WorkforceTypeName, Population, WorkforceNeeds[] {MaterialTicker, Essential,
 * UnitsPerInterval, UnitsPerOneHundred}}. UnitsPerInterval is what the whole population uses per
 * interval (population / 100 x UnitsPerOneHundred): theoretical demand, not measured withdrawals.
 * M61: developer molp (2024-05-06, official forum topic 6376): integer withdrawals rounded up,
 * next regular event delayed accordingly. Minimum regular interval 24 h; exceptional events possible.
 * The exact phase/grouping/delay is not known. Use a pessimistic regular-cycle scenario for stock
 * risk (ceil per category every 24 h), never for theoretical daily cost.
 * A field that is missing or not a number is dropped, never replaced by a guess.
 */
export const WORKER_INTERVAL_MS = 86400e3;

// Expected material sets from the verified v56 workforce model; no new coefficients.
const EXPECTED_NEEDS = {
  PIONEER:["DW","RAT","OVE","PWO","COF"],
  SETTLER:["DW","RAT","EXO","PT","REP","KOM"],
  TECHNICIAN:["DW","RAT","MED","HMS","SCN","ALE","SC"],
  ENGINEER:["DW","FIM","MED","HSS","PDA","GIN","VG"],
  SCIENTIST:["DW","MEA","MED","LC","WS","WIN","NST"],
};
export function needsComplete(type, needs) {
  const expected=Object.hasOwn(EXPECTED_NEEDS,type)?EXPECTED_NEEDS[type]:null;
  if(!expected||!Array.isArray(needs)||needs.length!==expected.length)return false;
  const keys=new Set(needs.map(n=>n.ticker));
  return expected.every(t=>keys.has(t))&&needs.every(n=>Number.isFinite(n.per100)&&n.per100>=0&&typeof n.essential==="boolean"&&n.essentialKnown!==false);
}
export function demandComplete(t) {
  if(!Number.isFinite(t.population)||t.population<0)return false;
  if(t.population===0)return true;
  return !t.needsIncomplete&&needsComplete(t.type,t.needs)&&t.needs.every(n=>Number.isFinite(n.perInterval)&&n.perInterval>=0&&!(n.perInterval===0&&n.per100>0));
}

