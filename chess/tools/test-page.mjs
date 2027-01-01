// Runs the real page code in a simulated page, with the real engine.
import { createRequire } from "module";
import fs from "fs";
import { Worker as NW } from "worker_threads";
const rq = createRequire(import.meta.url);
const { JSDOM } = rq("jsdom");
const SITE = "../";
export const errors = [];
const html = fs.readFileSync(SITE + "index.html", "utf8").replace(/<script[\s\S]*<\/script>/, "").replace(/<link[^>]*>/g, "");
const dom = new JSDOM(html, { url: "https://x.test/index.html" + (process.env.HASH || ""), pretendToBeVisual: true });
export const w = dom.window;
if (process.env.STORE) w.localStorage.setItem("chess-trainer-v1", fs.readFileSync(process.env.STORE, "utf8"));
const blobs = new Map();
let n = 0;
for (const k of ["document", "location", "localStorage", "HashChangeEvent", "Event", "MouseEvent", "KeyboardEvent", "HTMLElement", "Node"]) Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
globalThis.window = w;
globalThis.addEventListener = w.addEventListener.bind(w);
globalThis.removeEventListener = w.removeEventListener.bind(w);
globalThis.dispatchEvent = w.dispatchEvent.bind(w);
globalThis.scrollTo = () => {};
w.Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800 });
w.Element.prototype.setPointerCapture = () => {};
globalThis.fetch = async (u) => {
  const p = SITE + u;
  if (!fs.existsSync(p)) return new Response("", { status: 404 });
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": "application/octet-stream" } });
};
URL.createObjectURL = (b) => { const k = "blob:" + n++; blobs.set(k, b); return k; };
URL.revokeObjectURL = () => {};
globalThis.Audio = class { pause() {} async play() {} }; // silent; test-voice.mjs puts a talking one here
const PRE = `const { parentPort: P } = require("worker_threads");
const vm = require("vm");
globalThis.self = globalThis;
globalThis.WorkerGlobalScope = function () {};
globalThis.location = { href: "blob:x", hash: "", origin: "null", pathname: "x" };
globalThis.postMessage = (m) => P.postMessage(m);
P.on("message", (d) => globalThis.onmessage && globalThis.onmessage({ data: d }));
globalThis.onmessage = undefined;
globalThis.process = undefined;
globalThis.require = undefined;
vm.runInThisContext(CODE);`;
globalThis.Worker = class {
  constructor(u) {
    this.q = [];
    blobs.get(u).text().then((code) => {
      this.w = new NW(PRE.replace("CODE", () => JSON.stringify(code)), { eval: true });
      this.w.on("message", (d) => this.onmessage?.({ data: d }));
      this.w.on("error", (e) => { errors.push("worker " + e.message); this.onerror?.(e); });
      for (const m of this.q) this.w.postMessage(m);
      this.q = null;
    });
  }
  postMessage(m) { if (this.q) this.q.push(m); else this.w.postMessage(m); }
  terminate() { this.w?.terminate(); }
};
process.on("uncaughtException", (e) => errors.push(e.stack));
process.on("unhandledRejection", (e) => errors.push("rejection " + (e?.stack || e)));
w.addEventListener("error", (e) => errors.push(e.error?.stack || e.message));

export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const text = () => $("#cd")?.textContent.replace(/\s+/g, " ").trim();
export async function until(f, ms = 15000, what = "") {
  const t = Date.now();
  while (Date.now() - t < ms) { if (f()) return true; await sleep(30); }
  throw new Error("timeout " + (what || f.toString().slice(0, 120)) + "\nCARD: " + text() + "\nERR " + errors.join("\n"));
}
export const click = (s) => {
  const e = typeof s === "string" ? $(s) : s;
  if (!e) throw new Error("no element " + s + " CARD " + text());
  if (e.disabled) throw new Error("disabled " + s);
  e.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
};
export const side = () => ($(".co b.r").textContent === "8" ? "w" : "b");
const pt = (s) => {
  let x = s.charCodeAt(0) - 97, y = 8 - s[1];
  if (side() === "b") { x = 7 - x; y = 7 - y; }
  return { clientX: x * 100 + 50, clientY: y * 100 + 50 };
};
const ev = (t, s) => $(".board").dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, ...pt(s) }));
export const tap = (s) => { ev("pointerdown", s); ev("pointerup", s); };
export const move = (u) => { tap(u.slice(0, 2)); tap(u.slice(2, 4)); };
export const drag = (a, b) => { ev("pointerdown", a); ev("pointermove", b); ev("pointerup", b); };
export const go = async (h) => { w.location.hash = "#" + h; await sleep(60); };
