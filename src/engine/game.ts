import { CHORD_HINTS, type ChordId, CHORDS } from "../content/chords.ts";
import { ARRIVALS, BRIGHTNESS, KEEPERS } from "../content/keepers/index.ts";
import type { Find, Keeper, Question } from "../content/keepers/types.ts";
import { ARRIVING_STONES, LEARNING, LINES } from "../content/lines.ts";
import {
  type Message,
  MESSAGES,
  type MessageId,
  MISTAKES,
  TRY_LINES,
} from "../content/messages.ts";
import { phraseKey, readAloud, type RuneId, RUNES } from "../content/runes.ts";
import { FIZZLE_FALLBACK, FIZZLES, MAX_PHRASE, SPELLS } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
import { type Board, boardOf, columnOf } from "./board.ts";
import { formatNumber } from "./format.ts";
import { chordOf, lightPerBeat, skyHarmony, skyStrength, spellOf, sumOf } from "./light.ts";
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
  | { type: "chord"; chord: ChordId }
  | { type: "released"; glimmer: number }
  | { type: "sung"; board: Board; path: readonly number[]; constellation: Constellation };

const LINES_KEPT = 30;

/** What the board does every beat. */
interface Glow {
  readonly board: Board;
  /** Light for each place. */
  readonly light: readonly number[];
  /** Share of all of it that's kept. */
  readonly keep: number;
  readonly reach: number;
}

/** As far as the lattice reaches before the later verses. */
const MOST_COLUMNS = 5;
const MOST_ROWS = 4;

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
    const before = this.state.gathered;
    const { awakeMs } = this;
    this.#advance(Math.min(elapsedMs, awakeMs));
    const gathered = this.state.gathered - before;
    if (gathered < 1) return;
    this.#tell(LINES.away(formatNumber(gathered)));
    if (elapsedMs > awakeMs) this.#tell(LINES.asleep);
  }

  /** How long the stones stay awake with nobody there. */
  get awakeMs(): number {
    const minutes = sumOf(this.board, (spell) => spell.awake);
    return Math.min(TUNING.awayMostMs, TUNING.awayCapMs + minutes * 60_000);
  }

  /** Light each place on the board gathers every beat. */
  get lightPerBeat(): number[] {
    const { sky } = this.state;
    return lightPerBeat(this.board, {
      kel: skyStrength(sky),
      all: this.#found((find) => find.light).reduce((product, light) => product * light, 1),
      harmony: this.#found((find) => find.harmony).reduce(
        (sum, harmony) => sum + harmony,
        skyHarmony(sky),
      ),
    });
  }

  get totalPerBeat(): number {
    return this.lightPerBeat.reduce((sum, light) => sum + light, 0) * this.#surge;
  }

  get beatMs(): number {
    return this.#found((find) => find.beatMs).at(-1) ?? TUNING.beatMs;
  }

  /**
   * What will sound this many beats from now, so it can be scheduled before it happens: the phrase
   * of every stone the pulse is about to pass.
   */
  soundsIn(beats: number): (readonly RuneId[])[] {
    const { state, board } = this;
    const beat = state.beats + beats;
    if (this.#isDark(beat)) return [];
    return columnOf(board, (state.pulse + beats) % board.columns)
      .filter((crystal) => crystal.awake && crystal.restUntil <= beat)
      .map((crystal) => crystal.phrase);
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
    const { board, light: lights, keep, reach } = this.#glow;
    const surge = this.#surge;
    let total = 0;
    for (const [place, light] of lights.entries()) {
      const crystal = board.places[place];
      if (crystal) crystal.charge += light * surge;
      total += light * surge;
    }

    const most = total * TUNING.keptBeats;
    if (state.kept < most) state.kept = Math.min(most, state.kept + total * keep);

    state.pulse = (state.pulse + 1) % board.columns;
    const column = columnOf(board, state.pulse);
    if (!this.dark) {
      if (board.rows > 1) this.#hearChord(column);
      for (const crystal of column) this.#fire(crystal, column);
    }
    this.#reachOut(reach);
  }

  /** Everything about the board that stays the same from beat to beat, until something changes. */
  #measure(): Glow {
    const { board } = this;
    return {
      board,
      light: this.lightPerBeat,
      keep: sumOf(board, (spell) => spell.keep, TUNING.keepPerDepth),
      reach: sumOf(board, (spell) => spell.reach, TUNING.reachPerDepth),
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

  #hearChord(column: readonly Crystal[]): void {
    const { chords } = this.state;
    const chord = chordOf(column);
    if (!chord || chords.includes(chord)) return;
    chords.push(chord);
    this.#tell(LINES.chord(chord));
    this.#emit({ type: "chord", chord });
  }

  /** The lattice reaches for more: a stone if there's room for one, or else more room. */
  #reachOut(amount: number): void {
    const { state } = this;
    if (!state.lattice || amount === 0) return;
    state.reach += amount;
    if (state.reach < this.reachNeeded) return;
    state.reach -= this.reachNeeded;
    state.reached++;
    this.#glow = null;
    const { lattice } = state;
    if (lattice.cells.includes(null)) {
      const shapes = ["spire", "shard", "stone"] as const;
      this.#tell(ARRIVING_STONES[state.reached % ARRIVING_STONES.length]!);
      this.#addCrystal({
        shape: shapes[state.reached % shapes.length]!,
        // It picks up a little of what the stones already here have learned.
        depth: Math.max(1, Math.floor(Math.min(...state.row.map(({ depth }) => depth)) / 2)),
      });
    } else if (lattice.columns < MOST_COLUMNS || lattice.rows < MOST_ROWS) {
      const wider = lattice.columns <= lattice.rows && lattice.columns < MOST_COLUMNS;
      state.lattice = resize(lattice, wider ? 1 : 0, wider ? 0 : 1);
      this.#tell(LINES.grown);
    } else {
      this.#gather(this.totalPerBeat * TUNING.reachGift);
      this.#tell(LINES.reachedNothing);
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
  #study(watched = 1): void {
    const { state } = this;
    const atWork = new Set(state.row.flatMap((crystal) => (crystal.awake ? crystal.phrase : [])));
    for (const rune of atWork) {
      if (state.known.includes(rune)) continue;
      const beats = (state.study[rune] ?? 0) + watched;
      state.study[rune] = beats;
      if (beats >= (TUNING.studyBeats[rune] ?? 0)) this.#learn(rune);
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
    this.#flag(`answered:${id}`);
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
    const hints = Object.keys(SPELLS)
      .filter((key) => !state.spells.includes(key))
      .map((key) => key.split(" ") as RuneId[])
      .filter(readable);
    const chords = (Object.keys(CHORDS) as ChordId[])
      .filter((chord) => state.lattice && !state.chords.includes(chord))
      .map((chord): readonly RuneId[] => CHORDS[chord].runes)
      .filter(readable);
    state.tries++;
    if (state.tries % 2 === 0 || hints.length + chords.length === 0) {
      const mistakes = MISTAKES.filter(readable);
      const said = new Set(state.log.map((entry) => entry.runes.join(" ")));
      const fresh = mistakes.filter((runes) => !said.has(runes.join(" ")));
      const runes = this.#pick(fresh.length > 0 ? fresh : mistakes);
      if (runes) this.#speak({ runes, line: this.#pick(TRY_LINES) ?? "" });
      return;
    }
    const runes = this.#pick([...hints, ...chords])!;
    const lines = runes.length > MAX_PHRASE ? CHORD_HINTS : TRY_LINES;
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
      state.row.every((crystal) => crystal.awake)
    );
  }

  // --- polishing ------------------------------------------------------------------------------

  get polishPower(): number {
    const flat = this.#found((find) => find.polish).at(-1) ?? 1;
    const share = this.#found((find) => find.polishShare).at(-1) ?? 0;
    return flat + Math.floor(share * this.totalPerBeat);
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
    return crystal.id === STONE_ID ? TUNING.firstTrace : crystal.trace;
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

  carveCost(phrase: readonly RuneId[]): number {
    return phrase.reduce((sum, rune) => sum + RUNES[rune].cost, 0);
  }

  /** What stands in the way of carving this phrase here, or `null` if nothing does. */
  carveProblem(
    crystal: Crystal,
    phrase: readonly RuneId[],
  ): "empty" | "same" | "dull" | "unread" | "cost" | null {
    if (crystal.grime > 0 || isDormant(crystal)) return "dull";
    // Some marks are only ever found once. Carving over one too soon would lose it for good.
    if (!crystal.phrase.every((rune) => this.state.known.includes(rune))) return "unread";
    if (phrase.length === 0 || phrase.length > MAX_PHRASE) return "empty";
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
      this.#tell(FIZZLES[key] ?? FIZZLE_FALLBACK);
      this.#emit({ type: "fizzled", id });
      return "fizzled";
    }

    const wasBlank = crystal.phrase.length === 0;
    crystal.phrase = [...phrase];
    crystal.awake = true;
    crystal.restUntil = 0;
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
        if (!this.state.lines.includes(LINES.echoDeepen)) this.#tell(LINES.echoDeepen);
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

  /** The awake stones in the same column as this one. */
  columnWith(crystal: Crystal): Crystal[] {
    const { board } = this;
    const place = board.places.indexOf(crystal);
    return columnOf(board, place % board.columns).filter(({ awake }) => awake);
  }

  columnCost(crystal: Crystal): number {
    return this.columnWith(crystal).reduce((sum, other) => sum + this.deepenCost(other), 0);
  }

  deepenColumn(id: number): boolean {
    const crystal = this.#crystal(id);
    if (!crystal || !this.hasComb || this.state.glimmer < this.columnCost(crystal)) return false;
    // The star might deepen one of them partway through, so each one is only gone over if it can be.
    return this.columnWith(crystal).filter((other) => this.deepen(other.id)).length > 0;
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
    if (SPELLS[key] && !this.state.spells.includes(key)) this.state.spells.push(key);
  }

  #flag(flag: string): void {
    this.state.seen[flag] ??= this.state.beats;
  }

  #tell(line: Line): void {
    if (line.length === 0) return;
    this.state.lines.push(line);
    this.state.lines.splice(0, this.state.lines.length - LINES_KEPT);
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
  crystal.grime === 0 && crystal.phrase.length > 0 && !crystal.awake;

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
