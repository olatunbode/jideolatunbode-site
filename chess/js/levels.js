// How strong the computer plays at each level, and how it picks a move there.
// kind "human": our own weakening (the engine looks a little ahead, then errs on purpose).
// kind "elo": Stockfish's own strength limiter. kind "full": no limit.
export const LEVELS = [
  { n: 1, name: "First steps", kind: "human", depth: 1, noise: 300, blunder: 0.42 },
  { n: 2, name: "Beginner", kind: "human", depth: 2, noise: 230, blunder: 0.26 },
  { n: 3, name: "Casual", kind: "human", depth: 2, noise: 165, blunder: 0.15 },
  { n: 4, name: "Casual plus", kind: "human", depth: 3, noise: 140, blunder: 0.11 },
  { n: 5, name: "Club starter", kind: "elo", elo: 1400, ms: 300 },
  { n: 6, name: "Club player", kind: "elo", elo: 1600, ms: 350 },
  { n: 7, name: "Good club player", kind: "elo", elo: 1800, ms: 400 },
  { n: 8, name: "Strong club player", kind: "elo", elo: 2000, ms: 500 },
  { n: 9, name: "Expert", kind: "elo", elo: 2250, ms: 600 },
  { n: 10, name: "Master", kind: "elo", elo: 2500, ms: 800 },
  { n: 11, name: "Grandmaster", kind: "elo", elo: 2800, ms: 1000 },
  { n: 12, name: "Full power", kind: "full", ms: 1500 },
];

const score = (l) => (l.mate != null ? (l.mate > 0 ? 3000 - l.mate : -3000 - l.mate) : Math.max(-2000, Math.min(2000, l.cp)));
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// The search settings for one computer move.
export function searchFor(level) {
  if (level.kind === "human") return { depth: level.depth, multipv: 60 };
  if (level.kind === "elo") return { ms: level.ms, elo: level.elo };
  return { ms: level.ms };
}

// Turn the engine's answer into the move this level plays.
export function pickMove(level, result, rnd = Math.random) {
  if (level.kind !== "human" || result.lines.length < 2) return result.best;
  const lines = result.lines;
  if (rnd() < level.blunder) return lines[Math.floor(rnd() * lines.length)].pv[0];
  let best = null, top = -1e9;
  for (const l of lines) {
    const s = score(l) + gauss(rnd) * level.noise;
    if (s > top) { top = s; best = l.pv[0]; }
  }
  return best;
}
