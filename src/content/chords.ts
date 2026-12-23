import type { RuneId } from "./runes.ts";

/**
 * Runes that belong together. When the marks in one column of the lattice are exactly these, and
 * nothing else, the column is in harmony.
 */
export interface Chord {
  readonly runes: readonly RuneId[];
  /** Multiplies the light of every stone in the column. */
  readonly light: number;
  /** Multiplies the kept light, if the column lets go of it. */
  readonly release?: number;
  readonly effect: string;
}

export const CHORDS = {
  /** C E G, the chord of verse one. */
  home: {
    runes: ["kel", "ora", "vin"],
    light: 1.5,
    effect: "the whole column shines brighter.",
  },
  /** A C E. */
  dusk: {
    runes: ["sul", "kel", "ora"],
    light: 2.4,
    effect: "the whole column shines much brighter.",
  },
  /** C D G. */
  road: {
    runes: ["kel", "vin", "lir"],
    light: 2.4,
    effect: "the whole column shines much brighter.",
  },
  /** D F# A, the only bright chord with na in it. It lasts exactly as long as letting go does. */
  wonder: {
    runes: ["sul", "lir", "na"],
    light: 1,
    release: 2,
    effect: "what it lets go of comes out twice as bright.",
  },
} as const satisfies Record<string, Chord>;

export type ChordId = keyof typeof CHORDS;

/** Told when the star spells out a chord the player hasn't found. */
export const CHORD_HINTS = [
  "three marks, one under the other.",
  "the stone hums three notes at once, or tries to.",
];
