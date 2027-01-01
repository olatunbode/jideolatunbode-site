// Reads a lesson's text aloud with the device's own voice. No service, no download.
// Phones only let a page speak after a tap, so every tap first tries to unlock the voice until it has been heard once.
const ss = globalThis.speechSynthesis, KEY = "chess-trainer-muted";
const LANGS = ["en-GB", "en-US", "en-AU", "en-IE", "en-IN", "en-ZA", "en-NZ"];
export const canSpeak = !!ss && typeof SpeechSynthesisUtterance === "function";
let muted = false, heard = false, gap = null, wait = [], live = new Set(), watch = null;
try { muted = localStorage.getItem(KEY) === "1"; } catch {}

// ---- chess notation into words
const NAME = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight" };
const end = (s) => (s === "#" ? ", checkmate" : s === "+" ? ", check" : "");
const sq = (s) => s.toUpperCase();
export function words(t) {
  return t
    .replace(/\s*\([+\-−]?(?:\d+\.\d|M)\)/g, "")                      // engine scores
    .replace(/(^|[\s(])\d+\.(?:\.\.)?\s*(?=[KQRBNOa-h])/g, "$1")           // move numbers
    .replace(/([+#])(?= (?:gives check|is checkmate))/g, "")
    .replace(/\bO-O-O\b([+#]?)/g, (_, e) => "castles queenside" + end(e))
    .replace(/\bO-O\b([+#]?)/g, (_, e) => "castles kingside" + end(e))
    .replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])\b([+#]?)/g, (_, p, from, x, to, e) =>
      NAME[p] + (from ? " from " + (from.length > 1 ? sq(from) : /\d/.test(from) ? "rank " + from : "the " + sq(from) + " file") : "") + (x ? " takes " : " to ") + sq(to) + end(e))
    .replace(/\b([a-h])x([a-h][1-8])(?:=([QRBN]))?([+#]?)/g, (_, f, to, p, e) => sq(f) + " pawn takes " + sq(to) + (p ? " and becomes a " + NAME[p] : "") + end(e))
    .replace(/\b([a-h][1-8])=([QRBN])([+#]?)/g, (_, to, p, e) => "pawn to " + sq(to) + " and becomes a " + NAME[p] + end(e))
    .replace(/(^|Right: |played |plays |play |Play |answers |prefers |Not |The move is |isn't |leads to )([a-h][1-8])\b([+#]?)/g, (_, a, to, e) => a + "pawn to " + sq(to) + end(e))
    .replace(/\b([a-h][1-8])\b/g, (_, s) => sq(s))
    .replace(/\b([a-h])-(?=(?:pawn|file)s?\b)/g, (_, f) => sq(f) + " ").replace(/\b([a-h])- and /g, (_, f) => sq(f) + " and ")
    .replace(/["“”]/g, "").replace(/\s+/g, " ").trim();
}

// ---- speaking
export function stop() {
  clearTimeout(gap); clearTimeout(watch); gap = null; wait = []; live.clear();
  if (canSpeak && (ss.speaking || ss.pending)) { ss.cancel(); return true; }
  return false;
}
function speak(text, again = 0) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANGS.includes(navigator.language) ? navigator.language : "en-GB";
  live.add(u); // keeps it alive until it ends: some browsers drop it otherwise
  u.onstart = () => { heard = true; clearTimeout(watch); };
  u.onend = u.onerror = () => live.delete(u);
  ss.resume(); ss.speak(u);
  // A phone's queue can get stuck after a call or a break. If nothing starts, clear it and try once more.
  if (heard && !again && live.size === 1) { clearTimeout(watch); watch = setTimeout(() => { if (live.has(u) && !ss.speaking) { ss.cancel(); live.clear(); speak(text, 1); } }, 2500); }
}
// Say these sentences. after: when the current ones are finished, instead of cutting them off.
export function say(parts, after = false) {
  if (!canSpeak) return;
  const cut = after ? false : stop();
  if (muted) return;
  const list = parts.map(words).filter(Boolean).map((t) => (/[.!?]$/.test(t) ? t : t + ".")).map((t) => t[0].toUpperCase() + t.slice(1));
  if (gap || cut) { // a short pause: right after a stop, phones can lose the next sentence
    wait.push(...list);
    if (!gap) gap = setTimeout(() => { const w = wait; gap = null; wait = []; w.forEach((t) => speak(t)); }, 90);
  } else list.forEach((t) => speak(t));
}
// Read the text on a card: its heading and paragraphs, without lists, buttons and anything marked data-quiet.
export const read = (card, after) => say([...card.children].filter((e) => /^(H2|P)$/.test(e.tagName) && !e.matches("[data-quiet],.tech,.pv")).map((e) => e.textContent), after);

// ---- the mute button, under the board on every lesson
const WAVES = '<path d="M16 9a4.200 4.200 0 0 1 0 6M18.700 6.300a8 8 0 0 1 0 11.400"/>', CROSS = '<path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>';
const face = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${muted ? CROSS : WAVES}</svg>`;
export const muteButton = () => (canSpeak ? `<button class="mute" data-mute aria-label="${muted ? "Turn the voice on" : "Mute the voice"}" title="${muted ? "Turn the voice on" : "Mute"}">${face()}</button>` : "");
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-mute]");
  if (b) {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch {}
    b.outerHTML = muteButton();
    if (muted) stop(); else { const c = document.querySelector("#cd"); if (c) read(c); }
    document.querySelector("[data-mute]")?.focus({ preventScroll: true });
    return;
  }
  unlock();
}, true);
document.addEventListener("keydown", unlock, true);
function unlock() {
  if (!canSpeak || muted || heard || ss.speaking) return;
  const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.onstart = () => { heard = true; };
  ss.speak(u);
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); heard = false; } });
addEventListener("pagehide", stop);
