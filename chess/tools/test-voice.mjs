// The voice: what it says, in which order, and when it stops. Each fake sound file holds its own sentence, so the log shows the words.
import fs from "fs";
import { $, click, move, text, go, until, sleep, errors, w } from "./test-page.mjs";
const book = new Map(JSON.parse(fs.readFileSync(new URL("./work/voice.json", import.meta.url))).map(([k, t]) => [k, t]));
const log = [], T = +process.env.RATE || 3, missing = new Set(); let offline = false, plays = 0;
const old = globalThis.fetch; globalThis.fetch = async (u) => {
  const m = /audio\/(\w+)\.mp3$/.exec(String(u)); if (!m) return old(u);
  await sleep(20); if (offline) throw new TypeError("offline");
  const t = book.get(m[1]); if (!t) missing.add(m[1]);
  return { ok: !!t, status: t ? 200 : 404, arrayBuffer: async () => new TextEncoder().encode("[" + t + "]").buffer };
};
const urls = new Map(), make = URL.createObjectURL; URL.createObjectURL = (b) => { const k = make(b); urls.set(k, b); return k; };
process.on("exit", () => errors.length && console.log("ERRORS", errors));
globalThis.Audio = class { src = ""; on = false;
  pause() { if (this.on && !this.src.startsWith("data:")) log.push("  (cut)"); this.on = false; clearTimeout(this.t); }
  async play() { plays++; clearTimeout(this.t); this.on = true; const s = this.src; if (s.startsWith("data:")) { this.on = false; return; }
    const t = await urls.get(s).text(); log.push("  " + t); this.t = setTimeout(() => { this.on = false; this.onended?.(); }, t.length * T); } };
globalThis.speechSynthesis = { speaking: false, pending: false, cancel() {}, speak(u) { log.push("  DEVICE VOICE: " + u.text); setTimeout(() => u.onend?.(), 50); } };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
await import("../js/app.js");
await until(() => $(".hero h1"));
const all = [], flush = (h) => { console.log("\n## " + h); console.log(log.join("\n") || "  (silent)"); all.push(...log.splice(0)); };
await go("l-svp3nm7lg"); await sleep(200); flush("open a lesson");
for (let i = 0; i < 14 && $("[data-act=next]"); i++) { click("[data-act=next]"); await sleep(i === 3 ? 30 : 700); } flush("next x14"); console.log("card:", text());
click("[data-act=prev]"); await sleep(60); await go("learn"); await sleep(300); flush("back, then leave");
await go("l-x1otap1ep"); click("[data-mode=play]"); await sleep(300); flush("practise starts");
move("h2h3"); await sleep(400); flush("wrong move"); move("e2e4"); await sleep(2500); flush("right move and the answer"); console.log("card:", text());
click("[data-act=hint]"); await sleep(300); flush("first hint"); click("[data-act=hint]"); await sleep(600); flush("second hint");
click("[data-mute]"); click("[data-act=restart]"); await sleep(50); move("e2e4"); await sleep(1500); flush("muted"); console.log("stored", w.localStorage.getItem("chess-trainer-muted"), $("[data-mute]").getAttribute("aria-label"));
click("[data-mute]"); await sleep(500); flush("unmuted"); console.log("stored", w.localStorage.getItem("chess-trainer-muted"));
await go("t-pin"); await sleep(300); flush("technique opens"); click("[data-act=step]"); await sleep(600); flush("see it on the board"); click("[data-act=go]"); await sleep(200); click("[data-n='4']"); await sleep(300); flush("position 4"); move("e4e6"); await sleep(900); flush("technique move"); console.log("card:", text());
await go("x-italian-game"); await sleep(50); click("[data-uci]"); await sleep(900); flush("explore");
await go("d-w-sicilian-defense"); await sleep(900); flush("mixed starts"); move("g1f3"); await sleep(2500); flush("mixed"); console.log("card:", text());
offline = true; await go("l-1"); const ids = JSON.parse(fs.readFileSync("../data/lines.json")); await go("l-" + ids[900][0]); await sleep(200); for (let i = 0; i < 9 && $("[data-act=next]"); i++) { click("[data-act=next]"); await sleep(250); } flush("no connection");
await go("progress");
const bad = all.filter((x) => /Named here|Right:|Your move|The engine|About equal|Try again|moves\./.test(x));
console.log("\nERRORS", errors, "MISSING", missing.size, "LABELS SPOKEN", bad);
process.exit(errors.length || missing.size || bad.length ? 1 : 0);
