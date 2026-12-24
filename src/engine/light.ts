import { type Chord, type ChordId, CHORDS, SAME_NOTE } from "../content/chords.ts";
import { spellOf } from "../content/grammar.ts";
import { KEEPERS } from "../content/keepers/index.ts";
import type { Verse } from "../content/keepers/types.ts";
import type { Spell } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
import { besides, type Board, columnOf, restOfRow } from "./board.ts";
import type { Constellation, Crystal } from "./state.ts";

/** Total brightness of the verses in the sky that make one thing stronger. */
const skyOf = (sky: readonly Constellation[], gift: Verse["gift"]): number =>
  sky
    .filter(({ verse }) => KEEPERS[verse - 1]?.verse.gift === gift)
    .reduce((sum, { brightness }) => sum + brightness, 0);

/** How much stronger the sky makes the rune kel. */
export const skyStrength = (sky: readonly Constellation[]): number =>
  1 + skyOf(sky, "kel") * TUNING.skyKelPerLevel;

export const skyHarmony = (sky: readonly Constellation[]): number =>
  skyOf(sky, "harmony") * TUNING.skyHarmonyPerLevel;

/** What's left of all strain, once the sky has calmed it. */
export const skyCalm = (sky: readonly Constellation[]): number =>
  1 - skyOf(sky, "calm") * TUNING.skyCalmPerLevel;

/** How far a crystal's depth multiplies its light. */
export const depthPower = (depth: number): number =>
  depth * 2 ** TUNING.deepenMilestones.filter((milestone) => depth >= milestone).length;

export const boostOf = (crystal: Crystal): number => {
  const { boost = 0, far = false } = spellOf(crystal.phrase) ?? {};
  const perDepth = far ? TUNING.farBoostPerDepth : TUNING.boostPerDepth;
  return boost && 1 + boost + (crystal.depth - 1) * perDepth;
};

/** What a crystal is doing. Nothing, while it's asleep, blank or cracked. */
const doing = (crystal: Crystal | null | undefined): Spell | undefined =>
  crystal?.awake ? spellOf(crystal.phrase) : undefined;

/** Whether two stones in a column both feed themselves. They get on each other's nerves. */
export const isClashing = (column: readonly Crystal[]): boolean =>
  column.filter((crystal) => doing(crystal)?.strain).length > 1;

/** The harmony a column is in, if its marks are exactly the ones a chord needs. */
export function chordOf(column: readonly Crystal[]): ChordId | null {
  const runes = new Set(
    column.flatMap((crystal) =>
      crystal.awake ? crystal.phrase.map((rune) => SAME_NOTE[rune] ?? rune) : [],
    ),
  );
  for (const [id, chord] of Object.entries(CHORDS) as [ChordId, Chord][]) {
    const { stones = 0 } = chord;
    if (runes.size !== chord.runes.length || column.length < stones) continue;
    if (chord.runes.every((rune) => runes.has(rune))) return isClashing(column) ? null : id;
  }
  return null;
}

const chordsOf = (board: Board): (ChordId | null)[] =>
  Array.from({ length: board.columns }, (_, column) =>
    board.rows > 1 ? chordOf(columnOf(board, column)) : null,
  );

/** Everywhere a stone's effects land: the stones it touches, or the rest of its row. */
const reachOf = (board: Board, place: number, { far }: Spell): number[] =>
  far ? restOfRow(board, place) : besides(board, place);

/** What makes stones brighter from outside the board. */
export interface Strength {
  /** Multiplies every phrase that says kel. */
  readonly kel: number;
  readonly all: number;
  /** Added to what every harmony multiplies by. */
  readonly harmony: number;
}

/**
 * Light each place on the board would gather every beat, if nothing on it had grown. Neighbors
 * matter: a crystal can lend light to the ones it touches, or make them brighter. On a lattice, so
 * do the stones above and below.
 */
export function steadyLight(
  board: Board,
  { kel: strength, all, harmony }: Strength = { kel: 1, all: 1, harmony: 0 },
): number[] {
  const { places, columns, rows } = board;
  const light = places.map(() => 0);
  const shine = places.map(() => 1);
  for (const [place, crystal] of places.entries()) {
    const spell = doing(crystal);
    if (!crystal || !spell) continue;
    const power = depthPower(crystal.depth) * (crystal.phrase.includes("kel") ? strength : 1);
    light[place]! += (spell.own ?? 0) * power;
    if (spell.lone) {
      const company = besides(board, place).filter((other) => places[other]).length;
      // A row has no above and below, so only its ends and gaps count.
      const most = rows > 1 ? 4 : 2;
      light[place]! += spell.lone * (most - company) * power;
    }
    if (!spell.lend && !spell.boost && !spell.dim) continue;
    const boost = (boostOf(crystal) || 1) * (1 - (spell.dim ?? 0));
    for (const other of reachOf(board, place, spell)) {
      light[other]! += (spell.lend ?? 0) * power;
      shine[other]! *= boost;
    }
  }

  const chords = chordsOf(board).map((chord) =>
    chord && CHORDS[chord].light > 1 ? CHORDS[chord].light + harmony : 1,
  );
  return places.map((crystal, place) =>
    crystal?.awake ? light[place]! * shine[place]! * all * chords[place % columns]! : 0,
  );
}

/** Light each place gathers every beat, counting how much each stone has grown. */
export const lightPerBeat = (board: Board, strength?: Strength): number[] =>
  steadyLight(board, strength).map((light, place) => light * (board.places[place]?.swell ?? 1));

/** What's pulling a stone apart every beat, and what's holding it together. */
export interface Tension {
  readonly strain: number;
  readonly calm: number;
}

/**
 * Strain on each place, for a stone that hasn't grown. Harmony makes it easier to bear, and another
 * stone in the same column feeding itself makes it harder. `ease` multiplies all of it.
 */
export function tensionOf(board: Board, ease = 1): Tension[] {
  const { places, columns } = board;
  const strain = places.map((crystal) => doing(crystal)?.strain ?? 0);
  const calm = places.map(() => 0);
  for (const [place, crystal] of places.entries()) {
    const spell = doing(crystal);
    if (!crystal || !spell || (!spell.calm && !spell.rouse)) continue;
    const soothing = (spell.calm ?? 0) * (1 + (crystal.depth - 1) * TUNING.calmPerDepth);
    calm[place]! += soothing;
    for (const other of reachOf(board, place, spell)) {
      calm[other]! += soothing;
      strain[other]! += spell.rouse ?? 0;
    }
  }
  const chords = chordsOf(board);
  const clashes = chords.map((_, column) => isClashing(columnOf(board, column)));
  return places.map((crystal, place) => {
    if (!crystal?.awake) return { strain: 0, calm: 0 };
    const column = place % columns;
    const chord = chords[column] ? TUNING.chordStrain : 1;
    const clash = clashes[column] ? TUNING.clashStrain : 1;
    return { strain: strain[place]! * chord * clash * ease, calm: calm[place]! };
  });
}

/** Adds up something every awake crystal does, deeper marks doing it better. */
export const sumOf = (
  { places }: Board,
  read: (spell: Spell) => number | undefined,
  perDepth = 0,
): number =>
  places.reduce((sum, crystal) => {
    const amount = read(doing(crystal) ?? { effect: "" }) ?? 0;
    return sum + (amount && amount * crystal!.swell * (1 + (crystal!.depth - 1) * perDepth));
  }, 0);
