import type { Sound } from "../audio/sound.ts";
import type { Game } from "../engine/game.ts";
import type { Settings } from "./settings.ts";

/** What every part of the page can reach. */
export interface Context {
  readonly game: Game;
  readonly sound: Sound;
  readonly settings: Settings;
  /** Draws right away, so a press never waits for the next frame. */
  readonly refresh: () => void;
}

/** A piece of the page. It's drawn often, so `render` only touches what has changed. */
export interface Panel {
  readonly element: HTMLElement;
  render(): void;
}
