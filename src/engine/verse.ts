import type { RuneId } from "../content/runes.ts";
import type { Crystal } from "./state.ts";

export interface VerseMatch {
  /** How many of the verse's notes the row plays in order, from the verse's start. */
  readonly length: number;
  /** Positions in the row of the crystals playing them. */
  readonly crystals: readonly number[];
}

/**
 * Finds the best attempt at a melody in the row. Notes have to be in order and unbroken: a crystal
 * that's asleep or blank is a silence, and a silence ends the attempt.
 */
export function matchVerse(row: readonly Crystal[], melody: readonly RuneId[]): VerseMatch {
  const notes = row.flatMap((crystal, index): { rune: RuneId | null; index: number }[] =>
    crystal.awake && crystal.phrase.length > 0
      ? crystal.phrase.map((rune) => ({ rune, index }))
      : [{ rune: null, index }],
  );

  let best: VerseMatch = { length: 0, crystals: [] };
  for (let start = 0; start < notes.length; start++) {
    let length = 0;
    while (length < melody.length && notes[start + length]?.rune === melody[length]) length++;
    if (length > best.length) {
      const played = notes.slice(start, start + length).map((note) => note.index);
      best = { length, crystals: [...new Set(played)] };
    }
  }
  return best;
}
