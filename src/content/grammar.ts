import { phraseKey, readAloud, type RuneId } from "./runes.ts";
import { SELF, type Spell, SPELLS } from "./spells.ts";

/**
 * How three marks read together. The first mark changes whatever the other two mean, and the mark
 * for self at the end makes a stone do its phrase to itself. That's the whole grammar, so a player
 * who knows what two marks do can work out what three will.
 */

const times = (value: number | undefined, by: number): number | undefined =>
  value === undefined ? undefined : value * by;

type Prefix = (rest: Spell, reads: string) => Spell | undefined;

const PREFIXES: Partial<Record<RuneId, Prefix>> = {
  ora: (rest, reads) =>
    rest.release || rest.tune
      ? undefined
      : {
          ...rest,
          own: times(rest.own, 1.5),
          lend: times(rest.lend, 1.5),
          boost: times(rest.boost, 1.5),
          lone: times(rest.lone, 1.5),
          keep: times(rest.keep, 1.5),
          awake: times(rest.awake, 1.5),
          reach: times(rest.reach, 1.5),
          strain: times(rest.strain, 1.5),
          rouse: times(rest.rouse, 1.5),
          calm: times(rest.calm, 1.5),
          effect: `like "${reads}", but more of it.`,
        },
  vin: (rest, reads) =>
    !rest.own || rest.lend
      ? undefined
      : {
          ...rest,
          lend: rest.own * 0.7,
          effect: `like "${reads}", and the stones beside it get some too.`,
        },
  lir: (rest, reads) => {
    if (rest.far || rest.release || !(rest.own || rest.boost || rest.calm)) return undefined;
    return {
      ...rest,
      lend: times(rest.lend ?? rest.own, 0.5),
      boost: times(rest.boost, 0.5),
      calm: times(rest.calm, 0.5),
      dim: times(rest.dim, 0.5),
      rouse: times(rest.rouse, 0.5),
      far: true,
      effect: `like "${reads}", and its whole row gets some too.`,
    };
  },
  mo: (rest, reads) => {
    if (rest.release || rest.tune || rest.rouse) return undefined;
    if (rest.swell) {
      return {
        ...rest,
        swell: { rate: rest.swell.rate * 0.5, most: 5 },
        strain: undefined,
        effect: `like "${reads}", but slower and steadier. it never strains.`,
      };
    }
    return {
      ...rest,
      own: times(rest.own, 0.8),
      lend: times(rest.lend, 0.8),
      calm: (rest.calm ?? 0) + 0.004,
      effect: `like "${reads}", but gentler. it calms the stones beside it.`,
    };
  },
  na: (rest, reads) =>
    !rest.own || rest.rest
      ? undefined
      : {
          ...rest,
          own: rest.own * 2.2,
          rest: 24,
          effect: `like "${reads}", but saved up for one huge burst.`,
        },
  sul: (rest, reads) =>
    !rest.own || rest.keep
      ? undefined
      : {
          ...rest,
          own: rest.own * 0.9,
          keep: 0.05,
          effect: `like "${reads}", and it saves up some of everyone's light.`,
        },
};

/** Phrases ending in self grow until they crack, unless they start with hush. */
function selfish(rest: Spell, reads: string): Spell | undefined {
  const { own, keep, reach, release, tune } = rest;
  if (release || tune || !(own || keep || reach)) return undefined;
  return { ...rest, ...SELF, effect: `like "${reads}", but it feeds itself. it strains.` };
}

function read(phrase: readonly RuneId[]): Spell | undefined {
  const written = SPELLS[phraseKey(phrase)];
  const [first, second, third] = phrase;
  if (written || !first || !second || !third) return written;
  if (third === "ith" && first !== "mo") {
    const before = [first, second];
    const rest = SPELLS[phraseKey(before)];
    const spell = rest && selfish(rest, readAloud(before));
    if (spell) return spell;
  }
  const after = [second, third];
  const rest = SPELLS[phraseKey(after)];
  return rest && PREFIXES[first]?.(rest, readAloud(after));
}

const readBefore = new Map<string, Spell | undefined>();

/** What a phrase does, or nothing if it doesn't mean anything. */
export function spellOf(phrase: readonly RuneId[]): Spell | undefined {
  const key = phraseKey(phrase);
  if (!readBefore.has(key)) readBefore.set(key, read(phrase));
  return readBefore.get(key);
}

export const runesOf = (key: string): RuneId[] => key.split(" ") as RuneId[];

/**
 * Phrases the star can hint at: every spell that's written out, and a few with three marks, to show
 * how those work.
 */
export const HINTS: readonly string[] = [
  ...Object.keys(SPELLS),
  "vin ora kel",
  "ora ora kel",
  "mo kel ith",
  "ora kel ith",
  "lir ora kel",
];
