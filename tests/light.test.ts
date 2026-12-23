import { describe, expect, it } from "vitest";
import { TUNING } from "../src/content/tuning.ts";
import { chordOf, depthPower, lightPerBeat, skyStrength } from "../src/engine/light.ts";
import { columnOf } from "../src/engine/board.ts";
import { boardOfRow, crystal, latticeOf } from "./helpers.ts";

const rounded = (light: number[]) => light.map((value) => Number(value.toFixed(3)));

describe("light", () => {
  it("comes from kel, and more from ora kel", () => {
    expect(lightPerBeat(boardOfRow("kel", "ora kel"))).toEqual([1, 2.5]);
  });

  it("is lent to both neighbors by vin kel", () => {
    expect(lightPerBeat(boardOfRow("kel", "vin kel", "kel", "kel"))).toEqual([2, 1, 2, 1]);
  });

  it("is multiplied beside vin ora, once for each side", () => {
    expect(rounded(lightPerBeat(boardOfRow("kel", "vin ora", "kel", "vin ora")))).toEqual([
      1.6, 0, 2.56, 0,
    ]);
  });

  it("never reaches a crystal that's blank or asleep", () => {
    const row = [crystal("vin kel"), crystal(""), crystal("kel", { awake: false })];
    expect(lightPerBeat({ columns: 3, rows: 1, places: row })).toEqual([1, 0, 0]);
  });

  it("doubles at each depth milestone", () => {
    const [first = 0] = TUNING.deepenMilestones;
    expect(depthPower(first - 1)).toBe(first - 1);
    expect(depthPower(first)).toBe(first * 2);
  });

  it("is stronger under a brighter sky, but only where a phrase says kel", () => {
    const kel = skyStrength([{ verse: 1, brightness: 4, stars: [], slots: 0 }]);
    expect(kel).toBe(2);
    expect(
      rounded(lightPerBeat(boardOfRow("kel", "vin ora"), { kel, all: 1, harmony: 0 })),
    ).toEqual([3.2, 0]);
  });
});

describe("light on a lattice", () => {
  it("is lent up and down as well as side to side", () => {
    const lattice = latticeOf("kel | kel | kel", "kel | vin kel | kel", ". | kel | .");
    expect(lightPerBeat(lattice)).toEqual([1, 2, 1, 2, 1, 2, 0, 2, 0]);
  });

  it("goes to the whole row from a phrase that says far", () => {
    const lattice = latticeOf("lir vin | kel | kel", ". | kel | kel");
    expect(lightPerBeat(lattice)).toEqual([0, 2.2, 2.2, 0, 1, 1]);
  });

  it("grows with every empty place beside a stone that likes to be alone", () => {
    const alone = latticeOf(". | . | .", ". | na vin | .", ". | . | .");
    const crowded = latticeOf("sul | sul | sul", "sul | na vin | sul", "sul | sul | sul");
    expect(lightPerBeat(alone)[4]).toBe(6.5);
    expect(lightPerBeat(crowded)[4]).toBe(0.5);
  });

  it("is brighter in a column whose marks are exactly a chord", () => {
    const lattice = latticeOf("ora kel | ora kel", "vin kel | kel");
    const heard = [0, 1].map((column) => chordOf(columnOf(lattice, column)));
    expect(heard).toEqual(["home", null]);
    expect(rounded(lightPerBeat(lattice))).toEqual([5.25, 2.5, 1.5, 2]);
    expect(rounded(lightPerBeat(lattice, { kel: 1, all: 1, harmony: 0.5 }))[0]).toBe(7);
  });

  it("loses a chord to one mark too many", () => {
    expect(chordOf([crystal("ora kel"), crystal("vin kel"), crystal("sul")])).toBeNull();
    expect(chordOf([crystal("ora kel"), crystal("sul", { awake: false })])).toBeNull();
    expect(chordOf([crystal("ora kel"), crystal("sul")])).toBe("dusk");
  });

  it("has no chords in a row", () => {
    expect(lightPerBeat(boardOfRow("kel", "kel"))).toEqual([1, 1]);
  });
});
