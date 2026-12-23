/**
 * What each phrase does when it's carved into a crystal. A phrase that isn't here fizzles.
 *
 * Numbers are per beat, for a crystal of depth 1.
 */
export interface Spell {
  /** Light the crystal gives on its own. */
  readonly own?: number;
  /** Light it adds to each stone it touches. */
  readonly lend?: number;
  /** How much brighter it makes each stone it touches: 0.5 is half again as bright. */
  readonly boost?: number;
  /** Lends and boosts to every other stone in its row, touching or not. */
  readonly far?: boolean;
  /** Extra light for each empty place beside it. The edge of the lattice counts as empty. */
  readonly lone?: number;
  /** Share of all the light in the lattice that it saves up, on top of what's gathered. */
  readonly keep?: number;
  /** How much longer the stones stay awake with nobody there, in minutes. */
  readonly awake?: number;
  /** How fast it reaches for new stones and new squares. */
  readonly reach?: number;
  /** Beats of rest between bursts. The light still builds up in between. */
  readonly rest?: number;
  /** Lets go of everything that's been kept, once, and then loses its first mark. */
  readonly release?: boolean;
  /** Shown in the notebook, and while carving once it's known. */
  readonly effect: string;
}

export const SPELLS: Readonly<Record<string, Spell>> = {
  kel: { own: 1, effect: "a little light, every beat." },
  "kel kel": { own: 1.6, effect: "it pulses twice." },
  "ora kel": { own: 2.5, effect: "more light, every beat." },
  "vin kel": { own: 1, lend: 1, effect: "the stones beside it give light too." },
  "vin ora": {
    boost: 0.6,
    effect: "no light of its own. the stones beside it shine brighter.",
  },
  sul: {
    keep: 0.12,
    awake: 60,
    effect: "it saves up some of everyone's light, and keeps the stones awake while you're away.",
  },
  "sul kel": {
    own: 1.8,
    keep: 0.05,
    effect: "a little light every beat, and it saves up a little more.",
  },
  "ora sul": { keep: 0.22, awake: 30, effect: "it saves up much more of everyone's light." },
  "lir sul": {
    keep: 0.05,
    awake: 240,
    effect: "it keeps the stones awake for hours, however far away you are.",
  },
  "lir kel": {
    own: 1,
    reach: 1,
    effect: "a little light, and it goes looking for stones by itself.",
  },
  "ora lir": { reach: 2.5, effect: "it looks for stones, and it looks harder." },
  "lir ora": { boost: 0.3, far: true, effect: "every stone in its row shines a bit brighter." },
  "lir vin": { lend: 1.2, far: true, effect: "every stone in its row gives light too." },
  "na kel": { own: 4.5, rest: 24, effect: "nothing, nothing, nothing, and then one huge burst." },
  "na vin": {
    own: 0.5,
    lone: 1.5,
    effect: "it likes to be left alone. more light for every empty place beside it.",
  },
  "na sul": {
    release: true,
    effect: "it lets go of everything that's been kept, all at once. it only works the once.",
  },
};

/** What the player sees when a phrase means nothing. */
export const FIZZLES: Readonly<Record<string, string>> = {
  ora: "more. more what? the stone waits politely.",
  vin: "bind. bind what? the mark lets go of itself.",
  lir: "far. how far? the stone looks out of the window.",
  na: "not. the stone says it right back to you.",
  "kel ora": "again more... the thought trails off.",
  "kel vin": "again bind. it tries, and tries, and gives up.",
  "kel sul": "again keep. it puts the light away, and forgets where.",
  "kel lir": "again far. it goes a long way, and comes back with nothing.",
  "kel na": "again not. it nearly happens, over and over.",
  "ora ora": "more more. the stone is flattered, but confused.",
  "ora vin": "more bind. you have invented the knot. it falls out.",
  "ora na": "more not. there's suddenly a great deal of nothing.",
  "vin vin": "bind bind. it ties itself to itself and sulks.",
  "vin sul": "bind keep. it's shut so tight that nothing can get in.",
  "vin lir": "bind far. the two ends are too far apart to tie.",
  "vin na": "bind not. it ties a lovely bow around nothing.",
  "sul ora": "keep more. it would love to. it doesn't say how.",
  "sul vin": "keep bind. it holds its own hand.",
  "sul sul": "keep keep. it won't give the marks back. you have to ask twice.",
  "sul lir": "keep far. it puts itself on a high shelf.",
  "sul na": "keep not. it drops everything at once, and there wasn't anything.",
  "lir lir": "far far. you can hear it getting quieter.",
  "lir na": "far not. it stays exactly where it is.",
  "na ora": "not more. it turns itself down until you turn it back up.",
  "na lir": "not far. the stone agrees. it's right here.",
  "na na": "not not. you both think about that for a while.",
};

export const FIZZLE_FALLBACK = "the marks fade. that didn't mean anything.";

/** Longest phrase a crystal can hold. Verse 3 raises this to three. */
export const MAX_PHRASE = 2;
