import { type Chord, type ChordId, CHORDS } from "../content/chords.ts";
import { KEEPERS } from "../content/keepers/index.ts";
import type { Verse } from "../content/keepers/types.ts";
import { phraseKey, type RuneId } from "../content/runes.ts";
import { type Spell, SPELLS } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
import { besides, type Board, columnOf, restOfRow } from "./board.ts";
import type { Constellation, Crystal } from "./state.ts";

export const spellOf = (phrase: readonly RuneId[]): Spell | undefined => SPELLS[phraseKey(phrase)];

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

/** How far a crystal's depth multiplies its light. */
export const depthPower = (depth: number): number =>
  depth * 2 ** TUNING.deepenMilestones.filter((milestone) => depth >= milestone).length;

export const boostOf = (crystal: Crystal): number => {
  const { boost = 0, far = false } = spellOf(crystal.phrase) ?? {};
  const perDepth = far ? TUNING.farBoostPerDepth : TUNING.boostPerDepth;
  return boost && 1 + boost + (crystal.depth - 1) * perDepth;
};

/** The harmony a column is in, if its marks are exactly the ones a chord needs. */
export function chordOf(column: readonly Crystal[]): ChordId | null {
  const runes = new Set(column.flatMap((crystal) => (crystal.awake ? crystal.phrase : [])));
  for (const [id, chord] of Object.entries(CHORDS) as [ChordId, Chord][]) {
    if (runes.size === chord.runes.length && chord.runes.every((rune) => runes.has(rune))) {
      return id;
    }
  }
  return null;
}

/** What makes stones brighter from outside the board. */
export interface Strength {
  /** Multiplies every phrase that says kel. */
  readonly kel: number;
  readonly all: number;
  /** Added to what every harmony multiplies by. */
  readonly harmony: number;
}

/**
 * Light each place on the board gathers every beat. Neighbors matter: a crystal can lend light to
 * the ones it touches, or make them brighter. On a lattice, so do the stones above and below.
 */
export function lightPerBeat(
  board: Board,
  { kel: strength, all, harmony }: Strength = { kel: 1, all: 1, harmony: 0 },
): number[] {
  const { places, columns, rows } = board;
  const spells = places.map((crystal) => (crystal?.awake ? spellOf(crystal.phrase) : undefined));
  const powers = places.map((crystal) =>
    crystal?.awake
      ? depthPower(crystal.depth) * (crystal.phrase.includes("kel") ? strength : 1)
      : 0,
  );

  const light = places.map(() => 0);
  const shine = places.map(() => 1);
  for (const [place, crystal] of places.entries()) {
    const spell = spells[place];
    if (!crystal || !spell) continue;
    const power = powers[place]!;
    const touching = besides(board, place);
    light[place]! += (spell.own ?? 0) * power;
    if (spell.lone) {
      const company = touching.filter((other) => places[other]).length;
      // A row has no above and below, so only its ends and gaps count.
      const most = rows > 1 ? 4 : 2;
      light[place]! += spell.lone * (most - company) * power;
    }
    if (!spell.lend && !spell.boost) continue;
    const boost = boostOf(crystal) || 1;
    for (const other of spell.far ? restOfRow(board, place) : touching) {
      light[other]! += (spell.lend ?? 0) * power;
      shine[other]! *= boost;
    }
  }

  const chords = Array.from({ length: columns }, (_, column) => {
    const chord = rows > 1 ? chordOf(columnOf(board, column)) : null;
    return chord && CHORDS[chord].light > 1 ? CHORDS[chord].light + harmony : 1;
  });
  return places.map((crystal, place) =>
    crystal?.awake ? light[place]! * shine[place]! * all * chords[place % columns]! : 0,
  );
}

/** Adds up something every awake crystal does, deeper marks doing it better. */
export const sumOf = (
  { places }: Board,
  read: (spell: Spell) => number | undefined,
  perDepth = 0,
): number =>
  places.reduce((sum, crystal) => {
    const spell = crystal?.awake ? spellOf(crystal.phrase) : undefined;
    return sum + (spell ? (read(spell) ?? 0) * (1 + (crystal!.depth - 1) * perDepth) : 0);
  }, 0);
