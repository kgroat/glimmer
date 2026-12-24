import type { RuneId } from "./runes.ts";

/**
 * Runes that belong together. When the marks in one column of the lattice are exactly these, and
 * nothing else, the column is in harmony. The marks for self and hush are the same note as again,
 * an octave up and an octave down, so a column can't tell the three of them apart.
 */
export interface Chord {
  readonly runes: readonly RuneId[];
  /** How many stones the column needs in it. */
  readonly stones?: number;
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
  /** C D E G A: every note in the scale. */
  whole: {
    runes: ["kel", "ora", "vin", "sul", "lir"],
    stones: 5,
    light: 4,
    effect: "it takes five stones. the whole column shines as brightly as it knows how.",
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

/** Marks that sound the same as another one, higher or lower. */
export const SAME_NOTE: Partial<Record<RuneId, RuneId>> = { ith: "kel", mo: "kel" };

/** Told when the star spells out a chord the player hasn't found. */
export function chordHints(runes: readonly RuneId[]): string[] {
  const count = runes.length === 5 ? "five" : "three";
  return [
    `${count} marks, one under the other.`,
    `the stone hums ${count} notes at once, or tries to.`,
  ];
}
