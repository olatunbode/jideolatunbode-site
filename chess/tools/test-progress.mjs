import { $, $$, click, move, text, go, until, sleep, errors, w } from "./test-page.mjs";
import { Chess } from "../js/chess.js";
const what = process.argv[2];
// a stand-in for the account database: another device already saved a learned line and a game
const saved = { value: null, writes: 0 };
if (what === "db") {
  saved.value = { lines: { old1: { box: 2, t: 5, due: 9e15, ok: true } }, tech: {}, games: [{ id: "g0", t: 5, level: 4, side: "w", res: "win", why: "Checkmate", moves: ["e2e4"], from: 0, name: "", coach: false, back: 0 }], fix: [], set: { t: 5, level: 7 }, game: null, gameT: 0 };
  w.claude = globalThis.claude = { use: async (n) => n === "db" ? { doc: (p) => ({ get: async () => (console.log("read", p, "segments", p.split("/").length), { exists: true, metadata: { fromCache: false }, data: () => Object.freeze(saved.value) }), set: async (v) => { saved.value = v; saved.writes++; } }) } : n === "user" ? { id: async () => "u1" } : null };
}
await import("../js/app.js");
await until(() => $(".hero h1"));
const { S } = await import("../js/store.js");
const log = (...a) => console.log(...a);
const ucis = (s) => { const c = new Chess(); return s.split(" ").map((x) => { const m = c.move(x); return m.from + m.to + (m.promotion || ""); }); };
if (what === "db") {
  await sleep(300); log("merged level", S.set.level, "games", S.games.length, "lines", Object.keys(S.lines));
  await go("progress"); log($("#sy").textContent, "|", $(".nums").textContent.replace(/\s+/g, " "));
  await go("play"); click("[data-act=start]"); await sleep(1800); log("writes", saved.writes, "game saved to account", saved.value.game?.level);
}
if (what === "review" || what === "fix") {
  const moves = ucis("e4 e5 Bc4 Nc6 Nf3 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#");
  S.games = [{ id: "rv1", t: Date.now(), level: 3, side: "w", res: "loss", why: "Checkmate", moves, from: 0, name: "Italian Game", coach: false, back: 0 }];
  await go("r-rv1"); await until(() => /accuracy/.test($("#sm").textContent), 30000, "review");
  log($("#sm").textContent.replace(/\s+/g, " ")); log("graph", $("#gr").innerHTML.length, "strip", $("#st").textContent, "dots", $$("#st em").length);
  for (let i = 0; i < 4; i++) { click("[data-act=bad]"); log("-", text()); }
  log("to fix:", S.fix.map((f) => f.title).join(" ; "));
  await go("progress"); log($$(".op").length, "cards;", $$(".ln").map((x) => x.textContent).join(" | "));
  const f = S.fix.find((x) => /Nxe5/.test(x.san)); await go("f-" + f.id); log("fix:", text());
  move(f.played); await until(() => $("#ac [data-act=again]"), 9000); log("same mistake:", text()); click("[data-act=show]"); await until(() => /is best/.test(text()), 9000); log(text());
  move("f3d4"); await until(() => /works|Blunder|Mistake|slip/.test(text()), 9000); log("fixed:", text(), "done", f.done);
}
if (what === "link") {
  S.game = { id: "k1", t: 1, level: 3, side: "b", coach: true, moves: ucis("e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5"), from: 0, name: "", notes: {}, back: 0, helped: true, clock: null, over: null };
  await go("play"); move("h7h6"); await until(() => $(".chip"), 15000); log(text()); log($(".tech")?.textContent);
  if ($(".tech button")) { click(".tech button"); await sleep(60); log("lesson:", $("h1").textContent); await go("play"); log("back in the game:", text().slice(0, 50), $$("#ac button").map((b) => b.textContent).join("/")); }
  click("[data-act=on]"); await until(() => S.game.moves.length === 9, 12000); log("played on:", $("#st").textContent, S.game.hold);
  click("[data-act=coach]"); await sleep(30); log("coach off:", $("#ev").hidden, S.game.coach);
}
log("ERRORS", errors);
process.exit();
