import { spawn } from "child_process"; import rl from "readline";
export function engine() {
  const cp = spawn(process.execPath, ["node_modules/stockfish/bin/stockfish-19-lite-single.js"]); let on = () => {};
  rl.createInterface({ input: cp.stdout }).on("line", (l) => on(l));
  const send = (s) => cp.stdin.write(s + "\n");
  return { go: (fen, o) => new Promise((r) => {
    const L = []; on = (l) => { let m = l.match(/multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*?pv (.+)/); if (m) L[m[1] - 1] = { cp: m[2] == "cp" ? +m[3] : null, mate: m[2] == "mate" ? +m[3] : null, pv: m[4].trim().split(" ") }; m = l.match(/^bestmove (\S+)/); if (m) r({ best: m[1], lines: L.filter(Boolean) }); };
    send("setoption name MultiPV value " + (o.multipv || 1)); send("position fen " + fen); send(o.depth ? "go depth " + o.depth : "go movetime " + o.ms); }) };
}
