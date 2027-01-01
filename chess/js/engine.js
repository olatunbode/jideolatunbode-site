// Talks to Stockfish (a separate program in engine/) through a worker, in the UCI text protocol.
// One search runs at a time; the others wait their turn.
const JS = "engine/stockfish-19-lite-single.js";
const WASM = "engine/stockfish-19-lite-single.wasm";

async function bytes(url, onPart) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " answered " + r.status);
  if (!r.body) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); n += value.length; onPart?.(n);
  }
  return new Blob(parts).arrayBuffer();
}

export class Engine {
  constructor() {
    this.state = "idle"; // idle, loading, ready, failed
    this.error = "";
    this.tail = Promise.resolve();
    this.listeners = new Set();
    this.opts = {};
    this.job = null;
  }

  say(extra) { for (const f of this.listeners) f(this.state, extra); }

  load() {
    if (this.loading) return this.loading;
    this.state = "loading"; this.say(0);
    this.loading = this.boot().then(() => { this.state = "ready"; this.say(); }, (e) => {
      this.state = "failed"; this.error = String(e?.message || e); this.loading = null; this.say(); throw e;
    });
    this.loading.catch(() => {});
    return this.loading;
  }

  async boot() {
    if (!this.files) {
      const code = await bytes(JS);
      const wasm = await bytes(WASM, (n) => this.say(Math.min(1, n / 1845971)));
      this.files = { code: new TextDecoder().decode(code), wasm };
    }
    // The engine's own code runs unchanged; this only hands it the file the page has already fetched.
    const src = "self.onmessage=function(e){var b=e.data;self.fetch=function(){return Promise.resolve(new Response(b,{headers:{'Content-Type':'application/wasm'}}))};self.onmessage=null;\n" + this.files.code + "\n};";
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    const w = new Worker(url);
    this.worker = w; this.opts = {};
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error("the engine did not start")), 30000);
      w.onerror = (e) => { clearTimeout(t); no(new Error(e.message || "the engine could not run")); };
      w.onmessage = (e) => {
        if (typeof e.data === "string" && e.data.startsWith("uciok")) { clearTimeout(t); ok(); }
      };
      w.postMessage(this.files.wasm.slice(0));
      w.postMessage("uci");
    });
    URL.revokeObjectURL(url);
    w.onmessage = (e) => this.line(e.data);
    w.onerror = () => this.crash("the engine stopped");
    this.set("Hash", 32);
  }

  set(name, value) {
    if (this.opts[name] === value) return;
    this.opts[name] = value;
    this.worker.postMessage("setoption name " + name + " value " + value);
  }

  crash(why) {
    const j = this.job; this.job = null;
    this.worker?.terminate(); this.worker = null; this.loading = null; this.state = "idle";
    if (j) { clearTimeout(j.timer); j.no(new Error(why)); }
  }

  line(t) {
    const j = this.job;
    if (!j || typeof t !== "string") return;
    const m = t.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) (lowerbound |upperbound )?.*? pv (.+)/);
    if (m && !m[5]) {
      j.lines[m[2] - 1] = { depth: +m[1], cp: m[3] === "cp" ? +m[4] : null, mate: m[3] === "mate" ? +m[4] : null, pv: m[6].trim().split(" ") };
      if (j.wantStop && +m[1] >= j.minDepth) this.worker.postMessage("stop");
      return;
    }
    const b = t.match(/^bestmove (\S+)/);
    if (b) {
      this.job = null; clearTimeout(j.timer);
      const lines = j.lines.filter(Boolean);
      j.ok({ best: b[1] === "(none)" ? null : b[1], lines, depth: lines[0]?.depth || 0 });
    }
  }

  // o: { fen, moves, ms, depth, multipv, elo, minDepth }. Scores are from the side to move.
  search(o) {
    const h = { stopped: false, dropped: false };
    h.stop = () => {
      h.stopped = true;
      const j = this.job;
      if (j && j.h === h) {
        j.wantStop = true;
        if ((j.lines[0]?.depth || 0) >= j.minDepth) this.worker?.postMessage("stop");
      }
    };
    h.drop = () => { h.dropped = true; if (this.job?.h === h) this.job.minDepth = 0; h.stop(); };
    const run = async () => {
      if (h.dropped) return null;
      await this.load();
      if (h.dropped) return null;
      return new Promise((ok, no) => {
        const ms = h.stopped ? Math.min(o.ms || 300, 300) : o.ms;
        this.set("MultiPV", o.multipv || 1);
        this.set("UCI_LimitStrength", !!o.elo);
        if (o.elo) this.set("UCI_Elo", o.elo);
        this.job = { h, ok, no, lines: [], minDepth: o.minDepth || 1, wantStop: false,
          timer: setTimeout(() => this.crash("the engine took too long"), (ms || 2000) * 4 + 12000) };
        this.worker.postMessage("position fen " + o.fen + (o.moves?.length ? " moves " + o.moves.join(" ") : ""));
        this.worker.postMessage(o.depth ? "go depth " + o.depth : "go movetime " + ms);
      });
    };
    h.done = this.tail.then(run, run);
    this.tail = h.done.catch(() => {});
    return h;
  }
}
