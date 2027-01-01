// Every move the lessons can show in an opening must have its sentences in voice.json.
import fs from "fs"; import "./test-page.mjs";
const { B, find, kids, load } = await import("../js/book.js").then((m) => (console.log(Object.keys(m).join()), m));
if (load) await load();
const { Chess } = await import("../js/chess.js"); const { facts } = await import("../js/explain.js"); const { moveTalk, clip } = await import("../js/spoken.js");
const book = new Set(JSON.parse(fs.readFileSync("work/voice.json")).map((x) => x[0])), miss = new Set(), seen = new Set(), todo = [new Chess().fen()]; let n = 0;
while (todo.length) { const fen = todo.pop(), k = fen.split(" ").slice(0, 4).join(" "); if (seen.has(k)) continue; seen.add(k);
  for (const y of kids(find(fen))) { const f = facts(fen, y.uci); n++; for (const q of [2, 3]) for (const t of moveTalk(f, q)) if (!book.has(clip(t))) miss.add(t); todo.push(f.m.after); } }
console.log(seen.size, "positions,", n, "moves, missing", miss.size, [...miss].slice(0, 5)); fs.writeFileSync("miss.json", JSON.stringify([...miss])); process.exit();
