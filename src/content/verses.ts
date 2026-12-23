import type { RuneId } from "./runes.ts";

/** One verse per Keeper. Singing it ends that Keeper's life. */
export interface Verse {
  /** The notes the row has to play, in order, across crystals that touch. */
  readonly melody: readonly RuneId[];
  /** Told while the lattice plays the verse. */
  readonly singing: readonly string[];
  /** Told as the stars settle into the sky. */
  readonly sky: readonly string[];
  /** The Keeper's last lines. */
  readonly closing: readonly string[];
}

export const VERSES: readonly Verse[] = [
  {
    melody: ["kel", "ora", "kel", "vin", "kel", "vin", "ora", "kel", "kel"],
    singing: ["you sing.", "you never learned the words. you know all the words."],
    sky: ["you look up. you never used to look up.", "there is something there now."],
    closing: [
      "the verse took forty years to sing.",
      "you were humming the last note when you fell asleep.",
    ],
  },
];

/** The next Keeper finds the stone. */
export const ARRIVALS: readonly (readonly string[])[] = [
  ["a dull stone.", "a small hand picks it up. someone is humming."],
];

/** How bright a verse's stars are, from least to most. */
export const BRIGHTNESS = ["faint", "clear", "bright", "brilliant", "blinding"] as const;
