import { FINDS } from "../src/content/finds.ts";
import type { RuneId } from "../src/content/runes.ts";
import { Game, type GameEvent } from "../src/engine/game.ts";
import { type Crystal, newGame } from "../src/engine/state.ts";

/** An awake crystal, unless told otherwise. */
export const crystal = (phrase: string, changes: Partial<Crystal> = {}): Crystal => ({
  id: 0,
  shape: "stone",
  grime: 0,
  phrase: phrase ? (phrase.split(" ") as RuneId[]) : [],
  awake: phrase !== "",
  trace: 0,
  depth: 1,
  charge: 0,
  cleanLine: "",
  ...changes,
});

export const rowOf = (...phrases: string[]): Crystal[] =>
  phrases.map((phrase, id) => crystal(phrase, { id }));

/** A game well into verse one, with every rune known and nothing left to find. */
export function lateGame(...phrases: string[]): { game: Game; events: GameEvent[] } {
  const state = newGame();
  state.known = ["kel", "ora", "vin"];
  state.finds = FINDS.length;
  state.row = rowOf(...phrases);
  state.nextId = phrases.length;
  state.glimmer = 1_000_000;
  state.gathered = 1_000_000;
  const flags = ["counter", "mark", "traced", "riverbed", "again", "carved", "deepen", "call"];
  for (const flag of flags) {
    state.seen[flag] = 0;
  }
  // High enough that nothing left to chance ever happens.
  const game = new Game(state, () => 0.99);
  const events: GameEvent[] = [];
  game.on((event) => events.push(event));
  return { game, events };
}
