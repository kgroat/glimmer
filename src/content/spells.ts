/**
 * What each phrase does when it's carved into a crystal. A phrase that isn't here fizzles.
 *
 * Numbers are per beat, for a crystal of depth 1.
 */
export interface Spell {
  /** Light the crystal gives on its own. */
  readonly own: number;
  /** Light it adds to each neighbor. */
  readonly lend: number;
  /** How much brighter it makes each neighbor: 0.5 is half again as bright. */
  readonly boost: number;
  /** Shown in the notebook, and while carving once it's known. */
  readonly effect: string;
}

export const SPELLS: Readonly<Record<string, Spell>> = {
  kel: { own: 1, lend: 0, boost: 0, effect: "a little light, every beat." },
  "kel kel": { own: 1.6, lend: 0, boost: 0, effect: "it pulses twice." },
  "ora kel": { own: 2.5, lend: 0, boost: 0, effect: "more light, every beat." },
  "vin kel": { own: 1, lend: 1, boost: 0, effect: "the stones beside it give light too." },
  "vin ora": {
    own: 0,
    lend: 0,
    boost: 0.6,
    effect: "no light of its own. the stones beside it shine brighter.",
  },
};

/** What the player sees when a phrase means nothing. */
export const FIZZLES: Readonly<Record<string, string>> = {
  ora: "more. more what? the stone waits politely.",
  vin: "bind. bind what? the mark lets go of itself.",
  "ora ora": "more more. the stone is flattered, but confused.",
  "ora vin": "more bind. you have invented the knot. it falls out.",
  "vin vin": "bind bind. it ties itself to itself and sulks.",
  "kel ora": "again more... the thought trails off.",
  "kel vin": "again bind. it tries, and tries, and gives up.",
};

export const FIZZLE_FALLBACK = "the marks fade. that didn't mean anything.";

/** Longest phrase a crystal can hold. Verse 3 raises this to three. */
export const MAX_PHRASE = 2;
