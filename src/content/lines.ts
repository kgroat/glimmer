import type { RuneId } from "./runes.ts";

/** What the player understands when a rune's meaning comes clear. */
export const LEARNING: Partial<Record<RuneId, string>> = {
  kel: "you understand the mark now. it says: again.",
  ora: "that stone always gives a little extra. the first mark says: more.",
  vin: "the stones on either side are brighter than they should be. the new mark says: bind.",
  sul: "the light in that one never runs down. it's saving it up. the mark says: keep.",
  lir: "that one keeps leaning over the edge of the quilt. the mark says: far.",
  na: "it goes off all at once, and then it refuses. the mark says: not.",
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
  grown: "there's another edge of squares along the quilt. nobody sewed them.",
  reachedNothing: "it reaches a long way out, and brings back a handful of light.",
} as const;

/** Stones that come by themselves, once the quilt can reach them. */
export const ARRIVING_STONES = [
  "a stone rolls in under the gate, and stops at your foot.",
  "a stone has turned up on the quilt. it's a bit out of breath.",
  "a bird drops a stone on the quilt, and pretends it didn't.",
  "there's one more stone than there was a minute ago.",
  "a stone has come in from the lane. it was a long way.",
];
