// What the page remembers: lines learned, games, mistakes to fix, settings and the game in progress.
// Saved in this browser. Where the page is hosted with an account database (claude.ai artifacts), it is saved there too.
const KEY = "chess-trainer-v1";
const fresh = () => ({ lines: {}, tech: {}, games: [], fix: [], set: {}, game: null, gameT: 0 });
export const S = fresh();
export const sync = { state: "local" }; // local, synced, failed
let doc = null, timer = null, busy = false, again = false;
const subs = new Set();
export const onSync = (f) => subs.add(f);
const tell = () => subs.forEach((f) => f());

function merge(o) {
  if (!o) return;
  for (const part of ["lines", "tech"]) for (const k in o[part] || {}) if (!S[part][k] || o[part][k].t > S[part][k].t) S[part][k] = o[part][k];
  const join = (a, b, n) => { const m = new Map(); for (const x of [...(b || []), ...a]) { const y = m.get(x.id); if (!y || (x.u || x.t) >= (y.u || y.t)) m.set(x.id, x); } return [...m.values()].sort((x, y) => y.t - x.t).slice(0, n); };
  S.games = join(S.games, o.games, 40); S.fix = join(S.fix, o.fix, 60);
  if ((o.set?.t || 0) > (S.set.t || 0)) S.set = o.set;
  if ((o.gameT || 0) > S.gameT) { S.game = o.game; S.gameT = o.gameT; }
}

try { merge(JSON.parse(localStorage.getItem(KEY))); } catch {}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  clearTimeout(timer); timer = setTimeout(push, 1500);
}
async function push() {
  if (!doc) return;
  if (busy) { again = true; return; }
  busy = true;
  try { await doc.set(JSON.parse(JSON.stringify(S))); sync.state = "synced"; } catch { sync.state = "failed"; }
  busy = false; tell();
  if (again) { again = false; push(); }
}

export async function connect(after) {
  try {
    const use = globalThis.claude?.use; if (!use) return;
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const id = await user?.id(); if (!db || !id) return;
    const d = db.doc("data/users/" + id + "/progress");
    let snap = await d.get();
    if (snap.metadata?.fromCache && !snap.exists) snap = await d.get();
    if (snap.metadata?.fromCache && !snap.exists) return; // can't tell yet whether something is stored: don't overwrite it
    if (snap.exists) merge(JSON.parse(JSON.stringify(snap.data())));
    doc = d; sync.state = "synced"; save(); after?.(); tell();
  } catch { sync.state = "failed"; tell(); }
}

// Spaced practice: each clean run moves a line to a longer wait.
const DAY = 864e5, WAIT = [1, 3, 7, 14, 30, 60];
export function practised(id, clean) {
  const l = S.lines[id] || { box: -1 };
  const box = clean ? Math.min(WAIT.length - 1, l.box + 1) : Math.max(0, l.box - 1), now = Date.now();
  S.lines[id] = { box, t: now, due: now + (clean ? WAIT[box] : 0.01) * DAY, ok: clean || l.ok || false };
  save();
  return clean ? WAIT[box] : 0;
}
export const due = () => Object.entries(S.lines).filter(([, l]) => l.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).map((x) => x[0]);
export const known = (id) => !!S.lines[id]?.ok;
