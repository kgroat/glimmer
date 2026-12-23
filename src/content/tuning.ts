/**
 * Every number that isn't tied to one rune, spell or find. Run `pnpm pace` after changing any of
 * them to see how long each part of the story takes.
 */
export const TUNING = {
  /** Length of a beat before anything speeds it up, in milliseconds. */
  beatMs: 1_000,

  /** Glimmer to trace the first mark. */
  firstTrace: 50,

  /** Beats a rune has to be at work before the player understands it. */
  studyBeats: { kel: 60, ora: 30, vin: 45, sul: 30, lir: 30, na: 48 } as Readonly<
    Record<string, number>
  >,

  /** How far from the pulse a polish can land and still be in time, as a share of a beat. */
  inTime: 0.25,
  /** Polishes in time in a row that still add to the hum. Each is worth that many strokes. */
  humMax: 6,
  /** Extra beats of study in every polish that keeps the hum going. */
  inTimeStudy: 2,

  /** Going over a crystal's marks again: `base * growth ** (depth - 1)`. */
  deepenBase: 40,
  deepenGrowth: 1.32,
  /** Depths at which a crystal's light doubles. */
  deepenMilestones: [10, 20, 30],
  /** How much each extra depth adds to a crystal that brightens its neighbors. */
  boostPerDepth: 0.02,
  /** The same, for one that reaches its whole row. */
  farBoostPerDepth: 0.008,

  /** Part of the cost that comes back when a phrase fizzles. */
  fizzleRefund: 0.5,

  /** Beats between the player carving a stone and the star copying it. */
  echoDelayBeats: 3,

  /** How long after learning a second rune the star first tries a phrase. */
  firstTryMs: 2 * 60_000,

  /** Most light that can be kept, in beats of everything the stones give. */
  keptBeats: 480,
  /** How much each extra depth adds to what a crystal keeps, or how fast it reaches. */
  keepPerDepth: 0.03,
  reachPerDepth: 0.05,
  /** Reach it takes for the next stone or the next edge of squares: `base * growth ** reached`. */
  reachBase: 70,
  reachGrowth: 1.32,
  /** What reaching brings back once there's nowhere left to grow, in beats of light. */
  reachGift: 60,

  /** The star getting carried away: beats of far too much light, then beats of none. */
  surgeBeats: 9,
  surgeLight: 4,
  darkBeats: 6,

  /** Beats of quiet between finding everything and hearing the verse. */
  callDelayBeats: 20,

  /** Added to the strength of kel for each level of brightness, for every later Keeper. */
  skyKelPerLevel: 0.25,
  /** Added to every harmony for each level of brightness of a verse that gives harmony. */
  skyHarmonyPerLevel: 0.1,

  /** Gaps longer than this count as being away, rather than a sleepy browser tab. */
  awayAfterMs: 2 * 60_000,
  /** How long the stones stay awake alone. The rune sul raises this, up to the most. */
  awayCapMs: 10 * 60_000,
  awayMostMs: 12 * 3_600_000,
} as const;
