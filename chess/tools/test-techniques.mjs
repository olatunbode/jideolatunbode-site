import { $, $$, click, move, text, go, until, sleep, errors } from "./test-page.mjs";
import { Chess } from "../js/chess.js";
await import("../js/app.js");
await until(() => $(".hero h1"));
const { S } = await import("../js/store.js");
const { T } = await import("../js/techniques.js");
const { engine } = await import("../js/ui.js");
const log = (...a) => console.log(...a);
const what = process.argv[2];
const ucis = (s) => { const c = new Chess(); return s.split(" ").map((x) => { const m = c.move(x); return m.from + m.to + (m.promotion || ""); }); };
const set = async (o) => {
  S.game = { id: "t" + Math.random(), t: 1, level: 3, side: "w", coach: false, moves: [], from: 0, name: "", notes: {}, back: 0, helped: false, clock: null, over: null, ...o };
  await go("learn"); await go("play");
};
if (what === "game") {
  await set({ moves: ucis("e4 e5"), clock: { w: 400, b: 60000, inc: 0 } }); await sleep(900); log("clock:", text());
  await set({ moves: ucis("e4 e5") });
  click("[data-act=resign]"); await sleep(20); click("#ac [data-act=stay]"); await sleep(20); log("stay:", text());
  click("[data-act=resign]"); await sleep(10); click("#ac [data-act=resign]"); log("resign:", text());
  await set({ side: "b", level: 5 }); await until(() => S.game.moves.length === 1, 8000);
  log("computer opens:", $("#st").textContent, "| bottom", $("#bot").textContent, "| top", $("#top").textContent);
}
if (what === "tech") {
  await go("techniques"); log($(".hero").textContent.replace(/\s+/g, " "), "|", $(".lead").textContent, $$(".op").length);
  await go("t-fork"); log("idea:", text()); click("[data-act=step]"); log(text());
  const t = T.find((x) => x.s === "fork"); click('[data-n="1"]'); log(text());
  const sol = t.items[1][1].split(" "), c = new Chess(t.items[1][0]);
  const other = c.moves({ verbose: true }).find((m) => m.from + m.to !== sol[0]);
  move(other.from + other.to); log("wrong:", text()); click("[data-act=hint]"); log(text()); click("[data-act=hint]"); log(text());
  for (let i = 0; i < sol.length; i += 2) { move(sol[i]); await sleep(900); }
  log("done:", text(), $$("#ac button").map((b) => b.textContent).join("/"), "ticked", $(".dots .did")?.textContent);
  await go("t-famous-mates"); click('[data-n="3"]'); log(text());
  for (const u of ["f7h6", "c4g8", "h6f7"]) { move(u); await sleep(900); } log(text());
  await go("t-basic-mates"); click('[data-n="1"]'); move("d1d4"); await until(() => $("#ac [data-act=undo2]"), 9000); log("queen given away:", text());
  click("[data-act=undo2]"); log(text());
}
// endings: the engine picks our moves, to show that each goal can be reached in the page
if (what === "end") {
  const [slug, n] = [process.argv[3], +process.argv[4]];
  const item = T.find((x) => x.s === slug).items[n];
  await go("t-" + slug); click(`[data-n="${n}"]`); log("ENDING", text());
  const side = item[2] === "draw" ? "b" : "w", hist = () => $$("#st .mv").map((x) => x.textContent), t0 = Date.now();
  let k = 0;
  while (!/Solved/.test(text()) && Date.now() - t0 < 45000) {
    if ($("#ac [data-act=undo2]")) { log("STOPPED", text()); break; }
    const h = hist(), d = new Chess(item[1]); h.forEach((s) => d.move(s));
    if (d.turn() !== side || d.isGameOver()) { await sleep(40); continue; }
    await sleep(20);
    const r = await engine.search({ fen: d.fen(), ms: 200 }).done;
    move(r.best); if ($(".pick")) click('.pick [data-p="q"]');
    await until(() => hist().length > h.length + 1 || /Solved/.test(text()) || $("#ac [data-act=undo2]"), 9000, "answer to " + r.best); k++;
  }
  log(" ->", k, "moves:", text());
}
log("ERRORS", errors);
process.exit();
