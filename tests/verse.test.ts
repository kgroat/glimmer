import { describe, expect, it } from "vitest";
import { VERSES } from "../src/content/verses.ts";
import { matchVerse } from "../src/engine/verse.ts";
import { crystal, rowOf } from "./helpers.ts";

const { melody } = VERSES[0]!;

describe("the first verse", () => {
  it.each([
    ["the shortest way", ["kel", "ora kel", "vin kel", "vin ora", "kel kel"]],
    ["one note at a time at the end", ["kel", "ora kel", "vin kel", "vin ora", "kel", "kel"]],
    ["starting partway into a stone", ["kel kel", "ora kel", "vin kel", "vin ora", "kel kel"]],
    [
      "with other stones around it",
      ["ora kel", "kel", "ora kel", "vin kel", "vin ora", "kel kel", "kel"],
    ],
  ])("can be played: %s", (_, row) => {
    expect(matchVerse(rowOf(...row), melody).length).toBe(melody.length);
  });

  it("says which crystals are playing it", () => {
    const row = rowOf("ora kel", "ora kel", "vin kel", "kel");
    expect(matchVerse(row, melody)).toEqual({ length: 5, crystals: [0, 1, 2] });
  });

  it("is broken by a silent stone", () => {
    const row = [crystal("kel"), crystal(""), crystal("ora kel")];
    expect(matchVerse(row, melody).length).toBe(1);
  });
});
