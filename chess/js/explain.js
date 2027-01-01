// Turns moves and engine analysis into plain words. Every sentence here is checked on the board:
// it only says "attacks the rook" when the moved piece really attacks that rook.
import { Chess } from "./chess.js";

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
export const SIDE = { w: "White", b: "Black" };
export const other = (c) => (c === "w" ? "b" : "w");
export const toMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const CENTRE = ["d4", "e4", "d5", "e5"];
const HOME = { w: { n: ["b1", "g1"], b: ["c1", "f1"] }, b: { n: ["b8", "g8"], b: ["c8", "f8"] } };
const and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
const at = (s) => NAME[s.type] + " on " + s.square;

export function pieces(c) { return c.board().flat().filter(Boolean); }

// Could the piece on this square simply be won right now?
function loose(c, sq) {
  const p = c.get(sq);
  if (!p) return false;
  const att = c.attackers(sq, other(p.color));
  if (!att.length) return false;
  const def = c.attackers(sq, p.color);
  const least = Math.min(...att.map((a) => VAL[c.get(a).type]));
  if (!def.length) return true;
  return least < VAL[p.type];
}

const RAYS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
RAYS.q = [...RAYS.b, ...RAYS.r];
function pin(c, sq) {
  const p = c.get(sq);
  for (const [dx, dy] of RAYS[p.type] || []) {
    let x = sq.charCodeAt(0) + dx, y = +sq[1] + dy, first = null;
    for (; x > 96 && x < 105 && y > 0 && y < 9; x += dx, y += dy) {
      const s = String.fromCharCode(x) + y, q = c.get(s);
      if (!q) continue;
      if (q.color === p.color) break;
      if (!first) { if (q.type === "k") break; first = { type: q.type, square: s }; continue; }
      if (q.type === "k" || (q.type === "q" && VAL[first.type] < 9)) return { first, back: { type: q.type, square: s } };
      break;
    }
  }
  return null;
}

// Big piece in front, another piece behind it on the same line.
function skewer(c, sq) {
  const p = c.get(sq), foe = other(p.color);
  for (const [dx, dy] of RAYS[p.type] || []) {
    let x = sq.charCodeAt(0) + dx, y = +sq[1] + dy, first = null;
    for (; x > 96 && x < 105 && y > 0 && y < 9; x += dx, y += dy) {
      const s = String.fromCharCode(x) + y, q = c.get(s);
      if (!q) continue;
      if (q.color === p.color) break;
      if (!first) { if (q.type !== "k" && !(q.type === "q" && p.type !== "q") && !(q.type === "r" && p.type === "b")) break; first = { type: q.type, square: s }; continue; }
      if (VAL[q.type] >= 3 && q.type !== "k" && VAL[q.type] <= VAL[first.type] && (VAL[q.type] > VAL[p.type] || !c.attackers(s, foe).filter((a) => a !== first.square).length)) return { first, back: { type: q.type, square: s } };
      break;
    }
  }
  return null;
}
// A line piece behind the moved one that now attacks something it could not reach before.
function discovered(c, before, from, to, me) {
  for (const p of pieces(c)) {
    if (p.color === me || p.type === "p") continue;
    const was = before.attackers(p.square, me);
    for (const a of c.attackers(p.square, me)) {
      if (a === to || was.includes(a) || !"brq".includes(c.get(a).type) || !between(a, p.square, from)) continue;
      if (p.type === "k" || VAL[p.type] > VAL[c.get(a).type] || !c.attackers(p.square, p.color).length) return { by: { type: c.get(a).type, square: a }, hit: { type: p.type, square: p.square } };
    }
  }
  return null;
}
function between(a, b, m) {
  const ax = a.charCodeAt(0), ay = +a[1], dx = Math.sign(b.charCodeAt(0) - ax), dy = Math.sign(+b[1] - ay);
  for (let x = ax + dx, y = ay + dy, n = 0; n < 8; x += dx, y += dy, n++) { const s = String.fromCharCode(x) + y; if (s === b) return false; if (s === m) return true; }
  return false;
}

// What a move does, as phrases that fit after "it": "develops the knight", "attacks the rook on a8".
export function facts(fen, uci) {
  const c = new Chess(fen), me = c.turn(), foe = other(me);
  const before = new Chess(fen), wasLoose = loose(c, uci.slice(0, 2));
  const looseBefore = pieces(c).filter((p) => p.color === me && p.type !== "k" && loose(c, p.square)).map((p) => p.square);
  const shut = HOME[me].b.filter((s) => { const p = c.get(s); return p?.type === "b" && p.color === me && !c.moves({ square: s }).length; });
  const m = c.move(toMove(uci));
  const out = [], to = m.to, seen = {};
  const add = (k, t) => { if (!seen[k]) { seen[k] = 1; out.push({ k, t }); } };
  if (c.isCheckmate()) { add("mate", "is checkmate"); return { m, facts: out }; }
  const guarded = c.attackers(to, foe).length > 0;
  if (m.captured) add("take", (guarded ? "takes the " : "takes the unprotected ") + NAME[m.captured] + " on " + to);
  if (m.promotion) add("promote", "turns the pawn into a " + NAME[m.promotion]);
  if (m.isKingsideCastle() || m.isQueensideCastle()) add("castle", "castles, so the king is safer and a rook joins the game");
  if (c.inCheck()) add("check", "gives check");
  const type = m.promotion || m.piece;
  if (type !== "k" && !(guarded && loose(c, to))) {
    const hits = pieces(c).filter((p) => p.color === foe && c.attackers(p.square, me).includes(to));
    const big = hits.filter((p) => p.type === "k" || VAL[p.type] > VAL[type] || (!c.attackers(p.square, foe).length && p.type !== "p"))
      .sort((a, b) => VAL[b.type] - VAL[a.type]);
    if (big.length > 1) add("fork", "attacks two things at once (" + and(big.slice(0, 2).map((p) => (p.type === "k" ? "the king" : "the " + at(p)))) + ")");
    else if (big.length && big[0].type !== "k") add("attack", "attacks the " + at(big[0]));
    else {
      const free = hits.find((p) => p.type === "p" && !c.attackers(p.square, foe).length);
      if (free) add("attack", "attacks the unprotected pawn on " + free.square);
    }
  }
  const weak = foe === "b" ? "f7" : "f2", wp = c.get(weak);
  if ("bqn".includes(type) && wp?.type === "p" && wp.color === foe && c.attackers(weak, me).includes(to) && !before.attackers(weak, me).includes(m.from) && c.attackers(weak, foe).every((a) => c.get(a).type === "k")) add("f7", "aims at " + weak + ", which only the king guards");
  const sk = !(guarded && loose(c, to)) && skewer(c, to);
  if (sk) add("skewer", "skewers the " + NAME[sk.first.type] + " and the " + at(sk.back) + " behind it");
  const dc = m.piece === "k" && m.from[0] === "e" && Math.abs(to.charCodeAt(0) - 101) > 1 ? null : discovered(c, before, m.from, to, me);
  if (dc) add("disc", dc.hit.type === "k" ? "uncovers a check from the " + at(dc.by) : "uncovers an attack by the " + NAME[dc.by.type] + " on the " + at(dc.hit));
  const pn = pin(c, to);
  if (pn) add("pin", "pins the " + at(pn.first) + " to the " + NAME[pn.back.type]);
  if (wasLoose && !loose(c, to) && type !== "k" && !m.captured) add("save", "moves the attacked " + NAME[m.piece] + " to safety");
  const saved = looseBefore.filter((s) => s !== m.from && c.get(s)?.color === me && !loose(c, s));
  if (saved.length) add("guard", "protects the " + NAME[c.get(saved[0]).type] + " on " + saved[0]);
  if (HOME[me][m.piece]?.includes(m.from)) add("develop", "develops the " + NAME[m.piece]);
  if (m.piece === "p") {
    if (CENTRE.includes(to)) add("centre", "takes space in the centre");
    const f = to.charCodeAt(0), r = +to[1] + (me === "w" ? 1 : -1);
    const hit = [f - 1, f + 1].map((x) => String.fromCharCode(x) + r);
    const mid = hit.filter((s) => CENTRE.includes(s));
    if (mid.length && !CENTRE.includes(to)) add("centre", "covers the centre square " + mid[0]);
    const bs = shut.find((s) => c.get(s)?.type === "b" && openFor(c, s, me));
    if (bs) add("open", "opens a path for the bishop on " + bs);
    const back = me === "w" ? "2" : "7";
    const fi = { g: "f", b: "c" }[m.from[0]];
    if (fi && !m.captured && Math.abs(+to[1] - +m.from[1]) === 1 && m.from[1] === back && c.get(fi + (me === "w" ? 1 : 8))?.type === "b") add("fian", "makes room for a bishop on " + m.from);
    if ("ah".includes(to[0]) && !out.length) add("stop", "guards " + hit.find((s) => /^[a-h][1-8]$/.test(s)) + " against enemy pieces");
  } else if (m.piece === "n" && !seen.take) {
    const mid = CENTRE.filter((s) => c.attackers(s, me).includes(to));
    if (CENTRE.includes(to)) add("centre", "puts the knight in the centre");
    else if (mid.length) add("centre", "covers the centre square" + (mid.length > 1 ? "s " : " ") + and(mid));
  } else if (m.piece === "r" && !seen.take) {
    const file = pieces(c).filter((p) => p.type === "p" && p.square[0] === to[0]);
    if (!file.length) add("file", "puts the rook on an open file");
    else if (!file.some((p) => p.color === me)) add("file", "puts the rook on a half-open file");
  }
  if (!out.length) add("plain", m.piece === "k" ? "moves the king to " + to : "brings the " + NAME[m.piece] + " to " + to);
  const first = (x) => ({ fork: 0, skewer: 1, disc: 2, promote: 3, take: 4, castle: 5, check: 6 }[x.k] ?? 7);
  return { m, facts: out.map((x, i) => [x, i]).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map((x) => x[0]) };
}
function openFor(c, sq, me) {
  const f = sq.charCodeAt(0), r = +sq[1] + (me === "w" ? 1 : -1);
  return [f - 1, f + 1].some((x) => x > 96 && x < 105 && !c.get(String.fromCharCode(x) + r));
}
export const say = (f, n = 2) => and(f.facts.slice(0, n).map((x) => x.t)).replace(/ guards and /, " guards, and ");

// Play an engine line out and see what has been won or lost once the captures stop.
export function outcome(fen, pv, side) {
  const c = new Chess(fen), lost = [], won = [], sans = [];
  let best = { lost: [], won: [] };
  for (let i = 0; i < Math.min(pv.length, 10); i++) {
    let m; try { m = c.move(toMove(pv[i])); } catch { break; }
    sans.push(m.san);
    if (m.captured) (m.color === side ? won : lost).push(m.captured);
    if (m.promotion) (m.color === side ? won : lost).push(...(m.promotion === "q" ? ["r", "n"] : ["n"]));
    const nxt = pv[i + 1] && c.get(pv[i + 1].slice(2, 4));
    if (!m.captured && !nxt && !c.inCheck()) best = { lost: [...lost], won: [...won] };
    else if (i === 0 && !nxt && pv.length > 1) best = { lost: [...lost], won: [...won] };
  }
  const sum = (a) => a.reduce((t, x) => t + VAL[x], 0);
  return { ...best, net: sum(best.won) - sum(best.lost), sans };
}

// "a knight for a pawn", "two pawns"
function words(a, b) {
  a = [...a]; b = [...b];
  const minor = (x) => (x === "n" || x === "b" ? "m" : x);
  for (let i = a.length - 1; i >= 0; i--) { const j = b.findIndex((x) => minor(x) === minor(a[i])); if (j >= 0) { a.splice(i, 1); b.splice(j, 1); } }
  const list = (l) => {
    const n = {}; l.sort((x, y) => VAL[y] - VAL[x]).forEach((x) => (n[x] = (n[x] || 0) + 1));
    return and(Object.entries(n).map(([t, k]) => (k === 1 ? (t === "q" ? "the queen" : "a " + NAME[t]) : ["", "", "two ", "three ", "four "][k] + NAME[t] + "s")));
  };
  return list(a) + (b.length ? " for " + list(b) : "");
}

// Which technique decides an engine line, or "" when none of ours does.
export function technique(fen, pv) {
  const c = new Chess(fen), me = c.turn(), foe = other(me), plies = [];
  for (const u of pv.slice(0, 7)) { const f = c.fen(); try { plies.push({ fen: f, u, m: c.move(toMove(u)) }); } catch { break; } if (c.isGameOver()) break; }
  if (!plies.length) return "";
  if (c.isCheckmate() && c.turn() === foe) {
    const last = plies[plies.length - 1].m, k = c.findPiece({ type: "k", color: foe })[0], near = [];
    for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { const x = k.charCodeAt(0) + dx, y = +k[1] + dy; if ((dx || dy) && x > 96 && x < 105 && y > 0 && y < 9) near.push(String.fromCharCode(x) + y); }
    const own = (s) => c.get(s)?.color === foe;
    if (last.piece === "n" && near.every(own)) return "smothered-mate";
    const home = foe === "w" ? "1" : "8", fwd = near.filter((s) => s[1] === (foe === "w" ? "2" : "7"));
    if (k[1] === home && last.to[1] === home && "rq".includes(last.promotion || last.piece) && fwd.filter(own).length >= fwd.length - 1 && fwd.some(own)) return "back-rank-mate";
    return plies.length === 1 ? "mate-in-one" : plies.length <= 3 ? "mate-in-two" : "";
  }
  const f0 = facts(fen, pv[0]).facts.map((x) => x.k), a = plies[0].m, r = plies[1]?.m, b = plies[2]?.m;
  const c0 = new Chess(fen), c1 = new Chess(a.after);
  const pays = outcome(fen, pv, me).net >= 2;
  if (!pays) return "";
  if (a.promotion || (b?.promotion && a.piece === "p")) return "promotion";
  if (a.captured && !c0.attackers(a.to, foe).length && VAL[a.captured] >= 3 && !f0.includes("fork") && !f0.includes("disc")) return "loose-pieces";
  if (b?.captured && VAL[b.captured] >= 3) {
    const t = b.to, was = c0.attackers(t, foe);
    if (a.captured && t !== a.to && was.includes(a.to) && !(r.captured && r.to === t)) return "remove-the-defender";
    if (f0.includes("fork") && c1.attackers(t, me).includes(a.to) && b.from === a.to) return "fork";
    if (f0.includes("skewer") && b.from === a.to) return "skewer";
    if (f0.includes("disc")) return "discovered-attack";
    if (r && was.includes(r.from) && r.to !== t && r.captured && r.to === a.to && !c1.attackers(t, foe).filter((s) => s !== r.from).length) return "deflection";
    if (f0.includes("pin") || pinned(c0, t, foe)) return "pin";
    if (c1.attackers(t, me).includes(a.to) && b.from === a.to && f0.includes("attack") && r.from !== t) return "trapped-piece";
    if (r.from !== t && r.to === t && f0.includes("attack") && !r.captured) return "trapped-piece";
  }
  if (f0.includes("fork")) return "fork";
  if (f0.includes("skewer")) return "skewer";
  if (f0.includes("disc")) return "discovered-attack";
  return "";
}
// Is the piece on this square stuck in front of its own king or queen?
function pinned(c, sq, color) { return pieces(c).some((p) => p.color !== color && "brq".includes(p.type) && pin(c, p.square)?.first.square === sq); }

export const win = (l) => (l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * l.cp)));
const flip = (l) => ({ ...l, cp: l.cp == null ? null : -l.cp, mate: l.mate == null ? null : -l.mate });

export function stand(l) { // l: score from "your" side
  if (l.mate != null) return l.mate > 0 ? "winning, with a forced mate" : "lost, with a forced mate against you";
  const a = Math.abs(l.cp), up = l.cp > 0;
  if (a < 50) return "about equal";
  if (a < 130) return up ? "slightly better for you" : "slightly worse for you";
  if (a < 300) return up ? "clearly better for you" : "clearly worse for you";
  return up ? "winning for you" : "losing for you";
}

const TIPS = {
  hang: "Before you let go of a piece, ask: what can take it there?",
  guard: "Before a piece moves, check what it was protecting.",
  ignore: "After each enemy move, ask: what does it attack?",
  fork: "Watch for one enemy move that hits two pieces.",
  mate: "Before each move, look at every check the other side could give.",
  miss: "On each turn, look at checks first, then captures, then threats.",
  twice: "In the opening, bring out a new piece with each move.",
  castle: "Keep the right to castle until you have used it.",
  fpawn: "Leave the f-pawn at home until your king is safe.",
  slow: "When nothing is under attack, improve your worst-placed piece.",
};

// before: the engine on the position you had. after: the engine on the position you left (other side to move).
export function coach(fen, uci, before, after) {
  const c = new Chess(fen), me = c.turn(), foe = SIDE[other(me)], piece = c.get(uci.slice(0, 2));
  const guardedBy = (sq) => c.attackers(sq, me);
  const played = facts(fen, uci), to = uci.slice(2, 4);
  const c2 = new Chess(fen); const mv = c2.move(toMove(uci));
  const b = before.lines[0], best = before.best, bestF = facts(fen, best);
  const r = { san: mv.san, uci, best, bestSan: bestF.m.san, bestLine: b.pv.slice(0, 8), refute: [], before: { cp: b.cp, mate: b.mate } };
  if (c2.isCheckmate()) return { ...r, grade: "best", loss: 0, title: "Checkmate", text: ["You won the game."], after: { cp: null, mate: 1 } };
  if (c2.isGameOver()) {
    const loss = Math.max(0, win(b) - 50), bad = loss >= 15;
    return { ...r, after: { cp: 0, mate: null }, loss, grade: bad ? "blunder" : "good", title: bad ? "Blunder: " + mv.san + " gives away the win" : mv.san + " ends the game as a draw",
      text: [c2.isStalemate() ? foe + " has no legal move and is not in check. That is stalemate, which is a draw." : "The game is now a draw.", ...(bad ? ["Better: " + bestF.m.san + ". It " + say(bestF) + "."] : [])],
      tip: bad && c2.isStalemate() ? "When you are far ahead, check that the other side still has a move." : "" };
  }
  after ??= { best: b.pv[1], lines: [{ ...flip(b), pv: b.pv.slice(1) }] }; // the engine's own move: its line already says what follows
  const a = flip(after.lines[0]), reply = after.best;
  r.after = { cp: a.cp, mate: a.mate };
  r.refute = after.lines[0].pv.slice(0, 8);
  let loss = uci === best ? 0 : Math.max(0, win(b) - win(a));
  r.loss = loss;
  const missed = uci !== best && b.mate > 0 && b.mate <= 2 && !(a.mate > 0);
  r.grade = missed && loss < 10 ? "mistake" : uci === best ? "best" : loss < 5 ? "good" : loss < 10 ? "inaccuracy" : loss < 15 ? "mistake" : "blunder";
  const label = { inaccuracy: "Small slip", mistake: "Mistake", blunder: "Blunder" }[r.grade];
  if (!label) {
    r.title = (uci === best ? "Best move: " : "Good: ") + mv.san;
    r.text = ["It " + say(played, 3) + "."];
    if (uci !== best && loss >= 2) r.text.push("A little stronger: " + r.bestSan + ", which " + say(bestF) + ".");
    return r;
  }
  const rep = facts(c2.fen(), reply), o1 = outcome(fen, [uci, ...after.lines[0].pv], me), o2 = outcome(fen, b.pv, me);
  const repTo = reply.slice(2, 4), hitPiece = rep.m.captured, text = [];
  let tip = "", head = "";
  if (a.mate != null && a.mate < 0) {
    const n = -a.mate;
    head = mv.san + (n === 1 ? " allows checkmate" : " allows a forced checkmate");
    text.push(n === 1 ? foe + " can play " + rep.m.san + " and the game is over." : foe + " can force checkmate in " + n + " moves, starting with " + rep.m.san + ".");
    tip = TIPS.mate;
  } else if (b.mate != null && b.mate > 0 && (b.mate <= 5 || loss >= 10)) {
    head = mv.san + " misses checkmate";
    text.push("You had checkmate " + (b.mate === 1 ? "in one move: " + r.bestSan : "in " + b.mate + " moves, starting with " + r.bestSan) + ".");
    tip = TIPS.miss;
  } else if (o1.net <= -1 && o1.net < o2.net) {
    const w = words(o1.lost, o1.won);
    head = mv.san + " loses " + w;
    let why = "";
    if (hitPiece && repTo === to) { why = "Your " + NAME[mv.promotion || mv.piece] + " can be taken on " + to + "."; tip = TIPS.hang; }
    else if (hitPiece && guardedBy(repTo).includes(mv.from) && !c2.attackers(repTo, me).includes(to)) { why = "Your " + NAME[piece.type] + " was guarding " + repTo + ". Now it isn't."; tip = TIPS.guard; }
    else if (hitPiece && loose(c, repTo)) { why = "Your " + NAME[hitPiece] + " on " + repTo + " was already under attack, and this move doesn't save it."; tip = TIPS.ignore; }
    else if (rep.facts.some((f) => f.k === "fork")) tip = TIPS.fork;
    else tip = TIPS.miss;
    if (rep.facts[0].k === "fork") tip = TIPS.fork;
    if (why) text.push(why);
    text.push(foe + "'s best answer is " + rep.m.san + ", which " + say(rep) + "." + (o1.net < o2.net && o2.net <= -1 ? " You lose something either way here, but this costs more." : ""));
  } else if (o2.net >= 1 && o2.net > o1.net) {
    head = mv.san + " misses a chance";
    text.push("You could win " + words(o2.won, o2.lost) + " with " + r.bestSan + ".");
    tip = TIPS.miss;
  } else {
    head = mv.san + " makes your position worse";
    text.push("Nothing big is lost at once. The position goes from " + stand(b) + " to " + stand(a) + ".");
    if (stand(b) === stand(a)) text[0] = "Nothing big is lost at once, but the engine sees your position as about " + (Math.abs((b.cp ?? 0) - (a.cp ?? 0)) / 100).toFixed(1) + " pawns worse than it could be.";
    text.push(foe + "'s best answer is " + rep.m.san + ", which " + say(rep) + ".");
    const n = +fen.split(" ")[5], home = pieces(c).filter((p) => p.color === me && HOME[me][p.type]?.includes(p.square)).length;
    const rights = (f) => f.split(" ")[2].replace(me === "w" ? /[kq-]/g : /[KQ-]/g, "");
    if (piece.type === "k" && rights(fen) && !mv.isKingsideCastle() && !mv.isQueensideCastle()) { text.push("Your king can't castle any more."); tip = TIPS.castle; }
    else if (n <= 12 && "nb".includes(piece.type) && !HOME[me][piece.type].includes(mv.from) && home >= 2 && !loose(c, mv.from) && !mv.captured) { text.push("You moved the same piece again while " + home + " others still wait at home."); tip = TIPS.twice; }
    else if (n <= 12 && piece.type === "p" && mv.from[0] === "f" && rights(fen)) { text.push("The f-pawn shields your king, and your king hasn't castled yet."); tip = TIPS.fpawn; }
    else tip = bestF.m.captured || bestF.m.san.includes("+") ? TIPS.miss : TIPS.slow;
  }
  const them = o1.net <= -1 || (a.mate != null && a.mate < 0) ? technique(c2.fen(), after.lines[0].pv) : "", you = technique(fen, b.pv);
  r.tech = them || you; r.techBy = them ? "them" : "you";
  r.title = label + ": " + head;
  const bw = o2.net >= 1 && !/misses a chance/.test(head) ? " It wins " + words(o2.won, o2.lost) + "." : "";
  r.fix = "Better: " + r.bestSan + ". It " + say(bestF) + "." + (/allows (a forced )?checkmate/.test(head) && !(b.mate < 0) ? " It stops the checkmate." : bw);
  r.text = text; r.tip = tip;
  return r;
}

// The whole sentence for a move. A mating move is "It is checkmate", not "White is checkmate".
export const tells = (f, n = 2) => (f.facts[0].k === "mate" ? "It " : SIDE[f.m.color] + " ") + say(f, n) + ".";
