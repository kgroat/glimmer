import { HINTS, runesOf, spellOf } from "../content/grammar.ts";
import { phraseKey, type RuneId } from "../content/runes.ts";
import { TUNING } from "../content/tuning.ts";
import { type Board, besides, columnOf } from "../engine/board.ts";
import { type Game, isBlank, isDormant } from "../engine/game.ts";
import { isClashing } from "../engine/light.ts";
import type { Crystal } from "../engine/state.ts";

export interface BotStyle {
  /** Polishes a second, while polishing. */
  readonly clicks: number;
  /** Share of the time spent polishing once there's something else to do. */
  readonly attention: number;
  /** Seconds between looking at the page and buying things. */
  readonly checkEvery: number;
  /** Polishes once for every pulse, instead of as fast as possible. */
  readonly inTime?: boolean;
  /** How far it expects to get a stone that strains before it cracks. */
  readonly nerve: number;
}

export const STYLES = {
  active: { clicks: 4, attention: 0.6, checkEvery: 4, nerve: 5 },
  musical: { clicks: 4, attention: 0.6, checkEvery: 4, inTime: true, nerve: 6 },
  casual: { clicks: 3, attention: 0.25, checkEvery: 15, nerve: 2.5 },
  idle: { clicks: 2, attention: 0.05, checkEvery: 60, nerve: 1 },
} as const satisfies Record<string, BotStyle>;

/** Phrases a curious player tries, besides the ones the star hints at. */
const CURIOUS = [
  ...HINTS,
  "ora vin kel",
  "vin kel ith",
  "ora vin ora",
  "na ora kel",
  "lir vin kel",
];

const STEP_MS = 250;
/** How often it wonders whether its stones could say something better. */
const REARRANGE_MS = 60_000;

/**
 * Plays the way a reasonable person might. Used to measure pacing, and by the developer panel to
 * jump ahead to a state the real rules can actually reach.
 */
export class Bot {
  readonly #game: Game;
  readonly #style: BotStyle;
  #polishes = 0;
  #sinceCheck = 0;
  #sinceRearranging = 0;
  #pondering: string | null = null;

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
    const busy = !game.has("outside") || game.selected.grime > 0;
    if (inTime && game.has("traced")) {
      if (busy || game.state.beats % 10 < attention * 10) this.#keepTime();
    } else {
      this.#polishes += (clicks * (busy ? 1 : attention) * STEP_MS) / 1_000;
      for (; this.#polishes >= 1; this.#polishes--) game.polish();
    }

    this.#sinceRearranging += STEP_MS;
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
    if (game.has("look") && !game.has("outside")) game.look();
    // It thinks about a question for a moment before it answers.
    if (game.question && state.question === this.#pondering) {
      game.answer(state.beats % game.question.answers.length);
    }
    this.#pondering = state.question;

    const muddy = state.row.find((crystal) => crystal.grime > 0);
    if (muddy) game.select(muddy.id);
    const dormant = state.row.find(isDormant);
    if (dormant) game.trace(dormant.id);
    for (const crystal of state.row) if (crystal.cracked) game.mend(crystal.id);
    // Polishing calms the stone in hand, so it holds whichever one needs it most.
    const tense = state.row.toSorted((a, b) => b.strain - a.strain)[0]!;
    if (!muddy && tense.strain > 0.3) game.select(tense.id);

    if (game.has("call")) return this.#arrangeVerse();
    const blank = state.row.find(isBlank);
    if (blank) game.carve(blank.id, this.#best(blank, state.glimmer));
    game.search();
    if (this.#sinceRearranging >= REARRANGE_MS) {
      this.#sinceRearranging = 0;
      this.#rearrange();
    }
    this.#deepen();
  }

  /** Spells it has seen work. It finds the others by trying them, now and then. */
  #known(): RuneId[][] {
    return this.#game.state.spells
      .map(runesOf)
      .filter((phrase) => phrase.length <= this.#game.phraseLength && !spellOf(phrase)?.release);
  }

  /** Spends a little on a phrase nobody has tried. */
  #experiment(): void {
    const { state } = this.#game;
    const untried = CURIOUS.filter((key) => !state.spells.includes(key))
      .map(runesOf)
      .filter((phrase) => phrase.length <= this.#game.phraseLength)
      .filter((phrase) => phrase.every((rune) => state.known.includes(rune)))
      .find((phrase) => this.#game.carveCost(phrase) < state.glimmer * 0.1);
    const subject = state.row.find((crystal) => crystal.awake && phraseKey(crystal.phrase) !== "");
    if (!untried || !subject) return;
    const before = subject.phrase;
    this.#game.carve(subject.id, untried);
    if (!spellOf(untried)?.release) this.#game.carve(subject.id, before);
  }

  /** The phrase that would do the most good on this crystal, for no more than this. */
  #best(crystal: Crystal, budget: number): RuneId[] {
    const game = this.#game;
    const { state } = game;
    const others = state.row.filter((other) => other !== crystal);
    const has = (read: "keep" | "reach") =>
      others.some((other) => other.awake && spellOf(other.phrase)?.[read]);
    if (state.lattice && state.known.includes("lir") && !has("reach")) return ["lir", "kel"];
    if (state.lattice && state.known.includes("sul") && !has("keep")) return ["ora", "sul"];

    let best: { phrase: RuneId[]; total: number } = { phrase: ["kel"], total: -1 };
    for (const option of this.#known()) {
      if (game.carveCost(option) > budget) continue;
      const total = this.#worth(crystal, option);
      if (total > best.total) best = { phrase: option, total };
    }
    return best.phrase;
  }

  /** What all the stones would give with this phrase here, once it's had time to grow. */
  #worth(crystal: Crystal, option: RuneId[]): number {
    const game = this.#game;
    const { phrase, awake, swell } = crystal;
    const { swell: growth, strain } = spellOf(option) ?? {};
    Object.assign(crystal, { phrase: option, awake: true });
    const clashing = strain && isClashing(this.#columnOf(crystal));
    const nerve = clashing ? 1 : this.#style.nerve;
    crystal.swell = strain ? nerve : (growth?.most ?? 1) * (growth ? 0.8 : 1);
    const total = game.totalPerBeat;
    Object.assign(crystal, { phrase, awake, swell });
    return total;
  }

  #columnOf(crystal: Crystal): Crystal[] {
    const { board } = this.#game;
    return columnOf(board, board.places.indexOf(crystal) % board.columns);
  }

  /** Lets go of what's been kept, and carves something better wherever that's cheap. */
  #rearrange(): void {
    const game = this.#game;
    const { state } = game;
    const keeping = state.row.find((crystal) => spellOf(crystal.phrase)?.keep);
    const full = state.kept > game.totalPerBeat * TUNING.keptBeats * 0.6;
    if (keeping && full && state.known.includes("na")) game.carve(keeping.id, ["na", "sul"]);
    this.#experiment();

    for (const crystal of state.row) {
      const spell = spellOf(crystal.phrase);
      if (!crystal.awake || spell?.keep || spell?.reach) continue;
      const best = this.#best(crystal, state.glimmer * 0.1);
      const gain = this.#worth(crystal, best) / this.#worth(crystal, crystal.phrase);
      if (gain > 1.02) game.carve(crystal.id, best);
    }
  }

  /**
   * Buys small improvements, but saves up when the next find is nearly within reach. Goes for the
   * cheapest, the way people do, rather than the best.
   */
  #deepen(): void {
    const game = this.#game;
    for (let bought = true; bought;) {
      bought = false;
      const goal = game.nextFind?.cost ?? Infinity;
      const income = game.totalPerBeat;
      const awake = game.state.row.filter((crystal) => crystal.awake);
      const cheapest = awake.toSorted((a, b) => game.deepenCost(a) - game.deepenCost(b))[0];
      if (!cheapest) return;
      const cost = game.deepenCost(cheapest);
      const paysBack = cost / (income / cheapest.depth / awake.length || 1);
      const beatsToGoal = (goal - game.state.glimmer) / (income || 1);
      if (paysBack < Math.max(60, beatsToGoal)) bought = game.deepen(cheapest.id);
    }
  }

  /** Solves the verse: splits it into spells, and carves them along stones that touch. */
  #arrangeVerse(): void {
    const game = this.#game;
    if (game.canSing) return;
    const phrases = split(game.verse?.melody ?? [], game.phraseLength);
    const path = pathOf(game.board, phrases?.length ?? 0);
    if (!phrases || !path) return;
    for (const [index, place] of path.entries()) {
      const crystal = game.board.places[place];
      const phrase = phrases[index]!;
      if (crystal && phraseKey(crystal.phrase) !== phraseKey(phrase)) {
        game.carve(crystal.id, phrase);
      }
    }
  }
}

function split(melody: readonly RuneId[], most: number): RuneId[][] | null {
  if (melody.length === 0) return [];
  for (const length of [3, 2, 1]) {
    const phrase = melody.slice(0, length);
    if (length > most || phrase.length < length || !spellOf(phrase)) continue;
    const rest = split(melody.slice(length), most);
    if (rest) return [phrase, ...rest];
  }
  return null;
}

/** Any run of `length` stones that touch, starting as near the top left as it can. */
function pathOf(board: Board, length: number): number[] | null {
  const walk = (path: number[]): number[] | null => {
    if (path.length === length) return path;
    const last = path.at(-1)!;
    const next = board.rows > 1 ? besides(board, last) : last + 1 < board.columns ? [last + 1] : [];
    for (const place of next) {
      if (!board.places[place] || path.includes(place)) continue;
      const found = walk([...path, place]);
      if (found) return found;
    }
    return null;
  };
  for (const place of board.places.keys()) {
    const found = board.places[place] && walk([place]);
    if (found) return found;
  }
  return null;
}
