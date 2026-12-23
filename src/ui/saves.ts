import { deserialize, serialize } from "../engine/save.ts";
import { type GameState, newGame } from "../engine/state.ts";

const KEY = "glimmer.save";
const BROKEN_KEY = "glimmer.save.broken";

/** Set before a reload that replaces the save, so the page doesn't write over it on the way out. */
let closed = false;

export function loadSave(): { state: GameState; savedAt: number } {
  const fresh = { state: newGame(), savedAt: Date.now() };
  let json: string | null = null;
  try {
    json = localStorage.getItem(KEY);
    return json ? deserialize(json) : fresh;
  } catch (error) {
    console.warn("glimmer: couldn't read the save, so it's been set aside.", error);
    if (json) localStorage.setItem(BROKEN_KEY, json);
    return fresh;
  }
}

export function storeSave(state: GameState): void {
  if (closed) return;
  try {
    localStorage.setItem(KEY, serialize(state, Date.now()));
  } catch (error) {
    console.warn("glimmer: couldn't save.", error);
  }
}

/** Swaps in another game and starts the page over. Throws if the text isn't a save. */
export function replaceSave(json: string): void {
  deserialize(json);
  localStorage.setItem(KEY, json);
  closed = true;
  location.reload();
}

export function eraseSave(): void {
  localStorage.removeItem(KEY);
  closed = true;
  location.reload();
}
