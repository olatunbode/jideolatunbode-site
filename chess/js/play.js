// Play: set up a game, play it with or without the coach, and review it afterwards.
import { B, find, kids, reply } from "./book.js";
import { Board, legal, checked } from "./board.js";
import { coach, facts, say, SIDE, NAME, VAL, win, pieces, other } from "./explain.js";
import { LEVELS, searchFor, pickMove } from "./levels.js";
import { S, save } from "./store.js";
import { lesson } from "./techniques.js";
import { Chess } from "./chess.js";
import { engine, ctx, esc, go, on, $, fromMoves, strip, keepInView, wait, setting, icon } from "./ui.js";

const CLOCKS = [["none", "No clock", 0, 0], ["15+10", "15 min + 10 s", 900, 10], ["10+5", "10 min + 5 s", 600, 5], ["5+3", "5 min + 3 s", 300, 3]];
const btn = (act, text, cls = "", dis = false) => `<button class="btn ${cls}" data-act="${act}"${dis ? " disabled" : ""}>${text}</button>`;
const keep = (k, v) => { S.set[k] = v; S.set.t = Date.now(); save(); };
const START = new Chess().fen();
const bookPlies = (n) => (n <= 2 ? 4 : n <= 4 ? 8 : n <= 7 ? 12 : 18);
const sq = (u) => [u.slice(0, 2), u.slice(2, 4)];
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const LIKE = ["Makes big mistakes often. Good for a first win.", "Sees simple captures and misses much else.", "A relaxed opponent who slips now and then.", "Punishes loose pieces, but still errs.", "A steady beginner from a chess club.", "Few gifts. You need a plan.", "Punishes most mistakes.", "Hard for most club players.", "Very few errors.", "Plays at a level most people never reach.", "You will need luck.", "Stockfish with no limit. No human beats it."];
const RATE = ["about 400", "about 750", "about 1000", "about 1200", "1400", "1600", "1800", "2000", "2250", "2500", "2800", "over 3000"];

// "This was a fork", with the way to its lesson.
const techLink = (n) => { const t = n.tech && lesson(n.tech); return t ? `<p class="tech"><span>${n.techBy === "them" ? "The computer's technique" : "The technique you missed"}: <b>${esc(t.n)}</b></span><button class="btn ghost" data-go="t-${t.s}">Learn it</button></p>` : ""; };

export function play(root) {
  let stop = null;
  const show = (f, ...a) => { stop?.(); stop = f(root, show, ...a) || null; };
  if (ctx.start) show(setup, ctx.start);
  else if (S.game) show(table);
  else show(setup);
  ctx.start = null;
  return () => stop?.();
}

function setup(root, show, start) {
  let level = setting("level", 3), side = start?.side || setting("side", "w"), co = setting("coach", true), clock = setting("clock", "none");
  engine.load();
  root.innerHTML = `<section class="hero small play"><div class="wrap"><div class="ht"><h1>Play the computer</h1><p class="sub">${start ? "From: " + esc(start.name) : "A full game, from the first move."}</p></div></div></section>
  <section class="wrap page setup">
    <h2>Strength</h2>
    <div class="lev"><button class="btn ghost" data-lv="-1" aria-label="Weaker">−</button><div aria-live="polite"><b id="ln"></b><span id="lr"></span></div><button class="btn ghost" data-lv="1" aria-label="Stronger">+</button></div>
    <label class="vh" for="lvl">Strength level</label><input id="lvl" type="range" min="1" max="12" value="${level}">
    <p class="lead" id="ld"></p>
    <h2>Your side</h2><div class="seg" role="group" aria-label="Your side">${[["w", "White"], ["b", "Black"], ...(start ? [] : [["r", "Random"]])].map(([k, t]) => `<button data-sd="${k}">${t}</button>`).join("")}</div>
    <h2>Coach</h2><div class="seg two" role="group" aria-label="Coach"><button data-co="1">Coach on</button><button data-co="">Coach off</button></div><p class="lead" id="cd"></p>
    <h2>Clock</h2><div class="seg" role="group" aria-label="Clock">${CLOCKS.map(([k, t]) => `<button data-ck="${k}">${t}</button>`).join("")}</div>
    <div class="acts">${btn("start", "Start the game", "hot wide")}</div><p class="note" id="es"></p>
  </section>`;
  const draw = () => {
    const l = LEVELS[level - 1];
    $("#ln", root).textContent = level + ". " + l.name; $("#lr", root).textContent = "Rating " + RATE[level - 1]; $("#ld", root).textContent = LIKE[level - 1]; $("#lvl", root).value = level;
    root.querySelectorAll("[data-sd]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sd === side));
    root.querySelectorAll("[data-co]").forEach((b) => b.setAttribute("aria-pressed", !!b.dataset.co === co));
    root.querySelectorAll("[data-ck]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ck === clock));
    $("#cd", root).textContent = co ? "The coach checks each of your moves. It stops you on a mistake, says why, and shows the better move." : "No help during the game. You can review every move after it.";
  };
  const es = (s, p) => { const e = $("#es", root); if (e) e.textContent = s === "loading" ? "Loading the chess engine" + (p ? ", " + Math.round(p * 100) + "%" : "") : s === "failed" ? "The chess engine didn't load: " + engine.error + ". Check your connection, then tap Start to try again." : ""; };
  engine.listeners.add(es); es(engine.state);
  on(root, "[data-lv]", (b) => { level = Math.max(1, Math.min(12, level + +b.dataset.lv)); draw(); });
  $("#lvl", root).oninput = (e) => { level = +e.target.value; draw(); };
  on(root, "[data-sd]", (b) => { side = b.dataset.sd; draw(); });
  on(root, "[data-co]", (b) => { co = !!b.dataset.co; draw(); });
  on(root, "[data-ck]", (b) => { clock = b.dataset.ck; draw(); });
  on(root, "[data-act=start]", () => {
    keep("level", level); if (!start) keep("side", side); keep("coach", co); keep("clock", clock);
    const ck = CLOCKS.find((x) => x[0] === clock);
    S.game = { id: Date.now().toString(36), t: Date.now(), level, side: side === "r" ? (Math.random() < 0.5 ? "w" : "b") : side, coach: co, moves: [...(start?.moves || [])], from: start?.moves.length || 0, name: start?.name || "", notes: {}, back: 0, helped: co,
      clock: ck[2] ? { w: ck[2] * 1000, b: ck[2] * 1000, inc: ck[3] * 1000 } : null, over: null };
    S.gameT = Date.now(); save(); show(table);
  });
  draw();
  return () => engine.listeners.delete(es);
}

const GRADE = { best: "Best", good: "Good", inaccuracy: "Small slip", mistake: "Mistake", blunder: "Blunder", book: "Known line" };
// The label is hidden when the heading already starts with the same word.
const chip = (g, title) => `<span class="chip g-${g}"${title.startsWith(GRADE[g]) ? " hidden" : ""}>${GRADE[g]}</span>`;
function table(root, show) {
  const g = S.game, me = g.side, foe = other(me), L = LEVELS[g.level - 1];
  let c = fromMoves(g.moves), token = 0, pre = null, view = null, hold = false, dead = false, flip = false, hints = 0, tickAt = 0, running = null, ev = null, sayNow = "";
  root.innerHTML = `<div class="stage wrap game"><div class="bd">
    <div class="who" id="top"></div><div class="evb" id="ev" hidden><i></i></div><div id="bd"></div><div class="who" id="bot"></div><div class="strip" id="st"></div></div>
    <div class="pn"><div class="card" id="cd" aria-live="polite"></div><div class="acts" id="ac"></div><div class="acts tools" id="tl"></div></div></div>`;
  const ui = { card: $("#cd", root), acts: $("#ac", root), tools: $("#tl", root), strip: $("#st", root), ev: $("#ev", root) };
  const board = new Board($("#bd", root), { move: (a, b, p) => mine(a + b + (p || "")) });
  const store = () => { g.moves = c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || "")); g.u = Date.now(); S.gameT = Date.now(); save(); };
  const name = () => { let n = ""; const d = new Chess(); for (const s of c.history().slice(0, 40)) { d.move(s); n = find(d.fen())?.line?.name || n; } return n; };
  const ask = (o) => engine.search({ fen: START, moves: [...g.moves], ...o });

  function draw(o = {}) {
    const h = c.history({ verbose: true }), m = h[h.length - 1], turn = !g.over && !hold && !view && c.turn() === me, face = flip ? foe : me;
    if (view) board.set(view.fens[view.i], { side: face, last: view.i ? sq(view.line[view.i - 1]) : null, arrows: view.i < view.line.length ? [[...sq(view.line[view.i]), view.kind]] : [] });
    else board.set(c.fen(), { side: face, last: m ? [m.from, m.to] : null, check: checked(c), legal: turn ? legal(c) : {}, ...o });
    const marks = {}; for (const k in g.notes) marks[k] = g.notes[k].g;
    ui.strip.innerHTML = strip(h.map((x) => x.san), h.length, marks); keepInView(ui.strip);
    who($("#top", root), other(face)); who($("#bot", root), face);
    ui.ev.hidden = !(g.coach && ev); if (ev) { const p = win(ev); ui.ev.firstChild.style.width = (me === "w" ? p : 100 - p) + "%"; ui.ev.title = "How the engine sees the game"; }
    ui.tools.innerHTML = g.over ? "" : view ? "" : btn("hint", "Hint", "ghost", !turn) + btn("undo", "Take back", "ghost", h.length <= g.from + (me === "b" && !g.from ? 1 : 0) || c.turn() !== me && !hold) + btn("coach", g.coach ? "Coach: on" : "Coach: off", "ghost") + btn("flip", "Turn board", "ghost") + btn("resign", "Resign", "ghost");
  }
  function who(el, s) {
    const on0 = { p: 8, n: 2, b: 2, r: 2, q: 1 }, n = {}; pieces(c).forEach((p) => p.color === other(s) && (n[p.type] = (n[p.type] || 0) + 1));
    const got = ["q", "r", "b", "n", "p"].flatMap((t) => Array(Math.max(0, on0[t] - (n[t] || 0))).fill(t));
    const sum = pieces(c).reduce((t, p) => t + (p.type === "k" ? 0 : p.color === s ? VAL[p.type] : -VAL[p.type]), 0);
    const you = s === me, live = !g.over && c.turn() === s;
    el.innerHTML = `<span class="nm${live ? " live" : ""}">${you ? "You" : "Computer"}<small>${you ? SIDE[s] : L.name + ", " + RATE[g.level - 1]}</small></span><span class="got" aria-label="Captured">${got.map((t) => `<i class="${other(s) + t.toUpperCase()}"></i>`).join("")}${sum > 0 ? `<b>+${sum}</b>` : ""}</span>${g.clock ? `<time data-s="${s}" class="${live ? "live" : ""}">${mmss(g.clock[s])}</time>` : ""}`;
  }

  // ---- clock: runs for the side to move, and waits while the coach is talking
  function tick() {
    if (!running || !g.clock || g.over) return;
    const now = performance.now(); g.clock[running] -= now - tickAt; tickAt = now;
    const t = root.querySelector(`time[data-s="${running}"]`); if (t) t.textContent = mmss(g.clock[running]);
    if (g.clock[running] <= 0) { const lost = running; running = null; finish(c.isInsufficientMaterial() ? "draw" : lost === me ? "loss" : "win", (lost === me ? "Your" : "The computer's") + " time ran out"); }
  }
  function run(s) { if (!g.clock) return; if (running) { tick(); } running = g.over ? null : s; tickAt = performance.now(); }
  const timer = setInterval(tick, 200), saver = setInterval(() => g.clock && running && save(), 5000);
  const credit = (s) => { if (g.clock) g.clock[s] += g.clock.inc; };

  function card(h, body = "", acts = "") { ui.card.innerHTML = h + body; ui.acts.innerHTML = acts; }
  const note = (n) => `${chip(n.g, n.title)}<h2>${esc(n.title)}</h2>${n.text.map((t) => `<p>${esc(t)}</p>`).join("")}${n.fix ? `<p class="fix">${esc(n.fix)}</p>` : ""}${n.tip ? `<p class="tip"><b>Next time:</b> ${esc(n.tip)}</p>` : ""}${techLink(n)}${n.book ? `<p class="note">${esc(n.book)}</p>` : ""}`;

  function over() {
    if (c.isCheckmate()) return finish(c.turn() === me ? "loss" : "win", "Checkmate"), true;
    if (c.isStalemate()) return finish("draw", "Stalemate: no legal move, and no check"), true;
    if (c.isThreefoldRepetition()) return finish("draw", "The same position came up three times"), true;
    if (c.isInsufficientMaterial()) return finish("draw", "Neither side can give checkmate with what is left"), true;
    if (c.isDrawByFiftyMoves()) return finish("draw", "Fifty moves passed with no capture and no pawn move"), true;
    return false;
  }
  function finish(res, why) {
    token++; run(null); pre?.drop(); hold = false; g.hold = null; view = null; g.over = { res, why };
    store();
    const rec = { id: g.id, t: Date.now(), level: g.level, side: me, res, why, moves: g.moves, from: g.from, name: name(), coach: g.helped, back: g.back };
    S.games = [rec, ...S.games.filter((x) => x.id !== g.id)].slice(0, 40); save(); ended();
  }
  function ended() {
    const r = g.over, a = S.games.filter((x) => x.level === g.level).slice(0, 2), same = (k) => a.length === 2 && a.every((x) => x.res === k && !x.back);
    const up = same("win") && g.level < 12, down = same("loss") && g.level > 1;
    draw();
    card(`<h2>${{ win: "You won", loss: "The computer won", draw: "A draw" }[r.res]}</h2>`, `<p>${esc(r.why)}.</p>${up ? "<p>That is two clean wins in a row. Try one level up.</p>" : down ? "<p>Two losses in a row. One level down may teach you more.</p>" : ""}`,
      btn("review", "Review the game", "hot") + btn("new", "New game", "ghost"));
    if (up || down) S.set.level = g.level + (up ? 1 : -1);
  }

  // ---- whose turn
  function next() {
    draw(); if (over()) return;
    run(c.turn());
    if (c.turn() === me) yours(); else theirs();
  }
  function yours() {
    hints = 0; pre?.drop(); pre = null;
    if (g.coach) { pre = ask({ ms: 2500, minDepth: 11 }); pre.done.then((r) => { if (r?.lines[0] && pre && !dead && c.turn() === me) { ev = r.lines[0]; draw(hints ? hintMarks(r) : {}); } }, () => {}); }
    if (!sayNow) { const n = name(); card(`<h2>Your move</h2>`, `<p>${c.inCheck() ? "You are in check." : n ? "Opening: " + esc(n) + "." : "You play " + SIDE[me] + "."}</p>`); }
    sayNow = "";
  }
  async function theirs() {
    const t = ++token, t0 = performance.now(); let u = null;
    ui.acts.innerHTML = "";
    if (!g.coach || !ui.card.querySelector(".chip")) card(`<h2>The computer is thinking</h2>`);
    try {
      if (c.history().length < bookPlies(g.level)) u = reply(c.fen(), c.turn(), Math.random, g.level > 7 ? 40 : 80)?.uci;
      if (!u) { const r = await ask(searchFor(L)).done; u = r && pickMove(L, r); }
    } catch (e) {
      if (dead || t !== token) return; run(null);
      return card(`<h2>The engine stopped</h2>`, `<p>${esc(e.message)}. Your game is saved.</p>`, btn("retry", "Try again", "hot"));
    }
    await wait(Math.max(0, 600 - (performance.now() - t0)));
    if (dead || t !== token || !u || g.over) return;
    const x = facts(c.fen(), u); c.move(x.m.san); credit(foe); store(); board.announce("Computer played " + x.m.san);
    const was = ui.card.querySelector(".chip") ? ui.card.innerHTML.replace(/<hr>[\s\S]*$/, "") : "";
    const line = `<h2>${was ? "Then the computer played " : "The computer played "}${esc(x.m.san)}</h2><p>${g.coach ? "It " + esc(say(x)) + "." : ""} ${c.inCheck() && !c.isCheckmate() ? "You are in check." : "Your move."}</p>`;
    card(was ? was + "<hr>" + line : line); sayNow = "1";
    next();
  }

  function bookNote(before, u) {
    const a = find(before), ks = kids(a); if (!ks.length) return {};
    const k = ks.find((x) => x.uci === u);
    if (k) return { known: true, text: k.line ? "Known line: " + k.line.name + "." : "This is still a known opening line." };
    if (c.history().length > 24) return {};
    return { text: "You left the named opening lines here. Known moves were " + ks.slice(0, 3).map((x) => facts(before, x.uci).m.san).join(", ") + "." };
  }

  async function mine(u) {
    const before = c.fen(), t = ++token, look = pre; pre = null; view = null;
    run(null);
    const x = facts(before, u); c.move(x.m.san); credit(me); store(); hints = 0;
    if (!g.coach || c.isCheckmate()) { look?.drop(); ui.card.innerHTML = ""; return next(); }
    hold = true; draw(); card(`<h2>${esc(x.m.san)}</h2>`, "<p>The coach is looking at your move.</p>");
    let r;
    try {
      look?.stop();
      const a = look ? await look.done : await engine.search({ fen: START, moves: g.moves.slice(0, -1), ms: 900, minDepth: 11 }).done;
      const over1 = c.isGameOver(), b = over1 ? null : await ask({ ms: 900, minDepth: 11 }).done;
      if (dead || t !== token) return;
      r = coach(before, u, a, b);
      if (b) { const l = b.lines[0]; ev = { cp: l.cp == null ? null : -l.cp, mate: l.mate == null ? null : -l.mate }; }
    } catch (e) {
      if (dead || t !== token) return; hold = false;
      card(`<h2>${esc(x.m.san)}</h2>`, "<p>The coach couldn't check this move: " + esc(e.message) + ".</p>"); return next();
    }
    const bk = bookNote(before, u), ply = g.moves.length, bad = r.grade === "mistake" || r.grade === "blunder", soft = bk.known && r.grade !== "best";
    const n = { g: bk.known && !bad ? "book" : r.grade, title: r.title, text: r.text, fix: r.fix, tip: r.tip, tech: r.tech || "", techBy: r.techBy || "", book: bk.text || "", loss: Math.round(r.loss) };
    if (soft && bad) n.book += " It is a known line, but a risky one.";
    if (bk.known && !bad) { n.title = x.m.san + (r.grade === "best" ? ", a book move and the engine's choice" : ", a book move"); if (r.grade === "inaccuracy") { n.text = ["It " + say(x, 3) + "."]; n.fix = "The engine likes " + r.bestSan + " a little more."; n.tip = ""; } }
    g.notes[ply] = n; store(); hold = false;
    if (!bad) { card(note(n)); return next(); }
    hold = true;
    S.fix = [{ id: g.id + "-" + ply, t: Date.now(), u: Date.now(), fen: before, played: u, san: r.san, title: r.title, done: false }, ...S.fix.filter((f) => f.fen !== before)].slice(0, 60); save();
    draw({ arrows: r.refute[0] ? [[...sq(r.refute[0]), "bad"]] : [] });
    talk(n, r);
    g.hold = { r, before, after: c.fen(), ply }; store(); mine.r = { ...g.hold, n };
  }

  const talk = (n, r) => card(note(n), "", btn("back", "Take it back", "hot") + btn("on", "Play on", "ghost") + (r.refute.length ? btn("bad", "Show the problem", "ghost") : "") + btn("better", "Show the better move", "ghost"));

  function look(from, line, kind, title) {
    const fens = [from], d = new Chess(from), sans = [], ok = [];
    for (const u of line) { try { const m = d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); sans.push(m.san); ok.push(u); fens.push(d.fen()); } catch { break; } }
    view = { fens, line: ok, sans, kind, title, i: 0 }; lookDraw();
  }
  function lookDraw() {
    const v = view; draw();
    card(`<h2>${esc(v.title)}</h2><p class="pv">${v.sans.map((s, i) => `<span class="${i < v.i ? "did" : ""}">${esc(s)}</span>`).join(" ")}</p>`, v.i ? `<p>${esc(SIDE[new Chess(v.fens[v.i - 1]).turn()])} ${esc(say(facts(v.fens[v.i - 1], v.line[v.i - 1]), 3))}.</p>` : "<p>Tap Next to play the moves out.</p>",
      btn("vp", icon.back + "Back", "ghost", !v.i) + btn("vn", "Next" + icon.next, "hot", v.i >= v.line.length) + btn("vx", "Close", "ghost"));
  }

  const hintMarks = (r) => (hints === 1 ? { glow: [r.best.slice(0, 2)] } : { arrows: [[...sq(r.best), "good"]] });
  async function hint() {
    if (c.turn() !== me || hold) return; const t = token; hints++; g.helped = true;
    pre ??= ask({ ms: 1200, minDepth: 11 }); pre.stop();
    try {
      const r = await pre.done; if (!r || dead || t !== token || c.turn() !== me) return;
      const x = facts(c.fen(), r.best); draw(hintMarks(r));
      card(hints === 1 ? `<h2>Look at your ${NAME[x.m.piece]} on ${x.m.from}</h2><p>It has the best move here. Tap Hint again to see it.</p>` : `<h2>Try ${esc(x.m.san)}</h2><p>It ${esc(say(x, 3))}.</p>`);
    } catch (e) { card("<h2>No hint just now</h2>", "<p>" + esc(e.message) + ".</p>"); }
  }
  function undo(n) {
    token++; pre?.drop(); pre = null; hold = false; view = null; ev = null;
    for (let i = 0; i < n && c.history().length > g.from; i++) c.undo();
    for (const k in g.notes) if (+k > c.history().length) delete g.notes[k];
    g.hold = null; g.back++; store(); sayNow = "";
    next(); board.show();
  }

  let sure = false;
  const acts = {
    hint, flip() { flip = !flip; draw(); },
    undo: () => undo(hold ? 1 : 2), back: () => undo(1),
    on() { hold = false; g.hold = null; view = null; ui.acts.innerHTML = ""; next(); board.show(); },
    bad: () => { const m = mine.r; look(m.after, m.r.refute, "bad", "What " + m.r.san + " allows"); },
    better: () => { const m = mine.r; look(m.before, m.r.bestLine, "good", "Better: " + m.r.bestSan); },
    vn() { view.i++; lookDraw(); }, vp() { view.i--; lookDraw(); },
    vx() { view = null; draw(); talk(mine.r.n, mine.r.r); },
    coach() { g.coach = !g.coach; if (g.coach) g.helped = true; keep("coach", g.coach); store(); if (hold) return; if (c.turn() === me) { ev = null; sayNow = ""; yours(); } draw(); },
    resign() { if (!sure) { sure = true; card("<h2>Resign this game?</h2>", "<p>It counts as a loss.</p>", btn("resign", "Yes, resign", "hot") + btn("stay", "Keep playing", "ghost")); return; } finish("loss", "You resigned"); },
    stay() { sure = false; if (mine.r && hold) talk(mine.r.n, mine.r.r); else { sayNow = ""; yours(); } },
    retry: () => next(), review: () => go("r-" + g.id), new() { S.game = null; S.gameT = Date.now(); save(); show(setup); },
  };
  on(root, "[data-act]", (b) => { if (b.dataset.act !== "resign") sure = false; acts[b.dataset.act]?.(); });
  if (g.over) ended();
  else if (g.hold && g.hold.ply === g.moves.length && g.notes[g.hold.ply]) { hold = true; mine.r = { ...g.hold, n: g.notes[g.hold.ply] }; draw({ arrows: g.hold.r.refute[0] ? [[...sq(g.hold.r.refute[0]), "bad"]] : [] }); talk(mine.r.n, mine.r.r); }
  else { if (g.coach || c.turn() !== me) engine.load(); next(); }
  const away = () => { if (document.hidden) save(); };
  document.addEventListener("visibilitychange", away);
  return () => { dead = true; token++; pre?.drop(); if (running) tick(); clearInterval(timer); clearInterval(saver); document.removeEventListener("visibilitychange", away); save(); };
}

// ---- after the game: every position checked, a graph, and a comment on each of the person's moves
export function review(root, id) {
  const g = S.games.find((x) => x.id === id); if (!g) return go("progress");
  const c = fromMoves(g.moves), h = c.history({ verbose: true }), fens = [new Chess().fen(), ...h.map((m) => m.after)], me = g.side;
  let evs = [], notes = {}, i = h.length, dead = false, job = null;
  root.innerHTML = `<div class="stage wrap"><div class="bd"><div class="bar"><button class="bk" data-go="progress" aria-label="Back">${icon.back}</button><div><h1>Game review</h1><p>${esc({ win: "You won", loss: "You lost", draw: "Draw" }[g.res] + " against " + LEVELS[g.level - 1].name + ". " + g.why)}</p></div></div><div id="bd"></div><div class="strip" id="st"></div><svg id="gr" class="graph" role="img" aria-label="Your winning chances through the game" viewBox="0 0 100 30" preserveAspectRatio="none"></svg></div>
  <div class="pn"><div class="card sum" id="sm" aria-live="polite"><h2>Checking your moves</h2><progress max="${fens.length}" value="0"></progress></div><div class="card" id="cd"></div><div class="acts">${btn("prev", icon.back + "Back", "ghost")}${btn("next", "Next" + icon.next, "ghost")}${btn("bad", "Next mistake", "hot", true)}</div></div></div>`;
  const board = new Board($("#bd", root)), mineAt = (p) => p > g.from && h[p - 1]?.color === me;
  const draw = () => {
    const n = notes[i], m = h[i - 1];
    board.set(fens[i], { side: me, last: m ? [m.from, m.to] : null, check: checked(new Chess(fens[i])), arrows: n && n.grade !== "best" && n.best !== n.uci && n.best ? [[...sq(n.best), "good"]] : [] });
    const marks = {}; for (const k in notes) marks[k] = notes[k].grade;
    $("#st", root).innerHTML = strip(h.map((x) => x.san), i, marks); keepInView($("#st", root));
    $("#cd", root).innerHTML = !i ? "<h2>Starting position</h2>" : n ? `${chip(n.grade, n.title)}<h2>${esc(n.title)}</h2>${n.text.map((t) => `<p>${esc(t)}</p>`).join("")}${n.fix ? `<p class="fix">${esc(n.fix)}</p>` : ""}${n.tip ? `<p class="tip"><b>Next time:</b> ${esc(n.tip)}</p>` : ""}${techLink(n)}` : `<h2>${esc(SIDE[m.color])} played ${esc(m.san)}</h2><p>It ${esc(say(facts(fens[i - 1], g.moves[i - 1])))}.</p>`;
    const pts = evs.map((e, k) => (e ? [(k / Math.max(1, h.length)) * 100, 30 - win(k % 2 === (me === "w" ? 0 : 1) ? e : { cp: e.cp == null ? null : -e.cp, mate: e.mate == null ? null : -e.mate }) * 0.3] : null)).filter(Boolean);
    const x = (i / Math.max(1, h.length)) * 100;
    $("#gr", root).innerHTML = pts.length > 1 ? `<path class="area" d="M${pts[0][0]} 30L${pts.map((p) => p.join(" ")).join("L")}L${pts[pts.length - 1][0]} 30Z"/><path class="mid" d="M0 15H100"/><path class="at" d="M${x} 0V30"/>` : "";
  };
  (async () => {
    const res = [];
    try {
      for (let k = 0; k < fens.length; k++) {
        const d = new Chess(fens[k]);
        if (d.isGameOver()) { res[k] = null; evs[k] = d.isCheckmate() ? { mate: -1, cp: null } : { cp: 0, mate: null }; }
        else { job = engine.search({ fen: fens[k], ms: 350, minDepth: 10 }); res[k] = await job.done; if (dead || !res[k]) return; evs[k] = res[k].lines[0]; }
        if (k && mineAt(k)) notes[k] = coach(fens[k - 1], g.moves[k - 1], res[k - 1], res[k]);
        $("#sm progress", root).value = k + 1; if (k % 4 === 0) draw();
      }
    } catch (e) { if (!dead) $("#sm", root).innerHTML = `<h2>The review stopped</h2><p>${esc(e.message)}. Go back and open it again.</p>`; return; }
    if (dead) return;
    const all = Object.values(notes), cnt = (k) => all.filter((n) => n.grade === k).length;
    const acc = all.length ? Math.round(all.reduce((t, n) => t + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * n.loss) - 3.1669)), 0) / all.length) : 0;
    const bad = Object.keys(notes).filter((k) => /mistake|blunder/.test(notes[k].grade)).map(Number);
    for (const k of bad) if (!S.fix.some((f) => f.fen === fens[k - 1])) S.fix.unshift({ id: g.id + "-" + k, t: Date.now(), u: Date.now(), fen: fens[k - 1], played: g.moves[k - 1], san: h[k - 1].san, title: notes[k].title, done: false });
    S.fix = S.fix.slice(0, 60); g.acc = acc; g.u = Date.now(); save();
    $("#sm", root).innerHTML = `<h2>${acc}% accuracy</h2><ul class="cnt">${[["blunder", "blunder"], ["mistake", "mistake"], ["inaccuracy", "small slip"]].map(([k, t]) => `<li><em class="g-${k}"></em>${cnt(k)} ${t}${cnt(k) === 1 ? "" : "s"}</li>`).join("")}</ul>${bad.length ? `<p>Your costliest move was ${esc(h[bad.reduce((a, b) => (notes[b].loss > notes[a].loss ? b : a)) - 1].san)}. It and the others wait for you in Progress, to play again.</p>` : "<p>No big mistakes. Well played.</p>"}`;
    const b = $("[data-act=bad]", root); b.disabled = !bad.length; b.onclick = () => { i = bad.find((k) => k > i) ?? bad[0]; draw(); };
    draw();
  })();
  on(root, "[data-act]", (b) => { if (b.dataset.act === "prev" && i) i--; else if (b.dataset.act === "next" && i < h.length) i++; else return; draw(); });
  on(root, "[data-ply]", (b) => { i = +b.dataset.ply; draw(); });
  const key = (e) => { if (e.target.closest(".board,input")) return; if (e.key === "ArrowLeft" && i) { i--; draw(); } if (e.key === "ArrowRight" && i < h.length) { i++; draw(); } };
  addEventListener("keydown", key); draw();
  return () => { dead = true; job?.drop(); removeEventListener("keydown", key); };
}
