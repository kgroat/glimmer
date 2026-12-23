import { phraseKey, type RuneId } from "../content/runes.ts";
import { TUNING } from "../content/tuning.ts";
import { type Game, isBlank, isDormant } from "../engine/game.ts";

export interface BotStyle {
  /** Polishes a second, while polishing. */
  readonly clicks: number;
  /** Share of the time spent polishing once there's something else to do. */
  readonly attention: number;
  /** Seconds between looking at the page and buying things. */
  readonly checkEvery: number;
  /** Polishes once for every pulse, instead of as fast as possible. */
  readonly inTime?: boolean;
}

export const STYLES = {
  active: { clicks: 4, attention: 0.6, checkEvery: 4 },
  musical: { clicks: 4, attention: 0.6, checkEvery: 4, inTime: true },
  casual: { clicks: 3, attention: 0.25, checkEvery: 15 },
  idle: { clicks: 2, attention: 0.05, checkEvery: 60 },
} as const satisfies Record<string, BotStyle>;

const STEP_MS = 250;

/**
 * Plays the way a reasonable person might. Used to measure pacing, and by the developer panel to
 * jump ahead to a state the real rules can actually reach.
 */
export class Bot {
  readonly #game: Game;
  readonly #style: BotStyle;
  #polishes = 0;
  #sinceCheck = 0;

  constructor(game: Game, style: BotStyle = STYLES.active) {
    this.#game = game;
    this.#style = style;
  }

  /** Plays until `done`, or gives up after `limitMs`. Returns whether it got there. */
  playUntil(done: (game: Game) => boolean, limitMs = 24 * 3_600_000): boolean {
    for (let played = 0; played < limitMs; played += STEP_MS) {
      if (done(this.#game)) return true;
      this.#step();
    }
    return done(this.#game);
  }

  #step(): void {
    const { clicks, attention, checkEvery, inTime } = this.#style;
    const game = this.#game;
    game.update(STEP_MS);

    // Early on there's nothing to do but polish. Later it's a burst here and there.
    const busy = !game.has("riverbed") || game.selected.grime > 0;
    if (inTime && game.has("traced")) {
      if (busy || game.state.beats % 10 < attention * 10) this.#keepTime();
    } else {
      this.#polishes += (clicks * (busy ? 1 : attention) * STEP_MS) / 1_000;
      for (; this.#polishes >= 1; this.#polishes--) game.polish();
    }

    this.#sinceCheck += STEP_MS;
    if (this.#sinceCheck < checkEvery * 1_000 && !busy) return;
    this.#sinceCheck = 0;
    this.#act();
  }

  #keepTime(): void {
    const { state, beatMs } = this.#game;
    const isNew = state.keptBeat < state.beats;
    if (isNew && state.beatPhase <= beatMs * TUNING.inTime) this.#game.polish();
  }

  #act(): void {
    const game = this.#game;
    const { state } = game;
    if (game.has("look") && !game.has("riverbed")) game.look();

    const muddy = state.row.find((crystal) => crystal.grime > 0);
    if (muddy) game.select(muddy.id);
    const dormant = state.row.find(isDormant);
    if (dormant) game.trace(dormant.id);
    const blank = state.row.find(isBlank);
    if (blank) game.carve(blank.id, this.#best());

    if (game.has("call")) return this.#arrangeVerse();
    game.search();
    this.#deepen();
  }

  /** Buys small improvements, but saves up when the riverbed is nearly within reach. */
  #deepen(): void {
    const game = this.#game;
    for (let bought = true; bought;) {
      bought = false;
      const goal = game.nextFind?.cost ?? Infinity;
      const income = game.totalPerBeat;
      const cheapest = game.state.row
        .filter((crystal) => crystal.awake)
        .toSorted((a, b) => game.deepenCost(a) - game.deepenCost(b))[0];
      if (!cheapest) return;
      const cost = game.deepenCost(cheapest);
      const paysBack = cost / (income / cheapest.depth / game.state.row.length || 1);
      const beatsToGoal = (goal - game.state.glimmer) / (income || 1);
      if (paysBack < Math.max(60, beatsToGoal)) bought = game.deepen(cheapest.id);
    }
  }

  #best(): RuneId[] {
    return this.#game.state.known.includes("ora") ? ["ora", "kel"] : ["kel"];
  }

  /** Solves verse one: again, more again, bind again, bind more, again again. */
  #arrangeVerse(): void {
    const game = this.#game;
    const solution: RuneId[][] = [
      ["kel"],
      ["ora", "kel"],
      ["vin", "kel"],
      ["vin", "ora"],
      ["kel", "kel"],
    ];
    for (const [slot, phrase] of solution.entries()) {
      const crystal = game.state.row[slot];
      if (crystal && phraseKey(crystal.phrase) !== phraseKey(phrase)) {
        game.carve(crystal.id, phrase);
      }
    }
  }
}
