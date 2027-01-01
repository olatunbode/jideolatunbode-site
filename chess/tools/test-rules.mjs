import { $, $$, click, move, drag, tap, text, go, until, sleep, errors, w } from "./test-page.mjs";
import { Chess } from "../js/chess.js";
await import("../js/app.js"); await until(() => $(".hero h1"));
const { S } = await import("../js/store.js"); const { LEVELS } = await import("../js/levels.js");
const log = (...a) => console.log(...a);
const set = async (o) => { S.game = { id: "t" + Math.random(), t: 1, level: 3, side: "w", coach: false, moves: [], from: 0, name: "", notes: {}, back: 0, helped: false, clock: null, over: null, ...o }; await go("learn"); await go("play"); };
const mv = (s) => { const c = new Chess(); return s.split(" ").map((x) => { const m = c.move(x); return m.lan.replace(/[^a-h1-8qrbn]/g, ""); }); };
const ucis = (s) => { const c = new Chess(); return s.split(" ").map((x) => { const m = c.move(x); return m.from + m.to + (m.promotion || ""); }); };
// every level answers after the book is over
const mid = ucis("e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Be6");
for (const l of LEVELS) { await set({ level: l.n, moves: mid }); const t0 = Date.now(); move("d2f1"); await until(() => S.game.moves.length === mid.length + 2, 15000, "level " + l.n); log("level", l.n, l.name, "answered", S.game.moves.at(-1), Date.now() - t0, "ms"); }
// castling, en passant, promotion by touch
await set({ moves: ucis("e4 e5 Nf3 Nc6 Bc4 Bc5") }); move("e1g1"); await sleep(30); log("castle:", $("#st").textContent);
await set({ moves: ucis("e4 a6 e5 d5") }); move("e5d6"); await sleep(30); log("en passant:", $("#st").textContent);
await set({ moves: ucis("a4 b5 axb5 a6 bxa6 Nc6 a7 h6") }); tap("a7"); tap("a8"); log("picker offers on a7a8:", !!$(".pick"), "|"); tap("b8"); await sleep(20);
await set({ moves: ucis("a4 b5 axb5 a6 bxa6 Bb7 axb7 h6") }); tap("b7"); tap("a8"); log("picker:", $$(".pick button").map((b) => b.getAttribute("aria-label")).join(",")); click('.pick [data-p="n"]'); await sleep(30); log("promote:", $("#st").textContent);
// endings
await set({ moves: ucis("f3 e5 g4"), side: "b" }); move("d8h4"); await sleep(50); log("mate:", text(), "|", $$("#ac button").map((b) => b.textContent).join("/"), S.games[0].res, S.games[0].why);
await set({ moves: ucis("e3 a5 Qh5 Ra6 Qxa5 h5 Qxc7 Rah6 h4 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6") }); move("c8e6"); await sleep(50); log("stalemate:", text());
await set({ moves: ucis("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1"), side: "b" }); move("f6g8"); await sleep(50); log("threefold:", text());
await set({ moves: ucis("e4 e5"), clock: { w: 400, b: 60000, inc: 0 } }); await sleep(900); log("clock:", text());
await set({ moves: ucis("e4 e5") }); click("[data-act=resign]"); await sleep(20); log(text()); click("#ac [data-act=stay]"); await sleep(20); log(text()); click("[data-act=resign]"); click("#ac [data-act=resign]"); log("resign:", text());
// play from black's side with a fresh game: computer opens
await set({ side: "b", level: 5 }); await until(() => S.game.moves.length === 1, 8000); log("computer opens:", $("#st").textContent, "|", $("#bot").textContent, "|", $("#top").textContent);
click("[data-act=new]".replace("new", "undo") + ":not([disabled])" ? $$("#tl button")[1] : "x") ?? 0;
log("ERRORS", errors); process.exit();
