import { $, $$, click, move, tap, text, go, until, sleep, errors, w } from "./test-page.mjs";
import { Chess } from "../js/chess.js";
await import("../js/app.js");
await until(() => $(".hero h1"));
const { S } = await import("../js/store.js");
const log = (...a) => console.log(...a);
const acts = () => $$("#ac button, #tl button").map((b) => b.textContent + (b.disabled ? "(off)" : "")).join(" / ");
await go("play");
log($("#ln").textContent, "|", $("#lr").textContent, "|", $("#ld").textContent, "|", $("#cd").textContent);
click('[data-ck="10+5"]');
click("[data-act=start]");
log(text(), "|", acts(), "|", $("#top").textContent, "|", $("#bot").textContent);
const mine = () => S.game && !S.game.over && $$("#tl button").find((b) => b.dataset.act === "hint" && !b.disabled);
// planted blunders: 1.e4 then hang pieces
async function play(u) {
  move(u);
  await until(() => $(".chip") || /couldn't/.test(text()), 20000, "coach on " + u);
  log("\n" + u + " =>", $("#cd").textContent.replace(/\s+/g, " "), "||", acts());
}
// fixed opening: put the game in a known position through the store, then reload the screen
S.game = { ...S.game, moves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"], notes: {} }; await go("learn"); await go("play");
log("resumed:", text());
await play("c4f7");
click("[data-act=bad]"); await sleep(50); log("problem:", text()); click("[data-act=vn]"); await sleep(20); log(text()); click("[data-act=vx]");
click("[data-act=better]"); click("[data-act=vn]"); log("better:", text()); click("[data-act=vx]");
await go("learn"); await go("play"); log("hold kept:", text().slice(0, 60), acts());
click("[data-act=back]"); await sleep(50); log("after take back:", text(), S.game.moves.length);
await play("c2c3"); await until(mine, 20000, "reply"); log("then:", text(), "|", $("#st").textContent, "|", $("#bot").textContent);
click("[data-act=hint]"); await until(() => /Look at/.test(text())); log(text()); click("[data-act=hint]"); await until(() => /Try /.test(text())); log(text());
log("ERRORS", errors);
process.exit();
