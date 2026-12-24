import { describe, expect, it } from "vitest";
import { Bot } from "../src/dev/bot.ts";
import { Game } from "../src/engine/game.ts";
import { deserialize, fromText, SAVE_VERSION, serialize, toText } from "../src/engine/save.ts";
import { newGame } from "../src/engine/state.ts";

describe("saves", () => {
  it("come back exactly as they were, even as text", () => {
    const game = new Game(newGame());
    new Bot(game).playUntil((other) => other.state.finds >= 5);
    game.state.margins[1] = "naïve note, with ✶ in it";
    const text = toText(serialize(game.state, 1_234));
    expect(deserialize(fromText(text))).toEqual({ state: game.state, savedAt: 1_234 });
  });

  it.each(["", "null", "{}", "[]", '{"game":"other","version":1,"state":{}}'])(
    "refuse something that isn't one: %j",
    (json) => expect(() => deserialize(json)).toThrow(),
  );

  it.each([
    [2, 2],
    [3, 4],
    [12, 13],
  ])("from before the snail shell keep their place in the river: %i finds", (before, after) => {
    const { hum: _, keptBeat: __, lattice: ___, kept: ____, cracks: _____, ...state } = newGame();
    state.finds = before;
    const json = JSON.stringify({ game: "glimmer", version: 1, savedAt: 0, state });
    expect(deserialize(json).state).toEqual({ ...newGame(), finds: after });
  });

  it("from before the garden still know they've been outside", () => {
    const { row, ...state } = newGame();
    const [{ restUntil: _, swell: __, strain: ___, cracked: ____, ...stone }] = row as [
      (typeof row)[0],
    ];
    state.seen = { counter: 3, riverbed: 90 };
    const old = { ...state, row: [stone] };
    const json = JSON.stringify({ game: "glimmer", version: 2, savedAt: 0, state: old });
    const loaded = deserialize(json).state;
    expect(loaded.seen).toEqual({ counter: 3, outside: 90 });
    expect(loaded.row).toEqual(newGame().row);
  });

  it("that were waiting for the second verse carry on into it", () => {
    const state = { ...newGame(), keeper: 2, chapter: "waiting" as const, known: ["kel" as const] };
    const game = new Game(deserialize(serialize(state, 0)).state);
    expect(game.state.chapter).toBe("playing");
    game.polish();
    expect(game.state.polishes).toBe(1);
  });

  it("from before stones could crack have never cracked one", () => {
    const { row, ...state } = newGame();
    const [{ swell: _, strain: __, cracked: ___, ...stone }] = row as [(typeof row)[0]];
    const old = { ...state, keeper: 2, row: [{ ...stone, depth: 7 }] };
    const json = JSON.stringify({ game: "glimmer", version: 3, savedAt: 0, state: old });
    expect(deserialize(json).state.row).toEqual([{ ...row[0], depth: 7 }]);
  });

  it("refuse one from a newer version of the game", () => {
    const json = JSON.stringify({ game: "glimmer", version: SAVE_VERSION + 1, state: newGame() });
    expect(() => deserialize(json)).toThrow(/newer/);
  });
});
