import { emit } from "./state.js";
import { activeProfile } from "./store.js";
import { GROUP, scheduleGroup, settings } from "./notify.js";
import { allLines } from "./queue-model.js";
import { clock, leadText } from "./queue-format.js";

const snapshot = () => activeProfile()?.fioSnapshot;

let notifiedFor = "";
let scheduledKeys = [];

/** Schedule "a line is about to run out of work" notifications from the FIO snapshot. */
export function syncNotifications(force = false) {
  const snap = snapshot();
  const prefs = settings();
  const signature = [activeProfile()?.name, snap?.syncedAt, prefs.queues, prefs.leads.join(",")].join("|");
  if (!force && signature === notifiedFor) return;
  notifiedFor = signature;
  const now = Date.now();
  const events = !snap || !prefs.queues ? [] : allLines(snap, now)
    .filter((l) => l.state.sortKey !== Infinity && l.s.firstIdle > now)
    .flatMap((l) =>
      prefs.leads.map((lead) => ({
        // Same key as QueueLogic.java: the background check skips what is scheduled here.
        key: `${l.line.building}|${lead}|${Math.floor(l.s.firstIdle / 60000)}`,
        at: l.s.firstIdle - lead * 60000,
        title: `Coda in scadenza: ${l.title}`,
        body: `${l.s.lastEnd > l.s.firstIdle ? "Un edificio resta" : "La linea resta"} senza lavoro ${leadText(lead)}alle ${clock(l.s.firstIdle, l.s.firstIdle - lead * 60000)}.`,
      })),
    );
  scheduledKeys = events.filter((e) => e.at > now + 5000).map((e) => e.key);
  scheduleGroup(GROUP.queues, events);
  emit("queue-notifications");
}

/** Keys of the queue warnings scheduled by the open app (for the background check). */
export const queueNotificationKeys = () => scheduledKeys;

