// Keeps a copy of the trainer on the device, so it also opens with no connection.
// Page files: newest from the network first, the copy if that fails or is slow. Engine: the copy first, it is large and never changes.
const CACHE = "chess-trainer-3", VOICE = "chess-voice-1";
const FILES = ["./", "css/app.css", "css/pieces.css", "js/app.js", "js/board.js", "js/book.js", "js/chess.js", "js/engine.js", "js/explain.js", "js/learn.js", "js/levels.js", "js/play.js", "js/progress.js", "js/store.js", "js/techniques.js", "js/ui.js", "js/spoken.js", "js/voice.js", "js/wit.js", "data/lines.json", "data/nodes.json", "data/openings.json", "data/techniques.json", "engine/stockfish-19-lite-single.js", "engine/stockfish-19-lite-single.wasm", "manifest.webmanifest", "icons/icon-180.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("chess-trainer-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/audio/")) return e.respondWith(copyFirst(e.request, VOICE)); // a sentence heard once also plays with no connection
  e.respondWith(u.pathname.includes("/engine/") ? copyFirst(e.request) : newestFirst(e.request));
});
const copy = (r) => caches.match(r, { ignoreSearch: true });
async function fetchAndKeep(r, where = CACHE) {
  const a = await fetch(r, { cache: "no-cache" }); // ask the site each time, so an update never arrives half old and half new
  if (a.ok) { const b = a.clone(); caches.open(where).then((c) => c.put(r, b)).catch(() => {}); }
  return a;
}
async function copyFirst(r, where) { return (await copy(r)) || fetchAndKeep(r, where); }
async function newestFirst(r) {
  const net = fetchAndKeep(r), slow = new Promise((ok) => setTimeout(ok, 4000));
  net.catch(() => {});
  try { const a = await Promise.race([net, slow]); if (a) return a; } catch {}
  return (await copy(r)) || net;
}
