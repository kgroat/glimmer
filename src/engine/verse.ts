import type { RuneId } from "../content/runes.ts";
import { besides, type Board } from "./board.ts";

export interface VerseMatch {
  /** How many of the verse's notes the stones play in order, from the verse's start. */
  readonly length: number;
  /** Places on the board of the crystals playing them, in order. */
  readonly places: readonly number[];
}

/**
 * Finds the best attempt at a melody on the board. Notes have to be in order and unbroken, each
 * crystal touching the one before it and played only once. A crystal that's asleep or blank is a
 * silence, and a silence ends the attempt. In a row, the melody only runs from left to right.
 */
export function matchVerse(board: Board, melody: readonly RuneId[]): VerseMatch {
  let best: VerseMatch = { length: 0, places: [] };

  const phraseAt = (place: number): readonly RuneId[] => {
    const crystal = board.places[place];
    return crystal?.awake ? crystal.phrase : [];
  };
  const onward = (place: number): number[] => {
    if (board.rows > 1) return besides(board, place);
    return place + 1 < board.columns ? [place + 1] : [];
  };

  /** Plays a crystal from `skip` notes in, with `length` notes of the melody already played. */
  const play = (place: number, skip: number, length: number, before: readonly number[]): void => {
    const phrase = phraseAt(place).slice(skip);
    let played = 0;
    while (played < phrase.length && phrase[played] === melody[length + played]) played++;
    if (played === 0) return;
    const places = [...before, place];
    const total = length + played;
    if (total > best.length) best = { length: total, places };
    if (played < phrase.length || total === melody.length) return;
    for (const next of onward(place)) {
      if (!places.includes(next)) play(next, 0, total, places);
      if (best.length === melody.length) return;
    }
  };

  for (const place of board.places.keys()) {
    for (const skip of phraseAt(place).keys()) {
      if (best.length < melody.length) play(place, skip, 0, []);
    }
  }
  return best;
}
