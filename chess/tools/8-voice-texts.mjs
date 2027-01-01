// Lists every sentence the voice can say, in voice.json: [name, sentence, group].
import fs from "fs";
import { Chess } from "../js/chess.js";
import { facts, NAME } from "../js/explain.js";
import { moveTalk, moveName, clip, clean } from "../js/spoken.js";
import { LINES, FIRST } from "../js/wit.js";
const J = (f) => JSON.parse(fs.readFileSync("../data/" + f));
const all = new Map(), add = (t, g) => { const k = clip(t); if (all.has(k) && all.get(k)[0] !== t) throw new Error("clash " + t); if (!all.has(k)) all.set(k, [t, g]); };
const seen = new Set();
const edge = (fen, m, ns, g) => { const k = fen.split(" ").slice(0, 4) + m.san + ns; if (seen.has(k)) return; seen.add(k); const f = facts(fen, m.from + m.to + (m.promotion || "")); for (const n of ns) for (const t of moveTalk(f, n)) add(t, g); };
for (const t of [...Object.values(LINES).flat(), ...FIRST]) add(clean(t), "jokes");
for (const l of J("lines.json")) { const c = new Chess(); for (const s of l[4].split(" ")) { const fen = c.fen(); edge(fen, c.move(s), [2, 3], "o" + l[3]); } }
for (const t of J("techniques.json")) for (const x of t.items) { if (t.k === "play") continue; const c = new Chess(x[0]); for (const u of x[1].split(" ")) { const fen = c.fen(); edge(fen, c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), [3], "t-" + t.s); } }
// Endings are played against the engine, so any move can come up.
for (const p of "knbrq") for (const f of "ABCDEFGH") for (let r = 1; r < 9; r++) for (const w of [" to ", " takes "]) add(NAME[p][0].toUpperCase() + NAME[p].slice(1) + w + f + r + ".", "m" + p);
for (const [i, f] of [..."ABCDEFGH"].entries()) for (let r = 1; r < 9; r++) { add(`Pawn to ${f}${r}.`, "mp"); for (const d of [-1, 1]) if ("ABCDEFGH"[i + d] && r > 1 && r < 8) add(`${"ABCDEFGH"[i + d]} pawn takes ${f}${r}.`, "mp"); }
for (const p of "qrbn") add("It becomes a " + NAME[p] + ".", "mp");
add("Castles kingside.", "mk"); add("Castles queenside.", "mk"); add("It is checkmate.", "mk");
fs.writeFileSync("work/voice.json", JSON.stringify([...all].map(([k, [t, g]]) => [k, t, g]), null, 0).replace(/\],\[/g, "],\n["));
console.log(all.size, "sentences,", [...all.values()].reduce((a, x) => a + x[0].length, 0), "letters; brackets left:", [...all.values()].filter((x) => /[()+#=]|[a-h][1-8]\b/.test(x[0])).length);
