// The voice: what it says, in which order, and when it stops.
import fs from "fs";
import { $, $$, click, move, text, go, until, sleep, errors, w } from "./test-page.mjs";
const log = [], T = +process.env.RATE || 3; let q = [], cur = null;
const ss = { paused: false, get speaking() { return !!cur; }, get pending() { return q.length > 0; }, resume() {}, cancel() { if (cur || q.length) log.push("CANCEL"); const c = cur; cur = null; q = []; clearTimeout(ss.t); c?.onerror?.({}); },
  speak(u) { q.push(u); next(); } };
function next() { if (cur || !q.length) return; cur = q.shift(); const u = cur; if (u.volume !== 0) log.push("  say: " + u.text); u.onstart?.(); ss.t = setTimeout(() => { cur = null; u.onend?.(); next(); }, u.text.length * T); }
globalThis.speechSynthesis = ss; globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.volume = 1; } };
await import("../js/app.js");
const { words } = await import("../js/voice.js");
const { B } = await import("../js/book.js");
await until(() => $(".hero h1"));
const flush = (h) => { console.log("\n## " + h); console.log(log.splice(0).join("\n")); };
for (const s of ["1. e4", "1... e5", "Right: Nf3", "Nbd2", "R1e2+", "Qh4xe1", "exd5", "Bxf7+", "e8=Q#", "dxe8=N+", "O-O", "O-O-O+", "Not e3", "e3 is a known move too", "The engine would play d4 next", "About equal (+0.1).", "About equal (−0.0).", "Qxf2# is checkmate.", "Qe6+ gives check", "the open a- and b-files", "the f-pawn goes", "covers d4 and e5", "Knight first (1.Nf3)", "Black played c5", "a4"]) console.log(s.padEnd(32), "=>", words(s));
await go("l-svp3nm7lg"); flush("open a lesson"); console.log(text());
for (let i = 0; i < 12; i++) { click("[data-act=next]"); await sleep(i === 3 ? 30 : 700); } flush("next x12");
click("[data-act=prev]"); await sleep(100); await go("learn"); flush("back, then leave");
await go("l-x1otap1ep"); click("[data-mode=play]"); await sleep(400);
move("h2h3"); await sleep(400); move("e2e4"); await sleep(2500); console.log("card:", text()); move("g1f3"); await sleep(2500); move("f1c4"); await sleep(1500); console.log("card:", text()); flush("practise");
click("[data-mute]"); click("[data-act=restart]"); await sleep(50); move("e2e4"); await sleep(1500); flush("muted"); console.log("stored", w.localStorage.getItem("chess-trainer-muted"), $("[data-mute]").getAttribute("aria-label"));
click("[data-mute]"); await sleep(500); flush("unmuted"); console.log("stored", w.localStorage.getItem("chess-trainer-muted"));
await go("t-pin"); await sleep(300); click("[data-act=go]"); await sleep(200); click("[data-n='4']"); await sleep(300); move("e4e6"); await sleep(900); console.log("card:", text()); flush("technique");
await go("x-italian-game"); await sleep(50); click("[data-uci]"); await sleep(900); flush("explore");
await go("d-w-sicilian-defense"); await sleep(600); move("g1f3"); await sleep(2500); console.log("card:", text()); flush("mixed");
click("[data-act=hint]"); await sleep(100); await go("progress"); await sleep(200); flush("leave");
console.log("ERRORS", errors, "speaking", ss.speaking);
process.exit();
