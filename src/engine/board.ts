import type { Crystal, GameState } from "./state.ts";

/**
 * Where every stone is, whether they're in a row or on a lattice. A row is a board with one row.
 * Places are counted a row at a time, from the top left.
 */
export interface Board {
  readonly columns: number;
  readonly rows: number;
  readonly places: readonly (Crystal | null)[];
}

export function boardOf({ row, lattice }: Pick<GameState, "row" | "lattice">): Board {
  if (!lattice) return { columns: row.length, rows: 1, places: row };
  const byId = new Map(row.map((crystal) => [crystal.id, crystal]));
  return {
    columns: lattice.columns,
    rows: lattice.rows,
    places: lattice.cells.map((id) => (id === null ? null : (byId.get(id) ?? null))),
  };
}

/** The places that touch this one: left, right, above, below. */
export function besides({ columns, places }: Board, place: number): number[] {
  const column = place % columns;
  const touching: number[] = [];
  if (column > 0) touching.push(place - 1);
  if (column < columns - 1) touching.push(place + 1);
  if (place - columns >= 0) touching.push(place - columns);
  if (place + columns < places.length) touching.push(place + columns);
  return touching;
}

/** The stones in one column, from the top. */
export const columnOf = ({ columns, places }: Board, column: number): Crystal[] =>
  places.filter((crystal, place) => crystal !== null && place % columns === column) as Crystal[];

/** Every other place in the same row. */
export function restOfRow({ columns }: Board, place: number): number[] {
  const first = place - (place % columns);
  return Array.from({ length: columns }, (_, index) => first + index).filter(
    (other) => other !== place,
  );
}
