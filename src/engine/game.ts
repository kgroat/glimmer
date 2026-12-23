import { FINDS, type Find } from "../content/finds.ts";
import {
  type Message,
  MESSAGES,
  type MessageId,
  MISTAKES,
  TRY_LINES,
} from "../content/messages.ts";
import { phraseKey, readAloud, type RuneId, RUNES, WORKING_RUNES } from "../content/runes.ts";
import { FIZZLE_FALLBACK, FIZZLES, MAX_PHRASE, SPELLS } from "../content/spells.ts";
import { LEARNING, LINES, NOTES, STORY } from "../content/story.ts";
import { TUNING } from "../content/tuning.ts";
import { ARRIVALS, BRIGHTNESS, VERSES } from "../content/verses.ts";
import { formatNumber } from "./format.ts";
import { lightPerBeat, skyStrength, spellOf } from "./light.ts";
import {
  type Constellation,
  type Crystal,
  type GameState,
  type Legacy,
  newRun,
  STONE_ID,
} from "./state.ts";
import { matchVerse, type VerseMatch } from "./verse.ts";

/** Things the interface and the sound react to. The state alone says everything that matters. */
export type GameEvent =
  | { type: "message"; message: Message }
  | { type: "fired"; id: number }
  | { type: "kept"; hum: number }
  | { type: "traced"; id: number }
  | { type: "carved"; id: number }
  | { type: "deepened"; id: number }
  | { type: "fizzled"; id: number }
  | { type: "echoed"; id: number }
  | { type: "learned"; rune: RuneId }
  | { type: "found" }
  | { type: "sung"; row: readonly Crystal[]; constellation: Constellation };

const LINES_KEPT = 30;

/**
 * The rules. It knows nothing about the page or the clock on the wall: time only passes when
 * `update` says so, which is what lets tests and the pacing bot play hours in a moment.
 */
export class Game {
  readonly state: GameState;
  readonly #listeners = new Set<(event: GameEvent) => void>();
  readonly #random: () => number;

  constructor(state: GameState, random: () => number = Math.random) {
    this.state = state;
    this.#random = random;
    if (state.lines.length === 0) this.#tell(LINES.begin);
  }

  on(listener: (event: GameEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  has(flag: string): boolean {
    return flag in this.state.seen;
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
    this.#advance(Math.min(elapsedMs, TUNING.awayCapMs));
    const gathered = this.state.gathered - before;
    if (gathered < 1) return;
    this.#tell(LINES.away(formatNumber(gathered)));
    if (elapsedMs > TUNING.awayCapMs) this.#tell(LINES.asleep);
  }

  /** Light each crystal gathers every beat, by its place in the row. */
  get lightPerBeat(): number[] {
    const all = this.#found((find) => find.light).reduce((product, light) => product * light, 1);
    return lightPerBeat(this.state.row, { kel: skyStrength(this.state.sky), all });
  }

  get totalPerBeat(): number {
    return this.lightPerBeat.reduce((sum, light) => sum + light, 0);
  }

  get beatMs(): number {
    return this.#found((find) => find.beatMs).at(-1) ?? TUNING.beatMs;
  }

  /** Where the pulse goes next, so its sound can be scheduled before it happens. */
  get nextPulse(): number {
    return (this.state.pulse + 1) % this.state.row.length;
  }

  #advance(elapsedMs: number): void {
    const { state } = this;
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
    if (state.keptBeat < state.beats - 1) state.hum = Math.max(0, state.hum - 1);
    if (state.row.some((crystal) => crystal.awake)) {
      const light = this.lightPerBeat;
      for (const [index, crystal] of state.row.entries()) crystal.charge += light[index] ?? 0;

      state.pulse = this.nextPulse;
      const crystal = state.row[state.pulse];
      if (crystal?.awake) {
        this.#gather(crystal.charge);
        crystal.charge = 0;
        this.#emit({ type: "fired", id: crystal.id });
      }
      this.#study();
    }
    this.#echo();
    this.#starTries();
    this.#story();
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
    const note = NOTES[`learned:${rune}` as keyof typeof NOTES];
    if (note) this.#note(note);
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

  /** The star copies what the player carves, because copying is all it can do yet. */
  #echo(): void {
    const { state } = this;
    if (!state.echo || state.beats < state.echo.at) return;
    const blank = state.row.find(isBlank);
    if (!blank) return;
    blank.phrase = state.echo.phrase;
    blank.awake = true;
    state.echo = null;
    this.#emit({ type: "echoed", id: blank.id });
    this.#tell(this.has("echo") ? LINES.echoCarve : LINES.echoFirst);
    if (!this.has("echo")) this.#note(NOTES.echo);
    this.#flag("echo");
  }

  #echoCarving(phrase: readonly RuneId[]): void {
    const { state } = this;
    // The first echo is certain. It waits for the twins, so there's a blank stone to copy onto.
    const twins = state.row.some((crystal) => crystal.shape === "twin-right");
    const copies = this.has("echo") ? this.#random() < TUNING.echoCarveChance : twins;
    if (copies) state.echo = { phrase: [...phrase], at: state.beats + TUNING.echoDelayBeats };
  }

  /** Every so often the star tries a phrase of its own. Half of them are hints. */
  #starTries(): void {
    const { state } = this;
    if (!state.known.includes("ora")) return;
    state.nextTryMs ??= state.playedMs + TUNING.firstTryMs;
    if (state.playedMs < state.nextTryMs) return;
    state.nextTryMs = state.playedMs + TUNING.tryEveryMs;

    const readable = (phrase: readonly RuneId[]) =>
      phrase.every((rune) => state.known.includes(rune));
    const hints = Object.keys(SPELLS)
      .filter((key) => !state.spells.includes(key))
      .map((key) => key.split(" ") as RuneId[])
      .filter(readable);
    const mistakes = MISTAKES.filter(readable);
    const attempts = state.tries % 2 === 0 && hints.length > 0 ? hints : mistakes;
    const runes = this.#pick(attempts);
    state.tries++;
    if (runes) this.#speak({ runes, line: this.#pick(TRY_LINES) ?? "" });
  }

  // --- the story ------------------------------------------------------------------------------

  #story(): void {
    const { state } = this;
    for (const beat of STORY) {
      if (this.has(beat.id)) continue;
      if (beat.after) {
        const since = state.seen[beat.after[0]];
        if (since === undefined || state.beats < since + beat.after[1]) continue;
      }
      if (beat.when && !beat.when(state)) continue;
      this.#flag(beat.id);
      if (beat.line) this.#tell(beat.line);
      if (beat.says) this.#say(beat.says);
      if (beat.note) this.#note(beat.note);
    }

    if (!this.has("call") && this.#readyForCall()) {
      state.seen["found-all"] ??= state.beats;
      if (state.beats >= state.seen["found-all"] + TUNING.callDelayBeats) {
        this.#flag("call");
        this.#say("call");
        this.#note(NOTES.call);
      }
    }
    if (this.has("call") && !this.has("ready") && this.canSing) {
      this.#flag("ready");
      this.#tell(LINES.ready);
      this.#note(NOTES.ready);
    }
  }

  #readyForCall(): boolean {
    const { state } = this;
    return (
      state.finds >= FINDS.length &&
      WORKING_RUNES.every((rune) => state.known.includes(rune)) &&
      state.row.every((crystal) => crystal.awake)
    );
  }

  // --- polishing ------------------------------------------------------------------------------

  get polishPower(): number {
    const flat = this.#found((find) => find.polish).at(-1) ?? 1;
    const share = this.#found((find) => find.polishShare).at(-1) ?? 0;
    return flat + Math.floor(share * this.totalPerBeat);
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
      state.hum = Math.floor(state.hum / 2);
      return 1;
    }
    const beat = state.beats + (early ? 1 : 0);
    if (beat <= state.keptBeat) return 1;
    state.keptBeat = beat;
    state.hum = Math.min(this.humMax, state.hum + 1);
    this.#emit({ type: "kept", hum: state.hum });
    // Fast tapping hits a pulse now and then. Only a second one in a row counts as listening.
    if (state.hum > 1) this.#study(TUNING.inTimeStudy);
    return state.hum;
  }

  // --- the crystals ---------------------------------------------------------------------------

  get selected(): Crystal {
    return this.#crystal(this.state.selected) ?? this.#crystal(STONE_ID)!;
  }

  select(id: number): void {
    if (this.#crystal(id)) this.state.selected = id;
  }

  /** Puts a crystal at a new position, shifting the others along. */
  move(id: number, to: number): void {
    const { row } = this.state;
    const from = row.findIndex((crystal) => crystal.id === id);
    const target = Math.max(0, Math.min(row.length - 1, to));
    if (from < 0 || from === target) return;
    const [crystal] = row.splice(from, 1);
    row.splice(target, 0, crystal!);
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
    this.#tell(this.has("traced") ? LINES.tracedAgain : LINES.traced);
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
  ): "empty" | "same" | "dull" | "cost" | null {
    if (crystal.grime > 0 || isDormant(crystal)) return "dull";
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
    if (!this.has("carved")) this.#tell(LINES.carved);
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
    if (this.has("echo") && this.#random() < TUNING.echoDeepenChance) {
      const copy = this.#pick(this.state.row.filter((other) => other.awake && other !== crystal));
      if (copy) {
        copy.depth++;
        this.#tell(LINES.echoDeepen);
        this.#emit({ type: "echoed", id: copy.id });
      }
    }
    this.#story();
    return true;
  }

  // --- the riverbed ---------------------------------------------------------------------------

  /** The first look around, away from the stone. */
  look(): void {
    if (!this.has("look") || this.has("riverbed")) return;
    this.#flag("riverbed");
    this.#tell(LINES.riverbed);
  }

  get nextFind(): Find | undefined {
    return FINDS[this.state.finds];
  }

  /** The player has only two hands: every stone has to be cleaned and woken before the next one. */
  get handsFull(): boolean {
    return this.state.row.some((crystal) => crystal.grime > 0 || isDormant(crystal));
  }

  search(): boolean {
    const { state } = this;
    const find = this.nextFind;
    if (!find || !this.has("riverbed") || this.handsFull || !this.#spend(find.cost)) return false;
    state.finds++;
    this.#tell(find.line);
    if (find.flag) this.#flag(find.flag);
    for (const [index, found] of (find.crystals ?? []).entries()) {
      const id = state.nextId++;
      state.row.push({
        id,
        shape: found.shape,
        grime: found.grime,
        phrase: [...(found.phrase ?? [])],
        awake: false,
        trace: found.trace ?? 0,
        depth: 1,
        charge: 0,
        cleanLine: found.cleanLine,
      });
      if (index === 0) state.selected = id;
    }
    this.#emit({ type: "found" });
    return true;
  }

  // --- the verse ------------------------------------------------------------------------------

  get verse() {
    return VERSES[this.state.keeper - 1];
  }

  get verseMatch(): VerseMatch {
    return matchVerse(this.state.row, this.verse?.melody ?? []);
  }

  get canSing(): boolean {
    const { verse } = this;
    return !!verse && this.has("call") && this.verseMatch.length === verse.melody.length;
  }

  /** 1 to 5. Waiting longer before singing makes brighter stars. */
  get brightness(): number {
    const level = 2 + Math.floor(Math.log2(this.state.gathered / TUNING.brightnessBase));
    return Math.max(1, Math.min(BRIGHTNESS.length, level));
  }

  /**
   * Ends this Keeper's life. The crystals become stars, the first stone stays on the ground, and
   * only knowledge is passed on. The scene that shows it plays afterwards, from the event.
   */
  sing(): boolean {
    const { state } = this;
    if (!this.canSing) return false;
    const { row } = state;
    const constellation: Constellation = {
      verse: state.keeper,
      brightness: this.brightness,
      slots: row.length,
      stars: row.flatMap((crystal, slot) =>
        crystal.id === STONE_ID ? [] : [{ slot, phrase: crystal.phrase }],
      ),
    };
    const legacy: Legacy = {
      known: state.known,
      spells: state.spells,
      fizzles: state.fizzles,
      log: state.log,
      notes: state.notes,
      margins: state.margins,
      sky: [...state.sky, constellation],
    };
    Object.assign(state, newRun(), legacy, {
      keeper: state.keeper + 1,
      chapter: VERSES.length > state.keeper ? "playing" : "waiting",
    });
    this.#emit({ type: "sung", row, constellation });
    return true;
  }

  /** The next Keeper finds the stone. Called once the singing scene has played. */
  greet(): void {
    const arrival = ARRIVALS[this.state.keeper - 2];
    if (!arrival || this.has("greeted")) return;
    this.#flag("greeted");
    for (const line of arrival) this.#tell(line);
    this.#say("another");
  }

  // --- small things ---------------------------------------------------------------------------

  #crystal(id: number): Crystal | undefined {
    return this.state.row.find((crystal) => crystal.id === id);
  }

  /** Every value of one kind the riverbed has given so far, oldest first. */
  #found(read: (find: Find) => number | undefined): number[] {
    return FINDS.slice(0, this.state.finds)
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

  #tell(line: string | readonly RuneId[]): void {
    if (line.length === 0) return;
    this.state.lines.push(line);
    this.state.lines.splice(0, this.state.lines.length - LINES_KEPT);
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
