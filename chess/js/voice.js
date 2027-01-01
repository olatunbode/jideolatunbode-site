// Plays the recorded voice for a move. One sound file per sentence, named by clip() in spoken.js.
// Phones only let a page play sound after a tap. One audio element is used for everything, and the first tap opens it.
// If the recordings can't be reached (no connection, not heard before), the device's own voice reads instead.
import { clip } from "./spoken.js";

const KEY = "chess-trainer-muted", SILENT = "data:audio/mpeg;base64," + "//MUxAAAAANIAAAAAExBTUUzLjEwMAAA".repeat(7);
const ss = globalThis.speechSynthesis, player = new Audio();
let muted = false, open = false, turn = 0, queue = [], playing = false, last = null, url = "";
try { muted = localStorage.getItem(KEY) === "1"; } catch {}

// ---- the sound files
const have = new Map(), coming = new Map(), packs = new Map(); // sentence name: its bytes ("" if there is no recording)
const packed = !!document.querySelector('meta[name="voice-packs"]'); // some copies carry the sounds in larger files
let list = null;
async function bytes(path) {
  const a = await fetch(path);
  if (a.status === 404) return "";
  if (!a.ok) throw new Error("no sound");
  return a.arrayBuffer();
}
async function find(k) {
  if (!packed) return bytes("audio/" + k + ".mp3");
  list ??= fetch("audio/packs.json").then((a) => a.json()).catch((e) => { list = null; throw e; });
  const at = (await list)[k]; if (!at) return "";
  if (!packs.has(at[0])) { const p = bytes("audio/" + at[0]); packs.set(at[0], p); p.catch(() => packs.delete(at[0])); }
  return (await packs.get(at[0])).slice(at[1], at[1] + at[2]);
}
function load(t) {
  const k = clip(t);
  if (have.has(k)) return have.get(k);
  if (!coming.has(k)) coming.set(k, find(k).then((b) => { have.set(k, b); coming.delete(k); return b; }, (e) => { coming.delete(k); throw e; }));
  return coming.get(k);
}
// Fetch these sentences now, so that they play at once later.
export function ready(sentences) { if (!muted) for (const t of sentences) Promise.resolve(load(t)).catch(() => {}); }

// ---- speaking
const root = document.documentElement, lit = (on) => root.classList.toggle("speaking", on); // colours the button while the recorded voice talks
export function stop(forget) {
  turn++; queue = []; playing = false; if (forget) last = null;
  lit(false); player.pause(); if (ss?.speaking || ss?.pending) ss.cancel();
}
// Say these sentences. after: when the current ones are finished, instead of cutting them off.
export function say(sentences, after = false) {
  if (!after) stop();
  last = sentences;
  if (muted || document.hidden) return;
  queue.push(sentences); if (!playing) next();
}
function next() {
  const s = queue.shift(); playing = !!s; if (!s) return;
  const t = turn, parts = s.map(load);
  // Already here: start inside the tap itself. Phones are strict about that.
  if (parts.every((p) => !p?.then)) return start(parts, s, t);
  Promise.all(parts).then((b) => { if (t === turn) start(b, s, t); }, () => { if (t === turn) device(s, t); });
}
const done = (t) => { if (t === turn) { lit(false); next(); } };
function start(parts, s, t) {
  const b = parts.filter(Boolean); if (!b.length) return done(t);
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(new Blob(b, { type: "audio/mpeg" })); // the sentences joined into one sound
  player.onended = () => done(t);
  player.onerror = () => { if (t === turn) device(s, t); };
  player.src = url;
  player.play()?.then(() => { open = true; if (t === turn) lit(true); }, (e) => { if (e?.name === "NotAllowedError" && t === turn) { open = false; playing = false; queue = []; } });
}
function device(s, t) {
  if (!ss || typeof SpeechSynthesisUtterance !== "function") return done(t);
  const u = new SpeechSynthesisUtterance(s.join(" ")); u.lang = "en-US"; device.u = u; // kept, or some browsers drop it
  u.onend = u.onerror = () => done(t);
  ss.speak(u);
}

// ---- the mute button, under the board on every lesson
const WAVES = '<path d="M16 9a4.200 4.200 0 0 1 0 6M18.700 6.300a8 8 0 0 1 0 11.400"/>', CROSS = '<path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>';
const face = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${muted ? CROSS : WAVES}</svg>`;
export const muteButton = () => `<button class="mute" data-mute aria-label="${muted ? "Turn the voice on" : "Mute the voice"}" title="${muted ? "Turn the voice on" : "Mute"}">${face()}</button>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-mute]");
  if (!b) return unlock();
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch {}
  b.outerHTML = muteButton();
  const again = last; stop(); if (!muted) { unlock(); if (again) say(again); }
  document.querySelector("[data-mute]")?.focus({ preventScroll: true });
}, true);
document.addEventListener("keydown", unlock, true);
function unlock() {
  if (open || muted || playing) return;
  player.onended = player.onerror = null; player.src = SILENT; player.play()?.then(() => { open = true; }, () => {});
}
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
addEventListener("pagehide", () => stop());
