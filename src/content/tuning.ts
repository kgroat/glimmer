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
  studyBeats: { kel: 60, ora: 30, vin: 45 } as Readonly<Record<string, number>>,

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

  /** Part of the cost that comes back when a phrase fizzles. */
  fizzleRefund: 0.5,

  /** The star copying the player. */
  echoDelayBeats: 3,
  echoCarveChance: 0.25,
  echoDeepenChance: 0.08,

  /** How often the star tries a phrase. Every second try is a real spell, if any are left. */
  tryEveryMs: 5 * 60_000,
  firstTryMs: 2 * 60_000,

  /** Beats of quiet between finding everything and hearing the verse. */
  callDelayBeats: 20,

  /** Total glimmer in one life for the second level of brightness. Each level after needs double. */
  brightnessBase: 3_500_000,
  /** Added to the strength of kel for each level of brightness, for every later Keeper. */
  skyKelPerLevel: 0.25,

  /** Gaps longer than this count as being away, rather than a sleepy browser tab. */
  awayAfterMs: 2 * 60_000,
  /** How long the stones stay awake alone. The rune sul will raise this. */
  awayCapMs: 10 * 60_000,
} as const;
