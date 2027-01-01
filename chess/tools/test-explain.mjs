import { coach } from "../js/explain.js"; import { Chess } from "../js/chess.js"; import { engine } from "./eng.mjs";
const e = engine(); const P = (s) => { const c = new Chess(); for (const m of s.split(" ")) c.move(m); return c.fen(); };
const T = [
 ["scholar allowed", P("e4 e5 Bc4 Nc6 Qh5"), "g8f6"],
 ["fork allowed", "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/4K2R b - - 0 1", "a7a6"],
 ["missed mate", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "d1d7"],
 ["missed capture", "4k3/8/8/3r4/8/2N5/5PPP/6K1 w - - 0 1", "g1f1"],
 ["stalemate", "7k/5Q2/8/6K1/8/8/8/8 w - - 0 1", "g5g6"],
 ["guard moved", "4k3/8/5n2/8/4P3/2N5/5PPP/6K1 w - - 0 1", "c3b5"],
 ["attacked ignored", P("e4 e5 Nf3 Nc6 Bb5 a6"), "e1g1"],
 ["king walk", P("e4 e5 Nf3 Nc6 Bc4 Nf6"), "e1e2"],
 ["same piece twice", P("e4 e5 Nf3 Nc6 Bb5 Nf6"), "b5c4"],
 ["f pawn", P("e4 e5 Nf3"), "f7f6"],
 ["queen grab", P("e4 e5 Nf3 Nc6 Bc4 Nd4"), "f3e5"],
 ["back rank", "3r2k1/5ppp/8/8/8/8/1R3PPP/6K1 w - - 0 1", "b2b7"],
 ["losing anyway", "4k3/8/8/8/8/2n5/8/R3K2q w - - 0 1", "e1f2"],
 ["passive", P("d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7"), "g5c1"],
 ["pin piece", P("e4 e5 Nf3 d6 d4 Bg4"), "f1d3"],
];
for (const [n, f, u] of T) { const a = await e.go(f, { ms: 700 }); const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); const b = c.isGameOver() ? null : await e.go(c.fen(), { ms: 700 }); const r = coach(f, u, a, b); console.log("##", n, "|", r.grade, Math.round(r.loss), "|", r.title, "\n   ", r.text.join(" "), "\n   ", r.fix || "-", "| TIP", r.tip || "-", "| TECH", r.techBy, r.tech, "|", (r.refute || []).slice(0, 5).join(" "), "|", r.bestLine.slice(0, 5).join(" ")); }
process.exit();
