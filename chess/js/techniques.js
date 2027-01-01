// Techniques: short lessons with positions to solve, and endings to play out against the engine.
import { say as speak, ready, stop, muteButton } from "./voice.js";
import { moveTalk, moveName } from "./spoken.js";
import { wit, pick, FIRST } from "./wit.js";
import { Board, mini, legal, checked } from "./board.js";
import { facts, say, SIDE, NAME, win, toMove } from "./explain.js";
import { S, save } from "./store.js";
import { Chess } from "./chess.js";
import { engine, esc, go, on, $, strip, wait, icon } from "./ui.js";

// lesson: { s slug, g group, n name, i idea, h how to find it, d defence, k "solve"|"play", items }
// solve item: [fen, "moves", title?]   play item: [title, fen, "mate"|"queen"|"draw", tip]
export let T = [];
export async function load() { const r = await fetch("data/techniques.json"); if (!r.ok) throw new Error("data/techniques.json answered " + r.status); T = await r.json(); }
export const lesson = (slug) => T.find((t) => t.s === slug);
const fenOf = (t, x) => (t.k === "play" ? x[1] : x[0]);
const key = (fen) => { let h = 7; for (const ch of fen) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const solved = (t, x) => !!S.tech[t.s + ":" + key(fenOf(t, x))]?.ok;
const count = (t) => t.items.filter((x) => solved(t, x)).length;
const mark = (t, x, ok) => { const k = t.s + ":" + key(fenOf(t, x)); S.tech[k] = { t: Date.now(), ok: ok || S.tech[k]?.ok || false }; save(); };
const btn = (act, text, cls = "", dis = false) => `<button class="btn ${cls}" data-act="${act}"${dis ? " disabled" : ""}>${text}</button>`;
export const techDone = () => Object.values(S.tech).filter((x) => x.ok).length;

export function home(root) {
  const nx = T.find((t) => count(t) < Math.min(5, t.items.length)) || T[0], ex = nx.items[0], groups = [...new Set(T.map((t) => t.g))], total = T.reduce((n, t) => n + t.items.length, 0);
  root.innerHTML = `<section class="hero"><div class="wrap"><div class="hb">${mini(fenOf(nx, ex), fenOf(nx, ex).split(" ")[1], nx.n)}</div>
    <div class="ht"><p>${count(nx) ? "Carry on with" : "Next technique"}</p><h1>${esc(nx.n)}</h1><p class="sub">${esc(nx.i)}</p><button class="btn hot" data-go="t-${nx.s}">${count(nx) ? "Carry on" : "Learn it"}</button></div></div></section>
  <section class="wrap list"><h2>All techniques</h2><p class="lead">${T.length} lessons, ${total} positions to play. Five solved in a lesson is a good start.</p>
  ${groups.map((g) => `<h3>${esc(g)}</h3><div class="ops">${T.filter((t) => t.g === g).map((t) => { const n = count(t), f = fenOf(t, t.items[Math.min(1, t.items.length - 1)]); return `<button class="op" data-go="t-${t.s}">${mini(f, f.split(" ")[1], t.n)}<span><b>${esc(t.n)}</b><small>${esc(t.i.split(". ")[0].replace(/\.$/, "") + ".")}</small><small>${n ? n + " of " + t.items.length + " solved" : t.items.length + " positions"}</small>${n ? `<progress max="${t.items.length}" value="${n}"></progress>` : ""}</span></button>`; }).join("")}</div>`).join("")}</section>`;
}

export function show(root, slug) {
  const t = lesson(slug); if (!t) return go("techniques");
  let n = -1, token = 0, dead = false, board, c, side, path = [], busy = false, slips = 0;
  const mask = t.s === "checks-captures-threats";
  root.innerHTML = `<div class="stage wrap"><div class="bd"><div class="bar"><button class="bk" data-go="techniques" aria-label="Back">${icon.back}</button><div><h1>${esc(t.n)}</h1><p id="sb"></p></div></div><div id="bd"></div><div class="under"><div class="strip" id="st"></div>${muteButton()}</div></div><div class="pn"><div class="card" id="cd" aria-live="polite"></div><div class="acts" id="ac"></div><div class="dots" id="dt"></div></div></div>`;
  const card = $("#cd", root), acts = $("#ac", root);
  board = new Board($("#bd", root), { move: (a, b, p) => mine(a + b + (p || "")) });
  // talk: what the voice says, only ever a move and why. after: wait for the sentence before it.
  const tell = wit(), put = (text, buttons = "", talk = null, after = false) => { card.innerHTML = text; acts.innerHTML = buttons; if (talk) speak(talk, after); else if (!after) stop(true); };
  const item = () => t.items[Math.max(0, n)];
  const dots = () => {
    $("#sb", root).textContent = n < 0 ? "The idea" : (t.k === "play" ? "Ending " : "Position ") + (n + 1) + " of " + t.items.length;
    $("#dt", root).innerHTML = `<button data-n="-1" class="${n < 0 ? "now" : ""}">Idea</button>` + t.items.map((x, i) => `<button data-n="${i}" class="${i === n ? "now" : ""}${solved(t, x) ? " did" : ""}" aria-label="Position ${i + 1}${solved(t, x) ? ", solved" : ""}">${i + 1}</button>`).join("");
  };
  const draw = (o = {}) => {
    const h = c.history({ verbose: true }), m = h[h.length - 1];
    board.set(c.fen(), { side, last: m ? [m.from, m.to] : null, check: checked(c), legal: n >= 0 && !busy && c.turn() === side && !c.isGameOver() ? legal(c) : {}, ...o });
    $("#st", root).innerHTML = h.map((x, i) => `<span class="mv${i === h.length - 1 ? " now" : ""}">${esc(x.san)}</span>`).join("");
  };

  // ---- the idea, shown on the first position
  function idea(i = 0) {
    n = -1; token++; busy = false; dots();
    const x = t.items[0]; c = new Chess(fenOf(t, x)); side = t.k === "play" ? c.turn() : c.turn(); path = t.k === "play" ? [] : x[1].split(" ");
    for (let k = 0; k < i; k++) c.move(toMove(path[k]));
    const nx = path[i], f = i ? facts(c.history({ verbose: true })[i - 1].before, path[i - 1]) : null;
    draw(nx ? { arrows: [[nx.slice(0, 2), nx.slice(2, 4), c.turn() === side ? "good" : "soft"]] } : {});
    put(`${i ? `<h2>${esc(SIDE[f.m.color] + " plays " + f.m.san)}</h2><p>It ${esc(say(f, 3))}.</p>` : `<p class="idea">${esc(t.i)}</p>`}${i && i < path.length ? "" : `<p><b>How to find it.</b> ${esc(t.h)}</p><p><b>${t.g === "Endgames" ? "Take care." : "On the other side."}</b> ${esc(t.d)}</p>`}`,
      (path.length ? (i < path.length ? btn("step", i ? "Next" + icon.next : "See it on the board", "ghost") : btn("first", "Again", "ghost")) : "") + btn("go", t.k === "play" ? "Play it out" : "Solve positions", "hot"), f && moveTalk(f, 3));
    idea.i = i; board.show();
  }

  function open(i) {
    n = i; token++; busy = false; slips = 0; dots(); board.show();
    const x = item(); c = new Chess(fenOf(t, x));
    if (t.k === "play") return openPlay(x);
    side = c.turn(); path = x[1].split(" "); open.at = 0; draw();
    { const d = new Chess(c.fen()); ready(path.flatMap((u, i) => { const f = facts(d.fen(), u); d.move(f.m.san); return i % 2 ? moveName(f.m) : moveTalk(f, 3); })); }
    const mate = /mate/.test(t.s);
    put(`<h2>${SIDE[side]} to move</h2><p>${x[2] ? "Pattern: " + esc(x[2]) + "." : mask ? "Find the best move." : mate ? "Find the checkmate" + (path.length > 1 ? " in " + (path.length + 1) / 2 + "." : ".") : t.s === "stop-the-threat" ? "Only one move holds." : t.g === "Better habits" ? "Find the move that fits this habit." : "Use a " + esc(t.n.toLowerCase().replace(/^remove.*/, "capture that removes a defender").replace(/^loose pieces/, "capture of a loose piece").replace(/^trapped piece/, "move that traps a piece").replace(/^promotion tactics/, "promotion trick")) + " to win something."}</p>`, btn("hint", "Hint", "ghost") + btn("skip", "Skip", "ghost"));
  }
  async function mine(u) {
    if (t.k === "play") return minePlay(u);
    const k = open.at, x = new Chess(c.fen()), m = x.move(toMove(u)), last = k >= path.length - 1;
    if (u !== path[k] && !(x.isCheckmate())) {
      slips++; draw();
      put(`<h2 class="no">Not ${esc(m.san)}</h2><p>${slips > 1 ? "Tap Hint to see which piece moves." : "Look again. There is something stronger."}</p>`, btn("hint", "Hint", slips > 1 ? "hot" : "ghost") + btn("skip", "Skip", "ghost")); return;
    }
    const f = facts(c.fen(), u), w = tell(f); c.move(m.san); open.at++;
    if (last || x.isCheckmate()) return won(f, "", w);
    busy = true; draw(); put(`<h2 class="ok">Right: ${esc(m.san)}</h2><p>It ${esc(say(f, 3))}.${esc(w.joke)}</p>`, "", moveTalk(f, 3, w.joke));
    const tk = token; await wait(700); if (dead || tk !== token) return;
    const r = c.move(toMove(path[open.at])); open.at++; busy = false; draw();
    put(`<h2>${esc(SIDE[r.color])} answers ${esc(r.san)}</h2><p>Right so far. Finish it.</p>`, btn("hint", "Hint", "ghost"), moveName(r), true);
  }
  const after = () => t.items.findIndex((x, i) => i > n && !solved(t, x));
  function won(f, text, w) {
    busy = true; mark(t, item(), slips < 3); draw(); dots();
    const joke = w ? (slips ? w.joke : w.joke || " " + pick(FIRST)) : "", nx = after(), lab = t.k !== "play" && item()[3];
    put(`<h2 class="ok">${slips > 2 ? "That is the answer" : slips ? "Solved" : "Solved first time"}</h2><p>${text || esc(f.m.san) + " " + esc(say(f, 3)) + "." + esc(joke)}</p>${slips > 2 ? `<p class="note">Play it again without the answer to earn the tick.</p>` : ""}${lab ? `<p class="note">Technique: ${esc(lab)}</p>` : ""}`, (nx >= 0 ? btn("nextp", "Next position", "hot") : btn("home", "All techniques", "hot")) + btn("redo", "Again", slips > 2 ? "hot" : "ghost"), w && moveTalk(f, 3, joke), !w);
  }

  // ---- endings played against the engine at full strength
  let base = null, left = 0;
  const GOAL = { mate: "Give checkmate.", queen: "Turn the pawn into a queen and keep it.", draw: "Hold the draw for 15 moves." };
  const look = (fen, ms = 500) => engine.search({ fen, ms, minDepth: 10 }).done;
  async function openPlay(x) {
    side = { mate: "w", queen: "w", draw: "b" }[x[2]]; left = 15; draw();
    put(`<h2>${esc(x[0])}</h2><p>${esc(x[3])}</p><p class="end">You play ${SIDE[side]}. ${GOAL[x[2]]}</p>`, btn("hint", "Hint", "ghost") + btn("redo", "Start again", "ghost"));
    engine.load(); if (c.turn() !== side) theirsPlay();
  }
  async function theirsPlay() {
    const tk = token; busy = true; draw();
    try { const r = await look(c.fen(), 300); await wait(300); if (dead || tk !== token || !r) return; c.move(toMove(r.best)); } catch (e) { return fail("The engine stopped", e.message + "."); }
    busy = false; draw(); if (c.isGameOver()) return endPlay();
  }
  function fail(h, p) { busy = true; draw(); put(`<h2 class="no">${esc(h)}</h2><p>${esc(p)}</p>`, btn("undo2", "Take it back", "hot") + btn("redo", "Start again", "ghost")); }
  function endPlay() {
    const g = item()[2], drawn = !c.isCheckmate();
    if (g === "draw" ? drawn : !drawn && c.turn() !== side) return won(null, g === "draw" ? "The game is a draw. That was the goal." : "Checkmate. That is the whole technique.");
    fail(drawn ? (c.isStalemate() ? "Stalemate: a draw" : "A draw") : "Checkmate against you", drawn ? "The win slipped away." : "Try another way.");
  }
  async function minePlay(u) {
    const tk = token, g = item()[2], m = c.move(toMove(u)); busy = true; draw();
    if (c.isGameOver()) return endPlay();
    put(`<h2>${esc(m.san)}</h2><p>Checking it.</p>`);
    try {
      const r = await look(c.fen()); if (dead || tk !== token || !r) return;
      const w = 100 - win(r.lines[0]); // from your side
      if (g === "draw") { if (w < 15) return fail(m.san + " loses", "The engine now has a forced win. " + item()[3]); if (--left <= 0) return won(null, "You held for 15 moves. That is a draw in practice."); }
      else {
        if (w < 75) return fail(m.san + " lets the win slip", "The engine no longer sees a win for you. " + item()[3]);
        if (g === "queen" && m.promotion === "q") return won(null, "A new queen, and she is safe.");
      }
      const answer = c.move(toMove(r.best)); busy = false; draw(); if (c.isGameOver()) return endPlay();
      put(`<h2>${esc(m.san)} is fine</h2><p>${SIDE[side === "w" ? "b" : "w"]} answers ${esc(c.history().pop())}.${g === "draw" ? " " + left + " moves to go." : r.lines[0].mate ? " Checkmate can come in " + Math.abs(r.lines[0].mate) + " moves or fewer." : ""}</p>`, btn("hint", "Hint", "ghost") + btn("redo", "Start again", "ghost"), moveName(answer));
    } catch (e) { fail("The engine stopped", e.message + "."); }
  }

  async function hint() {
    if (busy) return;
    let u = path[open.at];
    if (t.k === "play") { const tk = token; try { const r = await look(c.fen(), 700); if (dead || tk !== token || !r) return; u = r.best; slips = 2; } catch { return; } }
    slips = Math.max(slips + 1, 1); board.show();
    const f = facts(c.fen(), u);
    draw(slips > 2 ? { arrows: [[u.slice(0, 2), u.slice(2, 4)]] } : { glow: [u.slice(0, 2)] });
    card.innerHTML = slips > 2 ? `<h2>Play ${esc(f.m.san)}</h2><p>It ${esc(say(f, 3))}.</p>` : `<h2>Look at the ${NAME[f.m.piece]} on ${f.m.from}</h2><p>That piece moves. Tap Hint again to see where.</p>`;
    if (slips > 2) speak(t.k === "play" ? moveName(f.m) : moveTalk(f, 3)); else stop(true);
  }
  on(root, "[data-n]", (b) => (+b.dataset.n < 0 ? idea() : open(+b.dataset.n)));
  on(root, "[data-act]", (b) => ({
    step: () => idea(idea.i + 1), first: () => idea(0), go() { const i = t.items.findIndex((x, k) => !solved(t, x) && (k || t.k === "play")); open(i < 0 ? 0 : i); },
    hint, skip() { const i = after(); open(i < 0 ? 0 : i); }, nextp() { open(after()); }, redo: () => open(n), home: () => go("techniques"),
    undo2() { token++; busy = false; while (c.history().length && (c.undo(), c.turn() !== side)); draw(); put(`<h2>Your move again</h2><p>${esc(item()[3])}</p>`, btn("hint", "Hint", "ghost") + btn("redo", "Start again", "ghost")); },
  })[b.dataset.act]());
  idea();
  return () => { dead = true; };
}
