import { type GameState, newGame } from "./state.ts";

export const SAVE_VERSION = 4;

interface SaveFile {
  readonly game: "glimmer";
  readonly version: number;
  readonly savedAt: number;
  readonly state: GameState;
}

/** `MIGRATIONS[n]` turns the state of a version `n` save into version `n + 1`. */
const MIGRATIONS: Record<number, (state: never) => unknown> = {
  // The snail shell became the third find, so anyone already past it has it.
  1: (state: { finds: number }) => ({
    ...state,
    finds: state.finds >= 3 ? state.finds + 1 : state.finds,
  }),
  // Not every Keeper looks for stones in a riverbed.
  2: (state: { seen: Record<string, number>; row: object[] }) => {
    const { riverbed, ...seen } = state.seen;
    return {
      ...state,
      seen: riverbed === undefined ? seen : { ...seen, outside: riverbed },
      row: state.row.map((crystal) => ({ ...crystal, restUntil: 0 })),
    };
  },
  // Stones learned to grow, and to crack.
  3: (state: { row: object[] }) => ({
    ...state,
    row: state.row.map((crystal) => ({ ...crystal, swell: 1, strain: 0, cracked: false })),
  }),
};

export function serialize(state: GameState, now: number): string {
  const file: SaveFile = { game: "glimmer", version: SAVE_VERSION, savedAt: now, state };
  return JSON.stringify(file);
}

/** Reads a save, bringing old ones up to date. Throws if it isn't one of ours. */
export function deserialize(json: string): { state: GameState; savedAt: number } {
  const file = JSON.parse(json) as Partial<SaveFile> | null;
  if (file?.game !== "glimmer" || typeof file.version !== "number" || !file.state) {
    throw new Error("not a glimmer save");
  }
  if (file.version > SAVE_VERSION) throw new Error("this save is from a newer version");
  let state: unknown = file.state;
  for (let version = file.version; version < SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new Error(`can't read version ${version} saves`);
    state = migrate(state as never);
  }
  return { state: { ...newGame(), ...(state as GameState) }, savedAt: file.savedAt ?? Date.now() };
}

/** Exported saves are base64, so they survive being pasted into a chat. */
export const toText = (json: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(json)));

export const fromText = (text: string): string =>
  new TextDecoder().decode(Uint8Array.from(atob(text.trim()), (char) => char.charCodeAt(0)));
