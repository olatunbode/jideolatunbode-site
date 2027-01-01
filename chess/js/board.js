// The chess board: drawing, sliding pieces, tap, drag and keyboard input, arrows and the promotion picker.
import { NAME, SIDE } from "./explain.js";
const FILES = "abcdefgh";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

export function parse(fen) {
  const out = {};
  fen.split(" ")[0].split("/").forEach((row, y) => {
    let x = 0;
    for (const ch of row) {
      if (ch > "0" && ch < "9") { x += +ch; continue; }
      out[FILES[x] + (8 - y)] = (ch < "a" ? "w" : "b") + ch.toUpperCase(); x++;
    }
  });
  return out;
}
const xy = (sq, side) => {
  const x = FILES.indexOf(sq[0]), y = 8 - +sq[1];
  return side === "b" ? [7 - x, 7 - y] : [x, y];
};

// A small board with no input, as HTML.
export function mini(fen, side = "w", label = "") {
  const p = parse(fen);
  return `<div class="mini" role="img" aria-label="${esc(label || "Board position")}">` + Object.entries(p).map(([s, t]) => {
    const [x, y] = xy(s, side);
    return `<i class="${t}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`;
  }).join("") + "</div>";
}

export class Board {
  // on.move(from, to, promotion) is called when the person plays a legal move.
  constructor(el, on = {}) {
    this.el = el; this.on = on; this.side = "w"; this.map = {}; this.legal = {}; this.sel = null; this.cur = null;
    el.className = "board"; el.tabIndex = 0;
    el.setAttribute("role", "application");
    el.setAttribute("aria-label", "Chess board. Arrow keys move between squares, Enter picks up and puts down a piece.");
    el.innerHTML = `<div class="co"></div><div class="mk"></div><div class="ps"></div><svg class="ar" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="say" aria-live="polite"></div>`;
    [this.co, this.mk, this.ps, this.ar, this.live] = el.children;
    el.addEventListener("pointerdown", (e) => this.down(e));
    el.addEventListener("pointermove", (e) => this.moveTo(e));
    el.addEventListener("pointerup", (e) => this.up(e));
    el.addEventListener("pointercancel", () => this.endDrag(true));
    el.addEventListener("keydown", (e) => this.key(e));
    this.coords();
  }

  coords() {
    const f = this.side === "w" ? [...FILES] : [...FILES].reverse();
    this.co.innerHTML = f.map((c, i) => `<b class="${i % 2 ? "l" : "d"}" style="left:${i * 12.5}%;top:87.5%">${c}</b>`).join("") +
      f.map((_, i) => `<b class="r ${i % 2 ? "d" : "l"}" style="left:0;top:${i * 12.5}%">${this.side === "w" ? 8 - i : i + 1}</b>`).join("");
  }

  // o: { side, last:[from,to], check:sq, legal:{from:{to:[promotions]}}, arrows:[[from,to,kind]], glow:[sq] }
  set(fen, o = {}) {
    this.closePick();
    if (o.side && o.side !== this.side) { this.side = o.side; this.coords(); for (const s in this.map) this.place(this.map[s].el, s); }
    const want = parse(fen), old = this.map, next = {}, left = [];
    for (const s in old) if (want[s] === old[s].t) next[s] = old[s]; else left.push([s, old[s]]);
    for (const s in want) {
      if (next[s]) continue;
      const near = left.filter((l) => l[1].t === want[s]).sort((a, b) => dist(a[0], s) - dist(b[0], s))[0];
      if (near) { left.splice(left.indexOf(near), 1); next[s] = near[1]; this.place(near[1].el, s); }
      else { const el = document.createElement("i"); el.className = want[s]; this.place(el, s); this.ps.append(el); next[s] = { t: want[s], el }; }
    }
    for (const l of left) l[1].el.remove();
    this.map = next; this.legal = o.legal || {}; this.last = o.last; this.check = o.check; this.glow = o.glow || [];
    if (!this.legal[this.sel]) this.sel = null;
    this.arrows(o.arrows || []); this.marks();
  }

  place(el, s) { const [x, y] = xy(s, this.side); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; }

  marks() {
    const h = [], put = (s, c) => { const [x, y] = xy(s, this.side); h.push(`<u class="${c}" style="left:${x * 12.5}%;top:${y * 12.5}%"></u>`); };
    for (const s of this.last || []) put(s, "last");
    for (const s of this.glow) put(s, "glow");
    if (this.check) put(this.check, "chk");
    if (this.sel) { put(this.sel, "sel"); for (const t in this.legal[this.sel] || {}) put(t, this.map[t] ? "cap" : "dot"); }
    if (this.cur && this.keys) put(this.cur, "cur");
    this.mk.innerHTML = h.join("");
  }

  arrows(list) {
    this.ar.innerHTML = list.map(([a, b, k = "good"]) => {
      const [x1, y1] = xy(a, this.side).map((v) => v + 0.5), [x2, y2] = xy(b, this.side).map((v) => v + 0.5);
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      const ex = x2 - ux * 0.42, ey = y2 - uy * 0.42;
      return `<g class="a-${k}"><path d="M${x1 + ux * 0.2} ${y1 + uy * 0.2}L${ex} ${ey}"/><polygon points="${x2 - ux * 0.05},${y2 - uy * 0.05} ${ex - uy * 0.24},${ey + ux * 0.24} ${ex + uy * 0.24},${ey - ux * 0.24}"/></g>`;
    }).join("");
  }

  at(e) {
    const r = this.el.getBoundingClientRect();
    let x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    if (x < 0 || y < 0 || x > 7 || y > 7) return null;
    if (this.side === "b") { x = 7 - x; y = 7 - y; }
    return FILES[x] + (8 - y);
  }

  down(e) {
    if (e.button || e.target.closest(".pick")) return;
    this.keys = false;
    const s = this.at(e); if (!s) return;
    if (this.pickEl) return this.closePick();
    if (this.sel && this.legal[this.sel]?.[s]) { e.preventDefault(); return this.go(this.sel, s); }
    if (this.legal[s]) {
      e.preventDefault();
      this.drag = { s, was: this.sel === s, x: e.clientX, y: e.clientY, on: false };
      this.sel = s; this.marks();
      try { this.el.setPointerCapture(e.pointerId); } catch {}
    } else { this.sel = null; this.marks(); }
  }

  moveTo(e) {
    const d = this.drag; if (!d) return;
    if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    const p = this.map[d.s]?.el; if (!p) return;
    d.on = true; p.classList.add("drag");
    const r = this.el.getBoundingClientRect(), q = r.width / 8;
    p.style.transform = `translate(${e.clientX - r.left - q / 2}px,${e.clientY - r.top - q / 2}px) scale(1.25)`;
  }

  up(e) {
    const d = this.drag; if (!d) return;
    const t = this.at(e); this.endDrag(false);
    if (d.on) { if (t && this.legal[d.s]?.[t]) this.go(d.s, t); else this.place(this.map[d.s].el, d.s); }
    else if (d.was) { this.sel = null; this.marks(); }
  }

  endDrag(back) {
    const d = this.drag; this.drag = null; if (!d) return;
    const p = this.map[d.s]?.el; p?.classList.remove("drag");
    if (back && p) this.place(p, d.s);
  }

  go(from, to) {
    const promo = this.legal[from][to];
    if (promo.length > 1) return this.pick(from, to, promo);
    this.sel = null; this.on.move?.(from, to, promo[0]);
  }

  pick(from, to, promo) {
    const [x, y] = xy(to, this.side), c = this.map[from].t[0], el = document.createElement("div");
    el.className = "pick"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Turn the pawn into");
    el.style.left = Math.min(x, 4) * 12.5 + "%"; el.style[y < 4 ? "top" : "bottom"] = (y < 4 ? y : 7 - y) * 12.5 + "%";
    el.innerHTML = ["q", "r", "b", "n"].filter((p) => promo.includes(p)).map((p) => `<button data-p="${p}" aria-label="${NAME[p]}"><i class="${c + p.toUpperCase()}"></i></button>`).join("");
    el.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; this.closePick(); this.sel = null; this.on.move?.(from, to, b.dataset.p); };
    this.el.append(el); this.pickEl = el;
    this.place(this.map[from].el, from);
    el.firstChild.focus({ preventScroll: true });
  }
  closePick() { this.pickEl?.remove(); this.pickEl = null; }

  key(e) {
    if (e.target.closest(".pick")) { if (e.key === "Escape") { this.closePick(); this.el.focus(); } return; }
    const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (d) {
      e.preventDefault(); e.stopPropagation(); this.keys = true;
      const f = this.side === "w" ? 1 : -1, c = this.cur || (this.side === "w" ? "e2" : "e7");
      const x = Math.max(0, Math.min(7, FILES.indexOf(c[0]) + d[0] * f)), y = Math.max(1, Math.min(8, +c[1] + d[1] * f));
      this.cur = FILES[x] + y; this.marks();
      const p = this.map[this.cur]?.t;
      this.live.textContent = this.cur + (p ? ", " + SIDE[p[0]] + " " + NAME[p[1].toLowerCase()] : "");
    } else if ((e.key === "Enter" || e.key === " ") && this.cur) {
      e.preventDefault(); this.keys = true;
      if (this.sel && this.legal[this.sel]?.[this.cur]) this.go(this.sel, this.cur);
      else { this.sel = this.legal[this.cur] && this.sel !== this.cur ? this.cur : null; this.marks(); }
    } else if (e.key === "Escape") { this.sel = null; this.marks(); }
  }

  // Bring the whole board back into view, for example after reading a long note below it.
  show() { if (this.el.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  announce(t) { this.live.textContent = t; }
}
const dist = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(a[1] - b[1]);

// chess.js position -> what the board needs to know about legal moves
export function legal(c) {
  const out = {};
  for (const m of c.moves({ verbose: true })) ((out[m.from] ??= {})[m.to] ??= []).push(m.promotion);
  return out;
}
export const checked = (c) => (c.inCheck() ? c.findPiece({ type: "k", color: c.turn() })[0] : null);
