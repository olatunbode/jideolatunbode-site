// The opening book: named lines (data/lines.json), every position in them (data/nodes.json) and the openings' guide text.
export const B = { lines: [], fams: [], byId: new Map(), ready: false };
let nodes = [], at = new Map();

// A short fingerprint of a position, the same as the one the data was built with.
export function hash(fen) {
  const s = fen.split(" ").slice(0, 4).join(" ");
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + " answered " + r.status); return r.json(); };

export async function load() {
  const [l, n, f] = await Promise.all([get("data/lines.json"), get("data/nodes.json"), get("data/openings.json")]);
  B.lines = l.map(([id, eco, name, fam, sans, end, extra]) => ({ id, eco, name, fam, sans: sans.split(" "), end, extra }));
  B.lines.forEach((x) => B.byId.set(x.id, x));
  B.fams = f; f.forEach((x, i) => { x.idx = i; x.lines = []; });
  for (const x of B.lines) if (!x.extra) f[x.fam].lines.push(x);
  nodes = n; n.forEach((x, i) => at.set(x[0], i));
  B.named = B.lines.filter((x) => !x.extra).length;
  B.ready = true;
}

// node: [fingerprint, engine score for White, engine's best move, named lines below, "move:node ...", line index or -1]
const view = (i) => { const n = nodes[i]; return { i, cp: n[1], best: n[2], w: n[3], kids: n[4], line: n[5] < 0 ? null : B.lines[n[5]] }; };
export const nodeAt = (i) => view(i);
export function find(fen) { const i = at.get(hash(fen)); return i === undefined ? null : view(i); }
export function kids(node) {
  if (!node || !node.kids) return [];
  return node.kids.split(" ").map((e) => { const [uci, i] = e.split(":"); return { uci, ...view(+i) }; }).sort((a, b) => b.w - a.w);
}
// A known reply, picked at random: common branches come up more often, and clearly bad ones are left out.
export function reply(fen, turn, rnd = Math.random, limit = 70) {
  const all = kids(find(fen)); if (!all.length) return null;
  const s = turn === "w" ? 1 : -1, top = Math.max(...all.map((k) => k.cp * s));
  const ok = all.filter((k) => top - k.cp * s <= limit), sum = ok.reduce((t, k) => t + k.w, 0);
  let r = rnd() * sum;
  for (const k of ok) if ((r -= k.w) <= 0) return k;
  return ok[0];
}
export const short = (name) => name.replace(/^[^:]*: /, "");
