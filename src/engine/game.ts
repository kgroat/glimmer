import { type Chord, chordHints, type ChordId, CHORDS } from "../content/chords.ts";
import { HINTS, runesOf, spellOf } from "../content/grammar.ts";
import { ARRIVALS, BRIGHTNESS, KEEPER_NAMES, KEEPERS } from "../content/keepers/index.ts";
import type { Find, Keeper, Question } from "../content/keepers/types.ts";
import { LEARNING, LINES } from "../content/lines.ts";
import {
  type Message,
  MESSAGES,
  type MessageId,
  MISTAKES,
  TRY_LINES,
} from "../content/messages.ts";
import { phraseKey, readAloud, type RuneId, RUNES } from "../content/runes.ts";
import { fizzleLine, PHRASE_LENGTH, type Spell } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
import { type Board, boardOf, columnOf } from "./board.ts";
import { formatNumber } from "./format.ts";
import {
  chordOf,
  isClashing,
  lightPerBeat,
  skyCalm,
  skyHarmony,
  skyStrength,
  steadyLight,
  type Strength,
  sumOf,
  type Tension,
  tensionOf,
} from "./light.ts";
import {
  type Constellation,
  type Crystal,
  type GameState,
  type Lattice,
  type Legacy,
  type Line,
  newRun,
  STONE_ID,
} from "./state.ts";
import { matchVerse, type VerseMatch } from "./verse.ts";

/** Things the interface and the sound react to. The state alone says everything that matters. */
export type GameEvent =
  | { type: "message"; message: Message }
  | { type: "fired"; id: number; burst: boolean }
  | { type: "kept"; hum: number }
  | { type: "traced"; id: number }
  | { type: "carved"; id: number }
  | { type: "deepened"; id: number }
  | { type: "fizzled"; id: number }
  | { type: "echoed"; id: number }
  | { type: "learned"; rune: RuneId }
  | { type: "found" }
  | { type: "cracked"; id: number }
  | { type: "mended"; id: number }
  | { type: "chord"; chord: ChordId }
  | { type: "released"; glimmer: number }
  | { type: "sung"; board: Board; path: readonly number[]; constellation: Constellation };

const LINES_KEPT = 30;
/** A hint nobody has taken by now is left alone. It's still in the back of the notebook. */
const HINTS_REPEATED = 3;
/** About as many as the page has room for. */
const LINES_SEEN = 5;

/** How long a line from the margins can be before it's cut short. */
const MARGIN_LENGTH = 90;

/** What the board does every beat, before counting how much any stone has grown. */
interface Glow {
  readonly board: Board;
  /** For each place. */
  readonly light: readonly number[];
  readonly spells: readonly (Spell | undefined)[];
  readonly tension: readonly Tension[];
  /** Only the stones that keep or reach, and how much each one does. */
  readonly keep: readonly Part[];
  readonly reach: readonly Part[];
  /** Whether anything on the board can grow or strain at all. */
  readonly restless: boolean;
}

interface Part {
  readonly crystal: Crystal;
  readonly amount: number;
}

/** A stone about to sound, and how close it is to cracking. */
export interface Voice {
  readonly notes: readonly number[];
  readonly strain: number;
}

/**
 * The rules. It knows nothing about the page or the clock on the wall: time only passes when
 * `update` says so, which is what lets tests and the pacing bot play hours in a moment.
 */
export class Game {
  readonly state: GameState;
  readonly #listeners = new Set<(event: GameEvent) => void>();
  readonly #random: () => number;
  /** Kept from one beat to the next, so hours away don't take minutes to work out. */
  #glow: Glow | null = null;
  /** True while catching up on time the player wasn't there for. */
  #alone = false;

  constructor(state: GameState, random: () => number = Math.random) {
    this.state = state;
    this.#random = random;
    // A save that was waiting for a verse to be written carries on once it has been.
    if (state.chapter === "waiting" && this.keeper) state.chapter = "playing";
    // Everyone after the first is told how the stone was found instead, by `greet`.
    if (state.lines.length === 0 && state.keeper === 1) this.#tell(LINES.begin);
  }

  on(listener: (event: GameEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  has(flag: string): boolean {
    return flag in this.state.seen;
  }

  /** Whoever is holding the stone, or nobody if their verse isn't written yet. */
  get keeper(): Keeper | undefined {
    return KEEPERS[this.state.keeper - 1];
  }

  get board(): Board {
    return boardOf(this.state);
  }

  // --- time -----------------------------------------------------------------------------------

  /** Moves time along. A long gap means the player was away, and the stones only stay awake so long. */
  update(elapsedMs: number): void {
    if (this.state.chapter !== "playing" || elapsedMs <= 0) return;
    if (elapsedMs <= TUNING.awayAfterMs) {
      this.#advance(elapsedMs);
      return;
    }
    const { gathered: before, cracks } = this.state;
    const { awakeMs } = this;
    this.#alone = true;
    this.#advance(Math.min(elapsedMs, awakeMs));
    this.#alone = false;
    const gathered = this.state.gathered - before;
    if (gathered < 1) return;
    this.#tell(LINES.away(formatNumber(gathered)));
    if (this.state.cracks > cracks) this.#tell(LINES.crackedAway(this.state.cracks - cracks));
    if (elapsedMs > awakeMs) this.#tell(LINES.asleep);
  }

  /** How long the stones stay awake with nobody there. */
  get awakeMs(): number {
    const minutes = this.state.row.reduce(
      (sum, crystal) => sum + ((crystal.awake && spellOf(crystal.phrase)?.awake) || 0),
      0,
    );
    return Math.min(TUNING.awayMostMs, TUNING.awayCapMs + minutes * 60_000);
  }

  get #strength(): Strength {
    const { sky } = this.state;
    return {
      kel: skyStrength(sky),
      all: this.#found((find) => find.light).reduce((product, light) => product * light, 1),
      harmony: this.#found((find) => find.harmony).reduce(
        (sum, harmony) => sum + harmony,
        skyHarmony(sky),
      ),
    };
  }

  /** Light each place on the board gathers every beat. */
  get lightPerBeat(): number[] {
    return lightPerBeat(this.board, this.#strength);
  }

  /** What's pulling at the stone in each place, and what's calming it. */
  get tension(): Tension[] {
    const ease = this.#found((find) => find.strain).reduce((product, by) => product * by, 1);
    return tensionOf(this.board, ease * skyCalm(this.state.sky));
  }

  get totalPerBeat(): number {
    return this.lightPerBeat.reduce((sum, light) => sum + light, 0) * this.#surge;
  }

  get beatMs(): number {
    return this.#found((find) => find.beatMs).at(-1) ?? TUNING.beatMs;
  }

  /**
   * What will sound this many beats from now, so it can be scheduled before it happens: every stone
   * the pulse is about to pass.
   */
  soundsIn(beats: number): Voice[] {
    const { state, board } = this;
    const beat = state.beats + beats;
    if (this.#isDark(beat)) return [];
    return columnOf(board, (state.pulse + beats) % board.columns)
      .filter((crystal) => crystal.awake && crystal.restUntil <= beat)
      .map(({ phrase, strain }) => ({
        notes: spellOf(phrase)?.tune ?? phrase.flatMap((rune) => RUNES[rune].notes),
        strain,
      }));
  }

  /** The star getting carried away. Too much light for a moment, and then none. */
  get #surge(): number {
    const { surgeFrom, beats } = this.state;
    if (surgeFrom === null) return 1;
    return this.#isDark(beats) ? 0 : TUNING.surgeLight;
  }

  #isDark(beat: number): boolean {
    const { surgeFrom } = this.state;
    return surgeFrom !== null && beat >= surgeFrom + TUNING.surgeBeats;
  }

  /** Whether every stone has gone out for a moment. */
  get dark(): boolean {
    return this.#isDark(this.state.beats);
  }

  #advance(elapsedMs: number): void {
    const { state } = this;
    this.#glow = null;
    state.playedMs += elapsedMs;
    state.beatPhase += elapsedMs;
    while (state.beatPhase >= this.beatMs) {
      state.beatPhase -= this.beatMs;
      this.#beat();
    }
  }

  #beat(): void {
    const { state } = this;
    state.beats++;
    // The hum fades one step for every beat the player lets pass.
    if (state.keptBeat < state.beats - 1) {
      state.hum = Math.max(this.#humFloor, state.hum - 1);
    }
    if (
      state.surgeFrom !== null &&
      state.beats >= state.surgeFrom + TUNING.surgeBeats + TUNING.darkBeats
    ) {
      state.surgeFrom = null;
    }
    if (state.row.some((crystal) => crystal.awake)) {
      this.#shine();
      this.#study();
    }
    this.#remember();
    this.#echo();
    this.#starTries();
    this.#story();
  }

  /** Every stone gathers light, and the ones the pulse reaches let theirs go. */
  #shine(): void {
    const { state } = this;
    this.#glow ??= this.#measure();
    const { board, light: lights, spells, tension, keep, reach, restless } = this.#glow;
    const surge = this.#surge;
    let total = 0;
    for (const [place, light] of lights.entries()) {
      const crystal = board.places[place];
      if (!crystal || light === 0) continue;
      const gathered = light * crystal.swell * surge;
      crystal.charge += gathered;
      total += gathered;
    }

    const most = total * TUNING.keptBeats;
    if (state.kept < most) state.kept = Math.min(most, state.kept + total * grown(keep));

    state.pulse = (state.pulse + 1) % board.columns;
    const column = columnOf(board, state.pulse);
    if (!this.dark) {
      if (board.rows > 1) this.#listen(column);
      for (const crystal of column) this.#fire(crystal, column);
    }
    this.#reachOut(grown(reach));
    if (restless) this.#strain(board, spells, tension);
  }

  /** Stones that feed themselves grow a little, and every stone gets nearer to cracking, or further. */
  #strain(board: Board, spells: readonly (Spell | undefined)[], tension: readonly Tension[]): void {
    const guarded = this.#alone && spells.some((spell) => spell?.guard);
    for (const [place, crystal] of board.places.entries()) {
      if (!crystal?.awake) continue;
      const swell = spells[place]?.swell;
      if (swell && crystal.swell < swell.most) {
        crystal.swell = Math.min(swell.most, crystal.swell * (1 + swell.rate));
      }
      const { strain, calm } = tension[place]!;
      const pull = strain * (1 + (crystal.swell - 1) * TUNING.strainPerSwell);
      const change = pull - calm - (strain === 0 ? TUNING.strainRelax : 0);
      crystal.strain = Math.max(0, crystal.strain + change);
      if (guarded) crystal.strain = Math.min(0.95, crystal.strain);
      if (crystal.strain >= 0.5 && !this.#alone && !this.has("trembling")) {
        this.#flag("trembling");
        this.#tell(LINES.trembling);
      }
      if (crystal.strain >= 1) this.#crack(crystal);
    }
  }

  /** Too much. All the light in it leaks out, and it's dark until it's mended. */
  #crack(crystal: Crystal): void {
    const { state } = this;
    Object.assign(crystal, { cracked: true, awake: false, charge: 0, swell: 1, strain: 0 });
    this.#glow = null;
    state.cracks++;
    if (!this.has("cracked")) {
      this.#tell(this.keeper?.words.cracked ?? LINES.cracked);
    } else if (!this.#alone && !this.#justSaid(LINES.cracked, LINES_SEEN)) {
      this.#tell(LINES.cracked);
    }
    this.#flag("cracked");
    if (state.cracks === TUNING.cracksToNote) {
      this.#note(
        `"${readAloud(crystal.phrase)}" just cracked. that's three stones now. be careful.`,
      );
    }
    this.#emit({ type: "cracked", id: crystal.id });
  }

  mendCost(crystal: Crystal): number {
    const discount = this.#found((find) => find.mendCost).at(-1) ?? 1;
    const deeper = TUNING.deepenBase * TUNING.deepenGrowth ** (crystal.depth - 1);
    return Math.round(deeper * TUNING.mendShare * discount);
  }

  mend(id: number): boolean {
    const crystal = this.#crystal(id);
    if (!crystal?.cracked || !this.#spend(this.mendCost(crystal))) return false;
    Object.assign(crystal, { cracked: false, awake: true, restUntil: 0 });
    this.#glow = null;
    if (!this.#justSaid(LINES.mended, LINES_SEEN)) this.#tell(LINES.mended);
    this.#flag("mended");
    this.#emit({ type: "mended", id });
    return true;
  }

  /** Everything about the board that stays the same from beat to beat, until something changes. */
  #measure(): Glow {
    const { board, tension } = this;
    const spells = board.places.map((crystal) =>
      crystal?.awake ? spellOf(crystal.phrase) : undefined,
    );
    const partsOf = (read: (spell: Spell) => number | undefined, perDepth: number): Part[] =>
      board.places.flatMap((crystal, place) => {
        const amount = spells[place] && read(spells[place]);
        return crystal && amount
          ? [{ crystal, amount: amount * (1 + (crystal.depth - 1) * perDepth) }]
          : [];
      });
    return {
      board,
      light: steadyLight(board, this.#strength),
      spells,
      tension,
      keep: partsOf((spell) => spell.keep, TUNING.keepPerDepth),
      reach: partsOf((spell) => spell.reach, TUNING.reachPerDepth),
      restless:
        spells.some((spell) => spell?.swell) ||
        tension.some(({ strain }) => strain > 0) ||
        board.places.some((crystal) => crystal && crystal.strain > 0),
    };
  }

  #fire(crystal: Crystal, column: readonly Crystal[]): void {
    const { state } = this;
    if (!crystal.awake || crystal.restUntil > state.beats) return;
    const spell = spellOf(crystal.phrase);
    if (spell?.release) return this.#letGo(crystal, column);
    if (spell?.rest) crystal.restUntil = state.beats + spell.rest;
    this.#gather(crystal.charge);
    crystal.charge = 0;
    this.#emit({ type: "fired", id: crystal.id, burst: spell?.rest !== undefined });
  }

  /** `na sul`. The first mark is used up, and the stone goes back to keeping. */
  #letGo(crystal: Crystal, column: readonly Crystal[]): void {
    const { state } = this;
    const chord = this.state.lattice ? chordOf(column) : null;
    const wonder = chord === "wonder" ? CHORDS.wonder.release : 1;
    const glimmer = state.kept * wonder + crystal.charge;
    this.#gather(glimmer);
    state.kept = 0;
    crystal.charge = 0;
    crystal.phrase = crystal.phrase.slice(1);
    this.#glow = null;
    this.#tell(glimmer < 1 ? LINES.letGoOfNothing : LINES.letGo);
    this.#emit({ type: "released", glimmer });
    this.#emit({ type: "fired", id: crystal.id, burst: true });
  }

  #listen(column: readonly Crystal[]): void {
    const { chords } = this.state;
    if (!this.has("clash") && isClashing(column)) {
      this.#flag("clash");
      this.#tell(LINES.clash);
    }
    const chord = chordOf(column);
    if (!chord || chords.includes(chord)) return;
    chords.push(chord);
    this.#tell(LINES.chord(chord));
    this.#emit({ type: "chord", chord });
  }

  /** The lattice reaches for more: a stone if there's room for one, or else more room. */
  #reachOut(amount: number): void {
    const { state } = this;
    const reach = this.keeper?.place.reach;
    if (!state.lattice || !reach || amount === 0) return;
    state.reach += amount;
    if (state.reach < this.reachNeeded) return;
    state.reach -= this.reachNeeded;
    state.reached++;
    this.#glow = null;
    const { lattice } = state;
    if (lattice.cells.includes(null)) {
      const shapes = ["spire", "shard", "stone"] as const;
      this.#tell(reach.arriving[state.reached % reach.arriving.length]!);
      this.#addCrystal({
        shape: shapes[state.reached % shapes.length]!,
        // It picks up a little of what the stones already here have learned.
        depth: Math.max(1, Math.floor(Math.min(...state.row.map(({ depth }) => depth)) / 2)),
      });
    } else if (lattice.columns < reach.most.columns || lattice.rows < reach.most.rows) {
      const wider = lattice.columns <= lattice.rows && lattice.columns < reach.most.columns;
      state.lattice = resize(lattice, wider ? 1 : 0, wider ? 0 : 1);
      this.#tell(reach.grown);
    } else {
      this.#gather(this.totalPerBeat * TUNING.reachGift);
      if (!this.#justSaid(reach.nothing)) this.#tell(reach.nothing);
    }
    this.#emit({ type: "found" });
  }

  get reachNeeded(): number {
    return TUNING.reachBase * TUNING.reachGrowth ** this.state.reached;
  }

  get isReaching(): boolean {
    return sumOf(this.board, (spell) => spell.reach) > 0;
  }

  /** The player works out what a rune means by watching it work. */
  #study(beats = 1): void {
    const { state } = this;
    const watched = beats * this.#quirk.study;
    const atWork = new Set(state.row.flatMap((crystal) => (crystal.awake ? crystal.phrase : [])));
    for (const rune of atWork) {
      if (state.known.includes(rune)) continue;
      const studied = (state.study[rune] ?? 0) + watched;
      state.study[rune] = studied;
      if (studied >= (TUNING.studyBeats[rune] ?? 0)) this.#learn(rune);
    }
  }

  /** Earlier versions let the player carve over a mark they couldn't read. This gives it back. */
  #remember(): void {
    const { state } = this;
    if (state.finds === 0) return;
    for (const { crystals = [] } of this.keeper?.finds.slice(0, state.finds) ?? []) {
      for (const rune of crystals.flatMap(({ phrase = [] }) => phrase)) {
        if (state.known.includes(rune)) continue;
        if (state.row.some(({ phrase }) => phrase.includes(rune))) continue;
        this.#tell(LINES.remembered);
        this.#learn(rune);
      }
    }
  }

  #learn(rune: RuneId): void {
    this.state.known.push(rune);
    this.#flag(`learned:${rune}`);
    this.#emit({ type: "learned", rune });
    const line = LEARNING[rune];
    if (line) this.#tell(line);
    // Marks the player found already carved are spells they now know how to read.
    for (const crystal of this.state.row) {
      if (crystal.awake && crystal.phrase.every((known) => this.state.known.includes(known))) {
        this.#discover(crystal.phrase);
      }
    }
    this.#noteOn(`learned:${rune}`);
  }

  // --- the star -------------------------------------------------------------------------------

  #say(id: MessageId): void {
    this.#speak(MESSAGES[id]);
  }

  #speak(message: Message): void {
    this.state.log.push({ keeper: this.state.keeper, runes: message.runes });
    this.#tell(message.line);
    if (!message.glimpse) this.#tell(message.runes);
    this.#emit({ type: "message", message });
  }

  /** What the star is waiting to hear, if it has asked something. */
  get question(): Question | undefined {
    const { question } = this.state;
    return question === null ? undefined : this.keeper?.questions?.[question];
  }

  answer(index: number): void {
    const { state, question } = this;
    const answer = question?.answers[index];
    if (!question || !answer || state.question === null) return;
    const id = state.question;
    state.question = null;
    state.answers[id] = index;
    this.#tell(answer.line);
    for (const rune of question.teaches ?? []) this.#teach(rune);
    if (question.meaning) this.#tell(question.meaning);
    if (answer.says) this.#speak({ runes: answer.says, line: "" });
    this.#flag(`answered:${id}`);
  }

  /** The star thinks of something an earlier Keeper told it. */
  #recall(id: string): void {
    const memory = this.keeper?.memories?.[id];
    if (!memory) return;
    const line = memory.lines[this.state.answers[id] ?? -1] ?? memory.unanswered;
    this.#speak({ runes: memory.runes, line });
  }

  /** Reads out the last thing the player wrote for whoever came next. */
  #readMargins(): void {
    const { margins, keeper } = this.state;
    for (let writer = keeper - 1; writer > 0; writer--) {
      const text = (margins[writer] ?? "").replaceAll(/\s+/g, " ").trim();
      if (!text) continue;
      const short = text.length > MARGIN_LENGTH ? `${text.slice(0, MARGIN_LENGTH)}...` : text;
      return this.#tell(LINES.margin(KEEPER_NAMES[writer - 1]!, short.toLowerCase()));
    }
    this.#tell(LINES.noMargin);
  }

  /** Story runes aren't worked out by watching. They come clear when the story says so. */
  #teach(rune: RuneId): void {
    const { known } = this.state;
    if (known.includes(rune)) return;
    known.push(rune);
    this.#emit({ type: "learned", rune });
  }

  /** The star copies what the player carves, because copying is all it can do yet. */
  #echo(): void {
    const { state } = this;
    if (!state.echo || state.beats < state.echo.at) return;
    const blank = state.row.find(isBlank);
    if (!blank) return;
    blank.phrase = state.echo.phrase;
    blank.awake = true;
    state.echo = null;
    this.#glow = null;
    this.#emit({ type: "echoed", id: blank.id });
    this.#tell(this.has("echo") ? LINES.echoCarve : (this.keeper?.words.echo ?? LINES.echoCarve));
    if (!this.has("echo")) this.#noteOn("echo");
    this.#flag("echo");
  }

  #echoCarving(phrase: readonly RuneId[]): void {
    const { state } = this;
    // The first echo is certain. It waits for the twins, so there's a blank stone to copy onto.
    const twins = state.row.some((crystal) => crystal.shape === "twin-right");
    const copies = this.has("echo") ? this.#random() < this.#quirk.echoCarve : twins;
    if (copies) state.echo = { phrase: [...phrase], at: state.beats + TUNING.echoDelayBeats };
  }

  /** Every so often the star tries a phrase of its own. Half of them are hints. */
  #starTries(): void {
    const { state } = this;
    if (!state.known.includes("ora")) return;
    state.nextTryMs ??= state.playedMs + TUNING.firstTryMs;
    if (state.playedMs < state.nextTryMs) return;
    state.nextTryMs = state.playedMs + this.#quirk.tryEveryMs;

    const readable = (phrase: readonly RuneId[]) =>
      phrase.every((rune) => state.known.includes(rune));
    const hints = HINTS.filter((key) => !state.spells.includes(key))
      .map(runesOf)
      .filter((phrase) => phrase.length <= this.phraseLength && readable(phrase));
    const chords = (Object.keys(CHORDS) as ChordId[])
      .filter((id) => state.lattice && !state.chords.includes(id))
      .map((id): Chord => CHORDS[id])
      .filter(({ stones = 0 }) => (state.lattice?.rows ?? 0) >= stones)
      .map(({ runes }) => runes)
      .filter(readable);
    const said = new Map<string, number>();
    for (const { runes } of state.log) {
      said.set(runes.join(" "), (said.get(runes.join(" ")) ?? 0) + 1);
    }
    const timesSaid = (runes: readonly RuneId[]) => said.get(runes.join(" ")) ?? 0;
    const leastSaid = (phrases: readonly (readonly RuneId[])[]) => {
      const least = Math.min(...phrases.map(timesSaid));
      return this.#pick(phrases.filter((runes) => timesSaid(runes) === least));
    };
    state.tries++;
    const untaken = [...hints, ...chords].filter((runes) => timesSaid(runes) < HINTS_REPEATED);
    const hint = state.tries % 2 === 1 ? leastSaid(untaken) : undefined;
    const runes = hint ?? leastSaid(MISTAKES.filter(readable));
    if (!runes) return;
    const lines = hint && chords.includes(hint) ? chordHints(hint) : TRY_LINES;
    this.#speak({ runes, line: this.#pick(lines) ?? "" });
  }

  // --- the story ------------------------------------------------------------------------------

  #story(): void {
    const { state } = this;
    for (const beat of this.keeper?.story ?? []) {
      if (this.has(beat.id)) continue;
      if (beat.after) {
        const since = state.seen[beat.after[0]];
        if (since === undefined || state.beats < since + beat.after[1]) continue;
      }
      if (beat.when && !beat.when(state)) continue;
      this.#flag(beat.id);
      if (beat.line) this.#tell(beat.line);
      if (beat.says) this.#say(beat.says);
      if (beat.asks) this.#ask(beat.asks);
      if (beat.recalls) this.#recall(beat.recalls);
      if (beat.margins) this.#readMargins();
      if (beat.teaches) this.#teach(beat.teaches);
      if (beat.shows) this.#tell(beat.shows);
      if (beat.surge) state.surgeFrom = state.beats;
      if (beat.note) this.#note(beat.note);
    }

    if (!this.has("call") && this.#readyForCall()) {
      state.seen["found-all"] ??= state.beats;
      if (state.beats >= state.seen["found-all"] + TUNING.callDelayBeats) {
        this.#flag("call");
        if (this.verse) this.#say(this.verse.call);
        this.#noteOn("call");
      }
    }
    if (this.has("call") && !this.has("ready") && this.canSing) {
      this.#flag("ready");
      this.#tell(LINES.ready);
      this.#noteOn("ready");
    }
  }

  #ask(id: string): void {
    const question = this.keeper?.questions?.[id];
    if (!question) return;
    this.state.question = id;
    this.#speak({ runes: question.runes, line: question.line });
  }

  #readyForCall(): boolean {
    const { state } = this;
    return (
      this.keeper !== undefined &&
      state.finds >= this.keeper.finds.length &&
      this.keeper.verse.melody.every((rune) => state.known.includes(rune)) &&
      state.row.every((crystal) => crystal.awake || crystal.cracked)
    );
  }

  // --- polishing ------------------------------------------------------------------------------

  get polishPower(): number {
    const flat = this.#found((find) => find.polish).at(-1) ?? 1;
    const share = this.#found((find) => find.polishShare).at(-1) ?? 0;
    return (flat + Math.floor(share * this.totalPerBeat)) * this.#quirk.polish;
  }

  get #quirk() {
    return this.keeper?.quirk ?? KEEPERS[0]!.quirk;
  }

  get #humFloor(): number {
    return this.has("traced") ? this.#quirk.humFloor : 0;
  }

  get humMax(): number {
    return this.#found((find) => find.hum).at(-1) ?? TUNING.humMax;
  }

  polish(): void {
    const { state } = this;
    if (state.chapter !== "playing") return;
    state.polishes++;
    const strokes = this.#keepTime();
    this.#gather(this.polishPower * strokes);
    const crystal = this.selected;
    if (crystal.grime > 0) {
      crystal.grime = Math.max(0, crystal.grime - strokes);
      if (crystal.grime === 0) {
        this.#tell(crystal.cleanLine);
        // Marks with nothing to trace are the star's own work, and they're already awake.
        if (crystal.phrase.length > 0 && crystal.trace === 0) crystal.awake = true;
        // A copy that was waiting for a blank stone doesn't wait for the player to use it first.
        this.#echo();
      }
    }
    if (crystal.strain > 0) {
      crystal.strain = Math.max(0, crystal.strain - strokes * TUNING.polishCalm);
    }
    this.#story();
  }

  /**
   * How many strokes this polish is worth. One for each pulse makes the stones hum louder and
   * louder. A stroke between pulses throws them off, so holding the button never builds a hum.
   */
  #keepTime(): number {
    const { state } = this;
    if (!this.has("traced")) return 1;
    const phase = state.beatPhase / this.beatMs;
    const early = phase >= 1 - TUNING.inTime;
    if (!early && phase > TUNING.inTime) {
      state.hum = Math.max(this.#humFloor, Math.floor(state.hum / 2));
      return 1;
    }
    const beat = state.beats + (early ? 1 : 0);
    if (beat <= state.keptBeat) return 1;
    state.keptBeat = beat;
    state.hum = Math.min(this.humMax, state.hum + 1);
    this.#emit({ type: "kept", hum: state.hum });
    // Fast tapping hits a pulse now and then. Only a second one in a row counts as listening.
    if (state.hum > this.#humFloor + 1) this.#study(TUNING.inTimeStudy);
    return state.hum;
  }

  // --- the crystals ---------------------------------------------------------------------------

  get selected(): Crystal {
    return this.#crystal(this.state.selected) ?? this.#crystal(STONE_ID)!;
  }

  select(id: number): void {
    if (this.#crystal(id)) this.state.selected = id;
  }

  /**
   * Puts a crystal at a new place on the board. In a row, the others shift along to make room. On a
   * lattice, whatever was there swaps with it.
   */
  move(id: number, to: number): void {
    const { row, lattice } = this.state;
    if (lattice) {
      const from = lattice.cells.indexOf(id);
      if (from < 0 || from === to || to < 0 || to >= lattice.cells.length) return;
      lattice.cells[from] = lattice.cells[to]!;
      lattice.cells[to] = id;
    } else {
      const from = row.findIndex((crystal) => crystal.id === id);
      const target = Math.max(0, Math.min(row.length - 1, to));
      if (from < 0 || from === target) return;
      const [crystal] = row.splice(from, 1);
      row.splice(target, 0, crystal!);
    }
    this.#story();
  }

  traceCost(crystal: Crystal): number {
    return crystal.id === STONE_ID ? (this.keeper?.firstTrace ?? 0) : crystal.trace;
  }

  trace(id: number): boolean {
    const crystal = this.#crystal(id);
    if (!crystal || !isDormant(crystal)) return false;
    if (crystal.id === STONE_ID && !this.has("mark")) return false;
    if (!this.#spend(this.traceCost(crystal))) return false;
    crystal.awake = true;
    // The first beat starts from the moment of waking, so the stone answers right away.
    if (!this.has("traced")) this.state.beatPhase = 0;
    this.#tell((!this.has("traced") && this.keeper?.words.traced) || LINES.tracedAgain);
    this.#flag("traced");
    this.#emit({ type: "traced", id });
    return true;
  }

  /** How many marks fit on one stone. */
  get phraseLength(): number {
    return this.#found((find) => find.marks).at(-1) ?? PHRASE_LENGTH;
  }

  /** Whether this Keeper gets the first try of this phrase for less. */
  isTrial(phrase: readonly RuneId[]): boolean {
    const key = phraseKey(phrase);
    const { spells, fizzles } = this.state;
    return this.#quirk.trial < 1 && !spells.includes(key) && !fizzles.includes(key);
  }

  carveCost(phrase: readonly RuneId[]): number {
    const cost = phrase.reduce((sum, rune) => sum + RUNES[rune].cost, 0);
    return this.isTrial(phrase) ? Math.ceil(cost * this.#quirk.trial) : cost;
  }

  /** What stands in the way of carving this phrase here, or `null` if nothing does. */
  carveProblem(
    crystal: Crystal,
    phrase: readonly RuneId[],
  ): "empty" | "same" | "dull" | "unread" | "cost" | null {
    if (crystal.grime > 0 || crystal.cracked || isDormant(crystal)) return "dull";
    // Some marks are only ever found once. Carving over one too soon would lose it for good.
    if (!crystal.phrase.every((rune) => this.state.known.includes(rune))) return "unread";
    if (phrase.length === 0 || phrase.length > this.phraseLength) return "empty";
    if (phraseKey(crystal.phrase) === phraseKey(phrase)) return "same";
    if (this.state.glimmer < this.carveCost(phrase)) return "cost";
    return null;
  }

  carve(id: number, phrase: readonly RuneId[]): "carved" | "fizzled" | null {
    const { state } = this;
    const crystal = this.#crystal(id);
    if (!crystal || !phrase.every((rune) => state.known.includes(rune))) return null;
    if (this.carveProblem(crystal, phrase)) return null;
    const cost = this.carveCost(phrase);
    this.#spend(cost);

    if (!spellOf(phrase)) {
      const key = phraseKey(phrase);
      state.glimmer += Math.floor(cost * TUNING.fizzleRefund);
      if (!state.fizzles.includes(key)) {
        state.fizzles.push(key);
        this.#note(`"${readAloud(phrase)}" does nothing. half the light came back.`);
      }
      this.#tell(fizzleLine(key));
      this.#emit({ type: "fizzled", id });
      return "fizzled";
    }

    const wasBlank = crystal.phrase.length === 0;
    // New marks start over. Whatever it had grown into, or was straining at, is gone.
    Object.assign(crystal, {
      phrase: [...phrase],
      awake: true,
      restUntil: 0,
      swell: 1,
      strain: 0,
    });
    state.carving = [...phrase];
    if (!this.has("carved") && this.keeper) this.#tell(this.keeper.words.carved);
    this.#flag("carved");
    this.#discover(phrase);
    this.#emit({ type: "carved", id });
    if (wasBlank) this.#echoCarving(phrase);
    this.#story();
    return "carved";
  }

  deepenCost(crystal: Crystal): number {
    const discount = this.#found((find) => find.deepenCost).at(-1) ?? 1;
    return Math.round(TUNING.deepenBase * TUNING.deepenGrowth ** (crystal.depth - 1) * discount);
  }

  deepen(id: number): boolean {
    const crystal = this.#crystal(id);
    if (!crystal?.awake || !this.has("deepen")) return false;
    if (!this.#spend(this.deepenCost(crystal))) return false;
    crystal.depth++;
    this.#emit({ type: "deepened", id });
    if (this.has("echo") && this.#random() < this.#quirk.echoDeepen) {
      const copy = this.#pick(this.state.row.filter((other) => other.awake && other !== crystal));
      if (copy) {
        copy.depth++;
        // It happens often, and only needs saying now and then.
        if (!this.#justSaid(LINES.echoDeepen)) this.#tell(LINES.echoDeepen);
        this.#emit({ type: "echoed", id: copy.id });
      }
    }
    this.#story();
    return true;
  }

  /** Whether the player can go over a whole column at once. */
  get hasComb(): boolean {
    return this.state.lattice !== null && this.#found((find) => find.comb).length > 0;
  }

  /** Whether the player can go over every stone at once. */
  get hasRoller(): boolean {
    return this.hasComb && this.#found((find) => find.comb).includes("all");
  }

  /** What the stamp would carve, if there is one and it has anything to say. */
  get stamp(): readonly RuneId[] | null {
    const { carving } = this.state;
    return carving.length > 0 && this.#found((find) => find.stamp).length > 0 ? carving : null;
  }

  /** The awake stones in the same column as this one. */
  columnWith(crystal: Crystal): Crystal[] {
    const { board } = this;
    const place = board.places.indexOf(crystal);
    return columnOf(board, place % board.columns).filter(({ awake }) => awake);
  }

  /** Every stone that's awake. */
  get allAwake(): Crystal[] {
    return this.state.row.filter(({ awake }) => awake);
  }

  costOfAll(crystals: readonly Crystal[]): number {
    return crystals.reduce((sum, crystal) => sum + this.deepenCost(crystal), 0);
  }

  deepenColumn(id: number): boolean {
    const crystal = this.#crystal(id);
    return !!crystal && this.hasComb && this.#deepenAll(this.columnWith(crystal));
  }

  deepenEverything(): boolean {
    return this.hasRoller && this.#deepenAll(this.allAwake);
  }

  #deepenAll(crystals: readonly Crystal[]): boolean {
    if (this.state.glimmer < this.costOfAll(crystals)) return false;
    // The star might deepen one of them partway through, so each one is only gone over if it can be.
    return crystals.filter((crystal) => this.deepen(crystal.id)).length > 0;
  }

  // --- finding stones ---------------------------------------------------------------------------

  /** The first look around, away from the stone. */
  look(): void {
    if (!this.has("look") || this.has("outside") || !this.keeper) return;
    this.#flag("outside");
    this.#tell(this.keeper.place.arrive);
  }

  get nextFind(): Find | undefined {
    return this.keeper?.finds[this.state.finds];
  }

  /** The player has only two hands: every stone has to be cleaned and woken before the next one. */
  get handsFull(): boolean {
    return this.state.row.some((crystal) => crystal.grime > 0 || isDormant(crystal));
  }

  /** A stone on a lattice needs somewhere to sit. In a row, there's always room at the end. */
  get hasRoom(): boolean {
    const { lattice } = this.state;
    const needed = this.nextFind?.crystals?.length ?? 0;
    return !lattice || lattice.cells.filter((cell) => cell === null).length >= needed;
  }

  search(): boolean {
    const { state } = this;
    const find = this.nextFind;
    if (!find || !this.has("outside") || this.handsFull || !this.hasRoom) return false;
    if (!this.#spend(find.cost)) return false;
    state.finds++;
    this.#tell(find.line);
    if (find.flag) this.#flag(find.flag);
    if (find.lattice) this.#spread(find.lattice.columns, find.lattice.rows);
    for (const [index, found] of (find.crystals ?? []).entries()) {
      const id = this.#addCrystal({ ...found, phrase: [...(found.phrase ?? [])] });
      if (index === 0) state.selected = id;
    }
    this.#emit({ type: "found" });
    return true;
  }

  #addCrystal(found: Partial<Crystal> & Pick<Crystal, "shape">): number {
    const { state } = this;
    const crystal: Crystal = {
      id: state.nextId++,
      grime: 0,
      phrase: [],
      awake: false,
      trace: 0,
      depth: 1,
      charge: 0,
      restUntil: 0,
      swell: 1,
      strain: 0,
      cracked: false,
      cleanLine: "",
      ...found,
    };
    state.row.push(crystal);
    if (state.lattice) state.lattice.cells[state.lattice.cells.indexOf(null)] = crystal.id;
    return crystal.id;
  }

  /** Sets the row out on a lattice, in the order it was in. */
  #spread(columns: number, rows: number): void {
    const { state } = this;
    const ids = state.row.map(({ id }) => id);
    const cells = Array.from({ length: columns * rows }, (_, cell) => ids[cell] ?? null);
    state.lattice = { columns, rows, cells };
    state.pulse = 0;
  }

  // --- the verse ------------------------------------------------------------------------------

  get verse() {
    return this.keeper?.verse;
  }

  get verseMatch(): VerseMatch {
    return matchVerse(this.board, this.verse?.melody ?? []);
  }

  get canSing(): boolean {
    const { verse } = this;
    return !!verse && this.has("call") && this.verseMatch.length === verse.melody.length;
  }

  /** 1 to 5. Waiting longer before singing makes brighter stars. */
  get brightness(): number {
    const { brightnessBase = 1 } = this.verse ?? {};
    const level = 2 + Math.floor(Math.log2(this.state.gathered / brightnessBase));
    return Math.max(1, Math.min(BRIGHTNESS.length, level));
  }

  /**
   * Ends this Keeper's life. The crystals become stars, the first stone stays on the ground, and
   * only knowledge is passed on. The scene that shows it plays afterwards, from the event.
   */
  sing(): boolean {
    const { state, board } = this;
    if (!this.canSing) return false;
    const path = this.verseMatch.places;
    const constellation: Constellation = {
      verse: state.keeper,
      brightness: this.brightness,
      slots: board.places.length,
      rows: board.rows,
      stars: board.places.flatMap((crystal, slot) =>
        !crystal || crystal.id === STONE_ID ? [] : [{ slot, phrase: crystal.phrase }],
      ),
    };
    const legacy: Legacy = {
      known: state.known,
      spells: state.spells,
      fizzles: state.fizzles,
      chords: state.chords,
      answers: state.answers,
      log: state.log,
      notes: state.notes,
      margins: state.margins,
      sky: [...state.sky, constellation],
    };
    Object.assign(state, newRun(), legacy, {
      keeper: state.keeper + 1,
      chapter: KEEPERS.length > state.keeper ? "playing" : "waiting",
    });
    this.#emit({ type: "sung", board, path, constellation });
    return true;
  }

  /** The next Keeper finds the stone. Called once the singing scene has played. */
  greet(): void {
    const arrival = ARRIVALS[this.state.keeper - 2];
    if (!arrival || this.has("greeted")) return;
    this.#flag("greeted");
    for (const line of arrival.lines) this.#tell(line);
    this.#speak(arrival.says);
  }

  // --- small things ---------------------------------------------------------------------------

  #crystal(id: number): Crystal | undefined {
    return this.state.row.find((crystal) => crystal.id === id);
  }

  /** Every value of one kind this Keeper has found so far, oldest first. */
  #found<T>(read: (find: Find) => T | undefined): T[] {
    return (this.keeper?.finds ?? [])
      .slice(0, this.state.finds)
      .map(read)
      .filter((value) => value !== undefined);
  }

  #gather(glimmer: number): void {
    this.state.glimmer += glimmer;
    this.state.gathered += glimmer;
  }

  #spend(glimmer: number): boolean {
    if (this.state.glimmer < glimmer) return false;
    this.state.glimmer -= glimmer;
    return true;
  }

  #discover(phrase: readonly RuneId[]): void {
    const key = phraseKey(phrase);
    if (spellOf(phrase) && !this.state.spells.includes(key)) this.state.spells.push(key);
  }

  #flag(flag: string): void {
    this.state.seen[flag] ??= this.state.beats;
  }

  #tell(line: Line): void {
    if (line.length === 0) return;
    this.state.lines.push(line);
    this.state.lines.splice(0, this.state.lines.length - LINES_KEPT);
  }

  /** Things that happen often only need saying now and then. */
  #justSaid(line: Line, within = LINES_KEPT): boolean {
    return this.state.lines.slice(-within).includes(line);
  }

  /** Writes what this Keeper would write about something, if anything. */
  #noteOn(subject: string): void {
    const note = this.keeper?.words.notes[subject];
    if (note) this.#note(note);
  }

  #note(text: string): void {
    this.state.notes.push({ keeper: this.state.keeper, text });
  }

  #pick<T>(from: readonly T[]): T | undefined {
    return from[Math.floor(this.#random() * from.length)];
  }

  #emit(event: GameEvent): void {
    for (const listener of this.#listeners) listener(event);
  }
}

export const isBlank = (crystal: Crystal): boolean =>
  crystal.grime === 0 && crystal.phrase.length === 0;

/** Clean, with marks nobody has traced yet. */
export const isDormant = (crystal: Crystal): boolean =>
  crystal.grime === 0 && crystal.phrase.length > 0 && !crystal.awake && !crystal.cracked;

/** Adds up what some stones do, counting how much each one has grown. */
const grown = (parts: readonly Part[]): number =>
  parts.reduce((sum, { crystal, amount }) => sum + amount * crystal.swell, 0);

function resize({ columns, rows, cells }: Lattice, addColumns: number, addRows: number): Lattice {
  const wide = columns + addColumns;
  const tall = rows + addRows;
  const next = Array.from({ length: wide * tall }, (_, cell) => {
    const column = cell % wide;
    const row = Math.floor(cell / wide);
    return column < columns && row < rows ? (cells[row * columns + column] ?? null) : null;
  });
  return { columns: wide, rows: tall, cells: next };
}
