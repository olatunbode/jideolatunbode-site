// Small helpers shared by the screens.
import { Chess } from "./chess.js";
import { Engine } from "./engine.js";
import { toMove } from "./explain.js";
import { S } from "./store.js";

export const engine = new Engine();
export const ctx = { start: null };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const go = (h) => { if (location.hash === "#" + h) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; };
export const $ = (s, r = document) => r.querySelector(s);
export const on = (root, sel, f) => root.addEventListener("click", (e) => { const b = e.target.closest(sel); if (b && root.contains(b) && !b.disabled) f(b, e); });
export const fromMoves = (ucis) => { const c = new Chess(); for (const u of ucis) c.move(toMove(u)); return c; };
export const fromSans = (sans) => { const c = new Chess(); for (const s of sans) c.move(s); return c; };
export const ucis = (c) => c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
export const num = (i, san) => (i % 2 ? (i === 1 ? "" : "") : i / 2 + 1 + ". ") + san;
export const notation = (sans) => sans.map((s, i) => (i % 2 ? s : i / 2 + 1 + "." + s)).join(" ");

export function verdict(cp) {
  const a = Math.abs(cp), who = cp > 0 ? "White" : "Black";
  if (a >= 9000) return who + " has a forced mate";
  return a < 35 ? "About equal" : who + (a < 80 ? " is a little better" : a < 180 ? " is better" : a < 350 ? " is much better" : " is winning");
}
export const pawns = (cp) => (Math.abs(cp) >= 9000 ? (cp > 0 ? "+M" : "-M") : (cp >= 5 ? "+" : cp <= -5 ? "−" : "") + (Math.abs(cp) / 100).toFixed(1));

// The strip of moves under a board. marks: {ply: grade}
export function strip(sans, at, marks = {}) {
  return sans.map((s, i) => `<button data-ply="${i + 1}" class="mv${i + 1 === at ? " now" : ""}"${i + 1 === at ? ' aria-current="true"' : ""}>${i % 2 ? "" : `<span>${i / 2 + 1}.</span>`}${esc(s)}${marks[i + 1] ? `<em class="g-${marks[i + 1]}"></em>` : ""}</button>`).join("");
}
export function keepInView(box) {
  const n = box?.querySelector(".now"); if (!n) { if (box) box.scrollLeft = 0; return; }
  box.scrollLeft = n.offsetLeft - box.clientWidth / 2 + n.offsetWidth / 2;
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const setting = (k, d) => S.set[k] ?? d;
export const icon = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  tick: '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
