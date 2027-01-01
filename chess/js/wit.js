// Short jokes for the lessons. Each one hangs on a fact that was checked on the board, so it is only said when it is true.
export const LINES = {
  mate: ["Good night, Your Majesty.", "Handshakes all round."],
  passant: ["Yes, that is a real rule."],
  promote: ["From intern to chief executive.", "Best promotion in the building."],
  castle: ["The king moves house. No boxes needed.", "Even kings like a locked door.", "Two pieces, one move. Still legal."],
  fork: ["Two problems, one move.", "Pick one to save. Good luck."],
  forkn: ["Two birds, one horse."],
  skewer: ["Kebab, anyone?"],
  disc: ["Watch the piece behind the piece."],
  pink: ["It isn't going anywhere.", "Nobody move. Especially you."],
  pinq: ["It could move. It would be expensive."],
  f7: ["Every fortress has a weak door.", "The soft spot. Everyone has one."],
  check: ["Knock, knock, Your Majesty.", "The king would like a word with someone."],
  free: ["It was just sitting there.", "Finders, keepers."],
  take: ["Nothing personal.", "One less guest at the party.", "Thank you for your service."],
  attack: ["Rude, but legal.", "That's a hint, not a hug.", "Somebody should answer that.", "Subtle as a doorbell."],
  save: ["Live to fight another day.", "A wise retreat is still wise."],
  guard: ["Friends look out for friends.", "Everyone needs a bodyguard."],
  developn: ["Out of the stable at last.", "It brought its own horse.", "Knights hate waiting at home.", "Saddle up.", "Time for some exercise."],
  developb: ["Bishops love a long view.", "Out of the office, onto the diagonal.", "Nobody tell the other bishop.", "It only walks at an angle, but it gets there."],
  centrep: ["The best seats are in the middle.", "Location, location, location.", "Small pawn, big opinions.", "Claiming the good towels early.", "Hello, neighbour.", "Everyone wants to live here.", "First one in gets the view."],
  open: ["Somebody finally opened the door.", "Fresh air for the bishop."],
  fian: ["The bishop gets a window seat."],
  file: ["Rooks love an empty road."],
  stop: ["No visitors, please."],
};
const ALWAYS = ["mate", "passant", "promote", "castle", "forkn", "fork", "skewer", "disc", "pink", "pinq", "f7"];

// How many facts to say, and the joke that goes with them, if any. used: jokes already told in this lesson.
// Common moves get a joke only now and then, never twice in a row.
export function wit(used = new Set(), seed = Math.floor(Math.random() * 97)) {
  let quiet = seed % 2, n = seed;
  return (f, most = 3) => {
    const shown = f.facts.slice(0, 2), keys = [];
    for (const { k, t } of shown) {
      if (k === "fork" && f.m.piece === "n") keys.push("forkn");
      if (k === "develop") keys.push("develop" + f.m.piece);
      else if (k === "pin") keys.push(/king$/.test(t) ? "pink" : "pinq");
      else if (k === "centre") { if (/^takes space/.test(t)) keys.push("centrep"); }
      else if (k === "take") keys.push(f.m.isEnPassant() ? "passant" : /unprotected/.test(t) ? "free" : "take");
      else keys.push(k);
    }
    keys.sort((a, b) => (ALWAYS.includes(b) ? 1 : 0) - (ALWAYS.includes(a) ? 1 : 0));
    for (const k of keys) {
      if (!ALWAYS.includes(k) && quiet < 1) continue;
      const left = (LINES[k] || []).filter((x) => !used.has(x)); if (!left.length) continue;
      const joke = left[n++ % left.length]; used.add(joke); quiet = 0;
      return { most: Math.min(most, 2), joke: " " + joke };
    }
    quiet++;
    return { most, joke: "" };
  };
}
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const WRONG = ["Brave, but not in this line.", "Right attitude, wrong move.", "Save that one for another day."];
export const CLEAN = ["Take a small bow.", "Somebody has been practising.", "Your next opponent should worry."];
export const FIRST = ["Show-off.", "Too easy?", "Somewhere, a computer nods."];

export const INTRO = {
  "italian-game": "Fast, friendly, and pointed straight at the king.",
  "ruy-lopez-spanish": "It is named after a priest, and it is just as patient.",
  "scotch-game": "No small talk. Straight to business.",
  "four-knights-game": "Four horses, no waiting.",
  "petrov-s-defense": "Sometimes copying is a plan.",
  "philidor-defense": "Not glamorous. Neither is a helmet.",
  "king-s-gambit": "Subtle it is not.",
  "vienna-game": "Polite at first. Don't be fooled.",
  "bishop-s-opening": "The bishop couldn't wait its turn.",
  "center-game-and-danish-gambit": "Pawns are only money.",
  "ponziani-opening": "Old, rare, and still a little sneaky.",
  "sicilian-defense": "Black came for a fight, not a handshake.",
  "french-defense": "Build the wall, then throw stones from it.",
  "caro-kann-defense": "The sensible shoes of chess.",
  "scandinavian-defense": "Why wait? Argue on move one.",
  "pirc-defense": "Let them build it, then knock it down.",
  "modern-defense": "The knight stays in bed a little longer.",
  "alekhine-defense": "Come closer, said the knight.",
  "nimzowitsch-defense": "Your opponent may need a moment.",
  "queen-s-gambit-declined": "Hard to break, like a good habit.",
  "queen-s-gambit-accepted": "Thanks for the pawn. It's only a loan.",
  "slav-defense": "The bishop says thank you.",
  "semi-slav-defense": "Calm on the outside, fireworks on the inside.",
  "tarrasch-defense": "One lonely pawn, many happy pieces.",
  "london-system": "Same order every time. No menu needed.",
  "queen-s-pawn-systems": "Less homework, still chess.",
  "blackmar-diemer-gambit": "One pawn, spent on excitement.",
  "catalan-opening": "One bishop, one very long stare.",
  "king-s-indian-defense": "Give up the centre, keep the grudge.",
  "nimzo-indian-defense": "The knight would love to help. It can't.",
  "queen-s-indian-defense": "Remote control, chess edition.",
  "bogo-indian-defense": "Say hello with a check.",
  "grunfeld-defense": "Big centre, big target.",
  "benoni-defense": "Balance is for other openings.",
  "benko-gambit": "One pawn down, and strangely happy about it.",
  "budapest-old-indian-and-side-lines": "Not polite, but memorable.",
  "trompowsky-attack": "There goes your opponent's homework.",
  "dutch-defense": "Steady nerves recommended.",
  "englund-gambit": "Cheap tricks, sold online.",
  "english-opening": "Arrive from the side. Act casual.",
  "reti-opening": "The centre pawns are late on purpose.",
  "king-s-indian-attack": "One recipe for any guest.",
  "knight-first-1-nf3": "Keep them guessing.",
  "bird-opening": "And yes, it is a real opening.",
  "nimzo-larsen-and-polish": "The Polish is also called the Orangutan. Really.",
  "rare-and-offbeat-openings": "Good at parties. Less good at finals.",
};
