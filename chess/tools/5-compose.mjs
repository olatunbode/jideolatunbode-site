// Composes positions for the rarer techniques, and keeps one only when the engine finds a single clearly best move.
import fs from "fs";
import { Chess } from "../js/chess.js";
import { technique, win, toMove } from "../js/explain.js";
import { engine } from "./eng.mjs";
const W = process.argv[2], MIN = +process.argv[3], CAP = 9, e = engine(), got = {}, R = (n) => Math.floor(Math.random() * n);
const WANT = ["pin", "skewer", "discovered-attack", "remove-the-defender", "deflection", "promotion", "back-rank-mate", "trapped-piece", "fork"];
const t0 = Date.now();
if (W === "c") {
  // castling: opening positions where the engine's best move is to castle, by a clear margin
  const { nodes } = JSON.parse(fs.readFileSync("work/prep.json"));
  for (const f of ["work/ev0.txt", "work/ev1.txt", "work/ev2.txt"]) for (const l of fs.readFileSync(f, "utf8").trim().split("\n")) {
    const [i, , b] = l.split(" "), fen = nodes[i].k + " 0 1", side = fen.split(" ")[1];
    if (!(b === "e1g1" || b === "e8g8" || b === "e1c1" || b === "e8c8") || b[1] !== (side === "w" ? "1" : "8")) continue;
    if (new Chess(fen).get(b.slice(0, 2)).type !== "k") continue;
    if (Date.now() - t0 > MIN * 6e4) break;
    const r = await e.go(fen, { ms: 400, multipv: 2 });
    if (r.best !== b || !r.lines[1] || win(r.lines[0]) - win(r.lines[1]) < 4.5) continue;
    fs.appendFileSync("work/pz9.txt", JSON.stringify({ t: "castle", fen, sol: [b], pv: r.lines[0].pv.slice(0, 8), s: r.lines[0].cp, s2: r.lines[1].cp, n: 30 }) + "\n"); got.castle = (got.castle || 0) + 1;
  }
} else while (Date.now() - t0 < MIN * 6e4) {
  const b = {}, put = (s, p) => { if (b[s]) return false; b[s] = p; return true; };
  const ks = ["g1", "h1", "g1", "e2", "c1"][R(5)], kb = ["g8", "h8", "g8", "e7", "c8"][R(5)];
  put(ks, "K"); put(kb, "k");
  for (const f of "abcdefgh") { if (Math.random() < 0.72) put(f + [2, 2, 2, 3, 4, 7][Math.random() < 0.12 ? 5 : R(5)], "P"); if (Math.random() < 0.72) put(f + [7, 7, 7, 6, 5, 2][Math.random() < 0.12 ? 5 : R(5)], "p"); }
  const rand = () => "abcdefgh"[R(8)] + (1 + R(8));
  const sets = ["QRB", "QRN", "RRB", "RBN", "RB", "RN", "QB", "QN", "QR", "BN", "RBB"][R(11)];
  for (const p of sets) while (!put(rand(), p));
  const s2 = ["QRB", "QRN", "RRN", "RBN", "RB", "RN", "QN", "QB", "QR", "BN"][R(10)].toLowerCase();
  for (const p of s2) while (!put(rand(), p));
  let rows = [];
  for (let r = 8; r; r--) { let row = "", gap = 0; for (const f of "abcdefgh") { const p = b[f + r]; if (!p) gap++; else { row += (gap || "") + p; gap = 0; } } rows.push(row + (gap || "")); }
  const turn = Math.random() < 0.6 ? "w" : "b", fen = rows.join("/") + " " + turn + " - - 0 1";
  let c; try { c = new Chess(fen); if (new Chess(rows.join("/") + " " + (turn === "w" ? "b" : "w") + " - - 0 1").inCheck() || c.inCheck() || c.isGameOver()) continue; } catch { continue; }
  const a = await e.go(fen, { depth: 7, multipv: 2 }), x = a.lines[0], y = a.lines[1];
  if (!x || !y || win(x) < 65 || win(x) - win(y) < 20 || win(y) > 72) continue;
  const q = technique(fen, x.pv);
  if (!WANT.includes(q) || (got[q] || 0) >= CAP) continue;
  const d = await e.go(fen, { ms: 500, multipv: 2 }), u = d.lines[0], v = d.lines[1];
  if (d.best !== a.best || win(u) < 70 || win(u) - win(v) < 20 || (u.mate > 0 && v.mate > 0)) continue;
  const sol = [d.best], g = new Chess(fen); g.move(toMove(d.best));
  const want = u.mate > 0 ? 2 * u.mate - 1 : 3; let ok = true;
  while (!g.isGameOver() && sol.length < want) {
    const o = await e.go(g.fen(), { depth: 13 }); g.move(toMove(o.best)); if (g.isGameOver()) { ok = false; break; }
    const m = await e.go(g.fen(), { ms: 250, multipv: 2 }), p = m.lines[0], z = m.lines[1];
    if (z && (p.mate > 0 ? z.mate > 0 && p.mate !== 1 : win(p) - win(z) < 15)) { if (u.mate > 0) ok = false; break; }
    sol.push(o.best, m.best); g.move(toMove(m.best));
  }
  if (!ok || (u.mate > 0 && !g.isCheckmate())) continue;
  const t = technique(fen, u.mate > 0 ? sol : d.lines[0].pv);
  if (!WANT.includes(t) || (got[t] || 0) >= CAP) continue;
  got[t] = (got[t] || 0) + 1;
  fs.appendFileSync(`work/pz${W}.txt`, JSON.stringify({ t, fen, sol, pv: u.pv.slice(0, 8), s: u.mate != null ? "#" + u.mate : u.cp, s2: v.mate != null ? "#" + v.mate : v.cp, n: 20 }) + "\n");
  if (WANT.every((k) => got[k] >= CAP)) break;
}
console.log(W, JSON.stringify(got));
process.exit();
