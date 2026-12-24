import { describe, expect, it } from "vitest";
import { KEEPERS } from "../src/content/keepers/index.ts";
import { matchVerse } from "../src/engine/verse.ts";
import { boardOfRow, crystal, latticeOf } from "./helpers.ts";

const { melody } = KEEPERS[0]!.verse;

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
    expect(matchVerse(boardOfRow(...row), melody).length).toBe(melody.length);
  });

  it("says which crystals are playing it", () => {
    const row = boardOfRow("ora kel", "ora kel", "vin kel", "kel");
    expect(matchVerse(row, melody)).toEqual({ length: 5, places: [0, 1, 2] });
  });

  it("only runs from left to right", () => {
    const row = boardOfRow("kel kel", "vin ora", "vin kel", "ora kel", "kel");
    expect(matchVerse(row, melody).length).toBeLessThan(melody.length);
  });

  it("is broken by a silent stone", () => {
    const row = [crystal("kel"), crystal(""), crystal("ora kel")];
    expect(matchVerse({ columns: 3, rows: 1, places: row }, melody).length).toBe(1);
  });
});

describe("the second verse", () => {
  const { melody: song } = KEEPERS[1]!.verse;
  const lengthOf = (...lines: string[]) => matchVerse(latticeOf(...lines), song).length;

  it("can turn corners, in any direction", () => {
    const lattice = latticeOf(
      "kel | sul kel | vin ora | kel",
      "blank | kel | na vin | .",
      "sul kel | ora kel | lir kel | sul",
    );
    expect(matchVerse(lattice, song)).toEqual({ length: 12, places: [8, 9, 10, 6, 2, 1] });
  });

  it("can't cut across a corner or jump a gap", () => {
    expect(lengthOf("sul kel | .", ". | ora kel")).toBe(2);
    expect(lengthOf("sul kel | . | ora kel")).toBe(2);
  });

  it("can't wrap around the edge", () => {
    expect(lengthOf(". | . | sul kel", "ora kel | . | .")).toBe(2);
  });

  it("can't play the same stone twice", () => {
    const lattice = latticeOf("sul kel | ora kel | lir kel", ". | vin ora | na vin");
    expect(matchVerse(lattice, song).length).toBe(10);
  });
});

describe("the third verse", () => {
  it("can be played with three marks to a stone, or fewer", () => {
    const { melody: song } = KEEPERS[2]!.verse;
    const tight = latticeOf(
      "mo kel ith | vin ora kel | sul kel",
      "lir kel | na vin | ora kel ith",
      "kel | kel | kel",
    );
    expect(matchVerse(tight, song)).toEqual({ length: 15, places: [0, 1, 2, 5, 4, 3] });
  });
});
