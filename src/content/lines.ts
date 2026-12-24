import type { RuneId } from "./runes.ts";

/** What the player understands when a rune's meaning comes clear. */
export const LEARNING: Partial<Record<RuneId, string>> = {
  kel: "you understand the mark now. it says: again.",
  ora: "that stone always gives a little extra. the first mark says: more.",
  vin: "the stones on either side are brighter than they should be. the new mark says: bind.",
  sul: "the light in that one never runs down. it's saving it up. the mark says: keep.",
  lir: "that one keeps leaning over the edge of the quilt. the mark says: far.",
  na: "it goes off all at once, and then it refuses. the mark says: not.",
  ith: "it's brighter, and so it gets brighter, and so it gets brighter. the mark says: self.",
  mo: "everything beside it has gone quiet. the mark says: hush.",
};

/** Narration every Keeper shares. */
export const LINES = {
  begin: "a dull stone.",
  tracedAgain: "you follow the marks, and the stone wakes.",
  echoCarve: "another stone has copied your marks.",
  echoDeepen: "another stone goes over its own marks, just like you did.",
  ready: "the stones are in the right order. you can feel it in your teeth.",
  away: (glimmer: string) => `while you were gone, the stones gathered ${glimmer} glimmer.`,
  asleep: "then, with no one to keep them awake, they slept.",
  chord: (name: string) => `one column rings together, like a single bell. you call it: ${name}.`,
  remembered: "you carved over a mark before you could read it. you remember it now.",
  letGo: "it lets go of everything it was keeping.",
  letGoOfNothing: "it lets go of nothing at all, very gracefully.",
  cracked: "a stone cracks, and goes dark.",
  crackedAway: (stones: number) =>
    stones === 1
      ? "one of them cracked, with nobody there to calm it."
      : `${stones} of them cracked, with nobody there to calm them.`,
  mended: "you fill the crack with light. the stone comes back on.",
  trembling: "the light in one of the stones is shaking. it settles a little when you polish it.",
  clash: "two stones in one column are shouting about themselves. both of them strain.",
  margin: (name: string, text: string) => `there's a note in the margin, from ${name}: "${text}"`,
  noMargin: "the margins are all empty. you'd have written something.",
} as const;
