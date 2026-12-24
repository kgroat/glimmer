/**
 * What each phrase does when it's carved into a crystal. The phrases written out here are the ones
 * with one or two marks. `grammar.ts` works out what three marks mean from these. Anything else
 * fizzles.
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
  /** Share of the light it takes away from each stone it touches. */
  readonly dim?: number;
  /** Everything it does to the stones it touches, it does to every stone in its row instead. */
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
  /** Everything it does grows by this share of itself every beat, up to a limit. */
  readonly swell?: { readonly rate: number; readonly most: number };
  /** Share of what it can bear that it takes on every beat. It cracks when that's all used up. */
  readonly strain?: number;
  /** Strain it puts on each stone it touches. */
  readonly rouse?: number;
  /** Strain it takes away every beat, from itself and from each stone it touches. */
  readonly calm?: number;
  /** Nothing cracks while the player is away. */
  readonly guard?: boolean;
  /** Notes it plays instead of its marks. */
  readonly tune?: readonly number[];
  /** Shown in the notebook, and while carving once it's known. */
  readonly effect: string;
}

/** What the mark for self does to a stone, at the end of a phrase. */
export const SELF = { swell: { rate: 0.01, most: 12 }, strain: 0.006 } as const;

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
  "kel ith": {
    own: 1,
    ...SELF,
    effect: "a little light that makes itself brighter, and brighter. it strains.",
  },
  "sul ith": {
    keep: 0.1,
    awake: 30,
    ...SELF,
    effect: "it saves up everyone's light, faster and faster. it strains.",
  },
  "lir ith": {
    reach: 1.5,
    ...SELF,
    effect: "it looks for stones, faster and faster. it strains.",
  },
  mo: {
    calm: 0.006,
    dim: 0.08,
    effect: "it calms itself and the stones beside it. they shine a little less.",
  },
  "mo kel": { own: 0.8, calm: 0.003, effect: "a little light, and a little calm." },
  "ora mo": {
    calm: 0.012,
    dim: 0.15,
    effect: "it calms the stones beside it a great deal, and they shine less.",
  },
  "vin mo": {
    calm: 0.004,
    effect: "it holds the stones beside it steady, and takes nothing away.",
  },
  "lir mo": { calm: 0.003, dim: 0.04, far: true, effect: "it calms every stone in its row." },
  "na mo": {
    boost: 0.9,
    rouse: 0.004,
    effect: "it wakes the stones beside it right up. they shine much brighter, and they strain.",
  },
  "mo sul": {
    keep: 0.03,
    awake: 60,
    guard: true,
    effect: "it sits up with the stones while you're away. none of them crack.",
  },
  "kel kel kel": {
    tune: [64, 67, 69, 67, 72],
    effect: "it hums a little tune. it doesn't do anything else. it's very happy.",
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
  ith: "self. it looks at itself for a long time.",
  "ora ith": "more self. it's quite full of itself already.",
  "vin ith": "bind self. it ties its own laces together.",
  "na ith": "not self. it looks around for whoever you mean.",
  "ith kel": "self again. hello again, it says. hello again.",
  "ith ora": "self more. it would like that. it doesn't know how.",
  "ith vin": "self bind. it gives itself a hug, and nothing else happens.",
  "ith sul": "self keep. it won't tell you what it's keeping.",
  "ith lir": "self far. it goes off to find itself, and is back in time for tea.",
  "ith na": "self not. for a moment there's nobody there. then there is.",
  "ith ith": "self self. it's mirrors all the way down.",
  "ith mo": "self hush. it counts to ten.",
  "mo ith": "hush self. it stops thinking. it's only a stone, for a while.",
  "mo ora": "hush more. it goes so quiet that it stops.",
  "mo vin": "hush bind. it holds its breath, and your sleeve.",
  "mo lir": "hush far. somewhere a long way off, a dog stops barking.",
  "mo na": "hush not. you both wait for the noise. there isn't one.",
  "mo mo": "hush hush. it's so quiet that you can hear the dust.",
  "kel mo": "again hush. again. hush. again. it can't decide.",
  "sul mo": "keep hush. it can keep a secret. it just has.",
  "ora ora ora": "more more more. it knows exactly what you mean, and it can't help.",
  "vin vin vin": "bind bind bind. you have to fetch the scissors.",
  "sul sul sul": "keep keep keep. there's a key, it says. it's keeping that too.",
  "lir lir lir": "far far far. you never hear from it again. then you do.",
  "na na na": "not not not. it puts its fingers in its ears.",
  "ith ith ith": "self self self. somebody in there is waving.",
  "mo mo mo": "hush hush hush. the clock stops, out of politeness.",
  "kel na kel": "again not again. it starts, and stops, and starts.",
  "ora na sul": "more not keep. it can only let go of a thing once.",
  "kel ora vin": "again more bind. those are the right notes. they aren't the right words.",
  "sul kel ora": "keep again more. it's a lovely chord. it isn't a sentence.",
  "kel vin lir": "again bind far. it plays it beautifully, and means nothing by it.",
};

/** For everything else. Each phrase always gets the same one. */
export const FIZZLE_FALLBACKS = [
  "the marks fade. that didn't mean anything.",
  "three marks, and none of them are speaking to each other.",
  "it reads as far as the second mark, and loses its place.",
  "the stone pretends it didn't see that.",
  "all the words are there. they're just standing about.",
] as const;

export const fizzleLine = (key: string): string =>
  FIZZLES[key] ??
  (key.split(" ").length < 3
    ? FIZZLE_FALLBACKS[0]
    : FIZZLE_FALLBACKS[
        [...key].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % FIZZLE_FALLBACKS.length
      ]!);

/** How many marks fit on a stone, until somebody finds a finer tool. */
export const PHRASE_LENGTH = 2;
