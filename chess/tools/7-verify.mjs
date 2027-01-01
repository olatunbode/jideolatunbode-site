// Independent check of every shipped technique position: legal, and the engine agrees on each of our moves.
import fs from "fs";
import { Chess } from "../js/chess.js";
import { toMove, win } from "../js/explain.js";
import { engine } from "./eng.mjs";
const W = +process.argv[2], N = +process.argv[3], e = engine();
const T = JSON.parse(fs.readFileSync("../data/techniques.json"));
const all = T.filter((t) => t.k !== "play").flatMap((t) => t.items.map((x, i) => ({ s: t.s, i, fen: x[0], sol: x[1].split(" ") }))).filter((x) => !process.argv[5] || process.argv[5].includes(x.s)).filter((_, k) => k % N === W);
let bad = 0;
for (const x of all) {
  const c = new Chess(x.fen); let why = "";
  if (x.sol.length % 2 === 0) why = "even";
  for (let k = 0; k < x.sol.length && !why; k++) {
    if (k % 2 === 0) {
      const r = await e.go(c.fen(), { ms: +process.argv[4] || 260, multipv: 2 }), a = r.lines[0], b = r.lines[1];
      if (r.best !== x.sol[k] && !(x.s === "famous-mates" && k)) why = `move ${k}: engine ${r.best} (${a.cp ?? "#" + a.mate}) not ${x.sol[k]}`;
      else if (k === 0 && b && win(a) - win(b) < 3.5 && !(a.mate > 0)) why = "margin " + (win(a) - win(b)).toFixed(1);
    }
    try { c.move(toMove(x.sol[k])); } catch { why = "illegal"; }
  }
  if (!why && /mate/.test(x.s) && !c.isCheckmate()) why = "no mate";
  if (why && !/mate/.test(x.s)) fs.appendFileSync("work/bad.txt", x.fen + "\n");
  if (why) { bad++; console.log("BAD", x.s, x.i, why, x.fen); }
}
console.log(W, all.length, "checked,", bad, "bad"); process.exit();
