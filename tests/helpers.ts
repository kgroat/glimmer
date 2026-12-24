import { KEEPERS } from "../src/content/keepers/index.ts";
import type { RuneId } from "../src/content/runes.ts";
import type { Board } from "../src/engine/board.ts";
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
  restUntil: 0,
  swell: 1,
  strain: 0,
  cracked: false,
  cleanLine: "",
  ...changes,
});

export const rowOf = (...phrases: string[]): Crystal[] =>
  phrases.map((phrase, id) => crystal(phrase, { id }));

export const boardOfRow = (...phrases: string[]): Board => ({
  columns: phrases.length,
  rows: 1,
  places: rowOf(...phrases),
});

/** Draws a lattice, one string for each row of it: `"ora kel | . | vin ora"`. */
export function latticeOf(...lines: string[]): Board {
  const rows = lines.map((line) => line.split("|").map((phrase) => phrase.trim()));
  const places = rows
    .flat()
    .map((phrase, id) =>
      phrase === "." ? null : crystal(phrase === "blank" ? "" : phrase, { id }),
    );
  return { columns: rows[0]!.length, rows: rows.length, places };
}

/** A game well into verse one, with every rune known and nothing left to find. */
export function lateGame(...phrases: string[]): { game: Game; events: GameEvent[] } {
  const state = newGame();
  state.known = ["kel", "ora", "vin"];
  state.finds = KEEPERS[0]!.finds.length;
  state.row = rowOf(...phrases);
  state.nextId = phrases.length;
  state.glimmer = 1_000_000;
  state.gathered = 1_000_000;
  const flags = ["counter", "mark", "traced", "outside", "again", "carved", "deepen", "call"];
  for (const flag of flags) {
    state.seen[flag] = 0;
  }
  // High enough that nothing left to chance ever happens.
  const game = new Game(state, () => 0.99);
  const events: GameEvent[] = [];
  game.on((event) => events.push(event));
  return { game, events };
}

/** The Child, with this laid out on the quilt, and nothing left in the garden. */
export const childGame = (...lines: string[]) =>
  latticeGame(2, ["kel", "ora", "vin", "sul", "lir", "na"], lines);

/** The Scholar, with this laid out on the map, and every drawer already opened. */
export const scholarGame = (...lines: string[]) =>
  latticeGame(3, ["kel", "ora", "vin", "sul", "lir", "na", "ith", "mo"], lines);

function latticeGame(
  keeper: number,
  known: RuneId[],
  lines: string[],
): { game: Game; events: GameEvent[] } {
  const state = newGame();
  const { columns, rows, places } = latticeOf(...lines);
  state.keeper = keeper;
  state.known = known;
  state.finds = KEEPERS[keeper - 1]!.finds.length;
  state.row = places.filter((place) => place !== null);
  state.nextId = places.length;
  state.lattice = { columns, rows, cells: places.map((place) => place?.id ?? null) };
  state.glimmer = 1_000_000_000;
  state.gathered = 1_000_000_000;
  const flags = ["greeted", "counter", "mark", "traced", "outside", "carved", "deepen", "call"];
  for (const flag of flags) state.seen[flag] = 0;
  const game = new Game(state, () => 0.99);
  const events: GameEvent[] = [];
  game.on((event) => events.push(event));
  return { game, events };
}
