// Progress: what is learned, what is due, past games, and your own mistakes to play again.
import { B, nodeAt } from "./book.js";
import { Board, mini, legal, checked } from "./board.js";
import { coach, SIDE } from "./explain.js";
import { LEVELS } from "./levels.js";
import { techDone } from "./techniques.js";
import { S, save, due, sync, onSync } from "./store.js";
import { Chess } from "./chess.js";
import { engine, esc, go, on, $, icon } from "./ui.js";

const ago = (t) => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d < 1 ? "today" : d === 1 ? "yesterday" : d + " days ago"; };
const where = () => ({ synced: "Saved to your account, so it follows you to your other devices.", failed: "Saved on this device. Saving to your account didn't work just now.", local: "Saved on this device." })[sync.state];

export function progress(root) {
  const ok = Object.entries(S.lines).filter(([id, l]) => l.ok && B.byId.has(id)).length, d = due().filter((id) => B.byId.has(id)), fix = S.fix.filter((f) => !f.done), w = (r) => S.games.filter((g) => g.res === r).length;
  root.innerHTML = `<section class="hero small"><div class="wrap"><div class="ht"><h1>Your progress</h1><p class="sub" id="sy">${where()}</p></div></div></section>
  <section class="wrap page">
    <dl class="nums"><div><dt>Lines learned</dt><dd>${ok}</dd></div><div><dt>Due now</dt><dd>${d.length}</dd></div><div><dt>Positions solved</dt><dd>${techDone()}</dd></div><div><dt>Games won</dt><dd>${w("win")}<small> of ${S.games.length}</small></dd></div></dl>
    ${d.length ? `<h2>Due for practice</h2><div class="rows">${d.slice(0, 8).map((id) => B.byId.get(id)).map((l) => `<button class="ln" data-go="l-${l.id}"><span><b>${esc(l.name)}</b><small>${l.sans.length} moves</small></span></button>`).join("")}</div>` : ""}
    <h2>Fix your own mistakes</h2>
    ${fix.length ? `<p class="lead">These are positions from your games. Find the better move this time.</p><div class="ops">${fix.slice(0, 12).map((f) => `<button class="op" data-go="f-${f.id}">${mini(f.fen, f.fen.split(" ")[1], "Your position")}<span><b>${esc(f.title)}</b><small>${ago(f.t)}</small></span></button>`).join("")}</div>${fix.length > 12 ? `<p class="note">${fix.length - 12} more wait behind these.</p>` : ""}` : `<p class="lead">Nothing waits here. When you slip in a game, the position comes here for another try.</p>`}
    <h2>Games</h2>
    ${S.games.length ? `<div class="rows">${S.games.map((g) => `<button class="ln" data-go="r-${g.id}"><span><b>${{ win: "Won", loss: "Lost", draw: "Draw" }[g.res]} against ${esc(LEVELS[g.level - 1].name)}</b><small>${esc([ago(g.t), g.name || "", g.coach ? "with help" : "no help", g.acc != null ? g.acc + "% accuracy" : ""].filter(Boolean).join(", "))}</small></span></button>`).join("")}</div>` : `<p class="lead">No finished games yet.</p><div class="acts"><button class="btn hot" data-go="play">Play the computer</button></div>`}
    <details class="about"><summary>About this trainer</summary><p>Opening names come from the lichess chess-openings list (${B.named.toLocaleString("en")} lines, public domain). No list holds every possible line: these are the ones with a name. Each position was scored by Stockfish 19 for about half a second.</p><p>The technique positions were made for this trainer: the engine played practice games and composed positions, and kept those with one clearly best move. The famous patterns and basic endings are classics.</p><p>The opponent and the coach use Stockfish 19 lite, which runs on your device. It is free software under the GPLv3: <a href="https://github.com/nmrugg/stockfish.js">source code</a>. Ratings for levels 1 to 4 are estimates from test games against level 5. Levels 5 to 11 use Stockfish's own strength setting, which was measured against other programs, so your club or online rating may differ.</p><p>Chess rules: chess.js (BSD licence). Piece drawings: Colin M.L. Burnett (GPLv2+). <a href="CREDITS.txt">All credits and licences</a>.</p></details>
  </section>`;
  const off = onSync(() => { const e = $("#sy", root); if (e) e.textContent = where(); });
  return () => off;
}

export function fixer(root, id) {
  const f = S.fix.find((x) => x.id === id); if (!f) return go("progress");
  const side = f.fen.split(" ")[1], c0 = new Chess(f.fen); let dead = false, busy = false, pre = null;
  root.innerHTML = `<div class="stage wrap"><div class="bd"><div class="bar"><button class="bk" data-go="progress" aria-label="Back">${icon.back}</button><div><h1>Find the better move</h1><p>You played ${esc(f.san)} here</p></div></div><div id="bd"></div></div><div class="pn"><div class="card" id="cd" aria-live="polite"></div><div class="acts" id="ac"></div></div></div>`;
  const card = $("#cd", root), acts = $("#ac", root), b = (a, t, k = "ghost") => `<button class="btn ${k}" data-act="${a}">${t}</button>`;
  const board = new Board($("#bd", root), { move: (x, y, p) => tryIt(x + y + (p || "")) });
  const reset = (o = {}) => board.set(f.fen, { side, check: checked(c0), legal: busy ? {} : legal(c0), ...o });
  const first = () => { busy = false; reset(); card.innerHTML = `<h2>${SIDE[side]} to move</h2><p>${esc(f.title)}. What is better?</p>`; acts.innerHTML = b("show", "Show me"); };
  const before = () => (pre ??= engine.search({ fen: f.fen, ms: 1500, minDepth: 12 })).done;
  async function tryIt(u) {
    busy = true; const d = new Chess(f.fen), m = d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    board.set(d.fen(), { side, last: [m.from, m.to] }); card.innerHTML = `<h2>${esc(m.san)}</h2><p>Checking it.</p>`; acts.innerHTML = "";
    try {
      const a = await before(), r = coach(f.fen, u, a, d.isGameOver() ? null : await engine.search({ fen: d.fen(), ms: 1000, minDepth: 12 }).done);
      if (dead) return;
      const good = r.loss < 5;
      if (good) { f.done = true; f.u = Date.now(); save(); }
      const nx = S.fix.find((x) => !x.done && x.id !== id);
      card.innerHTML = `<h2 class="${good ? "ok" : "no"}">${good ? "Yes, " + esc(m.san) + " works" : esc(r.title)}</h2>${r.text.map((t) => `<p>${esc(t)}</p>`).join("")}`;
      acts.innerHTML = good ? (nx ? `<button class="btn hot" data-go="f-${nx.id}">Next position</button>` : `<button class="btn hot" data-go="progress">Done</button>`) : b("again", "Try again", "hot") + b("show", "Show me");
    } catch (e) { if (!dead) { card.innerHTML = `<h2>The engine stopped</h2><p>${esc(e.message)}.</p>`; acts.innerHTML = b("again", "Try again", "hot"); pre = null; } }
  }
  on(root, "[data-act]", async (x) => {
    if (x.dataset.act === "again") return first();
    try { const a = await before(); if (dead) return; busy = false; const r = coach(f.fen, a.best, a, null); reset({ arrows: [[a.best.slice(0, 2), a.best.slice(2, 4)]] }); card.innerHTML = `<h2>${esc(r.bestSan)} is best</h2>${r.text.map((t) => `<p>${esc(t)}</p>`).join("")}<p>Play it on the board.</p>`; acts.innerHTML = ""; } catch (e) { card.innerHTML = `<h2>The engine stopped</h2><p>${esc(e.message)}.</p>`; }
  });
  first(); before().catch(() => { pre = null; });
  return () => { dead = true; pre?.drop(); };
}
