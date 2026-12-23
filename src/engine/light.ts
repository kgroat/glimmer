import { phraseKey, type RuneId } from "../content/runes.ts";
import { type Spell, SPELLS } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
import type { Constellation, Crystal } from "./state.ts";

export const spellOf = (phrase: readonly RuneId[]): Spell | undefined => SPELLS[phraseKey(phrase)];

/** How much stronger the sky makes the rune kel. */
export const skyStrength = (sky: readonly Constellation[]): number =>
  1 + sky.reduce((sum, verse) => sum + verse.brightness, 0) * TUNING.skyKelPerLevel;

/** How far a crystal's depth multiplies its light. */
export const depthPower = (depth: number): number =>
  depth * 2 ** TUNING.deepenMilestones.filter((milestone) => depth >= milestone).length;

export const boostOf = (crystal: Crystal): number => {
  const boost = spellOf(crystal.phrase)?.boost ?? 0;
  return boost && 1 + boost + (crystal.depth - 1) * TUNING.boostPerDepth;
};

/** What makes stones brighter from outside the row. */
export interface Strength {
  /** Multiplies every phrase that says kel. */
  readonly kel: number;
  readonly all: number;
}

/**
 * Light each crystal gathers every beat. Neighbors matter: a crystal can lend light to the ones
 * beside it, or make them brighter.
 */
export function lightPerBeat(
  row: readonly Crystal[],
  { kel: strength, all }: Strength = { kel: 1, all: 1 },
): number[] {
  const at = (index: number, read: (spell: Spell) => number): number => {
    const crystal = row[index];
    if (!crystal?.awake) return 0;
    const spell = spellOf(crystal.phrase);
    if (!spell) return 0;
    const kel = crystal.phrase.includes("kel") ? strength : 1;
    return read(spell) * depthPower(crystal.depth) * kel;
  };

  return row.map((crystal, index) => {
    if (!crystal.awake) return 0;
    let light = at(index, (spell) => spell.own);
    let shine = 1;
    for (const beside of [index - 1, index + 1]) {
      light += at(beside, (spell) => spell.lend);
      const neighbor = row[beside];
      if (neighbor?.awake) shine *= boostOf(neighbor) || 1;
    }
    return light * shine * all;
  });
}
