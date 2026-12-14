export function span(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return min + " min";
  const h = Math.floor(min / 60);
  if (h < 48) return h + " h " + String(min % 60).padStart(2, "0") + " min";
  return Math.floor(h / 24) + " g " + (h % 24) + " h";
}

// M36: a weekday alone is read as "the next one": 8 days ahead "gio 03:44" looked like tomorrow. From
// 5 days ahead (or back) the date is added too.
export function clock(t, now) {
  const d = new Date(t);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const far = Math.abs(t - now) >= 5 * 86400e3;
  return d.toLocaleString("it-IT", sameDay ? { hour: "2-digit", minute: "2-digit" } : far ? { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

export function ago(iso, now) {
  const ms = now - (typeof iso === "number" ? iso : new Date(iso).getTime());
  return ms < 60000 ? "adesso" : span(ms) + " fa";
}

export const leadText = (lead) =>
  lead <= 0 ? "" :
  lead % 1440 === 0 ? `fra ${lead === 1440 ? "1 giorno" : lead / 1440 + " giorni"}, ` :
  lead % 60 === 0 ? `fra ${lead / 60} h, ` :
  lead > 60 ? `fra ${Math.floor(lead / 60)} h ${lead % 60} min, ` : `fra ${lead} min, `;

