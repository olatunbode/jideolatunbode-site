// Learn: the list of openings, one opening's page, the line trainer, the branch explorer and mixed practice.
import { B, find, kids, nodeAt, reply, short } from "./book.js";
import { Board, mini, legal, checked } from "./board.js";
import { facts, say, tells, SIDE, NAME } from "./explain.js";
import { S, save, practised, due, known } from "./store.js";
import { Chess } from "./chess.js";
import { say as speak, ready, stop, muteButton } from "./voice.js";
import { moveTalk } from "./spoken.js";
import { wit, pick, INTRO, WRONG, CLEAN } from "./wit.js";
import { ctx, esc, go, on, $, fromSans, ucis, notation, verdict, pawns, strip, keepInView, wait, icon } from "./ui.js";

const PATH = ["italian-game", "caro-kann-defense", "queen-s-gambit-declined", "ruy-lopez-spanish", "london-system", "french-defense", "sicilian-defense", "slav-defense", "scotch-game", "king-s-indian-defense"];
const fam = (slug) => B.fams.find((f) => f.slug === slug);
const lineFam = (l) => B.fams[l.fam];
const endFen = (l) => fromSans(l.sans).fen();
const sideWord = (s) => (s === "w" ? "White" : "Black");
const learned = (f) => f.lines.filter((l) => known(l.id)).length;

function nextLesson() {
  const d = due().map((id) => B.byId.get(id)).filter(Boolean);
  if (d.length) return { line: d[0], why: d.length === 1 ? "Due for practice" : d.length + " lines are due for practice", due: true };
  const order = [...PATH.map(fam), ...B.fams.filter((f) => !PATH.includes(f.slug))];
  for (const f of order) for (const id of f.k) if (!S.lines[id]) return { line: B.byId.get(id), why: Object.keys(S.lines).length ? "Your next line" : "A good first line" };
  return { line: B.byId.get(B.fams[0].k[0]), why: "Practise again" };
}

export function home(root) {
  const nx = nextLesson(), f = lineFam(nx.line), groups = [...new Set(B.fams.map((x) => x.g))];
  let side = S.set.filter || "all", q = "";
  root.innerHTML = `
  <section class="hero"><div class="wrap">
    <div class="hb">${mini(endFen(nx.line), f.s, nx.line.name)}</div>
    <div class="ht"><p>${esc(nx.why)}</p><h1>${esc(f.n)}</h1><p class="sub">${esc(short(nx.line.name))}</p>
    <button class="btn hot" data-go="l-${nx.line.id}">${S.lines[nx.line.id] ? "Practise this line" : "Learn this line"}</button></div>
  </div></section>
  <section class="wrap list">
    <h2>All openings</h2>
    <p class="lead">${B.fams.length - 1} major openings, ${B.named.toLocaleString("en")} named lines. Start with the few lines marked on each page.</p>
    <label class="find" for="q"><span class="vh">Search openings</span><input id="q" type="search" placeholder="Search a name or moves, like Najdorf or e4 c5" autocomplete="off"></label>
    <div class="seg" role="group" aria-label="Show openings for">${[["all", "All"], ["w", "For White"], ["b", "For Black"]].map(([k, t]) => `<button data-side="${k}" aria-pressed="${k === side}">${t}</button>`).join("")}</div>
    <div id="res"></div>
  </section>`;
  const res = $("#res", root), input = $("#q", root);
  const card = (x) => { const n = learned(x); return `<button class="op" data-go="o-${x.slug}">${mini(x.fen, x.s, x.n)}<span><b>${esc(x.n)}</b><small>${x.p ? esc(notation(x.p.split(" "))) : "Everything else"}</small><small>${x.lines.length} lines${n ? `, ${n} learned` : ""}</small>${n ? `<progress max="${x.lines.length}" value="${n}"></progress>` : ""}</span></button>`; };
  const draw = () => {
    if (q.length > 1) {
      const t = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const mv = t.replace(/\d+\.+\s*/g, "").trim(), words = t.split(/\s+/);
      const hit = B.lines.filter((l) => !l.extra && (words.every((w) => plain(l.name).includes(w)) || l.eco.toLowerCase() === t || (l.sans.join(" ").toLowerCase() + " ").startsWith(mv + " ")));
      hit.sort((a, b) => a.sans.length - b.sans.length);
      res.innerHTML = hit.length ? `<p class="note">${hit.length} line${hit.length > 1 ? "s" : ""}${hit.length > 60 ? ", first 60 shown" : ""}</p><div class="rows">${hit.slice(0, 60).map((l) => row(l, l.name)).join("")}</div>` : `<p class="note">No line matches “${esc(q)}”. Try one word of the name.</p>`;
      return;
    }
    res.innerHTML = groups.map((g) => { const a = B.fams.filter((x) => x.g === g && (side === "all" || x.s === side)); return a.length ? `<h3>${esc(g)}</h3><div class="ops">${a.map(card).join("")}</div>` : ""; }).join("");
  };
  draw();
  input.oninput = () => { q = input.value.trim(); draw(); };
  on(root, "[data-side]", (b) => { side = S.set.filter = b.dataset.side; S.set.t = Date.now(); save(); root.querySelectorAll("[data-side]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
}

const row = (l, name) => { const cp = nodeAt(l.end).cp; return `<button class="ln" data-go="l-${l.id}"><span><b>${esc(name)}</b><small>${esc(notation(l.sans))}</small></span><i title="Engine score for White">${pawns(cp)}</i>${known(l.id) ? icon.tick : ""}</button>`; };

export function opening(root, slug) {
  const f = fam(slug); if (!f) return go("learn");
  const groups = new Map();
  for (const l of f.lines) { const v = l.name.includes(": ") ? short(l.name).split(",")[0] : slug.startsWith("rare") ? l.name : "Main position"; const k = slug.startsWith("rare") ? l.name.split(":")[0] : v; (groups.get(k) || groups.set(k, []).get(k)).push(l); }
  const list = [...groups].sort((a, b) => b[1].length - a[1].length);
  root.innerHTML = `
  <section class="hero small"><div class="wrap">
    <div class="hb">${mini(f.fen, f.s, f.n)}</div>
    <div class="ht"><button class="bk" data-go="learn">${icon.back}All openings</button><h1>${esc(f.n)}</h1><p class="sub">${f.p ? esc(notation(f.p.split(" "))) : "Outside the major openings"}</p></div>
  </div></section>
  <section class="wrap page">
    <p class="idea">${esc(f.i)}</p>
    <dl class="plans"><div><dt>White's plan</dt><dd>${esc(f.w)}</dd></div><div><dt>Black's plan</dt><dd>${esc(f.b)}</dd></div><div class="warn"><dt>Watch out</dt><dd>${esc(f.x)}</dd></div></dl>
    ${f.k.length ? `<h2>Learn these first</h2><div class="rows">${f.k.map((id) => B.byId.get(id)).map((l) => row(l, short(l.name))).join("")}</div>
    <h2>Then mix them up</h2><p class="lead">The computer picks a known branch at random. You answer from memory.</p>
    <div class="acts"><button class="btn" data-go="d-w-${f.slug}">Practise as White</button><button class="btn" data-go="d-b-${f.slug}">Practise as Black</button></div>` : ""}
    <div class="acts"><button class="btn ghost" data-go="x-${f.slug}">Explore every branch on a board</button></div>
    <h2>All ${f.lines.length} named lines</h2><p class="lead">The number on the right is the engine's score in pawns. Plus is good for White, minus is good for Black.</p>
    <div class="vars">${list.map(([k, a], i) => `<details data-i="${i}"><summary>${esc(k)}<small>${a.length}</small></summary><div class="rows"></div></details>`).join("")}</div>
  </section>`;
  root.querySelectorAll("details").forEach((d) => (d.ontoggle = () => {
    const box = d.lastElementChild; if (!d.open || box.childElementCount) return;
    const [k, a] = list[d.dataset.i];
    box.innerHTML = [...a].sort((x, y) => x.sans.length - y.sans.length).map((l) => { const s = l.name === k ? k : short(l.name).split(", ").slice(slug.startsWith("rare") ? 0 : 1).join(", "); return row(l, s || (slug.startsWith("rare") ? l.name : k)); }).join("");
  }));
}

// The frame that every board screen shares.
function stage(root, title, sub, back, extra = "") {
  root.innerHTML = `<div class="stage wrap"><div class="bd"><div class="bar"><button class="bk" data-go="${back}" aria-label="Back">${icon.back}</button><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div><div id="bd"></div><div class="under"><div class="strip" id="st"></div>${muteButton()}</div></div><div class="pn">${extra}<div class="card" id="cd" aria-live="polite"></div><div class="acts" id="ac"></div></div></div>`;
  return { card: $("#cd", root), acts: $("#ac", root), strip: $("#st", root), el: $("#bd", root) };
}
const btn = (act, text, cls = "", dis = false) => `<button class="btn ${cls}" data-act="${act}"${dis ? " disabled" : ""}>${text}</button>`;

// One line: watch it move by move, then play it from memory.
export function trainer(root, id) {
  const l = B.byId.get(id); if (!l) return go("learn");
  const f = lineFam(l), all = fromSans(l.sans), moves = ucis(all), hist = all.history({ verbose: true }), fens = [new Chess().fen(), ...hist.map((m) => m.after)];
  let side = f.s, mode = S.lines[id] ? "play" : "watch", ply = 0, misses = 0, wrong = 0, busy = false, dead = false, token = 0;
  const seg = `<div class="seg two" role="group" aria-label="Mode"><button data-mode="watch">Watch</button><button data-mode="play">Practise</button></div><div class="seg two" role="group" aria-label="Your side"><button data-sd="w">White</button><button data-sd="b">Black</button></div>`;
  const ui = stage(root, short(l.name), f.n + " · " + l.eco, "o-" + f.slug, `<div class="segs">${seg}</div>`);
  const board = new Board(ui.el, { move: (a, b, p) => tryMove(a + b + (p || "")) });
  const draw = (o = {}) => {
    const c = new Chess(fens[ply]), mine = mode === "play" && !busy && ply < moves.length && c.turn() === side;
    board.set(fens[ply], { side, last: ply ? [hist[ply - 1].from, hist[ply - 1].to] : null, check: checked(c), legal: mine ? legal(c) : {}, ...o });
    ui.strip.innerHTML = strip(l.sans.slice(0, mode === "play" ? ply : 99), ply); keepInView(ui.strip);
    root.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
    root.querySelectorAll("[data-sd]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sd === side));
    root.firstChild.classList.toggle("watching", mode === "watch");
  };
  const tell = wit(), told = moves.map((u, i) => { const x = facts(fens[i], u), w = tell(x); return { text: tells(x, w.most) + w.joke, talk: moveTalk(x, w.most, w.joke) }; });
  const why = (i) => told[i].text;
  ready(told.flatMap((x) => x.talk));
  // The voice only says moves: the move and why. Everything else is for reading.
  const show = (html, ply, after) => { ui.card.innerHTML = html; if (ply) speak(told[ply - 1].talk, after); else if (!after) stop(true); };
  const nameAt = (i) => { const n = i ? find(fens[i]) : null; return n?.line && n.line.name; };

  function watch() {
    draw();
    const n = nodeAt(l.end), nm = nameAt(ply);
    if (!ply) show(`<h2>${esc(l.name)}</h2><p>${esc(f.i)} ${esc(INTRO[f.slug] || "")}</p><p class="note">${moves.length} moves. Tap Next to start.</p>`);
    else show(`<h2>${esc((ply % 2 ? (ply + 1) / 2 + ". " : ply / 2 + "... ") + l.sans[ply - 1])}</h2><p>${esc(why(ply - 1))}</p>${nm && nm !== nameAt(ply - 1) ? `<p class="note">Named here: ${esc(nm)}</p>` : ""}${ply === moves.length ? `<p class="end">${esc(verdict(n.cp))} (${pawns(n.cp)}). ${n.best && Math.abs(n.cp) < 9000 ? "The engine would play " + esc(sanOf(fens[ply], n.best)) + " next." : ""}</p>` : ""}`, ply);
    ui.acts.innerHTML = btn("prev", icon.back + "Back", "ghost", !ply) + (ply < moves.length ? btn("next", "Next" + icon.next, "hot") : btn("topractise", "Now practise it", "hot"));
  }
  async function start() {
    const t = ++token; ply = 0; misses = 0; wrong = 0; busy = false; draw(); board.show();
    show(`<h2>You play ${sideWord(side)}</h2><p>Play the moves of this line from memory. Tap a piece, then tap where it goes.</p>`);
    ui.acts.innerHTML = btn("hint", "Hint", "ghost") + btn("restart", "Start again", "ghost");
    if (side === "b") await theirs(t);
  }
  async function theirs(t) {
    if (ply >= moves.length) return done(`You played ${l.sans[ply - 1]}. ${why(ply - 1)}`);
    busy = true; draw(); await wait(ply ? 550 : 800); if (dead || t !== token) return;
    const w = why(ply), foe = SIDE[side === "w" ? "b" : "w"]; ply++; busy = false; draw();
    // Your own move stays on the card, and the voice finishes it before it reads the reply.
    const mine = ply > 1 ? `<p class="note">You played ${esc(l.sans[ply - 2])}. ${esc(why(ply - 2))}</p>` : "";
    show(`<h2>${esc(foe)} played ${esc(l.sans[ply - 1])}</h2><p>${esc(w)}${ply < moves.length ? " Your move." : ""}</p>${mine}`, ply, true);
    if (ply >= moves.length) return done(`${foe} played ${l.sans[ply - 1]}. ${w}`);
    board.announce(l.sans[ply - 1]);
  }
  async function tryMove(u) {
    const c = new Chess(fens[ply]), t = token;
    if (u === moves[ply]) {
      const w = why(ply); ply++; wrong = 0; draw();
      show(`<h2 class="ok">Right: ${esc(l.sans[ply - 1])}</h2><p>${esc(w)}</p>`, ply);
      return theirs(t);
    }
    const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), n = find(c.fen());
    draw();
    if (n) { show(`<h2>${esc(m.san)} is a known move too</h2><p>${n.line ? "It leads to " + esc(n.line.name) + ". " : ""}Right city, wrong street. Try again.</p>`); return; }
    misses++; wrong++;
    if (wrong > 1) return hint(true);
    show(`<h2 class="no">Not ${esc(m.san)}</h2><p>${pick(WRONG)} Try again, or tap Hint.</p>`);
  }
  function hint(force) {
    if (mode !== "play" || busy || ply >= moves.length) return;
    if (!force) { misses++; wrong++; }
    if (wrong < 2) { draw({ glow: [moves[ply].slice(0, 2)] }); show(`<h2>Look at the ${NAME[hist[ply].piece]} on ${hist[ply].from}</h2><p>It moves next. It is practically waving at you. Tap Hint again to see where.</p>`); return; }
    draw({ arrows: [[moves[ply].slice(0, 2), moves[ply].slice(2, 4)]] });
    show(`<h2>The move is ${esc(l.sans[ply])}</h2><p>${esc(why(ply))} Play it to go on.</p>`, ply + 1);
  }
  function done(last) {
    busy = false; draw();
    const clean = !misses, days = practised(id, clean), n = nodeAt(l.end);
    const sib = f.k.find((k) => k !== id && !known(k)) || f.lines.find((x) => x.id !== id && !known(x.id))?.id;
    show(`<h2 class="ok">${clean ? "You know this line" : "Line finished"}</h2><p>${clean ? "No mistakes. " + pick(CLEAN) + " It comes back for practice in " + days + (days === 1 ? " day." : " days.") : misses + (misses === 1 ? " slip" : " slips") + ". Play it once more without help and it counts as learned."}</p><p class="end">${esc(verdict(n.cp))} here (${pawns(n.cp)}).</p>${last ? `<p class="note">${esc(last)}</p>` : ""}`, 0, true);
    ui.acts.innerHTML = btn("restart", "Again", clean ? "ghost" : "hot") + (sib ? btn("sib", "Next line", clean ? "hot" : "ghost") : "") + btn("engine", "Play on against the computer", "ghost wide");
    ui.acts.dataset.sib = sib || "";
  }
  const run = () => { token++; busy = false; if (mode === "watch") { ply = 0; watch(); } else start(); };
  on(root, "[data-mode]", (b) => { mode = b.dataset.mode; run(); });
  on(root, "[data-sd]", (b) => { side = b.dataset.sd; run(); });
  on(root, "[data-ply]", (b) => { if (mode === "watch") { ply = +b.dataset.ply; watch(); } });
  on(root, "[data-act]", (b) => ({
    next() { if (ply < moves.length) ply++; watch(); }, prev() { if (ply) ply--; watch(); },
    topractise() { mode = "play"; run(); }, restart: run, hint: () => hint(),
    sib() { go("l-" + ui.acts.dataset.sib); }, engine() { ctx.start = { moves, side, name: l.name }; go("play"); },
  })[b.dataset.act]());
  const key = (e) => { if (mode !== "watch" || e.target.closest("input,.board")) return; if (e.key === "ArrowRight" && ply < moves.length) { ply++; watch(); } if (e.key === "ArrowLeft" && ply) { ply--; watch(); } };
  addEventListener("keydown", key);
  run();
  return () => { dead = true; removeEventListener("keydown", key); };
}
const sanOf = (fen, u) => { try { return new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san; } catch { return u; } };

// Walk through every known branch from any position.
export function explore(root, slug) {
  const f = fam(slug); if (!f) return go("learn");
  let list = f.p ? ucis(fromSans(f.p.split(" "))) : [], side = f.s;
  const ui = stage(root, "Explore the branches", f.n, "o-" + f.slug);
  const board = new Board(ui.el, { move: (a, b, p) => { list.push(a + b + (p || "")); draw(); after(); } });
  function draw() {
    const c = new Chess(); let name = ""; const seen = [];
    for (const u of list) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); const n = find(c.fen()); if (n?.line) name = n.line.name; seen.push(n); }
    const h = c.history({ verbose: true }), last = h[h.length - 1], n = find(c.fen()), ks = kids(n);
    board.set(c.fen(), { side, last: last ? [last.from, last.to] : null, check: checked(c), legal: legal(c), arrows: ks.slice(0, 3).map((k, i) => [k.uci.slice(0, 2), k.uci.slice(2, 4), i ? "soft" : "good"]) });
    ui.strip.innerHTML = strip(h.map((m) => m.san), h.length); keepInView(ui.strip);
    ui.card.innerHTML = `<h2>${esc(name || "Starting position")}</h2>${n ? `<p>${esc(verdict(n.cp))} (${pawns(n.cp)}).</p>` : `<p>This position is outside the named lines. Step back to return to them.</p>`}` +
      (ks.length ? `<p class="note">Known moves for ${SIDE[c.turn()]}</p><div class="rows">${ks.map((k) => `<button class="ln" data-uci="${k.uci}"><span><b>${esc(sanOf(c.fen(), k.uci))}</b><small>${esc(k.line ? k.line.name : k.w === 1 ? "leads to 1 named line" : "leads to " + k.w + " named lines")}</small></span><i>${pawns(k.cp)}</i></button>`).join("")}</div>` : n ? `<p class="note">The named lines end here.</p>` : "");
    ui.acts.innerHTML = btn("prev", icon.back + "Back", "ghost", !list.length) + btn("flip", "Turn board", "ghost") + btn("engine", "Play from here", "hot", c.isGameOver());
  }
  const after = () => { const d = new Chess(); let last = null; for (const u of list) last = { fen: d.fen(), u, m: d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) }; if (last) speak(moveTalk(facts(last.fen, last.u), 2)); else stop(true); };
  on(root, "[data-uci]", (b) => { list.push(b.dataset.uci); draw(); after(); });
  on(root, "[data-ply]", (b) => { list = list.slice(0, +b.dataset.ply); draw(); after(); });
  on(root, "[data-act]", (b) => ({ prev() { list.pop(); draw(); after(); }, flip() { side = side === "w" ? "b" : "w"; draw(); }, engine() { ctx.start = { moves: list, side, name: f.n }; go("play"); } })[b.dataset.act]());
  draw();
}

// Mixed practice: the computer picks known branches, the person answers with any known move.
export function drill(root, slug, side) {
  const f = fam(slug); if (!f || !f.p) return go("learn");
  const base = ucis(fromSans(f.p.split(" ")));
  let c, right, slips, wrong, busy, token = 0, dead = false, tell, mineText = "";
  const ui = stage(root, "Mixed practice", f.n + ", you play " + sideWord(side), "o-" + f.slug);
  const board = new Board(ui.el, { move: (a, b, p) => mine(a + b + (p || "")) });
  const draw = (o = {}) => { const h = c.history({ verbose: true }), m = h[h.length - 1]; board.set(c.fen(), { side, last: m ? [m.from, m.to] : null, check: checked(c), legal: !busy && c.turn() === side ? legal(c) : {}, ...o }); ui.strip.innerHTML = strip(h.map((x) => x.san), h.length); keepInView(ui.strip); };
  const title = () => { let n = ""; const d = new Chess(); for (const s of c.history()) { d.move(s); n = find(d.fen())?.line?.name || n; } return n; };
  function start() {
    token++; c = new Chess(); right = slips = wrong = 0; busy = false; tell = wit(); mineText = ""; stop();
    for (const u of base) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    ui.acts.innerHTML = btn("hint", "Hint", "ghost") + btn("again", "New branch", "ghost");
    step(`<h2>${esc(f.n)}</h2><p>The opening is on the board. Answer with any known move.</p>`);
  }
  const show = (html, talk, after) => { ui.card.innerHTML = html; if (talk) speak(talk, after); else if (!after) stop(true); };
  async function step(html, talk, after) {
    const t = token, ks = kids(find(c.fen()));
    show(html, talk, after);
    if (!ks.length || c.isGameOver()) { busy = true; draw(); return end(); }
    if (c.turn() === side) { busy = false; draw(); return; }
    busy = true; draw(); await wait(700); if (dead || t !== token) return;
    const k = reply(c.fen(), c.turn(), Math.random, 90), x = facts(c.fen(), k.uci), w = tell(x, 2); c.move(x.m.san); wrong = 0;
    board.announce(x.m.san);
    step(`<h2>${esc(SIDE[x.m.color])} played ${esc(x.m.san)}</h2><p>${esc(tells(x, w.most) + w.joke)}</p>${k.line ? `<p class="note">${esc(k.line.name)}</p>` : ""}${mineText ? `<p class="note">${esc(mineText)}</p>` : ""}`, moveTalk(x, w.most, w.joke), true);
  }
  function mine(u) {
    const ks = kids(find(c.fen())), k = ks.find((x) => x.uci === u), x = facts(c.fen(), u);
    if (!k) {
      slips++; wrong++; draw(wrong > 1 ? { arrows: arrows(ks) } : {});
      show(`<h2 class="no">${esc(x.m.san)} isn't in the named lines</h2><p>${wrong > 1 ? "Known here: " + esc(ks.slice(0, 3).map((y) => sanOf(c.fen(), y.uci)).join(", ")) + "." : "Try another move, or tap Hint."}</p>`); return;
    }
    const sgn = side === "w" ? 1 : -1, bestK = ks.reduce((a, b) => (b.cp * sgn > a.cp * sgn ? b : a)), gap = (bestK.cp - k.cp) * sgn, bs = sanOf(c.fen(), bestK.uci);
    const w = tell(x, 2); right++; wrong = 0; c.move(x.m.san); mineText = `You played ${x.m.san}. It ${say(x, w.most)}.`;
    step(`<h2 class="ok">Right: ${esc(x.m.san)}</h2><p>It ${esc(say(x, w.most))}.${esc(w.joke)}</p>${gap > 60 ? `<p class="note">It is a known line, but the engine prefers ${esc(bs)}.</p>` : k.line ? `<p class="note">${esc(k.line.name)}</p>` : ""}`, moveTalk(x, w.most, w.joke));
  }
  const arrows = (ks) => ks.slice(0, 3).map((y, i) => [y.uci.slice(0, 2), y.uci.slice(2, 4), i ? "soft" : "good"]);
  function end() {
    const cp = find(c.fen())?.cp ?? 0;
    show(`<h2 class="ok">End of the named lines</h2><p>${esc(title())}. ${right} right, ${slips} ${slips === 1 ? "slip" : "slips"}.</p><p class="end">${esc(verdict(cp))} (${pawns(cp)}).</p>`, null, true);
    ui.acts.innerHTML = btn("again", "Another branch", "hot") + (c.isGameOver() ? "" : btn("engine", "Play on", "ghost"));
  }
  on(root, "[data-act]", (b) => ({ again: start, hint() { if (busy) return; slips++; wrong = 2; const ks = kids(find(c.fen())); draw({ arrows: arrows(ks) }); show(`<h2>Known moves here</h2><p>${esc(ks.slice(0, 3).map((y) => sanOf(c.fen(), y.uci)).join(", "))}. The bright arrow is the most common branch.</p>`); }, engine() { ctx.start = { moves: ucis(c), side, name: title() }; go("play"); } })[b.dataset.act]());
  start();
  return () => { dead = true; };
}
