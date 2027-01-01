// What the voice says for a move: the move itself, then why. Used by the page and by the script that records the clips.
import { NAME, tells } from "./explain.js";

const cap = (s) => s[0].toUpperCase() + s.slice(1), sq = (s) => s.toUpperCase();
// Chess squares and brackets as they should be read.
export const clean = (t) => t.replace(/\s*\(([^)]*)\)(?=\s*(,|and\b|\.|$))/g, (_, x, next) => ", " + x + (next === "and" ? "," : "")).replace(/\b([a-h][1-8])\b/g, (_, s) => sq(s)).replace(/\s+/g, " ").trim();

export function moveName(m) {
  if (/^O-O-O/.test(m.san)) return ["Castles queenside."];
  if (/^O-O/.test(m.san)) return ["Castles kingside."];
  const who = m.piece === "p" && m.captured ? sq(m.from[0]) + " pawn" : cap(NAME[m.piece]);
  return [who + (m.captured ? " takes " : " to ") + sq(m.to) + ".", ...(m.promotion ? ["It becomes a " + NAME[m.promotion] + "."] : [])];
}
// n: how many facts to say. joke: the short line shown after them.
export const moveTalk = (f, n, joke = "") => [...moveName(f.m), clean(tells(f, n)), ...(joke.trim() ? [clean(joke.trim())] : [])];

// Each sentence has one sound file, named after the sentence.
export function clip(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
