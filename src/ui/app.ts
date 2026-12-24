import type { Sound } from "../audio/sound.ts";
import { CHORDS } from "../content/chords.ts";
import type { Message } from "../content/messages.ts";
import type { RuneId, Word } from "../content/runes.ts";
import { formatNumber, formatRate } from "../engine/format.ts";
import type { Game } from "../engine/game.ts";
import { actions } from "./actions.ts";
import type { Context, Panel } from "./context.ts";
import { crystalPanel } from "./crystal.ts";
import { el, setText, show } from "./dom.ts";
import { feed } from "./feed.ts";
import { notebook } from "./notebook.ts";
import { options } from "./options.ts";
import { glyph } from "./pixels.ts";
import { place } from "./place.ts";
import { question } from "./question.ts";
import { isCalm, type Settings } from "./settings.ts";
import { playSinging } from "./singing.ts";
import { sky } from "./sky.ts";
import { stones } from "./stones.ts";
import { versePanel } from "./verse.ts";
import { waiting } from "./waiting.ts";

const FRAME_MS = 50;
/** Notes are handed to the browser this far ahead, so the pulse stays steady. */
const LOOKAHEAD_MS = 160;
const GLIMPSE_MS = 1_100;

export class App {
  /** The developer panel can make time run faster, scenes included. */
  speed = 1;

  readonly #game: Game;
  readonly #sound: Sound;
  readonly #settings: Settings;
  readonly #panels: readonly Panel[];
  readonly #sky = sky();
  readonly #glimpse = el("div", { class: "glimpse", aria: { hidden: "true" } });
  #lastFrame = Date.now();
  /** The last beat whose sound has been scheduled. */
  #heard = 0;
  #scene = false;

  constructor(game: Game, sound: Sound, settings: Settings) {
    this.#game = game;
    this.#sound = sound;
    this.#settings = settings;
    this.#heard = game.state.beats;

    const context: Context = { game, sound, settings, refresh: () => this.#render() };
    const board = stones(context);
    const playing = (panel: Panel): Panel => ({
      element: panel.element,
      render() {
        if (game.state.chapter === "playing") panel.render();
        else show(panel.element, false);
      },
    });
    this.#panels = [
      playing(counter(context)),
      feed(context),
      playing(actions(context)),
      playing(question(context)),
      playing(board),
      playing(crystalPanel(context)),
      playing(versePanel(context)),
      playing(place(context)),
      waiting(context),
      notebook(context),
      options(context),
    ];

    const main = el("main", {}, ...this.#panels.map((panel) => panel.element));
    main.children[2]?.after(this.#glimpse);
    document.body.append(this.#sky.element, main);

    game.on((event) => {
      if (event.type === "fired") board.flash(event.id, event.burst);
      if (event.type === "released") sound.released();
      if (event.type === "cracked") sound.cracked();
      if (event.type === "mended") sound.mended();
      if (event.type === "chord") sound.chord(CHORDS[event.chord].runes);
      if (event.type === "message") this.#hear(event.message);
      if (event.type === "kept") sound.kept(event.hum);
      if (event.type === "learned") sound.learned(event.rune);
      if (event.type === "fizzled") sound.fizzled();
      if (event.type === "traced" || event.type === "carved") {
        const crystal = game.state.row.find(({ id }) => id === event.id);
        if (crystal && event.type === "carved") sound.carved(crystal.phrase);
        if (crystal && event.type === "traced") sound.phrase(crystal.phrase);
      }
      if (event.type === "echoed") {
        const crystal = game.state.row.find(({ id }) => id === event.id);
        if (crystal) sound.speak(crystal.phrase);
      }
      if (event.type === "sung") void this.sing(event);
    });
  }

  start(): void {
    // Closing the page during the singing scene skips the rest of it, never the arrival.
    this.#game.greet();
    this.#render();
    setInterval(() => this.#frame(), FRAME_MS);
  }

  /** Plays the singing scene. The developer panel uses this to replay it. */
  async sing({
    board,
    path,
    constellation,
  }: Omit<Parameters<typeof playSinging>[0], "sound" | "calm" | "speed" | "showSky">) {
    this.#scene = true;
    this.#sound.drone(false);
    const before = this.#game.state.sky.filter(({ verse }) => verse < constellation.verse);
    this.#sky.render(before);
    await playSinging({
      board,
      path,
      constellation,
      sound: this.#sound,
      calm: isCalm(this.#settings),
      speed: this.speed,
      showSky: () => this.#sky.render([...before, constellation]),
    });
    this.#scene = false;
    this.#lastFrame = Date.now();
    this.#game.greet();
    this.#render();
    scrollTo(0, 0);
  }

  #frame(): void {
    const now = Date.now();
    const elapsed = (now - this.#lastFrame) * this.speed;
    this.#lastFrame = now;
    if (this.#scene) return;
    this.#game.update(elapsed);
    this.#schedule(elapsed);
    this.#render();
  }

  /** Queues the sound of every beat that will land before the next frame does. */
  #schedule(lastElapsed: number): void {
    const { state, beatMs } = this.#game;
    if (state.chapter !== "playing" || this.speed > 1) return;
    const horizon = Math.max(LOOKAHEAD_MS, Math.min(lastElapsed * 1.5, 4_000));
    this.#heard = Math.max(this.#heard, state.beats);
    for (let ahead = 1; ; ahead++) {
      const delay = ahead * beatMs - state.beatPhase;
      if (delay > horizon) return;
      if (state.beats + ahead <= this.#heard) continue;
      this.#heard = state.beats + ahead;
      this.#sound.column(this.#game.soundsIn(ahead), delay, beatMs);
    }
  }

  #hear(message: Message): void {
    if (!message.glimpse) return this.#sound.speak(runesIn(message.runes));
    this.#glimpse.replaceChildren(...runesIn(message.runes).map((rune) => glyph(rune, false)));
    this.#glimpse.classList.add("seen");
    setTimeout(() => this.#glimpse.classList.remove("seen"), GLIMPSE_MS);
  }

  #render(): void {
    if (this.#scene) return;
    document.body.classList.toggle("resting", this.#game.state.chapter === "waiting");
    document.body.classList.toggle("night", this.#game.state.sky.length > 0);
    document.body.style.setProperty("--verses", String(this.#game.state.sky.length));
    for (const panel of this.#panels) panel.render();
    this.#sky.render(this.#game.state.sky);
    this.#sound.drone(this.#game.state.lattice !== null && !this.#game.dark);
    const title =
      this.#game.has("counter") || this.#game.state.keeper > 1 ? "glimmer" : "a dull stone";
    if (document.title !== title) document.title = title;
  }
}

const runesIn = (words: readonly Word[]): RuneId[] => words.filter((word) => word !== "?");

function counter({ game }: Context): Panel {
  const amount = el("span", { class: "amount" });
  const rate = el("span", { class: "small muted" });
  const element = el("header", { class: "counter" }, amount, rate);
  return {
    element,
    render() {
      const earned = game.has("counter");
      show(element, true);
      show(amount, earned);
      element.classList.toggle("shown", earned);
      element.classList.toggle("awake", game.has("traced"));
      setText(amount, `glimmer: ${formatNumber(game.state.glimmer)}`);
      const light = game.totalPerBeat;
      show(rate, earned && light > 0);
      setText(rate, `+${formatRate(light)} a beat`);
    },
  };
}
