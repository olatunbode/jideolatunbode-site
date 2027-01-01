import { $, $$, click, move, drag, text, go, until, sleep, errors, w } from "./test-page.mjs";
import { Chess } from "../js/chess.js";
await import("../js/app.js");
await until(() => $(".hero h1"));
const log = (...a) => console.log(...a);
log("home:", $(".hero h1").textContent, "|", $(".hero .sub").textContent, "|", $(".lead").textContent, "| cards", $$(".op").length);
const q = $("#q");
for (const s of ["najdorf", "1.e4 c5 2.Nf3 d6", "grunfeld", "zzz"]) {
  q.value = s; q.dispatchEvent(new w.Event("input"));
  log("search", s, "->", $(".note").textContent, "|", $(".ln")?.textContent);
}
await go("o-sicilian-defense");
log($("h1").textContent, $$("details").length, "groups");
$$("details")[0].open = true; await sleep(50);
log($$("details")[0].textContent.slice(0, 200));
const { B } = await import("../js/book.js");
const id = B.fams[0].k[0], line = B.byId.get(id);
await go("l-" + id);
log("watch:", text());
for (let i = 0; i < 12; i++) { click("[data-act=next]"); log("  ", text()); }
click("[data-act=topractise]"); log(text(), "|", line.sans.join(" "));
move("d2d4"); log("other known:", text());
move("a2a3"); log("a3:", text());
move("h2h3"); log("h3 (1):", text()); move("h2h3"); log("h3 (2):", text());
async function run() {
  const c = new Chess();
  for (const s of line.sans) { const m = c.move(s); if (m.color === "w") { if (m.to > "e") drag(m.from, m.to); else move(m.from + m.to); await sleep(800); } }
}
await run(); log("end:", text(), $$("#ac button").map((b) => b.textContent).join("/"));
click("[data-act=restart]"); await sleep(50); await run(); log("clean:", text());
await go("x-italian-game"); log("explore:", text().slice(0, 400)); click("[data-uci]"); log(text().slice(0, 200));
await go("d-b-italian-game"); await sleep(50); log("drill b:", text()); click("[data-act=hint]"); log(text());
await go("d-w-sicilian-defense"); log("drill w:", text()); move("g1f3"); log(text()); await sleep(900); log(text());
await go("progress"); log($(".nums").textContent.replace(/\s+/g, " "));
log("ERRORS", errors);
process.exit();
