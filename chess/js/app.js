// Starts the page and shows the screen that the address's #name asks for.
import * as book from "./book.js";
import * as learn from "./learn.js";
import * as tech from "./techniques.js";
import { play, review } from "./play.js";
import { progress, fixer } from "./progress.js";
import { S, connect, save } from "./store.js";
import { stop } from "./voice.js";
import { esc, go, on, $ } from "./ui.js";

const view = $("#view"); let leave = null, cur = "";
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || "learn", [k, ...r] = h.split("-"), rest = r.join("-");
  leave?.(); leave = null; cur = h; stop(true);
  const root = document.createElement("div"); view.replaceChildren(root);
  const f = { learn: () => learn.home(root), o: () => learn.opening(root, rest), l: () => learn.trainer(root, rest), techniques: () => tech.home(root), t: () => tech.show(root, rest), x: () => learn.explore(root, rest), d: () => learn.drill(root, r.slice(1).join("-"), r[0] === "b" ? "b" : "w"), play: () => play(root), r: () => review(root, rest), progress: () => progress(root), f: () => fixer(root, rest) }[k];
  const out = f ? f() : learn.home(root);
  leave = typeof out === "function" ? out : null;
  const tab = { techniques: "techniques", t: "techniques", play: "play", progress: "progress", r: "progress", f: "progress" }[k] || "learn";
  document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  scrollTo(0, 0);
}
on(document.body, "[data-go]", (b) => go(b.dataset.go));
on(document.body, ".tabs a", (a, e) => { e.preventDefault(); go(a.dataset.tab); });

try {
  await Promise.all([book.load(), tech.load()]);
  addEventListener("hashchange", route);
  route();
  connect(() => { if (/^(learn|techniques|progress|)$/.test(cur) || (cur === "play" && !document.querySelector(".game"))) route(); });
  window.claude?.hot?.snapshot?.(() => { save(); return {}; });
} catch (e) {
  view.innerHTML = `<div class="wrap page"><h1>The lessons didn't load</h1><p>${esc(e.message)}</p><p><button class="btn hot" onclick="location.reload()">Try again</button></p></div>`;
}

// On its own web address (not inside another page), keep a copy for use with no connection.
if (window.top === window && location.protocol === "https:" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
